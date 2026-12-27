const { httpError, checkBody } = require("./account");
const { dateOnly, parseTransactionDate } = require("./businessDate");

const MAX_CENTS = 999999999999999n;

function integer(value, min, max, label) {
  if (typeof value !== "number" && typeof value !== "string") throw httpError(400, label + " tidak valid.");
  if (typeof value === "string" && !/^(0|[1-9]\d*)$/.test(value)) throw httpError(400, label + " tidak valid.");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw httpError(400, label + " tidak valid.");
  return n;
}
const id = (value) => integer(value, 1, Number.MAX_SAFE_INTEGER, "ID");
const revision = (value) => integer(value, 0, 4294967294, "Revision");
const text = (value, max, label, { optional = false, min = 1 } = {}) => {
  if (optional && (value === null || value === undefined || value === "")) return null;
  if (typeof value !== "string") throw httpError(400, label + " tidak valid.");
  const v = value.trim();
  if (optional && v === "") return null;
  if (v.length < min || v.length > max || /[\u0000-\u001f\u007f]/.test(v)) throw httpError(400, label + " tidak valid.");
  return v;
};
function cents(value) {
  if (typeof value !== "number" && typeof value !== "string") throw httpError(400, "Nominal tidak valid.");
  if (typeof value === "number" && !Number.isFinite(value)) throw httpError(400, "Nominal tidak valid.");
  const m = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!m) throw httpError(400, "Nominal harus non-negatif, maksimal 13 digit dan 2 desimal.");
  const result = BigInt(m[1]) * 100n + BigInt((m[2] || "").padEnd(2, "0"));
  if (result > MAX_CENTS) throw httpError(400, "Nominal melebihi kapasitas database.");
  return result;
}
function decimal(value) {
  if (typeof value !== "bigint" || value < 0n || value > MAX_CENTS) throw httpError(400, "Total nominal melebihi kapasitas database.");
  return String(value / 100n) + "." + String(value % 100n).padStart(2, "0");
}
function phone(value) {
  const v = text(value, 30, "WhatsApp", { optional: true });
  if (v === null) return null;
  if (!/^\+?[\d ()-]+$/.test(v)) throw httpError(400, "Nomor WhatsApp tidak valid.");
  let digits = v.replace(/\D/g, "");
  if (!v.startsWith("+") && digits.startsWith("0")) digits = "62" + digits.slice(1);
  if (!/^[1-9]\d{7,14}$/.test(digits)) throw httpError(400, "Gunakan nomor WhatsApp 8-15 digit dengan kode negara.");
  return digits;
}
function email(value) {
  const v = text(value, 150, "Email", { optional: true });
  if (v !== null && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(v)) throw httpError(400, "Format email tidak valid.");
  return v;
}
function customerBody(body) {
  checkBody(body, ["name", "whatsapp", "email"], ["name"]);
  return { name: text(body.name, 150, "Nama pelanggan"), whatsapp: phone(body.whatsapp), email: email(body.email) };
}
function serviceBody(body) {
  checkBody(body, ["serviceName", "price", "priceMax"], ["serviceName", "price"]);
  const min = cents(body.price), max = cents(body.priceMax === undefined ? body.price : body.priceMax);
  if (max < min) throw httpError(400, "Harga maksimum tidak boleh lebih rendah dari harga minimum.");
  return { serviceName: text(body.serviceName, 150, "Nama layanan"), price: decimal(min), priceMax: decimal(max) };
}
function transactionBody(body, isUpdate = false) {
  const fields = ["customerId", "transactionDate", "items"];
  const optional=["otherFee","promoCampaignId","expectedTotalAmount","voucherCode"];
  checkBody(body, isUpdate ? [...fields,...optional,"revision"] : [...fields,...optional], isUpdate ? [...fields, "revision"] : fields);
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) {
    throw httpError(400, "Transaksi harus berisi 1-100 jenis layanan.");
  }
  const items = body.items.map((item) => {
    checkBody(item, ["serviceId", "quantity", "unitPrice"], ["serviceId"]);
    return { serviceId: id(item.serviceId),
      quantity: integer(item.quantity === undefined ? 1 : item.quantity, 1, 1000, "Quantity"),
      ...(Object.hasOwn(item,"unitPrice") ? { unitPrice: decimal(cents(item.unitPrice)) } : {}) };
  });
  if (new Set(items.map((x) => x.serviceId)).size !== items.length) throw httpError(400, "Layanan tidak boleh duplikat.");
  const voucherCode=body.voucherCode==null?null:typeof body.voucherCode==="string"?body.voucherCode.trim().toUpperCase():"";
  if(voucherCode!==null&&!/^[A-Z0-9-]{1,32}$/.test(voucherCode))throw httpError(400,"Kode voucher tidak valid.");
  return { customerId: id(body.customerId), transactionDate: parseTransactionDate(body.transactionDate),
    items,
    ...(voucherCode!==null?{voucherCode}:{}),
    ...(Object.hasOwn(body,"otherFee")?{otherFee:decimal(cents(body.otherFee))}:{}),
    ...(Object.hasOwn(body,"promoCampaignId")?{promoCampaignId:body.promoCampaignId===null?null:id(body.promoCampaignId)}:{}),
    ...(Object.hasOwn(body,"expectedTotalAmount")?{expectedTotalAmount:decimal(cents(body.expectedTotalAmount))}:{}),
    ...(isUpdate ? { revision: revision(body.revision) } : {}) };
}
function cancellationBody(body) {
  checkBody(body, ["reason", "revision"], ["reason", "revision"]);
  return { reason: text(body.reason, 255, "Alasan pembatalan", { min: 3 }), revision: revision(body.revision) };
}
function pagination(query, defaultLimit = 10, max = 100) {
  const page = query.page === undefined ? 1 : integer(query.page, 1, 1000000, "Page");
  const limit = query.limit === undefined ? defaultLimit : integer(query.limit, 1, max, "Limit");
  return { page, limit, offset: (page - 1) * limit };
}
function option(value, allowed, fallback, label = "Filter") {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !allowed.includes(value)) throw httpError(400, label + " tidak valid.");
  return value;
}
const search = (value) => text(value, 150, "Pencarian", { optional: true }) || "";
function dateFilters(query) {
  const startDate = query.startDate === undefined || query.startDate === "" ? null : dateOnly(query.startDate);
  const endDate = query.endDate === undefined || query.endDate === "" ? null : dateOnly(query.endDate);
  if (startDate && endDate && startDate > endDate) throw httpError(400, "startDate tidak boleh setelah endDate.");
  return { startDate, endDate };
}

module.exports = { MAX_CENTS, integer, id, revision, text, cents, decimal, phone, email,
  customerBody, serviceBody, transactionBody, cancellationBody, pagination, option, search, dateFilters };
