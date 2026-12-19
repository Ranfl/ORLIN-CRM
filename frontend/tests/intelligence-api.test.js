import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorApi as a,notificationApi as n,reportApi as r} from '../src/api/intelligence.js';
test('17 intelligence endpoints use hardened API paths, credentials and CSRF',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,o)=>{
  assert.equal(o.credentials,'include');assert.equal(o.headers['X-ORLIN-CSRF'],o.method==='GET'?undefined:'1');
  calls.push([o.method,url,o.body?JSON.parse(o.body):null]);
  return new Response(JSON.stringify({success:true,data:{ok:true}}),{headers:{'Content-Type':'application/json'}});
 });
 await a.list({page:1,limit:12});await a.detail(2);await a.messages(2,{page:3,limit:30});
 await a.create({});await a.rename(2,'CRM');await a.remove(2);await a.ask({message:'Lanjut',sessionId:'2'});
 await n.list({status:'unread',type:'campaign_started',page:1,limit:20});await n.unread();await n.read(3);await n.readAll();await n.weekly('2026-12-07');
 const q={startDate:'2026-01-01',endDate:'2026-06-30'};
 await r.summary({...q,analysisRunId:4});await r.overview(q);await r.transactions(q);await r.segmentation({analysisRunId:4});await r.campaigns(q);
 assert.deepEqual(calls,[
 ['GET','/api/ai-advisor/sessions?page=1&limit=12',null],['GET','/api/ai-advisor/sessions/2',null],['GET','/api/ai-advisor/sessions/2/messages?page=3&limit=30',null],
 ['POST','/api/ai-advisor/sessions',{}],['PATCH','/api/ai-advisor/sessions/2',{title:'CRM'}],['DELETE','/api/ai-advisor/sessions/2',null],['POST','/api/ai-advisor/ask',{message:'Lanjut',sessionId:'2'}],
 ['GET','/api/notifications?status=unread&type=campaign_started&page=1&limit=20',null],['GET','/api/notifications/unread-count',null],['PATCH','/api/notifications/3/read',null],['PATCH','/api/notifications/read-all',null],['POST','/api/notifications/generate-weekly-customers',{weekStart:'2026-12-07'}],
 ['GET','/api/reports/summary?startDate=2026-01-01&endDate=2026-06-30&analysisRunId=4',null],['GET','/api/reports/overview?startDate=2026-01-01&endDate=2026-06-30',null],['GET','/api/reports/transactions?startDate=2026-01-01&endDate=2026-06-30',null],['GET','/api/reports/segmentation?analysisRunId=4',null],['GET','/api/reports/campaigns?startDate=2026-01-01&endDate=2026-06-30',null]
 ]);
});
test('chat deletion accepts success without data',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({success:true,message:'deleted'}),{headers:{'Content-Type':'application/json'}}));
 assert.equal((await a.remove(2)).success,true);
});
test('invalid IDs rejected without a network request',t=>{
 t.mock.method(globalThis,'fetch',()=>{throw new Error('must not fetch');});
 assert.throws(()=>a.messages('../2',{}),/ID/);
 assert.throws(()=>n.read('0'),/ID/);
});
test('AI disabled, quota and conflict errors surface without auto-retrying',async t=>{
 let count=0,status=503;
 t.mock.method(globalThis,'fetch',async()=>{count++;return new Response(JSON.stringify({success:false,message:'Backend menolak'}),{status,headers:{'Content-Type':'application/json'}});});
 for(const code of [503,429,409]){status=code;await assert.rejects(()=>a.ask({message:'Prompt'}),e=>e.status===code);}
 assert.equal(count,3);
});
