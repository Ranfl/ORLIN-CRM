import test from 'node:test';
import assert from 'node:assert/strict';
import {userApi as api} from '../src/api/users.js';

const staff={id:'9007199254740993',role:'staff',name:'Staff Uji',username:'staff.uji',email:null,isActive:true,mustChangePassword:true};
test('all five user operations match backend: cookie, CSRF and exact payload',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async(path,opts)=>{
    assert.equal(opts.credentials,'include');
    assert.equal(opts.headers['X-ORLIN-CSRF'],opts.method==='GET'?undefined:'1');
    calls.push([opts.method,path,opts.body?JSON.parse(opts.body):undefined]);
    return new Response(JSON.stringify({success:true,data:opts.method==='GET'?[staff]:staff,message:'OK'}),{headers:{'Content-Type':'application/json'}});
  });
  const body={name:'Staff Uji',username:'staff.uji',email:null};
  assert.deepEqual(await api.list(),[staff]);
  await api.create({...body,password:'temporary-passphrase',role:'owner'});
  await api.update(staff,{...body,isActive:false});
  await api.status(staff,false);
  await api.resetPassword(staff,'temporary-passphrase-2');
  assert.deepEqual(calls,[
    ['GET','/api/users',undefined],
    ['POST','/api/users',{...body,password:'temporary-passphrase'}],
    ['PATCH','/api/users/9007199254740993',body],
    ['PATCH','/api/users/9007199254740993/status',{isActive:false}],
    ['POST','/api/users/9007199254740993/reset-password',{newPassword:'temporary-passphrase-2'}]
  ]);
});
test('owner, malformed id, nonboolean status never hit fetch',t=>{
  t.mock.method(globalThis,'fetch',()=>{throw new Error('unexpected network');});
  assert.throws(()=>api.update({...staff,role:'owner'},{name:'x'}),/Owner/);
  assert.throws(()=>api.status({...staff,role:'owner'},false),/Owner/);
  assert.throws(()=>api.resetPassword({...staff,role:'owner'},'pass'),/Owner/);
  assert.throws(()=>api.status(staff,'true'),/boolean/);
  assert.throws(()=>api.status({...staff,id:'../../admin'},true),/ID/);
});
test('malformed user list and forbidden backend error fail closed',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({success:true,data:{users:[staff]}}),{headers:{'Content-Type':'application/json'}}));
  await assert.rejects(()=>api.list(),/tidak valid/);
  globalThis.fetch=async()=>new Response(JSON.stringify({success:false,message:'Forbidden'}),{status:403,headers:{'Content-Type':'application/json'}});
  await assert.rejects(()=>api.list(),e=>e.status===403);
});
