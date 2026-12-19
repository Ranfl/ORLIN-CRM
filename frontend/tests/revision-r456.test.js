import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaignActionGroups,actionPolicy} from '../src/utils/marketingLogic.js';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
test('RFM owns business aggregates; Analysis Detail owns evaluation and research views',()=>{
 const rfm=source('pages/RfmSegmentasiPage.jsx'),detail=source('pages/AnalysisDetailPage.jsx');
 assert.match(rfm,/<SegmentDistribution\b/);
 assert.match(rfm,/<RfmStatistics\b/);
 assert.doesNotMatch(rfm,/<Metrics\b/);
 assert.match(rfm,/compare&&.*silhouetteScore/);
 assert.doesNotMatch(detail,/<(?:SegmentDistribution|RfmStatistics)\b/);
 for(const tag of ['Metrics','RunMetadata','CustomerResults','ScatterPlot','ClusterProfiles','ModelInformation','CRMInsight'])assert.match(detail,new RegExp('<'+tag+'\\b'));
 assert.match(detail,/onOpenStrategy\(run\.id,segment==='all'\?null:segment\)/);
});
test('master services and period performance remain accessible via distinct tabs',()=>{
 const page=source('pages/ServicesPage.jsx');
 assert.match(page,/view==='master'/);
 assert.match(page,/view==='performance'/);
 for(const call of ['services','service','saveService','serviceStatus','transactionReport'])assert.match(page,new RegExp('coreApi\\.'+call+'\\('));
 assert.match(page,/top\.map\(/);
});
test('transaction charts remain available without blocking primary working list',()=>{
 const page=source('pages/TransaksiPage.jsx');
 assert.ok(page.indexOf('<Table headers={[\'Kode / Sumber\'')<page.indexOf('<Disclosure title="Ringkasan transaksi & grafik"'));
 assert.match(page,/<PeriodCharts overview=/);
 for(const call of ['transactions','saveTransaction','cancelTransaction','history','transactionReport','overview'])assert.match(page,new RegExp('coreApi\\.'+call+'\\('));
});
test('mode action groups partition all applicable operations, never duplicate or enable blocked actions',()=>{
 for(const [mode,expected] of [
  ['simulation',['freeze','simulate','schedule','start','complete','cancel']],
  ['test',['freeze','test','cancel']],
  ['live',['freeze','schedule','start','complete','cancel']]
 ]){
  const allowed={freeze:true,cancel:true,test:false,schedule:false,complete:false,start:false,simulate:false};
  const result=campaignActionGroups(mode,allowed);
  assert.deepEqual(result.ready,['freeze','cancel']);
  assert.deepEqual([...result.ready,...result.blocked].sort(),expected.sort());
  assert.ok(result.blocked.every(a=>allowed[a]!==true));
  assert.equal(new Set([...result.ready,...result.blocked]).size,expected.length);
 }
 assert.deepEqual(campaignActionGroups(null,{}),{ready:[],blocked:[]});
});
test('live/test staging still gated by actionPolicy; Staff has no enabled actions',()=>{
 const preview={eligibleTargets:10},summary={summary:{total:0,whatsapp:{simulated:0},email:{simulated:0}}};
 const c={campaign:{status:'draft',deliveryMode:'live',startDatetime:'2026-12-21T10:00:00+07:00',endDatetime:'2026-12-22T10:00:00+07:00'},targetFrozen:true};
 const readiness={mode:'live',liveReady:false,actualDeliveryEnabled:false};
 const now=Date.parse('2026-12-20T09:00:00+07:00');
 assert.deepEqual(campaignActionGroups('live',actionPolicy(c,preview,readiness,summary,true,now)).ready,['cancel']);
 assert.deepEqual(campaignActionGroups('live',actionPolicy(c,preview,readiness,summary,false,now)).ready,[]);
 const t={...c,campaign:{...c.campaign,deliveryMode:'test'}};
 assert.deepEqual(campaignActionGroups('test',actionPolicy(t,preview,{mode:'test',testReady:false,actualDeliveryEnabled:false},summary,true,now)).ready,['cancel']);
});
test('AI session management and technical context retained',()=>{
 const page=source('pages/AiAdvisorPage.jsx');
 for(const call of ['list','detail','messages','create','ask','rename','remove'])assert.match(page,new RegExp('api\\.'+call+'\\('));
 assert.match(page,/<details[^>]*><summary[^>]*>Konteks & model jawaban terakhir/);
 assert.match(page,/context\.usage\?\.totalTokens/);
});
test('notifications keep weekly generation, read actions and linked references',()=>{
 const page=source('pages/NotifikasiPage.jsx');
 for(const call of ['list','unread','read','readAll','weekly'])assert.match(page,new RegExp('api\\.'+call+'\\('));
 assert.match(page,/onOpenReference\(ref\)/);
 assert.match(page,/weekPeriod\(weekStart\)/);
});
