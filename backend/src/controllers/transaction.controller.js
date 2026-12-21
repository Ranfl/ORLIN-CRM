const checkout=require("../services/checkout.service");
const {parseTransactionDate}=require("../utils/businessDate");
const { Op } = require("sequelize");
const { Transaction } = require("../models");
const TransactionRevision = require("../models/TransactionRevision");
const { httpError } = require("../utils/account");
const {
  pagination,
  search,
  option,
  dateFilters,
  id,
} = require("../utils/coreValidation");
const { startOfWibDay, endExclusiveWib } = require("../utils/businessDate");
const tx = require("../services/transaction.service");
const { transactionListOptions } = require("../utils/listSorting");

const getTransactions = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const { startDate, endDate } = dateFilters(req.query);
    const keyword = search(req.query.search);
    const status = option(
      req.query.status,
      ["completed", "cancelled", "all"],
      "all",
      "Status",
    );
    const source = option(
      req.query.source,
      ["historical_import", "manual", "all"],
      "all",
      "Source",
    );
    const where = {};
    if (status !== "all") where.status = status;
    if (source !== "all") where.source = source;
    if (keyword) where.transactionCode = { [Op.like]: "%" + keyword + "%" };
    if (req.query.customerId !== undefined)
      where.customerId = id(req.query.customerId);
    if (startDate || endDate) {
      where.transactionDate = {
        ...(startDate ? { [Op.gte]: startOfWibDay(startDate) } : {}),
        ...(endDate ? { [Op.lt]: endExclusiveWib(endDate) } : {}),
      };
    }
    const { count, rows } = await Transaction.findAndCountAll({
      where,
      include: tx.includes(),
      ...transactionListOptions(req.query),
      limit,
      offset,
      distinct: true,
    });
    return res.json({
      success: true,
      data: {
        transactions: rows.map(row => {
          const value = row.toJSON();
          delete value._sortValue;
          return value;
        }),
        pagination: {
          page,
          limit,
          totalData: count,
          totalPages: Math.ceil(count / limit),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};
const getTransactionById = async (req, res, next) => {
  try {
    const transaction = await tx.readTransaction(req.validatedId);
    if (!transaction) throw httpError(404, "Transaksi tidak ditemukan.");
    return res.json({ success: true, data: { transaction } });
  } catch (err) {
    return next(err);
  }
};
const getTransactionHistory = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    if (!(await Transaction.findByPk(req.validatedId, { attributes: ["id"] })))
      throw httpError(404, "Transaksi tidak ditemukan.");
    const { count, rows } = await TransactionRevision.findAndCountAll({
      where: { transactionId: req.validatedId },
      include:[{model:require("../models/User"),as:"actor",attributes:["id","name"],required:false}],
      order: [["revision", "DESC"]],
      limit,
      offset,
    });
    return res.json({
      success: true,
      data: {
        revisions: rows,
        pagination: {
          page,
          limit,
          totalData: count,
          totalPages: Math.ceil(count / limit),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};
const createTransaction = async (req, res, next) => {
  try {
    const transaction = await tx.createTransaction(
      req.validatedBody,
      req.user.id,
    );
    return res
      .status(201)
      .json({
        success: true,
        message: "Transaksi berhasil disimpan",
        data: { transaction },
      });
  } catch (err) {
    return next(err);
  }
};
const updateTransaction = async (req, res, next) => {
  try {
    const transaction = await tx.updateTransaction(
      req.validatedId,
      req.validatedBody,
      req.user.id,
    );
    return res.json({
      success: true,
      message: "Koreksi transaksi berhasil disimpan",
      data: { transaction },
    });
  } catch (err) {
    return next(err);
  }
};
const cancelTransaction = async (req, res, next) => {
  try {
    const transaction = await tx.cancelTransaction(
      req.validatedId,
      req.validatedBody,
      req.user.id,
    );
    return res.json({
      success: true,
      message: "Transaksi dibatalkan, riwayat tetap tersimpan",
      data: { transaction },
    });
  } catch (err) {
    return next(err);
  }
};
const getEligiblePromos=async(req,res,next)=>{
  try {
    const offers=await checkout.eligible(id(req.query.customerId),parseTransactionDate(req.query.transactionDate),req.query.transactionId==null?null:id(req.query.transactionId));
    res.json({success:true,data:{offers}});
  } catch(error){next(error);}
};
module.exports = {
  getEligiblePromos,
  getTransactions,
  getTransactionById,
  getTransactionHistory,
  createTransaction,
  updateTransaction,
  cancelTransaction,
};
