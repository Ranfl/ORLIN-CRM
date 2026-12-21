import React,{useState} from 'react';
import { card, Resource } from '../CoreUI.jsx';
import { money, numberText } from '../../utils/coreLogic.js';
import { monthLabel, percentText } from '../../utils/dashboardLogic.js';
import { serviceValueShares } from '../../utils/transactionView.js';

const palette=['#94451a','#d89b72','#65452e','#e9c46a','#63836a','#b0a299'];

export default function TransactionCharts({report}) {
  const [selected,setSelected]=useState(null);
  const all=report.data?.monthlyTrend||[];
  const trend=all.slice(-12);
  const volume=trend.some(t=>Number(t.totalTransactions)>0);
  const max=Math.max(1,...trend.map(t=>Number(t.totalTransactions)||0));
  const detail=trend.find(t=>t.month===selected);
  const shares=serviceValueShares(report.data?.topServices,report.data?.grossServiceRevenue);
  return <Resource resource={report}>
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <section className={card+' min-w-0 space-y-4'}>
        <div><h3 className="font-bold">Volume transaksi bulanan</h3><p className="text-xs text-on-surface-variant mt-1">Maksimal 12 bulan terakhir dalam periode</p></div>
        {!volume?<div className="rounded-xl bg-surface-container-low px-4 py-8 text-center text-sm text-on-surface-variant">Tidak ada transaksi selesai pada bulan yang ditampilkan.</div>:<>
          <div className="overflow-x-auto pb-2">
            <div className="flex gap-2 items-end min-w-105">
              {trend.map(t=><button type="button" key={t.month} aria-pressed={selected===t.month}
                aria-label={monthLabel(t.month)+': '+numberText(t.totalTransactions)+' transaksi selesai, '+money(t.revenue)}
                title={monthLabel(t.month)+' · '+numberText(t.totalTransactions)+' transaksi'}
                onClick={()=>setSelected(old=>old===t.month?null:t.month)}
                className="flex flex-col flex-1 min-w-0 items-center justify-end gap-2 rounded-lg focus-visible:outline-primary">
                <span className="text-xs tabular-nums font-semibold">{numberText(t.totalTransactions)}</span>
                <span className="w-full h-32 flex items-end justify-center border-b border-outline-variant/30">
                  <span className={'block w-3/4 max-w-10 rounded-t-md '+(selected===t.month?'bg-primary':'bg-secondary-container')} style={{height:(t.totalTransactions?Math.max(3,Number(t.totalTransactions)/max*100):0)+'%'}}/>
                </span>
                <span className="text-[10px] whitespace-nowrap text-on-surface-variant">{t.month.slice(5)}/{t.month.slice(2,4)}</span>
              </button>)}
            </div>
          </div>
          {detail?<div role="status" className="rounded-xl bg-surface-container-low p-3 text-sm flex flex-wrap justify-between gap-2"><b>{monthLabel(detail.month)}</b><span>{numberText(detail.totalTransactions)} transaksi · {money(detail.revenue)}</span></div>:<p className="text-xs text-on-surface-variant">Pilih bulan untuk melihat detail pendapatan.</p>}
        </>}
      </section>
      <section className={card+' min-w-0 space-y-4'}>
        <div><h3 className="font-bold">Kontribusi nilai layanan</h3></div>
        {!shares.length?<div className="rounded-xl bg-surface-container-low px-4 py-8 text-center text-sm text-on-surface-variant">Belum ada nilai layanan pada periode ini.</div>:<div className="flex flex-col sm:flex-row gap-4 items-center">
          <div className="relative shrink-0 w-36 h-36">
            <svg viewBox="0 0 120 120" className="w-full h-full" role="img" aria-label="Diagram kontribusi nilai layanan">
              <circle cx="60" cy="60" r="43" stroke="#f3e6d8" strokeWidth="14" fill="none"/>
              {shares.map((s,i)=><circle key={s.key} cx="60" cy="60" r="43" pathLength="100" stroke={palette[i]} strokeWidth="14" fill="none" strokeDasharray={s.percent+' '+(100-s.percent)} strokeDashoffset={-s.offset} transform="rotate(-90 60 60)"/>)}
            </svg>
            <div className="absolute inset-0 flex flex-col justify-center items-center pointer-events-none"><b className="text-xl">100%</b><span className="text-[10px] text-on-surface-variant">nilai layanan</span></div>
          </div>
          <div className="flex-1 min-w-0 w-full divide-y divide-outline-variant/20">
            {shares.map((s,i)=><div className="py-2 flex justify-between gap-3 items-start text-xs" key={s.key}>
              <span className="flex gap-2 min-w-0"><span className="w-2.5 h-2.5 mt-0.5 rounded-full shrink-0" style={{background:palette[i]}}/><span className="wrap-break-word">{s.name}</span></span>
              <span className="text-right shrink-0"><b className="block tabular-nums">{money(s.value)}</b><span className="text-on-surface-variant">{percentText(s.percent)}</span></span>
            </div>)}
          </div>
        </div>}
      </section>
    </div>
  </Resource>;
}
