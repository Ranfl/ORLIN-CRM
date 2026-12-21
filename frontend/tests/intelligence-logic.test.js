import test from 'node:test';
import assert from 'node:assert/strict';
import {askPayload,chatTitle,lastCompletedMonday,weekPeriod,notificationTarget,reportQuery,campaignTotals} from '../src/utils/intelligenceLogic.js';
import {reportSections,technicalReportSections,reportCsvRows,REPORT_CSV_COLUMNS} from '../src/utils/reportLogic.js';
import {csvText} from '../src/utils/coreLogic.js';
test('chat follows active server-owned session, no fake history or client system prompt',()=>{
 assert.deepEqual(askPayload(' Halo '),{message:'Halo'});
 assert.deepEqual(askPayload('Lanjut yang tadi',8),{message:'Lanjut yang tadi',sessionId:'8'});
 for(const bad of ['', ' '.repeat(10),'a'.repeat(2001),'a\u0000'])assert.throws(()=>askPayload(bad));
 assert.throws(()=>askPayload('valid','../2'));assert.equal(chatTitle(' Judul '),'Judul');assert.throws(()=>chatTitle('a'.repeat(201)));
});
test('weekly generation only completed Monday–Sunday WIB calendar weeks',()=>{
 assert.equal(lastCompletedMonday('2026-12-19'),'2026-12-07');
 assert.equal(lastCompletedMonday('2026-12-21'),'2026-12-14');
 assert.deepEqual(weekPeriod('2026-12-07','2026-12-19'),{weekStart:'2026-12-07',weekEnd:'2026-12-13'});
 assert.throws(()=>weekPeriod('2026-12-08','2026-12-19'),/Senin/);
 assert.throws(()=>weekPeriod('2026-12-14','2026-12-20'),/selesai/);
 assert.throws(()=>weekPeriod('2026-02-30','2026-12-19'));
});
test('notification reference links are allowed only for known valid IDs',()=>{
 assert.deepEqual(notificationTarget({referenceType:'analysis',referenceId:4}),{kind:'analysis',id:'4'});
 assert.deepEqual(notificationTarget({referenceType:'campaign',referenceId:7}),{kind:'campaign',id:'7'});
 assert.equal(notificationTarget({referenceType:'weekly_customer_summary',referenceId:20261207}),null);
 assert.equal(notificationTarget({referenceType:'campaign',referenceId:'../7'}),null);
});
test('report query independently selects run or transaction and campaign periods',()=>{
 const form={startDate:'2023-07-01',endDate:'2026-06-30',analysisRunId:'4'};
 assert.deepEqual(reportQuery(form,'segmentation','2026-12-19'),{analysisRunId:'4'});
 assert.deepEqual(reportQuery(form,'transactions','2026-12-19'),{startDate:'2023-07-01',endDate:'2026-06-30'});
 assert.deepEqual(reportQuery(form,'summary','2026-12-19'),form);
 assert.deepEqual(reportQuery({},'overview','2026-12-19'),{});
});
test('future dates only allowed in campaign report, range valid and capped',()=>{
 const form={startDate:'2027-01-01',endDate:'2027-01-10'};
 assert.deepEqual(reportQuery(form,'campaigns','2026-12-19'),form);
 assert.throws(()=>reportQuery(form,'summary','2026-12-19'),/masa depan/);
 assert.throws(()=>reportQuery({startDate:'2026-03-01',endDate:'2026-02-28'},'overview'));
 assert.throws(()=>reportQuery({startDate:'2000-01-01',endDate:'2026-01-01'},'campaigns'),/3660/);
 assert.throws(()=>reportQuery({endDate:'2026-02-30'},'transactions'));
});
test('report summary preserves independent scopes and null clustering metrics',()=>{
 const d={periods:{transactions:{startDate:'2023-07-01',endDate:'2026-06-30'},campaigns:{startDate:'2026-11-01',endDate:'2026-11-07'}},
 overview:{totalCustomers:200,totalRevenueExact:'1353685000.00'},transactions:{monthlyTrend:[],topCustomers:[],topServices:[]},
 segmentation:{analysis:{id:4,analysisMode:'baseline',startDate:'2023-07-01',endDate:'2026-06-30',referenceDate:'2026-06-30',metrics:{silhouetteScore:null}},distribution:[{code:'VVIP',total:9,rfm:{averageRecency:3}}]},
 campaigns:[{id:1,campaignCode:'=danger',totalTargets:9,simulated:18,sent:0,uniqueSimulatedTargets:9,actualDeliveryVerified:false}]};
 const s=reportSections('summary',d);
 assert.equal(s.length,10);
 assert.ok(s.some(x=>x.title==='Penggunaan promo transaksi'));
 assert.match(s[0].scope,/sekarang/);assert.match(s.find(x=>x.title==='Riwayat pengiriman campaign').scope,/2026-11-01/);
 assert.equal(s.find(x=>x.title==='Profil segmen RFM').rows[0].averageRecency,3);
 const csv=reportCsvRows(s);
 assert.equal(csv.some(r=>r.field==='Silhouette Score'),false);
 assert.equal(reportCsvRows(technicalReportSections('summary',d)).find(r=>r.field==='Silhouette Score').value,'');
 assert.equal(csv.find(r=>r.field==='Pendapatan bersih transaksi (Rp)'&&r.section==='Aktivitas transaksi selesai').value,'1353685000.00');
 assert.ok(csvText(REPORT_CSV_COLUMNS,csv).includes("'=danger"));
});
test('campaign counts separate targets, unique simulated targets per campaign and channel attempts',()=>{
 const t=campaignTotals([{totalTargets:9,simulated:18,sent:0,uniqueSimulatedTargets:9,failed:0,pending:0},{totalTargets:9,simulated:0,sent:1,uniqueSimulatedTargets:0,failed:2,pending:3}]);
 assert.deepEqual(t,{totalTargets:18,uniqueSimulatedTargets:9,sent:1,simulated:18,failed:2,pending:3});
});
test('empty segmentation and campaign report remain empty, no fabricated metrics',()=>{
 assert.ok(reportSections('segmentation',{analysis:null,distribution:[]}).every(s=>!s.rows.length));
 const s=reportSections('campaigns',{period:null,campaigns:[]});
 assert.ok(s.every(x=>!x.rows.length));assert.ok(reportCsvRows(s).every(r=>r.value==='Tidak ada data'));
});
