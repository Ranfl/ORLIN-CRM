const {httpError}=require("./account");
const {randomBytes}=require("node:crypto");
const MAX_BYTES=1024*1024;
const imageKey=()=>randomBytes(24).toString("hex");
function publicOrigin(env=process.env){
  // The webhook registration and image URL use the same public origin. Never trust Host.
  try{
    const u=new URL(env.CRM_PUBLIC_ORIGIN||"");
    if(u.protocol==="https:"&&!u.username&&!u.password&&u.pathname==="/"&&!u.search&&!u.hash)return u.origin;
  }catch{}
  return null;
}
// Accept only a bounded canonical JPEG, as produced by the browser's canvas encoder.
function imageData(value){
  if(value===null)return null;
  if(typeof value!=="string"||value.length>Math.ceil(MAX_BYTES/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw httpError(400,"Foto harus berupa JPEG maksimal 1 MB setelah kompresi.");
  const bytes=Buffer.from(value,"base64");
  if(bytes.length>MAX_BYTES||bytes.length<16||bytes.toString("base64")!==value||bytes.readUInt16BE(0)!==0xffd8||bytes.readUInt16BE(bytes.length-2)!==0xffd9)throw httpError(400,"Foto JPEG tidak valid.");
  let p=2,dimensions=false;
  while(p<bytes.length-2){
    if(bytes[p++]!==255)break;
    while(bytes[p]===255)p++;
    const marker=bytes[p++];
    if(marker===0xda)break;
    if(p+2>bytes.length)break;
    const size=bytes.readUInt16BE(p);
    if(size<2||p+size>bytes.length)break;
    if([0xc0,0xc1,0xc2].includes(marker)&&size>=8){
      const h=bytes.readUInt16BE(p+3),w=bytes.readUInt16BE(p+5);
      if(!w||!h||w>1600||h>1600)throw httpError(400,"Dimensi foto maksimal 1600 piksel.");
      dimensions=true;
    }
    p+=size;
  }
  if(!dimensions)throw httpError(400,"Foto JPEG tidak valid.");
  return bytes;
}
function imageUrl(key,env=process.env){
  if(!key)return null;
  const origin=publicOrigin(env);
  if(!origin||!/^[a-f0-9]{48}$/.test(key))throw httpError(503,"Foto email memerlukan URL publik HTTPS yang valid.");
  return origin+"/api/public/campaign-images/"+key;
}
module.exports={imageData,imageKey,imageUrl,publicOrigin};
