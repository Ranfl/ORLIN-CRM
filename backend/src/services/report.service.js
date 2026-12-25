const sequelize = require("../config/database");

const { QueryTypes } = require("sequelize");
const { resolveRange, fillMonths } = require("../utils/calendarPolicy");
const { addDays } = require("../utils/businessDate");
const { httpError } = require("../utils/account");
const { AnalysisRun } = require("../models");

// RESOLVE REPORT PERIOD
const resolvePeriod = async (startDate = null, endDate = null) => {
  if (startDate && endDate) return resolveRange(startDate, endDate, null, null);
  const [row] = await sequelize.query(
    `
    SELECT DATE_FORMAT(MIN(transaction_date),'%Y-%m-%d') AS minDate,
           DATE_FORMAT(MAX(transaction_date),'%Y-%m-%d') AS maxDate
    FROM transactions WHERE status='completed'
  `,
    { type: QueryTypes.SELECT },
  );
  return resolveRange(startDate, endDate, row?.minDate, row?.maxDate);
};

// OVERVIEW REPORT
const getOverviewReport = async (startDate, endDate) => {
  const transactionRows = await sequelize.query(
    `
      SELECT

        COUNT(*) AS totalTransactions,

        COUNT(
          DISTINCT customer_id
        ) AS uniqueCustomers,

        COALESCE(
          SUM(total_amount),
          0
        ) AS totalRevenue,
        COALESCE(SUM(other_fee),0) AS totalOtherFees,
        COALESCE(SUM(promotion_discount),0) AS totalPromotionDiscount,
        COUNT(CASE WHEN promo_campaign_id IS NOT NULL THEN 1 END) AS transactionsWithPromo,

        COALESCE(
          AVG(total_amount),
          0
        ) AS averageTransactionValue,

        COALESCE(
          MIN(total_amount),
          0
        ) AS minimumTransaction,

        COALESCE(
          MAX(total_amount),
          0
        ) AS maximumTransaction

      FROM transactions

      WHERE
        status = 'completed' AND
        transaction_date >= :startDate AND transaction_date < :endDate
      `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  const newCustomerRows = await sequelize.query(
    `
      SELECT
        COUNT(*) AS totalNewCustomers

      FROM (

        SELECT
          customer_id,
          MIN(transaction_date)
            AS firstTransaction

        FROM transactions
        WHERE status = 'completed'

        GROUP BY customer_id

        HAVING
          MIN(transaction_date) >= :startDate AND MIN(transaction_date) < :endDate

      ) AS first_transactions
      `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  const customerRows = await sequelize.query(
    `
      SELECT

        COUNT(*) AS totalCustomers,

        SUM(
          CASE
            WHEN is_active = 1
            THEN 1
            ELSE 0
          END
        ) AS activeCustomers,

        SUM(
          CASE
            WHEN is_active = 0
            THEN 1
            ELSE 0
          END
        ) AS inactiveCustomers

      FROM customers
      `,
    {
      type: QueryTypes.SELECT,
    },
  );

  return {
    customerScope: "current_master",
    totalCustomers: Number(customerRows[0]?.totalCustomers || 0),

    activeCustomers: Number(customerRows[0]?.activeCustomers || 0),

    inactiveCustomers: Number(customerRows[0]?.inactiveCustomers || 0),

    uniqueCustomers: Number(transactionRows[0]?.uniqueCustomers || 0),

    newCustomers: Number(newCustomerRows[0]?.totalNewCustomers || 0),

    totalTransactions: Number(transactionRows[0]?.totalTransactions || 0),

    totalRevenue: Number(transactionRows[0]?.totalRevenue || 0),
    totalRevenueExact: String(transactionRows[0]?.totalRevenue ?? "0.00"),
    totalOtherFees: String(transactionRows[0]?.totalOtherFees ?? "0.00"),
    totalPromotionDiscount: String(transactionRows[0]?.totalPromotionDiscount ?? "0.00"),
    transactionsWithPromo: Number(transactionRows[0]?.transactionsWithPromo ?? 0),

    averageTransactionValue: Number(
      Number(transactionRows[0]?.averageTransactionValue || 0).toFixed(2),
    ),

    minimumTransaction: Number(transactionRows[0]?.minimumTransaction || 0),

    maximumTransaction: Number(transactionRows[0]?.maximumTransaction || 0),
  };
};

// TRANSACTION REPORT
const getTransactionReport = async (startDate, endDate) => {
  // Monthly trend
  const monthlyTrend = await sequelize.query(
    `
      SELECT

        DATE_FORMAT(
          transaction_date,
          '%Y-%m'
        ) AS month,

        COUNT(*) AS totalTransactions,

        COUNT(
          DISTINCT customer_id
        ) AS uniqueCustomers,

        COALESCE(
          SUM(total_amount),
          0
        ) AS revenue,

        COALESCE(
          AVG(total_amount),
          0
        ) AS averageTransactionValue

      FROM transactions

      WHERE
        status = 'completed' AND
        transaction_date >= :startDate AND transaction_date < :endDate

      GROUP BY
        DATE_FORMAT(
          transaction_date,
          '%Y-%m'
        )

      ORDER BY
        month ASC
      `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  // Top services
  const topServices = await sequelize.query(
    `
      SELECT

        s.id,

        s.service_code
          AS serviceCode,

        s.service_name
          AS serviceName,

        SUM(td.quantity)
          AS totalQuantity,

        COUNT(
          DISTINCT t.id
        ) AS totalTransactions,

        COALESCE(
          SUM(td.subtotal),
          0
        ) AS revenue

      FROM transaction_details td

      INNER JOIN transactions t
        ON td.transaction_id = t.id AND t.status = 'completed'

      INNER JOIN services s
        ON td.service_id = s.id

      WHERE
        t.transaction_date >= :startDate AND t.transaction_date < :endDate

      GROUP BY
        s.id,
        s.service_code,
        s.service_name

      ORDER BY
        totalQuantity DESC,
        revenue DESC,
        s.id ASC

      LIMIT 10
      `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  // Keep whitespace before named replacements. Sequelize 6 does not
  // recognize a replacement immediately after the '<' operator.
  const [gross] = await sequelize.query(
    `SELECT COALESCE(SUM(d.subtotal), 0) AS grossServiceRevenue
     FROM transaction_details d
     JOIN transactions t ON t.id = d.transaction_id
     WHERE t.status = 'completed'
       AND t.transaction_date >= :startDate AND t.transaction_date < :endDate`,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,
        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },
      type: QueryTypes.SELECT,
    },
  );
  // Top customers
  const topCustomers = await sequelize.query(
    `
      SELECT

        c.id,

        c.customer_code
          AS customerCode,

        c.name,

        COUNT(t.id)
          AS totalTransactions,

        COALESCE(
          SUM(t.total_amount),
          0
        ) AS totalSpending

      FROM transactions t

      INNER JOIN customers c
        ON t.customer_id = c.id

      WHERE
        t.status = 'completed' AND
        t.transaction_date >= :startDate AND t.transaction_date < :endDate

      GROUP BY
        c.id,
        c.customer_code,
        c.name

      ORDER BY
        totalSpending DESC,
        totalTransactions DESC

      LIMIT 10
      `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  return {
    grossServiceRevenue: Number(gross?.grossServiceRevenue || 0),
    monthlyTrend: fillMonths(
      monthlyTrend.map((row) => ({
        month: row.month,

        totalTransactions: Number(row.totalTransactions),

        uniqueCustomers: Number(row.uniqueCustomers),

        revenue: Number(row.revenue),

        averageTransactionValue: Number(
          Number(row.averageTransactionValue).toFixed(2),
        ),
      })),
      startDate,
      endDate,
      {
        totalTransactions: 0,
        uniqueCustomers: 0,
        revenue: 0,
        averageTransactionValue: 0,
      },
    ),

    topServices: topServices.map((row) => ({
      id: Number(row.id),

      serviceCode: row.serviceCode,

      serviceName: row.serviceName,

      totalQuantity: Number(row.totalQuantity),

      totalTransactions: Number(row.totalTransactions),

      revenue: Number(row.revenue),
    })),

    topCustomers: topCustomers.map((row) => ({
      id: Number(row.id),

      customerCode: row.customerCode,

      name: row.name,

      totalTransactions: Number(row.totalTransactions),

      totalSpending: Number(row.totalSpending),
    })),
  };
};

// RESOLVE ANALYSIS
const resolveAnalysis = async (analysisRunId = null) => {
  if (analysisRunId !== null) {
    const row = await AnalysisRun.findByPk(analysisRunId, {
      attributes: ["id", "status"],
    });
    if (!row) throw httpError(404, "Analysis run tidak ditemukan.");
    if (row.status !== "completed")
      throw httpError(409, "Analysis run belum completed.");
  }
  let query = `
      SELECT

        id,

        analysis_name
          AS analysisName,

        start_date
          AS startDate,

        end_date
          AS endDate,

        reference_date
          AS referenceDate,

        total_customers
          AS totalCustomers,

        model_version
          AS modelVersion,

        analysis_mode AS analysisMode,
        artifact_sha256 AS artifactSha256,

        k_value
          AS kValue,

        silhouette_score
          AS silhouetteScore,

        davies_bouldin_index
          AS daviesBouldinIndex,

        calinski_harabasz_index
          AS calinskiHarabaszScore,

        status

      FROM analysis_runs

      WHERE
        status = 'completed'
    `;

  const replacements = {};

  if (analysisRunId) {
    query += `
        AND id = :analysisRunId
      `;

    replacements.analysisRunId = analysisRunId;
  } else {
    query += " AND (analysis_mode IN ('operational','baseline') OR id = 4)";
  }

  query += `
      ORDER BY
        (analysis_mode = 'operational') DESC,
        reference_date DESC,
        created_at DESC,
        id DESC

      LIMIT 1
    `;

  const rows = await sequelize.query(query, {
    replacements,

    type: QueryTypes.SELECT,
  });

  return rows.length > 0 ? rows[0] : null;
};

// SEGMENTATION REPORT
const getSegmentationReport = async (analysisRunId = null) => {
  const analysis = await resolveAnalysis(analysisRunId);

  if (!analysis) {
    return {
      analysis: null,

      distribution: [],
    };
  }

  const rows = await sequelize.query(
    `
        SELECT

          s.segment_code
            AS code,

          s.segment_name
            AS name,

          s.default_objective
            AS objective,

          COUNT(cr.id) AS total,
          AVG(r.recency) AS averageRecency,
          AVG(r.frequency) AS averageFrequency,
          AVG(r.monetary) AS averageMonetary
        FROM segments s
        LEFT JOIN cluster_results cr ON cr.segment_id=s.id AND cr.analysis_run_id=:analysisRunId
        LEFT JOIN rfm_results r ON cr.rfm_result_id=r.id
        WHERE s.segment_code IN ('VVIP','LOYAL','AT_RISK','INACTIVE')

        GROUP BY
          s.id,
          s.segment_code,
          s.segment_name,
          s.default_objective

        ORDER BY
          total DESC
        `,
    {
      replacements: {
        analysisRunId: analysis.id,
      },

      type: QueryTypes.SELECT,
    },
  );

  const grandTotal = rows.reduce((total, row) => total + Number(row.total), 0);

  return {
    analysis: {
      id: Number(analysis.id),

      analysisName: analysis.analysisName,

      startDate: analysis.startDate,

      endDate: analysis.endDate,

      referenceDate: analysis.referenceDate,

      totalCustomers: Number(analysis.totalCustomers),

      modelVersion: analysis.modelVersion,
      analysisMode: analysis.analysisMode,
      artifactSha256: analysis.artifactSha256,

      kValue: Number(analysis.kValue),

      metrics: {
        silhouetteScore:
          analysis.silhouetteScore == null
            ? null
            : Number(analysis.silhouetteScore),

        daviesBouldinIndex:
          analysis.daviesBouldinIndex == null
            ? null
            : Number(analysis.daviesBouldinIndex),

        calinskiHarabaszScore:
          analysis.calinskiHarabaszScore == null
            ? null
            : Number(analysis.calinskiHarabaszScore),
      },
    },

    distribution: rows.map((row) => ({
      code: row.code,

      name: row.name,

      objective: row.objective,

      total: Number(row.total),

      percentage:
        grandTotal > 0
          ? Number(((Number(row.total) / grandTotal) * 100).toFixed(2))
          : 0,

      rfm: {
        averageRecency:
          row.averageRecency == null
            ? null
            : Number(Number(row.averageRecency).toFixed(2)),

        averageFrequency:
          row.averageFrequency == null
            ? null
            : Number(Number(row.averageFrequency).toFixed(2)),

        averageMonetary:
          row.averageMonetary == null
            ? null
            : Number(Number(row.averageMonetary).toFixed(2)),
      },
    })),
  };
};

// CAMPAIGN REPORT
const getCampaignReport = async (startDate, endDate) => {
  const rows = await sequelize.query(
    `
        SELECT

          c.id,

          c.campaign_code
            AS campaignCode,

          c.campaign_name
            AS campaignName,

          c.status, c.deleted_at AS deletedAt,

          c.delivery_mode
            AS deliveryMode,

          c.promotion_type
            AS promotionType,

          c.promotion_value
            AS promotionValue,

          c.promotion_unit
            AS promotionUnit,

          c.start_datetime
            AS startDatetime,

          c.end_datetime
            AS endDatetime,

          s.segment_code
            AS segmentCode,

          s.segment_name
            AS segmentName,

          ps.strategy_name
            AS strategyName,

          (
            SELECT COUNT(*)
            FROM campaign_targets ct
            WHERE
              ct.campaign_id = c.id
          ) AS totalTargets,

          (
            SELECT COUNT(*)
            FROM campaign_delivery_logs cdl
            WHERE
              cdl.campaign_id = c.id
              AND cdl.status = 'sent'
          ) AS sentCount,

          (
            SELECT COUNT(*)
            FROM campaign_delivery_logs cdl
            WHERE
              cdl.campaign_id = c.id
              AND cdl.status = 'simulated'
          ) AS simulatedCount,

          (
            SELECT COUNT(*)
            FROM campaign_delivery_logs cdl
            WHERE
              cdl.campaign_id = c.id
              AND cdl.status = 'failed'
          ) AS failedCount,
          (SELECT COUNT(DISTINCT cdl.customer_id) FROM campaign_delivery_logs cdl
           WHERE cdl.campaign_id=c.id AND cdl.status='simulated') AS uniqueSimulatedTargets,
          (SELECT COUNT(*) FROM campaign_delivery_logs cdl
           WHERE cdl.campaign_id=c.id AND cdl.status='pending') AS pendingCount,
          (SELECT COUNT(*) FROM campaign_delivery_logs cdl WHERE cdl.campaign_id=c.id AND cdl.status='sending') AS sendingCount,
          (SELECT COUNT(*) FROM campaign_delivery_logs cdl WHERE cdl.campaign_id=c.id AND cdl.status='accepted') AS acceptedCount,
          (SELECT COUNT(*) FROM campaign_delivery_logs cdl WHERE cdl.campaign_id=c.id AND cdl.status='delivered') AS deliveredCount,
          (SELECT COUNT(*) FROM campaign_delivery_logs cdl WHERE cdl.campaign_id=c.id AND cdl.status='unknown') AS unknownCount,
          (SELECT COUNT(*) FROM campaign_delivery_logs cdl WHERE cdl.campaign_id=c.id AND cdl.status='skipped') AS skippedCount,
          (SELECT COUNT(*) FROM transactions t WHERE t.promo_campaign_id=c.id AND t.status='completed') AS redeemedTransactions,
          (SELECT COUNT(DISTINCT t.customer_id) FROM transactions t WHERE t.promo_campaign_id=c.id AND t.status='completed') AS redeemedCustomers,
          (SELECT COALESCE(SUM(t.promotion_discount),0) FROM transactions t WHERE t.promo_campaign_id=c.id AND t.status='completed') AS redeemedDiscount
        FROM campaigns c

        LEFT JOIN segments s
          ON c.segment_id = s.id

        LEFT JOIN promotion_strategies ps
          ON c.promotion_strategy_id = ps.id

        WHERE
          c.start_datetime < :endDate AND c.end_datetime > :startDate

        ORDER BY
          c.start_datetime DESC, c.id DESC
        LIMIT 2001
        `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(endDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  if (rows.length > 2000)
    throw httpError(422, "Terlalu banyak campaign; persempit periode laporan.");
  return rows.map((row) => ({
    id: Number(row.id),

    campaignCode: row.campaignCode,

    campaignName: row.campaignName,

    status: row.status,
    deletedAt:row.deletedAt??null,

    deliveryMode: row.deliveryMode,

    promotionType: row.promotionType,

    promotionValue:
      row.promotionValue !== null ? Number(row.promotionValue) : null,

    promotionUnit: row.promotionUnit,

    startDatetime: row.startDatetime,

    endDatetime: row.endDatetime,

    segmentCode: row.segmentCode,

    segmentName: row.segmentName,

    strategyName: row.strategyName,

    totalTargets: Number(row.totalTargets),

    sent: Number(row.sentCount),

    simulated: Number(row.simulatedCount),

    failed: Number(row.failedCount),
    pending: Number(row.pendingCount),
    sending: Number(row.sendingCount||0),
    accepted: Number(row.acceptedCount||0),
    delivered: Number(row.deliveredCount||0),
    unknown: Number(row.unknownCount||0),
    skipped: Number(row.skippedCount||0),

    redeemedTransactions:Number(row.redeemedTransactions||0),redeemedCustomers:Number(row.redeemedCustomers||0),redeemedDiscount:String(row.redeemedDiscount??"0.00"),
    uniqueSimulatedTargets: Number(row.uniqueSimulatedTargets),
    countUnit: "channel_record",
    actualDeliveryVerified: false,
  }));
};

// Campaign dates reflect campaign overlap, not transaction dates.
const resolveCampaignReportPeriod = async (
  startDate = null,
  endDate = null,
) => {
  if (startDate && endDate)
    return resolveRange(startDate, endDate, null, null, undefined, true);
  const [row] = await sequelize.query(
    `
    SELECT DATE_FORMAT(MIN(start_datetime),'%Y-%m-%d') AS minDate,
           DATE_FORMAT(MAX(end_datetime),'%Y-%m-%d') AS maxDate FROM campaigns
  `,
    { type: QueryTypes.SELECT },
  );
  if (!startDate && !endDate && !row?.minDate) return null;
  return resolveRange(
    startDate,
    endDate,
    row?.minDate,
    row?.maxDate,
    undefined,
    true,
  );
};
const buildReportSummary = async ({
  startDate = null,
  endDate = null,
  analysisRunId = null,
}) => {
  const [transactionPeriod, campaignPeriod] = await Promise.all([
    resolvePeriod(startDate, endDate),
    resolveCampaignReportPeriod(startDate, endDate),
  ]);
  const [overview, transactions, segmentation, campaigns] = await Promise.all([
    getOverviewReport(transactionPeriod.startDate, transactionPeriod.endDate),
    getTransactionReport(
      transactionPeriod.startDate,
      transactionPeriod.endDate,
    ),
    getSegmentationReport(analysisRunId),
    campaignPeriod
      ? getCampaignReport(campaignPeriod.startDate, campaignPeriod.endDate)
      : [],
  ]);
  return {
    periods: { transactions: transactionPeriod, campaigns: campaignPeriod },
    overview,
    transactions,
    segmentation,
    campaigns,
    scope: {
      transactionStatus: "completed",
      campaignPeriod: "overlap",
      campaignCounts: "channel_record",
      segmentation: "selected_analysis_run",
      customerMaster: "current",
    },
  };
};
module.exports = {
  resolvePeriod,
  resolveCampaignReportPeriod,
  getOverviewReport,
  getTransactionReport,
  getSegmentationReport,
  getCampaignReport,
  buildReportSummary,
};
