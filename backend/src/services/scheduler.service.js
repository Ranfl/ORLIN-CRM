const {Op,QueryTypes}=require("sequelize");
const sequelize=require("../config/database");
const {Campaign}=require("../models");
const {transition}=require("./campaignLifecycle.service");
const {automationModes}=require("./campaignReadiness.service");
const {generateWeeklyNewCustomerNotification}=require("./notification.service");
const {mondayOf}=require("../utils/calendarPolicy");
const {formatWib,addDays,dateOnly}=require("../utils/businessDate");
const KEY="scheduler.weekly_next_monday";
async function weeklyCatchup(now=new Date()){
  const currentMonday=mondayOf(formatWib(now));
  // Unique settings.setting_key exists in current audited schema. DB lock+cursor commit
  // atomically together with the logical weekly notification.
  for(let i=0;i<12;i++){
    const done=await sequelize.transaction(async transaction=>{
      await sequelize.query("INSERT INTO settings(setting_key,setting_value,description) VALUES (:key,:initial,'Internal scheduler cursor') ON DUPLICATE KEY UPDATE setting_key=setting_key",
        {replacements:{key:KEY,initial:addDays(currentMonday,-7)},transaction});
      const [row]=await sequelize.query("SELECT setting_value AS nextWeek FROM settings WHERE setting_key=:key FOR UPDATE",{replacements:{key:KEY},type:QueryTypes.SELECT,transaction});
      const week=dateOnly(row.nextWeek);
      if(week>=currentMonday)return true;
      await generateWeeklyNewCustomerNotification({weekStart:week},transaction,now);
      await sequelize.query("UPDATE settings SET setting_value=:next WHERE setting_key=:key",{replacements:{key:KEY,next:addDays(week,7)},transaction});
      return false;
    });
    if(done)break;
  }
}
async function runTick(now=new Date()){
  const due=await Campaign.findAll({where:{deliveryMode:{[Op.in]:automationModes()},[Op.or]:[
    {status:"scheduled",startDatetime:{[Op.lte]:now}},
    {status:"active",endDatetime:{[Op.lte]:now}}
  ]},attributes:["id"],order:[["id","ASC"]],limit:100});
  for(const row of due){try{await transition(row.id,null,{automatic:true,now});}catch(error){console.error("[Scheduler] Campaign transition failed:",error.code||error.name);}}
  await weeklyCatchup(now);
}
let timer=null,running=false;
function startScheduler(){
  if(process.env.CRM_SCHEDULER_ENABLED!=="true"){console.log("[Scheduler] Disabled.");return;}
  if(timer)return;
  const tick=async()=>{
    if(running)return;running=true;
    try{await runTick();}catch(error){console.error("[Scheduler] Tick failed:",error.code||error.name);}
    finally{running=false;}
  };
  timer=setInterval(tick,30000);timer.unref();
  void tick();
  console.log("[Scheduler] Enabled: 30s polling, simulation only.");
}
function stopScheduler(){if(timer)clearInterval(timer);timer=null;}
module.exports={startScheduler,stopScheduler,runTick,weeklyCatchup};
