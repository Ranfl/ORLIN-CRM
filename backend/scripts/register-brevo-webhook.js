// No send action: explicit --apply registers a marketing webhook on the configured account.
// Do not log provider payloads: webhook listings include authentication secrets.
require("dotenv").config({quiet:true});
const axios=require("axios");
const {secret}=require("../src/utils/liveDeliveryPolicy");
async function main(){
  const origin=new URL(process.env.CRM_PUBLIC_ORIGIN||"");
  if(origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash)throw Error("CRM_PUBLIC_ORIGIN must be a public HTTPS origin only.");
  if(!process.env.BREVO_API_KEY||!secret(process.env.BREVO_WEBHOOK_SECRET))throw Error("BREVO_API_KEY and 64-hex BREVO_WEBHOOK_SECRET required.");
  const url=origin.origin+"/api/delivery-webhooks/brevo";
  const events=["delivered","hardBounce","unsubscribed","spam"];
  if(!process.argv.includes("--apply")){console.log("WOULD REGISTER Brevo marketing webhook:",url,"Events:",events.join(", "));return;}
  const http=axios.create({baseURL:"https://api.brevo.com/v3",timeout:15000,maxRedirects:0,headers:{"api-key":process.env.BREVO_API_KEY},validateStatus:()=>true});
  const current=await http.get("/webhooks",{params:{type:"marketing"}});
  if(current.status!==200||!Array.isArray(current.data?.webhooks))throw Error("Unable to verify existing webhooks.");
  const existing=current.data.webhooks.filter(w=>w.url===url&&w.type==="marketing");
  if(existing.length){
    if(existing.length===1&&events.every(e=>existing[0].events?.includes(e))&&existing[0].headers?.some(h=>h.key.toLowerCase()==="x-orlin-webhook-key"&&h.value===process.env.BREVO_WEBHOOK_SECRET)&&!existing[0].batched){
      console.log("Webhook already configured. No change.");return;
    }
    throw Error("Webhook already exists, configuration cannot be verified. Inspect/update manually; no duplicate registered.");
  }
  const result=await http.post("/webhooks",{url,events,type:"marketing",channel:"email",batched:false,description:"ORLIN CRM live delivery",headers:[{key:"X-ORLIN-WEBHOOK-KEY",value:process.env.BREVO_WEBHOOK_SECRET}]});
  if(result.status!==201)throw Error("Brevo did not confirm webhook creation. Check provider dashboard before retry.");
  console.log("Brevo marketing webhook registered. No email sent.");
}
main().catch(()=>{console.error("Webhook setup failed. Verify HTTPS origin, credentials and dashboard; no automatic retry.");process.exitCode=1;});
