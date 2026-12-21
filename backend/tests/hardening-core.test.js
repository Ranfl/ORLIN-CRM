const test=require("node:test");
const assert=require("node:assert/strict");
// Pure validation and transaction calculations. This test never connects to MySQL.
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const V=require("../src/utils/coreValidation");
const D=require("../src/utils/businessDate");
const {resolveAnalysisRequest}=require("../src/utils/analysisPolicy");
const {expectedRfm,inputFingerprint,validateMLResult,MODEL_FINGERPRINT}=require("../src/utils/analysisValidation");
const tx=require("../src/services/transaction.service");
test("strict dates, WIB midnight, rolling months and leap day",()=>{
  assert.throws(()=>D.dateOnly("2026-02-30"));
  assert.equal(D.formatWib(new Date("2026-06-29T17:00:00Z")),"2026-06-30");
  assert.equal(D.endExclusiveWib("2026-06-30").toISOString(),"2026-06-30T17:00:00.000Z");
  assert.equal(D.subtractMonths("2024-02-29",36),"2021-02-28");
  assert.throws(()=>D.parseTransactionDate("2026-06-30T24:00"));
});
test("strict body and phone validation, shared dummy accepted",()=>{
  assert.equal(V.customerBody({name:"Test",whatsapp:"081234567890"}).whatsapp,"6281234567890");
  assert.throws(()=>V.customerBody({name:"Test",isActive:true}));
  assert.throws(()=>V.serviceBody({serviceName:"S",price:1.001}));
  assert.throws(()=>V.transactionBody({customerId:1,transactionDate:"2023-01-01",items:[{serviceId:2},{serviceId:2}]}));
  assert.throws(()=>V.transactionBody({customerId:1,transactionDate:"2023-01-01",items:[{serviceId:2}]},true));
  assert.throws(()=>V.id("1.5"));
  assert.throws(()=>V.pagination({limit:101}));
});
test("money exact cents; correction preserves old price, new inactive forbidden",()=>{
  const result=tx.buildDetails([{serviceId:1,quantity:2},{serviceId:2,quantity:3}],
    [{id:1,price:"150000",isActive:false},{id:2,price:"0.10",isActive:true}],[{serviceId:1,unitPrice:"100000"}]);
  assert.equal(result.totalAmount,"200000.30");
  assert.equal(result.details[0].unitPrice,"100000.00");
  assert.throws(()=>tx.buildDetails([{serviceId:1,quantity:1}],[{id:1,price:10,isActive:false}]));
});
test("historical, cancelled, stale revision rejected",()=>{
  for(const row of [{source:"historical_import",status:"completed",revision:0},{source:"manual",status:"cancelled",revision:0},{source:"manual",status:"completed",revision:1}])
    assert.throws(()=>tx.assertEditable(row,0),{status:409});
  tx.assertEditable({source:"manual",status:"completed",revision:0},0);
});
test("locked baseline, rolling defaults, custom validation",()=>{
  assert.deepEqual(resolveAnalysisRequest({mode:"baseline"},"2026-12-18").startDate,"2023-07-01");
  assert.equal(resolveAnalysisRequest({},"2026-12-18").startDate,"2023-12-19");
  assert.equal(resolveAnalysisRequest({startDate:"2023-07-01",endDate:"2026-06-30",referenceDate:"2026-06-30"},"2026-12-18").analysisMode,"baseline");
  assert.throws(()=>resolveAnalysisRequest({mode:"baseline",endDate:"2026-06-29"},"2026-12-18"));
  assert.throws(()=>resolveAnalysisRequest({mode:"custom",startDate:"2026-01-02",endDate:"2026-01-01"},"2026-12-18"));
});
const payload=[{transaction_id:1,customer_id:3,transaction_date:"2026-06-29",total_amount:"0.10"},{transaction_id:2,customer_id:3,transaction_date:"2026-06-29",total_amount:"0.20"}];
const reference="2026-06-30";
const base={reference_date:reference,total_transactions:2,total_customers:1,frequency_policy:"distinct_customer_wib_date_v1",model_version:"kmeans-v1",k:4,preprocessing:"StandardScaler",artifact_fingerprint:MODEL_FINGERPRINT,metrics:{silhouette_score:null,davies_bouldin_index:null,calinski_harabasz_score:null},results:[{customer_id:3,last_transaction_date:"2026-06-29",recency:1,frequency:1,monetary:0.3,cluster:3,segment_code:"LOYAL",segment_name:"Loyal",silhouette_value:null}]};
test("same-date transactions count a single visit, duplicate input rejected, fingerprint order independent",()=>{
  const data=expectedRfm(payload,reference);
  assert.equal(data.get(3).frequency,1);
  assert.equal(data.get(3).money,30n);
  assert.throws(()=>expectedRfm([payload[0],payload[0]],reference),{status:422});
  const request={analysisMode:"baseline",startDate:"2023-07-01",endDate:reference,referenceDate:reference};
  assert.equal(inputFingerprint(request,payload),inputFingerprint(request,[...payload].reverse()));
});
test("reject inconsistent ML identity, cluster, monetary, frequency and invalid metrics",()=>{
  const expected=expectedRfm(payload,reference);
  assert.equal(validateMLResult(base,expected,reference,2).rows[0].monetary,"0.30");
  for(const mod of [
    r=>r.artifact_fingerprint="bad",r=>r.results[0].frequency=2,r=>r.frequency_policy="old",r=>r.results[0].monetary=0.31,
    r=>r.results[0].segment_code="VVIP",r=>r.metrics.silhouette_score=0,r=>r.results.push(r.results[0]),
  ]) { const wrong=structuredClone(base);mod(wrong);assert.throws(()=>validateMLResult(wrong,expected,reference,2),{status:502});}
});

test("distinct WIB dates per customer; all monetary values still counted",()=>{
 const rows=expectedRfm([...payload,{transaction_id:3,customer_id:3,transaction_date:"2026-06-30",total_amount:"1.00"},{transaction_id:4,customer_id:4,transaction_date:"2026-06-30",total_amount:"2.00"}],reference);
 assert.equal(rows.get(3).frequency,2);assert.equal(rows.get(3).money,130n);
 assert.equal(rows.get(4).frequency,1);assert.equal(rows.get(4).money,200n);
});
