// Dry run by default. Stop every writer and back up the DB before --apply.
// No data deletion, no disabled foreign key checks, no sequelize.sync().
const { createHash } = require("node:crypto");
require("dotenv").config();
const sequelize = require("../src/config/database");
const { inspectSchema, assertReady, quote, key, RESTRICTIVE } = require("../src/services/masterDeletionSchema");
const apply = process.argv.includes("--apply");
const safeName = (ref) => "fk_md_" + createHash("sha256").update(key(ref) + "." + ref.updateRule).digest("hex").slice(0, 24);

async function main() {
  // DDL intentionally outside transactions. Add restrictive FK BEFORE removing
  // the old cascade so an interrupted migration never leaves the link unguarded.
  const state = await inspectSchema(sequelize);
  if (state.auditExists && !state.auditInnoDB) throw new Error("Audit table exists but is not InnoDB.");
  if (state.auditExists) {
    await sequelize.query("SELECT actor_user_id, entity_type, entity_id, entity_code, deleted_at FROM master_deletion_audits LIMIT 0");
  }
  const restrictive = new Set(state.refs.filter(r => RESTRICTIVE.has(r.deleteRule)).map(r => key(r) + "." + r.updateRule));
  const steps = [];
  for (const ref of state.refs.filter(r => !RESTRICTIVE.has(r.deleteRule))) {
    const k = key(ref) + "." + ref.updateRule;
    if (!restrictive.has(k)) {
      const name = safeName(ref);
      steps.push(`ALTER TABLE ${quote(ref.childTable)} ADD CONSTRAINT ${quote(name)} FOREIGN KEY (${quote(ref.childColumn)}) REFERENCES ${quote(ref.parentTable)} (id) ON DELETE RESTRICT ON UPDATE ${ref.updateRule}`);
      restrictive.add(k);
    }
    steps.push(`ALTER TABLE ${quote(ref.childTable)} DROP FOREIGN KEY ${quote(ref.constraintName)}`);
  }
  if (!state.auditExists) {
    steps.push(`CREATE TABLE IF NOT EXISTS master_deletion_audits (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      actor_user_id BIGINT UNSIGNED NOT NULL,
      entity_type ENUM('customer','service') NOT NULL,
      entity_id BIGINT UNSIGNED NOT NULL,
      entity_code VARCHAR(100) NOT NULL,
      deleted_at DATETIME(3) NOT NULL,
      INDEX idx_master_delete_entity (entity_type, entity_id),
      INDEX idx_master_delete_actor (actor_user_id, deleted_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  }
  for (const sql of steps) {
    console.log((apply ? "APPLY " : "WOULD APPLY ") + sql);
    if (apply) await sequelize.query(sql);
  }
  if (apply || !steps.length) {
    await assertReady(sequelize);
    console.log("MASTER DELETE SCHEMA CHECK OK.");
  } else {
    console.log("Dry run only. No database changes. Backup, stop all writers, then run with --apply.");
  }
}
main().catch(error => {
  console.error("STOPPED: " + error.message);
  console.error("Do not resume production until schema is validated. Migration is resumable; inspect DB first.");
  process.exitCode = 1;
}).finally(() => sequelize.close());
