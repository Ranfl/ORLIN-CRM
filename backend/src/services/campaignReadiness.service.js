// Deliberately not enabled by an environment flag alone.
// Provider integration, verified business credentials, opt-in and dispatch
// safeguards must be implemented and validated before actual delivery is enabled.
// Separate from campaign planning/lifecycle so a future provider adapter does not
// change the campaign/segmentation contract.
const {httpError}=require("../utils/account");
const {developerToolsEnabled}=require("../utils/operationalPolicy");
const {channels}=require("../utils/campaignPolicy");
const providers=Object.freeze({
  whatsapp:Object.freeze({testReady:false,liveReady:false,reason:"WhatsApp provider integration deferred"}),
  email:Object.freeze({testReady:false,liveReady:false,reason:"Email provider integration deferred"}),
});
function deliveryReadiness(campaign){
  const selected=channels(campaign);
  const byChannel=Object.fromEntries(selected.map(channel=>[channel,{...providers[channel]}]));
  return {
    mode:campaign.deliveryMode,
    canPrepare:campaign.status==="draft",
    testReady:selected.length>0&&selected.every(ch=>providers[ch].testReady),
    liveReady:selected.length>0&&selected.every(ch=>providers[ch].liveReady),
    actualDeliveryEnabled:false,
    channels:byChannel,
    note:"Draft, preview dan freeze dapat dibuat untuk campaign live; pengiriman aktual baru aktif setelah integrasi provider, dispatch dan persetujuan penerima terverifikasi."
  };
}
function assertScheduleReady(campaign){
  if(campaign.deliveryMode==="simulation")return;
  if(campaign.deliveryMode==="test")throw httpError(409,"Mode test digunakan untuk pengiriman terkendali, bukan lifecycle campaign pelanggan.");
  // No actual provider/dispatch implementation in Step 7–9. Do not allow
  // flag-only activation or a false impression that a live promo has been sent.
  throw httpError(503,"Campaign live dapat disiapkan, tetapi belum dapat dijadwalkan atau dimulai sampai pengiriman aktual siap.");
}
function automationModes(env=process.env){
  // When live dispatch and all safeguards are implemented, include live here
  // with per-campaign readiness check. Do not touch historical live records now.
  return developerToolsEnabled(env)?["simulation"]:[];
}
module.exports={deliveryReadiness,assertScheduleReady,automationModes};
