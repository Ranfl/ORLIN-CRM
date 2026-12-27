import test from 'node:test';
import assert from 'node:assert/strict';
import { publicCatalogApi } from '../src/api/publicCatalog.js';
import { validateCatalog, categoryForName, categorySummary, filterCatalog, featuredServices } from '../src/utils/publicCatalogLogic.js';
import { money } from '../src/utils/coreLogic.js';

test('public API uses anonymous, uncached, read-only request and preserves exact master price',async t=>{
  const row={serviceName:'Hairmask',price:'1234567890123.45'};
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.equal(url,'/api/public/services');
    assert.equal(opts.method,'GET');
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.cache,'no-store');
    assert.equal(opts.headers['X-ORLIN-CSRF'],undefined);
    return new Response(JSON.stringify({success:true,data:{services:[row]}}),{headers:{'Content-Type':'application/json'}});
  });
  assert.deepEqual(await publicCatalogApi.list(),[{...row,priceMax:row.price,cat:'hair'}]);
  assert.equal(money(row.price),'Rp 1.234.567.890.123,45');
});
test('master category view preserves unknown services and all counts; minimum is calculated from master prices',()=>{
  const all=validateCatalog({services:[
    {serviceName:'Potong Rambut',price:'90000.00'},
    {serviceName:'Kramas',price:'15000.50'},
    {serviceName:'Smoothing',price:'100000.00'},
    {serviceName:'Facial Organik',price:'25000.00'},
    {serviceName:'Rias Pengantin',price:'500000.00'},
    {serviceName:'Layanan baru',price:'0.00'},
  ]});
  assert.equal(categoryForName('Rias Pengantin'),'bridal');
  assert.equal(filterCatalog(all,'all').length,6);
  assert.deepEqual(categorySummary(all,'hair'),{count:2,lowest:'15000.50'});
  assert.deepEqual(categorySummary(all,'other'),{count:1,lowest:'0.00'});
  assert.deepEqual(categorySummary([],'hair'),{count:0,lowest:null});
  assert.equal(featuredServices(all).length,2);
  assert.deepEqual(featuredServices([]),[]);
});
test('no fallback to sample prices on empty data, corrupt data or server failure',async t=>{
  assert.deepEqual(validateCatalog({services:[]}),[]);
  for (const value of [null,'15000',{}, {services:[{serviceName:'X',price:'n/a'}]}])assert.throws(()=>validateCatalog(value));
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({success:false,message:'Internal server error'}),{status:500,headers:{'Content-Type':'application/json'}}));
  await assert.rejects(publicCatalogApi.list(),e=>e.status===500);
});
