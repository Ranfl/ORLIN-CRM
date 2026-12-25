import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaignPayload,initialCampaign,strategyDraft,promotionText,actionPolicy} from '../src/utils/marketingLogic.js';
import {transactionPayload} from '../src/utils/coreLogic.js';
import {marketingApi} from '../src/api/marketing.js';
const now=Date.parse('2026-12-25T10:00:00+07:00');
const base={...initialCampaign(null,{analysisRunId:4,segmentCode:'LOYAL'},now),campaignName:'Info',emailSubject:'Info',emailBody:'Info',promotionValue:'15',offerDescription:'old'};
const opts={now,run:{id:4,status:'completed'},strategies:[]};
test('form strips all financial parameters for information campaign and rejects legacy types',()=>{
  const body=campaignPayload({...base,promotionType:'none',maxUsesPerCustomer:'4'},opts);
  for(const field of ['promotionValue','promotionUnit','offerDescription','maxUsesPerCustomer'])assert.equal(body[field],null);
  assert.equal(promotionText(body),'Tanpa promo');
  for(const promotionType of ['cashback','bundling','other'])assert.throws(()=>campaignPayload({...base,promotionType},opts),/Jenis promosi/);
  assert.equal(campaignPayload({...base,promotionType:'voucher',maxUsesPerCustomer:'3'},opts).maxUsesPerCustomer,3);
  assert.throws(()=>campaignPayload({...base,maxUsesPerCustomer:'0'},opts),/Batas/);
});
test('strategy templates are distinct for four segments and information never recommends a price cut',()=>{
  const segments=['VVIP','LOYAL','AT_RISK','INACTIVE'];
  assert.equal(new Set(segments.map(s=>strategyDraft(s,true).emailBody)).size,4);
  for(const s of segments){
    const promo=strategyDraft(s,true),info=strategyDraft(s,false);
    assert.notEqual(promo.emailBody,info.emailBody);assert.equal(info.promotionType,'none');
    assert.doesNotMatch(info.emailBody,/diskon|voucher|penawaran|potongan/i);
    assert.equal(Object.hasOwn(promo,'promotionValue'),false);
  }
});
test('photo omission preserves existing; explicit null removes; disabled email never sends a photo',()=>{
  assert.equal(Object.hasOwn(campaignPayload(base,opts),'emailImage'),false);
  assert.equal(campaignPayload({...base,emailImage:null},opts).emailImage,null);
  assert.equal(campaignPayload({...base,emailImage:'ABC',emailEnabled:false,whatsappEnabled:true,whatsappMessage:'Info'},opts).emailImage,null);
});
test('approved draft still editable before targets locked; voucher code passed to transaction',()=>{
  const detail={campaign:{...base,status:'draft',policyVersion:2,checkoutApprovedAt:now},targetFrozen:false};
  assert.equal(actionPolicy(detail,{},null,{summary:{total:0}},true,now).edit,true);
  assert.ok(Object.values(actionPolicy({...detail,campaign:{...detail.campaign,deletedAt:now}}, {},null,{summary:{total:0}},true,now)).every(v=>!v));
  const body=transactionPayload({customerId:'1',transactionDate:'2026-01-01T09:00',items:[{serviceId:'1',quantity:'1'}],promoCampaignId:'12',voucherCode:' vch-abc '});
  assert.equal(body.voucherCode,'VCH-ABC');
});
test('delete uses owner-protected DELETE resource and UI hides manual starts',async t=>{
  t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,'/api/campaigns/8');assert.equal(options.method,'DELETE');return new Response(JSON.stringify({success:true,data:{deleted:true}}),{headers:{'Content-Type':'application/json'}})});
  assert.equal((await marketingApi.remove(8)).deleted,true);
  const detail=readFileSync(new URL('../src/components/marketing/CampaignDetail.jsx',import.meta.url),'utf8');
  assert.match(detail,/pollMs:10000/);assert.match(detail,/a!=="start"&&a!=="complete"/);
});
