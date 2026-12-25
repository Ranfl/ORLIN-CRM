const checkout=require("../services/checkout.service");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const {
  Campaign,
  CampaignTarget,
  PromotionStrategy,
  AnalysisRun,
  Segment,
  Customer,
  User,
  CampaignDeliveryLog,
  Transaction,
} = require("../models");
const { campaignListOrder, campaignTargetOrder, campaignLogOrder } = require("../utils/listSorting");
const { campaignBody, STATES } = require("../utils/campaignPolicy");
const {
  id,
  pagination,
  option,
  search,
  dateFilters,
} = require("../utils/coreValidation");
const { startOfWibDay, endExclusiveWib } = require("../utils/businessDate");
const S = require("../services/campaign.service"),
  D = require("../services/campaignDelivery.service"),
  L = require("../services/campaignLifecycle.service");
const { deliveryReadiness } = require("../services/campaignReadiness.service");
const handler = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    next(e);
  }
};
const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data });
const pageInfo = (count, page, limit) => ({
  page,
  limit,
  totalData: count,
  totalPages: Math.ceil(count / limit),
});
const includes = () => [
  {
    model: AnalysisRun,
    as: "analysisRun",
    attributes: ["id", "name", "referenceDate", "analysisMode"],
  },
  { model: Segment, as: "segment", attributes: ["id", "code", "name"] },
  { model: PromotionStrategy, as: "promotionStrategy", required: false },
  { model: User, as: "creator", attributes: ["id", "name", "username"] },
];
const createCampaign = handler(async (req, res) =>
  ok(
    res,
    { campaign: await S.createCampaign(campaignBody(req.body), req.user.id) },
    201,
  ),
);
const editCampaign = handler(async (req, res) =>
  ok(res, {
    campaign: await S.editCampaign(id(req.params.id), campaignBody(req.body),req.user.id),
  }),
);
const getCampaigns = handler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query, 20);
  const status = option(req.query.status, [...STATES, "all"], "all", "Status");
  const mode = option(
    req.query.deliveryMode,
    ["simulation", "test", "live", "all"],
    "all",
    "Delivery mode",
  );
  const keyword = search(req.query.search),
    { startDate, endDate } = dateFilters(req.query);
  const where = {
    deletedAt:null,
    ...(status === "all" ? {} : { status }),
    ...(mode === "all" ? {} : { deliveryMode: mode }),
  };
  if (keyword)
    where[Op.or] = [
      { campaignName: { [Op.like]: "%" + keyword + "%" } },
      { campaignCode: { [Op.like]: "%" + keyword + "%" } },
    ];
  if (startDate) where.endDatetime = { [Op.gt]: startOfWibDay(startDate) };
  if (endDate) where.startDatetime = { [Op.lt]: endExclusiveWib(endDate) };
  const order = campaignListOrder(req.query);
  const data = await sequelize.transaction(async transaction => {
    const { count, rows } = await Campaign.findAndCountAll({
      where, include: includes(), limit, offset, distinct: true,
      order, transaction,
    });
    const groups = await Campaign.count({where, group:["status"],transaction});
    const statusCounts=Object.fromEntries(STATES.map(status=>[status,0]));
    for(const group of groups) if(Object.hasOwn(statusCounts,group.status)) statusCounts[group.status]=Number(group.count);
    return {campaigns:rows,pagination:pageInfo(count,page,limit),statusCounts};
  });
  ok(res,data);
});
const getCampaignById = handler(async (req, res) => {
  const campaignId = id(req.params.id);
  await S.getCampaign(campaignId,undefined,false,true);
  const campaign = await Campaign.findByPk(campaignId, { include: includes() });
  const targetCount = await CampaignTarget.count({ where: { campaignId } });
  const usageWhere={promoCampaignId:campaignId,status:"completed"};
  const [redeemedTransactions,redeemedCustomers,redeemedDiscount]=await Promise.all([
    Transaction.count({where:usageWhere}),
    Transaction.count({where:usageWhere,col:"customer_id",distinct:true}),
    Transaction.sum("promotionDiscount",{where:usageWhere}),
  ]);
  ok(res, {
    campaign,
    checkoutUsage:{redeemedTransactions,redeemedCustomers,redeemedDiscount:String(redeemedDiscount??"0.00")},
    targetCount,
    targetFrozen: !!campaign.targetsFrozenAt || targetCount > 0,
    deliveryReadiness: deliveryReadiness(campaign),
  });
});
const getReadiness = handler(async (req, res) =>
  ok(res, deliveryReadiness(await S.getCampaign(id(req.params.id),undefined,false,true))),
);
const previewTargets = handler(async (req, res) =>
  ok(res, await S.previewTargets(id(req.params.id))),
);
const generateCampaignTargets = handler(async (req, res) => {
  const r = await S.freezeTargets(id(req.params.id));
  ok(res, r, r.alreadyFrozen ? 200 : 201);
});
const getTargets = handler(async (req, res) => {
  const campaignId = id(req.params.id);
  const { page, limit, offset } = pagination(req.query, 20);
  const view = option(req.query.view, ["frozen", "auto"], "frozen", "Tampilan target");
  const order = campaignTargetOrder(req.query);
  const frozenPage = transaction => CampaignTarget.findAndCountAll({
    where: { campaignId },
    include: [
      {
        model: Customer,
        as: "customer",
        attributes: ["id", "customerCode", "name", "isActive"],
      },
    ],
    limit,
    offset,
    order,
    ...(transaction ? { transaction } : {}),
  });
  // Preserve the existing frozen-only contract for integrations not requesting auto.
  if (view === "frozen") {
    await S.getCampaign(campaignId,undefined,false,true);
    const { count, rows } = await frozenPage();
    return ok(res, { targets: rows, pagination: pageInfo(count, page, limit) });
  }
  // A single transaction keeps the mode decision and the matching page consistent.
  const data = await sequelize.transaction(async transaction => {
    const campaign = await S.getCampaign(campaignId,transaction,false,true);
    const countFrozen = await CampaignTarget.count({ where: { campaignId }, transaction });
    const preview = !campaign.deletedAt && campaign.deliveryMode === "live" && campaign.status === "draft" &&
      !campaign.targetsFrozenAt && Number(countFrozen) === 0;
    const { count, rows } = preview
      ? await S.previewTargetPage(campaign, {sortBy:req.query.sortBy,sortDirection:req.query.sortDirection,offset,limit}, transaction)
      : await frozenPage(transaction);
    const targets = campaign.deliveryMode === "live"
      ? await S.withDeliveryChannels(campaign, rows, transaction)
      : rows;
    return { targetMode: preview ? "preview" : "frozen", targets, pagination: pageInfo(count, page, limit) };
  });
  ok(res, data);
});
const simulateDelivery = handler(async (req, res) => {
  const result = await D.simulateCampaignDelivery(id(req.params.id));
  ok(res, result, result.alreadySimulated ? 200 : 201);
});
const testDelivery = handler(async () => D.testCampaignDelivery());
const getDeliverySummary = handler(async (req, res) => {
  const campaign = await S.getCampaign(id(req.params.id),undefined,false,true);
  const logs = await CampaignDeliveryLog.findAll({
    where: { campaignId: campaign.id },
    attributes: ["channel", "status", "customerId"],
  });
  const summary = D.summarize(logs);
  ok(res, {
    campaign: {
      id: campaign.id,
      campaignCode: campaign.campaignCode,
      campaignName: campaign.campaignName,
      deliveryMode: campaign.deliveryMode,
      status: campaign.status,
    },
    summary,
    uniqueSimulatedTargets: new Set(
      logs
        .filter((l) => l.status === "simulated")
        .map((l) => String(l.customerId)),
    ).size,
    countUnit: "channel_record",
  });
});
const getDeliveryLogs = handler(async (req, res) => {
  const campaignId = id(req.params.id);
  await S.getCampaign(campaignId,undefined,false,true);
  const { page, limit, offset } = pagination(req.query, 20);
  const channel = option(
    req.query.channel,
    ["whatsapp", "email", "all"],
    "all",
    "Channel",
  );
  const status = option(
    req.query.status,
    [...require("../utils/liveDeliveryPolicy").STATES, "all"],
    "all",
    "Status",
  );
  const where = {
    campaignId,
    ...(channel === "all" ? {} : { channel }),
    ...(status === "all" ? {} : { status }),
  };
  const { count, rows } = await CampaignDeliveryLog.findAndCountAll({
    where,
    include: [
      {
        model: Customer,
        as: "customer",
        attributes: ["id", "customerCode", "name"],
      },
    ],
    limit,
    offset,
    order: campaignLogOrder(req.query),
  });
  ok(res, { logs: rows, pagination: pageInfo(count, page, limit) });
});
module.exports = {
  deleteCampaign:handler(async(req,res)=>ok(res,await S.deleteCampaign(id(req.params.id)))),
  approveCheckout:handler(async(req,res)=>ok(res,{campaign:await checkout.approval(id(req.params.id),req.body,req.user.id)})),
  revokeCheckout:handler(async(req,res)=>ok(res,{campaign:await checkout.revoke(id(req.params.id),req.user.id)})),
  createCampaign,
  editCampaign,
  getCampaigns,
  getCampaignById,
  getReadiness,
  previewTargets,
  generateCampaignTargets,
  getTargets,
  simulateDelivery,
  getDeliverySummary,
  getDeliveryLogs,
  testDelivery,
  schedule: handler(async (req, res) =>
    ok(res, await L.transition(id(req.params.id), "schedule")),
  ),
  start: handler(async (req, res) =>
    ok(res, await L.transition(id(req.params.id), "start")),
  ),
  complete: handler(async (req, res) =>
    ok(res, await L.transition(id(req.params.id), "complete")),
  ),
  cancel: handler(async (req, res) =>
    ok(res, await L.transition(id(req.params.id), "cancel")),
  ),
};
