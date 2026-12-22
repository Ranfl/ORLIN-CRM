const test=require('node:test'),assert=require('node:assert/strict');
const {weeklyActivity}=require('../src/utils/dashboardActivity');
test('weekly periods are consecutive calendar windows, exactly seven days and zero-filled',()=>{
  const result=weeklyActivity([
    {date:'2026-12-08',transactions:'2',revenue:'100.20'},
    {date:'2026-12-14',transactions:1,revenue:'200.05'},
    {date:'2026-12-15',transactions:1,revenue:'0.10'},
    {date:'2026-12-21',transactions:3,revenue:'9999999999999.99'},
    {date:'2026-12-22',transactions:100,revenue:'9000000.00'},
  ],'2026-12-21');
  assert.deepEqual(result.previous,{startDate:'2026-12-08',endDate:'2026-12-14',transactions:3,revenue:'300.25'});
  assert.deepEqual(result.current,{startDate:'2026-12-15',endDate:'2026-12-21',transactions:4,revenue:'10000000000000.09'});
  assert.equal(result.days.length,7);assert.deepEqual(result.days[1],{date:'2026-12-16',transactions:0,revenue:'0.00'});
});
test('weekly activity spans year boundaries and empty history',()=>{
  const x=weeklyActivity([],'2027-01-02');
  assert.equal(x.current.startDate,'2026-12-27');assert.equal(x.previous.endDate,'2026-12-26');
  assert.ok(x.days.every(d=>d.transactions===0&&d.revenue==='0.00'));
  assert.throws(()=>weeklyActivity([{date:'2027-01-02',transactions:1,revenue:'x'}],'2027-01-02'));
});
test('dashboard query uses completed and WIB half-open dates; separates campaign logs and checkouts',()=>{
  const s=require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/services/dashboard.service.js'),'utf8');
  assert.match(s,/status = 'completed' AND transaction_date >= :startDate AND transaction_date < :endDate/);
  assert.match(s,/addDays\(referenceDate, -13\)/);
  assert.match(s,/getRecentCampaigns\(true\)/);
  assert.match(s,/l.status='simulated'/);assert.match(s,/l.status IN \('sent','delivered'\)/);assert.match(s,/l.status='accepted'/);
  assert.match(s,/promo_campaign_id=c.id AND t.status='completed'/);
  assert.match(s,/COUNT\(DISTINCT ct.customer_id\)/);
});
