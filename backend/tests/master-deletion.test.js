const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { ForeignKeyConstraintError } = require("sequelize");

const expected = [
  ["transactions","customer_id","customers"],
  ["campaign_targets","customer_id","customers"],
  ["campaign_delivery_logs","customer_id","customers"],
  ["rfm_results","customer_id","customers"],
  ["cluster_results","customer_id","customers"],
  ["transaction_details","service_id","services"],
];
let scenario, queries, commits, rollbacks, writes;
const refs = () => expected.map(([childTable,childColumn,parentTable], i) => ({
  childSchema:"test", childTable,childColumn,parentTable,parentColumn:"id",
  constraintName:"fk_"+i, columnCount:1, deleteRule:scenario.cascade===childTable?"CASCADE":"RESTRICT", updateRule:"CASCADE",
})).filter(row => scenario.missingFK !== row.childTable);
const fakeDb = {
  async transaction(options, fn) {
    assert.equal(options.isolationLevel,"READ COMMITTED");
    const tx = { id:"test-tx" };
    try { const result=await fn(tx); commits++; return result; }
    catch(e) { rollbacks++; writes=[]; throw e; }
  },
  async query(sql, opts) {
    assert.equal(opts.transaction.id,"test-tx");
    queries.push([sql,opts.replacements]);
    if (sql.includes("FOR UPDATE")) return scenario.missing?[]:[{id:42,entityCode:"TEST-42"}];
    if (sql.includes("@@SESSION.foreign_key_checks")) return [{dbName:"test",fkChecks:scenario.fkDisabled?0:1}];
    if (sql.includes("information_schema.KEY_COLUMN_USAGE")) return refs();
    if (sql.includes("information_schema.TABLES")) {
      const tables = [...new Set(["customers","services","transaction_revisions","master_deletion_audits",...expected.map(r=>r[0])])];
      return tables.filter(table=>!(scenario.noAudit&&table==="master_deletion_audits")).map(tableName=>({tableName,engine:"InnoDB"}));
    }
    if(sql.includes("information_schema.COLUMNS")) return [{COLUMN_NAME:"checkout_offer"}];
    if(sql.includes("checkout_offer")){
      assert.match(sql,/bundleItems/);
      return scenario.bundle?[{linked:1}]:[];
    }
    if (sql.includes("LIMIT 0")) return [];
    if (sql.includes("JSON_CONTAINS")) {
      assert.match(sql, /before_data/); assert.match(sql, /after_data/);
      assert.equal(opts.replacements.stringId,'"42"');
      assert.equal(opts.replacements.numericId,"42");
      assert.match(sql, scenario.kind==="service"?/\$\.items\[\*\]\.serviceId/:/\$\.customerId/);
      return scenario.revision?[{linked:1}]:[];
    }
    if (sql.startsWith("SELECT 1 AS linked")) return sql.includes("`"+scenario.link+"`")?[{linked:1}]:[];
    if (sql.includes("INSERT INTO master_deletion_audits")) {
      if (scenario.auditFailure) throw Error("audit unavailable");
      assert.equal(opts.replacements.actor,"7");
      assert.equal(opts.replacements.id,42);
      assert.equal(opts.replacements.kind,scenario.kind);
      writes.push("audit"); return [];
    }
    if (sql.startsWith("DELETE FROM")) {
      if (scenario.fkRace) throw new ForeignKeyConstraintError({message:"Referenced row"});
      writes.push("delete"); return [];
    }
    throw Error("Unexpected query: "+sql);
  },
};
const stub = (rel, exports) => {
  const id = require.resolve(rel);
  require.cache[id] = {id,filename:id,loaded:true,exports};
};
stub("../src/config/database", fakeDb);
stub("../src/middleware/auth.middleware", {
  authenticate(req,res,next) {
    const role=req.get("x-test-role");
    if (!role) return res.status(401).json({success:false});
    req.user={id:"7",role};next();
  },
  authorize: role => (req,res,next) => req.user.role===role?next():res.status(403).json({success:false}),
});
const oldHandler = (_req,res) => res.json({success:true,mode:"old"});
for (const [kind,cap] of [["customer","Customer"],["service","Service"]]) {
  const names=["get"+cap+"s","get"+cap+"ById","create"+cap,"update"+cap,"deactivate"+cap,"reactivate"+cap];
  if(kind==="customer")names.push("setMarketingConsent");
  stub("../src/controllers/"+kind+".controller", Object.fromEntries(names.map(n=>[n,oldHandler])));
}
const app=express();
app.use("/api/customers", require("../src/routes/customer.routes"));
app.use("/api/services", require("../src/routes/service.routes"));
app.use((error,req,res,next) => res.status(error.status||500).json({success:false,message:error.message}));
let server, origin;
test.before(async()=>{
  server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s));});
  origin="http://127.0.0.1:"+server.address().port;
});
test.after(()=>new Promise(resolve=>server.close(resolve)));
function reset(options={}) { scenario={kind:"customer",...options};queries=[];commits=0;rollbacks=0;writes=[]; }
async function hit(kind="customer", role="owner", id="42", suffix="/permanent") {
  const result=await fetch(origin+"/api/"+(kind==="customer"?"customers":"services")+"/"+id+suffix,{
    method:"DELETE",headers:role?{"x-test-role":role}:{},
  });
  return {status:result.status,body:await result.json()};
}
test("owner deletes unused customers and services, audit + deletion commit atomically", async()=>{
  for (const kind of ["customer","service"]) {
    reset({kind});
    const result=await hit(kind);
    assert.equal(result.status,200);assert.equal(result.body.data.id,"42");
    assert.deepEqual(writes,["audit","delete"]);assert.equal(commits,1);
    assert.match(queries[0][0],/FOR UPDATE/);
  }
});
test("staff, anonymous, invalid ID cannot run any delete query",async()=>{
  reset();
  assert.equal((await hit("customer","staff")).status,403);
  assert.equal((await hit("service",null)).status,401);
  assert.equal((await hit("customer","owner","0")).status,400);
  assert.equal((await hit("service","owner","9007199254740992")).status,400);
  assert.equal(queries.length,0);
});
test("existing deactivation stays on original endpoint",async()=>{
  reset();
  for (const kind of ["customer","service"]) assert.equal((await hit(kind,"owner","42","")).body.mode,"old");
  assert.equal(queries.length,0);
});
test("404 when missing; no audit or deletion",async()=>{
  reset({missing:true});assert.equal((await hit()).status,404);assert.equal(rollbacks,1);assert.deepEqual(writes,[]);
});
test("every known direct customer/service relationship blocks with 409",async()=>{
  for (const [child,,parent] of expected) {
    const kind=parent==="customers"?"customer":"service";
    reset({kind,link:child});
    const result=await hit(kind);
    assert.equal(result.status,409,child);
    assert.equal(result.body.code,"MASTER_HAS_HISTORY");
    assert.equal(rollbacks,1);assert.deepEqual(writes,[]);
  }
});
test("old and new transaction snapshots checked for both master types",async()=>{
  for (const kind of ["customer","service"]) {
    reset({kind,revision:true});assert.equal((await hit(kind)).status,409);assert.deepEqual(writes,[]);
  }
});
test("unready FK/audit schema, disabled checks, missing FK: fail closed",async()=>{
  for (const options of [{cascade:"rfm_results"},{noAudit:true},{missingFK:"transactions"},{fkDisabled:true}]) {
    reset(options);const result=await hit();assert.equal(result.status,503);assert.equal(result.body.code,"MASTER_DELETE_UNAVAILABLE");
    assert.equal(rollbacks,1);assert.deepEqual(writes,[]);
  }
});
test("audit insert failure rolls back, race with FK constraint returns 409",async()=>{
  reset({auditFailure:true});assert.equal((await hit()).status,500);
  assert.equal(rollbacks,1);assert.deepEqual(writes,[]);
  reset({fkRace:true});assert.equal((await hit()).status,409);
  assert.equal(rollbacks,1);assert.deepEqual(writes,[]);
});

test("service referenced by approved bundle cannot be permanently deleted",async()=>{reset({kind:"service",bundle:true});assert.equal((await hit("service")).status,409);assert.deepEqual(writes,[]);});
