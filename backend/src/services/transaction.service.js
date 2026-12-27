const { Op } = require("sequelize");
const checkout = require("./checkout.service");
const sequelize = require("../config/database");
const { User, Customer, Service, Transaction, TransactionDetail } = require("../models");
const TransactionRevision = require("../models/TransactionRevision");
const { httpError } = require("../utils/account");
const { cents, decimal } = require("../utils/coreValidation");
const { retryCode, transactionCode } = require("../utils/coreCodes");

const includes = () => [
  { model: Customer, as: "customer", attributes: ["id", "customerCode", "name", "whatsapp", "email", "isActive"] },
  { model: User, as: "creator", attributes: ["id", "name", "username"] },
  { model: TransactionDetail, as: "items", include: [
    { model: Service, as: "service", attributes: ["id", "serviceCode", "serviceName", "isActive"] },
  ] },
];
const readTransaction = (id, transaction) => Transaction.findByPk(id, {
  include: includes(), order: [[{ model: TransactionDetail, as: "items" }, "id", "ASC"]], transaction,
});

function assertEditable(row, expectedRevision) {
  if (!row) throw httpError(404, "Transaksi tidak ditemukan.");
  if (row.source !== "manual") throw httpError(409, "Transaksi historis dikunci dan tidak dapat diubah atau dibatalkan.");
  if (row.status !== "completed") throw httpError(409, "Transaksi yang sudah dibatalkan tidak dapat diubah.");
  if (Number(row.revision) !== expectedRevision) throw httpError(409, "Transaksi sudah berubah. Muat ulang detail sebelum melanjutkan.");
}

// Keep the previous snapshot unless an explicit valid range-price correction is requested.
function buildDetails(items, services, previous = []) {
  const old = new Map(previous.map((i) => [String(i.serviceId), i]));
  const master = new Map(services.map((s) => [String(s.id), s]));
  let total = 0n;
  const details = items.map((item) => {
    const key = String(item.serviceId);
    const before = old.get(key);
    const service = master.get(key);
    if (!service || (!before && !service.isActive)) throw httpError(400, "Layanan baru harus aktif dan tersedia.");
    const min = cents(service.price), max = cents(service.priceMax ?? service.price);
    if (max < min) throw httpError(409, "Rentang harga layanan tidak valid. Periksa master layanan.");
    const prior = before ? cents(before.unitPrice) : null;
    const price = Object.hasOwn(item, "unitPrice") ? cents(item.unitPrice) : (prior ?? min);
    // Unchanged historical prices remain valid even if outside the current master range.
    if (price !== prior && (price < min || price > max || (before && min === max)))
      throw httpError(400, "Harga layanan harus sesuai rentang harga master. Harga tetap pada transaksi lama tidak dapat diubah.");
    const subtotal = price * BigInt(item.quantity);
    total += subtotal;
    return { serviceId: item.serviceId, quantity: item.quantity,
      unitPrice: decimal(price), subtotal: decimal(subtotal) };
  });
  return { details, totalAmount: decimal(total) };
}

async function loadMaster(body, transaction, previousCustomerId = null) {
  const customer = await Customer.findByPk(body.customerId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!customer || (!customer.isActive && String(previousCustomerId) !== String(customer.id))) {
    throw httpError(400, "Pelanggan baru harus aktif dan tersedia.");
  }
  return Service.findAll({
    where: { id: { [Op.in]: body.items.map((item) => item.serviceId) } },
    order: [["id", "ASC"]], transaction, lock: transaction.LOCK.UPDATE,
  });
}
const getOldItems = (id, transaction) => TransactionDetail.findAll({
  where: { transactionId: id }, order: [["id", "ASC"]], transaction, lock: transaction.LOCK.UPDATE,
});
function snapshot(row, items) {
  return {
    transactionId: String(row.id), customerId: String(row.customerId),
    transactionDate: new Date(row.transactionDate).toISOString(),
    totalAmount: decimal(cents(row.totalAmount)), status: row.status, revision: Number(row.revision),
    otherFee:decimal(cents(row.otherFee??0)),promotionDiscount:decimal(cents(row.promotionDiscount??0)),
    promoCampaignId:row.promoCampaignId==null?null:String(row.promoCampaignId),promotionSnapshot:row.promotionSnapshot??null,
    cancelledAt: row.cancelledAt ? new Date(row.cancelledAt).toISOString() : null,
    cancelledBy: row.cancelledBy == null ? null : String(row.cancelledBy),
    cancellationReason: row.cancellationReason || null,
    items: items.map((i) => ({ serviceId: String(i.serviceId), quantity: Number(i.quantity),
      unitPrice: decimal(cents(i.unitPrice)), subtotal: decimal(cents(i.subtotal)) })),
  };
}

// Optional quote guard: older clients remain compatible, new UI confirms the
// exact final amount before a write. Client totals never calculate the price.
function assertExpectedTotal(body,financial) {
  if (Object.hasOwn(body,"expectedTotalAmount") &&
      cents(body.expectedTotalAmount)!==cents(financial.totalAmount))
    throw httpError(409,"Total pembayaran berubah. Muat ulang harga dan promo, periksa kembali total sebelum menyimpan.");
}

async function createTransaction(body, actorId) {
  return retryCode(() => sequelize.transaction(checkout.options,async (transaction) => {
    const campaigns=await checkout.lockCampaigns([body.promoCampaignId],transaction);
    const services = await loadMaster(body, transaction);
    const { details } = buildDetails(body.items, services);
    const financial=await checkout.resolveForWrite({body,details,campaigns,transaction});
    assertExpectedTotal(body,financial);
    const row = await Transaction.create({
      transactionCode: transactionCode(), customerId: body.customerId,
      transactionDate: body.transactionDate, ...financial, source: "manual",
      status: "completed", revision: 0, createdBy: actorId,
    }, { transaction });
    await TransactionDetail.bulkCreate(details.map((i) => ({ ...i, transactionId: row.id })), { transaction });
    return readTransaction(row.id, transaction);
  }), ["transactionCode", "transaction_code"]);
}

async function updateTransaction(id, body, actorId) {
  return sequelize.transaction(checkout.options,async (transaction) => {
    const row = await Transaction.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    assertEditable(row, body.revision);
    const campaigns=await checkout.lockCampaigns([row.promoCampaignId,body.promoCampaignId],transaction);
    const oldItems = await getOldItems(id, transaction);
    const beforeData = snapshot(row, oldItems);
    const services = await loadMaster(body, transaction, row.customerId);
    const { details } = buildDetails(body.items, services, oldItems);
    const financial=await checkout.resolveForWrite({body,row,details,campaigns,transaction});
    assertExpectedTotal(body,financial);
    await row.update({
      customerId: body.customerId, transactionDate: body.transactionDate, ...financial,
      revision: Number(row.revision) + 1,
    }, { transaction });

    // Retained rows keep their ID; explicit corrections are captured in the audit snapshot.
    // Full pre/post state is saved in the same transaction.
    const newById = new Map(details.map((i) => [String(i.serviceId), i]));
    const oldIds = new Set(oldItems.map((i) => String(i.serviceId)));
    for (const old of oldItems) {
      const item = newById.get(String(old.serviceId));
      if (item) await old.update({ quantity: item.quantity, unitPrice: item.unitPrice, subtotal: item.subtotal }, { transaction });
      else await old.destroy({ transaction });
    }
    const added = details.filter((i) => !oldIds.has(String(i.serviceId)));
    if (added.length) await TransactionDetail.bulkCreate(added.map((i) => ({ ...i, transactionId: id })), { transaction });
    await TransactionRevision.create({
      transactionId: id, actorUserId: actorId, revision: row.revision, action: "corrected",
      beforeData, afterData: snapshot(row, details),
    }, { transaction });
    return readTransaction(id, transaction);
  });
}

async function cancelTransaction(id, body, actorId) {
  return sequelize.transaction(checkout.options,async (transaction) => {
    const row = await Transaction.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    assertEditable(row, body.revision);
    await checkout.lockCampaigns([row.promoCampaignId],transaction);
    const items = await getOldItems(id, transaction);
    const beforeData = snapshot(row, items);
    await row.update({
      status: "cancelled", cancelledAt: new Date(), cancelledBy: actorId,
      cancellationReason: body.reason, revision: Number(row.revision) + 1,
    }, { transaction });
    await TransactionRevision.create({
      transactionId: id, actorUserId: actorId, revision: row.revision, action: "cancelled",
      beforeData, afterData: snapshot(row, items),
    }, { transaction });
    return readTransaction(id, transaction);
  });
}

module.exports = { includes, readTransaction, assertEditable, buildDetails, snapshot,
  createTransaction, updateTransaction, cancelTransaction, assertExpectedTotal };
