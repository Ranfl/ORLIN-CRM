const test = require("node:test");
const assert = require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test",DUMMY_EMAIL:"dummy@example.test"});
const M = require("../src/models");
const S = require("../src/services/campaign.service");
const C = require("../src/controllers/campaign.controller");
const D = require("../src/services/liveDispatch.service");
const sequelize = M.Campaign.sequelize;
const campaign = {id:7,analysisRunId:4,segmentId:3,deliveryMode:"live",status:"draft",emailEnabled:true,whatsappEnabled:false,targetsFrozenAt:null};
const customer = (id,name,extra={})=>({id,name,customerCode:"CUS-"+id,isActive:true,email:"user"+id+"@example.test",whatsapp:null,emailConsentAt:null,...extra});
const rows = [
  customer(1,"Zaki",{emailConsentAt:new Date()}),
  customer(2,"Ana",{email:"dummy@example.test",emailConsentAt:new Date()}),
  customer(3,"Mira"),
  customer(4,"Inactive",{isActive:false,emailConsentAt:new Date()}),
  customer(5,"No contact",{email:null}),
  customer(6,"Outside",{emailConsentAt:new Date()}),
];
const segmentRows = rows.slice(0,5).map(r=>({customerId:r.id}));
async function invoke(query){
  let response;
  const res={status(code){assert.equal(code,200);return this;},json(r){response=r;return this;}};
  await C.getTargets({params:{id:"7"},query},res,e=>{throw e});
  assert.equal(response.success,true);
  return response.data;
}
function mocks(t,{c=campaign,frozenCount=0,frozenRows=[]}={}){
  const transaction={LOCK:{UPDATE:"UPDATE"}};
  t.mock.method(sequelize,"transaction",async fn=>fn(transaction));
  t.mock.method(M.Campaign,"findByPk",async()=>c);
  t.mock.method(M.CampaignTarget,"count",async()=>frozenCount);
  t.mock.method(M.CampaignTarget,"findAndCountAll",async()=>({count:frozenCount,rows:frozenRows}));
  t.mock.method(M.AnalysisRun,"findByPk",async()=>({status:"completed"}));
  t.mock.method(M.Segment,"findByPk",async()=>({isActive:true}));
  t.mock.method(M.ClusterResult,"findAll",async()=>segmentRows);
  t.mock.method(M.Customer,"findAll",async opts=>opts.where?rows.slice(0,5):rows);
  t.mock.method(M.CampaignTarget,"bulkCreate",async()=>{throw Error("Read-only preview must not create targets");});
  return transaction;
}
test("draft auto preview lists exactly the actual candidates, sorted before pagination, with sanitized fields", async t=>{
  mocks(t);
  const first=await invoke({view:"auto",sortBy:"customerName",sortDirection:"asc",limit:"2",page:"1"});
  assert.equal(first.targetMode,"preview");
  assert.deepEqual(first.pagination,{page:1,limit:2,totalData:3,totalPages:2});
  assert.deepEqual(first.targets.map(r=>r.customerId),[2,3]);
  assert.deepEqual(first.targets.map(r=>r.deliveryChannels),[[],[]]);
  const last=await invoke({view:"auto",sortBy:"customerName",sortDirection:"asc",limit:"2",page:"2"});
  assert.equal(last.targets[0].customerId,1);
  assert.deepEqual(last.targets[0].deliveryChannels,["email"]);
  for(const row of [...first.targets,...last.targets]){
    assert.equal(row.id,null);
    assert.equal(row.created_at,null);
    assert.deepEqual(Object.keys(row.customer).sort(),["customerCode","id","isActive","name"]);
    assert.doesNotMatch(JSON.stringify(row),/@example\.test|ConsentAt/);
  }
  const preview=await S.previewTargets(7);
  assert.equal(preview.eligibleTargets,3);
  assert.equal(preview.consentedTargets,1);
  const jobs=D.plan(campaign,[1,2,3].map(customerId=>({customerId})),rows);
  assert.equal(jobs.filter(j=>j.status==="pending").length,1);
});
test("frozen mode reads stored targets only and recomputes current deliverability; no preview for marker or non-draft",async t=>{
  const frozenRows=[{id:8,customerId:1,customer:{id:1,name:"Zaki"}},{id:9,customerId:3,customer:{id:3,name:"Mira"}}];
  mocks(t,{c:{...campaign,targetsFrozenAt:new Date()},frozenCount:2,frozenRows});
  const data=await invoke({view:"auto"});
  assert.equal(data.targetMode,"frozen");
  assert.deepEqual(data.targets.map(r=>r.id),[8,9]);
  assert.deepEqual(data.targets.map(r=>r.deliveryChannels),[["email"],[]]);
  assert.equal(M.ClusterResult.findAll.mock.callCount(),0);
  t.mock.method(M.Campaign,"findByPk",async()=>({...campaign,status:"cancelled"}));
  t.mock.method(M.CampaignTarget,"count",async()=>0);
  t.mock.method(M.CampaignTarget,"findAndCountAll",async()=>({count:0,rows:[]}));
  assert.equal((await invoke({view:"auto"})).targetMode,"frozen");
  t.mock.method(M.Campaign,"findByPk",async()=>({...campaign,targetsFrozenAt:new Date()}));
  assert.equal((await invoke({view:"auto"})).targetMode,"frozen");
  assert.equal(M.ClusterResult.findAll.mock.callCount(),0);
});
test("existing endpoint defaults to frozen only and rejects arbitrary view/sort keys",async t=>{
  mocks(t);
  const old=await invoke({});
  assert.deepEqual(old.targets,[]);
  assert.equal(old.targetMode,undefined);
  assert.equal(M.ClusterResult.findAll.mock.callCount(),0);
  await assert.rejects(invoke({view:"anything"}),{status:400});
  await assert.rejects(invoke({view:"auto",sortBy:"email"}),{status:400});
});
