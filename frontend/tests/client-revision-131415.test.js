import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialCampaign,campaignPayload} from '../src/utils/marketingLogic.js';
import {marketingApi} from '../src/api/marketing.js';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const now=Date.parse('2026-12-21T12:00:00+07:00');
const form={...initialCampaign(null,{analysisRunId:7,segmentCode:'LOYAL'},now),campaignName:'Promo Loyal',promotionValue:'10',whatsappEnabled:true,emailEnabled:false,whatsappMessage:'Promo pelanggan loyal'};
const options={run:{id:7,status:'completed'},strategies:[],now};

test('draft validation gives specific feedback; all supported offer types remain available',()=>{
  for(const [patch,message] of [
    [{campaignName:' '},/Nama campaign/],
    [{analysisRunId:''},/hasil analisis/],
    [{segmentCode:''},/segmen pelanggan/],
    [{startDatetime:''},/Tanggal\/jam/],
    [{promotionValue:''},/Diskon/],
    [{whatsappMessage:''},/Pesan WhatsApp/],
    [{whatsappEnabled:false,emailEnabled:false},/minimal satu channel/],
    [{promotionType:'bundling',offerDescription:''},/Jenis promosi/],
    [{promotionType:'cashback'},/Jenis promosi/],
  ])assert.throws(()=>campaignPayload({...form,...patch},options),message);
  for(const type of ['discount','voucher','none']){
    const body=campaignPayload({...form,promotionType:type,promotionValue:type==='none'?'':'10',offerDescription:'Syarat promo'},options);
    assert.equal(body.promotionType,type);assert.equal(body.deliveryMode,'live');
  }
  const jsx=source('components/marketing/CampaignForm.jsx');
  assert.match(jsx,/onSubmit=\{save\} noValidate/);
  assert.match(jsx,/validRunId\(result\?\.campaign\?\.id\)/);
  assert.match(jsx,/Periksa daftar campaign sebelum mencoba lagi/);
  assert.match(jsx,/sticky bottom-0/);
});

test('campaign requests pass sort through all paginated resources and CSV follows same query',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async url=>{calls.push(url);return new Response(JSON.stringify({success:true,data:{}}),{headers:{'Content-Type':'application/json'}})});
  const sort={sortBy:'customerName',sortDirection:'asc',page:2};
  await marketingApi.campaigns({sortBy:'campaignName',sortDirection:'desc',page:3});
  await marketingApi.targets(7,sort);
  await marketingApi.logs(7,{...sort,channel:'email',status:'failed'});
  assert.deepEqual(calls,['/api/campaigns?sortBy=campaignName&sortDirection=desc&page=3','/api/campaigns/7/targets?sortBy=customerName&sortDirection=asc&page=2','/api/campaigns/7/delivery-logs?sortBy=customerName&sortDirection=asc&page=2&channel=email&status=failed']);
  const page=source('pages/CampaignPage.jsx'),detail=source('components/marketing/CampaignDetail.jsx');
  for(const body of [page,detail]){assert.match(body,/setSort\(\s*\(?old\)?\s*=>\s*nextSort\(old,\s*key\)\s*\);\s*setPage\(1\)/);assert.match(body,/sortKeys=\{/);}
  assert.match(detail,/api\.logs\(id,\s*\{\s*\.\.\.query,\s*page,\s*limit\s*\},\s*signal\)/);
  assert.match(detail,/api\.targets\(id,\s*\{\s*\.\.\.query,\s*page,\s*limit\s*\},\s*signal\)/);
  assert.match(detail,/maskRecipient\(r.recipient\)/);
});
test('checkout and message delivery are separated without losing campaign actions or role guards',()=>{
  const detail=source('components/marketing/CampaignDetail.jsx'),checkout=source('components/marketing/CheckoutApproval.jsx');
  assert.match(detail,/tab\s*===\s*(['\"])overview\1\s*&&\s*\(?\s*<CheckoutApproval/);
  assert.match(detail,/tab\s*===\s*(['\"])delivery\1\s*&&\s*\(?\s*<>/);
  assert.match(detail,/owner\s*&&\s*c\s*&&\s*allowed\.edit/);
  for(const call of ['freeze','transition','readiness','preview','summary'])assert.match(detail,new RegExp('api\\.'+call+'\\('));
  assert.doesNotMatch(detail,/api\.(?:simulate|testDelivery)\(/);
  for(const call of ['approveCheckout','revokeCheckout'])assert.doesNotMatch(checkout,new RegExp('marketingApi\\.'+call+'\\('));
  assert.match(checkout,/c.status==='active'/);
  assert.match(checkout,/<SummaryStrip items=/);
});
test('assistant and notification UI changes do not remove existing workflows',()=>{
  const ai=source('pages/AiAdvisorPage.jsx'),notif=source('pages/NotifikasiPage.jsx');
  assert.match(ai,/<Header title="AI Advisor">/);
  assert.match(notif,/<Header title="Notifikasi">/);
  assert.match(notif,/status==='all'&&!type\?'Total notifikasi':'Hasil filter'/);
  assert.doesNotMatch(notif,/Segarkan feed|Seluruh notifikasi akun ini|Total sesuai filter/);
  for(const call of ['list','detail','messages','create','ask','rename','remove'])assert.match(ai,new RegExp('api\\.'+call+'\\('));
  assert.doesNotMatch(notif,/api\.weekly\(/);
  for(const call of ['list','unread','read','readAll'])assert.match(notif,new RegExp('api\\.'+call+'\\('));
});
