const sequelize = require("../config/database");

const { QueryTypes } = require("sequelize");
const { fillMonths } = require("../utils/calendarPolicy");
const { addDays } = require("../utils/businessDate");
const { weeklyActivity } = require("../utils/dashboardActivity");

// DATE HELPERS
const formatDateUTC = (date) => {
  return date.toISOString().slice(0, 10);
};

const subtractDays = (dateString, days) => {
  const date = new Date(`${dateString}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() - days);

  return formatDateUTC(date);
};

const getTrendStartDate = (referenceDate) => {
  const date = new Date(`${referenceDate}T00:00:00Z`);

  // mundur 11 bulan supaya total trend 12 bulan
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - 11);

  return formatDateUTC(date);
};

// RESOLVE REFERENCE DATE
const { dateOnly, formatWib } = require("../utils/businessDate");
const { httpError } = require("../utils/account");
const resolveReferenceDate = async (requestedReferenceDate = null) => {
  const today = formatWib();
  const referenceDate =
    requestedReferenceDate === null ? today : dateOnly(requestedReferenceDate);
  if (referenceDate > today)
    throw httpError(400, "Reference date tidak boleh di masa depan.");
  return referenceDate;
};

// MAIN KPI
const getMainKPI = async ({ weekStart, referenceDate }) => {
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
        ) AS activeCustomers

      FROM customers
      `,
    {
      type: QueryTypes.SELECT,
    },
  );

  const transactionRows = await sequelize.query(
    `
      SELECT

        COUNT(*) AS totalTransactions,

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
        ) AS averageTransactionValue

      FROM transactions
      WHERE status = 'completed' AND transaction_date < :endDate
      `,
    {
      replacements: { endDate: addDays(referenceDate, 1) + " 00:00:00" },
      type: QueryTypes.SELECT,
    },
  );

  // Customer baru berdasarkan transaksi pertama
  const newCustomerRows = await sequelize.query(
    `
      SELECT
        COUNT(*) AS totalNewCustomers

      FROM (

        SELECT
          customer_id,
          MIN(transaction_date)
            AS firstTransactionDate

        FROM transactions
        WHERE status = 'completed'

        GROUP BY
          customer_id

        HAVING
          MIN(transaction_date) >= :startDate AND MIN(transaction_date) < :endDate

      ) AS first_transactions
      `,
    {
      replacements: {
        startDate: `${weekStart} 00:00:00`,

        endDate: `${addDays(referenceDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  return {
    totalCustomers: Number(customerRows[0]?.totalCustomers || 0),

    activeCustomers: Number(customerRows[0]?.activeCustomers || 0),

    totalTransactions: Number(transactionRows[0]?.totalTransactions || 0),

    totalRevenue: Number(transactionRows[0]?.totalRevenue || 0),
    totalRevenueExact: String(transactionRows[0]?.totalRevenue ?? "0.00"),
    totalOtherFees: String(transactionRows[0]?.totalOtherFees ?? "0.00"),
    totalPromotionDiscount: String(transactionRows[0]?.totalPromotionDiscount ?? "0.00"),
    transactionsWithPromo: Number(transactionRows[0]?.transactionsWithPromo ?? 0),

    averageTransactionValue: Number(
      Number(transactionRows[0]?.averageTransactionValue || 0).toFixed(2),
    ),

    newCustomersThisWeek: Number(newCustomerRows[0]?.totalNewCustomers || 0),
  };
};

// LATEST COMPLETED ANALYSIS
const getLatestAnalysis = async (referenceDate) => {
  const rows = await sequelize.query(
    `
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

          preprocessing,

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

          status,

          created_at
            AS createdAt

        FROM analysis_runs

        WHERE status = 'completed'
          AND (analysis_mode IN ('operational','baseline') OR id = 4)
          AND reference_date <= :referenceDate

        ORDER BY
          (analysis_mode = 'operational') DESC,
          reference_date DESC,
          created_at DESC,
          id DESC

        LIMIT 1
        `,
    {
      replacements: { referenceDate },
      type: QueryTypes.SELECT,
    },
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    ...rows[0],

    id: Number(rows[0].id),

    totalCustomers: Number(rows[0].totalCustomers || 0),

    kValue: Number(rows[0].kValue || 0),

    silhouetteScore:
      rows[0].silhouetteScore !== null ? Number(rows[0].silhouetteScore) : null,

    daviesBouldinIndex:
      rows[0].daviesBouldinIndex !== null
        ? Number(rows[0].daviesBouldinIndex)
        : null,

    calinskiHarabaszScore:
      rows[0].calinskiHarabaszScore !== null
        ? Number(rows[0].calinskiHarabaszScore)
        : null,
  };
};

// SEGMENT DISTRIBUTION
const getSegmentDistribution = async (analysisRunId) => {
  if (!analysisRunId) {
    return [];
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

          COUNT(cr.id) AS total
        FROM segments s
        LEFT JOIN cluster_results cr ON cr.segment_id=s.id AND cr.analysis_run_id=:analysisRunId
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
        analysisRunId,
      },

      type: QueryTypes.SELECT,
    },
  );

  const grandTotal = rows.reduce((total, row) => total + Number(row.total), 0);

  return rows.map((row) => ({
    code: row.code,

    name: row.name,

    objective: row.objective,

    total: Number(row.total),

    percentage:
      grandTotal > 0
        ? Number(((Number(row.total) / grandTotal) * 100).toFixed(2))
        : 0,
  }));
};

// TOP SERVICE - LAST 30 DAYS
const getTopService = async ({ startDate, referenceDate }) => {
  const rows = await sequelize.query(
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
          )
            AS totalTransactions,

          COALESCE(
            SUM(td.subtotal),
            0
          )
            AS revenue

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
          revenue DESC

        LIMIT 1
        `,
    {
      replacements: {
        startDate: `${startDate} 00:00:00`,

        endDate: `${addDays(referenceDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    id: Number(rows[0].id),

    serviceCode: rows[0].serviceCode,

    serviceName: rows[0].serviceName,

    totalQuantity: Number(rows[0].totalQuantity),

    totalTransactions: Number(rows[0].totalTransactions),

    revenue: Number(rows[0].revenue),
  };
};

// 12 MONTH TRANSACTION / REVENUE TREND
const getTransactionTrend = async ({ trendStartDate, referenceDate }) => {
  const rows = await sequelize.query(
    `
        SELECT

          DATE_FORMAT(
            transaction_date,
            '%Y-%m'
          ) AS month,

          COUNT(*)
            AS transactions,

          COALESCE(
            SUM(total_amount),
            0
          ) AS revenue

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
        startDate: `${trendStartDate} 00:00:00`,

        endDate: `${addDays(referenceDate, 1)} 00:00:00`,
      },

      type: QueryTypes.SELECT,
    },
  );

  return fillMonths(
    rows.map((row) => ({
      month: row.month,

      transactions: Number(row.transactions),

      revenue: Number(row.revenue),
    })),
    trendStartDate,
    referenceDate,
    { transactions: 0, revenue: 0 },
  );
};

// Rolling 7 calendar days ending on referenceDate, compared to the preceding 7.
const getWeeklyActivity = async (referenceDate) => {
  const rows = await sequelize.query(
    `SELECT DATE_FORMAT(transaction_date, '%Y-%m-%d') AS date,
      COUNT(*) AS transactions, COALESCE(SUM(total_amount), 0) AS revenue
      FROM transactions
      WHERE status = 'completed' AND transaction_date >= :startDate AND transaction_date < :endDate
      GROUP BY DATE_FORMAT(transaction_date, '%Y-%m-%d') ORDER BY date ASC`,
    { replacements: { startDate: addDays(referenceDate, -13) + " 00:00:00", endDate: addDays(referenceDate, 1) + " 00:00:00" }, type: QueryTypes.SELECT }
  );
  return weeklyActivity(rows,referenceDate);
};

// Current campaign status, not historical as-of-reference date. Never infer conversion
// or delivery receipts from attempts: simulation, sent logs, and checkout uses are distinct.
const getRecentCampaigns = async (activeOnly = false) => {
  const rows = await sequelize.query(
    `SELECT c.id,
      c.campaign_code AS campaignCode, c.campaign_name AS campaignName,
      c.delivery_mode AS deliveryMode, c.status,
      c.start_datetime AS startDatetime, c.end_datetime AS endDatetime,
      c.promotion_type AS promotionType, c.promotion_value AS promotionValue,
      c.promotion_unit AS promotionUnit,
      JSON_UNQUOTE(JSON_EXTRACT(c.checkout_offer,'$.bundlePrice')) AS bundlePrice,
      c.whatsapp_enabled AS whatsappEnabled, c.email_enabled AS emailEnabled,
      s.segment_code AS segmentCode, s.segment_name AS segmentName,
      (SELECT COUNT(*) FROM campaign_targets ct WHERE ct.campaign_id=c.id) AS totalTargets,
      (SELECT COUNT(DISTINCT ct.customer_id) FROM campaign_targets ct
        WHERE ct.campaign_id=c.id AND EXISTS
          (SELECT 1 FROM campaign_delivery_logs l WHERE l.campaign_id=c.id AND l.customer_id=ct.customer_id AND l.status='simulated')) AS simulatedTargets,
      (SELECT COUNT(DISTINCT ct.customer_id) FROM campaign_targets ct
        WHERE ct.campaign_id=c.id AND EXISTS
          (SELECT 1 FROM campaign_delivery_logs l WHERE l.campaign_id=c.id AND l.customer_id=ct.customer_id AND l.status IN ('sent','delivered'))) AS sentLogTargets,
      (SELECT COUNT(DISTINCT l.customer_id) FROM campaign_delivery_logs l WHERE l.campaign_id=c.id AND l.status='accepted') AS acceptedTargets,
      (SELECT COUNT(*) FROM transactions t WHERE t.promo_campaign_id=c.id AND t.status='completed') AS redeemedTransactions
      FROM campaigns c LEFT JOIN segments s ON c.segment_id=s.id
      WHERE c.deleted_at IS NULL AND c.delivery_mode='live' ${activeOnly ? "AND c.status='active'" : ""}
      ORDER BY c.created_at DESC,c.id DESC LIMIT ${activeOnly ? 2 : 5}`,
    { type: QueryTypes.SELECT }
  );
  return rows.map(row=>({
    ...row, id:Number(row.id),
    bundlePrice:row.bundlePrice==null||row.bundlePrice==="null"?null:String(row.bundlePrice),
    totalTargets:Number(row.totalTargets),
    simulatedTargets:Number(row.simulatedTargets),
    sentLogTargets:Number(row.sentLogTargets),
    acceptedTargets:Number(row.acceptedTargets||0),
    redeemedTransactions:Number(row.redeemedTransactions),
  }));
};

// RECENT NOTIFICATIONS
const getRecentNotifications = async (userId) => {
  const rows = await sequelize.query(
    `
        SELECT

          id,

          notification_type
            AS notificationType,

          title,

          message,

          reference_type
            AS referenceType,

          reference_id
            AS referenceId,

          is_read
            AS isRead,

          created_at
            AS createdAt,

          read_at
            AS readAt

        FROM notifications

        WHERE user_id = :userId

        ORDER BY
          created_at DESC,
          id DESC

        LIMIT 5
        `,
    {
      replacements: {
        userId,
      },

      type: QueryTypes.SELECT,
    },
  );

  return rows.map((row) => ({
    ...row,

    id: Number(row.id),

    referenceId: row.referenceId !== null ? Number(row.referenceId) : null,

    isRead: Boolean(row.isRead),
  }));
};

// UNREAD NOTIFICATION COUNT
const getUnreadNotificationCount = async (userId) => {
  const rows = await sequelize.query(
    `
        SELECT
          COUNT(*)
            AS total

        FROM notifications

        WHERE
          user_id = :userId
          AND is_read = 0
        `,
    {
      replacements: {
        userId,
      },

      type: QueryTypes.SELECT,
    },
  );

  return Number(rows[0]?.total || 0);
};

async function getCampaignCounts() {
  const rows = await sequelize.query(
    "SELECT status, COUNT(*) AS total FROM campaigns WHERE deleted_at IS NULL AND delivery_mode='live' GROUP BY status",
    { type: QueryTypes.SELECT },
  );
  const counts = {
    draft: 0,
    scheduled: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const row of rows)
    if (Object.hasOwn(counts, row.status))
      counts[row.status] = Number(row.total);
  return counts;
}
// DASHBOARD SUMMARY
const buildDashboardSummary = async ({
  userId,
  requestedReferenceDate = null,
}) => {
  const referenceDate = await resolveReferenceDate(requestedReferenceDate);

  const weekStart = subtractDays(referenceDate, 6);

  const servicePeriodStart = subtractDays(referenceDate, 29);

  const trendStartDate = getTrendStartDate(referenceDate);

  const latestAnalysis = await getLatestAnalysis(referenceDate);

  // Jalankan query independen paralel
  const [
    kpi,
    segmentDistribution,
    topService,
    transactionTrend,
    recentCampaigns,
    activeCampaigns,
    weeklyActivityData,
    recentNotifications,
    unreadNotifications,
    campaignCounts,
  ] = await Promise.all([
    getMainKPI({
      weekStart,
      referenceDate,
    }),

    getSegmentDistribution(latestAnalysis?.id),

    getTopService({
      startDate: servicePeriodStart,

      referenceDate,
    }),

    getTransactionTrend({
      trendStartDate,
      referenceDate,
    }),

    getRecentCampaigns(),
    getRecentCampaigns(true),
    getWeeklyActivity(referenceDate),

    getRecentNotifications(userId),

    getUnreadNotificationCount(userId),
    getCampaignCounts(),
  ]);

  return {
    referenceDate,

    kpiScope: {
      transactions: "completed_through_reference_date",
      customers: "current_master",
      campaigns: "current_status",
      newCustomers: "rolling_7_days",
    },

    periods: {
      newCustomer: {
        startDate: weekStart,

        endDate: referenceDate,
      },

      topService: {
        startDate: servicePeriodStart,

        endDate: referenceDate,
      },

      trend: {
        startDate: trendStartDate,

        endDate: referenceDate,
      },
    },

    kpi,

    analysis: latestAnalysis,

    segmentDistribution,

    topService,

    transactionTrend,

    recentCampaigns,
    activeCampaigns,
    weeklyActivity:weeklyActivityData,
    campaignCounts,

    notifications: {
      unreadCount: unreadNotifications,

      recent: recentNotifications,
    },
  };
};

module.exports = {
  buildDashboardSummary,
};
