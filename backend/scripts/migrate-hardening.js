"use strict";
require("dotenv").config();
const mysql = require("mysql2/promise");
const { createHash } = require("node:crypto");

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const apply = args.includes("--apply");
const database = process.env.DB_NAME;

if (
  checkOnly === apply ||
  !database ||
  !process.env.DB_HOST ||
  !process.env.DB_USER ||
  (apply && !args.includes("--database=" + database))
) {
  console.error(
    "Gunakan --check atau --apply --database=<DB_NAME>. Periksa DB_HOST/DB_NAME/DB_USER.",
  );
  process.exit(1);
}

const expectedTables = [
  "users",
  "customers",
  "services",
  "transactions",
  "transaction_details",
  "analysis_runs",
  "rfm_results",
  "cluster_results",
  "segments",
  "promotion_strategies",
  "campaigns",
  "campaign_targets",
  "campaign_delivery_logs",
  "notifications",
  "settings",
  "chat_sessions",
  "chat_messages",
];
const quote = (name) => "`" + name.replaceAll("`", "``") + "`";

async function query(db, sql, values = []) {
  const [rows] = await db.execute(sql, values);
  return rows;
}

async function getColumn(db, table, column) {
  const rows = await query(
    db,
    `
    SELECT COLUMN_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS defaultValue
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
  `,
    [table, column],
  );
  return rows[0];
}

async function addColumn(
  db,
  table,
  column,
  definition,
  expectedType,
  nullable,
  defaultValue,
) {
  let actual = await getColumn(db, table, column);
  if (!actual) {
    await db.query(
      `ALTER TABLE ${quote(table)} ADD COLUMN ${quote(column)} ${definition}`,
    );
    console.log("ADD", table + "." + column);
    actual = await getColumn(db, table, column);
  }
  if (
    !actual ||
    actual.type.toLowerCase() !== expectedType.toLowerCase() ||
    actual.nullable !== nullable ||
    (defaultValue !== undefined &&
      String(actual.defaultValue) !== String(defaultValue))
  ) {
    throw new Error(
      `Struktur tidak sesuai: ${table}.${column}. Hentikan, jangan ALTER manual.`,
    );
  }
}

async function indexRows(db, table, name) {
  return query(
    db,
    `
    SELECT COLUMN_NAME AS columnName, NON_UNIQUE AS nonUnique
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
    ORDER BY SEQ_IN_INDEX
  `,
    [table, name],
  );
}

async function ensureIndex(
  db,
  table,
  name,
  columns,
  unique = false,
  create = true,
) {
  let rows = await indexRows(db, table, name);
  if (!rows.length && create) {
    await db.query(
      `ALTER TABLE ${quote(table)} ADD ${unique ? "UNIQUE " : ""}INDEX ${quote(name)} (${columns.map(quote).join(", ")})`,
    );
    console.log("ADD INDEX", table + "." + name);
    rows = await indexRows(db, table, name);
  }
  if (
    rows.length !== columns.length ||
    rows.some(
      (r, i) =>
        r.columnName !== columns[i] || Number(r.nonUnique) !== (unique ? 0 : 1),
    )
  ) {
    throw new Error(`Index tidak sesuai: ${table}.${name}`);
  }
}

async function ensureCancelFk(db) {
  const read = () =>
    query(
      db,
      `
    SELECT k.COLUMN_NAME AS col, k.REFERENCED_TABLE_NAME AS refTable,
      k.REFERENCED_COLUMN_NAME AS refCol, r.DELETE_RULE AS deleteRule
    FROM information_schema.KEY_COLUMN_USAGE k
    JOIN information_schema.REFERENTIAL_CONSTRAINTS r
      ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
      AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
      AND r.TABLE_NAME = k.TABLE_NAME
    WHERE k.TABLE_SCHEMA = DATABASE() AND k.TABLE_NAME = 'transactions'
      AND k.CONSTRAINT_NAME = 'fk_transactions_cancelled_by'
  `,
    );
  let rows = await read();
  if (!rows.length) {
    await db.query(`
      ALTER TABLE transactions ADD CONSTRAINT fk_transactions_cancelled_by
      FOREIGN KEY (cancelled_by) REFERENCES users(id)
      ON DELETE SET NULL ON UPDATE CASCADE
    `);
    rows = await read();
  }
  if (
    rows.length !== 1 ||
    rows[0].col !== "cancelled_by" ||
    rows[0].refTable !== "users" ||
    rows[0].refCol !== "id" ||
    rows[0].deleteRule !== "SET NULL"
  ) {
    throw new Error("FK cancelled_by tidak sesuai.");
  }
}

async function preflight(db) {
  const tables = await query(
    db,
    `
    SELECT TABLE_NAME AS name, ENGINE AS engine
    FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()
  `,
  );
  for (const name of expectedTables) {
    const table = tables.find((t) => t.name === name);
    if (!table || table.engine !== "InnoDB")
      throw new Error("Tabel InnoDB tidak ditemukan: " + name);
  }
  const [accounts] = await query(
    db,
    `
    SELECT COUNT(*) AS total, COALESCE(SUM(role = 'owner' AND is_active = 1), 0) AS activeOwners FROM users
  `,
  );
  if (Number(accounts.total) > 0 && Number(accounts.activeOwners) === 0) {
    throw new Error("Tidak ada owner aktif. Periksa akun sebelum migrasi.");
  }
  await ensureIndex(
    db,
    "rfm_results",
    "uq_rfm_analysis_customer",
    ["analysis_run_id", "customer_id"],
    true,
    false,
  );
  await ensureIndex(
    db,
    "cluster_results",
    "uq_cluster_analysis_customer",
    ["analysis_run_id", "customer_id"],
    true,
    false,
  );
  await ensureIndex(
    db,
    "campaign_targets",
    "uq_campaign_target",
    ["campaign_id", "customer_id"],
    true,
    false,
  );

  const rfm = await getColumn(db, "rfm_results", "last_transaction_date");
  if (!rfm || !["date", "datetime"].includes(rfm.type.toLowerCase())) {
    throw new Error(
      "Tipe terakhir transaksi RFM berbeda dari schema yang diaudit.",
    );
  }
  if (rfm.type.toLowerCase() === "datetime") {
    const [row] = await query(
      db,
      `
      SELECT COUNT(*) AS total FROM rfm_results
      WHERE last_transaction_date IS NOT NULL
        AND TIME(last_transaction_date) <> '00:00:00'
    `,
    );
    if (Number(row.total) !== 0) {
      throw new Error(
        "RFM memiliki " +
          row.total +
          " nilai waktu bukan tengah malam. Konversi DATE dihentikan agar tidak kehilangan informasi.",
      );
    }
  }

  const delivery = await getColumn(db, "campaign_delivery_logs", "status");
  if (
    !delivery ||
    ![
      "enum('pending','sent','failed')",
      "enum('pending','simulated','sent','failed')",
      "enum('pending','simulated','sent','failed','sending','accepted','unknown','skipped','delivered')",
    ].includes(delivery.type)
  ) {
    throw new Error("Enum delivery log berbeda dari schema yang diaudit.");
  }
}

async function snapshot(db) {
  const counts = {};
  for (const name of expectedTables) {
    const [row] = await query(
      db,
      `SELECT CAST(COUNT(*) AS CHAR) AS total FROM ${quote(name)}`,
    );
    counts[name] = row.total;
  }
  const [transactions] = await query(
    db,
    `
    SELECT CAST(COALESCE(SUM(total_amount), 0) AS CHAR) AS totalAmount,
      CAST(COALESCE(SUM(CASE WHEN source = 'historical_import' THEN 1 ELSE 0 END), 0) AS CHAR) AS historical
    FROM transactions
  `,
  );
  const baseline = await query(
    db,
    `
    SELECT CAST(a.id AS CHAR) AS analysisId, s.segment_code AS segmentCode,
      CAST(COUNT(*) AS CHAR) AS total
    FROM analysis_runs a
    JOIN cluster_results c ON c.analysis_run_id = a.id
    JOIN segments s ON s.id = c.segment_id
    WHERE a.id = 4
    GROUP BY a.id, s.segment_code ORDER BY s.segment_code
  `,
  );
  return { counts, transactions, baseline };
}

const migrations = [
  {
    version: "001_auth_sessions",
    async up(db) {
      await addColumn(
        db,
        "users",
        "must_change_password",
        "TINYINT(1) NOT NULL DEFAULT 1",
        "tinyint(1)",
        "NO",
        1,
      );
      await db.query(`
        CREATE TABLE IF NOT EXISTS auth_sessions (
          id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
          user_id BIGINT UNSIGNED NOT NULL,
          expires_at DATETIME(3) NOT NULL,
          revoked_at DATETIME(3) NULL DEFAULT NULL,
          created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          INDEX idx_auth_session_user (user_id, revoked_at, expires_at),
          INDEX idx_auth_session_expiry (expires_at),
          CONSTRAINT fk_auth_session_user FOREIGN KEY (user_id)
            REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
      for (const [column, type, nullable] of [
        ["id", "char(36)", "NO"],
        ["user_id", "bigint unsigned", "NO"],
        ["expires_at", "datetime(3)", "NO"],
        ["revoked_at", "datetime(3)", "YES"],
        ["created_at", "datetime(3)", "NO"],
      ]) {
        const actual = await getColumn(db, "auth_sessions", column);
        if (!actual || actual.type !== type || actual.nullable !== nullable) {
          throw new Error("Struktur auth_sessions tidak sesuai: " + column);
        }
      }
      await ensureIndex(db, "auth_sessions", "PRIMARY", ["id"], true, false);
      await ensureIndex(
        db,
        "auth_sessions",
        "idx_auth_session_user",
        ["user_id", "revoked_at", "expires_at"],
        false,
        false,
      );
      await ensureIndex(
        db,
        "auth_sessions",
        "idx_auth_session_expiry",
        ["expires_at"],
        false,
        false,
      );
      const [fk] = await query(
        db,
        `
        SELECT REFERENCED_TABLE_NAME AS refTable, REFERENCED_COLUMN_NAME AS refCol, COLUMN_NAME AS col
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'auth_sessions'
          AND CONSTRAINT_NAME = 'fk_auth_session_user'
      `,
      );
      if (
        !fk ||
        fk.col !== "user_id" ||
        fk.refTable !== "users" ||
        fk.refCol !== "id"
      ) {
        throw new Error("FK auth_sessions tidak sesuai.");
      }
    },
  },
  {
    version: "002_data_integrity",
    async up(db) {
      // Older baseline schema did not have this column; actual local DB does.
      if (!(await getColumn(db, "analysis_runs", "updated_at"))) {
        await db.query(
          "ALTER TABLE analysis_runs ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
        );
      }
      await addColumn(
        db,
        "analysis_runs",
        "completed_at",
        "TIMESTAMP NULL DEFAULT NULL",
        "timestamp",
        "YES",
        null,
      );

      // All existing records intentionally remain completed and otherwise unchanged.
      await addColumn(
        db,
        "transactions",
        "status",
        "ENUM('completed','cancelled') NOT NULL DEFAULT 'completed'",
        "enum('completed','cancelled')",
        "NO",
        "completed",
      );
      await addColumn(
        db,
        "transactions",
        "cancelled_at",
        "DATETIME NULL DEFAULT NULL",
        "datetime",
        "YES",
        null,
      );
      await addColumn(
        db,
        "transactions",
        "cancelled_by",
        "BIGINT UNSIGNED NULL DEFAULT NULL",
        "bigint unsigned",
        "YES",
        null,
      );
      await addColumn(
        db,
        "transactions",
        "cancellation_reason",
        "VARCHAR(255) NULL DEFAULT NULL",
        "varchar(255)",
        "YES",
        null,
      );
      await ensureIndex(db, "transactions", "idx_transactions_status_date", [
        "status",
        "transaction_date",
      ]);
      await ensureCancelFk(db);

      // A nullable key deliberately avoids rewriting old notifications.
      await addColumn(
        db,
        "notifications",
        "dedupe_key",
        "VARCHAR(191) NULL DEFAULT NULL",
        "varchar(191)",
        "YES",
        null,
      );
      await ensureIndex(
        db,
        "notifications",
        "uq_notifications_user_dedupe",
        ["user_id", "dedupe_key"],
        true,
      );

      if (
        (await getColumn(db, "rfm_results", "last_transaction_date")).type !==
        "date"
      ) {
        // preflight has verified that no meaningful time components will be lost.
        await db.query(
          "ALTER TABLE rfm_results MODIFY COLUMN last_transaction_date DATE NULL DEFAULT NULL",
        );
      }

      if (
        (await getColumn(db, "campaign_delivery_logs", "status")).type ===
        "enum('pending','sent','failed')"
      ) {
        await db.query(
          "ALTER TABLE campaign_delivery_logs MODIFY COLUMN status ENUM('pending','simulated','sent','failed') NOT NULL DEFAULT 'pending'",
        );
      }
    },
  },
  {
    version: "003_core_crm_analysis_metadata",
    async up(db) {
      await addColumn(
        db,
        "transactions",
        "revision",
        "INT UNSIGNED NOT NULL DEFAULT 0",
        "int unsigned",
        "NO",
        0,
      );
      await addColumn(
        db,
        "analysis_runs",
        "analysis_mode",
        "ENUM('legacy','baseline','operational','custom') NOT NULL DEFAULT 'legacy'",
        "enum('legacy','baseline','operational','custom')",
        "NO",
        "legacy",
      );
      await addColumn(
        db,
        "analysis_runs",
        "input_transaction_count",
        "INT UNSIGNED NULL DEFAULT NULL",
        "int unsigned",
        "YES",
        null,
      );
      await addColumn(
        db,
        "analysis_runs",
        "input_sha256",
        "CHAR(64) NULL DEFAULT NULL",
        "char(64)",
        "YES",
        null,
      );
      await addColumn(
        db,
        "analysis_runs",
        "artifact_sha256",
        "CHAR(64) NULL DEFAULT NULL",
        "char(64)",
        "YES",
        null,
      );
      await ensureIndex(db, "analysis_runs", "idx_analysis_mode_status_ref", [
        "analysis_mode",
        "status",
        "reference_date",
      ]);
      await db.query(`
        CREATE TABLE IF NOT EXISTS transaction_revisions (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          transaction_id BIGINT UNSIGNED NOT NULL,
          actor_user_id BIGINT UNSIGNED NULL,
          revision INT UNSIGNED NOT NULL,
          action ENUM('corrected','cancelled') NOT NULL,
          before_data JSON NOT NULL,
          after_data JSON NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uq_transaction_revision (transaction_id, revision),
          KEY idx_transaction_revision_actor (actor_user_id),
          CONSTRAINT fk_transaction_revision_transaction FOREIGN KEY (transaction_id)
            REFERENCES transactions(id) ON DELETE RESTRICT ON UPDATE CASCADE,
          CONSTRAINT fk_transaction_revision_actor FOREIGN KEY (actor_user_id)
            REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
      for (const [column, type, nullable] of [
        ["id", "bigint unsigned", "NO"],
        ["transaction_id", "bigint unsigned", "NO"],
        ["actor_user_id", "bigint unsigned", "YES"],
        ["revision", "int unsigned", "NO"],
        ["action", "enum('corrected','cancelled')", "NO"],
        ["before_data", "json", "NO"],
        ["after_data", "json", "NO"],
        ["created_at", "timestamp", "NO"],
      ]) {
        const actual = await getColumn(db, "transaction_revisions", column);
        if (!actual || actual.type !== type || actual.nullable !== nullable) {
          throw new Error(
            "Struktur transaction_revisions tidak sesuai: " + column,
          );
        }
      }
      await ensureIndex(
        db,
        "transaction_revisions",
        "PRIMARY",
        ["id"],
        true,
        false,
      );
      await ensureIndex(
        db,
        "transaction_revisions",
        "uq_transaction_revision",
        ["transaction_id", "revision"],
        true,
        false,
      );
      const fks = await query(
        db,
        `
        SELECT COLUMN_NAME AS col, REFERENCED_TABLE_NAME AS refTable, REFERENCED_COLUMN_NAME AS refCol
        FROM information_schema.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transaction_revisions'
          AND REFERENCED_TABLE_NAME IS NOT NULL
      `,
      );
      for (const [col, table] of [
        ["transaction_id", "transactions"],
        ["actor_user_id", "users"],
      ]) {
        if (
          !fks.some(
            (fk) =>
              fk.col === col && fk.refTable === table && fk.refCol === "id",
          )
        ) {
          throw new Error("FK transaction_revisions tidak sesuai: " + col);
        }
      }
    },
  },

  {
    version: "004_campaign_lifecycle_timestamps",
    async up(db) {
      for (const column of [
        "targets_frozen_at",
        "simulated_at",
        "scheduled_at",
        "started_at",
        "completed_at",
        "cancelled_at",
      ]) {
        await addColumn(
          db,
          "campaigns",
          column,
          "DATETIME(3) NULL DEFAULT NULL",
          "datetime(3)",
          "YES",
          null,
        );
      }
      await addColumn(
        db,
        "campaigns",
        "last_transition_source",
        "ENUM('manual','scheduler') NULL DEFAULT NULL",
        "enum('manual','scheduler')",
        "YES",
        null,
      );
      await addColumn(
        db,
        "campaigns",
        "last_transition_reason",
        "VARCHAR(100) NULL DEFAULT NULL",
        "varchar(100)",
        "YES",
        null,
      );
      await ensureIndex(db, "campaigns", "idx_campaign_due_start", [
        "delivery_mode",
        "status",
        "start_datetime",
      ]);
      await ensureIndex(db, "campaigns", "idx_campaign_due_end", [
        "delivery_mode",
        "status",
        "end_datetime",
      ]);
      await ensureIndex(
        db,
        "settings",
        "setting_key",
        ["setting_key"],
        true,
        false,
      );
    },
  },
];

async function main() {
  let db;
  let locked = false;
  const lockName =
    "orlin-migrate-" +
    createHash("sha256").update(database).digest("hex").slice(0, 40);

  try {
    db = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      database,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD || "",
      multipleStatements: false,
      supportBigNumbers: true,
      bigNumberStrings: true,
      timezone: "+00:00",
      connectTimeout: 10000,
    });
    const [info] = await query(
      db,
      "SELECT DATABASE() AS db, VERSION() AS version",
    );
    if (info.db !== database || !/^8\./.test(info.version)) {
      throw new Error(
        "Runner ini dibuat untuk MySQL 8.x dan DB_NAME yang sesuai.",
      );
    }
    console.log("Database:", info.db, "| MySQL:", info.version);

    if (apply) {
      const [lock] = await query(db, "SELECT GET_LOCK(?, 10) AS acquired", [
        lockName,
      ]);
      if (Number(lock.acquired) !== 1)
        throw new Error("Tidak dapat mengambil migration lock.");
      locked = true;
    }

    await preflight(db);
    const before = await snapshot(db);
    console.log("PRECHECK:", JSON.stringify(before, null, 2));

    if (checkOnly) {
      console.log("CHECK OK - database belum diubah.");
      return;
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(100) PRIMARY KEY,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    for (const migration of migrations) {
      const rows = await query(
        db,
        "SELECT version FROM schema_migrations WHERE version = ?",
        [migration.version],
      );
      if (rows.length) {
        console.log("SKIP", migration.version);
        continue;
      }
      await migration.up(db);
      await query(db, "INSERT INTO schema_migrations(version) VALUES(?)", [
        migration.version,
      ]);
      console.log("APPLIED", migration.version);
    }

    await preflight(db);
    const after = await snapshot(db);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      throw new Error(
        "Snapshot aggregate sebelum/sesudah berbeda. Jangan jalankan backend; periksa database dan backup.",
      );
    }
    console.log("POSTCHECK:", JSON.stringify(after, null, 2));
    console.log(
      "MIGRATION OK - jumlah row, total transaksi, dan distribusi baseline sama.",
    );
  } catch (error) {
    // Never print passwords, SQL bind values, or an entire connection error object.
    console.error("MIGRATION FAILED:", error.code || error.message);
    console.error(
      "Jangan hapus tabel atau mengulang ALTER manual. Cek output; DDL MySQL dapat sudah ter-commit sebagian.",
    );
    process.exitCode = 1;
  } finally {
    if (db) {
      if (locked) {
        try {
          await query(db, "SELECT RELEASE_LOCK(?)", [lockName]);
        } catch {}
      }
      await db.end();
    }
  }
}

main();
