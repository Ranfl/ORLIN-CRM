import React,{useState} from 'react';
import {analysisApi} from '../../api/analysis.js';
import {useResource} from '../../hooks/useResource.js';
import {Button,Field,Resource,input,card} from '../CoreUI.jsx';
import {SEGMENTS,modeLabel,formatCount} from '../../utils/analysisLogic.js';
import {MODES,CHANNELS} from '../../utils/marketingLogic.js';
export function ModeBadge({mode}){
  return <span className={'inline-block rounded-full px-2.5 py-1 text-[11px] font-bold '+(mode==='live'?'bg-emerald-100 text-emerald-800':mode==='test'?'bg-amber-100 text-amber-800':'bg-primary-fixed text-primary')}>{MODES[mode]||mode||'—'}</span>;
}
export function SegmentBadge({code,name}){
  const s=SEGMENTS.find(x=>x.code===code);
  return <span className="inline-flex items-center gap-1.5 text-xs font-bold"><span className="w-2 h-2 rounded-full" style={{background:s?.color||'#88736a'}}/>{name||s?.label||code||'—'}</span>;
}
export function useMarketingRun(id){
  const detail=useResource(['marketing-run',id],signal=>analysisApi.detail(id,signal),{enabled:!!id});
  const run=detail.data?.analysisRun;
  const summary=useResource(['marketing-summary',id],signal=>analysisApi.summary(id,signal),{enabled:run?.status==='completed'});
  return {detail,run,summary};
}
export function RunPicker({value,onChange,context,disabled=false}){
  const [page,setPage]=useState(1);
  const list=useResource(['marketing-runs',page],signal=>analysisApi.list({page,limit:20,status:'completed',mode:'all'},signal));
  const rows=list.data?.analyses||[];
  const contextRun=context.run;
  const items=value&&!rows.some(r=>String(r.id)===value)?[{id:value,name:contextRun?.name||'Analysis #'+value,referenceDate:contextRun?.referenceDate},...rows]:rows;
  return <div className="space-y-2">
    <Field label="Analysis run (completed)"><select className={input} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}><option value="">Pilih analysis run</option>{items.map(r=><option key={r.id} value={r.id}>#{r.id} · {r.name} · {r.referenceDate||'—'}</option>)}</select></Field>
    <div className="flex items-center gap-2 text-xs text-on-surface-variant"><Button disabled={disabled||page<=1} onClick={()=>setPage(p=>p-1)}>‹</Button><span>Halaman {page} / {Math.max(1,list.data?.pagination?.totalPages||1)}</span><Button disabled={disabled||page>=Number(list.data?.pagination?.totalPages||1)} onClick={()=>setPage(p=>p+1)}>›</Button><Button icon="refresh" disabled={disabled} onClick={list.reload}>Muat ulang</Button></div>
    {list.status!=='ready'&&<Resource resource={list}/>}
    {value&&<Resource resource={context.detail}>{contextRun&&<p className="text-xs text-on-surface-variant">{modeLabel(contextRun)} · {contextRun.referenceDate} · {contextRun.status} · {formatCount(contextRun.totalCustomers)} pelanggan</p>}</Resource>}
  </div>;
}
export function Readiness({resource}){
  return <section className={card+' space-y-3'}><h2 className="font-serif text-lg font-bold">Kesiapan channel pengiriman</h2><Resource resource={resource}>{resource.data&&<><div className="flex flex-wrap gap-2 items-center"><ModeBadge mode={resource.data.mode}/><span className="text-xs font-bold">{resource.data.actualDeliveryEnabled?'Pengiriman aktual diaktifkan backend':'Pengiriman aktual belum diaktifkan'}</span></div><div className="grid sm:grid-cols-2 gap-3">{Object.entries(resource.data.channels||{}).map(([ch,v])=><div className="rounded-2xl bg-surface-container-low p-4 text-xs space-y-1" key={ch}><b>{CHANNELS[ch]||ch}</b><p>Test: {v.testReady?'Siap':'Belum siap'} · Live: {v.liveReady?'Siap':'Belum siap'}</p><p className="text-on-surface-variant">{v.reason||'—'}</p></div>)}</div><p className="text-xs text-on-surface-variant">{resource.data.note}</p></>}</Resource></section>;
}
