const test = require('node:test');
const assert = require('node:assert/strict');
const {listPublicServices} = require('../src/services/publicCatalog.service');

test('only active master rows are requested; public projection excludes every other field',async()=>{
  const Service={findAll:async options=>{
    assert.deepEqual(options,{where:{isActive:true},attributes:['serviceName','price','priceMax'],order:[['serviceName','ASC']],raw:true});
    return [{serviceName:'Layanan A',price:'15000.00',id:'1',serviceCode:'PRIVATE',created_at:'x',isActive:true}];
  }};
  assert.deepEqual(await listPublicServices(Service),[{serviceName:'Layanan A',price:'15000.00',priceMax:'15000.00'}]);
});
test('each call reflects updated master price and empty catalog, no static fallback',async()=>{
  let rows=[{serviceName:'A',price:'9000.50'}];
  const Service={findAll:async()=>rows};
  assert.equal((await listPublicServices(Service))[0].price,'9000.50');
  rows=[{serviceName:'A',price:'12000.00'}];
  assert.equal((await listPublicServices(Service))[0].price,'12000.00');
  rows=[];
  assert.deepEqual(await listPublicServices(Service),[]);
});
test('database error or corrupt price propagates, never fabricated pricing',async()=>{
  await assert.rejects(listPublicServices({findAll:async()=>{throw new Error('DB unavailable')}}),/DB unavailable/);
  await assert.rejects(listPublicServices({findAll:async()=>[{serviceName:'A',price:'invalid'}]}),/Invalid master service data/);
});

test('public HTTP route accepts anonymous GET and only exposes catalog, with no-store and no write route',async t=>{
  const express=require('express');
  const modelPath=require.resolve('../src/models/Service');
  const original=require.cache[modelPath];
  let rows=[{serviceName:'Layanan Uji',price:'15000.00',id:1,serviceCode:'INTERNAL'}];
  require.cache[modelPath]={id:modelPath,filename:modelPath,loaded:true,exports:{findAll:async()=>rows}};
  const routePath=require.resolve('../src/routes/public.routes');
  delete require.cache[routePath];
  const app=express();
  app.use('/api/public',require(routePath));
  app.use((_req,res)=>res.status(404).json({success:false}));
  app.use((_err,_req,res,_next)=>res.status(500).json({success:false,message:'Internal server error'}));
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    delete require.cache[routePath];
    if(original)require.cache[modelPath]=original;else delete require.cache[modelPath];
  });
  const endpoint='http://127.0.0.1:'+server.address().port+'/api/public/services';
  let response=await fetch(endpoint);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(await response.json(),{success:true,data:{services:[{serviceName:'Layanan Uji',price:'15000.00',priceMax:'15000.00'}]}});
  rows=[{serviceName:'Layanan Uji',price:'17500.00'}];
  response=await fetch(endpoint);
  assert.equal((await response.json()).data.services[0].price,'17500.00');
  assert.equal((await fetch(endpoint,{method:'POST'})).status,404);
  assert.equal((await fetch(endpoint+'/1')).status,404);
});
