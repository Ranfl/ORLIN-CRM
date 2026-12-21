import React,{useId,useState} from 'react';
import {Button,Status,Resource,card} from '../CoreUI.jsx';
import {money,numberText,showDate,active} from '../../utils/coreLogic.js';
import {contribution,growth,percentText,dateLabelWib,monthLabel,campaignProgress} from '../../utils/dashboardLogic.js';
import {promotionText,campaignChannels,CHANNELS,MODES} from '../../utils/marketingLogic.js';

const Title=({icon,children})=><h2 className="text-[17px] font-bold flex items-center gap-2 min-w-0"><span aria-hidden="true" className="material-symbols-outlined text-primary text-xl rounded-lg bg-primary-fixed/45 p-1.5">{icon}</span>{children}</h2>;
const LinkButton=({onClick,children})=><button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-sm text-primary font-semibold hover:underline text-left shrink-0">{children}<span className="material-symbols-outlined text-base" aria-hidden="true">chevron_right</span></button>;
const Bar=({value})=>value!=null?<div className="h-1.5 bg-outline-variant/25 rounded-full overflow-hidden" aria-hidden="true"><div className="h-full bg-linear-to-r from-primary to-secondary-container rounded-full" style={{width:Math.max(0,Math.min(100,value))+'%'}}/></div>:null;

export function Trend({points}) {
  const [series,setSeries]=useState('all');
  const [hover,setHover]=useState(null),[pinned,setPinned]=useState(null);
  const gradient=useId();
  const maxR=Math.max(1,...points.map(p=>Number(p.revenue)||0)),maxT=Math.max(1,...points.map(p=>Number(p.transactions)||0));
  const x=i=>62+i*522/Math.max(1,points.length-1),y=(v,max)=>170-130*(Number(v)||0)/max;
  const path=(field,max)=>points.map((p,i)=>(i?'L':'M')+' '+x(i)+' '+y(p[field],max)).join(' ');
  const selected=hover??pinned,point=selected==null?null:points[selected];
  const revenueOn=series!=='transactions',transactionsOn=series!=='revenue';
  const pick=i=>setPinned(old=>old===i?null:i);
  return <section className={card+' xl:col-span-8 min-w-0'}>
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div><h2 className="text-lg font-bold">Tren Penjualan &amp; Transaksi</h2><p className="text-xs text-on-surface-variant mt-1">12 bulan hingga tanggal pilihan</p></div>
      <div className="flex flex-wrap gap-1">{[['all','Gabungan'],['revenue','Pendapatan'],['transactions','Transaksi']].map(([id,label])=><button key={id} type="button" aria-pressed={series===id} onClick={()=>setSeries(id)} className={'rounded-full px-3 py-1.5 text-xs font-semibold '+(series===id?'bg-primary text-white':'bg-surface-container-low')}>{label}</button>)}</div>
    </div>
    {!points.length?<p className="text-sm text-on-surface-variant py-10 text-center">Data tren belum tersedia.</p>:<>
      <div className="overflow-x-auto" onPointerLeave={()=>setHover(null)}>
        <div className="relative min-w-120">
          <svg viewBox="0 0 650 216" className="w-full h-auto" role="group" aria-label="Grafik bulanan. Pilih setiap bulan untuk detail." onKeyDown={e=>{if(e.key==='Escape'){setPinned(null);setHover(null);}}}>
            <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#94451a" stopOpacity=".20"/><stop offset="100%" stopColor="#94451a" stopOpacity="0"/></linearGradient></defs>
            {[0,.25,.5,.75,1].map(p=><g key={p}>
              <line x1="62" x2="584" y1={y(p,1)} y2={y(p,1)} stroke="#ede0d2" strokeDasharray="4 4"/>
              {revenueOn&&<text x="56" y={y(p,1)+3} fontSize="9" textAnchor="end" fill="#94451a">{new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(maxR*p)}</text>}
              {transactionsOn&&<text x="592" y={y(p,1)+3} fontSize="9" fill="#55433b">{Math.round(maxT*p)}</text>}
            </g>)}
            {revenueOn&&<><path d={path('revenue',maxR)+' L '+x(points.length-1)+' 170 L '+x(0)+' 170 Z'} fill={'url(#'+gradient+')'}/><path d={path('revenue',maxR)} stroke="#94451a" strokeWidth="3" fill="none" strokeLinecap="round"/></>}
            {transactionsOn&&<path d={path('transactions',maxT)} stroke="#e29a66" strokeWidth="2.5" fill="none" strokeDasharray="6 4"/>}
            {point&&<line x1={x(selected)} x2={x(selected)} y1="28" y2="177" stroke="#94451a" strokeOpacity=".5" strokeDasharray="3 3"/>}
            {points.map((p,i)=><g key={p.month}>
              <text x={x(i)} y="195" fontSize="9" textAnchor="middle" fill="#55433b">{p.month.slice(2)}</text>
              {revenueOn&&<circle cx={x(i)} cy={y(p.revenue,maxR)} r={selected===i?5:3.5} fill="#94451a"/>}
              {transactionsOn&&<circle cx={x(i)} cy={y(p.transactions,maxT)} r={selected===i?5:3.5} fill="#e29a66"/>}
              <rect x={x(i)-18} y="24" width="36" height="154" rx="4" fill="transparent" stroke={selected===i?'#94451a':'transparent'} strokeOpacity=".25" tabIndex={0} role="button" aria-pressed={pinned===i} aria-label={monthLabel(p.month)+', '+money(p.revenue)+', '+numberText(p.transactions)+' transaksi'} className="cursor-pointer focus:outline-none" onPointerEnter={e=>{if(e.pointerType==='mouse')setHover(i);}} onPointerLeave={()=>setHover(null)} onFocus={()=>setHover(i)} onBlur={()=>setHover(null)} onClick={()=>{setHover(null);pick(i);}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(i);}}}/>
            </g>)}
          </svg>
          {point&&<div role="status" className="pointer-events-none absolute top-1 z-10 w-40 rounded-lg bg-espresso text-white px-3 py-2 shadow-lg text-xs" style={{left:Math.max(19,Math.min(81,x(selected)/650*100))+'%',transform:'translateX(-50%)'}}>
            <b>{monthLabel(point.month)}</b>
            {revenueOn&&<p className="mt-1">Pendapatan {money(point.revenue)}</p>}
            {transactionsOn&&<p>{numberText(point.transactions)} transaksi</p>}
          </div>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 mt-1 text-xs">
        {revenueOn&&<span className="text-primary">● Pendapatan (Rp, kiri)</span>}
        {transactionsOn&&<span className="text-on-surface-variant">● Transaksi (kanan)</span>}
        {pinned!=null&&<button type="button" onClick={()=>{setPinned(null);setHover(null);}} className="ml-auto underline text-primary">Tutup detail</button>}
      </div>
    </>}
  </section>;
}

export function SegmentationPanel({analysis,distribution,onOpen}) {
  const segments=[['VVIP','VVIP','text-primary'],['LOYAL','Loyal','text-emerald-700'],['AT_RISK','At Risk','text-amber-800'],['INACTIVE','Inactive','text-outline']];
  return <section className={card+' xl:col-span-4 min-w-0 flex flex-col'}>
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">Segmentasi RFM</h2><p className="text-xs mt-1 text-on-surface-variant">{analysis?'Hasil '+dateLabelWib(analysis.referenceDate):'Belum ada analisis'}</p></div><LinkButton onClick={onOpen}>Detail</LinkButton></div>
    <div className="grid grid-cols-2 gap-3 mt-4">
      {segments.map(([code,label,color])=>{const row=distribution?.find(s=>s.code===code);return <div key={code} className="rounded-xl p-3 bg-surface-container-low">
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold"><span className={color}>{label}</span><span>{analysis&&row?percentText(row.percentage):'—'}</span></div>
        <p className="text-lg font-bold tabular-nums mt-2">{analysis&&row?numberText(row.total):'—'} <span className="text-xs font-normal">pelanggan</span></p>
        <div className="mt-3"><Bar value={analysis&&row?row.percentage:null}/></div>
      </div>;})}
    </div>
    <div className="rounded-xl mt-3 px-4 py-3 bg-espresso text-white flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-cream">Total pelanggan dianalisis</span><b className="text-xl tabular-nums">{analysis?numberText(analysis.totalCustomers):'—'}</b>
    </div>
  </section>;
}

export function TopServicesPanel({report,master,scope,onScope,onOpen}) {
  const rows=report.data?.topServices||[];
  const byId=new Map((master.data?.services||[]).map(s=>[String(s.id),s]));
  const denominator=report.data?.grossServiceRevenue;
  return <section className={card+' min-w-0 flex flex-col gap-3'}>
    <div className="flex justify-between flex-wrap gap-2 items-center"><Title icon="spa">Layanan Terlaris</Title>
      <select aria-label="Periode layanan terlaris" value={scope} onChange={e=>onScope(e.target.value)} className="text-xs font-semibold text-primary bg-surface-container-low rounded-lg py-2 px-2 border border-outline-variant/25"><option value="30">30 hari</option><option value="all">Semua riwayat</option></select>
    </div>
    <p className="text-xs text-on-surface-variant">Urutan jumlah layanan · nilai sebelum promo</p>
    <Resource resource={report} empty={!rows.length} message="Tidak ada transaksi selesai pada periode ini.">
      {rows.slice(0,4).map((s,i)=>{const share=contribution(s.revenue,denominator),m=byId.get(String(s.id));return <article key={s.id} className="rounded-xl bg-surface-container-low/70 border border-outline-variant/15 p-3 space-y-2">
        <div className="flex gap-2 items-start justify-between"><div className="flex gap-2 items-start min-w-0"><span className={'rounded-full w-6 h-6 text-xs shrink-0 flex justify-center items-center font-bold '+(i===0?'bg-primary text-white':'bg-primary-fixed text-primary')}>{i+1}</span><div className="min-w-0"><b className="block text-sm wrap-break-word">{s.serviceName}</b><span className="text-[11px] text-on-surface-variant">{s.serviceCode}</span></div></div><div className="text-right shrink-0"><b className="block text-sm text-primary tabular-nums">{m?money(m.price):'—'}</b><span className="text-[10px] text-on-surface-variant">Harga master</span></div></div>
        <Bar value={share}/>
        <div className="flex flex-wrap justify-between gap-1 text-xs"><span className="text-on-surface-variant">{numberText(s.totalQuantity)} unit · {numberText(s.totalTransactions)} transaksi</span><b className="text-primary">Kontribusi {percentText(share)}</b></div>
        <p className="text-xs text-on-surface-variant">{money(s.revenue)} nilai layanan</p>
      </article>;})}
    </Resource>
    {master.status==='error'&&<p className="text-xs text-error">Harga master belum tersedia. <button type="button" className="underline" onClick={master.reload}>Muat ulang</button></p>}
    {report.data?.period&&<p className="text-[11px] text-on-surface-variant">{dateLabelWib(report.data.period.startDate)} – {dateLabelWib(report.data.period.endDate)}</p>}
    <div className="border-t border-outline-variant/20 pt-3 mt-auto flex items-center justify-between gap-2 flex-wrap"><p className="text-xs text-on-surface-variant">{master.status==='ready'?numberText([...byId.values()].filter(active).length)+' layanan aktif':'Katalog saat ini'}</p><LinkButton onClick={onOpen}>Kelola layanan</LinkButton></div>
  </section>;
}

export function TransactionsPanel({weekly,recent,onOpen,onDetail}) {
  const [selected,setSelected]=useState(null);
  const days=weekly?.days||[],current=weekly?.current,previous=weekly?.previous;
  const max=Math.max(1,...days.map(d=>Number(d.transactions)||0));
  const change=growth(current?.transactions,previous?.transactions);
  return <section className={card+' min-w-0 flex flex-col gap-3'}>
    <div className="flex flex-wrap gap-2 items-center justify-between"><Title icon="receipt_long">Transaksi</Title><span className="text-xs text-primary bg-primary-fixed/50 font-semibold px-2 py-1 rounded-lg">7 hari terakhir</span></div>
    {current?<><p className="text-xs text-on-surface-variant">{dateLabelWib(current.startDate)} – {dateLabelWib(current.endDate)}</p>
      <div className="rounded-xl bg-surface-container-low/70 p-3.5 space-y-3">
        <div className="flex justify-between items-start gap-2"><div><p className="text-xs text-on-surface-variant">Volume transaksi selesai</p><p className="font-bold text-2xl tabular-nums">{numberText(current.transactions)} <span className="font-normal text-xs">trx</span></p></div><div className="text-right"><b className={'text-xs '+(change==null?'text-on-surface-variant':change>=0?'text-emerald-700':'text-amber-800')}>{change==null?'—':(change>0?'+':'')+percentText(change)}</b><p className="text-[10px] text-on-surface-variant">vs 7 hari sebelumnya</p></div></div>
        <div className="grid grid-cols-7 gap-1 items-end">{days.map((d,i)=><button type="button" key={d.date} aria-label={dateLabelWib(d.date)+', '+numberText(d.transactions)+' transaksi, '+money(d.revenue)} aria-pressed={selected===d.date} title={numberText(d.transactions)+' transaksi · '+money(d.revenue)} className="flex flex-col items-center justify-end min-w-0 gap-1" onClick={()=>setSelected(old=>old===d.date?null:d.date)}>
          <span className="text-[10px] tabular-nums">{numberText(d.transactions)}</span><span className="w-full h-20 flex flex-col justify-end"><span className={'block rounded-t-lg w-full '+(selected===d.date?'bg-primary':'bg-secondary-container')} style={{height:(d.transactions?Math.max(4,d.transactions/max*100):0)+'%'}}/></span><span className="text-[10px] text-on-surface-variant">{d.date.slice(8)}</span>
        </button>)}</div>
        {selected&&days.some(d=>d.date===selected)&&(()=>{const d=days.find(d=>d.date===selected);return <p role="status" className="text-xs text-on-surface-variant">{dateLabelWib(d.date)} · {numberText(d.transactions)} trx · {money(d.revenue)}</p>;})()}
        <div className="border-t border-outline-variant/20 pt-2 flex justify-between gap-2 items-center text-xs"><span>Pendapatan 7 hari</span><b className="text-primary tabular-nums">{money(current.revenue)}</b></div>
      </div></>:<p className="text-xs text-on-surface-variant">Ringkasan mingguan belum tersedia.</p>}
    <h3 className="text-xs font-bold">Transaksi terbaru dalam periode</h3>
    <Resource resource={recent} empty={!recent.data?.transactions?.length} message="Tidak ada transaksi selesai pada periode ini.">
      <div className="space-y-2">{recent.data?.transactions?.slice(0,3).map(t=><button key={t.id} type="button" onClick={()=>onDetail(t.id)} className="text-left w-full rounded-xl bg-surface-container-low/70 p-3 flex items-start gap-2.5 hover:bg-surface-container-low transition-colors border border-outline-variant/15">
        <span className="material-symbols-outlined text-primary bg-primary-fixed rounded-lg p-1.5 text-lg" aria-hidden="true">receipt_long</span>
        <div className="min-w-0 flex-1"><b className="block text-sm truncate">{t.customer?.name||'—'}</b><p className="text-[11px] text-on-surface-variant truncate">{t.items?.map(i=>i.service?.serviceName).filter(Boolean).join(', ')||'—'}</p><p className="text-[10px] text-on-surface-variant">{showDate(t.transactionDate)}</p></div><b className="text-primary text-xs text-right shrink-0 tabular-nums">{money(t.totalAmount)}</b>
      </button>)}</div>
    </Resource>
    <div className="mt-auto border-t border-outline-variant/20 pt-3 flex justify-between items-center flex-wrap gap-2"><span className="text-xs text-on-surface-variant">{current?numberText(current.transactions)+' transaksi pada periode':'—'}</span><LinkButton onClick={onOpen}>Lihat transaksi</LinkButton></div>
  </section>;
}

export function CampaignPanel({dashboard,owner,onCreate,onOpen,onDetail}) {
  const activeRows=dashboard.activeCampaigns||[],activeIds=new Set(activeRows.map(c=>String(c.id)));
  const recent=(dashboard.recentCampaigns||[]).filter(c=>!activeIds.has(String(c.id))).slice(0,3);
  const counts=dashboard.campaignCounts;
  const total=counts?Object.values(counts).reduce((sum,v)=>sum+Number(v),0):null;
  const renderActive=c=>{
    const progress=campaignProgress(c),channels=campaignChannels(c).map(ch=>CHANNELS[ch]).join(' & ');
    const offer=promotionText({...c,checkoutOffer:{bundlePrice:c.bundlePrice}});
    return <article key={c.id} className="rounded-xl p-3 space-y-2 bg-surface-container-low/80 border border-outline-variant/20">
      <div className="flex justify-between gap-2 items-start"><button type="button" className="text-left text-sm font-bold min-w-0 wrap-break-word hover:text-primary" onClick={()=>onDetail(c.id)}>{c.campaignName}</button><Status value={c.status}/></div>
      <p className="text-xs font-semibold text-primary">{offer}</p>
      <p className="text-xs text-on-surface-variant">{c.segmentName||'—'} · {numberText(c.totalTargets)} target dikunci</p>
      <p className="text-[11px] text-on-surface-variant">{channels||'—'} · {MODES[c.deliveryMode]||'—'}</p>
      {progress&&progress.percent!=null&&<><div className="flex justify-between gap-2 text-[11px]"><span>{progress.label}</span><b>{numberText(progress.count)}/{numberText(progress.total)}</b></div><Bar value={progress.percent}/></>}
      <p className="text-xs text-on-surface-variant">Promo dipakai: <b className="text-on-surface">{numberText(c.redeemedTransactions)} transaksi</b></p>
    </article>;
  };
  return <section className={card+' min-w-0 flex flex-col gap-3'}>
    <div className="flex justify-between items-center gap-2"><Title icon="campaign">Campaign</Title>{owner&&<button type="button" onClick={onCreate} aria-label="Buat campaign" title="Buat campaign" className="inline-flex rounded-lg bg-primary text-white p-2.5"><span className="material-symbols-outlined text-xl">add</span></button>}</div>
    <p className="text-xs text-on-surface-variant">Status campaign saat ini</p>
    <div className="grid grid-cols-2 gap-2 text-center">{[['active','Aktif'],['scheduled','Terjadwal']].map(([id,label])=><div key={id} className="rounded-lg bg-surface-container-low p-2"><p className="text-[11px] text-on-surface-variant">{label}</p><b className="text-lg">{numberText(counts?.[id])}</b></div>)}</div>
    <h3 className="text-xs font-bold text-primary">Campaign aktif</h3>
    {activeRows.length?activeRows.map(renderActive):<p className="text-xs text-on-surface-variant rounded-xl bg-surface-container-low/70 p-3">Tidak ada campaign aktif.</p>}
    <h3 className="text-xs font-bold mt-2">Campaign terbaru</h3>
    {recent.length?recent.map(c=><button type="button" key={c.id} onClick={()=>onDetail(c.id)} className="text-left flex items-center justify-between w-full gap-2 rounded-xl bg-surface-container-low/70 p-3 border border-outline-variant/15 hover:border-primary/40"><div className="min-w-0"><b className="text-xs block truncate">{c.campaignName}</b><p className="text-[10px] text-on-surface-variant">{c.segmentName||'—'} · {showDate(c.startDatetime).slice(0,10)}</p></div><Status value={c.status}/></button>):<p className="text-xs text-on-surface-variant">Tidak ada campaign terbaru lainnya.</p>}
    <div className="mt-auto border-t border-outline-variant/20 pt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-on-surface-variant">{numberText(total)} campaign terdaftar</span><LinkButton onClick={onOpen}>Lihat campaign</LinkButton></div>
  </section>;
}
