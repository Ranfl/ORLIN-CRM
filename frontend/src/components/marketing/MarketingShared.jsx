import React from 'react';
import {analysisApi} from '../../api/analysis.js';
import {useResource} from '../../hooks/useResource.js';
import {Resource,card} from '../CoreUI.jsx';
import AnalysisRunPicker from '../AnalysisRunPicker.jsx';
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
  const contextRun=context.run;
  return <div className="space-y-2">
    <AnalysisRunPicker value={value} onChange={onChange} selected={contextRun} disabled={disabled}/>
    {value&&<Resource resource={context.detail}>{contextRun&&<p className="text-xs text-on-surface-variant">{modeLabel(contextRun)} · {contextRun.referenceDate} · {contextRun.status==='completed'?'Selesai':contextRun.status} · {formatCount(contextRun.totalCustomers)} pelanggan</p>}</Resource>}
  </div>;
}
export function Readiness({resource}){
  return <section className={card+' space-y-3'}><h2 className="font-serif text-lg font-bold">Kesiapan pengiriman pesan</h2><Resource resource={resource}>{resource.data&&<><div className="flex flex-wrap gap-2 items-center"><ModeBadge mode={resource.data.mode}/><span className="text-xs font-bold">{resource.data.actualDeliveryEnabled?'Pengiriman aktual diaktifkan':'Pengiriman aktual belum diaktifkan'}</span></div><div className="grid sm:grid-cols-2 gap-3">{Object.entries(resource.data.channels||{}).map(([ch,v])=><div className="rounded-2xl bg-surface-container-low p-4 text-xs space-y-1" key={ch}><b>{CHANNELS[ch]||ch}</b><p>Uji coba: {v.testReady?'Siap':'Belum siap'} · Pengiriman aktual: {v.liveReady?'Siap':'Belum siap'}</p><p className="text-on-surface-variant">{v.reason||'—'}</p></div>)}</div><p className="text-xs text-on-surface-variant">{resource.data.note}</p></>}</Resource></section>;
}
