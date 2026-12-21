// Defense in depth: all historical FK links to master records must be restrictive.
const { QueryTypes } = require("sequelize");

const EXPECTED = [
  ["transactions", "customer_id", "customers"],
  ["campaign_targets", "customer_id", "customers"],
  ["campaign_delivery_logs", "customer_id", "customers"],
  ["rfm_results", "customer_id", "customers"],
  ["cluster_results", "customer_id", "customers"],
  ["transaction_details", "service_id", "services"],
];
const RESTRICTIVE = new Set(["RESTRICT", "NO ACTION"]);
const quote = (s) => {
  if (!/^[A-Za-z0-9_]+$/.test(s)) throw new Error("Unexpected database identifier");
  return "`" + s + "`";
};
const key = (r) => [r.childTable, r.childColumn, r.parentTable].join(".");
const expectedKeys = new Set(EXPECTED.map(a => a.join(".")));

async function inspectSchema(sequelize, transaction) {
  const query = (sql) => sequelize.query(sql, { type: QueryTypes.SELECT, transaction });
  const [settings] = await query("SELECT DATABASE() AS dbName, @@SESSION.foreign_key_checks AS fkChecks");
  if (!settings?.dbName || Number(settings.fkChecks) !== 1) {
    throw new Error("Database tidak dipilih atau foreign_key_checks tidak aktif.");
  }
  const refs = await query(`
    SELECT k.TABLE_SCHEMA AS childSchema, k.TABLE_NAME AS childTable,
      k.COLUMN_NAME AS childColumn, k.REFERENCED_TABLE_NAME AS parentTable,
      k.REFERENCED_COLUMN_NAME AS parentColumn, k.CONSTRAINT_NAME AS constraintName,
      r.DELETE_RULE AS deleteRule, r.UPDATE_RULE AS updateRule,
      (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE x
       WHERE x.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA AND x.TABLE_NAME=k.TABLE_NAME
         AND x.CONSTRAINT_NAME=k.CONSTRAINT_NAME) AS columnCount
    FROM information_schema.KEY_COLUMN_USAGE k
    JOIN information_schema.REFERENTIAL_CONSTRAINTS r
      ON r.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA
      AND r.TABLE_NAME=k.TABLE_NAME AND r.CONSTRAINT_NAME=k.CONSTRAINT_NAME
    WHERE k.REFERENCED_TABLE_SCHEMA=DATABASE()
      AND k.REFERENCED_TABLE_NAME IN ('customers','services')
  `);
  for (const row of refs) {
    if (row.childSchema !== settings.dbName || row.parentColumn !== "id" ||
        Number(row.columnCount) !== 1) {
      throw new Error("Relasi master tidak sesuai schema yang telah diaudit.");
    }
    [row.childTable, row.childColumn, row.parentTable, row.constraintName].forEach(quote);
    if (!RESTRICTIVE.has(row.deleteRule) && !expectedKeys.has(key(row))) {
      throw new Error("Relasi non-restrictive tambahan perlu ditinjau: " + key(row));
    }
    if (!["CASCADE", "RESTRICT", "NO ACTION", "SET NULL"].includes(row.updateRule)) {
      throw new Error("UPDATE_RULE tidak didukung: " + row.updateRule);
    }
  }
  const present = new Set(refs.map(key));
  for (const name of expectedKeys) {
    if (!present.has(name)) throw new Error("FK wajib tidak ditemukan: " + name);
  }
  const tables = await query(`
    SELECT TABLE_NAME AS tableName, ENGINE AS engine
    FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()
  `);
  const engines = new Map(tables.map(t => [t.tableName, String(t.engine).toUpperCase()]));
  for (const name of ["customers", "services", "transaction_revisions", ...refs.map(r => r.childTable)]) {
    if (engines.get(name) !== "INNODB") throw new Error("Tabel InnoDB wajib: " + name);
  }
  // Verify snapshot columns exist even if no revisions are present.
  await query("SELECT before_data, after_data FROM transaction_revisions LIMIT 0");
  return { refs, auditExists: engines.has("master_deletion_audits"), auditInnoDB: engines.get("master_deletion_audits") === "INNODB" };
}

async function assertReady(sequelize, transaction) {
  const state = await inspectSchema(sequelize, transaction);
  if (!state.auditInnoDB || state.refs.some(r => !RESTRICTIVE.has(r.deleteRule))) {
    throw new Error("Jalankan migrasi master deletion sebelum menggunakan fitur.");
  }
  await sequelize.query(
    "SELECT actor_user_id, entity_type, entity_id, entity_code, deleted_at FROM master_deletion_audits LIMIT 0",
    { type: QueryTypes.SELECT, transaction }
  );
  return state;
}
module.exports = { inspectSchema, assertReady, quote, key, RESTRICTIVE };
