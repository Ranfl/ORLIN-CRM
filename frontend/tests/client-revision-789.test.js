import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextSort,sortRows,serviceNames} from '../src/utils/tableSorting.js';
import {checkoutChoices,normalizeLocalTime,sourceLabel,serviceValueShares} from '../src/utils/transactionView.js';
import {coreApi} from '../src/api/core.js';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');

test('sort toggle, stable ties, numeric order and missing values',()=>{
 const rows=[{id:1,price:'100000.00',name:'Hair 10'},{id:2,price:'9000.00',name:'Hair 2'},{id:3,price:null,name:'Z'},{id:4,price:'9000.00',name:'Hair 2'}];
 const fields={name:r=>r.name,price:{get:r=>r.price,type:'number'}};
 assert.deepEqual(nextSort({sortBy:'name',sortDirection:'asc'},'name'),{sortBy:'name',sortDirection:'desc'});
 assert.deepEqual(nextSort({sortBy:'name',sortDirection:'desc'},'price'),{sortBy:'price',sortDirection:'asc'});
 assert.deepEqual(sortRows(rows,{sortBy:'price',sortDirection:'asc'},fields).map(r=>r.id),[2,4,1,3]);
 assert.deepEqual(sortRows(rows,{sortBy:'price',sortDirection:'desc'},fields).map(r=>r.id),[1,2,4,3]);
 assert.deepEqual(sortRows(rows,{sortBy:'name',sortDirection:'asc'},fields).map(r=>r.id),[2,4,1,3]);
 assert.deepEqual(rows.map(r=>r.id),[1,2,3,4]);
});

test('service performance sort keeps original ranking; service names can be displayed independently of item insertion order',()=>{
 const ranked=[{rank:1,name:'B',revenue:100},{rank:2,name:'A',revenue:200}];
 assert.deepEqual(sortRows(ranked,{sortBy:'name',sortDirection:'asc'},{name:r=>r.name}).map(r=>r.rank),[2,1]);
 assert.deepEqual(serviceNames([{service:{serviceName:'Spa'}},{service:{serviceName:'Blow'}}]).map(r=>r.service.serviceName),['Blow','Spa']);
});

test('checkout choices preserve original snapshot even if live offer uses same ID; normalize minute-only datetime',()=>{
 const original={promoCampaignId:12,promotionSnapshot:{campaignId:'12',campaignName:'Original',value:'10',unit:'percent'}};
 const live=[{campaignId:12,campaignName:'Current',value:'15'},{campaignId:21,campaignName:'Other'}];
 assert.deepEqual(checkoutChoices(live,original,true).map(r=>[r.campaignId,r.campaignName]),[['12','Original'],['21','Other']]);
 assert.equal(checkoutChoices(live,original,false)[0].value,'15');
 assert.equal(checkoutChoices([],original,true)[0].value,'10');
 assert.equal(normalizeLocalTime('2026-12-21T10:00'),'2026-12-21T10:00:00');
 assert.equal(normalizeLocalTime('2026-12-21T10:00:30'),'2026-12-21T10:00:30');
 assert.equal(sourceLabel('historical_import'),'Data lama (impor)');
});

test('chart proportions use all service value, not just top rows; never invent amounts for zero period',()=>{
 const top=[{id:1,serviceName:'A',revenue:150},{id:2,serviceName:'B',revenue:100},{id:3,serviceName:'C',revenue:0}];
 assert.deepEqual(serviceValueShares(top,500).map(r=>[r.name,r.percent,r.offset]),[['A',30,0],['B',20,30],['Layanan lainnya',50,50]]);
 assert.deepEqual(serviceValueShares([],0),[]);
 assert.deepEqual(serviceValueShares(top,100),[]);
 assert.equal(serviceValueShares([{id:1,serviceName:'A',revenue:100}],100).length,1);
});

test('paginated API passes selected sorting without changing auth or request method',async t=>{
 const calls=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  calls.push([url,options]);return new Response(JSON.stringify({success:true,data:{}}),{headers:{'content-type':'application/json'}});
 });
 await coreApi.customers({page:2,limit:10,sortBy:'name',sortDirection:'asc'});
 await coreApi.transactions({page:3,limit:25,sortBy:'totalAmount',sortDirection:'desc',source:'manual'});
 for(const [index,field,dir] of [[0,'name','asc'],[1,'totalAmount','desc']]){
  const url=new URL(calls[index][0],'http://app.local');
  assert.equal(url.searchParams.get('sortBy'),field);
  assert.equal(url.searchParams.get('sortDirection'),dir);
  assert.equal(calls[index][1].method,'GET');
  assert.equal(calls[index][1].credentials,'include');
 }
 assert.equal(new URL(calls[1][0],'http://app.local').searchParams.get('page'),'3');
});

test('primary tables bind sorting, reset page, preserve export filters and Owner guards',()=>{
 const c=source('pages/CustomersPage.jsx'),s=source('pages/ServicesPage.jsx'),t=source('pages/TransaksiPage.jsx'),ui=source('components/CoreUI.jsx');
 for(const file of [c,s,t])assert.match(file,/sortKeys\s*=\s*\{/);
 for(const file of [c,t]){
  assert.match(file,/\.\.\.sort\s*\}/);
  assert.match(file,/const changeSort\s*=.*setPage\(1\)/);
  assert.match(file,/\.\.\.query,page,limit/);
 }
 assert.match(ui,/aria-sort=\{ariaSort\}/);
 assert.match(ui,/onClick=\{\(\)=>onSort\(key\)\}/);
 assert.match(c,/owner\s*&&\s*<MasterDeleteAction/);
 assert.match(s,/sortRows\(result.services,masterSort,masterSortFields\)/);
 assert.match(s,/rankedServices\.map/);
 assert.match(t,/owner\s*&&\s*<IconAction icon="cancel"/);
 assert.match(t,/checkoutChoices\(promos.data\?\.offers,original,sameOriginal\)/);
});
