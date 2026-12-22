const { buildDashboardSummary } = require("./dashboard.service");
const { aggregateContext } = require("../utils/advisorPolicy");
async function buildAdvisorContext({ userId }) {
  const dashboard = await buildDashboardSummary({ userId });
  const cfg=require("../utils/liveDeliveryPolicy").settings();
  return aggregateContext({...dashboard,actualDeliveryEnabled:cfg.whatsapp||cfg.email,deliveryConfiguration:{whatsapp:cfg.whatsapp,email:cfg.email}});
}
module.exports = { buildAdvisorContext };
