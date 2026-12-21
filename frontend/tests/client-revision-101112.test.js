import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rangePosition,profileForRun,SEGMENTS,orderedSegments} from '../src/utils/analysisLogic.js';
import {analysisApi} from '../src/api/analysis.js';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');

test('observed range uses real min/max and average, never invents a position for missing data',()=>{
  assert.equal(rangePosition({min:10,max:30,average:15}),25);
  assert.equal(rangePosition({min:0,max:0,average:0}),50);
  assert.equal(rangePosition({min:0,max:100,average:100}),100);
  assert.equal(rangePosition({min:0,max:100,average:0}),0);
  for(const s of [null,{min:null,max:30,average:15},{min:10,max:9,average:10},{min:10,max:30,average:31},{min:10,max:30,average:null}])assert.equal(rangePosition(s),null);
});

test('presentation palette preserves model mapping and genuine segment proportions including zero',()=>{
  const rows=orderedSegments([{code:'INACTIVE',total:194,percentage:97},{code:'VVIP',total:6,percentage:3},{code:'LOYAL',total:0,percentage:0},{code:'AT_RISK',total:0,percentage:0}]);
  assert.deepEqual(rows.map(r=>r.total),[6,0,0,194]);
  assert.deepEqual(rows.map(r=>r.percentage),[3,0,0,97]);
  assert.equal(new Set(SEGMENTS.map(s=>s.color)).size,4);
  for(const s of SEGMENTS){assert.ok(s.tint&&s.icon&&s.purpose);}
  const shared=source('components/analysis/AnalysisShared.jsx');
  assert.match(shared,/100\*Number\(s.total\)\/sum/);
  assert.match(shared,/rangePosition\(s\)/);
});

test('strategy profile uses only the selected run and segment; missing and zero are distinct',()=>{
  const a={analysisRunId:7,profiles:[{code:'LOYAL',total:10,eligibleActiveCustomers:9,averageMonetary:250000}]};
  const b={analysisRunId:8,profiles:[{code:'LOYAL',total:0,eligibleActiveCustomers:0,averageMonetary:null}]};
  assert.equal(profileForRun(a,'7','LOYAL').total,10);
  assert.equal(profileForRun(b,'8','LOYAL').total,0);
  assert.equal(profileForRun(a,'8','LOYAL'),null);
  assert.equal(profileForRun(b,'8','VVIP'),null);
  assert.equal(profileForRun(b,'','LOYAL'),null);
  assert.equal(profileForRun(null,'8','LOYAL'),null);
  const page=source('pages/StrategiPromosiPage.jsx');
  assert.match(page,/\['strategy-profiles',runId\]/);
  assert.match(page,/analysisApi\.profiles\(runId,signal\)/);
  assert.match(page,/profileForRun\(profiles.data,runId,code\)/);
  assert.match(page,/analysisRunId:runId/);
  assert.match(page,/user.role==='owner'&&context.run\?\.status==='completed'/);
  assert.match(page,/<StrategyProfile \{\.\.\.profileProps\} code=\{code\}/);
  assert.match(page,/<StrategyProfile \{\.\.\.profileProps\} code=\{s.segment\?\.code\} expanded/);
});

test('analysis history and customers send exact global sort keys to backend and preserve CSV query',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async url=>{calls.push(url);return new Response(JSON.stringify({success:true,data:{}}),{headers:{'Content-Type':'application/json'}})});
  await analysisApi.list({sortBy:'totalCustomers',sortDirection:'asc',page:2});
  await analysisApi.customers(7,{segment:'LOYAL',sortBy:'monetary',sortDirection:'desc',page:3});
  assert.deepEqual(calls,['/api/analysis?sortBy=totalCustomers&sortDirection=asc&page=2','/api/analysis/7/customers?segment=LOYAL&sortBy=monetary&sortDirection=desc&page=3']);
  const history=source('pages/RfmSegmentasiPage.jsx'),detail=source('pages/AnalysisDetailPage.jsx');
  for(const page of [history,detail]){
    assert.match(page,/setSort\(old=>nextSort\(old,key\)\);setPage\(1\)/);
    assert.match(page,/sortKeys=\{/);
    assert.match(page,/\.\.\.sort\}/);
  }
  assert.match(detail,/analysisApi\.customers\(run.id,\{\.\.\.query,page,limit\},s\)/);
  assert.match(detail,/useState\(initialTab\|\|'customers'\)/);
  assert.doesNotMatch(detail,/<(?:SegmentDistribution|RfmStatistics)\b/);
});

test('analysis charts keep sorting controls; CRM insight has no segment comparison table',()=>{
  const charts=source('components/analysis/AnalysisCharts.jsx'),insight=source('components/analysis/CRMInsight.jsx');
  assert.equal([...charts.matchAll(/<Table[^>]*sortKeys=/g)].length,2);
  assert.doesNotMatch(insight,/segmentChanges|Perbandingan Segmen/);
  assert.match(insight,/analysisApi\.insight\(/);
  assert.match(insight,/analysisApi\.generateNotifications\(/);
  assert.match(charts,/<details[^>]*><summary[^>]*>Identitas teknis model/);
});
