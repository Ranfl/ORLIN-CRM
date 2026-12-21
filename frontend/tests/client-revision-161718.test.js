import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reportSections,technicalReportSections,reportCsvRows} from '../src/utils/reportLogic.js';
import {filterUserList,sortUserList} from '../src/utils/usersLogic.js';
import {nextSort} from '../src/utils/tableSorting.js';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const period={startDate:'2026-01-01',endDate:'2026-03-31'};
const tx={
 period,
 monthlyTrend:[
  {month:'2026-03',totalTransactions:3,uniqueCustomers:2,revenue:'100000.00'},
  {month:'2026-01',totalTransactions:2,uniqueCustomers:1,revenue:'90000.00'},
  {month:'2026-02',totalTransactions:5,uniqueCustomers:4,revenue:null},
  {month:'2026-04',totalTransactions:4,uniqueCustomers:3,revenue:'90000.00'}
 ],
 topServices:[],topCustomers:[]
};
const campaigns={period,campaigns:[
 {id:2,campaignCode:'CMP002LONGCODE',campaignName:'Z Promo',status:'draft',deliveryMode:'simulation',startDatetime:'2026-03-01T10:00:00+07:00',redeemedTransactions:2,redeemedDiscount:'90000.00',actualDeliveryVerified:false},
 {id:1,campaignCode:'CMP001LONGCODE',campaignName:'A Promo',status:'completed',deliveryMode:'live',startDatetime:'2026-01-01T10:00:00+07:00',redeemedTransactions:10,redeemedDiscount:'100000.00',actualDeliveryVerified:false}
]};
test('report sorting uses underlying values, stable ties, missing last and full ordered CSV',()=>{
 const title='Tren bulanan transaksi';
 const sorted=dir=>reportSections('transactions',tx,{[title]:{sortBy:'revenue',sortDirection:dir}});
 assert.deepEqual(sorted('asc')[0].rows.map(r=>r.month),['2026-01','2026-04','2026-03','2026-02']);
 assert.deepEqual(sorted('desc')[0].rows.map(r=>r.month),['2026-03','2026-01','2026-04','2026-02']);
 const csv=reportCsvRows(sorted('asc'));
 assert.deepEqual(csv.filter(c=>c.section===title&&c.field==='Bulan').map(r=>r.value),['2026-01','2026-04','2026-03','2026-02']);
 assert.deepEqual(tx.monthlyTrend.map(r=>r.month),['2026-03','2026-01','2026-02','2026-04']);
 const dates=reportSections('campaigns',campaigns,{'Daftar campaign':{sortBy:'startDatetime',sortDirection:'asc'}});
 assert.deepEqual(dates[0].rows.map(r=>r.id),[1,2]);
 assert.deepEqual(dates[1].rows.map(r=>r.id),[2,1]); // table sorts are independent
 const money=reportSections('campaigns',campaigns,{'Penggunaan promo transaksi':{sortBy:'redeemedDiscount',sortDirection:'desc'}});
 assert.deepEqual(money[1].rows.map(r=>r.id),[1,2]);
 assert.equal(money[1].rows[0].redeemedDiscount,'100000.00');
 assert.equal(reportSections('campaigns',campaigns,{'Daftar campaign':{sortBy:'__proto__',sortDirection:'desc'}})[0].rows[0].id,2);
});
test('business report wording is clear and technical metadata retains descriptive Owner-only data',()=>{
 const overview=reportSections('overview',{period,overview:{totalCustomers:201,uniqueCustomers:200,totalTransactions:5006}});
 assert.equal(overview[0].title,'Data pelanggan saat ini');
 assert.equal(overview[1].rows.find(r=>r.label==='Pelanggan yang bertransaksi').value,200);
 assert.ok(reportSections('transactions',tx)[0].columns.some(c=>c.label==='Pelanggan yang bertransaksi'&&c.key==='uniqueCustomers'));
 assert.doesNotMatch(JSON.stringify(reportSections('campaigns',campaigns)),/periode beririsan; status dan log|bukan pelanggan unik/);
 const data={analysis:{id:7,analysisMode:'operational',analysisName:'RFM',metrics:{silhouetteScore:0.75},artifactSha256:'hash'}};
 const technical=technicalReportSections('segmentation',data)[0];
 assert.ok(technical.columns.some(c=>c.key==='description'));
 assert.ok(technical.rows.every(r=>r.description.length>10));
 assert.equal(technical.rows.find(r=>r.label==='Silhouette Score').value,0.75);
 assert.doesNotMatch(JSON.stringify(reportSections('segmentation',data)),/Silhouette|SHA-256|artifactSha256/);
});
test('report navigates to existing campaign detail and print/CSV hide UI actions and preserve sort state',()=>{
 const page=source('pages/LaporanPage.jsx'),content=source('components/reporting/ReportContent.jsx'),app=source('App.jsx');
 assert.match(page,/reportCsvRows\(reportSections\(tab,data,sorts\)\)/);
 assert.match(content,/reportSections\(tab,data,sorts\)/);
 assert.match(content,/sortKeys=\{columns.map\(c=>c.key\)\}/);
 assert.match(content,/downloadCsv\([\s\S]*?s.rows\)/);
 assert.match(content,/s.title==='Daftar campaign'/);
 assert.match(content,/onOpenCampaign\(r.id\)/);
 assert.match(content,/<Cell className="report-no-print"><Button icon="visibility"/);
 assert.match(content,/headerClasses=\{canOpen/);
 assert.match(page,/report-code,\.report-print \.report-mode \{white-space:nowrap/);
 assert.match(page,/\.report-print thead button \.material-symbols-outlined\{display:none!important\}/);
 assert.match(app,/onOpenCampaign=\{\(id\)=>openSearchResult\(\{page:"campaign",id\}\)\}/);
 assert.match(content,/Setiap pelanggan dihitung satu kali dalam setiap bulan/);
 assert.match(page,/<Header title="Laporan & Analitik">/);
});
test('user sorting acts on entire filtered data before pagination and never mutates user list',()=>{
 const users=Array.from({length:25},(_,i)=>({id:i+1,name:'Staff '+(25-i),role:'staff',isActive:i%2===0,mustChangePassword:false,created_at:new Date(Date.UTC(2026,0,i+1)).toISOString()}));
 const all=filterUserList(users,'staff','all','');
 const asc=sortUserList(all,nextSort(null,'name'));
 assert.equal(asc[0].name,'Staff 1');
 assert.equal(asc.slice(0,20).at(-1).name,'Staff 20');
 assert.equal(asc.slice(20)[0].name,'Staff 21');
 assert.equal(sortUserList(all,nextSort({sortBy:'name',sortDirection:'asc'},'name'))[0].name,'Staff 25');
 assert.equal(users[0].name,'Staff 25');
 assert.ok(sortUserList(filterUserList(users,'staff','active',''),{sortBy:'created_at',sortDirection:'desc'}).every(u=>u.isActive));
 for(const key of ['role','status','password','created_at'])assert.equal(sortUserList(all,{sortBy:key,sortDirection:'asc'}).length,25);
 const page=source('pages/ManajemenUserPage.jsx');
 assert.match(page,/sortUserList\(filterUserList\(users, role, status, search\), sort\)/);
 assert.match(page,/filtered.slice\(/);
 assert.match(page,/sortKeys=\{\["name","role","status","password","created_at",null\]\}/);
 assert.doesNotMatch(page,/description="Kelola akun internal/);
 assert.match(page,/u.role === "staff" \?/);
});
test('authenticated module render fallback and deferred route imports preserve existing routes and manual recovery',()=>{
 const app=source('App.jsx'),boundary=source('components/PageErrorBoundary.jsx');
 for(const name of ['RfmSegmentasiPage','AnalysisDetailPage','StrategiPromosiPage','CampaignPage','AiAdvisorPage','LaporanPage']){
  assert.match(app,new RegExp('const '+name+' = lazy\\(\\(\\) => import\\("\\./pages/'+name+'\\.jsx"\\)\\)'));
  assert.match(app,new RegExp('<'+name+'\\b'));
 }
 assert.match(app,/<PageErrorBoundary\s+key=\{\s*visible\s*\+\s*[\'"]:[\'"]\s*\+\s*userId\s*\}/);
 assert.match(app,/<Suspense fallback=/);
 assert.match(boundary,/getDerivedStateFromError/);
 assert.match(boundary,/onClick=\{\(\)=>this.setState\(\{failed:false\}\)\}/);
 assert.match(boundary,/Kembali ke Dashboard/);
 assert.doesNotMatch(boundary,/localStorage|sessionStorage|api\.|fetch\(|window.location/);
});
