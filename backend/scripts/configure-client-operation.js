"use strict";
const fs=require("node:fs");
const path=require("node:path");
const FLAGS=Object.freeze({
  CRM_SCHEDULER_ENABLED:"true",
  CRM_AUTO_INSIGHTS_ENABLED:"true",
  CRM_DEV_TOOLS_ENABLED:"false",
});
function configure(text){
  const eol=text.includes("\r\n")?"\r\n":"\n";
  const lines=text.split(/\r?\n/).filter(line=>{
    if(line==="# ORLIN client operation")return false;
    const match=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z_0-9]*)\s*=/);
    return !match||!Object.hasOwn(FLAGS,match[1]);
  });
  while(lines.at(-1)==="")lines.pop();
  return [...lines,"", "# ORLIN client operation",...Object.entries(FLAGS).map(([k,v])=>k+"="+v),""].join(eol);
}
function main(){
  const args=process.argv.slice(2);
  if(args.some(x=>x!=="--apply"))throw new Error("Gunakan --apply untuk menyimpan perubahan.");
  const file=path.resolve(__dirname,"..",".env");
  const old=fs.readFileSync(file,"utf8");
  const next=configure(old);
  for(const [key,value] of Object.entries(FLAGS))console.log(key+"="+value);
  if(!args.includes("--apply"))return console.log("Dry run. Jalankan ulang dengan --apply untuk mengaktifkan.");
  if(old===next)return console.log("Konfigurasi sudah sesuai.");
  const tmp=file+".client-operation-"+process.pid;
  try{
    fs.writeFileSync(tmp,next,{flag:"wx",mode:fs.statSync(file).mode&0o777});
    if(fs.readFileSync(file,"utf8")!==old)throw new Error(".env berubah. Jalankan ulang.");
    fs.renameSync(tmp,file);
  }finally{
    if(fs.existsSync(tmp))fs.unlinkSync(tmp);
  }
  console.log("Konfigurasi tersimpan. Restart backend.");
}
if(require.main===module)main();
module.exports={configure,FLAGS};
