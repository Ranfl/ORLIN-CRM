// Read-only provider preflight. No campaign, contact, webhook or message is created.
// Never print credentials, account details, provider errors, or HTTP request objects.
const path=require("node:path");
const axios=require("axios");
const {contactKey,secret}=require("../src/utils/liveDeliveryPolicy");
const {email}=require("../src/utils/coreValidation");
const hasText=v=>typeof v==="string"&&v.trim().length>0;
const folderId=v=>/^[1-9]\d{0,9}$/.test(String(v??""));
const ok=message=>({ok:true,message});
const fail=message=>({ok:false,message});
const client=()=>axios.create({timeout:15000,maxRedirects:0,validateStatus:()=>true,maxContentLength:1024*1024});
const brevo=(http,env,url)=>http.get("https://api.brevo.com/v3"+url,{headers:{"api-key":env.BREVO_API_KEY}});
const safeResultCode=r=>Number.isInteger(r?.status)?String(r.status):"unknown";
const senderAddress=value=>{try{return email(value)?.toLowerCase()||null;}catch{return null;}};
async function checkFonnte({env=process.env,http=client()}={}){
  const number=contactKey({whatsapp:env.FONNTE_DEVICE_NUMBER},"whatsapp");
  if(!hasText(env.FONNTE_TOKEN)||!number)return [fail("Fonnte: isi device token dan nomor device yang valid.")];
  try{
    const r=await http.post("https://api.fonnte.com/device",null,{headers:{Authorization:env.FONNTE_TOKEN}});
    if(r.status!==200||r.data?.status!==true)return [fail("Fonnte: profil device tidak terverifikasi (HTTP "+safeResultCode(r)+"). Periksa device token.")];
    const data=r.data;
    const matched=contactKey({whatsapp:String(data.device??"")},"whatsapp")===number;
    const quota=typeof data.quota==="number"||typeof data.quota==="string"&&data.quota.trim()!==""?Number(data.quota):NaN;
    return [
      matched?ok("Fonnte: token sesuai dengan nomor device."):fail("Fonnte: nomor device di .env berbeda dari profil token."),
      data.device_status==="connect"?ok("Fonnte: perangkat terhubung."):fail("Fonnte: perangkat belum terhubung."),
      Number.isFinite(quota)&&quota>0?ok("Fonnte: kuota tersedia."):fail("Fonnte: kuota habis atau belum dapat dipastikan; periksa paket di dashboard.")
    ];
  }catch{return [fail("Fonnte: koneksi API gagal. Periksa jaringan dan token di lokal.")];}
}
async function checkBrevo({env=process.env,http=client()}={}){
  if(!hasText(env.BREVO_API_KEY))return [fail("Brevo: isi API key.")];
  const results=[];
  const sender=senderAddress(env.BREVO_SENDER_EMAIL);
  if(!sender||!hasText(env.BREVO_SENDER_NAME))results.push(fail("Brevo: isi sender email dan nama pengirim yang valid."));
  else{
    try{
      const r=await brevo(http,env,"/senders");
      if(r.status!==200||!Array.isArray(r.data?.senders))results.push(fail("Brevo: akses sender tidak terverifikasi (HTTP "+safeResultCode(r)+")."));
      else results.push(r.data.senders.some(s=>s.active===true&&senderAddress(s.email)===sender)?ok("Brevo: sender terdaftar dan aktif."):fail("Brevo: sender email belum aktif atau tidak ditemukan."));
    }catch{results.push(fail("Brevo: koneksi API sender gagal."));}
  }
  if(!folderId(env.BREVO_FOLDER_ID))results.push(fail("Brevo: isi folder ID numerik. Jalankan --brevo-folders untuk melihat ID."));
  else{
    try{
      const r=await brevo(http,env,"/contacts/folders/"+env.BREVO_FOLDER_ID);
      results.push(r.status===200&&String(r.data?.id)===String(env.BREVO_FOLDER_ID)?ok("Brevo: folder kontak terverifikasi."):fail("Brevo: akses folder tidak terverifikasi (HTTP "+safeResultCode(r)+")."));
    }catch{results.push(fail("Brevo: koneksi API folder gagal."));}
  }
  return results;
}
async function listBrevoFolders({env=process.env,http=client()}={}){
  if(!hasText(env.BREVO_API_KEY))return {ok:false,message:"Brevo: isi API key."};
  try{
    const folders=[];
    for(let offset=0;offset<500;offset+=50){
      const r=await brevo(http,env,"/contacts/folders?limit=50&offset="+offset);
      if(r.status!==200||!Array.isArray(r.data?.folders))return {ok:false,message:"Brevo: daftar folder tidak terverifikasi (HTTP "+safeResultCode(r)+")."};
      for(const f of r.data.folders){
        if(folderId(f.id)&&typeof f.name==="string")folders.push({id:String(f.id),name:f.name.replace(/[\u0000-\u001f\u007f-\u009f]/g," ").slice(0,100)});
      }
      if(r.data.folders.length<50||Number.isSafeInteger(r.data.count)&&offset+r.data.folders.length>=r.data.count)return {ok:true,folders};
    }
    return {ok:false,message:"Brevo: terlalu banyak folder. Cari ID dari dashboard."};
  }catch{return {ok:false,message:"Brevo: koneksi API daftar folder gagal."};}
}
function checkLocal(env,mode){
  const results=[];
  results.push(env.CRM_SCHEDULER_ENABLED==="true"?ok("Scheduler dikonfigurasi aktif."):fail("CRM_SCHEDULER_ENABLED belum true."));
  results.push(env.CRM_LIVE_DELIVERY_ENABLED==="false"?ok("Gate pengiriman aktual masih OFF."):fail("Untuk setup awal, set CRM_LIVE_DELIVERY_ENABLED=false dan restart backend."));
  if(mode!=="--brevo")results.push(secret(env.FONNTE_WEBHOOK_SECRET)?ok("Format secret Fonnte valid."):fail("Isi FONNTE_WEBHOOK_SECRET dengan 64 karakter hex."));
  if(mode!=="--fonnte")results.push(secret(env.BREVO_WEBHOOK_SECRET)?ok("Format secret Brevo valid."):fail("Isi BREVO_WEBHOOK_SECRET dengan 64 karakter hex."));
  if(secret(env.FONNTE_WEBHOOK_SECRET)&&secret(env.BREVO_WEBHOOK_SECRET)&&env.FONNTE_WEBHOOK_SECRET.toLowerCase()===env.BREVO_WEBHOOK_SECRET.toLowerCase())results.push(fail("Gunakan dua secret webhook yang berbeda."));
  return results;
}
async function main(){
  require("dotenv").config({path:path.resolve(__dirname,"../.env"),quiet:true});
  const args=process.argv.slice(2), mode=args[0]||"--all";
  if(args.length>1||!["--all","--fonnte","--brevo","--brevo-folders"].includes(mode)){
    console.error("Usage: node scripts/check-live-providers.js [--all|--fonnte|--brevo|--brevo-folders]");process.exitCode=1;return;
  }
  if(mode==="--brevo-folders"){
    const result=await listBrevoFolders();
    if(!result.ok){console.error(result.message);process.exitCode=1;return;}
    console.log("ID folder Brevo (tidak menampilkan kontak atau token):");
    for(const f of result.folders)console.log(f.id+" | "+f.name);
    if(!result.folders.length)console.log("Belum ada folder. Buat folder ORLIN CRM di dashboard.");
    return;
  }
  const results=checkLocal(process.env,mode);
  if(mode!=="--brevo")results.push(...await checkFonnte());
  if(mode!=="--fonnte")results.push(...await checkBrevo());
  for(const r of results)console.log((r.ok?"[OK] ":"[CHECK] ")+r.message);
  console.log("Tidak ada pesan dikirim. Validasi ini tidak membuktikan webhook atau delivery aktual.");
  if(results.some(r=>!r.ok))process.exitCode=1;
}
if(require.main===module)main().catch(()=>{console.error("Preflight gagal. Periksa konfigurasi tanpa membagikan token.");process.exitCode=1;});
module.exports={checkFonnte,checkBrevo,listBrevoFolders,checkLocal};
