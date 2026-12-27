const test=require('node:test'),assert=require('node:assert/strict');
Object.assign(process.env,{DB_NAME:'unit_test',DB_USER:'unit_test',DB_HOST:'127.0.0.1',DB_PORT:'3306',NODE_ENV:'test'});
const V=require('../src/utils/coreValidation');
const tx=require('../src/services/transaction.service');
const checkout=require('../src/services/checkout.service');
const {plan,TARIFFS}=require('../scripts/install-service-price-ranges');
const {listPublicServices,listFeaturedServices}=require('../src/services/publicCatalog.service');
const {Customer,Service,Transaction,TransactionDetail}=require('../src/models');
const Revision=require('../src/models/TransactionRevision');
const sequelize=require('../src/config/database');
const range={id:1,price:'250000.00',priceMax:'500000.00',isActive:true};
const fixed={id:2,price:'30000.00',priceMax:'30000.00',isActive:true};
test('master creates fixed or ranged price and rejects inverted or malformed ranges',()=>{
 assert.deepEqual(V.serviceBody({serviceName:'S',price:100}),{serviceName:'S',price:'100.00',priceMax:'100.00'});
 assert.equal(V.serviceBody({serviceName:'S',price:'100.01',priceMax:'200.02'}).priceMax,'200.02');
 for(const priceMax of ['99.99',null,'-1','2e5','100.123'])assert.throws(()=>V.serviceBody({serviceName:'S',price:100,priceMax}),{status:400});
});
test('actual price defaults to min, inclusive limits and exact subtotals; fixed override rejected',()=>{
 for(const unitPrice of ['250000','350000','500000']){
  assert.equal(tx.buildDetails([{serviceId:1,quantity:2,unitPrice}],[range]).totalAmount,String(+unitPrice*2)+'.00');
 }
 assert.equal(tx.buildDetails([{serviceId:1,quantity:1}],[range]).totalAmount,'250000.00');
 for(const unitPrice of ['249999.99','500000.01'])assert.throws(()=>tx.buildDetails([{serviceId:1,quantity:1,unitPrice}],[range]),{status:400});
 assert.throws(()=>tx.buildDetails([{serviceId:2,quantity:1,unitPrice:'31000'}],[fixed]),{status:400});
});
test('retained snapshots stay unchanged outside current range, explicit flexible correction validated',()=>{
 const previous=[{serviceId:1,quantity:1,unitPrice:'200000.00'},{serviceId:2,unitPrice:'10000.00'}];
 assert.equal(tx.buildDetails([{serviceId:1,quantity:2},{serviceId:2,quantity:1}],[range,fixed],previous).totalAmount,'410000.00');
 assert.equal(tx.buildDetails([{serviceId:1,quantity:1,unitPrice:'450000'}],[range],previous).details[0].unitPrice,'450000.00');
 assert.throws(()=>tx.buildDetails([{serviceId:2,quantity:1,unitPrice:'30000'}],[fixed],previous),{status:400});
 assert.throws(()=>tx.buildDetails([{serviceId:1,quantity:1,unitPrice:'600000'}],[range],previous),{status:400});
});
test('nonzero extra fee rejected for new transactions and legacy fee immutable',async()=>{
 const body={customerId:1,transactionDate:new Date(),items:[]},details=[{subtotal:'500000.00'}],campaigns=new Map();
 assert.equal((await checkout.resolveForWrite({body,details,campaigns})).totalAmount,'500000.00');
 await assert.rejects(checkout.resolveForWrite({body:{...body,otherFee:'1'},details,campaigns}),{status:400});
 const row={otherFee:'20000.00'};
 assert.equal((await checkout.resolveForWrite({body,row,details,campaigns})).totalAmount,'520000.00');
 await assert.rejects(checkout.resolveForWrite({body:{...body,otherFee:'0'},row,details,campaigns}),{status:400});
});
test('correction writes actual unit price and records before/after in same transaction',async t=>{
 const db={LOCK:{UPDATE:'UPDATE'}},date=new Date('2026-01-01T01:00:00Z');
 const row={id:9,customerId:1,source:'manual',status:'completed',revision:0,transactionDate:date,totalAmount:'270000.00',otherFee:'20000.00',update:async function(fields,o){assert.equal(o.transaction,db);Object.assign(this,fields);}};
 const detail={serviceId:1,quantity:1,unitPrice:'250000.00',subtotal:'250000.00',update:async function(fields,o){assert.equal(o.transaction,db);Object.assign(this,fields);}};
 t.mock.method(sequelize,'transaction',async(_,fn)=>fn(db));
 t.mock.method(Transaction,'findByPk',async()=>row);
 t.mock.method(TransactionDetail,'findAll',async()=>[detail]);
 t.mock.method(Customer,'findByPk',async()=>({id:1,isActive:true}));
 t.mock.method(Service,'findAll',async()=>[range]);
 const audit=t.mock.method(Revision,'create',async(record,o)=>{assert.equal(o.transaction,db);assert.equal(record.beforeData.items[0].unitPrice,'250000.00');assert.equal(record.afterData.items[0].unitPrice,'350000.00');assert.equal(record.afterData.otherFee,'20000.00');});
 await tx.updateTransaction(9,{customerId:1,transactionDate:date,revision:0,items:[{serviceId:1,quantity:1,unitPrice:'350000'}],expectedTotalAmount:'370000'},3);
 assert.equal(detail.unitPrice,'350000.00');assert.equal(row.totalAmount,'370000.00');assert.equal(audit.mock.callCount(),1);
});
test('public projections preserve ranges without internal fields',async()=>{
 const row={serviceName:'Smoothing',price:'250000.00',priceMax:'500000.00',id:1,secret:'x'};
 const expected=[{serviceName:row.serviceName,price:row.price,priceMax:row.priceMax}];
 assert.deepEqual(await listPublicServices({findAll:async()=>[row]}),expected);
 assert.deepEqual(await listFeaturedServices({query:async()=>[row]}),expected);
 await assert.rejects(listPublicServices({findAll:async()=>[{...row,priceMax:'1'}]}),/Invalid master/);
});
test('migration matches 16 tariffs, preserves initialized prices and other services',()=>{
 const rows=TARIFFS.map(([service_name],id)=>({id,service_name,price:'1234.00',price_max:null}));
 rows.push({id:17,service_name:'Other service',price:'1234.00',price_max:null});
 const p=plan(rows);
 assert.equal(p.updates.length,17);assert.equal(p.missing.length,0);assert.equal(p.updates.filter(r=>Number(r.min)!==Number(r.max)).length,7);
 assert.equal(p.updates.find(r=>r.name==='Pewarnaan Rambut').max,5000000);
 assert.equal(p.updates.find(r=>r.name==='Other service').max,'1234.00');
 assert.equal(plan(rows.map(r=>({...r,price_max:'9999.00'}))).updates.length,0);
 assert.equal(plan(rows.slice(1)).missing[0],'Blow Rambut');
 assert.equal(plan([...rows,{...rows[0],id:999}]).duplicates.length,1);
});
