const {Op,Transaction:SequelizeTransaction}=require("sequelize");
const sequelize=require("../config/database");
const {Campaign,CampaignTarget,ClusterResult,Customer,Service,Transaction,AnalysisRun,Segment}=require("../models");
const {httpError}=require("../utils/account");
const P=require("../utils/checkoutOfferPolicy");
const options={isolationLevel:SequelizeTransaction.ISOLATION_LEVELS.READ_COMMITTED};
const same=(a,b)=>String(a??"")===String(b??"");
async function lockCampaigns(ids,transaction){
  const unique=[...new Set(ids.filter(x=>x!=null).map(String))];
  if(!unique.length)return new Map();
  const rows=await Campaign.findAll({where:{id:{[Op.in]:unique}},order:[["id","ASC"]],transaction,lock:transaction.LOCK.UPDATE});
  return new Map(rows.map(c=>[String(c.id),c]));
}
async function approval(campaignId,body,actorId){
  return sequelize.transaction(options,async transaction=>{
    const c=await Campaign.findByPk(campaignId,{transaction,lock:transaction.LOCK.UPDATE});
    if(!c||c.deletedAt)throw httpError(404,"Campaign tidak ditemukan.");
    if(c.policyVersion===2)throw httpError(409,"Promo baru berlaku otomatis sesuai periode campaign.");
    if(c.checkoutApprovedAt)throw httpError(409,"Aturan promo yang sudah disetujui tidak dapat diubah. Buat campaign baru.");
    const now=new Date();
    if(["cancelled","completed"].includes(c.status)||new Date(c.endDatetime)<=now)throw httpError(409,"Periode campaign sudah berakhir.");
    const config=P.approvalBody(body,c);
    const run=await AnalysisRun.findByPk(c.analysisRunId,{transaction});
    const segment=await Segment.findByPk(c.segmentId,{transaction});
    if(run?.status!=="completed"||!segment?.isActive)throw httpError(409,"Hasil analisis atau segmen tidak memenuhi syarat.");
    if(!await ClusterResult.count({where:{analysisRunId:c.analysisRunId,segmentId:c.segmentId},transaction}))throw httpError(409,"Tidak ada anggota segmen untuk promo.");
    if(config.bundleItems){
      const ids=config.bundleItems.map(i=>i.serviceId);
      const services=await Service.findAll({where:{id:{[Op.in]:ids},isActive:true},order:[["id","ASC"]],transaction,lock:transaction.LOCK.UPDATE});
      if(services.length!==ids.length)throw httpError(400,"Semua layanan paket harus aktif.");
      // Policy validates bundle price against current master; checkout rechecks actual price snapshot.
      const details=config.bundleItems.map(i=>{const s=services.find(s=>same(s.id,i.serviceId));const {cents,decimal}=require("../utils/coreValidation");
        return {...i,unitPrice:s.price,subtotal:decimal(cents(s.price)*BigInt(i.quantity))};});
      P.discountFor(details,{type:"bundling",...config});
    }
    await c.update({checkoutOffer:{...config,approvedBy:String(actorId)},checkoutApprovedAt:now},{transaction});
    return c;
  });
}
async function revoke(campaignId,actorId){
  return sequelize.transaction(options,async transaction=>{
    const c=await Campaign.findByPk(campaignId,{transaction,lock:transaction.LOCK.UPDATE});
    if(!c||c.deletedAt)throw httpError(404,"Campaign tidak ditemukan.");
    if(c.policyVersion===2)throw httpError(409,"Promo baru berlaku otomatis sesuai periode campaign.");
    if(!c.checkoutApprovedAt)throw httpError(409,"Promo belum disetujui.");
    if(!c.checkoutRevokedAt)await c.update({checkoutRevokedAt:new Date(),checkoutOffer:{...c.checkoutOffer,revokedBy:String(actorId)}},{transaction});
    return c;
  });
}
// A checkout offer uses the immutable membership of its analysis run.
async function remainingUses(c,customerId,excludeId,transaction){
  if(!await (c.policyVersion===2?CampaignTarget.count({where:{campaignId:c.id,customerId},transaction}):ClusterResult.count({where:{analysisRunId:c.analysisRunId,segmentId:c.segmentId,customerId},transaction})))return 0;
  const where={promoCampaignId:c.id,customerId,status:"completed"};
  if(excludeId)where.id={[Op.ne]:excludeId};
  const used=await Transaction.count({where,transaction});
  return Math.max(0,Number(c.checkoutOffer.maxUsesPerCustomer)-used);
}
async function eligible(customerId,transactionDate,originalId){
  const customer=await Customer.findByPk(customerId,{attributes:["id","isActive"]});
  if(!customer?.isActive)return [];
  let original=null;
  if(originalId){
    original=await Transaction.findByPk(originalId);
    if(!original||original.status!=="completed"||original.source!=="manual")throw httpError(409,"Transaksi koreksi tidak valid.");
  }
  const now=new Date();
  const campaigns=await Campaign.findAll({where:{
    deletedAt:null,checkoutApprovedAt:{[Op.ne]:null},checkoutRevokedAt:null,
    status:{[Op.notIn]:["cancelled","completed"]},
    startDatetime:{[Op.lte]:transactionDate},endDatetime:{[Op.gt]:transactionDate},
  },order:[["endDatetime","ASC"],["id","ASC"]]});
  const offers=[];
  for(const c of campaigns){
    if(!P.withinOffer(c,transactionDate,now))continue;
    const remaining=await remainingUses(c,customerId,original?.id);
    if(remaining>0)offers.push({...P.policyFromCampaign(c),remainingUses:remaining,endDatetime:c.endDatetime});
  }
  return offers;
}
async function resolveForWrite({body,row,details,campaigns,transaction}){
  const promoId=Object.hasOwn(body,"promoCampaignId")?body.promoCampaignId:row?.promoCampaignId??null;
  // New transactions have no extra fee; correction preserves the recorded legacy fee.
  const fee=row?.otherFee??"0.00";
  const {cents}=require("../utils/coreValidation");
  if(Object.hasOwn(body,"otherFee") && cents(body.otherFee)!==cents(fee))
    throw httpError(400,"Biaya lainnya tidak dapat ditambahkan atau diubah.");
  let policy=null;
  if(promoId!=null){
    const preserve=row&&same(row.promoCampaignId,promoId)&&same(row.customerId,body.customerId)&&+new Date(row.transactionDate)===+body.transactionDate;
    if(preserve){
      policy=row.promotionSnapshot;
      if(!policy)throw httpError(409,"Snapshot promo transaksi tidak tersedia.");
    }else{
      const c=campaigns.get(String(promoId));
      if(!c||!P.withinOffer(c,body.transactionDate))throw httpError(409,"Promo belum aktif, sudah berakhir, atau tidak berlaku pada tanggal transaksi.");
      const customer=await Customer.findByPk(body.customerId,{transaction,attributes:["id","isActive"]});
      if(!customer?.isActive||!await remainingUses(c,body.customerId,row?.id,transaction))throw httpError(409,"Pelanggan tidak memenuhi syarat promo atau kuota telah habis.");
      if(c.policyVersion===2&&c.promotionType==="voucher"&&(!c.voucherCode||body.voucherCode!==c.voucherCode))throw httpError(400,"Kode voucher tidak sesuai.");
      policy=P.policyFromCampaign(c);
    }
  }
  return {...P.totalWithOffer(details,fee,policy),promoCampaignId:promoId,promotionSnapshot:policy};
}
module.exports={approval,revoke,eligible,lockCampaigns,resolveForWrite,remainingUses,options};
