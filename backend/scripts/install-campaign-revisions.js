// Additive schema upgrade. Stop backend and back up database before --apply.
require("dotenv").config({quiet:true});
const sequelize=require("../src/config/database");
const {DataTypes}=require("sequelize");
const apply=process.argv.includes("--apply");
const specs={
  campaign_policy_version:{type:DataTypes.TINYINT.UNSIGNED,allowNull:true},
  deleted_at:{type:DataTypes.DATE(3),allowNull:true},
  voucher_code:{type:DataTypes.STRING(32),allowNull:true},
  email_image_key:{type:DataTypes.STRING(48),allowNull:true},
  email_image_data:{type:DataTypes.BLOB("medium"),allowNull:true}
};
const types=["discount","cashback","voucher","bundling","other","none"];
async function run(){
  const qi=sequelize.getQueryInterface(),schema=await qi.describeTable("campaigns");
  for(const field of ["id","checkout_offer","checkout_approved_at","checkout_revoked_at","live_authorized_at"])if(!schema[field])throw Error("Install checkout/live delivery schema first: "+field);
  const actual=[...String(schema.promotion_type?.type).matchAll(/'([^']+)'/g)].map(m=>m[1]);
  if(actual.join(",")!==types.slice(0,-1).join(",")&&actual.join(",")!==types.join(","))throw Error("Unexpected promotion_type enum; stop and inspect.");
  const indexes=await qi.showIndex("campaigns");
  const indexSpecs=[["uq_campaign_voucher_code","voucher_code"],["uq_campaign_email_image_key","email_image_key"]];
  for(const [name,column] of indexSpecs){
    const existing=indexes.find(i=>i.name===name);
    if(existing&&(!existing.unique||existing.fields.map(f=>f.attribute).join(",")!==column))throw Error("Index conflict: "+name);
  }
  for(const [name,spec] of Object.entries(specs)){
    if(!schema[name])continue;
    const actual=String(schema[name].type).toUpperCase().replace(/\s/g,"").replace(/^TINYINT\(\d+\)/,"TINYINT");
    const expected=spec.type.toSql().toUpperCase().replace(/\s/g,"");
    const typeMatches =
      name === "deleted_at"
        ? /^DATETIME(?:\([0-6]\))?$/.test(actual)
        : actual === expected;

    if (!typeMatches || !schema[name].allowNull) {
      throw Error(
        `Existing column mismatch: ${name} (actual: ${actual}, expected: ${expected})`,
      );
    }
  }
  if(!actual.includes("none")){
    console.log((apply?"ADD ":"WOULD ADD ")+"promotion_type: none");
    if(apply)await qi.changeColumn("campaigns","promotion_type",{type:DataTypes.ENUM(...types),allowNull:false,defaultValue:"other"});
  }
  for(const [name,spec] of Object.entries(specs))if(!schema[name]){
    console.log((apply?"ADD ":"WOULD ADD ")+"campaigns."+name);
    if(apply)await qi.addColumn("campaigns",name,spec);
  }
  for(const [name,column] of indexSpecs)if(!indexes.some(i=>i.name===name)){
    console.log((apply?"ADD ":"WOULD ADD ")+"index "+name);
    if(apply)await qi.addIndex("campaigns",[column],{name,unique:true});
  }
  console.log(apply?"CAMPAIGN SCHEMA READY. Historical records unchanged.":"Dry run only. Back up DB before --apply.");
}
run().catch(e=>{console.error("CAMPAIGN MIGRATION FAILED:",e.message);process.exitCode=1;}).finally(()=>sequelize.close());
