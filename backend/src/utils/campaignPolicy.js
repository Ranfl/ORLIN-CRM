const {httpError,checkBody}=require("./account");
const {id,text,cents,decimal,option,phone,email}=require("./coreValidation");
const {dateOnly}=require("./businessDate");
const CODES=["VVIP","LOYAL","AT_RISK","INACTIVE"];
const STATES=["draft","scheduled","active","completed","cancelled"];
const FIELDS=["campaignName","analysisRunId","segmentCode","promotionStrategyId","promotionType","promotionValue","promotionUnit","offerDescription","startDatetime","endDatetime","whatsappEnabled","emailEnabled","whatsappMessage","emailSubject","emailBody","deliveryMode"];
function datetime(value) {
  const match=typeof value==="string"&&/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if(!match) throw httpError(400,"Tanggal campaign harus ISO datetime; default WIB.");
  dateOnly(match[1]);
  if(+match[2]>23||+match[3]>59||+(match[4]||0)>59) throw httpError(400,"Jam campaign tidak valid.");
  const zone=match[5]||"+07:00";
  if(zone!=="Z"){const [h,m]=zone.slice(1).split(":").map(Number);if(h>14||m>59||(h===14&&m!==0))throw httpError(400,"Timezone tidak valid.");}
  const date=new Date(match[1]+"T"+match[2]+":"+match[3]+":"+(match[4]||"00")+zone);
  if(!Number.isFinite(date.getTime()))throw httpError(400,"Tanggal campaign tidak valid.");
  return date;
}
function bodyText(value,max,label,required=false) {
  if(value==null||value===""){if(required)throw httpError(400,label+" wajib diisi.");return null;}
  if(typeof value!=="string"||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw httpError(400,label+" tidak valid.");
  const s=value.trim();if(required&&!s)throw httpError(400,label+" wajib diisi.");return s||null;
}
function flag(v,label) {if(v===undefined)return false;if(typeof v!=="boolean")throw httpError(400,label+" harus boolean.");return v;}
function campaignBody(body,now=new Date()){
  checkBody(body,FIELDS,["campaignName","analysisRunId","segmentCode","promotionType","startDatetime","endDatetime"]);
  const deliveryMode=option(body.deliveryMode,["simulation","test","live"],"simulation","Delivery mode");
  const promotionType=option(body.promotionType,["discount","cashback","voucher","bundling","other"],null,"Tipe promosi");
  const segmentCode=option(body.segmentCode,CODES,null,"Segment");
  const startDatetime=datetime(body.startDatetime),endDatetime=datetime(body.endDatetime);
  if(startDatetime<=now||endDatetime<=startDatetime)throw httpError(400,"Mulai campaign harus di masa depan, selesai setelah mulai.");
  if(endDatetime-startDatetime>366*86400000)throw httpError(400,"Periode campaign maksimal 366 hari.");
  const whatsappEnabled=flag(body.whatsappEnabled,"WhatsApp"),emailEnabled=flag(body.emailEnabled,"Email");
  if(!whatsappEnabled&&!emailEnabled)throw httpError(400,"Minimal satu channel campaign aktif.");
  const promotionUnit=body.promotionUnit==null?null:option(body.promotionUnit,["percent","amount"],null,"Unit promosi");
  const value=body.promotionValue==null?null:cents(body.promotionValue);
  if((value===null)!==(promotionUnit===null)||((promotionType==="discount"||promotionType==="cashback")&&value===null))throw httpError(400,"Nominal dan unit promosi wajib berpasangan.");
  if(value!==null&&(value===0n||(promotionUnit==="percent"&&value>10000n)))throw httpError(400,"Nominal promosi harus positif, persen maksimal 100.");
  const offerDescription=bodyText(body.offerDescription,5000,"Deskripsi penawaran",["bundling","other","voucher"].includes(promotionType)&&value===null);
  return {campaignName:text(body.campaignName,150,"Nama campaign"),analysisRunId:id(body.analysisRunId),segmentCode,
    promotionStrategyId:body.promotionStrategyId==null?null:id(body.promotionStrategyId),promotionType,promotionUnit,
    promotionValue:value===null?null:decimal(value),offerDescription,startDatetime,endDatetime,whatsappEnabled,emailEnabled,
    whatsappMessage:bodyText(body.whatsappMessage,4096,"Pesan WhatsApp",whatsappEnabled),
    emailSubject:emailEnabled?text(body.emailSubject,255,"Subject email"):(body.emailSubject==null?null:text(body.emailSubject,255,"Subject email")),
    emailBody:bodyText(body.emailBody,10000,"Isi email",emailEnabled),deliveryMode};
}
function validatedContact(customer,channel){
  if(!customer||!customer.isActive)return null;
  try{return channel==="whatsapp"?phone(customer.whatsapp):email(customer.email);}catch{return null;}
}
function channels(c){return [c.whatsappEnabled?"whatsapp":null,c.emailEnabled?"email":null].filter(Boolean);}
function assertSimulation(c){if(c.deliveryMode!=="simulation")throw httpError(409,"Simulasi menggunakan campaign dengan deliveryMode simulation; buat salinan simulation agar log tidak tercampur.");}
function dueAction(c,now=new Date(),enabledModes=["simulation"]){
  // Test is never an automated customer campaign; live is included only by the dispatcher readiness policy.
  if(c.deliveryMode==="test"||!enabledModes.includes(c.deliveryMode))return null;
  if(c.status==="scheduled"&&now>=new Date(c.endDatetime))return "missed";
  if(c.status==="scheduled"&&now>=new Date(c.startDatetime))return "start";
  if(c.status==="active"&&now>=new Date(c.endDatetime))return "complete";
  return null;
}
module.exports={CODES,STATES,campaignBody,datetime,validatedContact,channels,assertSimulation,dueAction};
