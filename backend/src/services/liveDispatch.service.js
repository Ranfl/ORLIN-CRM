const {Op}=require("sequelize");
const sequelize=require("../config/database");
const {Campaign,CampaignTarget,CampaignDeliveryLog:Log,Customer}=require("../models");
const {channels}=require("../utils/campaignPolicy");
const {allowedContact,settings}=require("../utils/liveDeliveryPolicy");
const {httpError}=require("../utils/account");
const providers=require("./liveProviders.service");
const ALL_FIELDS=["id","isActive","whatsapp","email","whatsappConsentAt","emailConsentAt"];
const listCustomers=transaction=>Customer.findAll({attributes:ALL_FIELDS,transaction,logging:false});
function plan(c,targets,customers){
  const byId=new Map(customers.map(x=>[String(x.id),x]));
  return [...new Set(targets.map(target=>String(target.customerId)))].flatMap(customerId=>channels(c).map(channel=>{
    const recipient=allowedContact(byId.get(customerId),channel,customers);
    return {campaignId:c.id,customerId,channel,recipient:recipient||"N/A",status:recipient?"pending":"skipped",attemptNumber:0,errorMessage:recipient?null:"Tidak ada izin promosi atau kontak valid dan unik."};
  }));
}
// Campaign lock is held by lifecycle. One unique logical job per frozen target/channel;
// never reuse old delivery logs and never enqueue a second time on repeated requests.
async function authorizeQueue(c,transaction){
  if(await Log.count({where:{campaignId:c.id},transaction}))throw httpError(409,"Campaign sudah memiliki riwayat pengiriman. Buat campaign baru.");
  const targets=await CampaignTarget.findAll({where:{campaignId:c.id},attributes:["customerId"],transaction});
  const jobs=plan(c,targets,await listCustomers(transaction));
  if(!jobs.some(j=>j.status==="pending"))throw httpError(409,"Belum ada target dengan persetujuan promosi dan kontak unik.");
  await Log.bulkCreate(jobs,{transaction,validate:true,logging:false});
}
const canSend=(c,now=new Date())=>!c?.deletedAt&&c?.deliveryMode==="live"&&!!c.liveAuthorizedAt&&c.status==="active"&&now>=new Date(c.startDatetime)&&now<new Date(c.endDatetime);
async function claim(campaignId,channel,now){
  return sequelize.transaction(async transaction=>{
    const c=await Campaign.findByPk(campaignId,{transaction,lock:transaction.LOCK.UPDATE,logging:false});
    if(!canSend(c,now)||!settings()[channel]||!channels(c).includes(channel))return null;
    // One worker owns all email recipients as a batch. WhatsApp claims one at a time.
    const rows=await Log.findAll({where:{campaignId,channel,status:"pending"},order:[["id","ASC"]],...(channel==="whatsapp"?{limit:1}:{}),transaction,lock:transaction.LOCK.UPDATE,logging:false});
    if(!rows.length)return null;
    const customers=await listCustomers(transaction);
    const byId=new Map(customers.map(x=>[String(x.id),x]));
    const valid=[];
    for(const row of rows){
      const ok=allowedContact(byId.get(String(row.customerId)),channel,customers)===row.recipient;
      await row.update(ok?{status:"sending",claimedAt:now,attemptNumber:1}:{status:"skipped",errorMessage:"Persetujuan atau kontak pelanggan berubah."},{transaction,logging:false});
      if(ok)valid.push(row.get({plain:true}));
    }
    return valid.length?{campaign:c.get({plain:true}),rows:valid}:null;
  });
}
async function finish(rows,fields){
  if(!rows.length)return;
  await Log.update(fields,{where:{id:{[Op.in]:rows.map(r=>r.id)},status:"sending"},logging:false});
}
async function stillEligible(batch,channel,rows){
  const c=await Campaign.findByPk(batch.campaign.id,{logging:false});
  if(!canSend(c)||!settings()[channel])return false;
  const claimed=await Log.count({where:{id:{[Op.in]:rows.map(r=>r.id)},status:"sending"},logging:false});
  if(claimed!==rows.length)return false;
  const customers=await listCustomers();
  const byId=new Map(customers.map(x=>[String(x.id),x]));
  return rows.every(r=>allowedContact(byId.get(String(r.customerId)),channel,customers)===r.recipient);
}
async function dispatch(batch,channel){
  if(!batch)return;
  const {campaign,rows}=batch;
  try{
    if(!await stillEligible(batch,channel,rows))return finish(rows,{status:"skipped",errorMessage:"Campaign, kontak, atau izin berubah sebelum pengiriman."});
    if(channel==="whatsapp")return finish(rows,await providers.fonnte(campaign,rows[0].recipient));
    let prepared;
    try{prepared=await providers.prepareBrevo(campaign,rows.map(r=>r.recipient));}
    catch{return finish(rows,{status:"failed",errorMessage:"Persiapan daftar/draft Brevo gagal; belum ada perintah kirim."});}
    const included=rows.filter(r=>prepared.included.includes(r.recipient));
    const excluded=rows.filter(r=>!prepared.included.includes(r.recipient));
    await finish(excluded,{status:"skipped",errorMessage:"Kontak diblokir atau berhenti berlangganan di Brevo."});
    if(!included.length)return;
    // Persist campaign ID before sendNow, so an ambiguous response can be reconciled manually.
    await finish(included,{providerMessageId:String(prepared.campaignId)});
    if(!await stillEligible(batch,channel,included))return finish(included,{status:"skipped",errorMessage:"Campaign atau izin berubah; draft Brevo tidak dikirim."});
    return finish(included,await providers.sendBrevo(prepared.campaignId));
  }catch{
    await finish(rows,{status:"unknown",errorMessage:"Proses terhenti; periksa provider sebelum tindakan lain."});
  }
}
async function tick(now=new Date()){
  // A crashed claim is never retried automatically. No duplicate send after ambiguous HTTP.
  await Log.update({status:"unknown",errorMessage:"Proses pengiriman terhenti; verifikasi di provider."},{where:{status:"sending",claimedAt:{[Op.lt]:new Date(+now-3600000)}},logging:false});
  const cfg=settings();if(!cfg.enabled)return;
  const campaigns=await Campaign.findAll({where:{deletedAt:null,deliveryMode:"live",liveAuthorizedAt:{[Op.ne]:null},status:"active",startDatetime:{[Op.lte]:now},endDatetime:{[Op.gt]:now}},attributes:["id"],order:[["id","ASC"]],limit:100,logging:false});
  // bounded WhatsApp calls, one Brevo batch per polling tick.
  for(const c of campaigns){
    if(cfg.whatsapp){for(let i=0;i<5;i++){const b=await claim(c.id,"whatsapp",new Date());if(!b)break;await dispatch(b,"whatsapp");}}
    if(cfg.email){const b=await claim(c.id,"email",new Date());if(b)await dispatch(b,"email");}
  }
}
async function closeQueue(c,transaction){
  if(c.liveAuthorizedAt)await Log.update({status:"skipped",errorMessage:"Campaign berakhir atau dibatalkan sebelum pengiriman."},{where:{campaignId:c.id,status:"pending"},transaction,logging:false});
}
module.exports={plan,authorizeQueue,claim,dispatch,tick,closeQueue,canSend};
