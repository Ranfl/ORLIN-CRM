const test=require("node:test"),assert=require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test",CRM_PUBLIC_ORIGIN:"https://example.test"});
const policy=require("../src/utils/campaignPolicy");
const offer=require("../src/utils/checkoutOfferPolicy");
const {newOffer,deleteCampaign,getCampaign}=require("../src/services/campaign.service");
const checkout=require("../src/services/checkout.service");
const {Campaign,CampaignTarget,Customer,Transaction}=require("../src/models");
const sequelize=Campaign.sequelize;
const {imageData,imageUrl}=require("../src/utils/campaignImage");
const {emailHtml,voucherText}=require("../src/services/liveProviders.service");
const clock=new Date("2026-12-25T01:00:00Z");
const base={campaignName:"Informasi",analysisRunId:4,segmentCode:"LOYAL",promotionType:"none",startDatetime:"2026-12-25T09:00:00+07:00",endDatetime:"2026-12-26T09:00:00+07:00",emailEnabled:true,emailSubject:"Info",emailBody:"Info"};
test("no-promo body rejects every financial field; only discount and voucher are new promo types",()=>{
  const none=policy.campaignBody(base,clock);
  assert.equal(none.maxUsesPerCustomer,null);assert.equal(newOffer(none,1).checkoutOffer,null);
  for(const patch of [{promotionValue:10,promotionUnit:"amount"},{maxUsesPerCustomer:1},{offerDescription:"Diskon"},{promotionType:"bundling"},{promotionType:"other"},{promotionType:"cashback"},{promotionType:"voucher"}])
    assert.throws(()=>policy.campaignBody({...base,...patch},clock),{status:400});
  for(const type of ["discount","voucher"]){
    const body=policy.campaignBody({...base,promotionType:type,promotionValue:15,promotionUnit:"percent",maxUsesPerCustomer:2},clock);
    const automatic=newOffer(body,7);
    assert.equal(automatic.policyVersion,2);assert.equal(automatic.checkoutOffer.maxUsesPerCustomer,2);
    assert.equal(automatic.checkoutOffer.approvedBy,"7");assert.ok(automatic.checkoutApprovedAt);
    if(type==="voucher"){
      assert.match(automatic.voucherCode,/^VCH-[A-F0-9]{20}$/);
      assert.equal(newOffer(body,7,automatic).voucherCode,automatic.voucherCode);
    }else assert.equal(automatic.voucherCode,null);
  }
});
const now=new Date();
const c={id:12,policyVersion:2,deliveryMode:"live",promotionType:"voucher",promotionValue:"10",promotionUnit:"percent",campaignName:"Voucher",voucherCode:"VCH-ABC",status:"active",checkoutOffer:{maxUsesPerCustomer:1},checkoutApprovedAt:new Date(+now-60000),startDatetime:new Date(+now-60000),endDatetime:new Date(+now+60000)};
test("new promo only applies in active live period; archived and info never apply",()=>{
  assert.equal(offer.withinOffer(c,now,now),true);
  for(const patch of [{status:"draft"},{status:"scheduled"},{status:"completed"},{status:"cancelled"},{promotionType:"none"},{deliveryMode:"simulation"},{deletedAt:now}])
    assert.equal(offer.withinOffer({...c,...patch},now,now),false);
  assert.equal(offer.policyFromCampaign(c).requiresVoucherCode,true);
  assert.equal(Object.hasOwn(offer.policyFromCampaign(c),"voucherCode"),false);
});
test("voucher verifies code and locked membership; existing transaction snapshots remain correctable",async t=>{
  const target=t.mock.method(CampaignTarget,"count",async opts=>{assert.deepEqual(opts.where,{campaignId:12,customerId:5});return 1;});
  t.mock.method(Customer,"findByPk",async()=>({isActive:true}));
  const usage=t.mock.method(Transaction,"count",async()=>0);
  const body={customerId:5,transactionDate:now,promoCampaignId:12,otherFee:"20000"};
  const args={body,details:[{subtotal:"100000"}],campaigns:new Map([["12",c]])};
  await assert.rejects(checkout.resolveForWrite(args),{status:400});
  await assert.rejects(checkout.resolveForWrite({...args,body:{...body,voucherCode:"WRONG"}}),{status:400});
  const result=await checkout.resolveForWrite({...args,body:{...body,voucherCode:c.voucherCode}});
  assert.equal(result.totalAmount,"110000.00");
  assert.equal(Object.hasOwn(result.promotionSnapshot,"voucherCode"),false);
  usage.mock.mockImplementation(async()=>1);
  await assert.rejects(checkout.resolveForWrite({...args,body:{...body,voucherCode:c.voucherCode}}),{status:409});
  target.mock.mockImplementation(async()=>0);usage.mock.mockImplementation(async()=>0);
  await assert.rejects(checkout.resolveForWrite({...args,body:{...body,voucherCode:c.voucherCode}}),{status:409});
  const row={id:4,customerId:5,transactionDate:now,promoCampaignId:12,promotionSnapshot:result.promotionSnapshot};
  assert.equal((await checkout.resolveForWrite({...args,row,campaigns:new Map()})).totalAmount,"110000.00");
});
test("soft deletion under lock allows only closed/draft campaigns and never destroys history",async t=>{
  const tx={LOCK:{UPDATE:"UPDATE"}},row={id:8,status:"active",update:async fields=>Object.assign(row,fields)};
  t.mock.method(sequelize,"transaction",async fn=>fn(tx));
  t.mock.method(Campaign,"findByPk",async(id,opts)=>{if(opts.transaction)assert.equal(opts.lock,"UPDATE");return row;});
  for(const status of ["active","scheduled"]){row.status=status;await assert.rejects(deleteCampaign(8),{status:409});assert.equal(row.deletedAt,undefined);}
  for(const status of ["draft","cancelled","completed"]){row.status=status;row.deletedAt=null;assert.equal((await deleteCampaign(8)).deleted,true);assert.ok(row.deletedAt instanceof Date);assert.equal(row.status,status);}
  await assert.rejects(deleteCampaign(8),{status:404});
  assert.equal((await getCampaign(8,undefined,false,true)).status,"completed");
});
test("scheduler applies due transitions before dispatch and no overlapping dispatch",async()=>{
  const {runCampaignDeliveryTick}=require("../src/services/scheduler.service");
  let release;const calls=[];
  const dispatch=()=>{calls.push("dispatch");return new Promise(resolve=>release=resolve);};
  const transitionDue=async()=>calls.push("transition");
  await runCampaignDeliveryTick({transitionDue,dispatch});
  await runCampaignDeliveryTick({transitionDue,dispatch});
  assert.deepEqual(calls,["transition","dispatch","transition"]);release();
  await new Promise(resolve=>setImmediate(resolve));
});
test("image is bounded JPEG, link uses configured public HTTPS, markup is escaped, voucher included",()=>{
  // Encoded 8x8 white JPEG fixture, matching the browser encoder contract.
  const jpeg="/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==";
  assert.ok(Buffer.isBuffer(imageData(jpeg)));
  assert.throws(()=>imageData(Buffer.from("<svg onload=alert(1)>").toString("base64")),{status:400});
  assert.throws(()=>imageData("A".repeat(2000000)),{status:400});
  const key="a".repeat(48);
  const html=emailHtml({...c,emailImageKey:key,emailBody:"<script>bad</script>"},{CRM_PUBLIC_ORIGIN:"https://example.test"});
  assert.match(html,/https:\/\/example\.test\/api\/public\/campaign-images\/[a-f0-9]{48}/);
  assert.match(html,/Kode voucher: VCH-ABC/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
  assert.match(html,/\{\{ unsubscribe \}\}/);
  assert.throws(()=>imageUrl(key,{CRM_PUBLIC_ORIGIN:"http://localhost:3000"}),{status:503});
  assert.equal(voucherText({...c,promotionType:"none"}),"");
});
