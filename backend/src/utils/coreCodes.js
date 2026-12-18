const { randomBytes } = require("node:crypto");
const { UniqueConstraintError } = require("sequelize");
const { httpError } = require("./account");
const { formatWib } = require("./businessDate");
const randomCode = (prefix) => prefix + randomBytes(10).toString("hex").toUpperCase();
const transactionCode = () => "TRX" + formatWib().replaceAll("-", "") + randomBytes(10).toString("hex").toUpperCase();
const isUniqueFor = (error, field) => error instanceof UniqueConstraintError &&
  (Object.hasOwn(error.fields || {}, field) || (error.errors || []).some((e) => e.path === field));

async function retryCode(create, columns) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try { return await create(); }
    catch (error) {
      if (columns.some((field) => isUniqueFor(error, field))) continue;
      if (error instanceof UniqueConstraintError) throw httpError(409, "Data unik sudah digunakan.");
      throw error;
    }
  }
  throw httpError(503, "Gagal membuat kode unik. Silakan ulangi.");
}
module.exports = { randomCode, transactionCode, retryCode };
