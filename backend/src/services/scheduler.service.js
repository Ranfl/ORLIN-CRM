const { Op, QueryTypes } = require("sequelize");
const sequelize = require("../config/database");
const live=require("./liveDispatch.service");
const { Campaign } = require("../models");
const { transition } = require("./campaignLifecycle.service");
const { automationModes } = require("./campaignReadiness.service");
const {
  generateWeeklyNewCustomerNotification,
} = require("./notification.service");
const { mondayOf } = require("../utils/calendarPolicy");
const { formatWib, addDays, dateOnly } = require("../utils/businessDate");
const { generateCRMInsightNotifications } = require("./crmInsight.service");
const INSIGHT_KEY = "scheduler.insight_latest_operational_run";
const KEY = "scheduler.weekly_next_monday";
async function weeklyCatchup(now = new Date()) {
  const currentMonday = mondayOf(formatWib(now));
  // Unique settings.setting_key exists in current audited schema. DB lock+cursor commit
  // atomically together with the logical weekly notification.
  for (let i = 0; i < 12; i++) {
    const done = await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        "INSERT INTO settings(setting_key,setting_value,description) VALUES (:key,:initial,'Internal scheduler cursor') ON DUPLICATE KEY UPDATE setting_key=setting_key",
        {
          replacements: { key: KEY, initial: addDays(currentMonday, -7) },
          transaction,
        },
      );
      const [row] = await sequelize.query(
        "SELECT setting_value AS nextWeek FROM settings WHERE setting_key=:key FOR UPDATE",
        { replacements: { key: KEY }, type: QueryTypes.SELECT, transaction },
      );
      const week = dateOnly(row.nextWeek);
      if (week >= currentMonday) return true;
      await generateWeeklyNewCustomerNotification(
        { weekStart: week },
        transaction,
        now,
      );
      await sequelize.query(
        "UPDATE settings SET setting_value=:next WHERE setting_key=:key",
        { replacements: { key: KEY, next: addDays(week, 7) }, transaction },
      );
      return false;
    });
    if (done) break;
  }
}
async function insightLatest(now = new Date()) {
  if (process.env.CRM_AUTO_INSIGHTS_ENABLED !== "true") return;
  // Latest operational snapshot only, no baseline/custom/legacy backfill.
  await sequelize.transaction(async (transaction) => {
    await sequelize.query(
      "INSERT INTO settings(setting_key,setting_value,description) VALUES (:key,'0','Internal scheduler insight cursor') ON DUPLICATE KEY UPDATE setting_key=setting_key",
      { replacements: { key: INSIGHT_KEY }, transaction },
    );
    const [cursor] = await sequelize.query(
      "SELECT setting_value AS lastRun FROM settings WHERE setting_key=:key FOR UPDATE",
      {
        replacements: { key: INSIGHT_KEY },
        type: QueryTypes.SELECT,
        transaction,
      },
    );
    const [run] = await sequelize.query(
      "SELECT id FROM analysis_runs WHERE status='completed' AND analysis_mode='operational' AND reference_date<=:today ORDER BY reference_date DESC,id DESC LIMIT 1",
      {
        replacements: { today: formatWib(now) },
        type: QueryTypes.SELECT,
        transaction,
      },
    );
    if (!run || String(run.id) === String(cursor.lastRun)) return;
    await generateCRMInsightNotifications(run.id, transaction);
    await sequelize.query(
      "UPDATE settings SET setting_value=:run WHERE setting_key=:key",
      { replacements: { run: String(run.id), key: INSIGHT_KEY }, transaction },
    );
  });
}
async function campaignTick(now = new Date()) {
  const modes=automationModes();
  if(!modes.length)return;
  const due = await Campaign.findAll({
    where: {
      deletedAt:null,deliveryMode: { [Op.in]: modes },
      [Op.and]: [{[Op.or]:[{deliveryMode:"simulation"},{liveAuthorizedAt:{[Op.ne]:null}}]}],
      [Op.or]: [
        { status: "scheduled", startDatetime: { [Op.lte]: now } },
        { status: "active", endDatetime: { [Op.lte]: now } },
      ],
    },
    attributes: ["id"], order: [["id", "ASC"]], limit: 100,
  });
  for (const row of due) {
    try { await transition(row.id, null, { automatic: true, now }); }
    catch (error) { console.error("[Scheduler] Campaign "+row.id+" transition failed:", error.status || error.code || error.name); }
  }
}
async function runTick(now = new Date()) {
  // Jobs are isolated: a campaign query failure must not block weekly notifications.
  for(const [name,job] of [["campaign",campaignTick],["weekly",weeklyCatchup],["insight",insightLatest]]){
    try{await job(now);}
    catch(error){console.error("[Scheduler] "+name+" failed:",error.code||error.name);}
  }
}
let dispatchRunning=false, running=false, maintenanceRunning=false;
let timer=null, maintenanceTimer=null;
async function runCampaignDeliveryTick({transitionDue=campaignTick,dispatch=live.tick}={}){
  await transitionDue();
  // Transitions commit before this tick claims messages. Provider latency must not
  // block later transition ticks (the dispatch lock is separate).
  if(dispatchRunning)return;
  dispatchRunning=true;
  void Promise.resolve().then(()=>dispatch()).catch(e=>console.error("[Dispatch] Tick failed:",e.code||e.name)).finally(()=>{dispatchRunning=false;});
}
function startScheduler() {
  if(process.env.CRM_SCHEDULER_ENABLED!=="true"){console.log("[Scheduler] Disabled.");return;}
  if(timer)return;
  const poll=async()=>{
    if(running)return;
    running=true;
    try{await runCampaignDeliveryTick();}catch(error){console.error("[Scheduler] Campaign tick failed:",error.code||error.name);}
    finally{running=false;}
  };
  const maintenance=async()=>{
    if(maintenanceRunning)return;
    maintenanceRunning=true;
    try{for(const job of [weeklyCatchup,insightLatest])try{await job();}catch(error){console.error("[Scheduler] Maintenance failed:",error.code||error.name);}}
    finally{maintenanceRunning=false;}
  };
  timer=setInterval(poll,10000);timer.unref();
  maintenanceTimer=setInterval(maintenance,30000);maintenanceTimer.unref();
  void poll();void maintenance();
  console.log("[Scheduler] Enabled: campaign 10s polling; transitions before dispatch, notification maintenance 30s.");
}
function stopScheduler() {
  if (timer) clearInterval(timer);
  if(maintenanceTimer)clearInterval(maintenanceTimer);
  timer = null;maintenanceTimer=null;
}
module.exports = {
  startScheduler,
  stopScheduler,
  runTick,
  campaignTick,
  runCampaignDeliveryTick,
  weeklyCatchup,
  insightLatest,
};
