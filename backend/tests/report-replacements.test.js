const test = require("node:test");
const assert = require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const sequelize = require("../src/config/database");
const { injectReplacements } = require("sequelize/lib/utils/sql");
const controller = require("../src/controllers/report.controller");
const { addDays } = require("../src/utils/businessDate");

// This test runs the actual MySQL-dialect Sequelize replacement parser on
// every SQL statement from the report endpoint, not a replacement mock.
// Only database I/O is stubbed: no customer data or live MySQL is needed.
async function runReport(t, query, start, end, populated) {
  const sqls = [];
  const nextDay = addDays(end,1);
  t.mock.method(sequelize,"query",async (raw, options)=>{
    const sql = injectReplacements(raw,sequelize.dialect,options.replacements);
    sqls.push(sql);
    assert.doesNotMatch(sql, /:(?:startDate|endDate)\b/, "Unresolved SQL parameter");
    if (/MIN\(transaction_date\)/.test(sql)) return [{minDate:start,maxDate:end}];
    assert.ok(sql.includes(">= '"+start+" 00:00:00'"),sql);
    assert.ok(sql.includes("< '"+nextDay+" 00:00:00'"),sql);
    assert.match(sql,/status\s*=\s*'completed'/);
    if (/AS grossServiceRevenue/.test(sql)) return [{grossServiceRevenue: populated?"250000.00":"0.00"}];
    if (!populated) return [];
    if (/AS month\b/.test(sql)) return [{month:start.slice(0,7),totalTransactions:2,uniqueCustomers:1,revenue:"230000.00",averageTransactionValue:"115000.00"}];
    if (/AS serviceCode/.test(sql)) return [{id:1,serviceCode:"S1",serviceName:"Test",totalQuantity:2,totalTransactions:2,revenue:"250000.00"}];
    if (/AS customerCode/.test(sql)) return [{id:2,customerCode:"C2",name:"Fixture",totalTransactions:2,totalSpending:"230000.00"}];
    throw new Error("Unexpected query");
  });
  let result;
  await controller.getTransactions({query},{json:r=>{result=r}},e=>{throw e});
  assert.equal(result.success,true);
  assert.deepEqual(result.data.period,{startDate:start,endDate:end});
  assert.equal(result.data.grossServiceRevenue,populated?250000:0);
  assert.equal(result.data.topServices.length,populated?1:0);
  assert.equal(result.data.topCustomers.length,populated?1:0);
  assert.equal(result.data.monthlyTrend[0].totalTransactions,populated?2:0);
  if(populated)assert.equal(result.data.monthlyTrend[0].revenue,230000); // net, not gross
  assert.equal(sqls.length,query.startDate&&query.endDate?4:5);
}

test("transaction report custom period: all named parameters are replaced; gross and net remain distinct",async t=>{
  await runReport(t,{startDate:"2023-10-08",endDate:"2024-10-21"},"2023-10-08","2024-10-21",true);
});

test("transaction report all history resolves actual range and binds all statements",async t=>{
  await runReport(t,{},"2023-07-01","2026-06-30",true);
});

test("transaction report 30-day range without transactions returns genuine empty data, not an SQL error",async t=>{
  await runReport(t,{startDate:"2026-07-01",endDate:"2026-07-30"},"2026-07-01","2026-07-30",false);
});

test("transaction report single-day leap date uses exclusive midnight of following day",async t=>{
  await runReport(t,{startDate:"2024-02-29",endDate:"2024-02-29"},"2024-02-29","2024-02-29",true);
});
