const { QueryTypes, Transaction, ForeignKeyConstraintError } = require("sequelize");
const sequelize = require("../config/database");
const { assertReady, quote } = require("./masterDeletionSchema");

const TYPES = {
  customer: { table: "customers", code: "customer_code", label: "Pelanggan", path: "$.customerId" },
  service: { table: "services", code: "service_code", label: "Layanan", path: "$.items[*].serviceId" },
};
function failure(status, message, code) {
  return Object.assign(new Error(message), { status, code });
}
const historyConflict = (label) => failure(409,
  label + " memiliki riwayat atau relasi bisnis. Data tidak dapat dihapus permanen; nonaktifkan saja.",
  "MASTER_HAS_HISTORY");

async function removeMasterPermanently({ kind, id, actorUserId }) {
  const type = TYPES[kind];
  if (!type || !Number.isSafeInteger(id) || id <= 0) {
    throw failure(400, "ID tidak valid.", "INVALID_ID");
  }
  if (!/^[1-9]\d{0,19}$/.test(String(actorUserId)) ||
      BigInt(actorUserId) > 18446744073709551615n) {
    throw failure(401, "Sesi tidak valid.", "INVALID_SESSION");
  }
  try {
    return await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
      const select = (sql, replacements = {}) => sequelize.query(sql, {
        type: QueryTypes.SELECT, replacements, transaction,
      });
      // Obtain an exclusive parent-row lock first. InnoDB FK checks prevent
      // concurrent child inserts referencing this row until commit/rollback.
      const [row] = await select(
        `SELECT id, ${quote(type.code)} AS entityCode FROM ${quote(type.table)} WHERE id=:id FOR UPDATE`,
        { id }
      );
      if (!row) throw failure(404, type.label + " tidak ditemukan.", "MASTER_NOT_FOUND");

      let schema;
      try {
        schema = await assertReady(sequelize, transaction);
      } catch (error) {
        console.error("[Master deletion] Schema check failed:", error.message);
        throw failure(503, "Fitur hapus permanen belum siap. Hubungi administrator.", "MASTER_DELETE_UNAVAILABLE");
      }
      // Check all inbound links, not just the current known relationships.
      for (const ref of schema.refs.filter(r => r.parentTable === type.table)) {
        const linked = await select(
          `SELECT 1 AS linked FROM ${quote(ref.childTable)} WHERE ${quote(ref.childColumn)}=:id LIMIT 1`,
          { id }
        );
        if (linked.length) throw historyConflict(type.label);
      }

      if(kind==="service"){
        const columns=await select("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='campaigns' AND COLUMN_NAME='checkout_offer'");
        if(columns.length){
          const linked=await select(`SELECT 1 AS linked FROM campaigns
            WHERE JSON_CONTAINS(JSON_EXTRACT(checkout_offer,'$.bundleItems[*].serviceId'),:numericId)=1
            OR JSON_CONTAINS(JSON_EXTRACT(checkout_offer,'$.bundleItems[*].serviceId'),:stringId)=1 LIMIT 1`,
            {numericId:String(id),stringId:JSON.stringify(String(id))});
          if(linked.length)throw historyConflict(type.label);
        }
      }

      // Corrections can change the current customer or service, so preserve
      // old and new snapshots as well (both string and numeric legacy IDs).
      const clauses = ["before_data", "after_data"].flatMap(column =>
        [":stringId", ":numericId"].map(value =>
          `JSON_CONTAINS(JSON_EXTRACT(${column}, '${type.path}'), ${value}) = 1`
        )
      );
      const revisions = await select(
        `SELECT 1 AS linked FROM transaction_revisions WHERE ${clauses.join(" OR ")} LIMIT 1`,
        { stringId: JSON.stringify(String(id)), numericId: String(id) }
      );
      if (revisions.length) throw historyConflict(type.label);

      // Audit entry and physical deletion commit together. Store no contact/PII.
      await sequelize.query(
        `INSERT INTO master_deletion_audits
          (actor_user_id, entity_type, entity_id, entity_code, deleted_at)
         VALUES (:actor, :kind, :id, :code, UTC_TIMESTAMP(3))`,
        { replacements: { actor: String(actorUserId), kind, id, code: row.entityCode }, transaction }
      );
      await sequelize.query(`DELETE FROM ${quote(type.table)} WHERE id=:id`, { replacements: { id }, transaction });
      return { id: String(id), code: row.entityCode, type: kind };
    });
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError || error.parent?.code === "ER_ROW_IS_REFERENCED_2") {
      throw historyConflict(type.label);
    }
    throw error;
  }
}
module.exports = { removeMasterPermanently };
