import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateCheckout,transactionPayload,whatsappDisplay} from '../src/utils/coreLogic.js';
import {marketingApi} from '../src/api/marketing.js';
import {coreApi} from '../src/api/core.js';
import {publicCatalogApi} from '../src/api/publicCatalog.js';
const items=[{serviceId:"1",quantity:"2"},{serviceId:"2",quantity:"1"}];
const services=[{id:1,price:"50000.00"},{id:2,price:"50000.00"}];
test("frontend estimate matches backend discount/fee and bundle rules",()=>{
  assert.deepEqual(estimateCheckout(items,services,null,"20000",{type:"discount",unit:"percent",value:"10"}),{subtotal:"150000.00",otherFee:"20000.00",promotionDiscount:"15000.00",totalAmount:"155000.00"});
  assert.equal(estimateCheckout(items,services,null,"10000",{type:"bundling",bundleItems:[{serviceId:1,quantity:1},{serviceId:2,quantity:1}],bundlePrice:"80000"}).totalAmount,"140000.00");
  assert.throws(()=>estimateCheckout(items,services,null,"-1",null));
  assert.throws(()=>estimateCheckout(items.slice(0,1),services,null,"0",{type:"bundling",bundleItems:[{serviceId:2,quantity:1}],bundlePrice:"10000"}));
});
test("transaction form sends only fee and promo ID not calculated totals",()=>{
  const data=transactionPayload({customerId:1,transactionDate:"2023-01-01T12:00",items,otherFee:"20000",promoCampaignId:"12"});
  assert.equal(data.otherFee,"20000");assert.equal(data.promoCampaignId,"12");
  assert.ok(!Object.hasOwn(data,"totalAmount"));assert.ok(!Object.hasOwn(data,"promotionDiscount"));
});
test("checkout endpoints use relative requests and CSRF on owner mutations",async t=>{
  const calls=[];
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    calls.push([url,opts]);return new Response(JSON.stringify({success:true,data:{offers:[],campaign:{id:12},services:[]}}),{headers:{"content-type":"application/json"}});
  });
  await coreApi.eligiblePromos({customerId:1,transactionDate:"2023-01-01T12:00"});
  await marketingApi.approveCheckout(12,{maxUsesPerCustomer:2});
  await marketingApi.revokeCheckout(12);
  await publicCatalogApi.featured();
  assert.match(calls[0][0],/^\/api\/transactions\/eligible-promos\?/);
  assert.equal(calls[1][0],"/api/campaigns/12/checkout-approval");assert.equal(calls[1][1].headers["X-ORLIN-CSRF"],"1");assert.equal(calls[2][1].method,"PATCH");
  assert.equal(calls[3][1].credentials,"omit");
});

test("customer WhatsApp display uses international format without changing storage",()=>{
  assert.equal(whatsappDisplay("0812-1234-5678"),"+6281212345678");
  assert.equal(whatsappDisplay("6281212345678"),"+6281212345678");
  assert.equal(whatsappDisplay("+6281212345678"),"+6281212345678");
  assert.equal(whatsappDisplay(null),"");
});

test("displayed checkout estimate is guarded without client-authoritative total",()=>{
 const estimate=estimateCheckout(items,services,null,"20000",{type:"discount",unit:"percent",value:"10"});
 const data=transactionPayload({customerId:1,transactionDate:"2023-01-01T12:00",items,otherFee:"20000",promoCampaignId:"12"},null,estimate);
 assert.equal(data.expectedTotalAmount,"155000.00");
 assert.equal(data.totalAmount,undefined);
 for(const p of [{type:"cashback",value:"10",unit:"amount"},{type:"discount",value:"101",unit:"percent"},{type:"voucher",value:"10",unit:"invalid"},{type:"discount"},{type:"bundling",bundlePrice:"0"}])assert.throws(()=>estimateCheckout(items,services,null,"0",p));
});
