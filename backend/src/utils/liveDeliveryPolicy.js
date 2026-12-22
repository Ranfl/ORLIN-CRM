const {validatedContact}=require("./campaignPolicy");
const {email}=require("./coreValidation");
const STATES=["pending","simulated","sent","failed","sending","accepted","unknown","skipped","delivered"];
const consentField=channel=>channel==="whatsapp"?"whatsappConsentAt":"emailConsentAt";
function contactKey(customer,channel){
  if(!customer)return null;
  const value=validatedContact({whatsapp:customer.whatsapp,email:customer.email,isActive:true},channel);
  return channel==="email"&&value?value.toLowerCase():value;
}
function dummy(channel,env=process.env){
  return contactKey({whatsapp:env.DUMMY_WHATSAPP,email:env.DUMMY_EMAIL},channel);
}
function allowedContact(customer,channel,all,env=process.env){
  const contact=contactKey(customer,channel);
  if(!customer?.isActive||!customer[consentField(channel)]||!contact||contact===dummy(channel,env))return null;
  if(all.filter(row=>contactKey(row,channel)===contact).length!==1)return null;
  return contact;
}
const secret=v=>typeof v==="string"&&/^[a-f0-9]{64}$/i.test(v);
function settings(env=process.env){
  const configured=value=>typeof value==="string"&&value.trim().length>0;
  let sender=null;try{sender=email(env.BREVO_SENDER_EMAIL);}catch{}
  const enabled=env.CRM_LIVE_DELIVERY_ENABLED==="true"&&env.CRM_SCHEDULER_ENABLED==="true";
  return {enabled,whatsapp:enabled&&configured(env.FONNTE_TOKEN)&&secret(env.FONNTE_WEBHOOK_SECRET)&&!!contactKey({whatsapp:env.FONNTE_DEVICE_NUMBER},"whatsapp"),
    email:enabled&&secret(env.BREVO_WEBHOOK_SECRET)&&configured(env.BREVO_API_KEY)&&!!sender&&configured(env.BREVO_SENDER_NAME)&&/^[1-9]\d{0,9}$/.test(env.BREVO_FOLDER_ID||""),
    sender};
}
function safeHtml(text){return String(text).replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x])).replace(/\r?\n/g,"<br>");}
module.exports={STATES,consentField,contactKey,dummy,allowedContact,settings,safeHtml,secret};
