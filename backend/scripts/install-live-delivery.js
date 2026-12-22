// Additive, rerunnable migration. Stop backend, back up DB first. No historical data rewritten.
require("dotenv").config({quiet:true});
const sequelize=require("../src/config/database");
const {DataTypes}=require("sequelize");
const {STATES}=require("../src/utils/liveDeliveryPolicy");
const apply=process.argv.includes("--apply");
async function run(){
  const qi=sequelize.getQueryInterface();
  const specs={customers:["whatsapp_consent_at","email_consent_at"],campaigns:["live_authorized_at"],campaign_delivery_logs:["claimed_at"]};
  const schemas={};
  for(const [table,cols] of Object.entries(specs)){
    const schema=schemas[table]=await qi.describeTable(table);
    if(!schema.id)throw Error("Missing id: "+table);
    for(const name of cols)if(schema[name]&&(!/^DATETIME\(3\)$/i.test(schema[name].type)||!schema[name].allowNull))throw Error("Column mismatch: "+table+"."+name);
  }
  const status=schemas.campaign_delivery_logs.status;
  const previous=["pending","simulated","sent","failed"];
  const actual=String(status?.type||"").toLowerCase().match(/'([^']+)'/g)?.map(x=>x.slice(1,-1));
  if(!actual||!(JSON.stringify(actual)===JSON.stringify(previous)||JSON.stringify(actual)===JSON.stringify(STATES))||status.allowNull)throw Error("Unexpected delivery status enum; stop and inspect.");
  const indexes=await qi.showIndex("campaign_delivery_logs");
  const idx=indexes.find(i=>i.name==="idx_live_dispatch");
  if(idx&&idx.fields.map(x=>x.attribute).join(",")!=="campaign_id,status,channel")throw Error("Index conflict");
  for(const [table,cols] of Object.entries(specs))for(const name of cols)if(!schemas[table][name]){
    console.log((apply?"ADD ":"WOULD ADD ")+table+"."+name);
    if(apply)await qi.addColumn(table,name,{type:DataTypes.DATE(3),allowNull:true});
  }
  if(actual.length!==STATES.length){
    console.log((apply?"EXTEND ":"WOULD EXTEND ")+"delivery status enum");
    if(apply)await qi.changeColumn("campaign_delivery_logs","status",{type:DataTypes.ENUM(...STATES),allowNull:false,defaultValue:"pending"});
  }
  if(!idx){console.log((apply?"ADD ":"WOULD ADD ")+"idx_live_dispatch");if(apply)await qi.addIndex("campaign_delivery_logs",["campaign_id","status","channel"],{name:"idx_live_dispatch"});}
  console.log(apply?"LIVE DELIVERY SCHEMA READY. No historical rows rewritten.":"Dry run only. Repeat with --apply after backup.");
}
run().catch(e=>{console.error("LIVE SCHEMA FAILED:",e.message);process.exitCode=1;}).finally(()=>sequelize.close());
