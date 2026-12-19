import test from 'node:test';
import assert from 'node:assert/strict';
import {coreApi as api} from '../src/api/core.js';
test('all 23 installed business endpoint operations use exact hardened methods and paths',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push([opts.method,url,opts.body?JSON.parse(opts.body):undefined]);
    assert.equal(opts.credentials,'include');
    assert.equal(opts.headers['X-ORLIN-CSRF'],opts.method==='GET'?undefined:'1');
    return new Response(JSON.stringify({success:true,data:{ok:true}}),{headers:{'Content-Type':'application/json'}});
  });
  const c={name:'Test',email:null,whatsapp:null}, s={serviceName:'Test',price:'1000.00'}, x={customerId:'1',transactionDate:'2026-06-01T10:00:00+07:00',items:[{serviceId:'2',quantity:1}]}, reason={reason:'Uji pembatalan',revision:1};
  assert.deepEqual(await api.dashboard('2026-06-30'),{ok:true});
  await api.insights(4); await api.customers({page:1,limit:10,status:'all'});
  await api.customer(7);await api.saveCustomer(null,c);await api.saveCustomer(7,c);await api.customerStatus(7,false);await api.customerStatus(7,true);
  await api.services({status:'active'});await api.service(2);await api.saveService(null,s);await api.saveService(2,s);await api.serviceStatus(2,false);await api.serviceStatus(2,true);
  await api.transactions({customerId:7,page:1});await api.transaction(9);await api.saveTransaction(null,x);await api.saveTransaction(9,{...x,revision:0});await api.cancelTransaction(9,reason);await api.history(9,{page:1,limit:10});await api.customerAnalysis(4,7);
  await api.overview({startDate:'2026-06-01',endDate:'2026-06-30'});await api.transactionReport({startDate:'2026-06-01',endDate:'2026-06-30'});
  assert.deepEqual(calls,[
    ['GET','/api/dashboard/summary?referenceDate=2026-06-30',undefined],
    ['GET','/api/crm-insights/4',undefined],
    ['GET','/api/customers?page=1&limit=10&status=all',undefined],
    ['GET','/api/customers/7',undefined],['POST','/api/customers',c],['PUT','/api/customers/7',c],['DELETE','/api/customers/7',undefined],['PATCH','/api/customers/7/reactivate',undefined],
    ['GET','/api/services?status=active',undefined],['GET','/api/services/2',undefined],['POST','/api/services',s],['PUT','/api/services/2',s],['DELETE','/api/services/2',undefined],['PATCH','/api/services/2/reactivate',undefined],
    ['GET','/api/transactions?customerId=7&page=1',undefined],['GET','/api/transactions/9',undefined],['POST','/api/transactions',x],['PUT','/api/transactions/9',{...x,revision:0}],['PATCH','/api/transactions/9/cancel',reason],['GET','/api/transactions/9/history?page=1&limit=10',undefined],
    ['GET','/api/analysis/4/customers/7',undefined],['GET','/api/reports/overview?startDate=2026-06-01&endDate=2026-06-30',undefined],['GET','/api/reports/transactions?startDate=2026-06-01&endDate=2026-06-30',undefined],
  ]);
});
