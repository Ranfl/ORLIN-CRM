const { Op, fn, col, where: sqlWhere } = require("sequelize");
const sequelize = require("../config/database");
const Customer = require("../models/Customer");
const {contactKey,consentField,dummy}=require("../utils/liveDeliveryPolicy");
const { httpError } = require("../utils/account");
const { pagination, search, option } = require("../utils/coreValidation");
const { CUSTOMER_FIELDS, listOrder, phoneSearchTerms } = require("../utils/listSorting");
const { randomCode, retryCode } = require("../utils/coreCodes");

const getCustomers = async (req, res, next) => {
  try {
    const { page, limit, offset } = pagination(req.query);
    const keyword = search(req.query.search);
    const status = option(
      req.query.status,
      ["active", "inactive", "all"],
      "active",
      "Status",
    );
    const where = {};
    if (status !== "all") where.isActive = status === "active";
    if (keyword) {
      where[Op.or] = ["customerCode", "name", "whatsapp", "email"].map(
        (key) => ({ [key]: { [Op.like]: "%" + keyword + "%" } }),
      );
      // Display uses +62, while existing rows may contain digits-only or
      // legacy local/formatted values. Search both without modifying records.
      const normalized = ["+", " ", "-", "(", ")"].reduce(
        (value, character) => fn("REPLACE", value, character, ""),
        col("Customer.whatsapp"),
      );
      for (const digits of phoneSearchTerms(keyword))
        where[Op.or].push(sqlWhere(normalized, { [Op.like]: "%" + digits + "%" }));
    }
    const { count, rows } = await Customer.findAndCountAll({
      where,
      limit,
      offset,
      order: listOrder(req.query, CUSTOMER_FIELDS, "created_at"),
    });
    return res.json({
      success: true,
      data: {
        customers: rows,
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
async function findCustomer(id, options = {}) {
  const customer = await Customer.findByPk(id, options);
  if (!customer) throw httpError(404, "Pelanggan tidak ditemukan.");
  return customer;
}
const getCustomerById = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      data: { customer: await findCustomer(req.validatedId) },
    });
  } catch (err) {
    return next(err);
  }
};
const createCustomer = async (req, res, next) => {
  try {
    // Contacts are deliberately non-unique: historical dummy contacts may be shared.
    const customer = await retryCode(
      () =>
        Customer.create({
          ...req.validatedBody,
          customerCode: randomCode("CUS"),
          isActive: true,
        }),
      ["customerCode", "customer_code"],
    );
    return res
      .status(201)
      .json({
        success: true,
        message: "Pelanggan berhasil ditambahkan",
        data: { customer },
      });
  } catch (err) {
    return next(err);
  }
};
const updateCustomer = async (req, res, next) => {
  try {
    const customer = await sequelize.transaction(async (transaction) => {
      const row = await findCustomer(req.validatedId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const changes={...req.validatedBody};
      for(const ch of ["whatsapp","email"])if(contactKey(row.get({plain:true}),ch)!==contactKey(changes,ch))changes[consentField(ch)]=null;
      return row.update(changes, { transaction });
    });
    return res.json({
      success: true,
      message: "Data pelanggan berhasil diperbarui",
      data: { customer },
    });
  } catch (err) {
    return next(err);
  }
};
const setActive = (isActive) => async (req, res, next) => {
  try {
    const customer = await sequelize.transaction(async (transaction) => {
      const row = await findCustomer(req.validatedId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (row.isActive !== isActive)
        await row.update({ isActive, ...(!isActive?{whatsappConsentAt:null,emailConsentAt:null}:{}) }, { transaction });
      return row;
    });
    return res.json({
      success: true,
      message: isActive ? "Pelanggan aktif" : "Pelanggan dinonaktifkan",
      data: { customer },
    });
  } catch (err) {
    return next(err);
  }
};
const setMarketingConsent=async(req,res,next)=>{
  try{
    if(!req.body||typeof req.body!=="object"||Array.isArray(req.body))throw httpError(400,"Body persetujuan tidak valid.");
    const {channel,granted,contact}=req.body;
    if(!["whatsapp","email"].includes(channel)||typeof granted!=="boolean"||Object.keys(req.body||{}).some(k=>!["channel","granted","contact"].includes(k)))throw httpError(400,"Persetujuan tidak valid.");
    const customer=await sequelize.transaction(async transaction=>{
      const row=await findCustomer(req.validatedId,{transaction,lock:transaction.LOCK.UPDATE});
      const plain=row.get({plain:true}),current=contactKey(plain,channel);
      if(granted){
        if(!row.isActive||!current||current!==contactKey({[channel]:contact},channel)||current===dummy(channel))throw httpError(409,"Kontak tidak valid, berubah, atau merupakan kontak uji.");
        const others=await Customer.findAll({attributes:["id","whatsapp","email"],transaction});
        if(others.filter(x=>contactKey(x.get({plain:true}),channel)===current).length!==1)throw httpError(409,"Kontak digunakan oleh lebih dari satu pelanggan.");
      }
      return row.update({[consentField(channel)]:granted?new Date():null},{transaction});
    });
    return res.json({success:true,message:"Persetujuan promosi diperbarui.",data:{customer}});
  }catch(e){next(e);}
};
module.exports = {
  setMarketingConsent,
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deactivateCustomer: setActive(false),
  reactivateCustomer: setActive(true),
};
