import React from 'react';
import {analysisApi} from '../../api/analysis.js';
import {useResource} from '../../hooks/useResource.js';
import {Resource,card} from '../CoreUI.jsx';
import AnalysisRunPicker from '../AnalysisRunPicker.jsx';
import {SEGMENTS,modeLabel,formatCount} from '../../utils/analysisLogic.js';
import {MODES,CHANNELS} from '../../utils/marketingLogic.js';
export function ModeBadge({mode}){
  return <span className={'inline-block rounded-full px-2.5 py-1 text-[11px] font-bold '+(mode==='live'?'bg-emerald-100 text-emerald-800':mode==='test'?'bg-amber-100 text-amber-800':'bg-primary-fixed text-primary')}>{mode==='live'?'Aktual':mode==='simulation'||mode==='test'?'Riwayat pengujian':MODES[mode]||mode||'—'}</span>;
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
export function Readiness({resource,owner=false}){
  const data=resource.data;
  return <section className={card+' space-y-4'}>
    <h2 className="text-lg font-bold">Kesiapan pengiriman pesan</h2>
    <Resource resource={resource}>{data&&<>
      <p className="rounded-xl bg-surface-container-low p-3 text-sm text-on-surface-variant">{data.actualDeliveryEnabled?'Konfigurasi pengiriman tersedia.':'Belum semua cara pengiriman yang dipilih siap. Hubungi administrator sistem.'}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {Object.entries(data.channels||{}).map(([ch,v])=><div className="rounded-xl border border-outline-variant/25 p-4 space-y-3" key={ch}>
          <h3 className="text-sm font-bold">{CHANNELS[ch]||ch}</h3>
          {[['Kesiapan',v.liveReady===true]].map(([label,ready])=><div key={label} className="flex flex-wrap justify-between items-center gap-2 text-sm"><span>{label}</span><span className={'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold '+(ready?'bg-emerald-100 text-emerald-800':'bg-surface-container-high text-on-surface-variant')}>{ready?'Dikonfigurasi':'Belum siap'}</span></div>)}
        </div>)}
      </div>
      {owner&&<details className="text-xs border-t border-outline-variant/20 pt-3"><summary className="cursor-pointer font-semibold text-primary">Detail teknis pengiriman</summary><div className="mt-2 space-y-1">{Object.entries(data.channels||{}).map(([ch,v])=><p key={ch} className="wrap-break-word">{CHANNELS[ch]||ch}: {v.reason||'—'}</p>)}<p className="wrap-break-word">{data.note}</p></div></details>}
    </>}</Resource>
  </section>;
}
