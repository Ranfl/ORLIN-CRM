// No mutation, no login, no provider call. Run ONLY against localhost.
const assert=require("node:assert/strict");
const base="http://localhost:3000";
const cookie=process.env.ORLIN_SMOKE_COOKIE;
const sessionKey=process.env.ORLIN_SMOKE_SESSION_KEY;
const runId=Number(process.env.ORLIN_BASELINE_ID||4);
if(!cookie||!cookie.includes("=")||/[\r\n]/.test(cookie)||!sessionKey||!/^[a-f0-9]{64}$/.test(sessionKey)){
  console.error("ORLIN_SMOKE_COOKIE / ORLIN_SMOKE_SESSION_KEY belum diisi. Gunakan Postman atau jalankan smoke checklist manual."); process.exit(1);
}
if(!Number.isSafeInteger(runId)||runId<1)throw Error("Invalid baseline ID");
async function get(path,status=200){
  const r=await fetch(base+path,{headers:{Cookie:cookie,"X-ORLIN-SESSION":sessionKey,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
  if(r.status!==status)throw Error(path+" expected "+status+", got "+r.status);
  const j=await r.json();assert.equal(j.success,status<400,path+" success flag");console.log("PASS",r.status,path);
  return j.data;
}
async function main(){
  await get("/api/health");await get("/api/db-health");await get("/api/auth/me");
  await get("/api/customers?page=1&limit=1");await get("/api/services");await get("/api/transactions?page=1&limit=1");
  const model=await get("/api/analysis/model-info");
  assert.equal(model.k,4);assert.equal(model.model_version,"kmeans-v1");
  const result=await get("/api/analysis/"+runId+"/summary");
  assert.equal(result.analysis.totalCustomers,200);
  const counts=Object.fromEntries(result.segmentDistribution.map(s=>[s.code,s.total]));
  assert.deepEqual(counts,{VVIP:9,LOYAL:101,AT_RISK:82,INACTIVE:8});
  assert.equal(result.rfmStatistics.frequency.totalVisits,5006);
  assert.equal(result.rfmStatistics.monetary.total,1353685000);
  const profiles=await get("/api/analysis/"+runId+"/profiles");
  assert.equal(profiles.profiles.length,4);
  const charts=await get("/api/analysis/"+runId+"/charts?page=1&limit=5");assert.equal(charts.pagination.totalData,200);
  await get("/api/analysis/"+runId+"/customers?page=1&limit=1");
  await get("/api/crm-insights/"+runId);
  const dashboard=await get("/api/dashboard/summary?referenceDate=2026-06-30");
  assert.equal(dashboard.transactionTrend.length,12);
  await get("/api/reports/summary?startDate=2023-07-01&endDate=2026-06-30&analysisRunId="+runId);
  await get("/api/campaigns?page=1&limit=1");await get("/api/notifications?page=1&limit=1");
  await get("/api/ai-advisor/sessions?page=1&limit=1");
  await get("/api/whatsapp/webhook",503);
  console.log("READ-ONLY SMOKE OK. No write or dispatch tested.");
}
main().catch(e=>{console.error("SMOKE FAILED:",e.message);process.exitCode=1;});
