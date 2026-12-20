import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Source contract tests intentionally accept ordinary formatter changes:
// line breaks, indentation, quote style, trailing commas and JSX wrapping.
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');

test('summary cards reuse Dashboard KPI layout with responsive separate cards',()=>{
  const ui=source('components/CoreUI.jsx');
  const start=ui.indexOf('export function SummaryStrip(');
  const end=ui.indexOf('export function Disclosure(');
  assert.ok(start>=0&&end>start,'SummaryStrip component missing');
  const summary=ui.slice(start,end);
  assert.match(summary,/<Kpi\b\s+key\s*=\s*\{\s*label\s*\}/);
  assert.match(summary,/icon\s*=\s*\{\s*icon\s*\}/);
  assert.match(summary,/grid\s+gap-5/);
  assert.match(summary,/sm:grid-cols-2\s+xl:grid-cols-4/);
  assert.doesNotMatch(summary,/divide-y|gap-0|<dl\b|className\s*=\s*\{\s*card/);
  const dashboard=source('pages/DashboardPage.jsx');
  assert.match(dashboard,/<Kpi\b\s+label\s*=\s*(['"])Total Pendapatan\1/);
});

test('existing summary metrics still have an icon for each card',()=>{
  const paths={
    'pages/CustomersPage.jsx':4,'pages/ServicesPage.jsx':4,
    'pages/CampaignPage.jsx':4,'pages/NotifikasiPage.jsx':2,
    'pages/ManajemenUserPage.jsx':4,'components/marketing/CampaignDetail.jsx':4
  };
  for(const [file,count] of Object.entries(paths)){
    const body=source(file);
    const block=body.match(/<SummaryStrip\b\s+items\s*=\s*\{\s*\[([\s\S]*?)\]\s*\}\s*\/>/);
    assert.ok(block,file+': summary items missing');
    assert.equal([...block[1].matchAll(/\{\s*icon\s*:\s*(['"])[a-z_]+\1\s*,\s*label\s*:/g)].length,count,file);
  }
});

test('transaction overview metrics are visible above list while charts remain below it',()=>{
  const page=source('pages/TransaksiPage.jsx');
  const start=page.indexOf('function TransactionSummary');
  const end=page.indexOf('function PeriodCharts');
  assert.ok(start>=0&&end>start,'Transaction summary component missing');
  const overview=page.slice(start,end);
  for(const field of ['totalRevenueExact','totalTransactions','uniqueCustomers','averageTransactionValue']){
    assert.match(overview,new RegExp('o\\.'+field+'\\b'));
  }
  assert.match(overview,/resource\s*=\s*\{\s*overview\s*\}/);
  const summaryIndex=page.search(/<TransactionSummary\b\s+overview\s*=\s*\{\s*overview\s*\}\s*\/>/);
  const listIndex=page.search(/<Table\b\s+headers\s*=\s*\{\s*\[\s*(['"])Kode \/ Sumber\1/);
  const chartIndex=page.search(/<Disclosure\b\s+title\s*=\s*(['"])Ringkasan transaksi & grafik\1/);
  assert.ok(summaryIndex>=0,'Transaction summary must render');
  assert.ok(listIndex>=0,'Primary transaction table missing');
  assert.ok(chartIndex>=0,'Charts disclosure missing');
  assert.ok(summaryIndex<listIndex&&listIndex<chartIndex,'Summary, list and charts order changed');
});

test('RFM and strategy cards keep existing aggregates and analysis context',()=>{
  const shared=source('components/analysis/AnalysisShared.jsx');
  const start=shared.indexOf('export function RfmStatistics');
  assert.ok(start>=0,'RFM statistics component missing');
  const stats=shared.slice(start);
  for(const field of ['average','min','max','totalVisits','total'])assert.match(stats,new RegExp('s\\?\\.'+field+'\\b'));
  assert.match(stats,/<SummaryStrip\b\s+items\s*=\s*\{\s*items\s*\}/);
  const strategies=source('pages/StrategiPromosiPage.jsx');
  assert.match(strategies,/<SummaryStrip\b\s+items\s*=\s*\{\s*SEGMENTS\.map\(/);
  assert.match(strategies,/context\.run\?\.status\s*===\s*(['"])completed\1\s*&&\s*\(?\s*<Resource\b\s+resource\s*=\s*\{\s*context\.summary\s*\}/);
  assert.match(strategies,/row\?\.total/);
  assert.match(strategies,/row\?\.percentage/);
});
