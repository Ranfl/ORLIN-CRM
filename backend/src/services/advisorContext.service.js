const { buildDashboardSummary } = require("./dashboard.service");
const { buildCRMInsightSnapshot } = require("./crmInsight.service");
const { aggregateContext } = require("../utils/advisorPolicy");
async function buildAdvisorContext({ userId }) {
  const dashboard = await buildDashboardSummary({ userId });
  const snapshot = dashboard.analysis?.id
    ? await buildCRMInsightSnapshot(dashboard.analysis.id)
    : null;
  return aggregateContext(dashboard, snapshot);
}
module.exports = { buildAdvisorContext };
