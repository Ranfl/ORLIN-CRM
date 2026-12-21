process.env.CRM_DEV_TOOLS_ENABLED="true";
const test=require("node:test"),assert=require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const P=require("../src/utils/campaignPolicy"),C=require("../src/utils/calendarPolicy");
const {planLogs,summarize,simulateCampaignDelivery,testCampaignDelivery}=require("../src/services/campaignDelivery.service");
const {checkTransition,transition}=require("../src/services/campaignLifecycle.service");
const {generateWeeklyNewCustomerNotification}=require("../src/services/notification.service");
const {resolvePeriod,getCampaignReport,getTransactionReport,getSegmentationReport}=require("../src/services/report.service");
const sequelize=require("../src/config/database");
const M=require("../src/models");
const now=new Date("2026-12-19T03:00:00Z");
const body={campaignName:"Promo",analysisRunId:4,segmentCode:"LOYAL",promotionType:"discount",promotionValue:15,promotionUnit:"percent",startDatetime:"2026-12-19T11:00:00",endDatetime:"2026-12-19T12:00:00",emailEnabled:true,emailSubject:"Promo",emailBody:"Line 1\nLine 2"};
test("campaign strict validation, local WIB, all planning modes",()=>{
  const c=P.campaignBody(body,now);
  assert.equal(c.startDatetime.toISOString(),"2026-12-19T04:00:00.000Z");
  assert.equal(c.promotionValue,"15.00");
  assert.equal(P.campaignBody({...body,deliveryMode:"live"},now).deliveryMode,"live");
  assert.equal(P.campaignBody({...body,deliveryMode:"test"},now).deliveryMode,"test");
  for(const patch of [{deliveryMode:"unknown"},{emailEnabled:"false"},{promotionValue:101},{promotionUnit:null},{endDatetime:"2026-02-30T15:00"},{startDatetime:"2026-12-19T23:61"},{emailSubject:null},{campaignName:" "},{segmentCode:"BAD"},{status:"active"}]){
    assert.throws(()=>P.campaignBody({...body,...patch},now));
  }
});
test("contacts normalized, no provider messages, status counts are channel attempts",()=>{
  const campaign={id:1,emailEnabled:true,whatsappEnabled:true};
  const targets=[{customerId:3,customer:{isActive:true,whatsapp:"081234567890",email:"a@example.test"}},{customerId:4,customer:{isActive:false,email:"a@example.test",whatsapp:"081234567890"}}];
  const logs=planLogs(campaign,targets);
  assert.equal(logs.length,4);
  assert.equal(logs[0].recipient,"6281234567890");
  assert.equal(logs.filter(x=>x.status==="simulated").length,2);
  assert.ok(logs.every(x=>x.providerMessageId===null&&x.sentAt===null));
  assert.equal(summarize(logs).whatsapp.failed,1);
  assert.equal(P.validatedContact({isActive:true,email:"bad"},"email"),null);
});
test("scheduler timing and actual-send protection",()=>{
  const c={status:"scheduled",deliveryMode:"simulation",startDatetime:"2026-12-19T04:00:00Z",endDatetime:"2026-12-19T05:00:00Z"};
  assert.equal(P.dueAction(c,now),null);
  assert.equal(P.dueAction(c,new Date(c.startDatetime)),"start");
  assert.equal(P.dueAction(c,new Date(c.endDatetime)),"missed");
  assert.equal(P.dueAction({...c,status:"active"},new Date(c.endDatetime)),"complete");
  assert.equal(P.dueAction({...c,deliveryMode:"live"},new Date(c.endDatetime)),null);
  assert.throws(()=>checkTransition(c,"start",now),{status:409});
  assert.equal(checkTransition({...c,status:"active"},"start",now),false);
  assert.throws(()=>checkTransition({...c,status:"active"},"complete",now),{status:409});
});
test("weekly calendar complete Mon-Sun WIB, leap date and month fill",()=>{
  assert.equal(C.mondayOf("2026-12-19"),"2026-12-14");
  assert.deepEqual(C.weekBounds("2026-12-07","2026-12-19"),{weekStart:"2026-12-07",weekEnd:"2026-12-13"});
  assert.throws(()=>C.weekBounds("2026-12-14","2026-12-19"));
  assert.throws(()=>C.weekBounds("2026-12-08","2026-12-19"));
  assert.throws(()=>C.weekBounds("2026-02-30","2026-12-19"));
  assert.deepEqual(C.fillMonths([{month:"2026-02",revenue:5}],"2026-01-31","2026-03-01",{revenue:0}),[{month:"2026-01",revenue:0},{month:"2026-02",revenue:5},{month:"2026-03",revenue:0}]);
});
test("empty & one-sided reports and explicit campaign future period",()=>{
  assert.deepEqual(C.resolveRange(null,null,null,null,"2026-12-19"),{startDate:"2026-12-19",endDate:"2026-12-19"});
  assert.deepEqual(C.resolveRange("2026-12-18",null,"2023-07-01","2026-06-30","2026-12-19"),{startDate:"2026-12-18",endDate:"2026-12-18"});
  assert.throws(()=>C.resolveRange("2026-01-01","2025-12-31",null,null,"2026-12-19"));
  assert.throws(()=>C.resolveRange("2026-01-01","2027-01-01",null,null,"2026-12-19"));
  assert.equal(C.resolveRange("2027-01-01","2027-01-07",null,null,"2026-12-19",true).endDate,"2027-01-07");
});
const fakeTx={LOCK:{UPDATE:"UPDATE"}};
test("simulation retry returns existing log and actual test is blocked (mock DB)",async t=>{
  t.mock.method(sequelize,"transaction",async fn=>fn(fakeTx));
  const c={id:1,status:"draft",deliveryMode:"simulation",whatsappEnabled:false,emailEnabled:true,update:async()=>{}};
  let logs=[];
  t.mock.method(M.Campaign,"findByPk",async(_,opts)=>{assert.equal(opts.lock,"UPDATE");return c;});
  t.mock.method(M.CampaignDeliveryLog,"findAll",async()=>logs);
  t.mock.method(M.CampaignTarget,"findAll",async()=>[{customerId:1,customer:{isActive:true,email:"a@example.test"}}]);
  t.mock.method(M.CampaignDeliveryLog,"bulkCreate",async(rows,opts)=>{assert.equal(opts.transaction,fakeTx);logs=rows;});
  const first=await simulateCampaignDelivery(1),second=await simulateCampaignDelivery(1);
  assert.equal(first.alreadySimulated,false);assert.equal(second.alreadySimulated,true);
  assert.equal(logs.length,1);assert.equal(logs[0].status,"simulated");
  await assert.rejects(testCampaignDelivery(1),{status:403});
});
test("lifecycle emits idempotent event inside transaction (mock DB)",async t=>{
  t.mock.method(sequelize,"transaction",async fn=>fn(fakeTx));
  const c={id:1,campaignName:"Promo",status:"scheduled",deliveryMode:"simulation",startDatetime:"2026-12-19T04:00:00Z",endDatetime:"2026-12-19T05:00:00Z",update:async(fields,opts)=>{assert.equal(opts.transaction,fakeTx);Object.assign(c,fields);}};
  t.mock.method(M.Campaign,"findByPk",async()=>c);
  t.mock.method(M.CampaignTarget,"count",async()=>1);
  t.mock.method(M.CampaignDeliveryLog,"count",async()=>1);
  t.mock.method(M.User,"findAll",async()=>[{id:9}]);
  const events=[];
  t.mock.method(M.Notification,"findOne",async()=>null);
  t.mock.method(M.Notification,"findOrCreate",async opts=>{assert.equal(opts.transaction,fakeTx);events.push(opts);return [{},true];});
  await transition(1,"start",{now:new Date(c.startDatetime)});
  await transition(1,"start",{now:new Date(c.startDatetime)});
  assert.equal(c.status,"active");assert.equal(events.length,1);assert.equal(events[0].where.dedupeKey,"campaign_started:campaign:1");
  await transition(1,"complete",{now:new Date(c.endDatetime)});
  assert.equal(c.status,"completed");assert.equal(events.length,2);
});
test("weekly already-created legacy notification skipped, correct first-visit scope (mock DB)",async t=>{
  t.mock.method(sequelize,"transaction",async fn=>fn(fakeTx));
  t.mock.method(sequelize,"query",async(sql,opts)=>{assert.match(sql,/status\s*=\s*'completed'/);assert.equal(opts.replacements.endExclusive,"2026-12-14 00:00:00");return [{total:2}];});
  t.mock.method(M.User,"findAll",async()=>[{id:1}]);
  t.mock.method(M.Notification,"findOne",async()=>({id:1}));
  const result=await generateWeeklyNewCustomerNotification({weekStart:"2026-12-07"},undefined,now);
  assert.equal(result.totalNewCustomers,2);assert.deepEqual(result.notification,{created:0,skipped:1});
});
test("report empty months and overlap SQL use completed and exclusive end (mock DB)",async t=>{
  t.mock.method(sequelize,"query",async(sql,opts)=>{
    if(sql.includes("FROM campaigns c")){assert.match(sql,/c.start_datetime < :endDate AND c.end_datetime > :startDate/);assert.equal(opts.replacements.endDate,"2026-12-20 00:00:00");return [];}
    assert.match(sql,/status\s*=\s*'completed'/);return [];
  });
  const r=await getTransactionReport("2026-10-01","2026-12-19");
  assert.equal(r.monthlyTrend.length,3);assert.equal(r.monthlyTrend[0].revenue,0);
  assert.deepEqual(await getCampaignReport("2026-12-19","2026-12-19"),[]);
});
test("explicit missing/unfinished analysis returns error (mock DB)",async t=>{
  const patch=t.mock.method(M.AnalysisRun,"findByPk",async()=>null);
  await assert.rejects(getSegmentationReport(999),{status:404});
  patch.mock.mockImplementation(async()=>({status:"processing"}));
  await assert.rejects(getSegmentationReport(999),{status:409});
});

test("target freeze keeps eligible active customers and is idempotent (mock DB)",async t=>{
  const {freezeTargets}=require("../src/services/campaign.service");
  const c={id:1,status:"draft",deliveryMode:"simulation",analysisRunId:4,segmentId:2,emailEnabled:true,whatsappEnabled:false,update:async()=>{}};
  let stored=[];
  t.mock.method(sequelize,"transaction",async fn=>fn(fakeTx));
  t.mock.method(M.Campaign,"findByPk",async(_,opts)=>{assert.equal(opts.lock,"UPDATE");return c;});
  t.mock.method(M.AnalysisRun,"findByPk",async()=>({status:"completed"}));
  t.mock.method(M.Segment,"findByPk",async()=>({isActive:true}));
  t.mock.method(M.ClusterResult,"findAll",async()=>[{customerId:1},{customerId:2},{customerId:3}]);
  t.mock.method(M.Customer,"findAll",async()=>[{id:1,isActive:true,email:"a@example.test"},{id:2,isActive:false,email:"b@example.test"},{id:3,isActive:true,email:"bad"}]);
  t.mock.method(M.CampaignTarget,"count",async()=>stored.length);
  t.mock.method(M.CampaignTarget,"bulkCreate",async(rows,opts)=>{assert.equal(opts.transaction,fakeTx);stored=rows;});
  assert.equal((await freezeTargets(1)).totalTargets,1);
  assert.equal(stored[0].customerId,1);
  assert.equal((await freezeTargets(1)).alreadyFrozen,true);
});
test("weekly cursor catches missed completed weeks and persists next week (mock DB)",async t=>{
  const {weeklyCatchup}=require("../src/services/scheduler.service");
  let cursor="2026-11-23",events=[];
  t.mock.method(sequelize,"transaction",async fn=>fn(fakeTx));
  t.mock.method(sequelize,"query",async(sql,opts)=>{
    if(sql.includes("INSERT INTO settings"))return [];
    if(sql.includes("FOR UPDATE"))return [{nextWeek:cursor}];
    if(sql.includes("UPDATE settings")){cursor=opts.replacements.next;return [];}
    if(sql.includes("first_visits"))return [{total:0}];
    throw new Error("Unexpected query");
  });
  t.mock.method(M.User,"findAll",async()=>[{id:1}]);
  t.mock.method(M.Notification,"findOne",async()=>null);
  t.mock.method(M.Notification,"findOrCreate",async opts=>{events.push(opts.defaults.referenceId);return [{},true];});
  await weeklyCatchup(now);
  assert.deepEqual(events,[20261123,20261130,20261207]);
  assert.equal(cursor,"2026-12-14");
  await weeklyCatchup(now);
  assert.equal(events.length,3);
});

test("live and test are valid planning modes; actual dispatch fails closed",()=>{
  const {deliveryReadiness,assertScheduleReady,automationModes}=require("../src/services/campaignReadiness.service");
  const c={deliveryMode:"live",emailEnabled:true,status:"draft",startDatetime:"2026-12-19T04:00:00Z",endDatetime:"2026-12-19T05:00:00Z"};
  const readiness=deliveryReadiness(c);
  assert.equal(readiness.canPrepare,true);
  assert.equal(readiness.liveReady,false);
  assert.equal(readiness.actualDeliveryEnabled,false);
  assert.throws(()=>assertScheduleReady(c),{status:503});
  assert.throws(()=>checkTransition(c,"schedule",now),{status:503});
  assert.throws(()=>assertScheduleReady({...c,deliveryMode:"test"}),{status:409});
  assert.throws(()=>P.assertSimulation(c),{status:409});
  assert.deepEqual(automationModes({NODE_ENV:"test",CRM_DEV_TOOLS_ENABLED:"true"}),["simulation"]);
  assert.deepEqual(automationModes({NODE_ENV:"production",CRM_DEV_TOOLS_ENABLED:"true"}),[]);
  assert.deepEqual(automationModes({NODE_ENV:"development"}),[]);
});
test("live freeze prepares targets but cannot write simulation logs (mock DB)",async t=>{
  const {freezeTargets}=require("../src/services/campaign.service");
  const c={id:2,status:"draft",deliveryMode:"live",analysisRunId:4,segmentId:2,emailEnabled:true,whatsappEnabled:false,update:async()=>{}};
  let stored=[];
  t.mock.method(sequelize,"transaction",async fn=>fn(fakeTx));
  t.mock.method(M.Campaign,"findByPk",async()=>c);
  t.mock.method(M.AnalysisRun,"findByPk",async()=>({status:"completed"}));
  t.mock.method(M.Segment,"findByPk",async()=>({isActive:true}));
  t.mock.method(M.ClusterResult,"findAll",async()=>[{customerId:1}]);
  t.mock.method(M.Customer,"findAll",async()=>[{id:1,isActive:true,email:"a@example.test"}]);
  t.mock.method(M.CampaignTarget,"count",async()=>stored.length);
  t.mock.method(M.CampaignTarget,"bulkCreate",async rows=>{stored=rows;});
  assert.equal((await freezeTargets(2)).totalTargets,1);
  await assert.rejects(simulateCampaignDelivery(2),{status:409});
});

test("client operation flags are idempotent and preserve unrelated env",()=>{
  const {configure,FLAGS}=require("../scripts/configure-client-operation");
  const input="DB_PASSWORD=example\r\nCRM_SCHEDULER_ENABLED=false\r\nCRM_SCHEDULER_ENABLED=false\r\n# keep this\r\n";
  const output=configure(input);
  assert.equal(configure(output),output);
  assert.match(output,/DB_PASSWORD=example\r\n/);
  assert.match(output,/# keep this/);
  for(const [k,v] of Object.entries(FLAGS)){
    assert.equal(output.split(k+"=").length,2);
    assert.ok(output.includes(k+"="+v));
  }
});

test("developer operations cannot be activated in production or without opt-in",()=>{
 const {developerToolsEnabled,assertOperationalMode}=require("../src/utils/operationalPolicy");
 for(const env of [{NODE_ENV:"production",CRM_DEV_TOOLS_ENABLED:"true"},{NODE_ENV:"development"}]){
  assert.equal(developerToolsEnabled(env),false);
  assert.throws(()=>assertOperationalMode("simulation",env),{status:403});
  assert.throws(()=>assertOperationalMode("test",env),{status:403});
  assert.doesNotThrow(()=>assertOperationalMode("live",env));
 }
 assert.equal(developerToolsEnabled({NODE_ENV:"test",CRM_DEV_TOOLS_ENABLED:"true"}),true);
});
test("scheduler skips archived campaigns in client mode; weekly and insight jobs isolated",async t=>{
 const {campaignTick,runTick}=require("../src/services/scheduler.service");
 const oldDev=process.env.CRM_DEV_TOOLS_ENABLED,oldInsight=process.env.CRM_AUTO_INSIGHTS_ENABLED;
 process.env.CRM_DEV_TOOLS_ENABLED="false";process.env.CRM_AUTO_INSIGHTS_ENABLED="true";
 t.after(()=>{process.env.CRM_DEV_TOOLS_ENABLED=oldDev;if(oldInsight===undefined)delete process.env.CRM_AUTO_INSIGHTS_ENABLED;else process.env.CRM_AUTO_INSIGHTS_ENABLED=oldInsight;});
 t.mock.method(M.Campaign,"findAll",async()=>{throw Error("should not query archived campaigns");});
 await campaignTick(now);
 let calls=0;
 t.mock.method(sequelize,"transaction",async()=>{calls++;throw Error("mock unavailable");});
 await runTick(now);
 assert.equal(calls,2);
});
