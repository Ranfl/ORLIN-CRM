import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignPayload,initialCampaign,actionPolicy,operationalActionPolicy,campaignDatetime,dateFilterError,maskRecipient} from '../src/utils/marketingLogic.js';
const now=Date.parse('2026-12-19T09:00:00+07:00');
const opt={now,run:{id:4,status:'completed'},strategies:[{id:3,isActive:true,segment:{code:'AT_RISK'}}]};
const f={...initialCampaign(null,{analysisRunId:4,segmentCode:'AT_RISK',strategyId:3},now),campaignName:'Comeback',promotionValue:'15.25',whatsappEnabled:true,emailEnabled:false,whatsappMessage:'Halo',startDatetime:'2026-12-19T10:00',endDatetime:'2026-12-26T23:59'};
const payload=patch=>campaignPayload({...f,...patch},opt);
test('explicit WIB datetime, exact promotion and selected references',()=>{
  const p=payload({});assert.deepEqual(p,{campaignName:'Comeback',analysisRunId:'4',segmentCode:'AT_RISK',promotionStrategyId:'3',promotionType:'discount',promotionValue:'15.25',promotionUnit:'percent',maxUsesPerCustomer:1,offerDescription:null,startDatetime:'2026-12-19T10:00:00+07:00',endDatetime:'2026-12-26T23:59:00+07:00',whatsappEnabled:true,emailEnabled:false,whatsappEnabled:true,emailEnabled:false,whatsappMessage:'Halo',emailSubject:null,emailBody:null,deliveryMode:'live'});
});
test('reject incomplete or mismatched analysis and promotion strategy',()=>{
  assert.throws(()=>payload({analysisRunId:'5'}),/hasil analisis/);
  assert.throws(()=>payload({segmentCode:'LOYAL'}),/Strategi/);
  assert.throws(()=>payload({promotionStrategyId:'999'}),/Strategi/);
  assert.throws(()=>campaignPayload(f,{...opt,run:{id:4,status:'failed'}}),/hasil analisis/);
});
test('reject malformed/expired dates, non-WIB values and invalid filter ranges',()=>{
  for(const d of ['2026-02-30T12:00','2026-12-19T25:00','2026-12-19T10:00Z','2026-12-19T10:00:60'])assert.throws(()=>campaignDatetime(d),/tidak valid/);
  assert.equal(payload({startDatetime:'2026-12-19T09:00'}).startDatetime,'2026-12-19T09:00:00+07:00');
  assert.throws(()=>payload({startDatetime:'2026-12-19T08:59'}),/menit sekarang/);
  assert.throws(()=>payload({endDatetime:'2027-12-22T10:00'}),/366 hari/);
  assert.ok(dateFilterError('2026-12-20','2026-12-19'));
  assert.equal(dateFilterError('2026-12-20',''),'');
});
test('validate exact decimal, require voucher value, exclude obsolete types',()=>{
  for(const value of ['0','100.01','1.001','1e2','-1','1,5','10000000000000'])assert.throws(()=>payload({promotionValue:value}));
  assert.throws(()=>payload({promotionValue:''}),/nominal/);
  assert.throws(()=>payload({promotionType:'voucher',promotionValue:''}),/nominal/);
  assert.equal(payload({promotionType:'voucher',promotionValue:'10'}).promotionValue,'10');
  assert.throws(()=>payload({promotionType:'bundling'}),/Jenis promosi/);
  assert.equal(payload({promotionType:'none'}).promotionUnit,null);
  assert.equal(payload({promotionValue:'9999999999999.99',promotionUnit:'amount'}).promotionValue,'9999999999999.99');
});
test('channels require their messages and unused channel content is omitted',()=>{
  assert.throws(()=>payload({whatsappEnabled:false}),/channel/);
  assert.throws(()=>payload({whatsappMessage:''}),/WhatsApp/);
  assert.throws(()=>payload({emailEnabled:true,emailSubject:'bad\nsubject',emailBody:'x'}),/Subject/);
  assert.equal(payload({emailBody:'unused'}).emailBody,null);
  assert.equal(payload({emailEnabled:true,emailSubject:'Subject',emailBody:'Body'}).emailBody,'Body');
});
const summary=(n=0)=>({summary:{total:n,whatsapp:{simulated:n},email:{simulated:0}}});
const detail=(mode='simulation',status='draft',frozen=false)=>({campaign:{deliveryMode:mode,status,startDatetime:'2026-12-19T10:00:00+07:00',endDatetime:'2026-12-19T11:00:00+07:00'},targetFrozen:frozen});
const preview={eligibleTargets:5};
const ready=(mode,enabled=false)=>({mode,testReady:enabled,liveReady:enabled,actualDeliveryEnabled:enabled});
const policy=(mode,status,frozen,n=0,clock=now,owner=true,r=ready(mode))=>actionPolicy(detail(mode,status,frozen),preview,r,summary(n),owner,clock);
test('draft owner edit before freeze only, simulation after freeze only, schedule after simulated rows',()=>{
  assert.equal(policy('simulation','draft',false).edit,true);assert.equal(policy('simulation','draft',false).freeze,true);
  assert.equal(policy('simulation','draft',true).edit,false);assert.equal(policy('simulation','draft',true).simulate,true);
  assert.equal(policy('simulation','draft',true).schedule,false);assert.equal(policy('simulation','draft',true,5).schedule,true);
  assert.equal(policy('simulation','draft',true,5).simulate,false);
});
test('staff and unavailable resources fail closed for mutations',()=>{
  assert.ok(Object.values(policy('simulation','draft',false,0,now,false)).every(v=>!v));
  const p=actionPolicy(detail(),null,null,null,true,now);
  assert.equal(p.freeze,false);assert.equal(p.edit,false);assert.equal(p.schedule,false);
});
test('campaign detail can render before any API response, on refresh, or after a failed request',()=>{
  for(const missing of [null,undefined,{}]){
    for(const owner of [true,false]){
      const initial=actionPolicy(missing,missing,missing,missing,owner,now);
      assert.ok(Object.values(initial).every(v=>v===false));
      const readinessFirst=actionPolicy(missing,null,ready('live',true),null,owner,now);
      assert.ok(Object.values(readinessFirst).every(v=>v===false));
      const withoutReadiness=actionPolicy(detail('live','draft',true),preview,missing,summary(5),owner,now);
      assert.equal(withoutReadiness.schedule,false);
      assert.equal(withoutReadiness.start,false);
      const testWithoutReadiness=actionPolicy(detail('test','draft',true),preview,missing,summary(0),owner,now);
      assert.equal(testWithoutReadiness.test,false);
    }
  }
});
test('test and live can prepare but cannot dispatch or start without explicit backend readiness',()=>{
  assert.equal(policy('test','draft',false).freeze,true);
  assert.equal(policy('test','draft',true).test,false);
  assert.equal(policy('test','draft',true,0,now,true,ready('test',true)).test,true);
  assert.equal(policy('test','draft',true,5,now,true,ready('test',true)).schedule,false);
  assert.equal(policy('live','draft',false).freeze,true);
  assert.equal(policy('live','draft',true,5).schedule,false);
  assert.equal(policy('live','draft',true,5,now,true,{...ready('live',true),actualDeliveryEnabled:false}).schedule,false);
  assert.equal(policy('live','draft',true,5,now,true,ready('test',true)).schedule,false);
});
test('lifecycle respects start and end boundaries',()=>{
  const start=Date.parse('2026-12-19T10:00:00+07:00'),end=start+3600000;
  assert.equal(policy('simulation','scheduled',true,5,start-1).start,false);
  assert.equal(policy('simulation','scheduled',true,5,start).start,true);
  assert.equal(policy('simulation','scheduled',true,5,end).start,false);
  assert.equal(policy('simulation','active',true,5,end-1).complete,false);
  assert.equal(policy('simulation','active',true,5,end).complete,true);
  assert.equal(policy('simulation','completed',true,5,end).cancel,false);
  assert.equal(policy('live','active',true,0,end).cancel,true);
});
test('recipient display does not reveal full address or phone',()=>{
  assert.equal(maskRecipient('628123456789'),'•••• 6789');assert.equal(maskRecipient('name@example.com'),'n***@example.com');assert.equal(maskRecipient('N/A'),'—');
});

test('client operations exclude test execution and preserve archive cancellation',()=>{
 for(const mode of ['simulation','test']){
  const p=operationalActionPolicy(detail(mode,'draft',true),preview,ready(mode,true),summary(5),true,now);
  assert.equal(p.cancel,true);
  assert.ok(Object.entries(p).filter(([key])=>key!=='cancel').every(([,v])=>v===false));
 }
 const live=operationalActionPolicy(detail('live','draft',true),preview,ready('live'),summary(0),true,now);
 assert.equal(live.schedule,false);assert.equal(live.simulate,false);assert.equal(live.test,false);
});
