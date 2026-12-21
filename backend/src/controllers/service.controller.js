const { Op, UniqueConstraintError } = require("sequelize");
const sequelize = require("../config/database");
const Service = require("../models/Service");
const { httpError } = require("../utils/account");
const { search, option } = require("../utils/coreValidation");
const { randomCode, retryCode } = require("../utils/coreCodes");

const getServices = async (req, res, next) => {
  try {
    const keyword = search(req.query.search);
    const status = option(
      req.query.status,
      ["active", "inactive", "all"],
      "active",
      "Status",
    );
    const where = {};
    if (status !== "all") where.isActive = status === "active";
    if (keyword)
      where[Op.or] = ["serviceCode", "serviceName"].map((key) => ({
        [key]: { [Op.like]: "%" + keyword + "%" },
      }));
    const services = await Service.findAll({
      where,
      attributes: { include: [[sequelize.literal(`(SELECT COUNT(DISTINCT d.transaction_id)
        FROM transaction_details d INNER JOIN transactions t ON t.id=d.transaction_id
        WHERE d.service_id=\`Service\`.\`id\` AND t.status='completed')`), "totalTransactions"]] },
      order: [
        ["service_name", "ASC"],
        ["id", "ASC"],
      ],
    });
    return res.json({ success: true, data: { services } });
  } catch (err) {
    return next(err);
  }
};
async function findService(id, options = {}) {
  const service = await Service.findByPk(id, options);
  if (!service) throw httpError(404, "Layanan tidak ditemukan.");
  return service;
}
const onError = (err, next) =>
  next(
    err instanceof UniqueConstraintError
      ? httpError(409, "Nama layanan sudah digunakan.")
      : err,
  );
const getServiceById = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      data: { service: await findService(req.validatedId) },
    });
  } catch (err) {
    return next(err);
  }
};
const createService = async (req, res, next) => {
  try {
    const service = await retryCode(
      () =>
        Service.create({
          ...req.validatedBody,
          serviceCode: randomCode("SRV"),
          isActive: true,
        }),
      ["serviceCode", "service_code"],
    );
    return res
      .status(201)
      .json({
        success: true,
        message: "Layanan berhasil ditambahkan",
        data: { service },
      });
  } catch (err) {
    return onError(err, next);
  }
};
const updateService = async (req, res, next) => {
  try {
    const service = await sequelize.transaction(async (transaction) => {
      const row = await findService(req.validatedId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      // Master price edits never update transaction_details.unit_price.
      return row.update(req.validatedBody, { transaction });
    });
    return res.json({
      success: true,
      message: "Layanan berhasil diperbarui",
      data: { service },
    });
  } catch (err) {
    return onError(err, next);
  }
};
const setActive = (isActive) => async (req, res, next) => {
  try {
    const service = await sequelize.transaction(async (transaction) => {
      const row = await findService(req.validatedId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (row.isActive !== isActive)
        await row.update({ isActive }, { transaction });
      return row;
    });
    return res.json({
      success: true,
      message: isActive ? "Layanan aktif" : "Layanan dinonaktifkan",
      data: { service },
    });
  } catch (err) {
    return next(err);
  }
};
module.exports = {
  getServices,
  getServiceById,
  createService,
  updateService,
  deactivateService: setActive(false),
  reactivateService: setActive(true),
};
