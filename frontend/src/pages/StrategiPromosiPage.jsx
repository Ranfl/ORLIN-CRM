import React,{useState} from 'react';
import {marketingApi} from '../api/marketing.js';
import {analysisApi} from '../api/analysis.js';
import {useResource} from '../hooks/useResource.js';
import {Button,Header,Resource,Tabs,Dialog,SummaryStrip,card} from '../components/CoreUI.jsx';
import {RunPicker,SegmentBadge} from '../components/marketing/MarketingShared.jsx';
import {useRunContext,RunState} from '../components/analysis/AnalysisShared.jsx';
import {SEGMENTS,formatCount,percentText,metricText,profileForRun} from '../utils/analysisLogic.js';
import {money} from '../utils/coreLogic.js';

// Strategy descriptions are business rules, not a new model prediction.
// The observed profile changes with the exact run selected by the user.
export function StrategyProfile({runId,context,profiles,code,expanded=false}){
  if(!runId)return <p className="text-xs text-on-surface-variant">Pilih analisis untuk melihat kondisi pelanggan pada segmen ini.</p>;
  if(context.run?.status!=='completed')return null;
  const profile=profileForRun(profiles.data,runId,code);
  return <Resource resource={profiles}>
    {profile?<div className="rounded-xl bg-surface-container-low p-3 space-y-3">
      {expanded&&<p className="text-xs font-semibold text-on-surface-variant">Data analisis {context.run.name} · Acuan {context.run.referenceDate}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold">Pelanggan aktif di sistem</span>
        <b className="text-sm tabular-nums">{formatCount(profile.eligibleActiveCustomers)} / {formatCount(profile.total)}</b>
      </div>
      {Number(profile.total)===0?<p className="text-xs">Belum ada pelanggan pada segmen ini dalam analisis terpilih.</p>:
      <>
        <div className={expanded?'grid grid-cols-1 sm:grid-cols-3 gap-3':'grid grid-cols-2 sm:grid-cols-3 gap-2'}>
          {[
            ['Rata-rata jarak kunjungan',profile.averageRecency==null?'—':metricText(profile.averageRecency,1)+' hari'],
            ['Rata-rata kunjungan',metricText(profile.averageFrequency,1)],
            ['Rata-rata belanja',money(profile.averageMonetary)],
          ].map(([label,value])=><div key={label} className="min-w-0"><p className="text-[11px] text-on-surface-variant">{label}</p><b className="text-sm wrap-break-word">{value}</b></div>)}
        </div>
        {expanded&&<div className="border-t border-outline-variant/25 pt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs">Total belanja dalam periode analisis</p><b className="text-sm">{money(profile.totalMonetary)}</b></div>}
        {Number(profile.eligibleActiveCustomers)===0&&<p className="text-xs">Tidak ada pelanggan berstatus aktif pada segmen ini saat data dimuat.</p>}
      </>}
      {expanded&&<p className="text-xs text-on-surface-variant">Anggota segmen mengikuti analisis terpilih; status pelanggan mengikuti data sekarang. Jumlah tersebut bukan jumlah target campaign yang pasti memenuhi syarat.</p>}
    </div>:<p className="text-xs text-on-surface-variant">Profil segmen belum tersedia untuk analisis ini.</p>}
  </Resource>;
}

export default function StrategiPromosiPage({user,onCreateCampaign,onNavigate,selectedId,initialSegment,onSelectContext,onOpenAnalysis}){
  const [selected,setSelected]=useState(null);
  const segment=initialSegment||'all';
  const context=useRunContext(selectedId);
  const runId=String(context.id||'');
  const selectContext=(id,code)=>{setSelected(null);onSelectContext(id||null,code==='all'?null:code);};
  const list=useResource(['strategies',segment],signal=>marketingApi.strategies(segment,signal));
  const profiles=useResource(['strategy-profiles',runId],signal=>analysisApi.profiles(runId,signal),{enabled:context.run?.status==='completed'&&String(context.run.id)===String(runId)});
  const detail=useResource(['strategy',selected],signal=>marketingApi.strategy(selected,signal),{enabled:!!selected});
  const distribution=context.summary.data?.segmentDistribution;
  const canCreate=s=>user.role==='owner'&&context.run?.status==='completed'&&String(context.run.id)===String(runId)&&s.isActive&&s.segment?.isActive;
  function start(s){if(canCreate(s))onCreateCampaign({strategyId:String(s.id),segmentCode:s.segment?.code,analysisRunId:runId});}
  const refresh=()=>{list.reload();context.reload();profiles.reload();if(selected)detail.reload();};
  const profileProps={runId,context,profiles};
  return <div className="space-y-6">
    <Header title="Strategi Promosi"><Button icon="arrow_back" disabled={!context.complete} onClick={()=>onOpenAnalysis(runId,segment==='all'?null:segment)}>Detail analisis</Button><Button icon="campaign" onClick={()=>onNavigate('campaign')}>Daftar campaign</Button><Button icon="refresh" onClick={refresh}>Muat ulang</Button></Header>
    <section className={card+' py-4! flex flex-wrap gap-4 items-center'}>
      <div className="w-full lg:max-w-xl min-w-0"><RunPicker value={runId} onChange={value=>selectContext(value,segment)} context={context}/></div>
      <p className="text-xs text-on-surface-variant flex-1 min-w-44">Strategi membantu menentukan pendekatan ke pelanggan. Owner bebas memilih penawaran, jadwal, dan membuat campaign tanpa strategi.</p>
    </section>
    {!context.complete&&<>{(!runId||context.detail.status==='ready')&&<RunState context={context} owner={user.role==='owner'}/>}<Button icon="analytics" onClick={()=>onNavigate('rfm-segmentasi')}>Buka RFM & Segmentasi</Button></>}
    {!!runId&&context.run?.status==='completed'&&<Resource resource={context.summary}><SummaryStrip items={SEGMENTS.map(s=>{
      const row=distribution?.find(r=>r.code===s.code);
      return {label:s.label,value:formatCount(row?.total??(distribution?0:null)),hint:percentText(row?.percentage??(distribution?0:null))+' dari pelanggan yang dianalisis',icon:s.icon};
    })}/></Resource>}
    <Tabs value={segment} onChange={value=>selectContext(runId,value)} options={ [['all','Semua strategi'],...SEGMENTS.map(s=>[s.code,s.label])] }/>
    <Resource resource={list} empty={!list.data?.strategies?.length} message="Tidak ada strategi aktif untuk segmen ini.">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {list.data?.strategies?.map(s=>{
          const code=s.segment?.code,meta=SEGMENTS.find(item=>item.code===code);
          return <article key={s.id} className={card+' flex flex-col gap-3'}>
            <div className="flex justify-between items-start flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5" style={{backgroundColor:meta?.tint,color:meta?.color}}><span aria-hidden="true" className="material-symbols-outlined text-base">{meta?.icon||'group'}</span><span className="font-bold text-xs">{s.segment?.name||meta?.label||'—'}</span></span>
              <span className="text-xs text-on-surface-variant">{meta?.purpose||s.objective}</span>
            </div>
            <h2 className="text-lg font-bold">{s.strategyName}</h2>
            <p className="text-sm text-on-surface-variant whitespace-pre-wrap wrap-break-word flex-1">{s.description||'Deskripsi belum tersedia.'}</p>
            <StrategyProfile {...profileProps} code={code}/>
            <div className="flex flex-wrap gap-2 pt-3 border-t border-outline-variant/20">
              <Button icon="visibility" onClick={()=>setSelected(String(s.id))}>Detail</Button>
              {user.role==='owner'&&<Button primary icon="add" disabled={!canCreate(s)} onClick={()=>start(s)}>Buat campaign</Button>}
            </div>
          </article>;
        })}
      </div>
    </Resource>
    {selected&&<Dialog title="Detail strategi promosi" onClose={()=>setSelected(null)}><Resource resource={detail}>{detail.data?.strategy&&(()=>{
      const s=detail.data.strategy,meta=SEGMENTS.find(item=>item.code===s.segment?.code);
      return <div className="space-y-4">
        <SegmentBadge code={s.segment?.code} name={s.segment?.name}/>
        <h3 className="text-xl font-bold">{s.strategyName}</h3>
        <p className="text-sm font-semibold text-primary">{meta?.purpose||s.objective||'—'}</p>
        <p className="text-sm whitespace-pre-wrap wrap-break-word">{s.description||'—'}</p>
        {s.segment?.description&&<p className="text-xs text-on-surface-variant">Karakter segmen: {s.segment.description}</p>}
        <StrategyProfile {...profileProps} code={s.segment?.code} expanded/>
        <p className="text-xs text-on-surface-variant">Status strategi: {s.isActive?'Aktif':'Nonaktif'} · Tidak otomatis membuat promo atau mengirim campaign.</p>
        {user.role==='owner'&&<Button primary disabled={!canCreate(s)} onClick={()=>{start(s);setSelected(null);}}>Gunakan strategi</Button>}
      </div>;
    })()}</Resource></Dialog>}
  </div>;
}
