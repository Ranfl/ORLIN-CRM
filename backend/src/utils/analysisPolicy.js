const { httpError, checkBody } = require("./account");
const { dateOnly, formatWib, addDays, subtractMonths, daysBetween } = require("./businessDate");
const { text, option } = require("./coreValidation");
const BASELINE = { startDate: "2023-07-01", endDate: "2026-06-30", referenceDate: "2026-06-30" };
const BASELINE_ID = 4;
function resolveAnalysisRequest(body, today = formatWib()) {
  checkBody(body, ["mode", "name", "startDate", "endDate", "referenceDate"]);
  for (const key of Object.keys(BASELINE)) if (body[key] !== undefined) dateOnly(body[key]);
  const isBaselineDates = Object.keys(BASELINE).every(k => body[k] === BASELINE[k]);
  const inferred = isBaselineDates ? "baseline" : (body.startDate !== undefined || body.endDate !== undefined ? "custom" : "operational");
  const analysisMode = option(body.mode, ["baseline", "operational", "custom"], inferred, "Mode analisis");
  let dates;
  if (analysisMode === "baseline") {
    dates = { ...BASELINE };
    for (const key of Object.keys(dates)) {
      if (body[key] !== undefined && body[key] !== dates[key]) throw httpError(400, "Periode baseline dikunci.");
    }
  } else if (analysisMode === "operational") {
    const referenceDate = body.referenceDate ?? today;
    dates = { startDate: addDays(subtractMonths(referenceDate, 36), 1), endDate: referenceDate, referenceDate };
    for (const key of ["startDate", "endDate"]) {
      if (body[key] !== undefined && body[key] !== dates[key]) throw httpError(400, "Mode operational menggunakan rolling 36 bulan.");
    }
  } else {
    dates = { startDate: dateOnly(body.startDate), endDate: dateOnly(body.endDate),
      referenceDate: dateOnly(body.referenceDate ?? body.endDate) };
  }
  if (!(dates.startDate <= dates.endDate && dates.endDate <= dates.referenceDate && dates.referenceDate <= today)) {
    throw httpError(400, "Periode harus startDate <= endDate <= referenceDate <= hari ini (WIB).");
  }
  if (daysBetween(dates.startDate, dates.referenceDate) > 3660) throw httpError(400, "Periode analisis maksimal 10 tahun.");
  const name = body.name === undefined ?
    (analysisMode === "baseline" ? "Baseline RFM ORLIN 2023-2026" : "RFM " + analysisMode + " " + dates.referenceDate) :
    text(body.name, 150, "Nama analisis");
  return { ...dates, name, analysisMode };
}
function analysisContext(run) {
  return {
    analysisMode: run.analysisMode,
    isBaseline: run.analysisMode === "baseline" || (Number(run.id) === BASELINE_ID && Object.keys(BASELINE).every(k => run[k] === BASELINE[k])),
    inputTransactionCount: run.inputTransactionCount ?? null,
    inputSha256: run.inputSha256 ?? null,
    artifactSha256: run.artifactSha256 ?? null,
    comparabilityNote: run.analysisMode === "custom" ? "Periode custom: hasil tidak otomatis sebanding dengan baseline atau rolling 36 bulan." :
      run.analysisMode === "legacy" ? "Run lama: fingerprint input dan artifact belum tercatat." :
      run.analysisMode === "operational" ? "Rolling 36 bulan; bandingkan hanya run dengan artifact, periode sebanding, dan aturan Frequency yang sama. Run lama tidak dihitung ulang." :
      "Baseline periode tetap, hanya transaksi historical_import.",
  };
}
module.exports = { BASELINE, BASELINE_ID, resolveAnalysisRequest, analysisContext };
