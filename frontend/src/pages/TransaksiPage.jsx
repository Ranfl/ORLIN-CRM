import React, { useEffect, useState } from 'react';
import { coreApi } from '../api/core.js';
import { nextSort, sortRows, serviceNames } from '../utils/tableSorting.js';
import { checkoutChoices, normalizeLocalTime, sourceLabel, TRANSACTION_PERIODS, transactionPeriod, transactionPeriodError } from '../utils/transactionView.js';
import TransactionCharts from '../components/transactions/TransactionCharts.jsx';
import PagedPicker from '../components/PagedPicker.jsx';
import { useResource, useDebounced } from '../hooks/useResource.js';
import { active, money, flexiblePrice, servicePriceLabel, itemUnitPrice, numberText, todayWib, wibLocal, showDate, editableTransaction, transactionPayload, estimateCheckout, downloadCsv, collectPages } from '../utils/coreLogic.js';
import { Button, IconAction, Header, Disclosure, SummaryStrip, Status, Tabs, Search, Resource, Table, Cell, Pagination, Dialog, Field, ErrorNote, useTask, card, input } from '../components/CoreUI.jsx';

function CustomerPicker({ value, selected, onChange, disabled, allStatuses=false }) {
  return <PagedPicker label="Pelanggan" value={value} selected={selected} onChange={onChange}
    disabled={disabled} scope={allStatuses?'customers-all':'customers-active'} rowsKey="customers"
    limit={10} serverSearch fetchPage={({page,limit,query},signal)=>coreApi.customers({search:query,page,limit,status:allStatuses?'all':'active'},signal)}
    getLabel={c=>c.name+' · '+c.customerCode+(!active(c)?' (nonaktif)':'')}
    placeholder={allStatuses?'Pilih pelanggan':'Pilih pelanggan aktif'} searchPlaceholder={allStatuses?'Cari pelanggan...':'Cari pelanggan aktif...'}/>;
}
function TransactionForm({ original, onSave, busy, error, initialCustomer }) {
  const [selected,setSelected]=useState(original?.customer||initialCustomer||null);
  const [form,setForm]=useState({customerId:String(original?.customerId||initialCustomer?.id||''),transactionDate:original?wibLocal(original.transactionDate):wibLocal(),items:original?.items?.map(x=>({serviceId:String(x.serviceId),quantity:String(x.quantity)}))||[{serviceId:'',quantity:'1'}],promoCampaignId:String(original?.promoCampaignId??''),voucherCode:''});
  const [localError,setLocalError]=useState(null);
  const services=useResource(['transaction-service-options',!!original],signal=>coreApi.services({status:original?'all':'active'},signal));
  const masters=services.data?.services||[];
  const choices=new Map(masters.filter(s=>active(s)||original?.items?.some(i=>String(i.serviceId)===String(s.id))).map(s=>[String(s.id),s]));
  for(const item of original?.items||[]) if(!choices.has(String(item.serviceId))) choices.set(String(item.serviceId),{id:item.serviceId,serviceName:item.service?.serviceName||'Layanan #'+item.serviceId,price:item.unitPrice,isActive:false});
  const update=(idx,key,value)=>setForm(f=>({...f,items:f.items.map((x,i)=>i===idx?{...x,[key]:value}:x)}));
  const selectService=(idx,serviceId)=>setForm(f=>({...f,items:f.items.map((x,i)=>{
    if(i!==idx)return x;
    const service=choices.get(serviceId), prior=original?.items?.find(item=>String(item.serviceId)===serviceId);
    return {serviceId,quantity:x.quantity,...(!prior&&flexiblePrice(service)?{unitPrice:String(service.price)}:{})};
  })}));
  const promoQuery={customerId:form.customerId,transactionDate:form.transactionDate,transactionId:original?.id};
  const promos=useResource(['checkout-promos',promoQuery],signal=>coreApi.eligiblePromos(promoQuery,signal),{enabled:!!form.customerId&&!!form.transactionDate});
  const sameOriginal=!!original&&String(original.customerId)===form.customerId&&wibLocal(original.transactionDate)===normalizeLocalTime(form.transactionDate);
  const offers=checkoutChoices(promos.data?.offers,original,sameOriginal);
  const chosen=offers.find(p=>p.campaignId===form.promoCampaignId);
  const needsVoucher=chosen?.requiresVoucherCode===true&&!(sameOriginal&&String(original?.promoCampaignId)===form.promoCampaignId);
  let estimate=null,quoteError=null;
  try{estimate=estimateCheckout(form.items,masters,original,original?.otherFee??0,chosen);}catch(e){quoteError=e;}
  const invalidPromo=!!form.promoCampaignId&&!chosen;
  const canSubmit=!busy&&services.status==='ready'&&!!estimate&&!!form.customerId&&!!form.transactionDate&&!invalidPromo&&!quoteError&&(!needsVoucher||/^[A-Z0-9-]{1,32}$/.test(form.voucherCode.trim().toUpperCase()));
  const reloadQuote=()=>{setLocalError(null);services.reload();promos.reload();};
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();setLocalError(null);if(!canSubmit)return;try{onSave(transactionPayload(form,original,estimate));}catch(err){setLocalError(err);}}}>
    <CustomerPicker value={form.customerId} selected={selected} disabled={busy} onChange={c=>{setSelected(c);setForm(f=>({...f,customerId:String(c?.id??''),promoCampaignId:String(c?.id??'')===f.customerId?f.promoCampaignId:'',voucherCode:''}));}}/>
    <Field label="Tanggal & waktu transaksi (WIB)"><input type="datetime-local" step="1" max={wibLocal()} value={form.transactionDate} onChange={e=>setForm(f=>({...f,transactionDate:e.target.value,promoCampaignId:normalizeLocalTime(e.target.value)===normalizeLocalTime(f.transactionDate)?f.promoCampaignId:'',voucherCode:''}))} required disabled={busy} className={input}/></Field>
    {original&&<p className="text-xs text-on-surface-variant">Harga lama tetap dipertahankan. Harga fleksibel dapat dikoreksi dalam rentang saat ini dan perubahan akan dicatat.</p>}
    <Resource resource={services}>
      <div className="space-y-2"><div className="flex justify-between items-center"><h3 className="font-bold">Item layanan</h3><Button icon="add" disabled={busy||form.items.length>=100} onClick={()=>setForm(f=>({...f,items:[...f.items,{serviceId:'',quantity:'1'}]}))}>Tambah item</Button></div>
      {form.items.map((item,i)=>{
        const retained=original?.items?.find(x=>String(x.serviceId)===item.serviceId), s=choices.get(item.serviceId);
        const range=flexiblePrice(s), price=item.unitPrice??retained?.unitPrice??s?.price??'';
        const invalid=!!item.serviceId&&itemUnitPrice(item,masters,original)===null;
        return <div key={i} className="grid grid-cols-[minmax(0,1fr)_44px] sm:grid-cols-[minmax(0,1fr)_96px_40px] gap-3 items-end bg-surface-container-low p-3 rounded-xl">
          <div className="col-span-2 sm:col-span-1 min-w-0">
            <Field label={'Layanan '+(i+1)}><select required disabled={busy} className={input} value={item.serviceId} onChange={e=>selectService(i,e.target.value)}>
              <option value="">Pilih layanan</option>{[...choices.values()].map(x=><option key={x.id} value={x.id} disabled={form.items.some((y,j)=>j!==i&&y.serviceId===String(x.id))}>{x.serviceName}{!active(x)?' (layanan lama)':''}</option>)}
            </select></Field>
          </div>
          <Field label="Jumlah"><input type="number" min="1" max="1000" step="1" required disabled={busy} className={input} value={item.quantity} onChange={e=>update(i,'quantity',e.target.value)}/></Field>
          <IconAction icon="delete" title="Hapus item" disabled={busy||form.items.length===1} onClick={()=>setForm(f=>({...f,items:f.items.filter((_,idx)=>idx!==i)}))}/>
          {item.serviceId&&<div className="col-span-full grid sm:grid-cols-2 gap-2 items-end">
            <Field label="Harga satuan (Rp)"><input type="number" step="0.01" required disabled={busy||!range} className={input} value={price} aria-invalid={invalid}
              onChange={e=>update(i,'unitPrice',e.target.value)}/></Field>
            <div className="text-xs text-on-surface-variant pb-2">
              {range?<>Rentang: {servicePriceLabel(s)}{retained&&<div>Harga tercatat: {money(retained.unitPrice)}</div>}</>:retained?'Harga saat transaksi sebelumnya':'Harga tetap'}
            </div>
            {invalid&&<div className="col-span-full"><ErrorNote error="Masukkan harga satuan sesuai rentang layanan (atau pertahankan harga lama)."/></div>}
          </div>}
        </div>;
      })}</div>
    </Resource>
    <div>
      <Field label="Promo"><select className={input} value={form.promoCampaignId} disabled={busy||!form.customerId||!form.transactionDate||(!sameOriginal&&promos.status==='loading')} onChange={e=>setForm(f=>({...f,promoCampaignId:e.target.value,voucherCode:''}))}><option value="">Tanpa promo</option>{invalidPromo&&<option value={form.promoCampaignId}>Promo tidak tersedia</option>}{offers.map(p=><option key={p.campaignId} value={p.campaignId}>{p.campaignName}{p.remainingUses!=null?' · '+p.remainingUses+' tersisa':' · tercatat'}</option>)}</select></Field>
    </div>
    {needsVoucher&&<Field label="Kode voucher *"><input className={input} value={form.voucherCode} maxLength={32} placeholder="Masukkan kode dari pelanggan" disabled={busy} onChange={e=>setForm(f=>({...f,voucherCode:e.target.value.toUpperCase()}))}/></Field>}
    {!form.customerId&&<p className="text-xs text-on-surface-variant">Pilih pelanggan untuk melihat promo yang dapat digunakan.</p>}
    {form.customerId&&promos.status==='ready'&&!offers.length&&<p className="text-xs text-on-surface-variant">Belum ada promo yang berlaku untuk pelanggan ini.</p>}
    {chosen&&chosen.type!=='bundling'&&<p className="text-xs text-on-surface-variant">{chosen.value!=null?(chosen.unit==='percent'?numberText(chosen.value)+'%':money(chosen.value))+' potongan layanan':chosen.description||'Promo tanpa potongan harga'}</p>}
    {promos.status==='error'&&<div className="text-xs text-primary">Daftar promo gagal dimuat. <button type="button" onClick={promos.reload} className="underline">Muat ulang</button></div>}
    {chosen?.type==='bundling'&&<div className="rounded-xl bg-surface-container-low p-3 text-sm">Harga paket {money(chosen.bundlePrice)}<ul>{chosen.bundleItems?.map(i=><li key={i.serviceId}>{choices.get(String(i.serviceId))?.serviceName||'Layanan #'+i.serviceId} × {i.quantity}</li>)}</ul></div>}
    {invalidPromo&&<ErrorNote error="Pilih promo yang tersedia atau Tanpa promo."/>}
    <ErrorNote error={quoteError}/>
    <div className="space-y-2 border-t border-outline-variant/20 pt-4 text-sm">
      <div className="flex justify-between"><span>Subtotal layanan</span><b>{money(estimate?.subtotal)}</b></div>
      {Number(original?.otherFee??0)>0&&<div className="flex justify-between"><span>Biaya lainnya (tercatat sebelumnya)</span><b>{money(original.otherFee)}</b></div>}
      <div className="flex justify-between"><span>Potongan promo</span><b>{money(estimate?.promotionDiscount)}</b></div>
      <div className="flex justify-between gap-4 pt-3 border-t border-outline-variant/20 items-center"><b>Total pembayaran (estimasi)</b><b className="text-primary text-2xl">{money(estimate?.totalAmount)}</b></div>
    </div>
    <ErrorNote error={localError||error}/>
    {error?.status===409&&<Button icon="refresh" disabled={busy} onClick={reloadQuote}>Muat ulang harga & promo</Button>}
    {error?.status===0&&<p className="text-xs text-on-surface-variant">Jika koneksi terputus, cek daftar transaksi sebelum mengirim ulang.</p>}
    <div className="flex justify-end"><Button primary type="submit" disabled={!canSubmit}>{busy?'Menyimpan...':original?'Simpan koreksi':'Simpan transaksi'}</Button></div>
  </form>;
}
const itemSortFields={
  serviceName:i=>i.service?.serviceName||String(i.serviceId),
  quantity:{get:i=>i.quantity,type:'number'},
  unitPrice:{get:i=>i.unitPrice,type:'number'},
  subtotal:{get:i=>i.subtotal,type:'number'}
};
function TransactionDetail({tx}) {
  const [page,setPage]=useState(1);
  const [itemSort,setItemSort]=useState(null);
  const history=useResource(['revision',tx.id,page],signal=>coreApi.history(tx.id,{page,limit:10},signal));
  return <div className="space-y-4"><div className="flex justify-between gap-3"><div><h3 className="text-xl font-bold">{tx.transactionCode}</h3><p className="text-sm">{tx.customer?.name||'—'} · {showDate(tx.transactionDate)}</p><p className="text-xs text-on-surface-variant">{sourceLabel(tx.source)} · Perubahan ke-{tx.revision} · Dicatat oleh {tx.creator?.name||'—'}</p></div><Status value={tx.status}/></div>
    {tx.source==='historical_import'&&<p className="rounded-xl p-3 bg-surface-container-low text-xs">Data lama tidak dapat dikoreksi atau dibatalkan agar riwayat transaksi tetap utuh.</p>}
    {tx.status==='cancelled'&&<div className="rounded-xl bg-surface-container-low p-3 text-xs"><b>Alasan pembatalan:</b> {tx.cancellationReason||'—'}<p>{showDate(tx.cancelledAt)}</p></div>}
    <Table headers={['Layanan','Jumlah','Harga saat transaksi','Subtotal']} sortKeys={['serviceName','quantity','unitPrice','subtotal']} sort={itemSort} onSort={key=>setItemSort(old=>nextSort(old,key))}>{sortRows(tx.items||[],itemSort,itemSortFields).map(i=><tr key={i.id||i.serviceId}><Cell>{i.service?.serviceName||i.serviceId}</Cell><Cell>{i.quantity}</Cell><Cell>{money(i.unitPrice)}</Cell><Cell>{money(i.subtotal)}</Cell></tr>)}</Table>
    <div className="space-y-1 text-sm">{Number(tx.otherFee??0)>0&&<div className="flex justify-between"><span>Biaya lainnya</span><b>{money(tx.otherFee)}</b></div>}<div className="flex justify-between"><span>Potongan promo{tx.promotionSnapshot?' · '+tx.promotionSnapshot.campaignName:''}</span><b>{money(tx.promotionDiscount??0)}</b></div></div><div className="flex justify-between font-bold"><span>Total tercatat</span><span className="text-primary">{money(tx.totalAmount)}</span></div><h3 className="text-lg font-bold">Riwayat koreksi & pembatalan</h3>
    <Resource resource={history} empty={!history.data?.revisions?.length} message="Belum ada perubahan.">{history.data?.revisions?.map(r=><details key={r.id} className="rounded-xl border border-outline-variant/25 p-3 text-xs mb-2"><summary className="cursor-pointer font-bold">Perubahan ke-{r.revision} · {r.action==='corrected'?'Koreksi':'Pembatalan'} · {showDate(r.created_at)}</summary><p className="mt-2 text-on-surface-variant">Petugas: {r.actor?.name||'Nama petugas tidak tersedia'}</p><div className="grid md:grid-cols-2 gap-2 mt-2">{[['Sebelum',r.beforeData],['Sesudah',r.afterData]].map(([label,value])=><div key={label} className="rounded-lg bg-surface-container-low p-3 min-w-0"><b>{label}</b>{value&&typeof value==='object'?<div className="mt-2 space-y-1"><p>Pelanggan: {String(value.customerId)===String(tx.customerId)?tx.customer?.name||'Tidak tersedia':'Pelanggan #'+value.customerId}</p><p>{showDate(value.transactionDate)}</p><p className="flex flex-wrap items-center gap-2"><Status value={value.status}/> · Perubahan ke-{value.revision}</p>{Number(value.otherFee??0)>0&&<p>Biaya lainnya: {money(value.otherFee)}</p>}<p>Potongan: {money(value.promotionDiscount??0)} {value.promotionSnapshot?.campaignName}</p><p className="font-bold">Total: {money(value.totalAmount)}</p>{value.cancellationReason&&<p>Alasan: {value.cancellationReason}</p>}{value.items?.map(item=><div className="border-t border-outline-variant/20 pt-1" key={item.serviceId}>{tx.items?.find(i=>String(i.serviceId)===String(item.serviceId))?.service?.serviceName||'Layanan #'+item.serviceId} × {item.quantity} · {money(item.unitPrice)} = {money(item.subtotal)}</div>)}</div>:<p className="mt-2">{String(value??'—')}</p>}</div>)}</div></details>)}<Pagination p={history.data?.pagination} page={page} onChange={setPage}/></Resource>
  </div>;
}
const txColumns=[['Kode',r=>r.transactionCode],['Pelanggan',r=>r.customer?.name],['Waktu WIB',r=>showDate(r.transactionDate)],['Layanan',r=>serviceNames(r.items||[]).map(i=>(i.service?.serviceName||i.serviceId)+' × '+i.quantity).join('; ')],['Biaya lainnya',r=>r.otherFee??0],['Promo',r=>r.promotionSnapshot?.campaignName],['Potongan promo',r=>r.promotionDiscount??0],['Total',r=>r.totalAmount],['Status',r=>r.status],['Sumber',r=>r.source],['Jumlah perubahan',r=>r.revision]];
function TransactionSummary({overview}) {
  return <Resource resource={overview}>{overview.data?.overview&&(()=>{
    const o=overview.data.overview, period=overview.data.period;
    const dates=(period?.startDate||'—')+' – '+(period?.endDate||'—');
    return <div className="space-y-2">
      <SummaryStrip items={[
        {label:'Pendapatan',value:money(o.totalRevenueExact??o.totalRevenue),icon:'payments'},
        {label:'Transaksi selesai',value:numberText(o.totalTransactions),icon:'receipt_long'},
        {label:'Pelanggan bertransaksi',value:numberText(o.uniqueCustomers),icon:'groups'},
        {label:'Rata-rata transaksi',value:money(o.averageTransactionValue),icon:'analytics'}
      ]}/>
      <p className="text-xs text-on-surface-variant">Transaksi selesai · {dates}</p>
    </div>;
  })()}</Resource>;
}
function PeriodCharts({overview,report}) {
  return <Resource resource={overview}><TransactionCharts report={report}/></Resource>;
}
export default function TransaksiPage({user,onShowToast,action=null,onConsumeAction,initialCustomer=null}) {
  const owner=user.role==='owner';
  const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[source,setSource]=useState('all'),[customer,setCustomer]=useState(initialCustomer),[page,setPage]=useState(1),[limit,setLimit]=useState(10),[modal,setModal]=useState(null),[reason,setReason]=useState('');
  const [period,setPeriod]=useState(()=>({...transactionPeriod('all',todayWib()),preset:'all'}));
  const [periodChoice,setPeriodChoice]=useState('all');
  const [periodDraft,setPeriodDraft]=useState({startDate:'',endDate:''});
  const {startDate,endDate}=period;
  const draftError=transactionPeriodError(periodDraft,todayWib());
  const applyPeriod=(preset,range)=>{setPeriod({...range,preset});setPage(1);};
  const choosePeriod=preset=>{
    setPeriodChoice(preset);
    if(preset==='custom'){
      setPeriodDraft({startDate,endDate});
      return;
    }
    applyPeriod(preset,transactionPeriod(preset,todayWib()));
  };
  const [sort,setSort]=useState({sortBy:'transactionDate',sortDirection:'desc'});
  const changeSort=key=>{setSort(old=>nextSort(old,key));setPage(1);};
  const term=useDebounced(search);
  const task=useTask(),exporting=useTask();
  const validRange=(!startDate&&!endDate)||!transactionPeriodError({startDate,endDate},todayWib());
  const query={search:term,status,source,startDate,endDate,customerId:customer?.id,page,limit,...sort};
  const list=useResource(['tx',query],signal=>coreApi.transactions(query,signal),{enabled:validRange});
  const rq={startDate,endDate};
  // Report applies only to completed transactions in date interval, independent of list source/status/customer/search.
  const reportValid=validRange;
  const overview=useResource(['overview',rq],signal=>coreApi.overview(rq,signal),{enabled:reportValid});
  const report=useResource(['report',rq],signal=>coreApi.transactionReport(rq,signal),{enabled:reportValid});
  const detail=useResource(['transaction',modal?.id],signal=>coreApi.transaction(modal.id,signal),{enabled:!!modal?.id});
  const p=list.data?.pagination;
  const open=(mode,id=null)=>{setReason('');task.clear();setModal({mode,id});};
  useEffect(()=>{if(action){open(action.mode,action.id);onConsumeAction?.();}},[action]);
  useEffect(()=>{setCustomer(initialCustomer);setPage(1);},[initialCustomer]);
  useEffect(()=>{if(p&&page>Math.max(1,p.totalPages))setPage(Math.max(1,p.totalPages));},[p,page]);
  const refresh=()=>{setPage(1);list.reload();overview.reload();report.reload();};
  const save=body=>task.run(async(signal)=>{const r=await coreApi.saveTransaction(modal.id,body);if(signal.aborted)return;setModal(null);refresh();onShowToast(r.message,'check_circle');});
  const cancel=()=>task.run(async(signal)=>{const t=detail.data.transaction;const r=await coreApi.cancelTransaction(t.id,{reason:reason.trim(),revision:Number(t.revision)});if(signal.aborted)return;setModal(null);refresh();onShowToast(r.message,'check_circle');});
  const exportList=()=>exporting.run(async(signal)=>{const rows=await collectPages((page,limit,signal)=>coreApi.transactions({...query,page,limit},signal),'transactions',signal);if(signal.aborted)return;downloadCsv('transaksi-orlin.csv',txColumns,rows);onShowToast('CSV transaksi disiapkan.','check_circle');});
  const reset=()=>{setSearch('');setStatus('all');setSource('all');setCustomer(null);setPage(1);setSort({sortBy:'transactionDate',sortDirection:'desc'});};
  return <div className="space-y-6">
    <Header title="Transaksi">
      <label className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface-variant">
        <span>Periode</span>
        <select aria-label="Periode transaksi" value={periodChoice} onChange={e=>choosePeriod(e.target.value)} className={input.replace('w-full','w-auto')+' min-w-36'}>
          {TRANSACTION_PERIODS.map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <Button primary icon="add_circle" onClick={()=>open('create')}>Catat transaksi</Button>
    </Header>
    <ErrorNote error={exporting.error}/>
    {periodChoice==='custom'&&<form className="flex flex-wrap items-end gap-3" onSubmit={e=>{
      e.preventDefault();
      if(!draftError)applyPeriod('custom',periodDraft);
    }}>
      <Field label="Mulai"><input type="date" max={todayWib()} className={input} value={periodDraft.startDate} onChange={e=>setPeriodDraft(p=>({...p,startDate:e.target.value}))}/></Field>
      <Field label="Sampai"><input type="date" max={todayWib()} className={input} value={periodDraft.endDate} onChange={e=>setPeriodDraft(p=>({...p,endDate:e.target.value}))}/></Field>
      <Button primary type="submit" disabled={!!draftError}>Terapkan</Button>
      {(period.preset!=='custom'||periodDraft.startDate!==startDate||periodDraft.endDate!==endDate)&&<Button onClick={()=>{setPeriodChoice(period.preset);setPeriodDraft({startDate,endDate});}}>Batal</Button>}
      {draftError&&(periodDraft.startDate||periodDraft.endDate)&&<div className="basis-full"><ErrorNote error={draftError}/></div>}
    </form>}
    {reportValid&&<TransactionSummary overview={overview}/>}
    <div className={card+' space-y-4'}><div className="flex flex-wrap gap-3 justify-between"><Tabs value={status} onChange={v=>{setStatus(v);setPage(1);}} options={[['all','Semua'],['completed','Selesai'],['cancelled','Dibatalkan']]}/><Search value={search} onChange={v=>{setSearch(v);setPage(1);}} placeholder="Cari kode transaksi..."/></div>
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <details className="rounded-xl border border-outline-variant/25 p-3 text-sm flex-1 min-w-0">
          <summary className="cursor-pointer font-semibold">Filter tambahan{customer?' · '+customer.name:''}{source!=='all'?' · '+sourceLabel(source):''}</summary>
          <div className="pt-3 grid sm:grid-cols-2 gap-3 items-start">
            <Field label="Asal transaksi"><select className={input} value={source} onChange={e=>{setSource(e.target.value);setPage(1);}}><option value="all">Semua transaksi</option><option value="manual">Dicatat di sistem</option><option value="historical_import">Data lama (impor)</option></select></Field>
            <div className="space-y-2"><CustomerPicker value={customer?.id} selected={customer} allStatuses onChange={c=>{setCustomer(c);setPage(1);}}/>{customer&&<button className="text-xs font-semibold text-primary underline" type="button" onClick={()=>{setCustomer(null);setPage(1);}}>Semua pelanggan</button>}</div>
          </div>
        </details>
        <Button onClick={reset}>Reset filter</Button>
      </div>
      {!validRange?<ErrorNote error="Tanggal mulai tidak boleh setelah tanggal akhir."/>:<Table headers={['Kode / Sumber','Pelanggan','Layanan','Tanggal WIB','Total','Status','Aksi']} sortKeys={['transactionCode','customerName','serviceName','transactionDate','totalAmount','status']} sort={sort} onSort={changeSort} resource={list} empty={!list.data?.transactions?.length} message="Tidak ada transaksi yang sesuai.">{list.data?.transactions?.map(t=><tr key={t.id} className="hover:bg-surface-container-low/40"><Cell className="min-w-36 max-w-48 wrap-anywhere"><b className="font-mono text-xs text-primary">{t.transactionCode}</b><div className="text-on-surface-variant">{sourceLabel(t.source)}</div></Cell><Cell><b>{t.customer?.name||'—'}</b></Cell><Cell className="min-w-36 max-w-56"><div className="space-y-1 text-xs">{serviceNames(t.items||[]).slice(0,2).map(i=><div key={i.id||i.serviceId} className="wrap-break-word">{i.service?.serviceName||'Layanan #'+i.serviceId}{Number(i.quantity)>1?' × '+i.quantity:''}</div>)}{!t.items?.length?'—':t.items.length>2&&<button type="button" onClick={()=>open('detail',t.id)} className="text-primary underline">+{t.items.length-2} layanan lainnya</button>}</div></Cell><Cell>{showDate(t.transactionDate)}</Cell><Cell className="font-bold text-primary whitespace-nowrap tabular-nums">{money(t.totalAmount)}</Cell><Cell><Status value={t.status}/></Cell><Cell><div className="flex"><IconAction icon="visibility" title="Detail & riwayat" onClick={()=>open('detail',t.id)}/>{editableTransaction(t)&&<><IconAction icon="edit" title="Koreksi transaksi" onClick={()=>open('edit',t.id)}/>{owner&&<IconAction icon="cancel" title="Batalkan transaksi" onClick={()=>open('cancel',t.id)}/>}</>}</div></Cell></tr>)}</Table>}
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-xs">Baris per halaman <select aria-label="Baris per halaman" value={limit} onChange={e=>{setLimit(+e.target.value);setPage(1);}} className="border border-outline-variant/25 rounded-lg p-1">{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></div></div><Pagination p={p} page={page} onChange={setPage}/>
    </div>
    <Disclosure title="Ringkasan transaksi & grafik">
    <p className="text-xs text-on-surface-variant">Transaksi selesai · {overview.data?.period?.startDate||rq.startDate||"awal data"} – {overview.data?.period?.endDate||rq.endDate||"akhir data"}</p>
    {reportValid?<PeriodCharts overview={overview} report={report}/>:<ErrorNote error="Periode grafik tidak valid."/>}
    </Disclosure>
    {modal&&<Dialog title={{create:'Catat Transaksi',edit:'Koreksi Transaksi',detail:'Detail & Riwayat Transaksi',cancel:'Batalkan Transaksi'}[modal.mode]} busy={task.busy} onClose={()=>setModal(null)} wide={modal.mode!=='cancel'}>{modal.mode==='create'?<TransactionForm initialCustomer={active(customer)?customer:null} onSave={save} busy={task.busy} error={task.error}/>:<Resource resource={detail}>{detail.data?.transaction&&(modal.mode==='detail'?<TransactionDetail tx={detail.data.transaction}/>:!editableTransaction(detail.data.transaction)?<ErrorNote error="Transaksi tidak dapat diubah/dibatalkan."/>:modal.mode==='edit'?<TransactionForm original={detail.data.transaction} onSave={save} busy={task.busy} error={task.error}/>:<form className="space-y-4" onSubmit={e=>{e.preventDefault();cancel();}}><p className="text-sm">Batalkan transaksi <b>{detail.data.transaction.transactionCode}</b>? Riwayat tetap tersimpan dan nominal tidak lagi dihitung sebagai transaksi selesai.</p><Field label="Alasan (3–255 karakter)"><textarea className={input} minLength={3} maxLength={255} required value={reason} onChange={e=>setReason(e.target.value)} disabled={task.busy}/></Field><ErrorNote error={task.error}/><Button primary type="submit" disabled={!owner||task.busy||reason.trim().length<3}>Konfirmasi pembatalan</Button></form>)}</Resource>}{task.error?.status===409&&<div className="mt-3"><Button onClick={()=>{task.clear();detail.reload();}}>Muat ulang data transaksi</Button></div>}</Dialog>}
  </div>;
}
