import React, {useEffect} from 'react';
import {analysisApi} from '../../api/analysis.js';
import {useResource} from '../../hooks/useResource.js';
import {card, Button, Kpi, SummaryStrip, Resource, Status} from '../CoreUI.jsx';
import {SEGMENTS,orderedSegments,modeLabel,metricText,percentText,formatCount,rangePosition} from '../../utils/analysisLogic.js';
import {money,showDate} from '../../utils/coreLogic.js';

export function useRunContext(selectedId){
  const latest=useResource('latest-completed-analysis',signal=>analysisApi.list({page:1,limit:1,status:'completed',mode:'all'},signal),{enabled:!selectedId});
  const id=selectedId||latest.data?.analyses?.[0]?.id||null;
  const detail=useResource(['selected-run',id],signal=>analysisApi.detail(id,signal),{enabled:!!id});
  const run=detail.data?.analysisRun;
  const complete=run?.status==='completed';
  const summary=useResource(['selected-summary',id],signal=>analysisApi.summary(id,signal),{enabled:complete});
  const pending=run?.status==='pending'||run?.status==='processing';
  useEffect(()=>{
    if(!pending)return;
    const timer=setInterval(()=>{if(document.visibilityState==='visible')detail.reload();},6000);
    return()=>clearInterval(timer);
  },[pending,detail.reload]);
  return {id,latest,detail,run,summary,complete,reload:()=>{latest.reload();detail.reload();summary.reload();}};
}
export function RunState({context,owner=false}){
  const {id,latest,detail,run}=context;
  if(!id)return <Resource resource={latest} empty={!latest.data?.analyses?.length} message="Belum ada hasil analisis. Owner dapat menjalankan analisis dari halaman RFM." />;
  if(detail.status!=='ready')return <Resource resource={detail}/>;
  if(!run)return <div className={card}>Analisis tidak tersedia.</div>;
  if(run.status==='completed')return null;
  return <div className={card+' space-y-3'}><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-bold">{run.name}</h2><Status value={run.status}/></div><p className="text-sm text-on-surface-variant">{modeLabel(run)} · {run.startDate} – {run.endDate} · Referensi {run.referenceDate}</p>
    {run.status==='failed'?<div role="alert" className="rounded-xl bg-red-50 text-red-800 p-3 text-sm">Analisis tidak berhasil. Hubungi Owner atau periksa riwayat sebelum menjalankan ulang.{owner&&run.errorMessage&&<details className="mt-2"><summary className="cursor-pointer">Detail kesalahan</summary><p className="break-all mt-1">{run.errorMessage}</p></details>}</div>:<p role="status" className="text-sm">Analisis sedang diproses. Status diperbarui secara otomatis.</p>}
    <Button onClick={context.reload} icon="refresh">Muat ulang status</Button></div>;
}
// Business context stays visible; original reproducibility fields stay in the owner technical area.
export function RunMetadata({run,showIdentity=true}){
  return <section className={card+' space-y-3'}>
    {showIdentity?<div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold wrap-break-word">{run.name}</h2><p className="text-xs text-on-surface-variant mt-1">{modeLabel(run)}</p></div><Status value={run.status}/></div>:<h2 className="text-lg font-bold">Ringkasan analisis</h2>}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
      {[...(showIdentity?[['Periode transaksi',run.startDate+' – '+run.endDate],['Tanggal acuan',run.referenceDate]]:[]),['Transaksi dianalisis',formatCount(run.inputTransactionCount)],['Pelanggan dianalisis',formatCount(run.totalCustomers)],['Jumlah segmen',formatCount(run.kValue)],['Selesai dianalisis',showDate(run.completedAt)]].map(([label,value])=><div key={label}><p className="text-xs text-on-surface-variant mb-1">{label}</p><b className="wrap-break-word">{value}</b></div>)}
    </div>
  </section>;
}
export function TechnicalRunMetadata({run}){
  return <div className="space-y-3 text-xs">
    <dl className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      {[['Analysis run ID',run.id],['Model',run.modelVersion],['Preprocessing',run.preprocessing],['K model',formatCount(run.kValue)],['Mulai eksekusi',showDate(run.created_at)],['Selesai',showDate(run.completedAt)]].map(([label,value])=><div key={label}><dt className="text-on-surface-variant">{label}</dt><dd className="font-semibold wrap-break-word">{value??'—'}</dd></div>)}
    </dl>
    <p className="rounded-xl bg-surface-container-low p-3">{run.comparabilityNote||'Gunakan konteks periode analisis ketika menafsirkan hasil.'}</p>
    <dl className="space-y-1"><dt>Input SHA-256</dt><dd className="break-all">{run.inputSha256||'Belum tercatat'}</dd><dt>Artifact SHA-256</dt><dd className="break-all">{run.artifactSha256||'Belum tercatat'}</dd></dl>
  </div>;
}
export function Metrics({metrics}){
  return <div className="space-y-2"><div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
    <Kpi label="Silhouette Score" value={metricText(metrics?.silhouetteScore)} hint="Rentang −1 sampai 1 · lebih tinggi lebih baik" icon="analytics"/>
    <Kpi label="Davies-Bouldin Index" value={metricText(metrics?.daviesBouldinIndex)} hint="Lebih rendah lebih baik" icon="scatter_plot"/>
    <Kpi label="Calinski-Harabasz Score" value={metricText(metrics?.calinskiHarabaszScore)} hint="Lebih tinggi lebih baik pada data sebanding" icon="query_stats"/>
  </div></div>;
}
// Selection context, not a duplicate analytics summary.
export function SelectedAnalysis({run,children}){
  return <section className={card+' py-4! flex flex-wrap items-center justify-between gap-4'}>
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <span className="material-symbols-outlined rounded-xl bg-primary-fixed/60 text-primary p-2.5 shrink-0">analytics</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-on-surface-variant">Analisis terpilih · {modeLabel(run)}</p>
        <h2 className="mt-0.5 text-base font-bold wrap-break-word">{run.name}</h2>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-3"><Status value={run.status}/>{children}</div>
  </section>;
}

export function SegmentDistribution({rows,total,onSegment}){
  const segments=orderedSegments(rows);
  const sum=segments.reduce((n,s)=>n+Number(s.total),0);
  let offset=0;
  return <section className={card+' space-y-5'}>
    <h2 className="text-lg font-bold">Distribusi Segmen Pelanggan</h2>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(12rem,0.85fr)_minmax(0,2fr)] gap-6 items-center">
      <div className="flex items-center justify-center">
        <div className="relative w-full max-w-56 aspect-square">
          <svg viewBox="0 0 120 120" role="img" aria-label={'Distribusi '+formatCount(total)+' pelanggan'} className="w-full h-full">
            <circle cx="60" cy="60" r="44" fill="none" stroke="#EEE5DD" strokeWidth="15"/>
            {segments.map(s=>{const pct=sum?100*Number(s.total)/sum:0,start=offset;offset+=pct;return pct>0?<circle key={s.code} cx="60" cy="60" r="44" pathLength="100" fill="none" stroke={s.color} strokeWidth="15" strokeDasharray={pct+' '+(100-pct)} strokeDashoffset={-start} transform="rotate(-90 60 60)"><title>{s.label+': '+formatCount(s.total)+' ('+percentText(s.percentage)+')'}</title></circle>:null;})}
          </svg>
          <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none">
            <b className="font-bold text-3xl tabular-nums">{formatCount(total)}</b><span className="text-xs text-on-surface-variant">pelanggan</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {segments.map(s=><article key={s.code} className="rounded-xl p-4 min-w-0 border border-black/5 text-on-surface" style={{backgroundColor:s.tint}}>
          <div className="flex justify-between gap-2 items-center">
            <span className="flex items-center gap-2 text-sm font-bold" style={{color:s.color}}><span aria-hidden="true" className="material-symbols-outlined text-xl">{s.icon}</span>{s.label}</span>
            <b className="text-xs tabular-nums" style={{color:s.color}}>{percentText(s.percentage)}</b>
          </div>
          <p className="font-bold text-2xl tabular-nums mt-2">{formatCount(s.total)} <span className="text-xs font-normal text-on-surface-variant">pelanggan</span></p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/80" aria-hidden="true">
            <div className="h-full rounded-full" style={{width:(sum?100*Number(s.total)/sum:0)+'%',backgroundColor:s.color}}/>
          </div>
          <p className="text-xs mt-2">{s.purpose}</p>
          {onSegment&&<button type="button" onClick={()=>onSegment(s.code)} className="inline-flex items-center gap-1 text-xs font-bold mt-2 hover:underline focus-visible:outline-primary" style={{color:s.color}}>Lihat pelanggan <span aria-hidden="true" className="material-symbols-outlined text-sm">arrow_forward</span></button>}
        </article>)}
      </div>
    </div>
  </section>;
}

function ObservedRange({position,min,max,fmt,color}){
  return <div className="mt-3">
    {position!==null&&<div className="relative h-2 rounded-full bg-surface-container-high" role="img" aria-label={'Posisi rata-rata di antara nilai terendah dan tertinggi'}>
      <div className="absolute left-0 h-full rounded-full" style={{width:position+'%',backgroundColor:color}}/>
      <span className="absolute top-1/2 size-3 rounded-full ring-2 ring-white -translate-x-1/2 -translate-y-1/2" style={{left:position+'%',backgroundColor:color}}/>
    </div>}
    <div className="grid grid-cols-2 gap-2 text-[11px] mt-2"><span className="min-w-0">Terendah <b className="block mt-0.5 wrap-break-word">{fmt(min)}</b></span><span className="text-right min-w-0">Tertinggi <b className="block mt-0.5 wrap-break-word">{fmt(max)}</b></span></div>
  </div>;
}

export function RfmStatistics({statistics}){
  const items=[
    ['Terakhir berkunjung','Rata-rata hari sejak kunjungan terakhir',statistics?.recency,v=>metricText(v,2),'hari','schedule','#A84920'],
    ['Jumlah kunjungan','Rata-rata kunjungan per pelanggan',statistics?.frequency,v=>metricText(v,2),'kunjungan','repeat','#087D70'],
    ['Total belanja','Rata-rata belanja per pelanggan',statistics?.monetary,money,'','payments','#9A6009'],
  ].map(([title,desc,s,fmt,unit,icon,color])=>({
    label:title,
    value:s?.average==null?'—':fmt(s?.average)+(unit?' '+unit:''),
    icon,
    hint:<>
      <p>{desc}</p>
      <ObservedRange position={rangePosition(s)} min={s?.min} max={s?.max} fmt={fmt} color={color}/>
      {icon==='repeat'&&<p className="mt-3 pt-2 border-t border-outline-variant/20">Total kunjungan <b className="block text-sm">{formatCount(s?.totalVisits)}</b></p>}
      {icon==='payments'&&<p className="mt-3 pt-2 border-t border-outline-variant/20">Total belanja semua pelanggan <b className="block text-sm wrap-break-word">{money(s?.total)}</b></p>}
    </>,
  }));
  return <section className="space-y-3">
    <h2 className="text-lg font-bold">Pola Kunjungan dan Belanja (RFM)</h2>
    <SummaryStrip items={items}/>
  </section>;
}
