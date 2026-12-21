import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transactionPeriod,transactionPeriodError,TRANSACTION_PERIODS} from '../src/utils/transactionView.js';
const today='2026-12-21';

test('transaction period presets preserve all-history default and use WIB calendar bounds',()=>{
  assert.deepEqual(transactionPeriod('all',today),{startDate:'',endDate:''});
  assert.deepEqual(transactionPeriod('month',today),{startDate:'2026-12-01',endDate:today});
  assert.deepEqual(transactionPeriod('year',today),{startDate:'2026-01-01',endDate:today});
  assert.deepEqual(transactionPeriod('previousMonth',today),{startDate:'2026-11-01',endDate:'2026-11-30'});
  assert.deepEqual(transactionPeriod('previousMonth','2024-03-01'),{startDate:'2024-02-01',endDate:'2024-02-29'});
  assert.deepEqual(transactionPeriod('previousMonth','2026-01-01'),{startDate:'2025-12-01',endDate:'2025-12-31'});
  assert.throws(()=>transactionPeriod('custom',today));
  assert.equal(TRANSACTION_PERIODS.length,5);
});

test('custom periods keep one-sided ranges and reject reverse, invalid, future, or excessive dates',()=>{
  assert.equal(transactionPeriodError({startDate:'2024-02-29',endDate:''},today),'');
  assert.equal(transactionPeriodError({startDate:'',endDate:'2026-06-30'},today),'');
  assert.equal(transactionPeriodError({startDate:today,endDate:today},today),'');
  for(const [startDate,endDate] of [
    ['',''],['2025-02-29',''],['2026-12-22',''],['2026-06-30','2026-06-29'],['2010-01-01',today]
  ])assert.ok(transactionPeriodError({startDate,endDate},today));
});

test('period lives inside header; date fields are custom-only; applied range drives list, charts and CSV',()=>{
  const page=readFileSync(new URL('../src/pages/TransaksiPage.jsx',import.meta.url),'utf8');
  assert.match(page,/<Header title="Transaksi">[\s\S]*?aria-label="Periode transaksi"[\s\S]*?Ekspor CSV[\s\S]*?Catat transaksi[\s\S]*?<\/Header>/);
  assert.match(page,/periodChoice==='custom'&&<form/);
  assert.match(page,/if\(!draftError\)applyPeriod\('custom',periodDraft\)/);
  assert.match(page,/setPeriod\(\{\.\.\.range,preset\}\);setPage\(1\)/);
  assert.match(page,/const \{startDate,endDate\}=period/);
  assert.match(page,/const rq=\{startDate,endDate\}/);
  assert.match(page,/coreApi\.transactions\(\{\.\.\.query,page,limit\}/);
  assert.doesNotMatch(page,/<h2[^>]*>Periode transaksi<\/h2>/);
});
