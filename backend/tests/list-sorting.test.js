const test = require("node:test");
const assert = require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const { Transaction, Customer } = require("../src/models");
const transactionService = require("../src/services/transaction.service");
const customerController = require("../src/controllers/customer.controller");
const transactionController = require("../src/controllers/transaction.controller");
const { CUSTOMER_FIELDS, TRANSACTION_FIELDS, listOrder, transactionListOptions, phoneSearchTerms } = require("../src/utils/listSorting");

test("default ordering is backward compatible; reject non-whitelisted columns/directions",()=>{
  assert.deepEqual(listOrder({},CUSTOMER_FIELDS,"created_at"),[["created_at","DESC"],["id","DESC"]]);
  assert.deepEqual(transactionListOptions({}),{order:[["transactionDate","DESC"],["id","DESC"]]});
  for(const sortBy of ["__proto__","id DESC","name; DROP TABLE customers",["name"],"unknown"]){
    assert.throws(()=>listOrder({sortBy},CUSTOMER_FIELDS,"created_at"),{status:400});
  }
  for(const sortDirection of ["ASC","desc; SELECT 1",["asc"],null]){
    assert.throws(()=>transactionListOptions({sortDirection}),{status:400});
  }
  assert.deepEqual(listOrder({sortBy:"name",sortDirection:"asc"},CUSTOMER_FIELDS,"created_at"),[["name","ASC"],["id","ASC"]]);
});

test("phone search matches display, storage, and legacy local formatted forms",()=>{
  assert.deepEqual(phoneSearchTerms("+62 812-3456-7890"),["6281234567890","081234567890"]);
  assert.deepEqual(phoneSearchTerms("0812"),["0812","62812"]);
  assert.deepEqual(phoneSearchTerms("62812"),["62812","0812"]);
  for(const input of ["Niken", "1", "0", "+", "0812%","1234567890123456"]) assert.deepEqual(phoneSearchTerms(input),[]);
});

test("customer list applies global ORDER BY before page limit and safely searches normalized WhatsApp",async t=>{
  let options;
  t.mock.method(Customer,"findAndCountAll",async opts=>{options=opts;return {count:20,rows:[]}});
  let payload;
  await customerController.getCustomers({query:{search:"+62 812",sortBy:"name",sortDirection:"asc",page:"2",limit:"5",status:"active"}},
    {json:v=>{payload=v}},e=>{throw e});
  assert.equal(payload.data.pagination.totalPages,4);
  assert.equal(options.offset,5);
  assert.equal(options.limit,5);
  assert.equal(options.where.isActive,true);
  assert.deepEqual(options.order,[["name","ASC"],["id","ASC"]]);
  const sql = Customer.sequelize.dialect.queryGenerator.selectQuery(Customer.getTableName(),{...options,model:Customer},Customer);
  assert.match(sql,/REPLACE\(/);
  assert.match(sql,/%62812%/);
  assert.match(sql,/%0812%/);
  assert.match(sql,/ORDER BY `Customer`\.`name` ASC, `Customer`\.`id` ASC LIMIT 5, 5/);
});

test("actual Sequelize SQL has a stable global transaction sort before pagination and valid outer order",async t=>{
  const sqls=[];
  t.mock.method(Transaction.sequelize,"query",async sql=>{sqls.push(sql);return []});
  for(const sortBy of Object.keys(TRANSACTION_FIELDS)) {
    for(const sortDirection of ["asc","desc"]){
      await Transaction.findAll({include:transactionService.includes(),...transactionListOptions({sortBy,sortDirection}),offset:10,limit:10});
      const sql=sqls.at(-1);
      const direction=sortDirection.toUpperCase();
      // Parent rows are selected before joining their has-many items.
      assert.match(sql,new RegExp("ORDER BY .*?, `Transaction`\\.`id` "+direction+" LIMIT 10, 10\\) AS `Transaction` LEFT OUTER JOIN"));
      assert.match(sql,/LEFT OUTER JOIN `transaction_details` AS `items`/);
      assert.match(sql,new RegExp("ORDER BY .*?, `Transaction`\\.`id` "+direction+";$"));
      if(["customerName","serviceName","status"].includes(sortBy)){
        assert.match(sql,/AS `_sortValue` FROM/);
        assert.ok(sql.includes("ORDER BY `_sortValue` "+direction));
        assert.ok(sql.endsWith("ORDER BY `_sortValue` "+direction+", `Transaction`.`id` "+direction+";"));
      }
      if(sortBy==="serviceName")assert.match(sql,/MIN\(s\.service_name\)/);
      if(sortBy==="customerName")assert.match(sql,/SELECT c\.name FROM customers/);
    }
  }
});

test("transaction listing preserves filters and details; internal computed sort key never leaks",async t=>{
  let options;
  const row={id:13,transactionCode:"T13",items:[{id:1,quantity:2}],_sortValue:"Hair spa"};
  t.mock.method(Transaction,"findAndCountAll",async opts=>{options=opts;return {count:22,rows:[{toJSON:()=>({...row})}]}});
  let payload;
  await transactionController.getTransactions({query:{sortBy:"serviceName",sortDirection:"desc",page:"2",limit:"10",status:"completed",source:"manual",customerId:"5",startDate:"2026-01-01",endDate:"2026-01-10"}},
  {json:v=>{payload=v}},e=>{throw e});
  assert.equal(options.limit,10);
  assert.equal(options.offset,10);
  assert.equal(options.distinct,true);
  assert.equal(options.where.customerId,5);
  assert.equal(options.where.status,"completed");
  assert.equal(options.where.source,"manual");
  assert.ok(options.where.transactionDate);
  assert.equal(payload.data.pagination.totalPages,3);
  assert.equal(payload.data.transactions[0].items[0].quantity,2);
  assert.equal(Object.hasOwn(payload.data.transactions[0],"_sortValue"),false);
});
