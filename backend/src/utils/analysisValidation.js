const { createHash } = require("crypto");
const { cents, decimal, id, MAX_CENTS } = require("./coreValidation");
const { dateOnly, daysBetween } = require("./businessDate");
const { httpError } = require("./account");
const MODEL_FINGERPRINT = "72f4a6fec8a2121e1de49c26ba66b8d01d7d4039cc1c8a1c97214b5fbde24e19";
const FREQUENCY_POLICY = "distinct_customer_wib_date_v1";
const CLUSTER_CODES = ["VVIP", "AT_RISK", "INACTIVE", "LOYAL"];
function expectedRfm(transactions, ref) {
  const seen = new Set(), data = new Map();
  for (const tx of transactions) {
    const transactionId = id(tx.transaction_id), customerId = id(tx.customer_id);
    const date = dateOnly(tx.transaction_date);
    if (seen.has(transactionId) || date > ref) throw httpError(422, "Input transaksi RFM tidak konsisten.");
    seen.add(transactionId);
    const row = data.get(customerId) || { last: date, frequency: 0, money: 0n, dates: new Set() };
    row.last = row.last > date ? row.last : date;
    row.dates.add(date);
    row.frequency=row.dates.size;
    row.money += cents(tx.total_amount);
    if (row.money > MAX_CENTS) throw httpError(422, "Monetary pelanggan melebihi kapasitas penyimpanan.");
    data.set(customerId, row);
    if (data.size > 5000) throw httpError(422, "Maksimal 5000 pelanggan per analisis.");
  }
  for(const row of data.values())delete row.dates;
  return data;
}
function inputFingerprint(request, transactions) {
  const rows = transactions.map(t => [id(t.transaction_id), id(t.customer_id), t.transaction_date, decimal(cents(t.total_amount))]).sort((a,b) => a[0]-b[0]);
  return createHash("sha256").update(JSON.stringify([FREQUENCY_POLICY, request.analysisMode, request.startDate, request.endDate, request.referenceDate, rows])).digest("hex");
}
const metricValid = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
function validIdentity(r) {
  return r && r.model_version === "kmeans-v1" && r.artifact_fingerprint === MODEL_FINGERPRINT && r.k === 4 && r.preprocessing === "StandardScaler";
}
function validateMLResult(r, expected, referenceDate, totalTransactions) {
  const fail = () => { throw httpError(502, "Hasil ML tidak sesuai dengan input atau model yang dikunci."); };
  if (!validIdentity(r) || r.frequency_policy !== FREQUENCY_POLICY || r.reference_date !== referenceDate || r.total_transactions !== totalTransactions ||
      r.total_customers !== expected.size || !Array.isArray(r.results) || r.results.length !== expected.size) fail();
  const seen = new Set(), clusters = new Set();
  const rows = r.results.map(row => {
    if (!row || !Number.isSafeInteger(row.customer_id) || seen.has(row.customer_id) || !expected.has(row.customer_id)) fail();
    seen.add(row.customer_id);
    const e = expected.get(row.customer_id);
    let m; try { m = cents(row.monetary); } catch { fail(); }
    if (row.last_transaction_date !== e.last || row.recency !== daysBetween(e.last, referenceDate) ||
        row.frequency !== e.frequency || m !== e.money || !Number.isInteger(row.cluster) ||
        CLUSTER_CODES[row.cluster] !== row.segment_code || typeof row.segment_name !== "string") fail();
    clusters.add(row.cluster);
    return { ...row, monetary: decimal(e.money) };
  });
  const evaluable = clusters.size >= 2 && clusters.size < expected.size;
  const metrics = r.metrics;
  if (!metrics || (evaluable ? !metricValid(metrics.silhouette_score,-1,1) ||
      !metricValid(metrics.davies_bouldin_index,0,9999.999999) ||
      !metricValid(metrics.calinski_harabasz_score,0,999999999.999999) :
      [metrics.silhouette_score,metrics.davies_bouldin_index,metrics.calinski_harabasz_score].some(x=>x!==null))) fail();
  if (rows.some(row => evaluable ? !metricValid(row.silhouette_value,-1,1) : row.silhouette_value !== null)) fail();
  if (evaluable && Math.abs(rows.reduce((s,x)=>s+x.silhouette_value,0)/rows.length - metrics.silhouette_score)>1e-8) fail();
  return { rows, metrics, artifactSha256: r.artifact_fingerprint };
}
module.exports = { FREQUENCY_POLICY, MODEL_FINGERPRINT, CLUSTER_CODES, expectedRfm, inputFingerprint, validIdentity, validateMLResult };
