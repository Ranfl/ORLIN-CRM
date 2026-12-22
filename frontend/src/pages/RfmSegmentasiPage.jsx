import React,{useState,useEffect} from 'react';
import {analysisApi} from '../api/analysis.js';
import {useResource} from '../hooks/useResource.js';
import {BASELINE,MODE_LABELS,analysisPayload,rollingStart,modeLabel,metricText,formatCount} from '../utils/analysisLogic.js';
import {nextSort} from '../utils/tableSorting.js';
import {todayWib,showDate} from '../utils/coreLogic.js';
import {Button,Header,Field,Dialog,ErrorNote,Resource,Table,Cell,Pagination,Status,useTask,card,input} from '../components/CoreUI.jsx';
import {useRunContext,RunState,SelectedAnalysis,SegmentDistribution,RfmStatistics} from '../components/analysis/AnalysisShared.jsx';

function RunForm({task,onSubmit,onClose,model}){
  const today=todayWib();
  const [form,setForm]=useState({mode:'operational',name:'',startDate:rollingStart(today),endDate:today,referenceDate:today});
  const [validation,setValidation]=useState(null);
  const set=(k,v)=>{setForm(f=>({...f,[k]:v}));setValidation(null);};
  const dates=form.mode==='baseline'?BASELINE:form.mode==='operational'?{startDate:rollingStart(form.referenceDate),endDate:form.referenceDate,referenceDate:form.referenceDate}:form;
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();setValidation(null);try{onSubmit(analysisPayload(form,today));}catch(error){setValidation(error);}}}>
    <div className="rounded-xl bg-surface-container-low p-3 text-xs space-y-1"><p className="font-bold">Pengelompokan pelanggan</p><p>Sistem memakai model yang sudah dilatih untuk mengelompokkan pelanggan menjadi empat segmen berdasarkan transaksi selesai. Hasil baru tidak menghapus riwayat sebelumnya.</p></div>
    <Field label="Jenis analisis"><select className={input} value={form.mode} disabled={task.busy} onChange={e=>set('mode',e.target.value)}>{Object.entries(MODE_LABELS).filter(([key])=>key!=='legacy').map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></Field>
    <Field label="Nama analisis (opsional)"><input maxLength={150} value={form.name} disabled={task.busy} className={input} onChange={e=>set('name',e.target.value)} placeholder="Kosongkan untuk nama otomatis"/></Field>
    {form.mode==='baseline'?<div className="bg-surface-container-low rounded-xl p-3 text-sm"><b>Periode dasar penelitian</b><p>{BASELINE.startDate} – {BASELINE.endDate}</p><p className="text-xs mt-1">Menggunakan transaksi historis yang selesai. Analisis sebelumnya tetap tersimpan.</p></div>:<>
      {form.mode==='custom'&&<div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><Field label="Tanggal mulai"><input className={input} type="date" required max={form.endDate||today} disabled={task.busy} value={form.startDate} onChange={e=>set('startDate',e.target.value)}/></Field><Field label="Tanggal akhir"><input className={input} type="date" required min={form.startDate} max={today} value={form.endDate} disabled={task.busy} onChange={e=>setForm(f=>({...f,endDate:e.target.value,referenceDate:e.target.value}))}/></Field></div>}
      <Field label="Tanggal acuan (WIB)"><input className={input} type="date" required max={today} min={form.mode==='custom'?form.endDate:undefined} value={form.referenceDate} disabled={task.busy} onChange={e=>set('referenceDate',e.target.value)}/></Field>
      <p className="text-xs text-on-surface-variant">{form.mode==='operational'?'Menggunakan transaksi selama 36 bulan hingga tanggal acuan.':'Tanggal acuan digunakan untuk menghitung jarak dari kunjungan terakhir.'}</p>
    </>}
    <div className="text-xs font-semibold">Periode: {dates.startDate||'—'} – {dates.endDate||'—'} · Referensi {dates.referenceDate||'—'}</div>
    <ErrorNote error={validation||task.error}/>
    {task.error&&<p role="status" className="text-xs">Periksa riwayat terlebih dahulu sebelum mengirim ulang. Koneksi terputus tidak selalu membatalkan analisis di server.</p>}
    {task.busy&&<p role="status" className="text-sm text-primary font-semibold">Analisis sedang diproses. Mohon tunggu hingga selesai.</p>}
    <div className="flex flex-wrap justify-end gap-2"><Button disabled={task.busy} onClick={onClose}>Tutup</Button><Button primary type="submit" icon="play_arrow" disabled={task.busy||model.status!=='ready'}>{task.busy?'Memproses…':'Jalankan analisis'}</Button></div>
    {model.status!=='ready'&&<div className="text-xs text-on-surface-variant">Layanan analisis belum siap. <button type="button" className="underline text-primary" onClick={model.reload}>Periksa kembali</button></div>}
  </form>;
}
export default function RfmSegmentasiPage({user,selectedId,onSelectRun,onOpenDetail,onShowToast}){
  const [page,setPage]=useState(1),[status,setStatus]=useState('all'),[mode,setMode]=useState('all'),[limit,setLimit]=useState(10),[modal,setModal]=useState(false),[compare,setCompare]=useState(false);
  const owner=user.role==='owner', task=useTask();
  const showCompare=owner&&compare;
  const [sort,setSort]=useState({sortBy:'created_at',sortDirection:'desc'});
  const changeSort=key=>{setSort(old=>nextSort(old,key));setPage(1);};
  const toggleCompare=()=>{
    if(showCompare&&['silhouetteScore','daviesBouldinIndex','calinskiHarabaszScore'].includes(sort.sortBy)){
      setSort({sortBy:'created_at',sortDirection:'desc'});setPage(1);
    }
    setCompare(v=>!v);
  };
  const query={page,limit,status,mode,...sort};
  const history=useResource(['analysis-history',query],signal=>analysisApi.list(query,signal));
  const context=useRunContext(selectedId);
  const model=useResource('rfm-model-info',analysisApi.modelInfo,{enabled:owner});
  const {run,summary}=context;
  const rows=history.data?.analyses||[],p=history.data?.pagination;
  const pending=rows.some(r=>['pending','processing'].includes(r.status));
  useEffect(()=>{if(p&&page>Math.max(1,p.totalPages))setPage(Math.max(1,p.totalPages));},[p,page]);
  useEffect(()=>{
    if(!pending&&!task.busy)return;
    const timer=setInterval(()=>{if(document.visibilityState==='visible')history.reload();},6000);
    return()=>clearInterval(timer);
  },[pending,task.busy,history.reload]);
  const refresh=()=>{history.reload();context.reload();if(owner)model.reload();};
  const start=body=>task.run(async signal=>{
    try{
      const result=await analysisApi.run(body);
      const created=result.data?.analysisRun;
      if(!created?.id||created.status!=='completed')throw new Error('Analisis belum dinyatakan selesai. Periksa riwayat.');
      if(signal.aborted)return;
      setModal(false);setMode('all');setStatus('all');setPage(1);
      onSelectRun(created.id);onShowToast('Hasil analisis berhasil disimpan.','check_circle');
    }finally{if(!signal.aborted){history.reload();context.reload();}}
  });
  return <div className="space-y-6">
    <Header title="RFM & Segmentasi">
      <Button icon="refresh" onClick={refresh}>Muat ulang</Button>
      <Button primary={context.complete} disabled={!run} onClick={()=>onOpenDetail(run.id)} icon="troubleshoot">{context.complete?'Lihat hasil analisis':'Lihat status analisis'}</Button>
      {owner&&<Button primary icon="play_arrow" disabled={task.busy} onClick={()=>{task.clear();setModal(true);}}>Jalankan Analisis</Button>}
    </Header>
    {owner&&model.status!=='ready'&&<div className={card+' py-3! flex flex-wrap items-center justify-between gap-3'}><p className="text-sm">{model.status==='error'?'Layanan analisis belum siap. Riwayat tetap dapat dilihat.':'Memeriksa kesiapan analisis…'}</p><Button onClick={model.reload} icon="refresh">Periksa kembali</Button></div>}
    <RunState context={context} owner={owner}/>
    {context.complete&&<><SelectedAnalysis run={run}/><Resource resource={summary}>{summary.data&&<><SegmentDistribution rows={summary.data.segmentDistribution} total={summary.data.analysis.totalCustomers} onSegment={code=>onOpenDetail(run.id,code)}/><RfmStatistics statistics={summary.data.rfmStatistics}/></>}</Resource></>}
    <div className={card+' space-y-4'}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Riwayat analisis</h2></div><div className="flex flex-wrap gap-2">{owner&&<Button aria-pressed={showCompare} onClick={toggleCompare}>{showCompare?'Sembunyikan metrik':'Metrik teknis'}</Button>}<Button onClick={()=>onSelectRun(null)}>Pilih analisis terbaru</Button></div></div>
      {showCompare&&<p className="text-xs text-on-surface-variant">Bandingkan metrik hanya pada data dan periode yang sebanding; bukan akurasi klasifikasi.</p>}
      <Table headers={['Nama / jenis analisis','Periode transaksi','Tanggal acuan','Dibuat','Pelanggan',...(showCompare?['Silhouette','DB Index','CH Score']:[]),'Status','Aksi']}
        sortKeys={['name','startDate','referenceDate','created_at','totalCustomers',...(showCompare?['silhouetteScore','daviesBouldinIndex','calinskiHarabaszScore']:[]),'status',null]} sort={sort} onSort={changeSort} resource={history} empty={!rows.length}>{rows.map(r=><tr key={r.id} className={String(context.id)===String(r.id)?'bg-primary-fixed/30':'hover:bg-surface-container-low'}><Cell><div className="font-bold text-primary">{r.name}</div><div className="text-on-surface-variant">{modeLabel(r)}</div></Cell><Cell className="min-w-42">{r.startDate} – {r.endDate}</Cell><Cell className="whitespace-nowrap">{r.referenceDate}</Cell><Cell className="whitespace-nowrap">{showDate(r.created_at)}</Cell><Cell>{formatCount(r.totalCustomers)}</Cell>{showCompare&&<><Cell>{metricText(r.silhouetteScore,4)}</Cell><Cell>{metricText(r.daviesBouldinIndex,4)}</Cell><Cell>{metricText(r.calinskiHarabaszScore,2)}</Cell></>}<Cell><Status value={r.status}/></Cell><Cell><div className="flex gap-1"><Button primary={String(context.id)===String(r.id)} aria-pressed={String(context.id)===String(r.id)} onClick={()=>onSelectRun(r.id)}>{String(context.id)===String(r.id)?'Terpilih':'Pilih'}</Button><Button onClick={()=>onOpenDetail(r.id)}>Detail</Button></div></Cell></tr>)}</Table><Pagination p={p} page={page} onChange={setPage}/>
    </div>
    {modal&&<Dialog title="Jalankan analisis pelanggan" busy={task.busy} onClose={()=>setModal(false)}><RunForm task={task} onSubmit={start} onClose={()=>setModal(false)} model={model}/></Dialog>}
  </div>;
}
