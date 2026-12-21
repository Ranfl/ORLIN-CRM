const { Op } = require("sequelize");
const {
  AnalysisRun,
  RfmResult,
  ClusterResult,
  Customer,
  Segment,
} = require("../models");
const { runRfmAnalysis } = require("../services/analysis.service");
const { getModelInfo: modelInfo } = require("../services/ml.service");
const { httpError } = require("../utils/account");
const { id, pagination, option, search } = require("../utils/coreValidation");
const {
  resolveAnalysisRequest,
  analysisContext,
} = require("../utils/analysisPolicy");
const { analysisHistoryOrder, analysisCustomerOrder } = require("../utils/listSorting");
const { CLUSTER_CODES } = require("../utils/analysisValidation");

const handler = (action) => async (req, res, next) => {
  try {
    await action(req, res);
  } catch (error) {
    next(error);
  }
};
const respond = (res, data) => res.json({ success: true, data });
const paging = (count, page, limit) => ({
  page,
  limit,
  totalData: count,
  totalPages: Math.ceil(count / limit),
});
const round = (value) => Number(value.toFixed(2));
const nullableNumber = (value) => (value == null ? null : Number(value));
const resultIncludes = (customerWhere = {}, segmentWhere = {}) => [
  {
    model: Customer,
    as: "customer",
    required: true,
    where: customerWhere,
    attributes: ["id", "customerCode", "name", "whatsapp", "email", "isActive"],
  },
  {
    model: Segment,
    as: "segment",
    required: true,
    where: segmentWhere,
    attributes: ["id", "code", "name", "description", "defaultObjective"],
  },
  {
    model: RfmResult,
    as: "rfmResult",
    required: true,
    attributes: [
      "id",
      "lastTransactionDate",
      "recency",
      "frequency",
      "monetary",
    ],
  },
];
const orderByMoney = [
  [{ model: RfmResult, as: "rfmResult" }, "monetary", "DESC"],
  ["id", "ASC"],
];
const toPlain = (row) => row.toJSON();
async function getRun(rawId, completed = false) {
  const run = await AnalysisRun.findByPk(id(rawId));
  if (!run) throw httpError(404, "Analysis run tidak ditemukan.");
  if (completed && run.status !== "completed")
    throw httpError(400, "Analysis run belum selesai.");
  return run;
}
function stats(values) {
  if (!values.length) return { min: null, max: null, average: null, total: 0 };
  const total = values.reduce((a, b) => a + b, 0);
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    average: round(total / values.length),
    total: round(total),
  };
}
async function profiles(run) {
  const [segments, rows] = await Promise.all([
    Segment.findAll({
      where: { code: { [Op.in]: CLUSTER_CODES } },
      attributes: ["id", "code", "name", "defaultObjective"],
    }),
    ClusterResult.findAll({
      where: { analysisRunId: run.id },
      attributes: ["clusterNumber", "segmentId"],
      include: [
        {
          model: RfmResult,
          as: "rfmResult",
          required: true,
          attributes: ["recency", "frequency", "monetary"],
        },
        {
          model: Customer,
          as: "customer",
          required: true,
          attributes: ["isActive"],
        },
      ],
    }),
  ]);
  const grouped = CLUSTER_CODES.map((code, clusterNumber) => {
    const s = segments.find((segment) => segment.code === code);
    const members = rows.filter((row) => row.clusterNumber === clusterNumber);
    if (!s || members.some((r) => String(r.segmentId) !== String(s.id)))
      throw httpError(500, "Data profil segment tidak konsisten.");
    const values = (key) => members.map((r) => Number(r.rfmResult[key]));
    const r = stats(values("recency")),
      f = stats(values("frequency")),
      m = stats(values("monetary"));
    return {
      clusterNumber,
      code,
      name: s.name,
      objective: s.defaultObjective,
      total: members.length,
      percentage: rows.length ? round((members.length / rows.length) * 100) : 0,
      eligibleActiveCustomers: members.filter((x) => x.customer.isActive)
        .length,
      averageRecency: r.average,
      averageFrequency: f.average,
      averageMonetary: m.average,
      totalMonetary: m.total,
    };
  });
  if (
    rows.length !== Number(run.totalCustomers) ||
    grouped.reduce((n, g) => n + g.total, 0) !== rows.length
  )
    throw httpError(500, "Jumlah profil segment tidak konsisten.");
  return grouped;
}
const createAnalysis = handler(async (req, res) => {
  const run = await runRfmAnalysis({
    ...resolveAnalysisRequest(req.body),
    userId: req.user.id,
  });
  res
    .status(201)
    .json({
      success: true,
      message: "Analisis RFM dan clustering berhasil.",
      data: { analysisRun: { ...toPlain(run), ...analysisContext(run) } },
    });
});
const getAnalyses = handler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query, 20);
  const status = option(
    req.query.status,
    ["pending", "processing", "completed", "failed", "all"],
    "all",
    "Status",
  );
  const mode = option(
    req.query.mode,
    ["legacy", "baseline", "operational", "custom", "all"],
    "all",
    "Mode",
  );
  const where = {
    ...(status === "all" ? {} : { status }),
    ...(mode === "all" ? {} : { analysisMode: mode }),
  };
  const { rows, count } = await AnalysisRun.findAndCountAll({
    where,
    limit,
    offset,
    order: analysisHistoryOrder(req.query),
  });
  respond(res, {
    analyses: rows.map((r) => ({ ...toPlain(r), ...analysisContext(r) })),
    pagination: paging(count, page, limit),
  });
});
const getAnalysisById = handler(async (req, res) => {
  const run = await getRun(req.params.id);
  const rows =
    run.status === "completed"
      ? await ClusterResult.findAll({
          where: { analysisRunId: run.id },
          include: resultIncludes(),
          limit: 200,
          order: orderByMoney,
        })
      : [];
  respond(res, {
    analysisRun: {
      ...toPlain(run),
      ...analysisContext(run),
      clusterResults: rows,
      clusterResultsTruncated: Number(run.totalCustomers || 0) > rows.length,
    },
  });
});
const getAnalysisSummary = handler(async (req, res) => {
  const run = await getRun(req.params.id, true);
  const [p, rows] = await Promise.all([
    profiles(run),
    RfmResult.findAll({
      where: { analysisRunId: run.id },
      attributes: ["recency", "frequency", "monetary"],
    }),
  ]);
  if (rows.length !== Number(run.totalCustomers))
    throw httpError(500, "Jumlah RFM tidak konsisten.");
  const r = stats(rows.map((x) => Number(x.recency))),
    f = stats(rows.map((x) => Number(x.frequency))),
    m = stats(rows.map((x) => Number(x.monetary)));
  respond(res, {
    analysis: {
      id: run.id,
      name: run.name,
      startDate: run.startDate,
      endDate: run.endDate,
      referenceDate: run.referenceDate,
      totalCustomers: Number(run.totalCustomers),
      modelVersion: run.modelVersion,
      preprocessing: run.preprocessing,
      kValue: run.kValue,
      status: run.status,
      ...analysisContext(run),
    },
    metrics: {
      silhouetteScore: nullableNumber(run.silhouetteScore),
      daviesBouldinIndex: nullableNumber(run.daviesBouldinIndex),
      calinskiHarabaszScore: nullableNumber(run.calinskiHarabaszScore),
    },
    segmentDistribution: p
      .map(({ code, name, objective, total, percentage }) => ({
        code,
        name,
        objective,
        total,
        percentage,
      }))
      .sort((a, b) => b.total - a.total),
    rfmStatistics: {
      recency: { min: r.min, max: r.max, average: r.average },
      frequency: {
        min: f.min,
        max: f.max,
        average: f.average,
        totalVisits: f.total,
      },
      monetary: { min: m.min, max: m.max, average: m.average, total: m.total },
    },
  });
});
const getAnalysisProfiles = handler(async (req, res) => {
  const run = await getRun(req.params.id, true);
  respond(res, {
    analysisRunId: run.id,
    profileType: "observed_run_means",
    context: analysisContext(run),
    profiles: await profiles(run),
  });
});
const getAnalysisCharts = handler(async (req, res) => {
  const run = await getRun(req.params.id, true);
  const { page, limit, offset } = pagination(req.query, 200, 500);
  const { rows, count } = await ClusterResult.findAndCountAll({
    where: { analysisRunId: run.id },
    attributes: ["id", "clusterNumber"],
    include: [
      {
        model: RfmResult,
        as: "rfmResult",
        required: true,
        attributes: ["recency", "frequency", "monetary"],
      },
      { model: Segment, as: "segment", required: true, attributes: ["code"] },
    ],
    limit,
    offset,
    distinct: true,
    order: [["id", "ASC"]],
  });
  respond(res, {
    analysisRunId: run.id,
    scatterPoints: rows.map((x) => ({
      clusterNumber: x.clusterNumber,
      segmentCode: x.segment.code,
      recency: Number(x.rfmResult.recency),
      frequency: Number(x.rfmResult.frequency),
      monetary: Number(x.rfmResult.monetary),
    })),
    pagination: paging(count, page, limit),
  });
});
const getAnalysisCustomers = handler(async (req, res) => {
  const order = analysisCustomerOrder(req.query);
  const run = await getRun(req.params.id, true);
  const { page, limit, offset } = pagination(req.query);
  const keyword = search(req.query.search),
    code = option(
      req.query.segment,
      [...CLUSTER_CODES, "all"],
      "all",
      "Segment",
    );
  const where = keyword
    ? {
        [Op.or]: [
          { name: { [Op.like]: "%" + keyword + "%" } },
          { customerCode: { [Op.like]: "%" + keyword + "%" } },
        ],
      }
    : {};
  const { rows, count } = await ClusterResult.findAndCountAll({
    where: { analysisRunId: run.id },
    include: resultIncludes(where, code === "all" ? {} : { code }),
    limit,
    offset,
    distinct: true,
    order,
  });
  respond(res, { customers: rows, pagination: paging(count, page, limit) });
});
const getAnalysisCustomerById = handler(async (req, res) => {
  const run = await getRun(req.params.id, true);
  const result = await ClusterResult.findOne({
    where: { analysisRunId: run.id, customerId: id(req.params.customerId) },
    include: resultIncludes(),
  });
  if (!result) throw httpError(404, "Hasil analisis customer tidak ditemukan.");
  respond(res, {
    customer: result.customer,
    rfm: result.rfmResult,
    clustering: {
      clusterNumber: result.clusterNumber,
      silhouetteValue: result.silhouetteValue,
      segment: result.segment,
    },
  });
});
const getModelInfo = handler(async (_, res) => respond(res, await modelInfo()));
module.exports = {
  createAnalysis,
  getAnalyses,
  getAnalysisById,
  getAnalysisSummary,
  getAnalysisCustomers,
  getAnalysisCustomerById,
  getAnalysisProfiles,
  getAnalysisCharts,
  getModelInfo,
};
