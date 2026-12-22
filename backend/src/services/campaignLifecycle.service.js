const sequelize = require("../config/database");
const { CampaignTarget, CampaignDeliveryLog } = require("../models");
const { getCampaign } = require("./campaign.service");
const { dueAction } = require("../utils/campaignPolicy");
const {
  assertScheduleReady,
  automationModes,
} = require("./campaignReadiness.service");
const { httpError } = require("../utils/account");
const {assertOperationalMode}=require("../utils/operationalPolicy");
const { createNotificationForAllUsers } = require("./notification.service");
const live=require("./liveDispatch.service");
const RULES = {
  schedule: ["draft", "scheduled"],
  start: ["scheduled", "active"],
  complete: ["active", "completed"],
  cancel: [null, "cancelled"],
  missed: ["scheduled", "cancelled"],
};
function checkTransition(c, action, now) {
  const rule = RULES[action];
  if (!rule) throw httpError(400, "Action tidak valid.");
  if (action !== "cancel" && c.deliveryMode === "test")
    throw httpError(
      409,
      "Campaign test tidak dapat dijalankan sebagai campaign pelanggan.",
    );
  if (
    (action === "schedule" || action === "start") &&
    c.deliveryMode !== "simulation"
  )
    assertScheduleReady(c);
  if (c.status === rule[1]) return false;
  if (
    action === "cancel"
      ? !["draft", "scheduled", "active"].includes(c.status)
      : c.status !== rule[0]
  )
    throw httpError(409, "Status campaign tidak sesuai dengan action.");
  const start = new Date(c.startDatetime),
    end = new Date(c.endDatetime);
  if (action === "schedule" && !(now < start && start < end))
    throw httpError(409, "Campaign harus dijadwalkan sebelum waktu mulai.");
  if (action === "start" && !(now >= start && now < end))
    throw httpError(
      409,
      "Campaign hanya dapat dimulai dalam periode yang ditentukan.",
    );
  if (action === "complete" && now < end)
    throw httpError(409, "Campaign belum mencapai waktu selesai.");
  if (action === "missed" && now < end)
    throw httpError(409, "Periode campaign belum terlewat.");
  return true;
}
async function transition(
  campaignId,
  requestedAction,
  { automatic = false, now } = {},
) {
  return sequelize.transaction(async (transaction) => {
    const c = await getCampaign(campaignId, transaction, true);
    const clock = now || new Date();
    // Legacy live records never dispatch without explicit Owner authorization in this version.
    if(automatic&&c.deliveryMode==="live"&&!c.liveAuthorizedAt)return {campaignId:c.id,status:c.status,unchanged:true};
    const action = automatic
      ? dueAction(c, clock, automationModes())
      : requestedAction;
    if (!action) return { campaignId: c.id, status: c.status, unchanged: true };
    if(action!=="cancel")assertOperationalMode(c.deliveryMode);
    const previousStatus = c.status;
    if (!checkTransition(c, action, clock))
      return {
        campaignId: c.id,
        status: c.status,
        previousStatus,
        unchanged: true,
      };
    const targetCount = await CampaignTarget.count({
      where: { campaignId },
      transaction,
    });
    if(c.deliveryMode==="live"){
      if(action==="schedule"){
        if(!targetCount||!c.targetsFrozenAt)throw httpError(409,"Kunci target terlebih dahulu.");
        await live.authorizeQueue(c,transaction);
      }
      if(action==="start"&&!c.liveAuthorizedAt)throw httpError(409,"Campaign lama belum disetujui untuk pengiriman aktual. Buat campaign baru.");
      if(["cancel","complete","missed"].includes(action))await live.closeQueue(c,transaction);
    }
    if (c.deliveryMode==="simulation"&&(action === "schedule" || action === "start")) {
      // Simulated logs are a prerequisite only for a simulation campaign.
      const simulated = await CampaignDeliveryLog.count({
        where: { campaignId, status: "simulated" },
        transaction,
      });
      if (!targetCount || !simulated) {
        if (automatic && action === "start") {
          // A legacy simulation may have been scheduled without completed simulation logs.
          // Do not manufacture delivery or active state; cancel and notify.
          await c.update(
            {
              status: "cancelled",
              cancelledAt: clock,
              lastTransitionSource: "scheduler",
              lastTransitionReason: "simulation_not_ready",
            },
            { transaction },
          );
          await createNotificationForAllUsers(
            {
              notificationType: "campaign_invalid",
              title: "Campaign Dibatalkan",
              message: `Campaign "${c.campaignName}" tidak memenuhi syarat target atau simulasi.`,
              referenceType: "campaign",
              referenceId: c.id,
            },
            transaction,
          );
          return {
            campaignId: c.id,
            status: c.status,
            previousStatus,
            reason: "simulation_not_ready",
          };
        }
        throw httpError(
          409,
          "Bekukan target dan lakukan simulasi terlebih dahulu.",
        );
      }
    }
    const timestampField = {
      schedule: "scheduledAt",
      start: "startedAt",
      complete: "completedAt",
      cancel: "cancelledAt",
      missed: "cancelledAt",
    }[action];
    await c.update(
      {
        status: RULES[action][1],
        ...(action==="schedule"&&c.deliveryMode==="live"?{liveAuthorizedAt:clock}:{}),
        [timestampField]: clock,
        lastTransitionSource: automatic ? "scheduler" : "manual",
        lastTransitionReason: action === "missed" ? "period_missed" : action,
      },
      { transaction },
    );
    const events = {
      start: [
        "campaign_started",
        "Campaign Dimulai",
        c.deliveryMode === "simulation"
          ? "telah dimulai (mode simulasi; tidak ada pengiriman aktual)."
          : "telah dimulai.",
      ],
      complete: ["campaign_completed", "Campaign Selesai", "telah selesai."],
      cancel: [
        "campaign_cancelled",
        "Campaign Dibatalkan",
        "telah dibatalkan.",
      ],
      missed: [
        "campaign_missed",
        "Campaign Terlewat",
        "dibatalkan karena seluruh periode terlewat tanpa sempat dimulai.",
      ],
    };
    if (events[action]) {
      const [notificationType, title, message] = events[action];
      await createNotificationForAllUsers(
        {
          notificationType,
          title,
          message: `Campaign "${c.campaignName}" ${message}`,
          referenceType: "campaign",
          referenceId: c.id,
        },
        transaction,
      );
    }
    return {
      campaignId: c.id,
      campaignCode: c.campaignCode,
      campaignName: c.campaignName,
      previousStatus,
      status: c.status,
      targetCount,
      startDatetime: c.startDatetime,
      endDatetime: c.endDatetime,
      unchanged: false,
    };
  });
}
module.exports = { transition, checkTransition };
