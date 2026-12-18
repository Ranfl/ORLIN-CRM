// Database double: tests transaction/lease behavior without real SQL or Groq.
const test=require("node:test"),assert=require("node:assert/strict");
const path=require("node:path");
const mock=(file,exports)=>{require.cache[require.resolve(file)]={exports};};
let state={},writes=0;
const sequelize={
  transaction:async fn=>fn({LOCK:{UPDATE:"UPDATE"}}),
  query:async(sql,opts)=>{
    if(sql.startsWith("INSERT"))return [];
    if(sql.startsWith("SELECT"))return [{value:JSON.stringify(state)}];
    if(sql.startsWith("UPDATE")){state=JSON.parse(opts.replacements.value);writes++;return [];}
    throw Error("Unexpected SQL");
  }
};
mock("../src/config/database",sequelize);
const Q=require("../src/services/advisorQuota.service");
test("quota reserve, persistent attempt, conflicting lease, confirm and release",async()=>{
  state={};writes=0;
  const token=await Q.reserve(1,"owner");
  assert.equal(state.lease,token);assert.equal(state.attempts,1);
  await assert.rejects(Q.reserve(1,"owner"),e=>e.status===409);
  await Q.confirmLease(1,token,{});
  await Q.release(1,"stale-token");assert.equal(state.lease,token);
  await Q.release(1,token);assert.equal(state.lease,undefined);assert.equal(state.attempts,1);
  await assert.rejects(Q.confirmLease(1,token,{}),e=>e.status===409);
  assert(writes>=2);
});
