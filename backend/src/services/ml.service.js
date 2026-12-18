const axios = require("axios");
const { httpError } = require("../utils/account");
const { validIdentity } = require("../utils/analysisValidation");
const mlClient = axios.create({
  baseURL: process.env.ML_SERVICE_URL || "http://127.0.0.1:8000",
  timeout: 120000,
  maxBodyLength: 20 * 1024 * 1024,
  maxContentLength: 20 * 1024 * 1024,
  maxRedirects: 0,
  headers: { "Content-Type": "application/json" },
});
async function call(method, url, data, auth = true) {
  let headers = {};
  if (auth) {
    const token = process.env.ML_INTERNAL_TOKEN;
    if (!/^[A-Za-z0-9]{32,}$/.test(token || ""))
      throw httpError(503, "ML internal token belum dikonfigurasi.");
    headers = { "X-ORLIN-ML-TOKEN": token };
  }
  let result;
  try {
    result = (await mlClient.request({ method, url, data, headers })).data;
  } catch (error) {
    if (["ECONNABORTED", "ETIMEDOUT"].includes(error.code))
      throw httpError(504, "ML service melebihi batas waktu.");
    if (["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH"].includes(error.code))
      throw httpError(503, "ML service tidak tersedia.");
    throw httpError(502, "ML service menolak atau gagal memproses permintaan.");
  }
  if (!validIdentity(result))
    throw httpError(502, "Identitas model ML tidak sesuai.");
  return result;
}
module.exports = {
  checkHealth: () => call("GET", "/health", undefined, false),
  analyzeRfm: ({ referenceDate, transactions }) =>
    call("POST", "/analyze-rfm", {
      reference_date: referenceDate,
      transactions,
    }),
  getModelInfo: () => call("GET", "/model-info"),
};
