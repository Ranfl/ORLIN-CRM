const test=require("node:test"),assert=require("node:assert/strict");
Object.assign(process.env,{
 DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test",
 CRM_LIVE_DELIVERY_ENABLED:"true",CRM_SCHEDULER_ENABLED:"true",BREVO_API_KEY:"synthetic",BREVO_FOLDER_ID:"12",
 BREVO_SENDER_EMAIL:"sender@example.test",BREVO_SENDER_NAME:"ORLIN",BREVO_WEBHOOK_SECRET:"b".repeat(64),DUMMY_EMAIL:"dummy@example.test"
});
const P=require("../src/utils/campaignPolicy"),L=require("../src/services/campaignLifecycle.service"),D=require("../src/services/liveDispatch.service");
const M=require("../src/models"),sequelize=M.Campaign.sequelize;
const now=new Date("2026-12-22T16:35:42Z"); // 23:35:42 WIB
const body={campaignName:"Promo",analysisRunId:4,segmentCode:"LOYAL",promotionType:"discount",promotionValue:15,promotionUnit:"percent",startDatetime:"2026-12-22T23:35:00+07:00",endDatetime:"2026-12-23T00:10:00+07:00",deliveryMode:"live",emailEnabled:true,emailSubject:"Promo",emailBody:"Promo"};
test("live draft accepts the current WIB minute, rejects older minutes, expired ends and invalid ranges",()=>{
  const result=P.campaignBody(body,now);
  assert.equal(result.startDatetime.toISOString(),"2026-12-22T16:35:00.000Z");
  assert.doesNotThrow(()=>P.campaignBody({...body,startDatetime:"2026-12-22T23:36:00+07:00"},now));
  for(const patch of [{startDatetime:"2026-12-22T23:34:59+07:00"},{startDatetime:"2026-12-22T12:37:00+07:00"},{endDatetime:"2026-12-22T23:35:41+07:00"},{endDatetime:body.startDatetime},{endDatetime:"2028-01-01T00:00:00+07:00"}]){
    assert.throws(()=>P.campaignBody({...body,...patch},now),{status:400});
  }
  assert.throws(()=>P.campaignBody({...body,deliveryMode:"simulation"},now),{status:400});
});
test("after the chosen minute a live owner may schedule before the end; old simulation policy stays unchanged",()=>{
  const c={...P.campaignBody(body,now),status:"draft"};
  assert.equal(L.checkTransition(c,"schedule",new Date(+now+180000)),true);
  assert.throws(()=>L.checkTransition(c,"schedule",c.endDatetime),{status:409});
  assert.throws(()=>L.checkTransition({...c,deliveryMode:"simulation"},"schedule",now),{status:409});
  assert.equal(P.dueAction(c,now,["live"]),null);
});
test("schedule in an already started window still requires owner authorization, one valid recipient, and scheduler start",async t=>{
 const tx={LOCK:{UPDATE:"UPDATE"}};
 const c={...P.campaignBody(body,now),id:7,status:"draft",targetsFrozenAt:now,update:async values=>Object.assign(c,values)};
 t.mock.method(sequelize,"transaction",async fn=>fn(tx));
 t.mock.method(M.Campaign,"findByPk",async()=>c);
 t.mock.method(M.CampaignTarget,"count",async()=>2);
 t.mock.method(M.CampaignTarget,"findAll",async()=>[{customerId:1},{customerId:2}]);
 t.mock.method(M.Customer,"findAll",async()=>[
   {id:1,isActive:true,email:"mine@example.test",emailConsentAt:now},
   {id:2,isActive:true,email:"dummy@example.test",emailConsentAt:null},
 ]);
 let jobs=[];
 t.mock.method(M.CampaignDeliveryLog,"count",async()=>jobs.length);
 t.mock.method(M.CampaignDeliveryLog,"bulkCreate",async rows=>{jobs=rows;});
 const later=new Date(+now+180000);
 assert.equal(D.canSend(c,later),false);
 const noAuth=await L.transition(7,null,{automatic:true,now:later});
 assert.equal(noAuth.unchanged,true);
 assert.equal(jobs.length,0);
 const scheduled=await L.transition(7,"schedule",{now:later});
 assert.equal(scheduled.status,"scheduled");
 assert.deepEqual(jobs.map(r=>r.status),["pending","skipped"]);
 assert.equal(+c.liveAuthorizedAt,+later);
 assert.equal(D.canSend(c,later),false);
 assert.equal(P.dueAction(c,later,["live"]),"start");
 t.mock.method(M.User,"findAll",async()=>[]);
 t.mock.method(M.CampaignDeliveryLog,"update",async()=>[0]);
 const scheduledRows=t.mock.method(M.Campaign,"findAll",async()=>[{id:7}]);
 const scheduler=require("../src/services/scheduler.service");
 await scheduler.campaignTick(later);
 assert.equal(c.status,"active");assert.equal(c.lastTransitionSource,"scheduler");
 assert.equal(D.canSend(c,later),true);
 await scheduler.campaignTick(later);assert.equal(jobs.length,2);
 await scheduler.campaignTick(c.endDatetime);
 assert.equal(c.status,"completed");assert.equal(c.lastTransitionSource,"scheduler");
 assert.equal(D.canSend(c,c.endDatetime),false);
 assert.equal(scheduledRows.mock.callCount(),3);
});
