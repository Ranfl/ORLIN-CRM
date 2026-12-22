const { httpError, checkBody } = require("./account");
const { id, pagination } = require("./coreValidation");
const SEGMENTS = ["VVIP","LOYAL","AT_RISK","INACTIVE"];
function integerEnv(key, fallback, min, max) {
  const raw = process.env[key];
  if (raw == null || raw === "") return fallback;
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw)<min || Number(raw)>max)
    throw httpError(503,"Konfigurasi AI Advisor tidak valid.");
  return Number(raw);
}
// Defense in depth: detect common contact strings and credentials; not a full DLP system.
function redact(text) {
  return String(text).replace(/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/gi,"[email disamarkan]")
    .replace(/(?:\+?62|0)\d(?:[\s().-]*\d){7,14}/g,"[nomor disamarkan]")
    .replace(/\b(?:gsk_|sk-|Bearer\s+)[A-Za-z0-9._-]{8,}/gi,"[rahasia disamarkan]");
}
function cleanText(value, max, label, optional=false) {
  if (optional && (value==null || value==="")) return null;
  if (typeof value!=="string" || !value.trim() || value.length>max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))
    throw httpError(400,label+" tidak valid (maksimal "+max+" karakter).");
  return redact(value.trim());
}
function askBody(body) {
  checkBody(body,["message","sessionId"],["message"]);
  return {message:cleanText(body.message,2000,"Pertanyaan"),
    sessionId:body.sessionId==null?null:id(body.sessionId)};
}
function titleBody(body, optional=false) {
  checkBody(body,["title"],optional?[]:["title"]);
  return cleanText(body.title,200,"Judul",optional);
}
function config() {
  if(process.env.AI_ADVISOR_ENABLED!=="true" || !process.env.GROQ_API_KEY?.trim()) throw httpError(503,"AI Advisor belum diaktifkan.");
  const temperature=Number(process.env.GROQ_TEMPERATURE || 0.4);
  if(!Number.isFinite(temperature)||temperature<0||temperature>1)throw httpError(503,"Konfigurasi AI Advisor tidak valid.");
  return {model:process.env.GROQ_MODEL || "openai/gpt-oss-120b",temperature,
    tokens:integerEnv("GROQ_MAX_COMPLETION_TOKENS",1200,400,2000),
    historyLimit:integerEnv("AI_HISTORY_LIMIT",12,0,12)};
}
const dailyLimit = role => integerEnv(role==="owner"?"AI_OWNER_DAILY_LIMIT":"AI_STAFF_DAILY_LIMIT",role==="owner"?20:10,1,200);
function nextQuota(state,{day,now,token,limit}) {
  if (state && typeof state!=="object") throw httpError(503,"Status kuota AI tidak valid.");
  if (state?.lease && state.expiresAt>now) throw httpError(409,"Permintaan AI sebelumnya masih diproses.");
  const attempts=state?.day===day?state.attempts:0;
  if(!Number.isSafeInteger(attempts)||attempts<0)throw httpError(503,"Status kuota AI tidak valid.");
  if(attempts>=limit) throw httpError(429,"Kuota harian AI habis. Coba lagi besok (WIB).");
  return {day,attempts:attempts+1,lease:token,expiresAt:now+180000};
}
function aggregateContext(dashboard) {
  const a=dashboard.analysis;
  const numberFields=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!=null&&Number.isFinite(Number(obj[k]))).map(k=>[k,Number(obj[k])]));
  const codeRows=(rows,keys)=>(rows||[]).filter(x=>SEGMENTS.includes(x.code)).slice(0,4).map(x=>({code:x.code,...numberFields(x,keys)}));
  const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
  const dates=p=>({startDate:validDate(p?.startDate),endDate:validDate(p?.endDate)});
  return {
    referenceDate:validDate(dashboard.referenceDate),
    periods:{newCustomer:dates(dashboard.periods?.newCustomer),topService:dates(dashboard.periods?.topService),trend:dates(dashboard.periods?.trend)},
    scope:{customers:"current_master",transactions:"completed_through_reference_date",newCustomers:"rolling_7_days",campaigns:"current_live_status",revenue:"net_transaction_amount_not_profit",topServiceValue:"gross_service_subtotal_before_promo_and_fees"},
    kpi:numberFields(dashboard.kpi,["totalCustomers","activeCustomers","totalTransactions","totalRevenue","totalOtherFees","totalPromotionDiscount","transactionsWithPromo","averageTransactionValue","newCustomersThisWeek"]),
    latestAnalysis:a?{...numberFields(a,["id","totalCustomers","kValue","silhouetteScore","daviesBouldinIndex","calinskiHarabaszScore"]),
      startDate:validDate(a.startDate),endDate:validDate(a.endDate),referenceDate:validDate(a.referenceDate),
      analysisMode:["baseline","operational","legacy","custom"].includes(a.analysisMode)?a.analysisMode:"legacy"}:null,
    segmentDistribution:codeRows(dashboard.segmentDistribution,["total","percentage"]),
    campaignCounts:numberFields(dashboard.campaignCounts,["draft","scheduled","active","completed","cancelled"]),
    // Omit free-form names, description, recent campaign titles, notifications, customers and contacts.
    topService:dashboard.topService?numberFields(dashboard.topService,["id","totalQuantity","totalTransactions","revenue"]):null,
    transactionTrend:(dashboard.transactionTrend||[]).filter(x=>typeof x.month==="string"&&/^\d{4}-\d{2}$/.test(x.month)).slice(-12).map(x=>({month:x.month,...numberFields(x,["transactions","revenue"])})),
    previousAnalysis:null,
    segmentChanges:[],
    insightThresholds:{atRiskPercent:30},
    actualDeliveryEnabled:dashboard.actualDeliveryEnabled===true,
    deliveryConfiguration:dashboard.deliveryConfiguration||{whatsapp:false,email:false}
  };
}
module.exports={redact,cleanText,askBody,titleBody,config,dailyLimit,nextQuota,aggregateContext,id,pagination};
