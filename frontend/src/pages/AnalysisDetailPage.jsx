import React,{useEffect,useState} from 'react';
import {analysisApi} from '../api/analysis.js';
import {useResource,useDebounced} from '../hooks/useResource.js';
import {SEGMENTS,analysisCustomerColumns,formatCount,metricText} from '../utils/analysisLogic.js';
import {nextSort} from '../utils/tableSorting.js';
import {active,money,downloadCsv,collectPages} from '../utils/coreLogic.js';
import {Button,Header,Resource,Table,Cell,Search,Pagination,Status,Tabs,Dialog,ErrorNote,useTask,card} from '../components/CoreUI.jsx';
import {useRunContext,RunState,SelectedAnalysis,RunMetadata,TechnicalRunMetadata,Metrics} from '../components/analysis/AnalysisShared.jsx';
import {ScatterPlot,ClusterProfiles,ModelInformation} from '../components/analysis/AnalysisCharts.jsx';
import CRMInsight from '../components/analysis/CRMInsight.jsx';

function CustomerResult({run,customerId,onClose,owner}){
  const detail=useResource(['analysis-customer',run.id,customerId],signal=>analysisApi.customer(run.id,customerId,signal));
  const d=detail.data,r=d?.rfm,c=d?.clustering,s=c?.segment;
  const meta=SEGMENTS.find(m=>m.code===s?.code);
  return <Dialog title="Detail pelanggan dan segmentasi" wide onClose={onClose}>
    <Resource resource={detail}>{d&&<div className="space-y-4"><div className="flex justify-between gap-2"><div><h3 className="text-xl font-bold">{d.customer?.name}</h3><p className="text-xs text-on-surface-variant">{d.customer?.customerCode} · Referensi {run.referenceDate}</p></div><Status value={active(d.customer)?'active':'inactive'}/></div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{[['Sejak kunjungan terakhir',r?.recency==null?'—':formatCount(r.recency)+' hari'],['Jumlah kunjungan',r?.frequency==null?'—':formatCount(r.frequency)+' kunjungan'],['Total belanja',money(r?.monetary)]].map(([label,value])=><div className="rounded-xl bg-surface-container-low p-3" key={label}><p className="text-xs text-on-surface-variant">{label}</p><b className="text-xl wrap-break-word">{value}</b></div>)}</div>
      <p className="text-xs">Transaksi terakhir: {r?.lastTransactionDate||'—'}</p><div className="rounded-2xl bg-surface-container-low p-4 space-y-2"><p className="font-bold" style={{color:meta?.color}}>{s?.name||s?.code||'—'}</p><p className="text-sm">{s?.description}</p>{owner&&<details className="text-xs"><summary className="cursor-pointer font-semibold text-primary">Detail teknis pelanggan</summary><p className="mt-2">Cluster {c?.clusterNumber??'—'} · Silhouette individu: <b>{metricText(c?.silhouetteValue)}</b> (bukan akurasi).</p></details>}<p className="text-xs">Tujuan CRM: {s?.defaultObjective||meta?.objective||'—'}</p><p className="text-sm">{meta?.recommendation}</p></div>
    </div>}</Resource>
  </Dialog>;
}
function CustomerResults({run,segment,setSegment,onShowToast,owner}){
  const [keyword,setKeyword]=useState(''),[page,setPage]=useState(1),[limit,setLimit]=useState(20),[customerId,setCustomerId]=useState(null);
  const exporting=useTask();
  const [technical,setTechnical]=useState(false);
  const showTechnical=owner&&technical;
  const [sort,setSort]=useState({sortBy:'monetary',sortDirection:'desc'});
  const changeSort=key=>{setSort(old=>nextSort(old,key));setPage(1);};
  const toggleTechnical=checked=>{
    if(!checked&&['clusterNumber','silhouetteValue'].includes(sort.sortBy)){
      setSort({sortBy:'monetary',sortDirection:'desc'});setPage(1);
    }
    setTechnical(checked);
  };
  const term=useDebounced(keyword);
  const query={search:term,segment,page,limit,...sort};
  const resource=useResource(['analysis-customers',run.id,query],signal=>analysisApi.customers(run.id,query,signal));
  const rows=resource.data?.customers||[],p=resource.data?.pagination;
  useEffect(()=>{setPage(1);},[segment]);
  useEffect(()=>{if(p&&page>Math.max(1,p.totalPages))setPage(Math.max(1,p.totalPages));},[p,page]);
  const exportRows=()=>exporting.run(async signal=>{
    const all=await collectPages((page,limit,s)=>analysisApi.customers(run.id,{...query,page,limit},s),'customers',signal,5000);
    if(signal.aborted)return;
    if(!all.length)throw new Error('Tidak ada pelanggan sesuai filter untuk diekspor.');
    downloadCsv('orlin-rfm-run-'+run.id+'-'+segment+(showTechnical?'-teknis':'')+'.csv',analysisCustomerColumns(run,{technical:showTechnical}),all);
    onShowToast(formatCount(all.length)+' hasil RFM diekspor.','check_circle');
  });
  return <div className={card+' space-y-4'}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Hasil segmentasi per pelanggan</h2></div><div className="flex gap-2"><Button icon="refresh" onClick={resource.reload}>Muat ulang</Button><Button icon="download" disabled={exporting.busy||term!==keyword||resource.status!=='ready'||!rows.length} onClick={exportRows}>{exporting.busy?'Mengekspor…':'Ekspor CSV'}</Button></div></div>
    <ErrorNote error={exporting.error}/>
    {owner&&<label className="inline-flex items-center gap-2 text-xs text-on-surface-variant"><input type="checkbox" checked={technical} onChange={e=>toggleTechnical(e.target.checked)}/> Tampilkan kolom teknis (termasuk CSV)</label>}
    <div className="flex flex-wrap items-center justify-between gap-3"><Tabs value={segment} onChange={v=>{setSegment(v);setPage(1);}} options={[['all','Semua'],...SEGMENTS.map(s=>[s.code,s.label])]}/><Search value={keyword} onChange={v=>{setKeyword(v);setPage(1);}} placeholder="Cari kode atau nama pelanggan"/></div>
    <Table headers={['Pelanggan','Jarak kunjungan (hari)','Jumlah kunjungan','Total belanja','Segmen',...(showTechnical?['Cluster','Silhouette individu']:[]),'Aksi']}
      sortKeys={['customerName','recency','frequency','monetary','segment',...(showTechnical?['clusterNumber','silhouetteValue']:[]),null]} sort={sort} onSort={changeSort} resource={resource} empty={!rows.length} message="Tidak ada pelanggan pada filter ini.">{rows.map(row=><tr key={row.id} className="hover:bg-surface-container-low"><Cell><b>{row.customer?.name}</b><p className="text-on-surface-variant">{row.customer?.customerCode}</p></Cell><Cell>{formatCount(row.rfmResult?.recency)}</Cell><Cell>{formatCount(row.rfmResult?.frequency)}</Cell><Cell className="font-bold text-primary">{money(row.rfmResult?.monetary)}</Cell><Cell><span className="font-semibold" style={{color:SEGMENTS.find(m=>m.code===row.segment?.code)?.color}}>{row.segment?.name||row.segment?.code}</span></Cell>{showTechnical&&<><Cell>{row.clusterNumber??'—'}</Cell><Cell>{metricText(row.silhouetteValue,4)}</Cell></>}<Cell><Button icon="visibility" onClick={()=>setCustomerId(row.customerId??row.customer?.id)}>Detail</Button></Cell></tr>)}</Table>
    <div className="flex flex-wrap items-center gap-2 text-xs">Baris per halaman <select className="border border-outline-variant/30 rounded-lg p-1" aria-label="Baris per halaman" value={limit} onChange={e=>{setLimit(+e.target.value);setPage(1);}}>{[10,20,50,100].map(n=><option key={n}>{n}</option>)}</select></div><Pagination p={p} page={page} onChange={setPage}/>
    {customerId!=null&&<CustomerResult owner={owner} key={customerId} run={run} customerId={customerId} onClose={()=>setCustomerId(null)}/>}
  </div>;
}

function DetailWorkspace({run,summary,user,initialSegment,initialTab,onShowToast,onNotificationsChanged,onOpenStrategy}){
  const owner=user?.role==='owner';
  const [tab,setTab]=useState(initialTab||'customers');
  const visibleTab=tab==='model'&&!owner?'customers':tab;
  const [segment,setSegment]=useState(initialSegment||'all');
  return <div className="space-y-5">
    <SelectedAnalysis run={run}><Button primary icon="auto_awesome" onClick={()=>onOpenStrategy(run.id,segment==='all'?null:segment)}>{segment==='all'?'Lihat strategi promosi':'Strategi '+(SEGMENTS.find(s=>s.code===segment)?.label||segment)}</Button></SelectedAnalysis>
    <Tabs value={visibleTab} onChange={setTab} options={[['customers','Hasil pelanggan'],['visualization','Grafik & profil segmen'],['insights','Wawasan CRM'],['overview','Info analisis'],...(owner?[['model','Teknis model']]:[])]}/>
    {visibleTab==='overview'&&<><RunMetadata run={run} showIdentity={false}/>{owner&&<details className={card+' space-y-4'}><summary className="cursor-pointer font-semibold text-sm text-primary">Informasi teknis analisis & evaluasi model</summary><TechnicalRunMetadata run={run}/><Resource resource={summary}>{summary.data&&<Metrics metrics={summary.data.metrics}/>}</Resource></details>}</>}
    {visibleTab==='customers'&&<CustomerResults owner={owner} run={run} segment={segment} setSegment={setSegment} onShowToast={onShowToast}/>}
    {visibleTab==='visualization'&&<><ScatterPlot run={run}/><ClusterProfiles run={run}/></>}
    {owner&&visibleTab==='model'&&<ModelInformation run={run}/>}
    {visibleTab==='insights'&&<CRMInsight run={run} user={user} onShowToast={onShowToast} onNotificationsChanged={onNotificationsChanged}/>}
  </div>;
}
export default function AnalysisDetailPage({user,selectedId,initialSegment,initialTab,onOpenHistory,onShowToast,onNotificationsChanged,onOpenStrategy}){
  const context=useRunContext(selectedId);
  return <div className="space-y-6">
    <Header title="Detail Analisis">
      <Button icon="arrow_back" onClick={()=>onOpenHistory(context.id)}>RFM & Segmentasi</Button><Button icon="refresh" onClick={context.reload}>Muat ulang</Button>
    </Header>
    <RunState context={context} owner={user?.role==='owner'}/>
    {context.complete&&<DetailWorkspace key={String(context.id)+':'+(initialSegment||'all')+':'+(initialTab||'customers')} run={context.run} summary={context.summary} user={user} initialSegment={initialSegment} initialTab={initialTab} onShowToast={onShowToast} onNotificationsChanged={onNotificationsChanged} onOpenStrategy={onOpenStrategy}/>}
  </div>;
}
