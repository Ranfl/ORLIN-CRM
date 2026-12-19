import test from 'node:test';
import assert from 'node:assert/strict';
import {userId,staffTarget,profilePayload,passwordPayload,summarizeUsers,filterUserList,validateUserList} from '../src/utils/usersLogic.js';
test('unsigned bigint IDs preserve precision and reject invalid numeric IDs',()=>{
  assert.equal(userId('18446744073709551615'),'18446744073709551615');
  for(const v of [0,-1,NaN,1.1,9007199254740992,'001','18446744073709551616','1/2',null,{}])assert.throws(()=>userId(v));
  assert.throws(()=>staffTarget({id:1,role:'owner'}));
});
test('profile validation trims names, handles optional email and disallows invalid usernames',()=>{
  assert.deepEqual(profilePayload({name:' Staff ',username:' test.staff ',email:'  '}),{name:'Staff',username:'test.staff',email:null});
  for(const form of [{name:' ',username:'staff',email:''},{name:'Staff',username:'ab',email:''},{name:'Staff',username:'test staff',email:''},{name:'Staff',username:'staff',email:'bad'}])assert.throws(()=>profilePayload(form));
});
test('password validation preserves whitespace, enforces Unicode length and UTF-8 limit',()=>{
  const good='  temporary-pass  ';
  assert.equal(passwordPayload(good,good),good);
  assert.equal(passwordPayload('😀'.repeat(18),'😀'.repeat(18)).length,36);
  for(const v of ['short',' '.repeat(15),'😀'.repeat(19),'a'.repeat(73),'a'.repeat(15)+'\u0000'])assert.throws(()=>passwordPayload(v,v));
  assert.throws(()=>passwordPayload(good,good+'!'));
});
test('stats and filters use actual public data without invented account state',()=>{
  const users=[{id:1,role:'owner',name:'Owner ORLIN',username:'owner',email:null,isActive:true,mustChangePassword:false},{id:2,role:'staff',name:'Staff A',username:'staff.a',email:'a@example.test',isActive:false,mustChangePassword:true}];
  assert.equal(validateUserList(users),users);
  assert.deepEqual(summarizeUsers(users),{total:2,active:1,inactive:1,staff:1});
  assert.deepEqual(filterUserList(users,'staff','inactive','EXAMPLE'),[users[1]]);
  assert.deepEqual(filterUserList(users,'owner','inactive',''),[]);
  assert.throws(()=>validateUserList([{...users[0],isActive:1}]));
});
