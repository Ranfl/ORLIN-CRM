const {httpError}=require("../utils/account");
const {developerToolsEnabled}=require("../utils/operationalPolicy");
const {channels}=require("../utils/campaignPolicy");
const {settings}=require("../utils/liveDeliveryPolicy");
function deliveryReadiness(campaign,env=process.env){
  const cfg=settings(env),selected=channels(campaign);
  if(campaign.emailImageKey&&!require("../utils/campaignImage").publicOrigin(env))cfg.email=false;
  const byChannel=Object.fromEntries(selected.map(channel=>[channel,{
    testReady:false,liveReady:cfg[channel]===true,
    reason:cfg[channel]?"Konfigurasi tersedia; kredensial dan pengiriman diperiksa saat dispatch.":"Aktifkan scheduler, izin pengiriman aktual dan konfigurasi provider."
  }]));
  const liveReady=campaign.deliveryMode==="live"&&selected.length>0&&selected.every(ch=>cfg[ch]);
  return {mode:campaign.deliveryMode,canPrepare:campaign.status==="draft",testReady:false,liveReady,actualDeliveryEnabled:liveReady,channels:byChannel,
    note:"Hanya pelanggan yang menyetujui promo dan memiliki kontak unik yang dapat dikirim. Diterima provider bukan bukti pesan diterima pelanggan."};
}
function assertScheduleReady(campaign){
  if(campaign.deliveryMode==="simulation")return;
  if(campaign.deliveryMode==="test")throw httpError(409,"Campaign pengujian tidak dapat dijadwalkan.");
  if(!deliveryReadiness(campaign).liveReady)throw httpError(503,"Pengiriman belum siap. Hubungi administrator sistem untuk menyiapkan provider dan scheduler.");
}
function automationModes(env=process.env){
  const cfg=settings(env);
  return [...(developerToolsEnabled(env)?["simulation"]:[]),...(env.CRM_SCHEDULER_ENABLED==="true"?["live"]:[])];
}
module.exports={deliveryReadiness,assertScheduleReady,automationModes};
