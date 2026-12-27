// Dry run by default. Run from backend, with server stopped and DB backed up.
const TARIFFS = [
  ["Blow Rambut",15000,15000],["Kramas + Blow",30000,30000],
  ["Kramas + Catok",60000,60000],["Kepang Rambut",40000,100000],
  ["Hairdo / Penataan Rambut",75000,250000],["Keriting Rambut",200000,500000],
  ["Smoothing",250000,500000],["Smoothing Keratin",400000,800000],
  ["Pewarnaan Rambut",250000,5000000],["Hairmask / Masker Rambut",100000,250000],
  ["Potong Rambut",30000,30000],["Rapikan Alis",15000,15000],
  ["Facial",75000,75000],["Facial Organik",100000,100000],
  ["Eyelash Extension",150000,150000],["Rias Pengantin",500000,500000],
];
const normalized = name=>String(name).normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ").replace(/\s*([+/])\s*/g,"$1");
// Exact normalized mapping. No fuzzy matching, no inserts or deletions.
function plan(rows) {
  const tariffs = new Map(TARIFFS.map(([name,min,max])=>[normalized(name),{name,min,max}]));
  const found=new Set(), updates=[], skipped=[], duplicates=[];
  for(const row of rows) {
    const key=normalized(row.service_name), tariff=tariffs.get(key);
    if(tariff) {
      if(found.has(key))duplicates.push(tariff.name);
      found.add(key);
    }
    if(row.price_max!=null){skipped.push(row.service_name);continue;}
    updates.push({id:row.id,name:row.service_name,min:tariff?.min??row.price,max:tariff?.max??row.price});
  }
  return {updates,skipped,missing:[...tariffs].filter(([key])=>!found.has(key)).map(([,t])=>t.name),duplicates};
}
module.exports={TARIFFS,plan};
if(require.main===module){
  require("dotenv").config({quiet:true});
  const sequelize=require("../src/config/database");
  const {DataTypes}=require("sequelize");
  const apply=process.argv.includes("--apply");
  async function run(){
    const qi=sequelize.getQueryInterface();
    const schema=await qi.describeTable("services");
    if(!schema.id||!schema.service_name||!schema.price)throw Error("Schema services tidak sesuai.");
    const exists=!!schema.price_max;
    if(exists&&!/^DECIMAL\(15,\s*2\)$/i.test(String(schema.price_max.type)))throw Error("Kolom price_max tidak sesuai DECIMAL(15,2).");
    async function rows(transaction,hasColumn=exists){
      return sequelize.query("SELECT id,service_name,price,"+(hasColumn?"price_max":"NULL AS price_max")+" FROM services ORDER BY id"+(transaction?" FOR UPDATE":""),{type:"SELECT",transaction});
    }
    function check(p){
      if(p.duplicates.length)throw Error("Nama layanan ambigu: "+p.duplicates.join(", "));
      if(p.updates.length&&p.missing.length)throw Error("Nama tarif client tidak ditemukan: "+p.missing.join(", ")+". Cocokkan nama layanan dahulu; tidak ada harga diubah.");
    }
    const current=await rows(), p=plan(current);
    console.table(p.updates.map(({name,min,max})=>({layanan:name,minimum:min,maksimum:max})));
    console.log("Tarif sudah diinisialisasi (dilewati):",p.skipped.length);
    if(p.missing.length)console.log("Nama tarif tidak ditemukan:",p.missing.join(", "));
    check(p);
    if(!apply){console.log("DRY RUN: tidak ada perubahan database.");return;}
    if(!exists)await qi.addColumn("services","price_max",{type:DataTypes.DECIMAL(15,2),allowNull:true,defaultValue:null});
    // MySQL DDL is not transactional, but every tariff write is atomic.
    // If the transaction fails, NULL rows can safely be retried.
    await sequelize.transaction(async transaction=>{
      const fresh=plan(await rows(transaction,true));check(fresh);
      for(const {id,min,max} of fresh.updates){
        await sequelize.query("UPDATE services SET price=:min, price_max=:max WHERE id=:id AND price_max IS NULL",{replacements:{id,min,max},transaction});
      }
      console.log("Tarif diinisialisasi:",fresh.updates.length);
    });
    console.log("SERVICE PRICE SCHEMA READY. Transaksi, riwayat, campaign dan pelanggan tidak diubah.");
  }
  run().catch(e=>{console.error("SERVICE PRICE MIGRATION FAILED:",e.message);process.exitCode=1;}).finally(()=>sequelize.close());
}
