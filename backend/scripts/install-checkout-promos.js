// Additive and rerunnable. Run with servers stopped after backup; never sync({alter:true}).
require("dotenv").config({quiet:true});
const sequelize=require("../src/config/database");
const {DataTypes}=require("sequelize");
const apply=process.argv.includes("--apply");
const specs={
  campaigns:{
    checkout_offer:{type:DataTypes.JSON,allowNull:true},
    checkout_approved_at:{type:DataTypes.DATE(3),allowNull:true},
    checkout_revoked_at:{type:DataTypes.DATE(3),allowNull:true},
  },
  transactions:{
    other_fee:{type:DataTypes.DECIMAL(15,2),allowNull:false,defaultValue:0},
    promotion_discount:{type:DataTypes.DECIMAL(15,2),allowNull:false,defaultValue:0},
    promo_campaign_id:{type:DataTypes.BIGINT.UNSIGNED,allowNull:true},
    promotion_snapshot:{type:DataTypes.JSON,allowNull:true},
  },
};
async function run(){
  const qi=sequelize.getQueryInterface();
  // Preflight every table and existing column before any ALTER.
  const schema={};
  for(const [table,columns] of Object.entries(specs)){
    const actual=await qi.describeTable(table); schema[table]=actual;
    if(!actual.id||!actual.status)throw new Error("Hardening schema not ready: "+table);
    for(const [name,spec] of Object.entries(columns)){
      if(!actual[name])continue;
      const type=String(actual[name].type).toUpperCase().replace(/\s/g,"");
      const expected=name.endsWith("_at")?"DATETIME(3)":spec.type===DataTypes.JSON?"JSON":spec.type.toSql().toUpperCase().replace(/\s/g,"");
      // MariaDB reports JSON as LONGTEXT. Existing column must also have correct nullability.
      if(!(type===expected||expected==="JSON"&&type==="LONGTEXT"||expected==="BIGINTUNSIGNED"&&/^BIGINT(?:\(20\))?UNSIGNED$/.test(type))||actual[name].allowNull!==spec.allowNull)
        throw new Error("Existing column mismatch: "+table+"."+name+" ("+type+")");
    }
  }
  if(!/^BIGINT(?:\(20\))?UNSIGNED$/i.test(String(schema.campaigns.id.type).replace(/\s/g,"")))throw new Error("Campaign ID type mismatch: expected BIGINT UNSIGNED");
  const indexes=await qi.showIndex("transactions");
  const idx=indexes.find(i=>i.name==="idx_tx_checkout_usage");
  if(idx&&idx.fields.map(f=>f.attribute).join(",")!=="promo_campaign_id,customer_id,status")throw new Error("Index name conflict: idx_tx_checkout_usage");
  // Sequelize describeTable on MySQL doesn't expose all FK names; read metadata without printing business rows.
  const refs=await qi.getForeignKeyReferencesForTable("transactions");
  const fk=refs.find(r=>r.columnName==="promo_campaign_id");
  if(fk&&(fk.referencedTableName!=="campaigns"||fk.referencedColumnName!=="id"))throw new Error("Foreign key mismatch: promo_campaign_id");
  if(!fk&&refs.some(r=>r.constraintName==="fk_transactions_promo_campaign"))throw new Error("Foreign key name conflict: fk_transactions_promo_campaign");
  for(const [table,columns] of Object.entries(specs))for(const [name,spec] of Object.entries(columns)){
    if(schema[table][name])continue;
    console.log((apply?"ADD ":"WOULD ADD ")+table+"."+name);
    if(apply)await qi.addColumn(table,name,spec);
  }
  if(!idx){
    console.log((apply?"ADD ":"WOULD ADD ")+"index idx_tx_checkout_usage");
    if(apply)await qi.addIndex("transactions",["promo_campaign_id","customer_id","status"],{name:"idx_tx_checkout_usage"});
  }
  if(!fk){
    console.log((apply?"ADD ":"WOULD ADD ")+"foreign key fk_transactions_promo_campaign");
    if(apply)await qi.addConstraint("transactions",{fields:["promo_campaign_id"],type:"foreign key",name:"fk_transactions_promo_campaign",references:{table:"campaigns",field:"id"},onDelete:"RESTRICT",onUpdate:"CASCADE"});
  }
  console.log(apply?"CHECKOUT SCHEMA READY. No transaction data rewritten.":"Dry run only. Repeat with --apply after backup.");
}
run().catch(e=>{console.error("CHECKOUT MIGRATION FAILED:",e.message);process.exitCode=1;}).finally(()=>sequelize.close());
