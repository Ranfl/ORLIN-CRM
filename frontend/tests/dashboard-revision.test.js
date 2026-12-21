import test from 'node:test';
import assert from 'node:assert/strict';
import {contribution,growth,percentText,servicePeriod,campaignProgress,dateLabelWib,monthLabel} from '../src/utils/dashboardLogic.js';
import {readFileSync} from 'node:fs';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
test('business ratios use actual denominator and do not invent growth at zero',()=>{
  assert.equal(contribution(25,100),25);
  assert.equal(contribution(0,100),0);
  for(const args of [[10,0],[20,10],[null,20],[10,null],[-5,100]])assert.equal(contribution(...args),null);
  assert.equal(growth(120,100),20);assert.equal(growth(0,100),-100);assert.equal(growth(30,0),null);
  assert.equal(percentText(null),'—');assert.equal(percentText(12.5),'12,5%');
});
test('top services scope and calendar labels do not invent dates',()=>{
  assert.deepEqual(servicePeriod('all','2026-12-21',{startDate:'2026-11-22',endDate:'2026-12-21'}),{endDate:'2026-12-21'});
  assert.deepEqual(servicePeriod('30','2026-12-21',{startDate:'2026-11-22',endDate:'2026-12-21'}),{startDate:'2026-11-22',endDate:'2026-12-21'});
  assert.match(dateLabelWib('2026-12-21'),/21 Des/);assert.equal(monthLabel('2026-12'),'Desember 2026');
});
test('simulation, real sent logs, test and promo use never treated as conversion',()=>{
  const c={totalTargets:10,simulatedTargets:8,sentLogTargets:3,redeemedTransactions:15};
  assert.deepEqual(campaignProgress({...c,deliveryMode:'simulation'}),{label:'Target disimulasikan',count:8,total:10,percent:80});
  assert.deepEqual(campaignProgress({...c,deliveryMode:'live'}),{label:'Status terkirim (log)',count:3,total:10,percent:30});
  assert.equal(campaignProgress({...c,deliveryMode:'test'}),null);
  assert.equal(campaignProgress({...c,totalTargets:0,deliveryMode:'simulation'}).percent,null);
});
test('dashboard keeps real API, interactive graph, owner-only create and removes duplicate notifications',()=>{
  const page=source('pages/DashboardPage.jsx'),panels=source('components/dashboard/DashboardPanels.jsx'),app=source('App.jsx');
  assert.match(page,/coreApi.dashboard/);assert.match(page,/coreApi.transactionReport/);assert.match(page,/weeklyActivity/);
  assert.doesNotMatch(page,/Notifikasi Terbaru|\(k=/);
  assert.match(panels,/onPointerEnter/);assert.match(panels,/onKeyDown/);
  assert.match(panels,/owner&&<button/);assert.match(app,/session.user\?\.role !== "owner"/);
  assert.match(app,/mode: "detail", id/);
});
test('landing retains main login and actual featured API, CTA goes to WhatsApp, no fake logo',()=>{
  const page=source('pages/LandingPage.jsx'),login=source('pages/LoginPage.jsx'),brand=source('components/BrandWordmark.jsx');
  assert.match(page,/publicCatalogApi.featured/);assert.match(page,/onNavigate\("login"\)/);
  assert.match(page,/SALON.whatsappHref/);assert.doesNotMatch(page,/Staff Portal|Jelajahi Layanan|3 Floating Badges|TRANSPARANSI HARGA/);
  assert.match(login,/Kembali ke halaman utama/);assert.match(login,/onLogin\(username, password\)/);
  assert.match(brand,/CLIENT_LOGO = ''/);
});
