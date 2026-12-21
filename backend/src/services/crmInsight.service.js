const { addDays } = require("../utils/businessDate");
const sequelize = require("../config/database");

const { QueryTypes } = require("sequelize");

const AT_RISK_THRESHOLD = 30;


// GET ANALYSIS RUN
const getAnalysisRun = async (analysisRunId) => {
  const rows = await sequelize.query(
    `
      SELECT
        id,
        analysis_name,
        start_date,
        end_date,
        reference_date,
        total_customers,
        status,
        analysis_mode,
        model_version,
        artifact_sha256,
        created_at
      FROM analysis_runs
      WHERE id = :analysisRunId
      LIMIT 1
      `,
    {
      replacements: {
        analysisRunId,
      },

      type: QueryTypes.SELECT,
    },
  );

  if (rows.length === 0) {
    const error = new Error("Analysis run tidak ditemukan.");

    error.status = 404;

    throw error;
  }

  const analysis = rows[0];

  if (analysis.status !== "completed") {
    const error = new Error(
      "CRM insight hanya dapat dibuat dari analysis yang completed.",
    );

    error.status = 400;

    throw error;
  }

  return analysis;
};

// SEGMENT DISTRIBUTION
const getSegmentDistribution = async (analysisRunId) => {
  const rows = await sequelize.query(
    `
      SELECT
        s.segment_code AS code,
        s.segment_name AS name,
        COUNT(*) AS total
      FROM cluster_results cr
      INNER JOIN segments s
        ON cr.segment_id = s.id
      WHERE cr.analysis_run_id = :analysisRunId
      GROUP BY
        s.id,
        s.segment_code,
        s.segment_name
      ORDER BY total DESC
      `,
    {
      replacements: {
        analysisRunId,
      },

      type: QueryTypes.SELECT,
    },
  );

  const grandTotal = rows.reduce((total, row) => total + Number(row.total), 0);

  return rows.map((row) => ({
    code: row.code,

    name: row.name,

    total: Number(row.total),

    percentage:
      grandTotal > 0
        ? Number(((Number(row.total) / grandTotal) * 100).toFixed(2))
        : 0,
  }));
};

// TOP SERVICE
const getTopService = async (startDate, endDate, baseline = false) => {
  const rows = await sequelize.query(
    `
      SELECT
        s.id,
        s.service_code AS serviceCode,
        s.service_name AS serviceName,

        SUM(td.quantity)
          AS totalQuantity,

        COUNT(
          DISTINCT t.id
        )
          AS totalTransactions,

        SUM(td.subtotal)
          AS revenue

      FROM transaction_details td

      INNER JOIN transactions t
        ON td.transaction_id = t.id AND t.status = 'completed'

      INNER JOIN services s
        ON td.service_id = s.id

      WHERE
        t.transaction_date >= :startDate AND t.transaction_date < :endDate
        AND (:baseline = 0 OR t.source = 'historical_import')

      GROUP BY
        s.id,
        s.service_code,
        s.service_name

      ORDER BY
        totalQuantity DESC,
        revenue DESC

      LIMIT 1
      `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
        baseline: baseline ? 1 : 0,
      },

      type: QueryTypes.SELECT,
    },
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    id: rows[0].id,

    serviceCode: rows[0].serviceCode,

    serviceName: rows[0].serviceName,

    totalQuantity: Number(rows[0].totalQuantity),

    totalTransactions: Number(rows[0].totalTransactions),

    revenue: Number(rows[0].revenue),
  };
};

// BUILD CRM INSIGHT SNAPSHOT
const buildCRMInsightSnapshot = async (analysisRunId) => {
  const analysis = await getAnalysisRun(analysisRunId);

  const segmentDistribution = await getSegmentDistribution(analysis.id);

  const topService = await getTopService(
    analysis.start_date,
    analysis.end_date,
    analysis.analysis_mode === "baseline" ||
      (Number(analysis.id) === 4 &&
        analysis.start_date === "2023-07-01" &&
        analysis.end_date === "2026-06-30"),
  );

  // Build Insights
  const insights = [];

  // Dominant segment
  if (segmentDistribution.length > 0) {
    const dominant = segmentDistribution[0];

    insights.push({
      type: "crm_dominant_segment",

      severity: "info",

      title: "Segmen Customer Dominan",

      message: `${dominant.name} merupakan segmen terbesar dengan ${dominant.total} customer (${dominant.percentage}%).`,

      data: {
        segment: dominant,
      },
    });
  }

  // At Risk warning
  const atRisk = segmentDistribution.find((item) => item.code === "AT_RISK");

  if (atRisk && atRisk.percentage >= AT_RISK_THRESHOLD) {
    insights.push({
      type: "crm_at_risk_attention",

      severity: "warning",

      title: "Customer At Risk Perlu Perhatian",

      message: `${atRisk.total} customer (${atRisk.percentage}%) berada pada segmen At Risk. Campaign reactivation dapat dipertimbangkan.`,

      data: {
        segment: atRisk,

        threshold: AT_RISK_THRESHOLD,
      },
    });
  }

  // Top service
  if (topService) {
    insights.push({
      type: "crm_top_service",

      severity: "info",

      title: "Layanan Terpopuler",

      message: `${topService.serviceName} menjadi layanan paling banyak digunakan pada periode analisis.`,

      data: {
        service: topService,
      },
    });
  }

  return {
    analysis: {
      id: analysis.id,

      name: analysis.analysis_name,

      startDate: analysis.start_date,

      endDate: analysis.end_date,

      referenceDate: analysis.reference_date,

      totalCustomers: Number(analysis.total_customers),
      analysisMode: analysis.analysis_mode,
    },

    previousAnalysis: null,
    segmentDistribution,
    segmentChanges: [],
    comparison: {
      available: false,
      unit: "percentage_points",
      rule: "disabled",
      atRiskThreshold: AT_RISK_THRESHOLD,
      changeThreshold: null,
      note: "Perbandingan antar hasil analisis tidak digunakan dalam operasional.",
    },

    topService,

    topServiceSource:
      analysis.analysis_mode === "baseline" ||
      (Number(analysis.id) === 4 &&
        analysis.start_date === "2023-07-01" &&
        analysis.end_date === "2026-06-30")
        ? "historical_import_completed_in_analysis_period"
        : "current_completed_transactions_in_analysis_period",

    insights,
  };
};

// CREATE UNIQ INSIGHT NOTIFICATIONS
const { createNotificationForAllUsers } = require("./notification.service");
const generateCRMInsightNotifications = async (
  analysisRunId,
  existingTransaction = null,
) => {
  const snapshot = await buildCRMInsightSnapshot(analysisRunId);
  const persist = async (transaction) => {
    let created = 0,
      skipped = 0;
    for (const insight of snapshot.insights) {
      const result = await createNotificationForAllUsers(
        {
          notificationType: insight.type,
          title: insight.title,
          message: insight.message,
          referenceType: "analysis",
          referenceId: analysisRunId,
        },
        transaction,
      );
      created += result.created;
      skipped += result.skipped;
    }
    return {
      analysisRunId: Number(analysisRunId),
      generatedInsights: snapshot.insights.length,
      notifications: { created, skipped },
    };
  };
  return existingTransaction
    ? persist(existingTransaction)
    : sequelize.transaction(persist);
};
module.exports = {
  buildCRMInsightSnapshot,
  generateCRMInsightNotifications,
};
