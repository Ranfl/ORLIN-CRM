const test=require("node:test"),assert=require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const {excelDay,DATABASE_CHECKS}=require("../scripts/audit-step22-24");
const sequelize=require("../src/config/database");
const {buildCRMInsightSnapshot}=require("../src/services/crmInsight.service");
const {aggregateContext}=require("../src/utils/advisorPolicy");

test("Excel dates are timezone independent, invalid dates rejected; audit statements read only",()=>{
 assert.equal(excelDay(45108),"2023-07-01");
 assert.equal(excelDay("2026-06-30"),"2026-06-30");
 assert.throws(()=>excelDay("2026-02-30"));
 for(const sql of Object.values(DATABASE_CHECKS))assert.match(sql,/^SELECT\s/i);
});
test("CRM Insight does not compare snapshots or generate old comparison alerts",async t=>{
 const sqls=[];
 t.mock.method(sequelize,"query",async sql=>{
  sqls.push(sql);
  if(sql.includes("FROM analysis_runs"))return [{id:8,analysis_name:"Analysis",status:"completed",analysis_mode:"operational",start_date:"2023-07-01",end_date:"2026-06-30",reference_date:"2026-06-30",total_customers:10}];
  if(sql.includes("FROM cluster_results"))return [{code:"AT_RISK",name:"At Risk",total:6},{code:"LOYAL",name:"Loyal",total:4}];
  if(sql.includes("FROM transaction_details"))return [{id:1,serviceName:"Fixture",totalQuantity:5,totalTransactions:3,revenue:"123.00"}];
  throw Error("Unexpected SQL");
 });
 const s=await buildCRMInsightSnapshot(8);
 assert.equal(s.previousAnalysis,null);
 assert.deepEqual(s.segmentChanges,[]);
 assert.equal(s.comparison.available,false);
 assert.equal(sqls.length,3);
 assert.deepEqual(s.insights.map(x=>x.type),["crm_dominant_segment","crm_at_risk_attention","crm_top_service"]);
});
test("AI context distinguishes net transaction throughput, gross service values and recorded promos",()=>{
 const ctx=aggregateContext({kpi:{transactionsWithPromo:5,totalRevenue:"100000",totalPromotionDiscount:"15000"},topService:{revenue:100000},campaignCounts:{active:1}}, {previousAnalysis:{id:1},segmentChanges:[{code:"LOYAL",change:20}]});
 assert.equal(ctx.kpi.transactionsWithPromo,5);
 assert.equal(ctx.kpi.totalRevenue,100000);
 assert.equal(ctx.scope.revenue,"net_transaction_amount_not_profit");
 assert.equal(ctx.scope.topServiceValue,"gross_service_subtotal_before_promo_and_fees");
 assert.equal(ctx.scope.campaigns,"current_live_status");
 assert.equal(ctx.previousAnalysis,null);assert.deepEqual(ctx.segmentChanges,[]);
 assert.equal(ctx.actualDeliveryEnabled,false);
});
test("recorded offers audit original snapshot amounts, even after campaign revocation",()=>{
 const {auditRecordedOffers}=require("../scripts/audit-step22-24");
 const row={id:1,serviceId:1,quantity:1,unitPrice:"100000.00",subtotal:"100000.00",otherFee:"10000.00",discount:"15000.00",totalAmount:"95000.00",snapshot:JSON.stringify({type:"discount",unit:"percent",value:"15"})};
 assert.equal(auditRecordedOffers([row]),0);
 assert.equal(auditRecordedOffers([{...row,discount:"16000.00",totalAmount:"94000.00"}]),1);
 assert.equal(auditRecordedOffers([{...row,snapshot:null}]),1);
});

test("audit SQL avoids reserved aliases and identifies failing read-only stage",async()=>{
 const {auditDatabase,DATABASE_CHECKS}=require("../scripts/audit-step22-24");
 assert.match(DATABASE_CHECKS.invalidHeaders,/COUNT\(\*\) AS detail_count/);
 assert.doesNotMatch(DATABASE_CHECKS.invalidHeaders,/COUNT\(\*\)\s+lines\b|d\.lines\b/i);
 assert.match(DATABASE_CHECKS.exceededPromoQuota,/redemption_count>usage_limit/);
 let rolledBack=false,closed=false;
 const query=async sql=>{
  if(sql===DATABASE_CHECKS.invalidHeaders)throw Object.assign(new Error("private SQL error contents"),{code:"ER_PARSE_ERROR"});
  return [[{total:0}]];
 };
 await assert.rejects(auditDatabase(async()=>({query,rollback:async()=>{rolledBack=true},end:async()=>{closed=true}})),error=>{
  assert.equal(error.code,"ER_PARSE_ERROR");assert.equal(error.auditStage,"invalidHeaders");
  assert.match(error.message,/invalidHeaders/);assert.doesNotMatch(error.message,/private SQL/);return true;
 });
 assert.equal(rolledBack,true);assert.equal(closed,true);
});

test("all database audit stages remain read only and baseline success is preserved",async()=>{
 const {auditDatabase,DATABASE_CHECKS}=require("../scripts/audit-step22-24");
 const queries=[];
 const query=async(sql,params)=>{
  queries.push(sql);
  assert.match(sql,/^(SET TRANSACTION|START TRANSACTION READ ONLY|SELECT)\b/);
  if(Object.values(DATABASE_CHECKS).includes(sql))return [[{total:0}]];
  if(sql.startsWith("SELECT t.id,t.total_amount"))return [[]];
  if(sql.startsWith("SELECT COUNT(*) visits"))return [[{visits:5006,customers:200,uniqueDays:5006,monetary:"1353685000.00"}]];
  if(sql.startsWith("SELECT COUNT(*) detailRows"))return [[{detailRows:6284,services:16}]];
  if(sql.startsWith("SELECT COUNT(*) total FROM analysis_runs"))return [[{total:1}]];
  if(sql.startsWith("SELECT COUNT(*) as expectedCustomers"))return [[{expectedCustomers:200,differences:0}]];
  if(sql.startsWith("SELECT s.segment_code code"))return [[{code:"VVIP",total:9},{code:"AT_RISK",total:82},{code:"INACTIVE",total:8},{code:"LOYAL",total:101}]];
  if(sql.startsWith("SET ")||sql.startsWith("START "))return [[]];
  throw Error("Unexpected query");
 };
 const res=await auditDatabase(async()=>({query,rollback:async()=>{},end:async()=>{}}));
 assert.equal(res.ok,true);
 assert.equal(queries[1],"START TRANSACTION READ ONLY");
});
