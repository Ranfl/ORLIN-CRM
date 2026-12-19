import test from 'node:test';
import assert from 'node:assert/strict';
import {marketingApi as m} from '../src/api/marketing.js';
test('all 18 marketing operations use hardened paths, cookies, CSRF and correct methods',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    assert.equal(opt.credentials,'include');assert.equal(opt.headers['X-ORLIN-CSRF'],opt.method==='GET'?undefined:'1');
    calls.push([opt.method,url,opt.body?JSON.parse(opt.body):null]);
    return new Response(JSON.stringify({success:true,data:{ok:true}}),{headers:{'Content-Type':'application/json'}});
  });
  const body={campaignName:'Test'};
  await m.strategies('all');await m.strategies('AT_RISK');await m.strategy(3);
  await m.campaigns({page:2,limit:20,status:'draft',deliveryMode:'simulation'});
  await m.campaign(5);await m.readiness(5);await m.preview(5);await m.targets(5,{page:1,limit:20});await m.summary(5);await m.logs(5,{channel:'email',status:'simulated'});
  await m.save(null,body);await m.save(5,body);await m.freeze(5);await m.simulate(5);await m.testDelivery(5);
  for(const action of ['schedule','start','complete','cancel'])await m.transition(5,action);
  assert.deepEqual(calls,[
    ['GET','/api/promotion-strategies',null],['GET','/api/promotion-strategies?segment=AT_RISK',null],['GET','/api/promotion-strategies/3',null],
    ['GET','/api/campaigns?page=2&limit=20&status=draft&deliveryMode=simulation',null],
    ...['','/delivery-readiness','/target-preview','/targets?page=1&limit=20','/delivery-summary','/delivery-logs?channel=email&status=simulated'].map(s=>['GET','/api/campaigns/5'+s,null]),
    ['POST','/api/campaigns',body],['PUT','/api/campaigns/5',body],
    ...['generate-targets','simulate','test-delivery'].map(s=>['POST','/api/campaigns/5/'+s,null]),
    ...['schedule','start','complete','cancel'].map(s=>['PATCH','/api/campaigns/5/'+s,null])
  ]);
});
test('invalid ids and lifecycle operations never hit API',t=>{
  t.mock.method(globalThis,'fetch',()=>{throw new Error('must not fetch');});
  assert.throws(()=>m.campaign('../5'),/ID marketing/);
  assert.throws(()=>m.transition(5,'delete'),/Aksi campaign/);
});
test('provider denial is propagated, no automatic retry',async t=>{
  let count=0;
  t.mock.method(globalThis,'fetch',async()=>{count++;return new Response(JSON.stringify({success:false,message:'Pengiriman aktual dinonaktifkan'}),{status:403,headers:{'Content-Type':'application/json'}});});
  await assert.rejects(()=>m.testDelivery(5),e=>e.status===403);
  assert.equal(count,1);
});
