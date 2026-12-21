import test from 'node:test';
import assert from 'node:assert/strict';
import {BASELINE,SEGMENTS,analysisPayload,rollingStart,isDateOnly,validRunId,orderedSegments,metricText,percentText,ppText,collectScatter,analysisCustomerColumns,scatterDomain} from '../src/utils/analysisLogic.js';
import {readAnalysisSelection,setAnalysisSelection} from '../src/routing/routes.js';
import {csvText} from '../src/utils/coreLogic.js';

const today='2026-12-19';

test('baseline request never accepts custom overrides and retains the locked period',()=>{
  assert.deepEqual(BASELINE,{startDate:'2023-07-01',endDate:'2026-06-30',referenceDate:'2026-06-30'});
  assert.deepEqual(analysisPayload({mode:'baseline',name:' ',startDate:'2025-01-01'},today),{mode:'baseline'});
  assert.throws(()=>analysisPayload({mode:'baseline'},'2026-01-01'));
});
test('rolling 36-month date follows backend end-of-month clamping and exclusive lower boundary',()=>{
  assert.equal(rollingStart('2026-12-19'),'2023-12-20');
  assert.equal(rollingStart('2026-06-30'),'2023-07-01');
  assert.equal(rollingStart('2024-02-29'),'2021-03-01');
  assert.equal(rollingStart('2023-02-28'),'2020-02-29');
  assert.deepEqual(analysisPayload({mode:'operational',name:' New run ',referenceDate:'2026-06-30'},today),{mode:'operational',name:'New run',referenceDate:'2026-06-30'});
});
test('custom sends exact dates and defaults reference to endDate',()=>{
  const f={mode:'custom',startDate:'2026-01-01',endDate:'2026-06-30'};
  assert.deepEqual(analysisPayload(f,today),{...f,referenceDate:'2026-06-30'});
  assert.deepEqual(analysisPayload({...f,referenceDate:'2026-07-31'},today),{...f,referenceDate:'2026-07-31'});
});
test('invalid dates, future reference, reversed order, overly long period and invalid mode are rejected',()=>{
  assert.equal(isDateOnly('2026-02-29'),false);
  assert.equal(isDateOnly('2024-02-29'),true);
  assert.equal(isDateOnly('2026-04-31'),false);
  assert.equal(isDateOnly('2026-6-1'),false);
  const f={mode:'custom',startDate:'2026-01-01',endDate:'2026-06-30',referenceDate:'2026-06-30'};
  for(const overrides of [{startDate:'2026-07-01'},{referenceDate:'2027-01-01'},{referenceDate:'2026-01-01'},{startDate:'2015-01-01'},{mode:'legacy'},{name:'a'.repeat(151)}])
    assert.throws(()=>analysisPayload({...f,...overrides},today));
});
test('metric null is not zero and changes retain percentage-point units',()=>{
  assert.equal(metricText(null),'—');assert.equal(metricText(0),'0');assert.equal(percentText(null),'—');
  assert.equal(percentText(41),'41%');assert.equal(ppText(4.5),'+4,5 pp');assert.equal(ppText(-5),'-5 pp');
});
test('segment mapping matches trained model, even if backend distribution is sorted by count',()=>{
  assert.deepEqual(Object.fromEntries(SEGMENTS.map(s=>[s.cluster,s.code])),{0:'VVIP',1:'AT_RISK',2:'INACTIVE',3:'LOYAL'});
  const rows=orderedSegments([{code:'AT_RISK',total:82,percentage:41},{code:'LOYAL',total:101,percentage:50.5}]);
  assert.equal(rows.find(s=>s.code==='VVIP').total,0);assert.equal(rows.find(s=>s.code==='LOYAL').total,101);
});
test('scatter fetches every page without deduplicating identical coordinates',async()=>{
  const item={clusterNumber:3,segmentCode:'LOYAL',recency:15,frequency:3,monetary:100000};
  const calls=[];
  const rows=await collectScatter(async (page,limit)=>{calls.push([page,limit]);return {pagination:{page,totalData:501},scatterPoints:Array.from({length:page===1?500:1},()=>item)};},undefined,501);
  assert.deepEqual(calls,[[1,500],[2,500]]);
  assert.equal(rows.length,501);assert.equal(scatterDomain(rows,'recency'),15);
  assert.equal(scatterDomain([],'monetary'),1);
});
test('scatter rejects incomplete pages, wrong segment mapping and invalid numeric values',async()=>{
  const shape=(rows)=>({pagination:{page:1,totalData:1},scatterPoints:rows});
  await assert.rejects(()=>collectScatter(async()=>shape([]),undefined,1),/Pagination/);
  const item={clusterNumber:3,segmentCode:'LOYAL',recency:0,frequency:1,monetary:10};
  for (const wrong of [{segmentCode:'VVIP'},{recency:NaN},{frequency:-1}])
    await assert.rejects(()=>collectScatter(async()=>shape([{...item,...wrong}]),undefined,1),/Titik cluster/);
  await assert.rejects(()=>collectScatter(async()=>shape([]),undefined,5001),/Jumlah pelanggan/);
});
test('run selection URL retains run/segment and insight entry, and clears on leaving module',()=>{
  const url=new URL('http://localhost:5173/#analysis-detail');
  setAnalysisSelection(url,'analysis-detail',4,'AT_RISK');
  assert.deepEqual(readAnalysisSelection(url),{id:'4',segment:'AT_RISK',tab:null});
  setAnalysisSelection(url,'analysis-detail','4',null,'insights');
  assert.deepEqual(readAnalysisSelection(url),{id:'4',segment:null,tab:'insights'});
  url.hash='dashboard';setAnalysisSelection(url,'dashboard',4);
  assert.deepEqual(readAnalysisSelection(url),{id:null,segment:null,tab:null});
  assert.equal(url.search,'');
  for(const id of ['4/other','../4','0','4.2','1e3','9007199254740992',null]) assert.equal(validRunId(id),null);
});
test('CSV includes run identity, actual metrics and no contact info',()=>{
  const run={id:4,analysisMode:'legacy',isBaseline:true,...BASELINE};
  const row={id:10,customer:{id:1,customerCode:'C001',name:'=NAME()',email:'private@example.com'},rfmResult:{recency:2,frequency:10,monetary:'100000.00'},clusterNumber:0,segment:{code:'VVIP'},silhouetteValue:null};
  const csv=csvText(analysisCustomerColumns(run,{technical:true}),[row]);
  assert.ok(csv.includes('Baseline penelitian'));assert.ok(csv.includes('100000.00'));
  assert.ok(!csv.includes('private@example.com'));assert.ok(csv.includes("'=NAME()"));
});
