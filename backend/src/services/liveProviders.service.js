// Fixed official API destinations. Never log request headers/bodies or provider errors.
const axios=require("axios");
const {safeHtml}=require("../utils/liveDeliveryPolicy");
const client=axios.create({timeout:12000,maxRedirects:0,validateStatus:()=>true,maxContentLength:1024*1024});
const result=(status,errorMessage=null,providerMessageId=null)=>({status,errorMessage,providerMessageId});
async function fonnte(campaign,recipient,{http=client,env=process.env}={}){
  try{
    const response=await http.post("https://api.fonnte.com/send",new URLSearchParams({
      target:recipient,countryCode:"0",message:campaign.whatsappMessage+"\n\nJika tidak ingin menerima promo lagi, balas STOP."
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
async function prepareBrevo(campaign,recipients,{http=client,env=process.env}={}){
  const call=brevoClient(http,env);
  const name="ORLIN "+campaign.campaignCode;
  const listId=positiveId(expect(await call("POST","/contacts/lists",{folderId:Number(env.BREVO_FOLDER_ID),name}),201).id);
  const included=[],excluded=[];
  for(const recipient of recipients){
    const path="/contacts/"+encodeURIComponent(recipient);
    let r=await call("GET",path);
    if(r.status===404){
      const created=await call("POST","/contacts",{email:recipient,updateEnabled:false});
      if(![201,204].includes(created.status))throw Error("Brevo contact creation not confirmed");
      r=await call("GET",path);
    }
    const contact=expect(r,200);
    if(contact.emailBlacklisted!==false){excluded.push(recipient);continue;}
    included.push(recipient);
  }
  if(!included.length)return {included,excluded,campaignId:null};
  for(let i=0;i<included.length;i+=50){
    const emails=included.slice(i,i+50);
    const data=expect(await call("POST","/contacts/lists/"+listId+"/contacts/add",{emails}),201);
    // Both documented shapes must confirm every address; otherwise abort before send.
    const success=data.success??data.contacts?.success;
    if(!Array.isArray(success)||emails.some(e=>!success.map(x=>String(x).toLowerCase()).includes(e)))throw Error("Brevo list membership not confirmed");
  }
  // Verify the new list contains exactly the intended addresses, no inherited list.
  const seen=[];
  for(let offset=0;offset<=included.length;offset+=50){
    const data=expect(await call("GET","/contacts/lists/"+listId+"/contacts?limit=50&offset="+offset),200);
    if(!Array.isArray(data.contacts))throw Error("Cannot verify Brevo list");
    seen.push(...data.contacts.map(c=>String(c.email||"").toLowerCase()));
    if(data.contacts.length<50)break;
  }
  if(seen.length!==included.length||included.some(e=>!seen.includes(e)))throw Error("Brevo recipient mismatch");
  const htmlContent="<html><body><p>"+safeHtml(campaign.emailBody)+"</p><p><a href=\"{{ unsubscribe }}\">Berhenti menerima email promosi</a></p></body></html>";
  const created=expect(await call("POST","/emailCampaigns",{name,subject:campaign.emailSubject,sender:{name:env.BREVO_SENDER_NAME,email:env.BREVO_SENDER_EMAIL},type:"classic",htmlContent,recipients:{listIds:[listId]}}),201);
  return {included,excluded,campaignId:positiveId(created.id)};
}
async function sendBrevo(campaignId,{http=client,env=process.env}={}){
  try{
    const r=await brevoClient(http,env)("POST","/emailCampaigns/"+positiveId(campaignId)+"/sendNow");
    if(r.status===204)return result("accepted",null,String(campaignId));
    if([400,401,402,403,404,422,429].includes(r.status))return result("failed","Brevo menolak permintaan. Periksa sender, kredit, dan konfigurasi.",String(campaignId));
    return result("unknown","Respons Brevo tidak memastikan penerimaan.",String(campaignId));
  }catch{return result("unknown","Koneksi Brevo terputus; periksa dashboard provider.",String(campaignId));}
}
module.exports={fonnte,prepareBrevo,sendBrevo};
