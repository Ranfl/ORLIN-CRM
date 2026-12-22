const {Op}=require("sequelize");
const sequelize=require("../config/database");
const {Campaign,CampaignTarget,PromotionStrategy,AnalysisRun,Segment,ClusterResult,Customer,CampaignDeliveryLog}=require("../models");
const {httpError}=require("../utils/account");
const {assertOperationalMode}=require("../utils/operationalPolicy");
const {randomCode,retryCode}=require("../utils/coreCodes");
const {validatedContact,channels}=require("../utils/campaignPolicy");
async function getCampaign(id,transaction,lock=false){
  const row=await Campaign.findByPk(id,{transaction,...(lock?{lock:transaction.LOCK.UPDATE}:{})});
  if(!row)throw httpError(404,"Campaign tidak ditemukan.");return row;
}
async function references(body,transaction){
  const run=await AnalysisRun.findByPk(body.analysisRunId,{transaction});
  if(!run||run.status!=="completed")throw httpError(400,"Analysis run tidak valid atau belum completed.");
  const segment=await Segment.findOne({where:{code:body.segmentCode,isActive:true},transaction});
  if(!segment)throw httpError(404,"Segment aktif tidak ditemukan.");
  if(body.promotionStrategyId!==null&&!await PromotionStrategy.findOne({where:{id:body.promotionStrategyId,segmentId:segment.id,isActive:true},transaction}))throw httpError(400,"Strategi promosi tidak sesuai dengan segment.");
  const {segmentCode,...fields}=body;
  return {...fields,segmentId:segment.id};
}
async function createCampaign(body,actor){
  assertOperationalMode(body.deliveryMode);
  return retryCode(()=>sequelize.transaction(async transaction=>{
    const fields=await references(body,transaction);
    return Campaign.create({...fields,campaignCode:randomCode("CMP"),status:"draft",createdBy:actor},{transaction});
  }),["campaign_code","campaignCode"]);
}
async function editCampaign(id,body){
  assertOperationalMode(body.deliveryMode);
  return sequelize.transaction(async transaction=>{
    const c=await getCampaign(id,transaction,true);
    assertOperationalMode(c.deliveryMode);
    if(c.status!=="draft"||c.checkoutApprovedAt||await CampaignTarget.count({where:{campaignId:id},transaction})||await CampaignDeliveryLog.count({where:{campaignId:id},transaction}))throw httpError(409,"Campaign hanya boleh diedit sebelum target dibekukan.");
    return c.update(await references(body,transaction),{transaction});
  });
}
async function candidates(c,transaction,lock=false){
  const run=await AnalysisRun.findByPk(c.analysisRunId,{transaction});
  const segment=await Segment.findByPk(c.segmentId,{transaction});
  if(!run||run.status!=="completed"||!segment?.isActive)throw httpError(409,"Analysis run atau segment tidak memenuhi syarat.");
  const rows=await ClusterResult.findAll({where:{analysisRunId:c.analysisRunId,segmentId:c.segmentId},attributes:["customerId"],transaction});
  const ids=rows.map(r=>r.customerId);
  const customers=await Customer.findAll({where:{id:{[Op.in]:ids}},attributes:["id","name","customerCode","whatsapp","email","isActive"],order:[["id","ASC"]],transaction,...(lock?{lock:transaction.LOCK.UPDATE}:{})});
  const eligible=customers.filter(x=>x.isActive&&channels(c).some(ch=>validatedContact(x,ch)));
  return {totalSegment:rows.length,inactive:customers.filter(x=>!x.isActive).length,missingContact:customers.filter(x=>x.isActive&&!channels(c).some(ch=>validatedContact(x,ch))).length,
    eligible,channelCounts:Object.fromEntries(channels(c).map(ch=>[ch,eligible.filter(x=>validatedContact(x,ch)).length]))};
}
const {allowedContact}=require("../utils/liveDeliveryPolicy");
async function previewTargets(id){
  const c=await getCampaign(id);
  const frozenCount=await CampaignTarget.count({where:{campaignId:id}});
  const {eligible,...stats}=await candidates(c);
  const all=await Customer.findAll({attributes:["id","isActive","whatsapp","email","whatsappConsentAt","emailConsentAt"]});
  const ids=frozenCount?new Set((await CampaignTarget.findAll({where:{campaignId:id},attributes:["customerId"]})).map(x=>String(x.customerId))):new Set(eligible.map(x=>String(x.id)));
  const marketing=all.filter(x=>ids.has(String(x.id)));
  const approved=marketing.filter(x=>channels(c).some(ch=>allowedContact(x,ch,all)));
  return {campaignId:c.id,...stats,eligibleTargets:eligible.length,frozenCount,targetFrozen:frozenCount>0,deliveryMode:c.deliveryMode,deliveryEligibleVerified:false,consentedTargets:approved.length,consentedChannelCounts:Object.fromEntries(channels(c).map(ch=>[ch,approved.filter(x=>allowedContact(x,ch,all)).length])),note:"Target transaksi tidak berubah; hanya kontak dengan persetujuan dan kontak unik yang masuk antrean pengiriman."};
}
async function freezeTargets(id){
  return sequelize.transaction(async transaction=>{
    const c=await getCampaign(id,transaction,true);
    assertOperationalMode(c.deliveryMode);
    if(c.status!=="draft")throw httpError(409,"Target hanya dapat dibuat saat draft.");
    const count=await CampaignTarget.count({where:{campaignId:id},transaction});
    if(count)return {campaignId:c.id,totalTargets:count,alreadyFrozen:true};
    const {eligible}=await candidates(c,transaction,true);
    if(!eligible.length)throw httpError(422,"Tidak ada pelanggan aktif dengan kontak valid pada channel dipilih.");
    await CampaignTarget.bulkCreate(eligible.map(x=>({campaignId:c.id,customerId:x.id,segmentId:c.segmentId,analysisRunId:c.analysisRunId})),{transaction,validate:true});
    await c.update({targetsFrozenAt:new Date()},{transaction});
    return {campaignId:c.id,totalTargets:eligible.length,alreadyFrozen:false};
  });
}
module.exports={getCampaign,createCampaign,editCampaign,previewTargets,freezeTargets};
