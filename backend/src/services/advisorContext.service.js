const { buildDashboardSummary } = require("./dashboard.service");
const { aggregateContext } = require("../utils/advisorPolicy");
async function buildAdvisorContext({ userId }) {
  const dashboard = await buildDashboardSummary({ userId });
  return aggregateContext(dashboard);
}
module.exports = { buildAdvisorContext };
