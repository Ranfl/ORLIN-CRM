import test from 'node:test';
import assert from 'node:assert/strict';
import {analysisApi as a} from '../src/api/analysis.js';

test('all 11 analysis and insight API operations match hardened contract, with cookie and CSRF',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push([opts.method,url,opts.body?JSON.parse(opts.body):undefined]);
    assert.equal(opts.credentials,'include');
    assert.equal(opts.headers['X-ORLIN-CSRF'],opts.method==='POST'?'1':undefined);
    return new Response(JSON.stringify({success:true,data:{ok:true}}),{headers:{'Content-Type':'application/json'}});
  });
  assert.deepEqual(await a.list({page:1,limit:20,status:'completed',mode:'baseline'}),{ok:true});
  await a.detail(4);await a.summary(4);await a.profiles(4);await a.charts(4,{page:2,limit:500});
  await a.customers(4,{page:1,limit:100,segment:'AT_RISK',search:'Rani'});
  await a.customer(4,9);await a.modelInfo();
  await a.run({mode:'operational',referenceDate:'2026-12-19'});await a.insight(4);await a.generateNotifications(4);
  assert.deepEqual(calls,[
    ['GET','/api/analysis?page=1&limit=20&status=completed&mode=baseline',undefined],
    ['GET','/api/analysis/4',undefined],['GET','/api/analysis/4/summary',undefined],['GET','/api/analysis/4/profiles',undefined],
    ['GET','/api/analysis/4/charts?page=2&limit=500',undefined],['GET','/api/analysis/4/customers?page=1&limit=100&segment=AT_RISK&search=Rani',undefined],
    ['GET','/api/analysis/4/customers/9',undefined],['GET','/api/analysis/model-info',undefined],
    ['POST','/api/analysis/run',{mode:'operational',referenceDate:'2026-12-19'}],['GET','/api/crm-insights/4',undefined],
    ['POST','/api/crm-insights/4/generate-notifications',undefined],
  ]);
});
test('invalid analysis ID is rejected before network call', t=>{
  t.mock.method(globalThis,'fetch',()=>{throw new Error('must not fetch');});
  assert.throws(()=>a.detail('4/summary'),/ID analisis/);
  assert.throws(()=>a.customer(4,'../../x'),/ID analisis/);
});
test('a failed POST run does not automatically retry',async t=>{
  let count=0;
  t.mock.method(globalThis,'fetch',async ()=>{count++;return new Response(JSON.stringify({success:false,message:'Analisis lain sedang berjalan.'}),{status:409,headers:{'Content-Type':'application/json'}});});
  await assert.rejects(()=>a.run({mode:'baseline'}),e=>e.status===409);
  assert.equal(count,1);
});
