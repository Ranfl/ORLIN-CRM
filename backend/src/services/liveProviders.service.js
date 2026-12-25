// Fixed official API destinations. Never log request headers/bodies or raw provider errors.
const axios=require("axios");
const {imageUrl}=require("../utils/campaignImage");
const {safeHtml}=require("../utils/liveDeliveryPolicy");
const client=axios.create({timeout:12000,maxRedirects:0,validateStatus:()=>true,maxContentLength:1024*1024});
const result=(status,errorMessage=null,providerMessageId=null)=>({status,errorMessage,providerMessageId});
function voucherText(c){return c.policyVersion===2&&c.promotionType==="voucher"&&c.voucherCode?"\n\nKode voucher: "+c.voucherCode:"";}
function promoText(c){
  if(c.policyVersion!==2||!["discount","voucher"].includes(c.promotionType))return "";
  const formatter=new Intl.NumberFormat("id-ID",{maximumFractionDigits:2});
  const value=formatter.format(Number(c.promotionValue));
  return "\n\n"+(c.promotionType==="voucher"?"Voucher":"Diskon")+": "+(c.promotionUnit==="percent"?value+"%":"Rp "+value)+" untuk subtotal layanan. Maksimal "+c.checkoutOffer.maxUsesPerCustomer+"x per pelanggan."+voucherText(c);
}
function emailHtml(c,env){const image=imageUrl(c.emailImageKey,env);return "<html><body><p>"+safeHtml(c.emailBody+promoText(c))+"</p>"+(image?'<p><img src="'+safeHtml(image)+'" alt="Foto campaign" width="600" style="max-width:100%;height:auto;display:block"></p>':"")+'<p><a href="{{ unsubscribe }}">Berhenti menerima email promosi</a></p></body></html>';}
async function fonnte(campaign,recipient,{http=client,env=process.env}={}){
  try{
    const response=await http.post("https://api.fonnte.com/send",new URLSearchParams({
      target:recipient,countryCode:"0",message:campaign.whatsappMessage+promoText(campaign)+"\n\nJika tidak ingin menerima promo lagi, balas STOP."
    }).toString(),{headers:{Authorization:env.FONNTE_TOKEN,"Content-Type":"application/x-www-form-urlencoded"}});
    const data=response.data;
    if(response.status>=200&&response.status<300&&data?.status===true&&Array.isArray(data.id)&&data.id.length===1&&/^\d+$/.test(String(data.id[0])))
      return result("accepted",null,String(data.id[0]));
    if((response.status>=200&&response.status<300&&data?.status===false)||[400,401,403,422,429].includes(response.status))
      return result("failed","Fonnte menolak permintaan. Periksa perangkat, token, kuota, dan nomor.");
    return result("unknown","Respons Fonnte tidak memastikan penerimaan. Jangan kirim ulang otomatis.");
  }catch{return result("unknown","Koneksi Fonnte terputus; status pengiriman belum diketahui.");}
}
const brevoBase="https://api.brevo.com/v3";
function brevoClient(http=client,env=process.env){
  return async(method,path,body)=>{
    const response=await http.request({method,url:brevoBase+path,data:body,headers:{"api-key":env.BREVO_API_KEY,"Content-Type":"application/json"}});
    return response;
  };
}
function expect(r,code){if(r.status!==code)throw Error("Brevo rejected preparation");return r.data;}
function positiveId(v){if(!Number.isSafeInteger(v)||v<=0)throw Error("Invalid Brevo id");return v;}
// Dedicated list per CRM campaign; never use an existing marketing list or remove
// a Brevo unsubscribe/blacklist. All mutations before sendNow only prepare a draft.
// Membership is verified by a separate GET, not by the optional POST result
// fields (which may vary). A successful POST alone NEVER authorizes sending.
async function prepareBrevo(campaign,recipients,{http=client,env=process.env,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
  const request=brevoClient(http,env);
  let stage="create-list",lastResponse=null;
  const call=async(step,method,path,body)=>{
    stage=step;lastResponse=null;
    lastResponse=await request(method,path,body);
    return lastResponse;
  };
  try{
    const htmlContent=emailHtml(campaign,env);
    const name="ORLIN "+campaign.campaignCode;
    const listId=positiveId(expect(await call("create-list","POST","/contacts/lists",{folderId:Number(env.BREVO_FOLDER_ID),name}),201).id);
    const included=[],excluded=[];
    for(const recipient of recipients){
      const path="/contacts/"+encodeURIComponent(recipient);
      let r=await call("get-contact","GET",path);
      if(r.status===404||r.status===400&&r.data?.code==="document_not_found"){
        const created=await call("create-contact","POST","/contacts",{email:recipient,updateEnabled:false});
        if(![201,204].includes(created.status))throw Error("Brevo contact creation not confirmed");
        r=await call("verify-contact","GET",path);
      }
      const contact=expect(r,200);
      if(contact.emailBlacklisted!==false){excluded.push(recipient);continue;}
      included.push(recipient);
    }
    if(!included.length)return {included,excluded,campaignId:null};
    for(let i=0;i<included.length;i+=50){
      const emails=included.slice(i,i+50);
      expect(await call("add-list-members","POST","/contacts/lists/"+listId+"/contacts/add",{emails}),201);
    }
    // An incomplete read can be caused by provider replication delay. Retry
    // read-only verification at most twice; never retry mutations or sendNow.
    const intended=new Set(included);
    if(intended.size!==included.length)throw Error("Duplicate intended recipient");
    let verified=false;
    for(let attempt=0;attempt<3;attempt++){
      if(attempt)await wait(attempt*500);
      const seen=new Set();
      for(let offset=0;offset<=included.length;offset+=50){
        const data=expect(await call("verify-list-members","GET","/contacts/lists/"+listId+"/contacts?limit=50&offset="+offset),200);
        if(!Array.isArray(data.contacts)||data.contacts.length>50)throw Error("Cannot verify Brevo list");
        for(const contact of data.contacts){
          const address=typeof contact.email==="string"?contact.email.toLowerCase():"";
          if(!intended.has(address)||seen.has(address)||contact.emailBlacklisted===true)throw Error("Brevo recipient mismatch");
          seen.add(address);
        }
        if(data.contacts.length<50)break;
      }
      if(seen.size===intended.size){verified=true;break;}
    }
    if(!verified)throw Error("Brevo membership could not be verified");
    const created=expect(await call("create-draft","POST","/emailCampaigns",{name,subject:campaign.emailSubject,sender:{name:env.BREVO_SENDER_NAME,email:env.BREVO_SENDER_EMAIL},type:"classic",htmlContent,recipients:{listIds:[listId]}}),201);
    return {included,excluded,campaignId:positiveId(created.id)};
  }catch{
    // Log ONLY an internally chosen stage, HTTP status and known code. Never
    // log the raw provider body, error, URL, email address or credentials.
    const allowedCodes=["document_not_found","permission_denied","unauthorized","forbidden","invalid_parameter","missing_parameter","duplicate_parameter","out_of_range","not_enough_credits","method_not_allowed","too_many_requests"];
    const code=allowedCodes.includes(lastResponse?.data?.code)?lastResponse.data.code:"-";
    const status=Number.isInteger(lastResponse?.status)?lastResponse.status:"-";
    console.warn("[Brevo] Persiapan gagal: tahap="+stage+"; HTTP="+status+"; code="+code);
    throw Error("Brevo preparation failed");
  }
}
async function sendBrevo(campaignId,{http=client,env=process.env}={}){
  try{
    const r=await brevoClient(http,env)("POST","/emailCampaigns/"+positiveId(campaignId)+"/sendNow");
    if(r.status===204)return result("accepted",null,String(campaignId));
    if([400,401,402,403,404,422,429].includes(r.status))return result("failed","Brevo menolak permintaan. Periksa sender, kredit, dan konfigurasi.",String(campaignId));
    return result("unknown","Respons Brevo tidak memastikan penerimaan.",String(campaignId));
  }catch{return result("unknown","Koneksi Brevo terputus; periksa dashboard provider.",String(campaignId));}
}
module.exports={emailHtml,promoText,voucherText,fonnte,prepareBrevo,sendBrevo};
