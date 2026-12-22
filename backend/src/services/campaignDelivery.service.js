const sequelize = require("../config/database");
const { CampaignTarget, CampaignDeliveryLog, Customer } = require("../models");
const { httpError } = require("../utils/account");
const {assertOperationalMode}=require("../utils/operationalPolicy");
const { getCampaign } = require("./campaign.service");
const {
  validatedContact,
  channels,
  assertSimulation,
} = require("../utils/campaignPolicy");
function planLogs(c, targets) {
  return targets.flatMap((target) =>
    channels(c).map((channel) => {
      const customer = target.customer;
      const contact = validatedContact(customer, channel);
      return {
        campaignId: c.id,
        customerId: target.customerId,
        channel,
        recipient: contact || "N/A",
        status: contact ? "simulated" : "failed",
        attemptNumber: 1,
        providerMessageId: null,
        sentAt: null,
        errorMessage: contact
          ? null
          : "Simulasi: pelanggan nonaktif atau kontak tidak valid.",
      };
    }),
  );
}
function summarize(logs) {
  const {STATES}=require("../utils/liveDeliveryPolicy");
  const counts=()=>({total:0,...Object.fromEntries(STATES.map(s=>[s,0]))});
  const summary = {
    total: logs.length,
    whatsapp: counts(),
    email: counts(),
  };
  for (const log of logs) {
    const c = summary[log.channel];
    if (c) {
      c.total++;
      if (Object.hasOwn(c, log.status)) c[log.status]++;
    }
  }
  return summary;
}
function simulationResponse(c, logs, alreadySimulated, totalTargets) {
  return {
    campaignId: c.id,
    campaign: {
      id: c.id,
      campaignCode: c.campaignCode,
      campaignName: c.campaignName,
      deliveryMode: c.deliveryMode,
      segmentId: c.segmentId,
    },
    alreadySimulated,
    summary: {
      ...summarize(logs),
      totalTargets,
      totalDeliveryRecords: logs.length,
    },
    deliveryMode: "simulation",
    note: "Tidak ada pesan yang dikirim.",
  };
}
async function simulateCampaignDelivery(id) {
  return sequelize.transaction(async (transaction) => {
    const c = await getCampaign(id, transaction, true);
    assertOperationalMode(c.deliveryMode);
    assertSimulation(c);
    const existing = await CampaignDeliveryLog.findAll({
      where: { campaignId: id },
      transaction,
    });
    if (existing.length) {
      if (existing.some((l) => l.status === "sent" || l.status === "pending"))
        throw httpError(409, "Terdapat log legacy non-simulasi.");
      return simulationResponse(
        c,
        existing,
        true,
        new Set(existing.map((l) => String(l.customerId))).size,
      );
    }
    if (c.status !== "draft")
      throw httpError(409, "Simulasi hanya dapat dilakukan saat draft.");
    const targets = await CampaignTarget.findAll({
      where: { campaignId: id },
      include: [
        {
          model: Customer,
          as: "customer",
          required: true,
          attributes: ["id", "whatsapp", "email", "isActive"],
        },
      ],
      transaction,
    });
    if (!targets.length) throw httpError(409, "Target belum dibekukan.");
    const logs = planLogs(c, targets);
    if (!logs.some((l) => l.status === "simulated"))
      throw httpError(
        422,
        "Tidak ada channel kontak yang dapat disimulasikan.",
      );
    await CampaignDeliveryLog.bulkCreate(logs, { transaction, validate: true });
    await c.update({ simulatedAt: new Date() }, { transaction });
    return simulationResponse(c, logs, false, targets.length);
  });
}
async function testCampaignDelivery() {
  throw httpError(
    403,
    "Pengiriman aktual WhatsApp/email dinonaktifkan sementara.",
  );
}
module.exports = {
  simulateCampaignDelivery,
  testCampaignDelivery,
  planLogs,
  summarize,
};
