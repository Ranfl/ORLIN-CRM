import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignWorkflow} from '../src/utils/campaignWorkflow.js';
import {operationalActionPolicy} from '../src/utils/marketingLogic.js';
import {readAnalysisSelection,setAnalysisSelection} from '../src/routing/routes.js';
const now=Date.parse('2026-12-22T09:00:00+07:00');
const campaign={deliveryMode:'live',status:'draft',startDatetime:'2026-12-22T10:00:00+07:00',endDatetime:'2026-12-22T12:00:00+07:00',targetsFrozenAt:'2026-12-22T08:00:00+07:00',whatsappEnabled:true,emailEnabled:true};
const detail={campaign,targetFrozen:true,targetCount:10};
const readiness={mode:'live',liveReady:true,actualDeliveryEnabled:true,channels:{whatsapp:{liveReady:true},email:{liveReady:true}}};
const preview={eligibleTargets:10,consentedTargets:4};
const summary={summary:{total:0}};
function evaluate(options={}){
 const {owner=true,...rest}=options;
 const data={detail,preview,readiness,summary,now,...rest};
 const allowed=operationalActionPolicy(data.detail,data.preview,data.readiness,data.summary,owner,data.now);
 return {allowed,...campaignWorkflow({...data,allowed})};
}
test('verified live setup permits scheduling for Owner only',()=>{
 assert.equal(evaluate().allowed.schedule,true);
 assert.equal(evaluate().title,'Siap dijadwalkan');
 assert.equal(evaluate({owner:false}).allowed.schedule,false);
});
test('schedule fails closed until exact frozen marker, nonempty targets and empty dispatch history are verified',()=>{
 for(const d of [{...detail,campaign:{...campaign,targetsFrozenAt:null}},{...detail,targetCount:0}]){
  assert.equal(evaluate({detail:d}).allowed.schedule,false);
  assert.equal(evaluate({detail:d}).title,'Target perlu diperbarui');
 }
 assert.equal(evaluate({summary:null}).allowed.schedule,false);
 assert.match(evaluate({summary:null}).title,/riwayat/);
 assert.equal(evaluate({summary:{summary:{total:2}}}).allowed.schedule,false);
 assert.match(evaluate({summary:{summary:{total:2}}}).title,/riwayat/);
});
test('draft shows missing consent and specific unconfigured channel without inventing readiness',()=>{
 const result=evaluate({preview:{eligibleTargets:10,consentedTargets:0},readiness:{...readiness,liveReady:false,actualDeliveryEnabled:false,channels:{whatsapp:{liveReady:true},email:{liveReady:false}}}});
 assert.equal(result.allowed.schedule,false);
 assert.deepEqual(result.checks.map(c=>c.label),['Pelanggan sasaran','Layanan pengiriman','Jadwal campaign']);
 const target=result.checks.find(c=>c.key==='targets');
 assert.equal(target.ready,false);
 assert.equal(target.needsRecipientReview,true);
 assert.match(target.text,/data pelanggan/);
 assert.match(result.checks.find(c=>c.label==='Layanan pengiriman').text,/Email belum siap/);
 assert.doesNotMatch(result.checks.find(c=>c.label==='Layanan pengiriman').text,/WhatsApp belum siap/);
 assert.equal(evaluate({preview:null,readiness:null}).checks[0].ready,null);
 assert.equal(evaluate({preview:null,readiness:null}).checks[1].ready,null);
});
test('recipient eligibility remains enforced without a separate consent card or unnecessary warning',()=>{
 const ready=evaluate();
 assert.equal(ready.checks.length,3);
 assert.equal(ready.checks[0].ready,true);
 assert.equal(ready.checks[0].needsRecipientReview,false);
 assert.doesNotMatch(ready.checks[0].text,/izin|persetujuan/i);
 const noRecipients=evaluate({preview:{eligibleTargets:10,consentedTargets:0}});
 assert.equal(noRecipients.allowed.schedule,false);
 assert.equal(noRecipients.checks[0].needsRecipientReview,true);
 const beforeLock=evaluate({detail:{...detail,targetFrozen:false,targetCount:0,campaign:{...campaign,targetsFrozenAt:null}},preview:{eligibleTargets:10,consentedTargets:0}});
 assert.equal(beforeLock.allowed.freeze,true);
 assert.equal(beforeLock.checks[0].needsRecipientReview,false);
 assert.doesNotMatch(beforeLock.checks[0].text,/izin|persetujuan/i);
});
test('unfrozen draft, expired dates, and archived campaign have different next steps',()=>{
 assert.equal(evaluate({detail:{...detail,targetFrozen:false,targetCount:0,campaign:{...campaign,targetsFrozenAt:null}}}).allowed.freeze,true);
 assert.equal(evaluate({detail:{...detail,targetFrozen:false}}).title,'Kunci daftar pelanggan');
 assert.equal(evaluate({now:Date.parse(campaign.startDatetime)}).allowed.schedule,false);
 assert.equal(evaluate({now:Date.parse(campaign.startDatetime),detail:{...detail,targetFrozen:false}}).allowed.freeze,false);
 assert.equal(evaluate({now:Date.parse(campaign.startDatetime)}).title,'Perbarui periode campaign');
 const archived=evaluate({detail:{...detail,campaign:{...campaign,deliveryMode:'simulation'}}});
 assert.match(archived.title,/pengujian/);
 assert.equal(archived.allowed.schedule,false);
});
test('scheduled workflow distinguishes authorization, waiting, active window and expiration',()=>{
 const d={...detail,campaign:{...campaign,status:'scheduled',liveAuthorizedAt:campaign.targetsFrozenAt}};
 assert.match(evaluate({detail:{...d,campaign:{...d.campaign,liveAuthorizedAt:null}}}).title,/izin/);
 assert.match(evaluate({detail:d}).title,/Menunggu/);
 assert.equal(evaluate({detail:d}).allowed.start,false);
 const started=evaluate({detail:d,now:Date.parse(campaign.startDatetime)});
 assert.equal(started.allowed.start,true);
 assert.match(started.title,/tiba/);
 assert.equal(evaluate({detail:d,now:Date.parse(campaign.endDatetime)}).allowed.start,false);
});
test('finished and cancelled campaigns are not restartable; active status does not imply delivery',()=>{
 for(const status of ['completed','cancelled']){
  const result=evaluate({detail:{...detail,campaign:{...campaign,status}}});
  assert.equal(result.allowed.start,false);
  assert.equal(result.allowed.schedule,false);
  assert.equal(result.allowed.cancel,false);
 }
 const active=evaluate({detail:{...detail,campaign:{...campaign,status:'active'}}});
 assert.match(active.description,/riwayat pengiriman/);
});
test('strategy navigation preserves exact analysis ID and supported segment without analysis tab',()=>{
 const url=new URL('http://localhost/#strategi-promosi');
 setAnalysisSelection(url,'strategi-promosi','7','AT_RISK','insights');
 assert.deepEqual(readAnalysisSelection(url),{id:'7',segment:'AT_RISK',tab:null});
 setAnalysisSelection(url,'strategi-promosi','7','invalid','insights');
 assert.deepEqual(readAnalysisSelection(url),{id:'7',segment:null,tab:null});
 url.hash='campaign';setAnalysisSelection(url,'campaign','7','AT_RISK');
 assert.deepEqual(readAnalysisSelection(url),{id:null,segment:null,tab:null});
});
