import test from 'node:test';
import assert from 'node:assert/strict';
import {operationalActionPolicy,LOG_STATES} from '../src/utils/marketingLogic.js';
const now=Date.parse('2026-12-22T09:00:00+07:00');
const c={targetsFrozenAt:'2026-12-22T08:00:00+07:00',deliveryMode:'live',status:'draft',startDatetime:'2026-12-22T10:00:00+07:00',endDatetime:'2026-12-22T12:00:00+07:00'};
const ready={mode:'live',liveReady:true,actualDeliveryEnabled:true},summary={summary:{total:0}};
const policy=(preview,owner=true,campaign=c,clock=now)=>operationalActionPolicy({campaign,targetFrozen:true,targetCount:1},preview,ready,summary,owner,clock);
test('live schedule requires current consent count, provider readiness and owner',()=>{
 assert.equal(policy(null).schedule,false);
 assert.equal(policy({eligibleTargets:1,consentedTargets:0}).schedule,false);
 assert.equal(policy({eligibleTargets:1,consentedTargets:1},false).schedule,false);
 assert.equal(policy({eligibleTargets:1,consentedTargets:1}).schedule,true);
 assert.equal(policy({eligibleTargets:1,consentedTargets:1}).simulate,false);
 assert.equal(policy({eligibleTargets:1,consentedTargets:1}).test,false);
});
test('legacy campaigns cannot start; accepted and delivered are distinct labels',()=>{
 const scheduled={...c,status:'scheduled'},clock=Date.parse(c.startDatetime);
 assert.equal(policy({},true,scheduled,clock).start,false);
 assert.equal(policy({},true,{...scheduled,liveAuthorizedAt:new Date(now)},clock).start,true);
 assert.notEqual(LOG_STATES.accepted,LOG_STATES.delivered);
 assert.ok(LOG_STATES.unknown);
});
