import React,{useMemo,useState} from 'react';
import {reportApi} from '../api/intelligence.js';
import AnalysisRunPicker from '../components/AnalysisRunPicker.jsx';
import {useResource} from '../hooks/useResource.js';
import {Header,Button,Field,Resource,Tabs,ErrorNote,card,input} from '../components/CoreUI.jsx';
import {reportQuery,periodLabel,addDays} from '../utils/intelligenceLogic.js';
import {reportSections,reportCsvRows,REPORT_CSV_COLUMNS} from '../utils/reportLogic.js';
import {todayWib,downloadCsv,showDate} from '../utils/coreLogic.js';
import ReportContent from '../components/reporting/ReportContent.jsx';
import {nextSort} from '../utils/tableSorting.js';
const tabs=[['overview','Ringkasan'],['transactions','Transaksi'],['segmentation','Segmentasi RFM'],['campaigns','Campaign'],['summary','Laporan lengkap']];
const defaultFilters=()=>({startDate:'',endDate:'',analysisRunId:''});
const printCSS=`
/* Keep the two-column overview/metadata tables aligned across report sections. */
@media screen {
 .report-print .report-table-metrics table {table-layout:fixed}
 .report-print .report-table-metrics th:first-child {width:62%}
 .report-print .report-table-wide table {min-width:1180px}
 .report-print .report-table-extra-wide table {min-width:1500px}
 .report-print .report-code,.report-print .report-mode {white-space:nowrap;min-width:155px}
 .report-print .report-description {min-width:240px}
 .report-print .report-value {min-width:100px}
 .report-print .report-name {min-width:160px}
 .report-print .report-date {min-width:135px}
}

@media print {
 @page {size: A4 landscape;margin: 12mm}
 body:has(.report-print) {background:white!important;color:#222!important}
 body:has(.report-print) #root > div {display:block!important;min-height:0!important}
 body:has(.report-print) #root > div > :not(:has(.report-print)) {display:none!important}
 body:has(.report-print) #root > div > div:has(.report-print) {padding:0!important;display:block!important;min-height:0!important}
 body:has(.report-print) header, .report-no-print {display:none!important}
 body:has(.report-print) main {padding:0!important;max-width:none!important;width:100%!important}
 .report-print {color:#222!important;overflow:visible!important;font-size:10pt}
 .report-print .report-table,.report-print .report-table > div,.report-print .report-expand {overflow:visible!important;max-height:none!important}
 .report-print table{width:100%!important;min-width:0!important;table-layout:auto}
 .report-print td,.report-print th{padding:4px!important;font-size:8pt;min-width:0!important;white-space:normal!important;overflow-wrap:anywhere}
 .report-print thead button{display:inline;font:inherit;text-align:left}
 .report-print thead button .material-symbols-outlined{display:none!important}
 .report-print .report-kpis > div {grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
 .report-print thead{display:table-header-group}
 .report-print tr{break-inside:avoid}
 .report-print h2,.report-print h3{break-after:avoid}
 .report-print .report-section{box-shadow:none!important;border:1px solid #ddd!important;padding:10px!important;margin-bottom:10px!important}
 .report-print *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;
export default function LaporanPage({user,onNavigate,onShowToast,onOpenCampaign}){
 const [tab,setTab]=useState('overview'),[form,setForm]=useState(defaultFilters),[applied,setApplied]=useState(defaultFilters),[error,setError]=useState('');
 const [sorts,setSorts]=useState({});
 const sortSection=(title,key)=>setSorts(old=>({...old,[title]:nextSort(old[title],key)}));
 const hasRun=['segmentation','summary'].includes(tab),hasDates=tab!=='segmentation';
 let query=null,queryError='';try{query=reportQuery(applied,tab);}catch(e){queryError=e.message;}
 const resource=useResource(['report',tab,query],s=>reportApi[tab](query,s),{enabled:!!query});
 const data=resource.data;
 const openedAt=useMemo(()=>data?new Date():null,[data]);
 const resolvedAnalysis=tab==='summary'?data?.segmentation?.analysis:tab==='segmentation'?data?.analysis:null;
 function update(key,value){setForm(f=>({...f,[key]:value}));setError('');}
 function selectTab(v){setTab(v);setError('');setSorts({});}
 function apply(e){e.preventDefault();try{reportQuery(form,tab);setApplied({...form});resource.reload();setError('');}catch(e){setError(e.message);}}
 function preset(days){const end=todayWib();setForm(f=>({...f,startDate:days?addDays(end,1-days):'',endDate:days?end:''}));setError('');}
 function csv(){if(!data)return;downloadCsv('orlin-'+tab+'-'+todayWib()+'.csv',REPORT_CSV_COLUMNS,reportCsvRows(reportSections(tab,data,sorts)));onShowToast?.('CSV laporan disiapkan.','check_circle');}
 const changed=(hasDates&&(form.startDate!==applied.startDate||form.endDate!==applied.endDate))||(hasRun&&form.analysisRunId!==applied.analysisRunId);
 return <div className="report-print space-y-5">
  <style>{printCSS}</style>
  <div className="report-no-print"><Header title="Laporan & Analitik"><Button icon="download" disabled={!data||changed} onClick={csv}>Ekspor CSV</Button><Button icon="print" primary disabled={!data||changed} onClick={()=>window.print()}>Cetak / Simpan PDF</Button></Header></div>
  <div className={card+' report-no-print space-y-4'}><Tabs value={tab} onChange={selectTab} options={tabs}/>
   <form onSubmit={apply} className="space-y-4">
    {hasDates&&<><div className="flex flex-wrap gap-2"><Button onClick={()=>preset(null)}>Seluruh data</Button><Button onClick={()=>preset(30)}>30 hari</Button><Button onClick={()=>preset(90)}>90 hari</Button></div><div className="grid sm:grid-cols-2 gap-3"><Field label="Tanggal mulai (WIB)"><input type="date" className={input} value={form.startDate} onChange={e=>update('startDate',e.target.value)} max={tab==='campaigns'?undefined:todayWib()}/></Field><Field label="Tanggal akhir (WIB)"><input type="date" className={input} value={form.endDate} onChange={e=>update('endDate',e.target.value)} max={tab==='campaigns'?undefined:todayWib()}/></Field></div></>}
    {hasRun&&<div className="space-y-2"><AnalysisRunPicker value={form.analysisRunId} onChange={value=>update('analysisRunId',value)} selected={resolvedAnalysis} defaultLabel="Pilihan otomatis (operasional / penelitian)"/><p className="text-xs text-on-surface-variant">Hasil segmentasi mengikuti analisis yang dipilih, terpisah dari periode transaksi dan campaign.</p></div>}
    <ErrorNote error={error||queryError}/>
    <div className="flex flex-wrap justify-end items-center gap-2">{changed&&<p role="status" className="text-xs text-primary mr-auto">Filter belum diterapkan.</p>}<div className="flex gap-2"><Button onClick={()=>{const f=defaultFilters();setForm(f);setApplied(f);setError('');resource.reload();}}>Reset</Button><Button type="submit" primary icon="filter_alt">Terapkan</Button></div></div>
   </form>
  </div>
  {resource.status==='ready'&&data&&<div className="rounded-2xl bg-espresso-card p-5 text-white report-section"><h2 className="text-xl font-bold">ORLIN Salon · {tabs.find(t=>t[0]===tab)?.[1]}</h2><div className="text-xs mt-2 space-y-1">{tab==='summary'?<><p>Transaksi: {periodLabel(data.periods?.transactions)}</p><p>Campaign: {periodLabel(data.periods?.campaigns)}</p></>:tab!=='segmentation'&&<p>Periode: {periodLabel(data.period)}</p>}{hasRun&&<p>Analisis: {resolvedAnalysis?(resolvedAnalysis.analysisName||resolvedAnalysis.name||'Analisis pelanggan')+' · referensi '+resolvedAnalysis.referenceDate:'Tidak tersedia'}</p>}<p>Dibuka: {showDate(openedAt)}</p></div>{resolvedAnalysis&&<div className="report-no-print mt-2"><Button icon="analytics" onClick={()=>onNavigate('analysis-detail',false,resolvedAnalysis.id)}>Lihat detail analisis</Button></div>}</div>}
  <Resource resource={resource}>{data&&<ReportContent tab={tab} data={data} owner={user?.role==='owner'} sorts={sorts} onSortSection={sortSection} onOpenCampaign={onOpenCampaign}/>}</Resource>
 </div>;
}
