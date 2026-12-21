import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergePickerRows,readPickerPage,filterPickerRows,pickerSelection,analysisPickerLabel} from '../src/utils/pagedPicker.js';

const first={id:101,name:'Operasional November',referenceDate:'2026-11-30'};
const old={id:'2',name:'Baseline RFM',referenceDate:'2026-06-30'};
const source=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');

test('scroll appends pages, keeps order, deduplicates numeric and string IDs',()=>{
 const p1=readPickerPage({analyses:[first],pagination:{page:1,totalPages:2}},'analyses',1);
 const p2=readPickerPage({analyses:[{...first,id:'101'},old],pagination:{page:2,totalPages:2}},'analyses',2);
 assert.equal(p1.hasMore,true);assert.equal(p2.hasMore,false);
 assert.deepEqual(mergePickerRows(p1.rows,p2.rows).map(r=>String(r.id)),['101','2']);
 assert.deepEqual(mergePickerRows(p1.rows,p2.rows)[0],{...first,id:'101'});
});

test('analysis search includes name, ID, date and results from later pages',()=>{
 const rows=mergePickerRows([first],[old]);
 assert.deepEqual(filterPickerRows(rows,'baseline 999',analysisPickerLabel),[]);
 assert.deepEqual(filterPickerRows(rows,'BASELINE #2 2026-06',analysisPickerLabel),[old]);
 assert.deepEqual(filterPickerRows(rows,'november',analysisPickerLabel),[first]);
 assert.deepEqual(filterPickerRows(rows,'  ',analysisPickerLabel),rows);
});

test('selection never loses an existing historical run or nonactive customer outside the current page',()=>{
 const legacy={id:'500',name:'Pelanggan lama',isActive:false};
 assert.equal(pickerSelection('500',[],legacy,null),legacy);
 assert.equal(pickerSelection(2,[first],null,old),old);
 assert.equal(pickerSelection('101',[first],null,old),first);
 assert.equal(pickerSelection('',[first],legacy,old),null);
 assert.equal(pickerSelection('999',[first],legacy,old),null);
});

test('empty page is valid, malformed response cannot silently hide more data',()=>{
 assert.deepEqual(readPickerPage({customers:[],pagination:{page:1,totalPages:0}},'customers',1),{rows:[],page:1,hasMore:false});
 for(const payload of [{customers:[]},{customers:[{}],pagination:{page:1,totalPages:1}},
  {customers:[],pagination:{page:3,totalPages:4}},{customers:[],pagination:{page:1,totalPages:-1}}]){
  assert.throws(()=>readPickerPage(payload,'customers',1),/Format halaman/);
 }
});

test('selectors retain API parameters, completed filter, all/active customer scope, and original table pagination',()=>{
 const analysis=source('components/AnalysisRunPicker.jsx');
 const marketing=source('components/marketing/MarketingShared.jsx');
 const report=source('pages/LaporanPage.jsx');
 const transaction=source('pages/TransaksiPage.jsx');
 // Match semantics rather than exact whitespace, quotes, or trailing commas.
 assert.match(analysis,/analysisApi\.list\(\s*\{\s*page\s*,\s*limit\s*,\s*status\s*:\s*['"]completed['"]\s*,\s*mode\s*:\s*['"]all['"]\s*,?\s*\}\s*,\s*signal\s*,?\s*\)/);
 assert.match(marketing,/<AnalysisRunPicker\b/);
 assert.doesNotMatch(marketing,/Halaman\s*\{\s*page\s*\}|\bsetPage\b/);
 assert.match(report,/<AnalysisRunPicker\b/);
 assert.match(report,/Pilihan otomatis \(operasional \/ penelitian\)/);
 assert.doesNotMatch(report,/\brunPage\b|\bsetRunPage\b/);
 assert.match(transaction,/\bserverSearch\b\s+fetchPage\s*=\s*\{\s*\(\s*\{\s*page\s*,\s*limit\s*,\s*query\s*,?\s*\}\s*,\s*signal\s*,?\s*\)\s*=>\s*coreApi\.customers\s*\(/);
 assert.match(transaction,/status\s*:\s*allStatuses\s*\?\s*['"]all['"]\s*:\s*['"]active['"]/);
 assert.match(transaction,/<Pagination\s+p\s*=\s*\{\s*p\s*\}/);
});

test('async requests protected by scoped controller and stale-response guard; keyboard and load-more supported',()=>{
 const hook=source('hooks/usePagedPicker.js'), picker=source('components/PagedPicker.jsx');
 assert.match(hook,/new\s+AbortController\s*\(\s*\)/);
 assert.match(hook,/sessionRef\.current\s*!==\s*session\s*\|\|\s*session\.controller\.signal\.aborted/);
 assert.match(hook,/session\.pending\s*\|\|\s*!session\.hasMore/);
 assert.match(hook,/session\.controller\.abort\s*\(\s*\)/);
 assert.match(picker,/onScroll\s*=\s*\{\s*onScroll\s*\}/);
 assert.match(picker,/Muat lebih banyak/);
 assert.match(picker,/Muat ulang pilihan/);
 assert.match(picker,/event\.key\s*===\s*['"]Escape['"]/);
 assert.match(picker,/event\.key\s*!==\s*['"]ArrowDown['"]/);
 assert.match(picker,/e\.key\s*===\s*['"]Enter['"][\s\S]*?e\.preventDefault\s*\(\s*\)/);
 assert.match(picker,/!serverSearch\s*&&\s*term\s*&&\s*term\s*===\s*pickerQuery\(\s*search\s*\)\s*&&\s*data\.hasMore/);
});
