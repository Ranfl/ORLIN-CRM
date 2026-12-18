const { Op } = require("sequelize");
const {
  Campaign,
  CampaignTarget,
  PromotionStrategy,
  AnalysisRun,
  Segment,
  Customer,
  User,
  CampaignDeliveryLog,
} = require("../models");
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
    campaign: await S.editCampaign(id(req.params.id), campaignBody(req.body)),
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
  const { count, rows } = await Campaign.findAndCountAll({
    where,
    include: includes(),
    limit,
    offset,
    distinct: true,
    order: [
      ["created_at", "DESC"],
      ["id", "DESC"],
    ],
  });
  ok(res, { campaigns: rows, pagination: pageInfo(count, page, limit) });
});
const getCampaignById = handler(async (req, res) => {
  const campaignId = id(req.params.id);
  await S.getCampaign(campaignId);
  const campaign = await Campaign.findByPk(campaignId, { include: includes() });
  const targetCount = await CampaignTarget.count({ where: { campaignId } });
  ok(res, {
    campaign,
    targetCount,
    targetFrozen: targetCount > 0,
    deliveryReadiness: deliveryReadiness(campaign),
  });
});
const getReadiness = handler(async (req, res) =>
  ok(res, deliveryReadiness(await S.getCampaign(id(req.params.id)))),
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
  await S.getCampaign(campaignId);
  const { page, limit, offset } = pagination(req.query, 20);
  const { count, rows } = await CampaignTarget.findAndCountAll({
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
    order: [["id", "ASC"]],
  });
  ok(res, { targets: rows, pagination: pageInfo(count, page, limit) });
});
const simulateDelivery = handler(async (req, res) => {
  const result = await D.simulateCampaignDelivery(id(req.params.id));
  ok(res, result, result.alreadySimulated ? 200 : 201);
});
const testDelivery = handler(async () => D.testCampaignDelivery());
const getDeliverySummary = handler(async (req, res) => {
  const campaign = await S.getCampaign(id(req.params.id));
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
    countUnit: "channel_attempt",
  });
});
const getDeliveryLogs = handler(async (req, res) => {
  const campaignId = id(req.params.id);
  await S.getCampaign(campaignId);
  const { page, limit, offset } = pagination(req.query, 20);
  const channel = option(
    req.query.channel,
    ["whatsapp", "email", "all"],
    "all",
    "Channel",
  );
  const status = option(
    req.query.status,
    ["pending", "simulated", "sent", "failed", "all"],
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
    order: [["id", "ASC"]],
  });
  ok(res, { logs: rows, pagination: pageInfo(count, page, limit) });
});
module.exports = {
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
