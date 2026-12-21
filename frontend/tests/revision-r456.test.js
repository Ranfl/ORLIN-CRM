import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaignActionGroups,actionPolicy} from '../src/utils/marketingLogic.js';
// Source assertions allow both compact and Prettier-style formatting.
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
test('RFM owns business aggregates; Analysis Detail owns evaluation and research views',()=>{
 const rfm=source('pages/RfmSegmentasiPage.jsx'),detail=source('pages/AnalysisDetailPage.jsx');
 assert.match(rfm,/<SegmentDistribution\b/);
 assert.match(rfm,/<RfmStatistics\b/);
 assert.doesNotMatch(rfm,/<Metrics\b/);
 assert.match(rfm,/showCompare\s*&&\s*\(?\s*<>\s*<Cell>\s*\{\s*metricText\(\s*r\.silhouetteScore\s*,\s*4\s*,?\s*\)/);
 assert.doesNotMatch(detail,/<(?:SegmentDistribution|RfmStatistics)\b/);
 for(const tag of ['Metrics','RunMetadata','CustomerResults','ScatterPlot','ClusterProfiles','ModelInformation','CRMInsight'])assert.match(detail,new RegExp('<'+tag+'\\b'));
 assert.match(detail,/onOpenStrategy\(\s*run\.id\s*,\s*segment\s*===\s*(['"])all\1\s*\?\s*null\s*:\s*segment\s*,?\s*\)/);
});
test('master services and period performance remain accessible via distinct tabs',()=>{
 const page=source('pages/ServicesPage.jsx');
 assert.match(page,/view\s*===\s*(['"])master\1/);
 assert.match(page,/view\s*===\s*(['"])performance\1/);
 for(const call of ['services','service','saveService','serviceStatus','transactionReport'])assert.match(page,new RegExp('coreApi\\.'+call+'\\('));
 assert.match(page,/top\.map\(/);
});
test('transaction charts remain available without blocking primary working list',()=>{
 const page=source('pages/TransaksiPage.jsx');
 const listIndex=page.search(/<Table\b\s+headers\s*=\s*\{\s*\[\s*(['"])Kode \/ Sumber\1/);
 const chartIndex=page.search(/<Disclosure\b\s+title\s*=\s*(['"])Ringkasan transaksi & grafik\1/);
 assert.ok(listIndex>=0,'Primary transaction table is missing');
 assert.ok(chartIndex>=0,'Transaction charts disclosure is missing');
 assert.ok(listIndex<chartIndex,'Primary transaction table must precede charts');
 assert.match(page,/<PeriodCharts\b\s+overview\s*=/);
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
 assert.match(page,/<details\b[^>]*>\s*<summary\b[^>]*>\s*Data\s+acuan\s+jawaban\s+terakhir\s*<\/summary>/);
 assert.match(page,/context\.usage\?\.totalTokens/);
});
test('notifications use automatic weekly generation and keep read actions and linked references',()=>{
 const page=source('pages/NotifikasiPage.jsx');
 for(const call of ['list','unread','read','readAll'])assert.match(page,new RegExp('api\\.'+call+'\\('));
 assert.match(page,/onOpenReference\(\s*ref\s*,?\s*\)/);
 assert.doesNotMatch(page,/api\.weekly\(|weekPeriod\(/);
});
