import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { deleteMasterPermanently } from '../src/api/masterDeletion.js';
import { acceptPageSession, discardPageSession, getSessionGeneration } from '../src/api/client.js';

test('permanent delete uses correct relative route, tab session and CSRF', async t => {
  discardPageSession();
  t.after(discardPageSession);
  acceptPageSession('a'.repeat(64),getSessionGeneration());
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(url);
    assert.equal(options.method,'DELETE');
    assert.equal(options.credentials,'include');
    assert.equal(options.headers['X-ORLIN-CSRF'],'1');
    assert.equal(options.headers['X-ORLIN-SESSION'],'a'.repeat(64));
    return new Response(JSON.stringify({success:true,message:'OK'}),{headers:{'Content-Type':'application/json'}});
  });
  await deleteMasterPermanently('customer','42');
  await deleteMasterPermanently('service',5);
  assert.deepEqual(calls,['/api/customers/42/permanent','/api/services/5/permanent']);
  for (const [kind,id] of [['customer','0'],['service','../9'],['user',1],['customer','9007199254740992']])
    assert.throws(()=>deleteMasterPermanently(kind,id),TypeError);
  assert.equal(calls.length,2);
});
test('409 propagated; never silently deactivates or reports success',async t=>{
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>{
    calls++;
    return new Response(JSON.stringify({success:false,code:'MASTER_HAS_HISTORY',message:'Master memiliki riwayat.'}),{status:409,headers:{'Content-Type':'application/json'}});
  });
  await assert.rejects(deleteMasterPermanently('customer',42),e=>e.status===409&&e.code==='MASTER_HAS_HISTORY');
  assert.equal(calls,1);
});
test('confirmation dialog and existing row actions stay present',()=>{
  const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
  const component=read('../src/components/MasterDeleteAction.jsx');
  assert.match(component,/confirmation !== 'HAPUS'/);
  assert.match(component,/disabled=\{task\.busy/);
  for (const page of ['CustomersPage','ServicesPage']) {
    const text=read('../src/pages/'+page+'.jsx');
    assert.match(text,/owner\s*&&[\s\S]*?<MasterDeleteAction/);
    assert.match(text,/open\(\s*['"]status['"]/);
    assert.match(text,/onDeleted=\{message\s*=>\s*\{\s*refresh\(\)/);
  }
});
