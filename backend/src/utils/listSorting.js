// Only server-defined column names/SQL expressions are accepted. Never pass
// sortBy or sortDirection directly into a SQL identifier or literal.
const { literal } = require("sequelize");
const { option } = require("./coreValidation");

const CUSTOMER_FIELDS = Object.freeze({
  name: "name",
  whatsapp: "whatsapp",
  email: "email",
  created_at: "created_at",
  isActive: literal("CASE WHEN `Customer`.`is_active` = 1 THEN 0 ELSE 1 END"),
  customerCode: "customerCode",
});
const TRANSACTION_FIELDS = Object.freeze({
  transactionCode: "transactionCode",
  transactionDate: "transactionDate",
  totalAmount: "totalAmount",
  status: literal("CAST(`Transaction`.`status` AS CHAR)"),
  // Computed values are projected into the pagination subquery by
  // transactionListOptions so the outer ORDER BY uses the same alias.
  customerName: literal("(SELECT c.name FROM customers c WHERE c.id = `Transaction`.`customer_id`)"),
  serviceName: literal("(SELECT MIN(s.service_name) FROM transaction_details d INNER JOIN services s ON s.id=d.service_id WHERE d.transaction_id=`Transaction`.`id`)"),
});

function listOrder(query, fields, defaultKey, defaultDirection = "DESC") {
  const sortBy = option(query.sortBy, Object.keys(fields), defaultKey, "Kolom pengurutan");
  const direction = option(query.sortDirection, ["asc", "desc"], defaultDirection.toLowerCase(), "Arah pengurutan").toUpperCase();
  // Unique tie-breaker makes pagination deterministic for equal values.
  return [[fields[sortBy], direction], ["id", direction]];
}

function transactionListOptions(query) {
  const order = listOrder(query, TRANSACTION_FIELDS, "transactionDate");
  const field = order[0][0];
  if (typeof field === "string") return { order };
  // Query only the page of parent rows, and then join all their details in
  // one SQL statement. A projected sort key exists both before/after LIMIT.
  return {
    attributes: { include: [[field, "_sortValue"]] },
    order: [[literal("`_sortValue`"), order[0][1]], order[1]],
  };
}

// Run history and per-customer results use global server-side sorting.
const ANALYSIS_FIELDS = Object.freeze({
  name: "name", analysisMode: literal("CAST(`AnalysisRun`.`analysis_mode` AS CHAR)"),
  startDate: "startDate", referenceDate: "referenceDate", created_at: "created_at",
  totalCustomers: "totalCustomers", silhouetteScore: "silhouetteScore",
  daviesBouldinIndex: "daviesBouldinIndex", calinskiHarabaszScore: "calinskiHarabaszScore",
  status: literal("CAST(`AnalysisRun`.`status` AS CHAR)"),
});
const ANALYSIS_CUSTOMER_FIELDS = Object.freeze({
  customerName: ["customer", "name"],
  recency: ["rfmResult", "recency"],
  frequency: ["rfmResult", "frequency"],
  monetary: ["rfmResult", "monetary"],
  segment: ["segment", "name"],
  clusterNumber: ["clusterNumber"],
  silhouetteValue: ["silhouetteValue"],
});
function analysisHistoryOrder(query) {
  return listOrder(query, ANALYSIS_FIELDS, "created_at");
}
function analysisCustomerOrder(query) {
  const key = option(query.sortBy, Object.keys(ANALYSIS_CUSTOMER_FIELDS), "monetary", "Kolom pengurutan");
  const direction = option(query.sortDirection, ["asc", "desc"], "desc", "Arah pengurutan").toUpperCase();
  // All joins in resultIncludes are belongsTo; no duplicating relation.
  return [[...ANALYSIS_CUSTOMER_FIELDS[key], direction], ["id", "ASC"]];
}

// Campaign joins are belongsTo only, so ORDER BY is evaluated globally
// before pagination. Explicit keys also prevent sorting by raw recipients.
const CAMPAIGN_FIELDS = Object.freeze({
  campaignName: ["campaignName"],
  segment: ["segment", "name"],
  startDatetime: ["startDatetime"],
  deliveryMode: [literal("CAST(`Campaign`.`delivery_mode` AS CHAR)")],
  status: [literal("CAST(`Campaign`.`status` AS CHAR)")],
  created_at: ["created_at"],
});
const CAMPAIGN_TARGET_FIELDS = Object.freeze({
  customerCode: ["customer", "customerCode"],
  customerName: ["customer", "name"],
  customerStatus: [literal("CASE WHEN `customer`.`is_active` = 1 THEN 0 ELSE 1 END")],
  analysisRunId: ["analysisRunId"],
  created_at: ["created_at"],
  id: ["id"],
});
const CAMPAIGN_LOG_FIELDS = Object.freeze({
  customerName: ["customer", "name"],
  channel: [literal("CAST(`CampaignDeliveryLog`.`channel` AS CHAR)")],
  status: [literal("CAST(`CampaignDeliveryLog`.`status` AS CHAR)")],
  attemptNumber: ["attemptNumber"],
  sentAt: ["sentAt"],
  errorMessage: ["errorMessage"],
  id: ["id"],
});
function campaignOrder(query, fields, defaultKey, defaultDirection) {
  const key = option(query.sortBy, Object.keys(fields), defaultKey, "Kolom pengurutan");
  const direction = option(query.sortDirection, ["asc", "desc"], defaultDirection, "Arah pengurutan").toUpperCase();
  return [[...fields[key], direction], ...(key === "id" ? [] : [["id", direction]])];
}
function campaignListOrder(query) {
  return campaignOrder(query, CAMPAIGN_FIELDS, "created_at", "desc");
}
function campaignTargetOrder(query) {
  return campaignOrder(query, CAMPAIGN_TARGET_FIELDS, "id", "asc");
}
function campaignLogOrder(query) {
  return campaignOrder(query, CAMPAIGN_LOG_FIELDS, "id", "asc");
}

function phoneSearchTerms(keyword) {
  if (!/^\+?[\d ()-]+$/.test(keyword)) return [];
  const digits = keyword.replace(/\D/g, "");
  if (digits.length < 2 || digits.length > 15) return [];
  const result = new Set([digits]);
  if (digits.startsWith("0") && digits.length > 2) result.add("62" + digits.slice(1));
  if (digits.startsWith("62") && digits.length > 2) result.add("0" + digits.slice(2));
  return [...result];
}

module.exports = { CUSTOMER_FIELDS, TRANSACTION_FIELDS, listOrder, transactionListOptions, phoneSearchTerms, ANALYSIS_FIELDS, ANALYSIS_CUSTOMER_FIELDS, analysisHistoryOrder, analysisCustomerOrder, CAMPAIGN_FIELDS, CAMPAIGN_TARGET_FIELDS, CAMPAIGN_LOG_FIELDS, campaignListOrder, campaignTargetOrder, campaignLogOrder };
