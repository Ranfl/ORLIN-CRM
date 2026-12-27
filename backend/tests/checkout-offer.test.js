const test=require("node:test"),assert=require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const P=require("../src/utils/checkoutOfferPolicy");
const V=require("../src/utils/coreValidation");
const tx=require("../src/services/transaction.service");
const checkout=require("../src/services/checkout.service");
const {Campaign,Customer,ClusterResult,Transaction}=require("../src/models");
const sequelize=require("../src/config/database");
const items=[{serviceId:1,quantity:2,unitPrice:"50000.00",subtotal:"100000.00"},{serviceId:2,quantity:1,unitPrice:"50000.00",subtotal:"50000.00"}];
test("exact money, discount only on service subtotal, fee excluded, voucher capped",()=>{
  assert.deepEqual(P.totalWithOffer(items,"20000",{type:"discount",unit:"percent",value:"10"}),{otherFee:"20000.00",promotionDiscount:"15000.00",totalAmount:"155000.00"});
  assert.equal(P.totalWithOffer(items,"20000",{type:"voucher",unit:"amount",value:"999999"}).totalAmount,"20000.00");
  assert.equal(P.totalWithOffer([{subtotal:"0.03"}],"0",{type:"discount",unit:"percent",value:"50"}).promotionDiscount,"0.02");
  assert.equal(P.totalWithOffer(items,"0",null).totalAmount,"150000.00");
  assert.throws(()=>P.totalWithOffer(items,"-1",null),{status:400});
});
test("bundle exactly one package, extra units regular price, wrong item or quantity rejected",()=>{
  const p={type:"bundling",bundleItems:[{serviceId:1,quantity:1},{serviceId:2,quantity:1}],bundlePrice:"80000.00"};
  assert.equal(P.totalWithOffer(items,"10000",p).totalAmount,"140000.00");
  assert.throws(()=>P.totalWithOffer(items.slice(0,1),"0",p),{status:400});
  assert.throws(()=>P.totalWithOffer(items,"0",{...p,bundlePrice:"120000"}),{status:400});
});
test("approval rejects unsupported cashback, missing voucher values, invalid quota and duplicates",()=>{
  assert.throws(()=>P.approvalBody({maxUsesPerCustomer:1},{promotionType:"cashback"}));
  assert.throws(()=>P.approvalBody({maxUsesPerCustomer:1},{promotionType:"voucher"}));
  assert.throws(()=>P.approvalBody({maxUsesPerCustomer:0},{promotionType:"discount",promotionValue:"10",promotionUnit:"percent"}));
  assert.throws(()=>P.approvalBody({maxUsesPerCustomer:3,bundleItems:[{serviceId:1,quantity:1},{serviceId:1,quantity:1}],bundlePrice:"20000"},{promotionType:"bundling"}));
  assert.equal(P.approvalBody({maxUsesPerCustomer:3},{promotionType:"other",offerDescription:"Hadiah produk"}).maxUsesPerCustomer,3);
});
test("transaction validation accepts fee and selected promo, forbids client calculated amounts",()=>{
  const body={customerId:1,transactionDate:"2023-01-02",items:[{serviceId:1,quantity:1}],otherFee:"10000",promoCampaignId:12};
  assert.equal(V.transactionBody(body).otherFee,"10000.00");
  assert.equal(V.transactionBody(body).promoCampaignId,12);
  assert.throws(()=>V.transactionBody({...body,promotionDiscount:"99999"}));
  assert.throws(()=>V.transactionBody({...body,totalAmount:"1"}));
  assert.equal(V.transactionBody({...body,promoCampaignId:null}).promoCampaignId,null);
});
const now=new Date();
const c={id:12,campaignName:"Promo Uji",analysisRunId:1,segmentId:2,promotionType:"discount",promotionValue:"10.00",promotionUnit:"percent",status:"draft",deliveryMode:"simulation",checkoutOffer:{maxUsesPerCustomer:2},checkoutApprovedAt:new Date(+now-120000),startDatetime:new Date(+now-180000),endDatetime:new Date(+now+600000)};
test("checkout approval and validity independent of message delivery, no cancelled or unapproved redemption",()=>{
  assert.equal(P.withinOffer(c,now,now),true);
  for(const bad of [{checkoutApprovedAt:null},{checkoutRevokedAt:now},{status:"cancelled"},{endDatetime:now}])
    assert.equal(P.withinOffer({...c,...bad},now,now),false);
  assert.equal(P.withinOffer(c,new Date(+now-150000),now),false);
});
test("eligibility checks immutable cluster membership, completed usage, excludes corrected row",async t=>{
  t.mock.method(ClusterResult,"count",async opts=>{assert.equal(opts.where.analysisRunId,1);assert.equal(opts.where.customerId,5);return 1;});
  t.mock.method(Transaction,"count",async opts=>{assert.equal(opts.where.status,"completed");assert.equal(opts.where.promoCampaignId,12);assert.ok(opts.where.id);return 1;});
  assert.equal(await checkout.remainingUses(c,5,123),1);
});
test("write revalidates actual quota and customer; existing correction retains recorded snapshot after expiry",async t=>{
  const txObj={LOCK:{UPDATE:"UPDATE"}};
  const date=new Date(+now-30000), campaigns=new Map([["12",c]]);
  t.mock.method(Customer,"findByPk",async()=>({isActive:true}));
  t.mock.method(ClusterResult,"count",async()=>1);
  const usage=t.mock.method(Transaction,"count",async()=>1);
  const body={customerId:5,transactionDate:date,promoCampaignId:12,otherFee:"0"};
  const result=await checkout.resolveForWrite({body,details:items,campaigns,transaction:txObj});
  assert.equal(result.totalAmount,"135000.00");
  usage.mock.mockImplementation(async()=>2);
  await assert.rejects(checkout.resolveForWrite({body,details:items,campaigns,transaction:txObj}),{status:409});
  const row={id:9,customerId:5,transactionDate:date,promoCampaignId:12,otherFee:"20000",promotionSnapshot:result.promotionSnapshot};
  assert.equal((await checkout.resolveForWrite({body:{customerId:5,transactionDate:date},row,details:items,campaigns:new Map(),transaction:txObj})).totalAmount,"155000.00");
  await assert.rejects(checkout.resolveForWrite({body:{...body,otherFee:"20000",customerId:6},row,details:items,campaigns,transaction:txObj}),{status:409});
  assert.equal((await checkout.resolveForWrite({body:{...body,otherFee:"20000",promoCampaignId:null},row,details:items,campaigns,transaction:txObj})).totalAmount,"170000.00");
});
test("parent campaign lock ordered, write/cancel quota serialization is READ COMMITTED",async t=>{
  const fake={LOCK:{UPDATE:"UPDATE"}};
  t.mock.method(Campaign,"findAll",async opts=>{assert.equal(opts.transaction,fake);assert.equal(opts.lock,"UPDATE");assert.deepEqual(opts.order,[["id","ASC"]]);return [c];});
  assert.equal((await checkout.lockCampaigns([12,"12",null],fake)).get("12"),c);
  assert.equal(checkout.options.isolationLevel,"READ COMMITTED");
});
test("snapshot preserves amounts and offer; cancellation does not erase redemption record",()=>{
  const result=tx.snapshot({id:1,customerId:5,transactionDate:now,totalAmount:"155000.00",status:"cancelled",revision:1,otherFee:"20000.00",promotionDiscount:"15000.00",promoCampaignId:12,promotionSnapshot:{type:"discount"}},items);
  assert.equal(result.promoCampaignId,"12");assert.equal(result.promotionDiscount,"15000.00");assert.equal(result.status,"cancelled");
});
test("public featured query ranks all completed active services, emits no counts or internal ids",async()=>{
  const {listFeaturedServices}=require("../src/services/publicCatalog.service");
  const rows=await listFeaturedServices({query:async(sql,opt)=>{
    assert.match(sql,/t.status='completed'/);assert.match(sql,/s.is_active=1/);assert.match(sql,/ORDER BY SUM\(d.quantity\) DESC/);
    assert.match(sql,/LIMIT 2/);assert.doesNotMatch(sql,/transaction_date/);assert.equal(opt.type,"SELECT");
    return [{serviceName:"Hair Spa",price:"100000.00",id:4,count:333}];
  }});
  assert.deepEqual(rows,[{serviceName:"Hair Spa",price:"100000.00",priceMax:"100000.00"}]);
});

test("bundle supports one service with multiple units, not one ordinary service",()=>{
  const cfg={maxUsesPerCustomer:1,bundleItems:[{serviceId:1,quantity:2}],bundlePrice:"80000"};
  assert.equal(P.approvalBody(cfg,{promotionType:"bundling"}).bundlePrice,"80000.00");
  assert.throws(()=>P.approvalBody({...cfg,bundleItems:[{serviceId:1,quantity:1}]},{promotionType:"bundling"}),{status:400});
});

test("optional expected total only rejects a changed quote; no client override",()=>{
 const raw={customerId:1,transactionDate:"2023-01-02",items:[{serviceId:1}],expectedTotalAmount:"150000"};
 const body=V.transactionBody(raw);
 assert.equal(body.expectedTotalAmount,"150000.00");
 assert.doesNotThrow(()=>tx.assertExpectedTotal(body,{totalAmount:"150000.00"}));
 assert.throws(()=>tx.assertExpectedTotal(body,{totalAmount:"151000.00"}),{status:409});
 assert.doesNotThrow(()=>tx.assertExpectedTotal({}, {totalAmount:"151000.00"}));
 assert.throws(()=>V.transactionBody({...raw,expectedTotalAmount:"-1"}),{status:400});
});

test("changed master price rejects checkout before any header or detail is stored",async t=>{
 const {Service,TransactionDetail}=require("../src/models");
 const fake={LOCK:{UPDATE:"UPDATE"}};
 t.mock.method(sequelize,"transaction",async(_opts,fn)=>fn(fake));
 t.mock.method(Customer,"findByPk",async()=>({id:5,isActive:true}));
 t.mock.method(Service,"findAll",async()=>[{id:1,isActive:true,price:"120000.00"}]);
 const create=t.mock.method(Transaction,"create",async()=>{throw Error("unexpected write");});
 const details=t.mock.method(TransactionDetail,"bulkCreate",async()=>{throw Error("unexpected write");});
 await assert.rejects(tx.createTransaction({customerId:5,transactionDate:now,items:[{serviceId:1,quantity:1}],expectedTotalAmount:"100000.00"},1),{status:409});
 assert.equal(create.mock.callCount(),0);
 assert.equal(details.mock.callCount(),0);
});
