const { Op } = require("sequelize");
const mysql = require("mysql2/promise");
const { createHash } = require("crypto");
const sequelize = require("../config/database");
const {
  Transaction,
  AnalysisRun,
  RfmResult,
  Segment,
  ClusterResult,
} = require("../models");
const { analyzeRfm } = require("./ml.service");
const {
  expectedRfm,
  inputFingerprint,
  validateMLResult,
  CLUSTER_CODES,
} = require("../utils/analysisValidation");
const { httpError } = require("../utils/account");
const {
  formatWib,
  startOfWibDay,
  endExclusiveWib,
} = require("../utils/businessDate");
const { id, cents, decimal } = require("../utils/coreValidation");

async function runRfmAnalysis(request) {
  const lockName =
    "orlin-analysis-" +
    createHash("sha256")
      .update(process.env.DB_NAME || "")
      .digest("hex")
      .slice(0, 40);
  let db,
    acquired = false,
    run;
  try {
    db = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      connectTimeout: 10000,
    });
    const [[lock]] = await db.execute("SELECT GET_LOCK(?,0) AS acquired", [
      lockName,
    ]);
    acquired = Number(lock.acquired) === 1;
    if (!acquired)
      throw httpError(
        409,
        "Analisis lain sedang berjalan. Tunggu hingga selesai.",
      );
    const assertHeld = async () => {
      const [[row]] = await db.execute(
        "SELECT IS_USED_LOCK(?) = CONNECTION_ID() AS held",
        [lockName],
      );
      if (Number(row.held) !== 1)
        throw httpError(409, "Lock analisis terlepas; ulangi analisis.");
    };
    // Recovery only while owning the same database-wide lock.
    await AnalysisRun.update(
      {
        status: "failed",
        errorMessage: "Run sebelumnya terhenti sebelum selesai.",
      },
      {
        where: {
          id: { [Op.ne]: 4 },
          status: { [Op.in]: ["processing", "pending"] },
        },
      },
    );
    await assertHeld();
    const { name, startDate, endDate, referenceDate, analysisMode, userId } =
      request;
    run = await AnalysisRun.create({
      name,
      startDate,
      endDate,
      referenceDate,
      analysisMode,
      modelVersion: "kmeans-v1",
      preprocessing: "StandardScaler",
      kValue: 4,
      status: "processing",
      createdBy: userId,
    });
    const transactions = await Transaction.findAll({
      where: {
        status: "completed",
        ...(analysisMode === "baseline" ? { source: "historical_import" } : {}),
        transactionDate: {
          [Op.gte]: startOfWibDay(startDate),
          [Op.lt]: endExclusiveWib(endDate),
        },
      },
      attributes: ["id", "customerId", "transactionDate", "totalAmount"],
      order: [["id", "ASC"]],
      limit: 50001,
      raw: true,
    });
    if (!transactions.length)
      throw httpError(
        422,
        "Tidak ada transaksi completed pada periode analisis.",
      );
    if (transactions.length > 50000)
      throw httpError(422, "Maksimal 50000 transaksi per analisis.");
    const payload = transactions.map((t) => ({
      transaction_id: id(t.id),
      customer_id: id(t.customerId),
      transaction_date: formatWib(t.transactionDate),
      total_amount: decimal(cents(t.totalAmount)),
    }));
    const expected = expectedRfm(payload, referenceDate);
    await run.update({
      inputTransactionCount: payload.length,
      inputSha256: inputFingerprint(request, payload),
    });
    const result = validateMLResult(
      await analyzeRfm({ referenceDate, transactions: payload }),
      expected,
      referenceDate,
      payload.length,
    );
    await assertHeld();
    await sequelize.transaction(async (transaction) => {
      const current = await AnalysisRun.findByPk(run.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!current || current.status !== "processing")
        throw httpError(409, "Status run berubah saat analisis.");
      const segments = await Segment.findAll({
        where: { code: { [Op.in]: CLUSTER_CODES } },
        transaction,
      });
      const segmentMap = new Map(segments.map((s) => [s.code, s.id]));
      if (CLUSTER_CODES.some((code) => !segmentMap.has(code)))
        throw httpError(503, "Master segment belum lengkap.");
      await RfmResult.bulkCreate(
        result.rows.map((r) => ({
          analysisRunId: run.id,
          customerId: r.customer_id,
          lastTransactionDate: r.last_transaction_date,
          recency: r.recency,
          frequency: r.frequency,
          monetary: r.monetary,
        })),
        { transaction, validate: true },
      );
      const stored = await RfmResult.findAll({
        where: { analysisRunId: run.id },
        attributes: ["id", "customerId"],
        transaction,
      });
      if (stored.length !== expected.size)
        throw httpError(500, "Penyimpanan RFM tidak konsisten.");
      const ids = new Map(stored.map((r) => [Number(r.customerId), r.id]));
      await ClusterResult.bulkCreate(
        result.rows.map((r) => ({
          analysisRunId: run.id,
          customerId: r.customer_id,
          rfmResultId: ids.get(r.customer_id),
          clusterNumber: r.cluster,
          segmentId: segmentMap.get(r.segment_code),
          silhouetteValue: r.silhouette_value,
        })),
        { transaction, validate: true },
      );
      await current.update(
        {
          totalCustomers: expected.size,
          artifactSha256: result.artifactSha256,
          silhouetteScore: result.metrics.silhouette_score,
          daviesBouldinIndex: result.metrics.davies_bouldin_index,
          calinskiHarabaszScore: result.metrics.calinski_harabasz_score,
          status: "completed",
          errorMessage: null,
          completedAt: new Date(),
        },
        { transaction },
      );
      await assertHeld();
    });
    return await AnalysisRun.findByPk(run.id);
  } catch (error) {
    if (run) {
      try {
        await AnalysisRun.update(
          {
            status: "failed",
            errorMessage:
              error.status && error.status < 500
                ? error.message
                : "Analisis tidak dapat diproses.",
          },
          { where: { id: run.id, status: "processing" } },
        );
      } catch {
        console.error("[Analysis] Gagal mencatat status run.");
      }
    }
    if (error.status) throw error;
    console.error("[Analysis] Internal error:", error.name || "Error");
    throw httpError(500, "Analisis tidak dapat diproses.");
  } finally {
    if (db) {
      if (acquired)
        try {
          await db.execute("SELECT RELEASE_LOCK(?)", [lockName]);
        } catch {}
      try {
        await db.end();
      } catch {
        db.destroy();
      }
    }
  }
}
module.exports = { runRfmAnalysis };
