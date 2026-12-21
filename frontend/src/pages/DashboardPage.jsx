import React, { useState } from 'react';
import { coreApi } from '../api/core.js';
import { useResource } from '../hooks/useResource.js';
import { money, numberText, todayWib, downloadCsv } from '../utils/coreLogic.js';
import { Button, Header, Kpi, Resource, Disclosure, input } from '../components/CoreUI.jsx';
import { servicePeriod,dateLabelWib } from '../utils/dashboardLogic.js';
import { Trend,SegmentationPanel,TopServicesPanel,TransactionsPanel,CampaignPanel } from '../components/dashboard/DashboardPanels.jsx';

export default function DashboardPage({user,onNavigate,onShowToast,onOpenCampaign,onCreateCampaign,onOpenTransaction}) {
  const [reference,setReference]=useState(todayWib()),[date,setDate]=useState(reference),[serviceScope,setServiceScope]=useState('30');
  const dash=useResource(['dashboard',reference],signal=>coreApi.dashboard(reference,signal));
  const d=dash.data, k=d?.kpi, analysis=d?.analysis;
  const insight=useResource(['insight',analysis?.id],signal=>coreApi.insights(analysis.id,signal),{enabled:!!analysis?.id});
  const topPeriod=servicePeriod(serviceScope,reference,d?.periods?.topService);
  const services=useResource(['dashboard-top',topPeriod],signal=>coreApi.transactionReport(topPeriod,signal),{enabled:!!d&&!!topPeriod});
  const master=useResource('dashboard-service-master',signal=>coreApi.services({status:'all'},signal));
  const recentPeriod=d?.weeklyActivity?.current;
  const recent=useResource(['dashboard-recent',recentPeriod?.startDate,recentPeriod?.endDate],signal=>coreApi.transactions({page:1,limit:3,status:'completed',startDate:recentPeriod.startDate,endDate:recentPeriod.endDate},signal),{enabled:!!recentPeriod});
  const items=insight.data?.insights||[];
  const exportDashboard=()=>{
    if(!d)return;
    const rows=[
      ['Tanggal referensi',d.referenceDate],
      ['Pendapatan kumulatif selesai',k.totalRevenueExact??k.totalRevenue],
      ['Total transaksi selesai',k.totalTransactions],
      ['Transaksi selesai dengan promo',k.transactionsWithPromo],
      ['Biaya lainnya',k.totalOtherFees],
      ['Potongan promo',k.totalPromotionDiscount],
      ['Pelanggan master saat ini',k.totalCustomers],
      ['Pelanggan aktif saat ini',k.activeCustomers],
      ['Pelanggan baru 7 hari',k.newCustomersThisWeek],
      ['Rata-rata transaksi',k.averageTransactionValue],
      ['Analysis ID',analysis?.id],['Analysis reference',analysis?.referenceDate],
      ...(d.segmentDistribution||[]).map(s=>['Segmen '+s.name,s.total]),
      ...Object.entries(d.campaignCounts||{}).map(([status,n])=>['Campaign '+status,n]),
      ...(d.weeklyActivity?.days||[]).flatMap(day=>[['Transaksi '+day.date,day.transactions],['Pendapatan '+day.date,day.revenue]])
    ];
    downloadCsv('dashboard-orlin-'+d.referenceDate+'.csv',[['Metrik',r=>r[0]],['Nilai',r=>r[1]]],rows);
    onShowToast?.('CSV ringkasan disiapkan.','check_circle');
  };
  function refresh(){dash.reload();insight.reload();services.reload();master.reload();recent.reload();}
  return <div className="space-y-5">
    <Header title="Dashboard">
      <form onSubmit={e=>{e.preventDefault();setReference(date);}} className="flex flex-wrap items-center gap-2">
        <label htmlFor="dashboard-date" className="text-xs font-semibold" title="Batas akhir data transaksi, bukan filter satu hari. Master pelanggan dan status campaign tetap saat ini.">Hingga tanggal</label>
        <input id="dashboard-date" aria-label="Tanggal akhir laporan dashboard (WIB)" type="date" required max={todayWib()} value={date} onChange={e=>setDate(e.target.value)} className={input+' w-auto!'}/>
        <Button type="submit" primary>Terapkan</Button>
      </form>
      <Button icon="refresh" onClick={refresh}>Refresh</Button>
      <Button icon="download" disabled={!d} onClick={exportDashboard}>Ekspor CSV</Button>
    </Header>
    <Resource resource={dash}>{d&&<>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <Kpi label="Total Pendapatan" value={money(k.totalRevenueExact??k.totalRevenue)} hint={'Setelah promo & biaya lainnya · s.d. '+dateLabelWib(d.referenceDate)} icon="payments"/>
        <Kpi label="Total Basis Pelanggan" value={numberText(k.totalCustomers)} hint={numberText(k.activeCustomers)+' aktif '} icon="group"/>
        <Kpi label="Volume Transaksi" value={numberText(k.totalTransactions)} hint={'Rata-rata '+money(k.averageTransactionValue)} icon="receipt_long"/>
        <Kpi label="Pelanggan Baru" value={numberText(k.newCustomersThisWeek)} hint={dateLabelWib(d.periods?.newCustomer?.startDate)+' – '+dateLabelWib(d.referenceDate)} icon="person_add"/>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Trend key={reference} points={d.transactionTrend||[]}/>
        <SegmentationPanel analysis={analysis} distribution={d.segmentDistribution} onOpen={()=>onNavigate('rfm-segmentasi',false,analysis?.id)}/>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-5 items-stretch">
        <TopServicesPanel report={services} master={master} scope={serviceScope} onScope={setServiceScope} onOpen={()=>onNavigate('services')}/>
        <TransactionsPanel key={reference} weekly={d.weeklyActivity} recent={recent} onOpen={()=>onNavigate('transaksi')} onDetail={onOpenTransaction}/>
        <CampaignPanel dashboard={d} owner={user?.role==='owner'} onCreate={onCreateCampaign} onOpen={()=>onNavigate('campaign')} onDetail={onOpenCampaign}/>
      </div>
      {/* Insight remains available without repeating the whole analysis detail page. */}
      <Disclosure title="Insight CRM">
        {analysis?<><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-on-surface-variant">Hasil {dateLabelWib(analysis.referenceDate)}</p><Button onClick={()=>onNavigate('analysis-detail',false,analysis.id,null,'insights')}>Tinjau insight</Button></div>
          <Resource resource={insight} empty={!items.length} message="Belum ada insight."><div className="divide-y divide-outline-variant/20">{items.map(i=><article key={i.type} className="flex gap-3 py-3"><span aria-hidden="true" className="material-symbols-outlined text-primary">{i.severity==='warning'?'warning':'insights'}</span><div className="min-w-0"><h3 className="text-sm font-semibold">{i.title}</h3><p className="text-sm text-on-surface-variant mt-1 wrap-break-word">{i.message}</p></div></article>)}</div></Resource></>:<p className="text-sm text-on-surface-variant">Jalankan analisis untuk melihat insight.</p>}
      </Disclosure>
    </>}</Resource>
  </div>;
}
