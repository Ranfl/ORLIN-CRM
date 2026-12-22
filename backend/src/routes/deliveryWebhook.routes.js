const express=require("express");
const {timingSafeEqual}=require("node:crypto");
const {Op}=require("sequelize");
const sequelize=require("../config/database");
const {CampaignDeliveryLog:Log,Campaign,Customer}=require("../models");
const {secret,contactKey,consentField}=require("../utils/liveDeliveryPolicy");
const router=express.Router();
function authorized(expected,actual){
  return secret(expected)&&secret(actual)&&timingSafeEqual(Buffer.from(expected),Buffer.from(actual));
}
async function revoke(channel,recipient,transaction){
  if(!recipient)return;
  const rows=await Customer.findAll({attributes:["id","email","whatsapp",consentField(channel)],transaction,logging:false});
  for(const c of rows)if(contactKey(c,channel)===recipient)await c.update({[consentField(channel)]:null},{transaction,logging:false});
}
function eventStatus(channel,body){
  if(channel==="whatsapp"){
    if(body.status==="sent")return "sent";
    if(["invalid","failed","expired","url unreachable"].includes(body.status))return "failed";
  }else{
    if(body.event==="delivered")return "delivered";
    if(body.event==="hard_bounce")return "failed";
  }
  return null;
}
const handler=channel=>async(req,res,next)=>{
  const expected=channel==="whatsapp"?process.env.FONNTE_WEBHOOK_SECRET:process.env.BREVO_WEBHOOK_SECRET;
  const provided=channel==="whatsapp"?req.query.key:req.get("X-ORLIN-WEBHOOK-KEY");
  if(!authorized(expected,provided))return res.status(403).json({success:false,message:"Webhook unauthorized."});
  const b=req.body;
  if(!b||typeof b!=="object"||Array.isArray(b))return res.status(400).json({success:false,message:"Invalid webhook payload."});
  try{
    if(channel==="whatsapp"&&(!contactKey({whatsapp:String(b.device??"")},"whatsapp")||contactKey({whatsapp:String(b.device??"")},"whatsapp")!==contactKey({whatsapp:process.env.FONNTE_DEVICE_NUMBER},"whatsapp")))
      return res.status(403).json({success:false,message:"Device mismatch."});
    const providerId=String(channel==="whatsapp"?b.id??"":b.camp_id??"");
    const recipient=channel==="email"?contactKey({email:b.email},"email"):null;
    await sequelize.transaction(async transaction=>{
      // STOP only from personal messages, never groups. No message contents are stored.
      if(channel==="whatsapp"&&!b.member&&typeof b.sender==="string"&&/^\+?\d{8,15}$/.test(b.sender)&&typeof b.message==="string"&&/^\s*STOP\s*$/i.test(b.message))
        await revoke(channel,contactKey({whatsapp:b.sender},channel),transaction);
      if(!/^\d{1,30}$/.test(providerId)||channel==="email"&&!recipient)return;
      const rows=await Log.findAll({where:{channel,providerMessageId:providerId,...(recipient?{recipient}:{})},include:[{model:Campaign,as:"campaign",required:true,attributes:["id"],where:{deliveryMode:"live",liveAuthorizedAt:{[Op.ne]:null}}}],transaction,logging:false});
      if(rows.length!==1)return;
      const row=rows[0],status=eventStatus(channel,b);
      if(channel==="email"&&["unsubscribe","unsubscribed","spam","hard_bounce"].includes(b.event))await revoke(channel,recipient,transaction);
      // Atomic condition prevents late duplicate / out-of-order events from downgrading delivery.
      if(status)await Log.update({status,errorMessage:status==="failed"?"Provider melaporkan pengiriman gagal.":null,...(["sent","delivered"].includes(status)?{sentAt:new Date()}:{})},{
        where:{id:row.id,status:{[Op.in]:status==="failed"?["accepted","sending","unknown"]:["accepted","sending","unknown","failed"]}},transaction,logging:false});
    });
    res.json({success:true});
  }catch(e){next(e);}
};
router.post("/fonnte",express.json({limit:"64kb"}),handler("whatsapp"));
router.post("/brevo",express.json({limit:"64kb"}),handler("email"));
module.exports=router;
module.exports.authorized=authorized;
module.exports.eventStatus=eventStatus;
