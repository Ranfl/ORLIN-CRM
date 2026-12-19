import test from 'node:test';
import assert from 'node:assert/strict';
import {money,wibLocal,showDate,transactionPayload,editableTransaction,estimatedTotal,csvCell,csvText,collectPages} from '../src/utils/coreLogic.js';

const form={customerId:'1',transactionDate:'2026-06-01T10:15',items:[{serviceId:'2',quantity:'3'}]};
test('WIB representation does not depend on the browser timezone',()=>{
  assert.equal(wibLocal('2026-06-30T18:30:00Z'),'2026-07-01T01:30:00');
  assert.equal(showDate('2026-06-30T18:30:00Z'),'2026-07-01 01:30 WIB');
  assert.equal(showDate('2026-06-30'),'2026-06-30');
});
test('money preserves decimal text without floating-point rounding',()=>{
  assert.equal(money('59215000.50'),'Rp 59.215.000,50');
  assert.equal(money('0.00'),'Rp 0');
  assert.equal(money(null),'—');
});
test('create uses backend ID/quantity, WIB offset and no computed nominal',()=>{
  assert.deepEqual(transactionPayload(form),{customerId:'1',transactionDate:'2026-06-01T10:15:00+07:00',items:[{serviceId:'2',quantity:3}]});
});
test('correction requires the optimistic concurrency revision and editable source',()=>{
  const original={source:'manual',status:'completed',revision:0};
  assert.equal(transactionPayload(form,original).revision,0);
  for(const tx of [{...original,source:'historical_import'},{...original,status:'cancelled'},{...original,revision:null},{...original,revision:-1}])
    assert.throws(()=>transactionPayload(form,tx));
  assert.equal(editableTransaction(original),true);
});
test('invalid quantity, duplicate services, missing customer and future dates are rejected',()=>{
  for(const f of [{...form,customerId:''},{...form,items:[]},{...form,items:[...form.items,...form.items]},{...form,items:[{serviceId:'1',quantity:'1001'}]},{...form,transactionDate:'9999-12-01T10:00'}])
    assert.throws(()=>transactionPayload(f));
});
test('correction estimate uses snapshot even when a master price changed or service inactive',()=>{
  const items=[{serviceId:'2',quantity:2},{serviceId:'3',quantity:3}];
  const services=[{id:2,price:'9999.99'},{id:3,price:'10.01'}];
  assert.equal(estimatedTotal(items,services,{items:[{serviceId:2,unitPrice:'0.10'}]}),'30.23');
  assert.equal(estimatedTotal([{serviceId:2,quantity:2}],[],{items:[{serviceId:2,unitPrice:'0.10'}]}),'0.20');
  assert.equal(estimatedTotal(items,[]),null);
});
test('CSV escapes quote/comma and neutralizes spreadsheet formula CSV cells',()=>{
  assert.equal(csvCell('Rani, "Orlin"'),'"Rani, ""Orlin"""');
  assert.equal(csvCell('=2+2'),'"\'=2+2"');
  assert.equal(csvCell(' +SUM(A1)'),'"\' +SUM(A1)"');
  assert.equal(csvText([['Nama',r=>r.name]],[{name:'Rani'}]),'\uFEFF"Nama"\r\n"Rani"');
});
test('export collects every filtered page in server order',async()=>{
  const result=await collectPages(async(page,limit)=>{
    assert.equal(limit,100);
    const rows=page===1?Array.from({length:100},(_,i)=>({id:i+1})):[{id:101}];
    return {customers:rows,pagination:{totalData:101,totalPages:2}};
  },'customers');
  assert.equal(result.length,101);assert.equal(result[100].id,101);
});
test('export refuses duplicate, truncated, changed, too large or aborted results',async()=>{
  const result=(rows,total,totalPages)=>({customers:rows,pagination:{totalData:total,totalPages}});
  await assert.rejects(collectPages(async()=>result([{id:1},{id:1}],2,1),'customers'),/Data berubah/);
  await assert.rejects(collectPages(async()=>result([],2,1),'customers'),/tidak lengkap/);
  await assert.rejects(collectPages(async p=>result([{id:p}],p===1?2:3,2),'customers'),/Data berubah/);
  await assert.rejects(collectPages(async()=>result([],10001,101),'customers'),/terlalu banyak/);
  const c=new AbortController();c.abort();
  await assert.rejects(collectPages(async()=>{throw Error('should not load');},'customers',c.signal),{name:'AbortError'});
});
