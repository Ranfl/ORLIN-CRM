"use strict";
// Local audit only. No imports, writes, model retraining, or messages to customers.
const path=require("node:path");
const XLSX=require("xlsx");
const {cents,decimal}=require("../src/utils/coreValidation");
const {dateOnly,daysBetween}=require("../src/utils/businessDate");
const {expectedRfm,validateMLResult}=require("../src/utils/analysisValidation");
const {totalWithOffer}=require("../src/utils/checkoutOfferPolicy");
const BASE=Object.freeze({start:"2023-07-01",end:"2026-06-30",customers:200,services:16,visits:5006,detailRows:6284,monetary:"1353685000.00"});
const EXPECTED_SEGMENTS={VVIP:9,AT_RISK:82,INACTIVE:8,LOYAL:101};
const METRICS={silhouette_score:[0.4825,0.0001],davies_bouldin_index:[0.5721,0.0001],calinski_harabasz_score:[430.41,0.02]};
const normalize=v=>String(v??"").trim().replace(/\s+/g," ");
const check=(ok,msg)=>{if(!ok)throw Object.assign(new Error(msg),{code:"AUDIT_VALIDATION"});};
function excelDay(value,date1904=false){
  if(typeof value==="number"){
    const d=XLSX.SSF.parse_date_code(value,{date1904});
    check(d&&d.y&&d.m&&d.d,"Tanggal Excel tidak valid.");
    return dateOnly([d.y,String(d.m).padStart(2,"0"),String(d.d).padStart(2,"0")].join("-"));
  }
  return dateOnly(value);
}
function auditWorkbook(file){
  const w=XLSX.readFile(file,{cellDates:false});
  check(w.Sheets.Transaksi,"Sheet Transaksi tidak ditemukan.");
  const source=XLSX.utils.sheet_to_json(w.Sheets.Transaksi,{range:2,defval:null,raw:true});
  let amount=0n;
  const visits=new Map(),ids=new Map(),services=new Set(),lineCounts=new Map();
  for(const row of source){
    const name=normalize(row["Nama Pelanggan"]),service=normalize(row["Jenis Layanan"]);
    check(name&&service,"Data pelanggan/layanan sumber kosong.");
    const day=excelDay(row["Tanggal Transaksi"],!!w.Workbook?.WBProps?.date1904);
    check(day>=BASE.start&&day<=BASE.end,"Tanggal di luar periode baseline.");
    const money=cents(row["Jumlah Transaksi_Rp"]);
    amount+=money;services.add(service);
    if(!ids.has(name))ids.set(name,ids.size+1);
    const customerId=ids.get(name),key=customerId+"|"+day;
    lineCounts.set(customerId,(lineCounts.get(customerId)||0)+1);
    const v=visits.get(key)||{customerId,day,money:0n};
    v.money+=money;visits.set(key,v);
  }
  const transactions=[...visits.values()].map((v,i)=>({transaction_id:i+1,customer_id:v.customerId,transaction_date:v.day,total_amount:decimal(v.money)}));
  const expected=expectedRfm(transactions,BASE.end);
  const summary={detailRows:source.length,visits:visits.size,customers:ids.size,services:services.size,monetary:decimal(amount)};
  for(const key of Object.keys(summary))check(summary[key]===BASE[key],"Baseline sumber berbeda: "+key);
  // Sheet existing is only a comparison; distinct days are authoritative.
  let validator=null;
  if(w.Sheets.RFM_Customer){
    validator={customersCompared:0,recencyDifferences:0,frequencyDifferences:0,monetaryDifferences:0,frequencyMatchesRawServiceRows:0};
    const seen=new Set();
    for(const r of XLSX.utils.sheet_to_json(w.Sheets.RFM_Customer,{raw:true,defval:null})){
      const id=ids.get(normalize(r.Nama_Pelanggan));
      check(id&&!seen.has(id),"Validator RFM tidak dapat dipetakan unik.");
      seen.add(id);
      const e=expected.get(id);
      validator.customersCompared++;
      if(Number(r.Recency_Hari)!==daysBetween(e.last,BASE.end))validator.recencyDifferences++;
      if(Number(r.Frequency)!==e.frequency)validator.frequencyDifferences++;
      if(Number(r.Frequency)===lineCounts.get(id))validator.frequencyMatchesRawServiceRows++;
      if(cents(r.Monetary_Rp)!==e.money)validator.monetaryDifferences++;
    }
    check(seen.size===BASE.customers,"Validator RFM tidak mencakup seluruh pelanggan.");
  }
  return {transactions,expected,summary,validator};
}
function validateBaselineML(result,workbook){
  const checked=validateMLResult(result,workbook.expected,BASE.end,workbook.transactions.length);
  const counts=Object.fromEntries(Object.keys(EXPECTED_SEGMENTS).map(code=>[code,0]));
  for(const row of checked.rows)counts[row.segment_code]++;
  for(const code of Object.keys(counts))check(counts[code]===EXPECTED_SEGMENTS[code],"Distribusi model berbeda: "+code);
  for(const [key,[reference,tolerance]] of Object.entries(METRICS))
    check(Math.abs(checked.metrics[key]-reference)<=tolerance,"Metrik baseline berbeda: "+key);
  return {segments:counts,metrics:checked.metrics};
}
const DATABASE_CHECKS={
  invalidLineAmounts:`SELECT COUNT(*) AS total FROM transaction_details WHERE quantity<=0 OR unit_price<0 OR subtotal<>unit_price*quantity`,
  invalidHeaders:`SELECT COUNT(*) AS total FROM transactions t LEFT JOIN (SELECT transaction_id,COUNT(*) AS detail_count,SUM(subtotal) AS gross_amount FROM transaction_details GROUP BY transaction_id) d ON d.transaction_id=t.id
    WHERE d.detail_count IS NULL OR t.other_fee<0 OR t.promotion_discount<0 OR t.promotion_discount>d.gross_amount OR t.total_amount<>d.gross_amount+t.other_fee-t.promotion_discount`,
  duplicateManualItems:`SELECT COUNT(*) AS total FROM (SELECT d.transaction_id,d.service_id FROM transaction_details d JOIN transactions t ON t.id=d.transaction_id WHERE t.source='manual' GROUP BY d.transaction_id,d.service_id HAVING COUNT(*)>1) bad`,
  invalidPromotionSnapshots:`SELECT COUNT(*) AS total FROM transactions WHERE
    (promo_campaign_id IS NULL AND (promotion_discount<>0 OR (promotion_snapshot IS NOT NULL AND JSON_TYPE(promotion_snapshot)<>'NULL')))
    OR (promo_campaign_id IS NOT NULL AND (promotion_snapshot IS NULL OR JSON_TYPE(promotion_snapshot)<>'OBJECT' OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(promotion_snapshot,'$.campaignId')),'')<>CAST(promo_campaign_id AS CHAR)))`,
  missingPromoSegmentMembership:`SELECT COUNT(*) AS total FROM transactions t LEFT JOIN campaigns c ON c.id=t.promo_campaign_id LEFT JOIN cluster_results r ON r.analysis_run_id=c.analysis_run_id AND r.segment_id=c.segment_id AND r.customer_id=t.customer_id WHERE t.status='completed' AND t.promo_campaign_id IS NOT NULL AND (c.id IS NULL OR r.id IS NULL)`,
  invalidCancellationState:`SELECT COUNT(*) AS total FROM transactions WHERE (status='cancelled' AND (cancelled_at IS NULL OR cancelled_by IS NULL OR cancellation_reason IS NULL)) OR (status='completed' AND cancelled_at IS NOT NULL)`,
  exceededPromoQuota:`SELECT COUNT(*) AS total FROM (SELECT t.promo_campaign_id,t.customer_id,COUNT(*) AS redemption_count,MIN(CAST(JSON_UNQUOTE(JSON_EXTRACT(t.promotion_snapshot,'$.maxUsesPerCustomer')) AS UNSIGNED)) AS usage_limit FROM transactions t WHERE t.status='completed' AND t.promo_campaign_id IS NOT NULL GROUP BY t.promo_campaign_id,t.customer_id HAVING usage_limit IS NULL OR usage_limit<1 OR redemption_count>usage_limit) bad`,
  invalidCompletedAnalysisCounts:`SELECT COUNT(*) AS total FROM analysis_runs a LEFT JOIN (SELECT analysis_run_id,COUNT(*) n FROM rfm_results GROUP BY analysis_run_id) r ON r.analysis_run_id=a.id LEFT JOIN (SELECT analysis_run_id,COUNT(*) n FROM cluster_results GROUP BY analysis_run_id) c ON c.analysis_run_id=a.id WHERE a.status='completed' AND (COALESCE(r.n,0)<>a.total_customers OR COALESCE(c.n,0)<>a.total_customers)`,
  inconsistentClusterIdentity:`SELECT COUNT(*) AS total FROM cluster_results c JOIN analysis_runs a ON a.id=c.analysis_run_id LEFT JOIN rfm_results r ON r.id=c.rfm_result_id LEFT JOIN segments s ON s.id=c.segment_id WHERE a.status='completed' AND (r.id IS NULL OR r.analysis_run_id<>c.analysis_run_id OR r.customer_id<>c.customer_id OR s.id IS NULL OR c.cluster_number NOT BETWEEN 0 AND 3 OR s.segment_code<>ELT(c.cluster_number+1,'VVIP','AT_RISK','INACTIVE','LOYAL'))`,
};
// Re-evaluate recorded promo from its immutable snapshot, not current campaign or master.
function auditRecordedOffers(rows){
  const grouped=new Map();
  for(const row of rows){
    const key=String(row.id),entry=grouped.get(key)||{row,details:[]};
    if(row.serviceId!=null)entry.details.push({serviceId:row.serviceId,quantity:row.quantity,unitPrice:row.unitPrice,subtotal:row.subtotal});
    grouped.set(key,entry);
  }
  let invalid=0;
  for(const {row,details} of grouped.values()){
    try{
      const policy=typeof row.snapshot==="string"?JSON.parse(row.snapshot):row.snapshot;
      check(policy&&details.length,"Snapshot promo atau detail tidak tersedia.");
      const expected=totalWithOffer(details,row.otherFee,policy);
      check(cents(expected.totalAmount)===cents(row.totalAmount)&&cents(expected.promotionDiscount)===cents(row.discount),"Diskon atau total tidak konsisten.");
    }catch{invalid++;}
  }
  return invalid;
}
// Label failed queries with a fixed stage name. Never print queries,
// parameters, SQL error messages, or database credentials.
async function auditQuery(db,stage,sql,params){
  try{return await db.query(sql,params);}
  catch(error){
    const code=typeof error?.code==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(error.code)?error.code:"AUDIT_DB_QUERY";
    throw Object.assign(new Error("Pemeriksaan database gagal pada tahap: "+stage),{code,auditStage:stage});
  }
}
async function auditDatabase(connect){
  const mysql=require("mysql2/promise");
  const db=await (connect||mysql.createConnection)({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,connectTimeout:10000});
  try{
    await auditQuery(db,"setIsolation","SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await auditQuery(db,"startReadOnly","START TRANSACTION READ ONLY");
    const violations={};
    for(const [key,sql] of Object.entries(DATABASE_CHECKS)){
      const [[row]]=await auditQuery(db,key,sql);violations[key]=Number(row.total);
    }
    const [promoRows]=await auditQuery(db,"recordedOfferAmounts",`SELECT t.id,t.total_amount AS totalAmount,t.other_fee AS otherFee,t.promotion_discount AS discount,t.promotion_snapshot AS snapshot,d.service_id AS serviceId,d.quantity,d.unit_price AS unitPrice,d.subtotal FROM transactions t LEFT JOIN transaction_details d ON d.transaction_id=t.id WHERE t.promo_campaign_id IS NOT NULL ORDER BY t.id,d.id`);
    violations.invalidRecordedOfferAmounts=auditRecordedOffers(promoRows);
    const [[historical]]=await auditQuery(db,"historicalTotals",`SELECT COUNT(*) visits, COUNT(DISTINCT customer_id) customers, COUNT(DISTINCT customer_id,DATE(transaction_date)) uniqueDays, COALESCE(SUM(total_amount),0) monetary FROM transactions WHERE source='historical_import' AND status='completed'`);
    const [[details]]=await auditQuery(db,"historicalDetails",`SELECT COUNT(*) detailRows,COUNT(DISTINCT d.service_id) services FROM transaction_details d JOIN transactions t ON t.id=d.transaction_id WHERE t.source='historical_import' AND t.status='completed'`);
    const imported={visits:Number(historical.visits),customers:Number(historical.customers),uniqueDays:Number(historical.uniqueDays),monetary:decimal(cents(historical.monetary)),detailRows:Number(details.detailRows),services:Number(details.services)};
    const baselineMatches=Object.entries(BASE).filter(([k])=>Object.hasOwn(imported,k)).every(([k,v])=>imported[k]===v)&&imported.uniqueDays===BASE.visits;
    const [[run]]=await auditQuery(db,"baselineRun","SELECT COUNT(*) total FROM analysis_runs WHERE id=4 AND status='completed' AND start_date=? AND end_date=? AND reference_date=?",[BASE.start,BASE.end,BASE.end]);
    let baselineRfm=null;
    if(Number(run.total)===1){
      const [[row]]=await auditQuery(db,"baselineRfm",`SELECT COUNT(*) as expectedCustomers,COALESCE(SUM(CASE WHEN r.id IS NULL OR r.recency<>DATEDIFF(?,e.lastDay) OR r.frequency<>e.frequency OR r.monetary<>e.monetary OR DATE(r.last_transaction_date)<>e.lastDay OR r.last_transaction_date IS NULL THEN 1 ELSE 0 END),0) as differences
        FROM (SELECT customer_id,MAX(DATE(transaction_date)) lastDay,COUNT(DISTINCT DATE(transaction_date)) frequency,SUM(total_amount) monetary FROM transactions WHERE source='historical_import' AND status='completed' AND transaction_date>=? AND transaction_date<? GROUP BY customer_id) e
        LEFT JOIN rfm_results r ON r.analysis_run_id=4 AND r.customer_id=e.customer_id`,[BASE.end,BASE.start+" 00:00:00","2026-07-01 00:00:00"]);
      const [clusters]=await auditQuery(db,"baselineSegments","SELECT s.segment_code code,COUNT(*) total FROM cluster_results c JOIN segments s ON s.id=c.segment_id WHERE c.analysis_run_id=4 GROUP BY s.segment_code");
      const segments=Object.fromEntries(clusters.map(row=>[row.code,Number(row.total)]));
      const segmentMatches=Object.keys(EXPECTED_SEGMENTS).length===Object.keys(segments).length&&Object.entries(EXPECTED_SEGMENTS).every(([key,value])=>segments[key]===value);
      baselineRfm={expectedCustomers:Number(row.expectedCustomers),differences:Number(row.differences),segments,segmentMatches};
    }
    return {violations,imported,baselineMatches,baselineRfm,ok:Object.values(violations).every(n=>n===0)&&baselineMatches&&baselineRfm?.expectedCustomers===BASE.customers&&baselineRfm?.differences===0&&baselineRfm?.segmentMatches===true};
  }finally{try{await db.rollback();}catch{/* Read-only; connection closure releases the transaction. */}finally{await db.end();}}
}
async function main(){
  const args=process.argv.slice(2);let file=path.join(__dirname,"../data/Dataset Orlin Salon 2023 2026 2.xlsx"),ml=false,db=false;
  while(args.length){const arg=args.shift();if(arg==="--dataset"){file=args.shift();check(file,"--dataset memerlukan path.");}else if(arg==="--ml")ml=true;else if(arg==="--db")db=true;else throw new Error("Gunakan --dataset <xlsx>, --ml, atau --db.");}
  const workbook=auditWorkbook(file);
  console.log("WORKBOOK BASELINE OK",workbook.summary);
  console.log("RFM SHEET (comparison only)",workbook.validator);
  if(ml||db)require("dotenv").config({path:path.join(__dirname,"../.env"),quiet:true});
  if(ml){
    const u=new URL(process.env.ML_SERVICE_URL||"http://127.0.0.1:8000");
    check(["127.0.0.1","localhost","[::1]"].includes(u.hostname),"Audit workbook hanya boleh dikirim ke ML lokal.");
    const {analyzeRfm}=require("../src/services/ml.service");
    const result=await analyzeRfm({referenceDate:BASE.end,transactions:workbook.transactions});
    console.log("PINNED ML BASELINE OK",validateBaselineML(result,workbook));
  }
  if(db){
    const result=await auditDatabase();
    console.log("DATABASE READ-ONLY AUDIT",JSON.stringify(result,null,2));
    if(!result.ok)process.exitCode=1;
  }
  if(!ml||!db)console.log("Optional: --ml (jalankan ML lokal) dan --db (audit DB read-only).");
}
if(require.main===module)main().catch(e=>{console.error("AUDIT FAILED:",e.code||e.name, (e.status||e.code==="AUDIT_VALIDATION"||e.auditStage)?e.message: "Periksa workbook, konfigurasi atau hasil audit lokal.");process.exitCode=1;});
module.exports={auditWorkbook,validateBaselineML,DATABASE_CHECKS,BASE,excelDay,auditRecordedOffers,auditDatabase};
