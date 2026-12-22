const test=require("node:test"),assert=require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const P=require("../src/utils/liveDeliveryPolicy"),S=require("../src/services/liveDispatch.service"),A=require("../src/services/liveProviders.service");
const {authorized,eventStatus}=require("../src/routes/deliveryWebhook.routes");
const sequelize=require("../src/config/database"),M=require("../src/models");
const customer=(id,fields={})=>({id,isActive:true,whatsapp:"628123456789"+id,email:"person"+id+"@example.test",emailConsentAt:new Date(),whatsappConsentAt:new Date(),...fields});
const config={CRM_LIVE_DELIVERY_ENABLED:"true",CRM_SCHEDULER_ENABLED:"true",FONNTE_TOKEN:"synthetic",FONNTE_DEVICE_NUMBER:"6281234567890",FONNTE_WEBHOOK_SECRET:"a".repeat(64),BREVO_API_KEY:"synthetic",BREVO_FOLDER_ID:"12",BREVO_SENDER_EMAIL:"sender@example.test",BREVO_SENDER_NAME:"ORLIN",BREVO_WEBHOOK_SECRET:"b".repeat(64)};
test("configuration fails closed and validates callback secrets",()=>{
  assert.equal(P.settings({}).enabled,false);
  assert.deepEqual([P.settings(config).whatsapp,P.settings(config).email],[true,true]);
  assert.equal(P.settings({...config,BREVO_WEBHOOK_SECRET:""}).email,false);
  assert.equal(P.settings({...config,CRM_SCHEDULER_ENABLED:"false"}).whatsapp,false);
  assert.equal(authorized(config.FONNTE_WEBHOOK_SECRET,config.FONNTE_WEBHOOK_SECRET),true);
  assert.equal(authorized(config.FONNTE_WEBHOOK_SECRET,"x".repeat(64)),false);
  assert.equal(authorized(undefined,undefined),false);
});
test("dummy, shared, revoked, inactive contacts never qualify; email case normalization",()=>{
  const rows=[customer(1),customer(2,{whatsapp:"081234567891",email:"PERSON1@example.test"}),customer(3,{emailConsentAt:null}),customer(4,{isActive:false}),customer(5)];
  for(const ch of ["whatsapp","email"])assert.equal(P.allowedContact(rows[0],ch,rows),null);
  assert.equal(P.allowedContact(rows[2],"email",rows),null);
  assert.equal(P.allowedContact(rows[3],"whatsapp",rows),null);
  assert.equal(P.allowedContact(rows[4],"email",rows,{DUMMY_EMAIL:"PERSON5@example.test"}),null);
  assert.equal(P.allowedContact(rows[4],"email",rows),"person5@example.test");
});
test("queue creates at most one job per target/channel, no sim or provider sent claims",()=>{
  const rows=[customer(5),customer(6,{emailConsentAt:null})];
  const plan=S.plan({id:9,emailEnabled:true,whatsappEnabled:true},rows.map(r=>({customerId:r.id})),rows);
  assert.equal(plan.length,4);assert.equal(plan.filter(x=>x.status==="pending").length,3);
  assert.equal(plan.find(x=>x.status==="skipped").recipient,"N/A");
  const now=new Date(),campaign={status:"active",deliveryMode:"live",startDatetime:new Date(+now-1000),endDatetime:new Date(+now+1000)};
  assert.equal(S.canSend(campaign,now),false);assert.equal(S.canSend({...campaign,liveAuthorizedAt:now},now),true);
  assert.equal(S.canSend({...campaign,liveAuthorizedAt:now,status:"cancelled"},now),false);
});
test("schedule queue blocks historic logs and no eligible recipients",async t=>{
  t.mock.method(M.CampaignDeliveryLog,"count",async()=>1);
  await assert.rejects(S.authorizeQueue({id:1},{}),{status:409});
  t.mock.method(M.CampaignDeliveryLog,"count",async()=>0);
  t.mock.method(M.CampaignTarget,"findAll",async()=>[{customerId:4}]);
  t.mock.method(M.Customer,"findAll",async()=>[customer(4,{emailConsentAt:null})]);
  await assert.rejects(S.authorizeQueue({id:1,emailEnabled:true},{}),{status:409});
});
test("Fonnte acceptance is not delivery; malformed responses and timeout unknown",async()=>{
  let called=0;
  const http={post:async(url,body,opts)=>{called++;assert.equal(url,"https://api.fonnte.com/send");assert.equal(opts.headers.Authorization,"synthetic");assert.equal(new URLSearchParams(body).get("target"),"6281234567890");return {status:200,data:{status:true,id:["123"],process:"pending"}};}};
  assert.equal((await A.fonnte({whatsappMessage:"Promo"},"6281234567890",{http,env:config})).status,"accepted");assert.equal(called,1);
  assert.equal((await A.fonnte({},"",{http:{post:async()=>{throw Error("timeout")}},env:config})).status,"unknown");
  assert.equal((await A.fonnte({},"",{http:{post:async()=>({status:200,data:{status:false}})},env:config})).status,"failed");
});
test("Brevo marketing list only contains permitted email, escaped HTML and unsubscribe; one sendNow",async()=>{
  const requests=[],good="person1@example.test",bad="person2@example.test";
  const http={request:async r=>{
    requests.push(r);const path=r.url.replace("https://api.brevo.com/v3","");
    if(path==="/contacts/lists")return {status:201,data:{id:4}};
    if(path==="/contacts/"+encodeURIComponent(good))return {status:200,data:{emailBlacklisted:false}};
    if(path==="/contacts/"+encodeURIComponent(bad))return {status:200,data:{emailBlacklisted:true}};
    if(path.endsWith("/contacts/add")){assert.deepEqual(r.data.emails,[good]);return {status:201,data:{success:[good]}};}
    if(path.includes("/contacts?"))return {status:200,data:{contacts:[{email:good}]}};
    if(path==="/emailCampaigns"){assert.deepEqual(r.data.recipients.listIds,[4]);assert.match(r.data.htmlContent,/&lt;script&gt;/);assert.match(r.data.htmlContent,/unsubscribe/);return {status:201,data:{id:17}};}
    if(path==="/emailCampaigns/17/sendNow")return {status:204};
    throw Error("unexpected");
  }};
  const draft=await A.prepareBrevo({campaignCode:"CMP1",emailSubject:"Promo",emailBody:"<script>"},[good,bad],{http,env:config});
  assert.deepEqual(draft,{included:[good],excluded:[bad],campaignId:17});
  assert.equal(requests.filter(x=>x.url.endsWith("sendNow")).length,0);
  assert.equal((await A.sendBrevo(draft.campaignId,{http,env:config})).status,"accepted");
  assert.equal(requests.filter(x=>x.url.endsWith("sendNow")).length,1);
});
test("provider callbacks only confirm explicit delivery or terminal failure",()=>{
  assert.equal(eventStatus("whatsapp",{status:"sent"}),"sent");
  assert.equal(eventStatus("whatsapp",{status:"pending"}),null);
  assert.equal(eventStatus("email",{event:"delivered"}),"delivered");
  assert.equal(eventStatus("email",{event:"soft_bounce"}),null);
});
