const { randomUUID }=require("node:crypto");
const { QueryTypes }=require("sequelize");
const sequelize=require("../config/database");
const { formatWib }=require("../utils/businessDate");
const { httpError }=require("../utils/account");
const { dailyLimit,nextQuota }=require("../utils/advisorPolicy");
const keyFor=userId=>"advisor.quota."+String(userId);
async function readState(userId,transaction){
  const key=keyFor(userId);
  await sequelize.query("INSERT INTO settings(setting_key,setting_value,description) VALUES (:key,'{}','Internal advisor quota') ON DUPLICATE KEY UPDATE setting_key=setting_key",{replacements:{key},transaction});
  const [row]=await sequelize.query("SELECT setting_value AS value FROM settings WHERE setting_key=:key FOR UPDATE",{replacements:{key},type:QueryTypes.SELECT,transaction,logging:false});
  try { const state=JSON.parse(row.value); if(!state||Array.isArray(state)||typeof state!=="object")throw Error(); return state; }
  catch{throw httpError(503,"Status kuota AI tidak valid.");}
}
async function writeState(userId,state,transaction){
  await sequelize.query("UPDATE settings SET setting_value=:value WHERE setting_key=:key",{replacements:{key:keyFor(userId),value:JSON.stringify(state)},transaction,logging:false});
}
async function reserve(userId,role){
  const limit=dailyLimit(role);
  return sequelize.transaction(async transaction=>{
    const now=Date.now(), token=randomUUID();
    const state=nextQuota(await readState(userId,transaction),{day:formatWib(new Date(now)),now,token,limit});
    await writeState(userId,state,transaction);
    return token;
  });
}
async function confirmLease(userId,token,transaction){
  const state=await readState(userId,transaction);
  if(state.lease!==token||state.expiresAt<=Date.now())throw httpError(409,"Permintaan AI kedaluwarsa. Silakan coba kembali.");
}
async function release(userId,token){
  return sequelize.transaction(async transaction=>{
    const state=await readState(userId,transaction);
    if(state.lease===token){delete state.lease;delete state.expiresAt;await writeState(userId,state,transaction);}
  });
}
module.exports={reserve,confirmLease,release};
