const test=require("node:test"),assert=require("node:assert/strict");
const A=require("../src/services/liveProviders.service");
const config={CRM_LIVE_DELIVERY_ENABLED:"true",CRM_SCHEDULER_ENABLED:"true",FONNTE_TOKEN:"synthetic",FONNTE_DEVICE_NUMBER:"6281234567890",FONNTE_WEBHOOK_SECRET:"a".repeat(64),BREVO_API_KEY:"synthetic",BREVO_FOLDER_ID:"12",BREVO_SENDER_EMAIL:"sender@example.test",BREVO_SENDER_NAME:"ORLIN",BREVO_WEBHOOK_SECRET:"b".repeat(64)};
const mockBrevoPreparation=({addResponse={status:201,data:{}},reads,contactMissing=false,draftResponse={status:201,data:{id:17}}}={})=>{
  const email="one@example.test",calls=[],pauses=[];
  let lookup=0,read=0;
  const http={request:async r=>{
    const path=r.url.replace("https://api.brevo.com/v3","");
    calls.push({method:r.method,path,body:r.data});
    if(path==="/contacts/lists")return {status:201,data:{id:4}};
    if(path==="/contacts/"+encodeURIComponent(email)){
      if(contactMissing&&lookup++===0)return {status:400,data:{code:"document_not_found"}};
      return {status:200,data:{emailBlacklisted:false}};
    }
    if(path==="/contacts")return {status:201,data:{id:2}};
    if(path.endsWith("/contacts/add"))return addResponse;
    if(path.includes("/contacts?"))return {status:200,data:{contacts:(reads||[[{email}]])[Math.min(read++,(reads||[[]]).length-1)]}};
    if(path==="/emailCampaigns")return draftResponse;
    throw Error("Unexpected call");
  }};
  return {email,calls,pauses,run:()=>A.prepareBrevo({campaignCode:"CMP1",emailSubject:"Promo",emailBody:"Test"},[email],{http,env:config,wait:async ms=>pauses.push(ms)})};
};
test("Brevo accepts a 201 add response without success array only after exact GET confirmation",async()=>{
  const m=mockBrevoPreparation();
  assert.deepEqual(await m.run(),{included:[m.email],excluded:[],campaignId:17});
  assert.equal(m.calls.filter(x=>x.path.includes("/contacts?")).length,1);
  assert.equal(m.calls.filter(x=>x.path.endsWith("/sendNow")).length,0);
});
test("Brevo retries only incomplete membership reads, never writes",async()=>{
  const m=mockBrevoPreparation({reads:[[],[{email:"one@example.test"}]]});
  assert.equal((await m.run()).campaignId,17);
  assert.deepEqual(m.pauses,[500]);
  assert.equal(m.calls.filter(x=>x.path.endsWith("/contacts/add")).length,1);
  assert.equal(m.calls.filter(x=>x.path==="/emailCampaigns").length,1);
});
test("Brevo rejects extra, duplicate or blacklisted members and never creates draft",async t=>{
  const warn=t.mock.method(console,"warn",()=>{});
  for(const members of [[{email:"one@example.test"},{email:"extra@example.test"}],[{email:"one@example.test"},{email:"one@example.test"}],[{email:"one@example.test",emailBlacklisted:true}]]){
    const m=mockBrevoPreparation({reads:[members]});
    await assert.rejects(m.run(),/Brevo preparation failed/);
    assert.equal(m.calls.some(x=>x.path==="/emailCampaigns"),false);
    assert.equal(m.pauses.length,0);
  }
  assert.match(warn.mock.calls[0].arguments[0],/tahap=verify-list-members; HTTP=200/);
  assert.doesNotMatch(warn.mock.calls[0].arguments[0],/@/);
});
test("Brevo stops when list remains incomplete or add is rejected",async t=>{
  t.mock.method(console,"warn",()=>{});
  const missing=mockBrevoPreparation({reads:[[]]});
  await assert.rejects(missing.run());
  assert.deepEqual(missing.pauses,[500,1000]);
  assert.equal(missing.calls.some(x=>x.path==="/emailCampaigns"),false);
  const rejected=mockBrevoPreparation({addResponse:{status:403,data:{code:"forbidden"}}});
  await assert.rejects(rejected.run());
  assert.equal(rejected.calls.some(x=>x.path==="/emailCampaigns"),false);
});
test("Brevo handles explicit missing-contact code without overriding existing contacts",async()=>{
  const m=mockBrevoPreparation({contactMissing:true});
  assert.equal((await m.run()).campaignId,17);
  const create=m.calls.find(x=>x.path==="/contacts");
  assert.deepEqual(create.body,{email:m.email,updateEnabled:false});
});
