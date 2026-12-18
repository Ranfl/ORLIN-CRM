require("dotenv").config();
const mysql=require("mysql2/promise");
async function main(){
  let db;
  try{
    if(!process.env.DB_NAME||!process.env.DB_HOST||!process.env.DB_USER)throw new Error("DB env incomplete.");
    db=await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,connectTimeout:10000});
    const [m]=await db.execute("SELECT version FROM schema_migrations WHERE version IN ('001_auth_sessions','002_data_integrity','003_core_crm_analysis_metadata','004_campaign_lifecycle_timestamps')");
    if(m.length!==4)throw new Error("Migrations 001-004 must be applied first.");
    for(const [table,cols] of [["settings",["setting_key"]],["notifications",["user_id","dedupe_key"]],["campaign_targets",["campaign_id","customer_id"]]]){
      const [rows]=await db.execute("SELECT INDEX_NAME, COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND NON_UNIQUE=0 ORDER BY INDEX_NAME,SEQ_IN_INDEX",[table]);
      const groups={};for(const r of rows)(groups[r.INDEX_NAME]??=[]).push(r.COLUMN_NAME);
      if(!Object.values(groups).some(x=>JSON.stringify(x)===JSON.stringify(cols)))throw new Error("Unique index missing: "+table+" "+cols.join(","));
    }
    console.log("STEP 7-9 SCHEMA CHECK OK. No database changes.");
  }catch(e){console.error("CHECK FAILED:",e.code||e.message);process.exitCode=1;}
  finally{if(db)await db.end();}
}
main();
