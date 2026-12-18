const S = require("../services/report.service");
const { dateFilters, id } = require("../utils/coreValidation");
const handler = (fn) => async (req, res, next) => {
  try {
    const { startDate, endDate } = dateFilters(req.query);
    const analysisRunId =
      req.query.analysisRunId === undefined
        ? null
        : id(req.query.analysisRunId);
    const data = await fn({ startDate, endDate, analysisRunId });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
module.exports = {
  getSummary: handler(S.buildReportSummary),
  getOverview: handler(async (q) => {
    const period = await S.resolvePeriod(q.startDate, q.endDate);
    return {
      period,
      overview: await S.getOverviewReport(period.startDate, period.endDate),
    };
  }),
  getTransactions: handler(async (q) => {
    const period = await S.resolvePeriod(q.startDate, q.endDate);
    return {
      period,
      ...(await S.getTransactionReport(period.startDate, period.endDate)),
    };
  }),
  getSegmentation: handler((q) => S.getSegmentationReport(q.analysisRunId)),
  getCampaigns: handler(async (q) => {
    const period = await S.resolveCampaignReportPeriod(q.startDate, q.endDate);
    return {
      period,
      campaigns: period
        ? await S.getCampaignReport(period.startDate, period.endDate)
        : [],
      periodType: "overlap",
      countUnit: "channel_attempt",
    };
  }),
};
