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
  console.log("[Brevo GET] HTTP:", current.status);
  console.log("[Brevo GET] Code:", current.data?.code || "-");
  console.log(
    "[Brevo GET] Webhooks valid:",
    Array.isArray(current.data?.webhooks),
  );
const noWebhooks =
  current.status === 400 && current.data?.code === "document_not_found";

let webhooks;

if (current.status === 200 && Array.isArray(current.data?.webhooks)) {
  webhooks = current.data.webhooks;
} else if (noWebhooks && process.argv.includes("--confirm-empty")) {
  console.log("[Brevo] Belum ada webhook marketing.");
  webhooks = [];
} else {
  throw Error("Unable to verify existing webhooks.");
}

const existing = webhooks.filter(
  (w) => w.url === url && w.type === "marketing",
);
  if(existing.length){
    if(existing.length===1&&events.every(e=>existing[0].events?.includes(e))&&existing[0].headers?.some(h=>h.key.toLowerCase()==="x-orlin-webhook-key"&&h.value===process.env.BREVO_WEBHOOK_SECRET)&&!existing[0].batched){
      console.log("Webhook already configured. No change.");return;
    }
    throw Error("Webhook already exists, configuration cannot be verified. Inspect/update manually; no duplicate registered.");
  }
  const result=await http.post("/webhooks",{url,events,type:"marketing",channel:"email",batched:false,description:"ORLIN CRM live delivery",headers:[{key:"X-ORLIN-WEBHOOK-KEY",value:process.env.BREVO_WEBHOOK_SECRET}]});
  console.log("[Brevo POST] HTTP:", result.status);
  console.log("[Brevo POST] Code:", result.data?.code || "-");
  if(result.status!==201)throw Error("Brevo did not confirm webhook creation. Check provider dashboard before retry.");
  console.log("Brevo marketing webhook registered. No email sent.");
}
main().catch((error) => {
  console.error(
    "[ERROR]",
    axios.isAxiosError(error) ? error.code || "Network error" : error.message,
  );

  process.exitCode = 1;
});
