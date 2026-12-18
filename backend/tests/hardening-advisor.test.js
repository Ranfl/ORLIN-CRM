const test=require("node:test"),assert=require("node:assert/strict");
const P=require("../src/utils/advisorPolicy");
test("advisor rejects type confusion, unknown fields and invalid identifiers",()=>{
  for(const body of [{message:123},{message:[]},{message:"hi",sessionId:0},{message:"hi",userId:2},{message:" "},{message:"x".repeat(2001)}])assert.throws(()=>P.askBody(body),e=>e.status===400);
  assert.deepEqual(P.askBody({message:"  Promo?\nDiskon? ",sessionId:"2"}),{message:"Promo?\nDiskon?",sessionId:2});
});
test("advisor redacts common contact and credential strings",()=>{
  const s=P.askBody({message:"test dummy@example.com 081234567890 gsk_abcdefghijk"}).message;
  assert(!s.includes("dummy@example.com"));assert(!s.includes("081234567890"));assert(!s.includes("gsk_abcdefghijk"));
});
test("quota increments attempts including failures, resets daily WIB, no concurrent lease",()=>{
  const x={day:"2026-12-19",now:1000,token:"a",limit:2};
  const first=P.nextQuota({},x);assert.equal(first.attempts,1);
  assert.throws(()=>P.nextQuota(first,{...x,token:"b"}),e=>e.status===409);
  const second=P.nextQuota({...first,lease:null},{...x,token:"b"});assert.equal(second.attempts,2);
  assert.throws(()=>P.nextQuota({...second,lease:null},x),e=>e.status===429);
  assert.equal(P.nextQuota({...second,lease:null},{...x,day:"2026-12-20"}).attempts,1);
});
test("expired lease can be recovered, but consumes next attempt",()=>{
  const x={day:"2026-12-19",now:200000,token:"new",limit:3};
  assert.equal(P.nextQuota({day:x.day,attempts:1,lease:"old",expiresAt:100},x).attempts,2);
});
test("provider disabled by default even if key exists",()=>{
  const old=process.env.AI_ADVISOR_ENABLED;delete process.env.AI_ADVISOR_ENABLED;
  try{assert.throws(()=>P.config(),e=>e.status===503);}finally{if(old!==undefined)process.env.AI_ADVISOR_ENABLED=old;}
});
test("aggregate context excludes free-form names, contacts, campaign names and notifications",()=>{
  const pii="example@example.com";
  const ctx=P.aggregateContext({referenceDate:"2026-06-30",analysis:{id:4,analysisMode:"baseline",name:pii},kpi:{totalCustomers:200,secret:pii},
    segmentDistribution:[{code:"LOYAL",total:101,percentage:50.5,name:pii},{code:pii,total:1}],
    recentCampaigns:[{campaignName:pii}],notifications:{recent:[pii]},topService:{serviceName:pii,id:1,totalQuantity:2},
    campaignCounts:{draft:2,secret:pii},transactionTrend:[{month:"2026-06",transactions:5,revenue:100,name:pii}]},{insights:[{message:pii}]});
  assert(!JSON.stringify(ctx).includes(pii));assert.equal(ctx.kpi.totalCustomers,200);assert.equal(ctx.segmentDistribution.length,1);assert.equal(ctx.latestAnalysis.analysisMode,"baseline");
  assert.equal(ctx.actualDeliveryEnabled,false);assert.deepEqual(ctx.segmentChanges,[]);
});
test("session title must be string, pagination rejects malformed values",()=>{
  assert.throws(()=>P.titleBody({title:{}}),e=>e.status===400);assert.equal(P.titleBody({},true),null);
  assert.throws(()=>P.pagination({page:"1.5"}),e=>e.status===400);
});
