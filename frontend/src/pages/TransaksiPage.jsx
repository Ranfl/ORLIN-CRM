import React, { useEffect, useState } from 'react';
import { coreApi } from '../api/core.js';
import PagedPicker from '../components/PagedPicker.jsx';
import { useResource, useDebounced } from '../hooks/useResource.js';
import { active, money, numberText, todayWib, wibLocal, showDate, monthStart, editableTransaction, transactionPayload, estimateCheckout, downloadCsv, collectPages } from '../utils/coreLogic.js';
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
  const [form,setForm]=useState({customerId:String(original?.customerId||initialCustomer?.id||''),transactionDate:original?wibLocal(original.transactionDate):wibLocal(),items:original?.items?.map(x=>({serviceId:String(x.serviceId),quantity:String(x.quantity)}))||[{serviceId:'',quantity:'1'}],otherFee:String(original?.otherFee??'0'),promoCampaignId:String(original?.promoCampaignId??'')});
  const [localError,setLocalError]=useState(null);
  const services=useResource('transaction-service-options',signal=>coreApi.services({status:'active'},signal));
  const masters=services.data?.services||[];
  const choices=new Map(masters.map(s=>[String(s.id),s]));
  for(const item of original?.items||[]) if(!choices.has(String(item.serviceId))) choices.set(String(item.serviceId),{id:item.serviceId,serviceName:item.service?.serviceName||'Layanan #'+item.serviceId,price:item.unitPrice,isActive:false});
  const update=(idx,key,value)=>setForm(f=>({...f,items:f.items.map((x,i)=>i===idx?{...x,[key]:value}:x)}));
  const promoQuery={customerId:form.customerId,transactionDate:form.transactionDate,transactionId:original?.id};
  const promos=useResource(['checkout-promos',promoQuery],signal=>coreApi.eligiblePromos(promoQuery,signal),{enabled:!!form.customerId&&!!form.transactionDate});
  const offers=[...(promos.data?.offers||[])];
  const sameOriginal=original&&String(original.customerId)===form.customerId&&wibLocal(original.transactionDate)===form.transactionDate;
  if(sameOriginal&&original.promotionSnapshot&&!offers.some(p=>p.campaignId===String(original.promoCampaignId)))offers.unshift(original.promotionSnapshot);
  const chosen=offers.find(p=>p.campaignId===form.promoCampaignId);
  let estimate=null,quoteError=null;
  try{estimate=estimateCheckout(form.items,masters,original,form.otherFee,chosen);}catch(e){quoteError=e;}
  const invalidPromo=!!form.promoCampaignId&&!chosen;
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();setLocalError(null);try{onSave(transactionPayload(form,original));}catch(err){setLocalError(err);}}}>
    <CustomerPicker value={form.customerId} selected={selected} disabled={busy} onChange={c=>{setSelected(c);setForm(f=>({...f,customerId:String(c?.id??''),promoCampaignId:''}));}}/>
    <Field label="Tanggal & waktu transaksi (WIB)"><input type="datetime-local" step="1" max={wibLocal()} value={form.transactionDate} onChange={e=>setForm(f=>({...f,transactionDate:e.target.value,promoCampaignId:''}))} required disabled={busy} className={input}/></Field>
    {original&&<p className="text-xs text-on-surface-variant">Layanan yang tetap dipilih menggunakan harga saat transaksi sebelumnya.</p>}
    <Resource resource={services}>
      <div className="space-y-2"><div className="flex justify-between items-center"><h3 className="font-serif font-bold">Item layanan</h3><Button icon="add" disabled={busy||form.items.length>=100} onClick={()=>setForm(f=>({...f,items:[...f.items,{serviceId:'',quantity:'1'}]}))}>Tambah item</Button></div>
      {form.items.map((item,i)=>{const retained=original?.items?.find(x=>String(x.serviceId)===item.serviceId);const s=choices.get(item.serviceId);return <div key={i} className="grid grid-cols-[minmax(0,1fr)_78px_36px] gap-2 items-end bg-surface-container-low p-3 rounded-xl"><Field label={'Layanan '+(i+1)}><select required disabled={busy} className={input} value={item.serviceId} onChange={e=>update(i,'serviceId',e.target.value)}><option value="">Pilih layanan</option>{[...choices.values()].map(x=><option key={x.id} value={x.id} disabled={form.items.some((y,j)=>j!==i&&y.serviceId===String(x.id))}>{x.serviceName}{!active(x)?' (layanan lama)':''}</option>)}</select></Field><Field label="Jumlah"><input type="number" min="1" max="1000" step="1" required disabled={busy} className={input} value={item.quantity} onChange={e=>update(i,'quantity',e.target.value)}/></Field><IconAction icon="delete" title="Hapus item" disabled={busy||form.items.length===1} onClick={()=>setForm(f=>({...f,items:f.items.filter((_,idx)=>idx!==i)}))}/><span className="col-span-3 text-xs text-on-surface-variant">Harga satuan {money(retained?.unitPrice??s?.price)}{retained?' · harga saat transaksi':''}</span></div>;})}</div>
    </Resource>
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label="Biaya lainnya (Rp)"><input className={input} type="number" min="0" max="9999999999999.99" step="0.01" value={form.otherFee} disabled={busy} onChange={e=>setForm(f=>({...f,otherFee:e.target.value}))}/></Field>
      <Field label="Promo"><select className={input} value={form.promoCampaignId} disabled={busy||(!sameOriginal&&promos.status==='loading')} onChange={e=>setForm(f=>({...f,promoCampaignId:e.target.value}))}><option value="">Tanpa promo</option>{invalidPromo&&<option value={form.promoCampaignId}>Promo tidak tersedia</option>}{offers.map(p=><option key={p.campaignId} value={p.campaignId}>{p.campaignName}{p.remainingUses!=null?' · '+p.remainingUses+' tersisa':' · tercatat'}</option>)}</select></Field>
    </div>
    {promos.status==='error'&&<div className="text-xs text-primary">Daftar promo gagal dimuat. <button type="button" onClick={promos.reload} className="underline">Muat ulang</button></div>}
    {chosen?.type==='bundling'&&<div className="rounded-xl bg-surface-container-low p-3 text-sm">Harga paket {money(chosen.bundlePrice)}<ul>{chosen.bundleItems?.map(i=><li key={i.serviceId}>{choices.get(String(i.serviceId))?.serviceName||'Layanan #'+i.serviceId} × {i.quantity}</li>)}</ul></div>}
    {invalidPromo&&<ErrorNote error="Pilih promo yang tersedia atau Tanpa promo."/>}
    <ErrorNote error={quoteError}/>
    <div className="space-y-2 border-t border-outline-variant/20 pt-4 text-sm">
      <div className="flex justify-between"><span>Subtotal layanan</span><b>{money(estimate?.subtotal)}</b></div>
      <div className="flex justify-between"><span>Biaya lainnya</span><b>{money(estimate?.otherFee)}</b></div>
      <div className="flex justify-between"><span>Potongan promo</span><b>{money(estimate?.promotionDiscount)}</b></div>
      <div className="flex justify-between gap-4 pt-3 border-t border-outline-variant/20"><b>Estimasi total</b><b className="text-primary text-2xl">{money(estimate?.totalAmount)}</b></div>
    </div>
    <ErrorNote error={localError||error}/><Button primary type="submit" disabled={busy||services.status!=='ready'||invalidPromo||!!quoteError}>{busy?'Menyimpan...':original?'Simpan koreksi':'Simpan transaksi'}</Button>
  </form>;
}
function TransactionDetail({tx}) {
  const [page,setPage]=useState(1);
  const history=useResource(['revision',tx.id,page],signal=>coreApi.history(tx.id,{page,limit:10},signal));
  return <div className="space-y-4"><div className="flex justify-between gap-3"><div><h3 className="font-serif text-xl font-bold">{tx.transactionCode}</h3><p className="text-sm">{tx.customer?.name||'—'} · {showDate(tx.transactionDate)}</p><p className="text-xs text-on-surface-variant">{tx.source==='manual'?'Manual':'Data historis'} · Perubahan ke-{tx.revision} · Dicatat oleh {tx.creator?.name||'—'}</p></div><Status value={tx.status}/></div>
    {tx.source==='historical_import'&&<p className="rounded-xl p-3 bg-surface-container-low text-xs">Transaksi historis dikunci untuk menjaga integritas penelitian.</p>}
    {tx.status==='cancelled'&&<div className="rounded-xl bg-surface-container-low p-3 text-xs"><b>Alasan pembatalan:</b> {tx.cancellationReason||'—'}<p>{showDate(tx.cancelledAt)}</p></div>}
    <Table headers={['Layanan','Jumlah','Harga saat transaksi','Subtotal']}>{tx.items?.map(i=><tr key={i.id||i.serviceId}><Cell>{i.service?.serviceName||i.serviceId}</Cell><Cell>{i.quantity}</Cell><Cell>{money(i.unitPrice)}</Cell><Cell>{money(i.subtotal)}</Cell></tr>)}</Table>
    <div className="space-y-1 text-sm"><div className="flex justify-between"><span>Biaya lainnya</span><b>{money(tx.otherFee??0)}</b></div><div className="flex justify-between"><span>Potongan promo{tx.promotionSnapshot?' · '+tx.promotionSnapshot.campaignName:''}</span><b>{money(tx.promotionDiscount??0)}</b></div></div><div className="flex justify-between font-bold"><span>Total tercatat</span><span className="text-primary">{money(tx.totalAmount)}</span></div><h3 className="font-serif text-lg font-bold">Riwayat koreksi & pembatalan</h3>
    <Resource resource={history} empty={!history.data?.revisions?.length} message="Belum ada perubahan.">{history.data?.revisions?.map(r=><details key={r.id} className="rounded-xl border border-outline-variant/25 p-3 text-xs mb-2"><summary className="cursor-pointer font-bold">Perubahan ke-{r.revision} · {r.action==='corrected'?'Koreksi':'Pembatalan'} · {showDate(r.created_at)}</summary><p className="mt-2 text-on-surface-variant">Petugas: {r.actor?.name|| (r.actorUserId?'Akun #'+r.actorUserId:'Tidak tercatat')}</p><div className="grid md:grid-cols-2 gap-2 mt-2">{[['Sebelum',r.beforeData],['Sesudah',r.afterData]].map(([label,value])=><div key={label} className="rounded-lg bg-surface-container-low p-3 min-w-0"><b>{label}</b>{value&&typeof value==='object'?<div className="mt-2 space-y-1"><p>Pelanggan #{value.customerId}</p><p>{showDate(value.transactionDate)}</p><p>Status: {value.status} · Perubahan ke-{value.revision}</p><p>Biaya lainnya: {money(value.otherFee??0)}</p><p>Potongan: {money(value.promotionDiscount??0)} {value.promotionSnapshot?.campaignName}</p><p className="font-bold">Total: {money(value.totalAmount)}</p>{value.cancellationReason&&<p>Alasan: {value.cancellationReason}</p>}{value.items?.map(item=><div className="border-t border-outline-variant/20 pt-1" key={item.serviceId}>Layanan #{item.serviceId} × {item.quantity} · {money(item.unitPrice)} = {money(item.subtotal)}</div>)}</div>:<p className="mt-2">{String(value??'—')}</p>}</div>)}</div></details>)}<Pagination p={history.data?.pagination} page={page} onChange={setPage}/></Resource>
  </div>;
}
const txColumns=[['Kode',r=>r.transactionCode],['Pelanggan',r=>r.customer?.name],['Waktu WIB',r=>showDate(r.transactionDate)],['Layanan',r=>r.items?.map(i=>(i.service?.serviceName||i.serviceId)+' × '+i.quantity).join('; ')],['Biaya lainnya',r=>r.otherFee??0],['Promo',r=>r.promotionSnapshot?.campaignName],['Potongan promo',r=>r.promotionDiscount??0],['Total',r=>r.totalAmount],['Status',r=>r.status],['Sumber',r=>r.source],['Jumlah perubahan',r=>r.revision]];
function TransactionSummary({overview}) {
  return <Resource resource={overview}>{overview.data?.overview&&(()=>{
    const o=overview.data.overview, period=overview.data.period;
    const dates=(period?.startDate||'—')+' – '+(period?.endDate||'—');
    return <div className="space-y-2">
      <SummaryStrip items={[
        {label:'Omzet transaksi selesai',value:money(o.totalRevenueExact??o.totalRevenue),icon:'payments'},
        {label:'Volume transaksi selesai',value:numberText(o.totalTransactions),icon:'receipt_long'},
        {label:'Pelanggan unik periode',value:numberText(o.uniqueCustomers),icon:'groups'},
        {label:'Rata-rata transaksi',value:money(o.averageTransactionValue),icon:'analytics'}
      ]}/>
      <p className="text-xs text-on-surface-variant">Ringkasan: transaksi selesai · {dates} · semua sumber. Filter pencarian, status, sumber, dan pelanggan berlaku untuk tabel.</p>
    </div>;
  })()}</Resource>;
}
function PeriodCharts({overview,report}) {
  const trend=report.data?.monthlyTrend||[], services=report.data?.topServices||[];
  const max=Math.max(1,...trend.map(t=>t.totalTransactions));
  const revenue=Number(report.data?.grossServiceRevenue??0), top=services.slice(0,5).map(s=>({name:s.serviceName,value:Number(s.revenue||0)}));
  const other=Math.max(0,revenue-top.reduce((n,s)=>n+s.value,0)); if(other>0)top.push({name:'Layanan lainnya',value:other});
  const palette=['#94451a','#d89b72','#65452e','#e9c46a','#63836a','#d7cec8']; let offset=0;
  return <div className="grid grid-cols-1 xl:grid-cols-12 gap-6"><div className={card+' xl:col-span-5'}><h2 className="text-base font-bold">Tren volume transaksi selesai</h2><Resource resource={report}><div className="flex gap-2 items-end min-h-36 mt-5 overflow-x-auto">{trend.slice(-12).map(t=><div key={t.month} className="flex flex-col flex-1 min-w-9 items-center justify-end gap-1 h-36"><span className="text-[10px]">{numberText(t.totalTransactions)}</span><div className="w-5 bg-primary rounded-t-lg" style={{height:Math.max(0, t.totalTransactions/max*90)+'px'}}/><span className="text-[10px]">{t.month.slice(2)}</span></div>)}</div><p className="text-xs text-on-surface-variant mt-2">Tren maksimal 12 bulan terakhir pada periode laporan.</p></Resource></div><div className={card+' xl:col-span-7'}><h2 className="text-base font-bold">Proporsi nilai layanan sebelum promo</h2><Resource resource={overview}><Resource resource={report}><div className="flex flex-col sm:flex-row items-center gap-5 mt-5"><svg viewBox="0 0 120 120" className="w-36 h-36 shrink-0" role="img" aria-label="Proporsi nilai layanan sebelum promo"><circle cx="60" cy="60" r="42" stroke="#f3e6d8" strokeWidth="16" fill="none"/>{top.map((s,i)=>{const pct=revenue>0?Math.min(100,s.value/revenue*100):0;const start=offset;offset+=pct;return <circle key={s.name} cx="60" cy="60" r="42" pathLength="100" stroke={palette[i]} strokeWidth="16" fill="none" strokeDasharray={pct+' '+(100-pct)} strokeDashoffset={-start} transform="rotate(-90 60 60)"/>;})}</svg><div className="flex-1 w-full space-y-2">{top.length?top.map((s,i)=><div key={s.name} className="flex justify-between gap-2 text-xs"><span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full shrink-0" style={{background:palette[i]}}/>{s.name}</span><b>{money(s.value)}</b></div>):<p className="text-xs">Tidak ada nilai layanan pada periode ini.</p>}</div></div></Resource></Resource></div></div>;
}
export default function TransaksiPage({user,onShowToast,action=null,onConsumeAction,initialCustomer=null}) {
  const owner=user.role==='owner';
  const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[source,setSource]=useState('all'),[startDate,setStart]=useState(''),[endDate,setEnd]=useState(''),[customer,setCustomer]=useState(initialCustomer),[page,setPage]=useState(1),[limit,setLimit]=useState(10),[modal,setModal]=useState(null),[reason,setReason]=useState('');
  const term=useDebounced(search);
  const task=useTask(),exporting=useTask();
  const validRange=!startDate||!endDate||startDate<=endDate;
  const query={search:term,status,source,startDate,endDate,customerId:customer?.id,page,limit};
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
  const reset=()=>{setSearch('');setStatus('all');setSource('all');setStart('');setEnd('');setCustomer(null);setPage(1);};
  return <div className="space-y-6"><Header title="Transaksi" description="Catat transaksi, periksa riwayat, dan lakukan koreksi."><Button icon="download" disabled={exporting.busy||!validRange||search!==term} onClick={exportList}>Ekspor CSV</Button><Button primary icon="add_circle" onClick={()=>open('create')}>Catat transaksi</Button></Header><ErrorNote error={exporting.error}/>
    {reportValid&&<TransactionSummary overview={overview}/>}
    <div className={card+' space-y-4'}><div className="flex flex-wrap gap-3 justify-between"><Tabs value={status} onChange={v=>{setStatus(v);setPage(1);}} options={[['all','Semua'],['completed','Selesai'],['cancelled','Dibatalkan']]}/><Search value={search} onChange={v=>{setSearch(v);setPage(1);}} placeholder="Cari kode transaksi..."/></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end"><Field label="Tanggal mulai"><input type="date" max={todayWib()} className={input} value={startDate} onChange={e=>{setStart(e.target.value);setPage(1);}}/></Field><Field label="Tanggal akhir"><input type="date" max={todayWib()} className={input} value={endDate} onChange={e=>{setEnd(e.target.value);setPage(1);}}/></Field><Field label="Sumber"><select className={input} value={source} onChange={e=>{setSource(e.target.value);setPage(1);}}><option value="all">Semua</option><option value="manual">Manual</option><option value="historical_import">Data historis</option></select></Field><Button onClick={reset}>Reset filter</Button></div>
      <details className="rounded-xl border border-outline-variant/25 p-3 text-sm"><summary className="cursor-pointer font-semibold">{customer?'Pelanggan: '+customer.name:'Filter pelanggan'}</summary><div className="pt-3"><CustomerPicker value={customer?.id} selected={customer} allStatuses onChange={c=>{setCustomer(c);setPage(1);}}/><Button onClick={()=>{setCustomer(null);setPage(1);}}>Semua pelanggan</Button></div></details>
      {!validRange?<ErrorNote error="Tanggal mulai tidak boleh setelah tanggal akhir."/>:<Resource resource={list} empty={!list.data?.transactions?.length} message="Tidak ada transaksi yang sesuai."><Table headers={['Kode / Sumber','Pelanggan','Layanan','Tanggal WIB','Nominal','Status','Aksi']}>{list.data?.transactions?.map(t=><tr key={t.id} className="hover:bg-surface-container-low/40"><Cell><b className="font-mono text-primary">{t.transactionCode}</b><div className="text-on-surface-variant">{t.source==='manual'?'Manual':'Data historis'}</div></Cell><Cell><b>{t.customer?.name||'—'}</b></Cell><Cell><p className="text-xs text-on-surface-variant max-w-48 truncate" title={t.items?.map(i=>i.service?.serviceName||i.serviceId).join(', ')}>{t.items?.map(i=>i.service?.serviceName||i.serviceId).join(', ')||'—'}</p></Cell><Cell>{showDate(t.transactionDate)}</Cell><Cell className="font-bold text-primary">{money(t.totalAmount)}</Cell><Cell><Status value={t.status}/></Cell><Cell><div className="flex"><IconAction icon="visibility" title="Detail & riwayat" onClick={()=>open('detail',t.id)}/>{editableTransaction(t)&&<><IconAction icon="edit" title="Koreksi transaksi" onClick={()=>open('edit',t.id)}/>{owner&&<IconAction icon="cancel" title="Batalkan transaksi" onClick={()=>open('cancel',t.id)}/>}</>}</div></Cell></tr>)}</Table></Resource>}
      <div className="flex items-center gap-2 text-xs">Baris per halaman <select aria-label="Baris per halaman" value={limit} onChange={e=>{setLimit(+e.target.value);setPage(1);}} className="border border-outline-variant/25 rounded-lg p-1">{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></div><Pagination p={p} page={page} onChange={setPage}/>
    </div>
    <Disclosure title="Ringkasan transaksi & grafik">
    <p className="text-xs text-on-surface-variant">Grafik: transaksi selesai, semua sumber, periode {overview.data?.period?.startDate||rq.startDate||"awal data"} – {overview.data?.period?.endDate||rq.endDate||"akhir data"}. Filter pencarian/status/sumber/pelanggan hanya berlaku untuk tabel.</p>
    {reportValid?<PeriodCharts overview={overview} report={report}/>:<ErrorNote error="Periode grafik tidak valid. Isi kedua tanggal yang sesuai."/>}
    </Disclosure>
    {modal&&<Dialog title={{create:'Catat Transaksi',edit:'Koreksi Transaksi',detail:'Detail & Riwayat Transaksi',cancel:'Batalkan Transaksi'}[modal.mode]} busy={task.busy} onClose={()=>setModal(null)} wide={modal.mode!=='cancel'}>{modal.mode==='create'?<TransactionForm initialCustomer={active(customer)?customer:null} onSave={save} busy={task.busy} error={task.error}/>:<Resource resource={detail}>{detail.data?.transaction&&(modal.mode==='detail'?<TransactionDetail tx={detail.data.transaction}/>:!editableTransaction(detail.data.transaction)?<ErrorNote error="Transaksi tidak dapat diubah/dibatalkan."/>:modal.mode==='edit'?<TransactionForm original={detail.data.transaction} onSave={save} busy={task.busy} error={task.error}/>:<form className="space-y-4" onSubmit={e=>{e.preventDefault();cancel();}}><p className="text-sm">Batalkan transaksi <b>{detail.data.transaction.transactionCode}</b>? Riwayat tetap tersimpan dan nominal tidak lagi dihitung sebagai transaksi selesai.</p><Field label="Alasan (3–255 karakter)"><textarea className={input} minLength={3} maxLength={255} required value={reason} onChange={e=>setReason(e.target.value)} disabled={task.busy}/></Field><ErrorNote error={task.error}/><Button primary type="submit" disabled={!owner||task.busy||reason.trim().length<3}>Konfirmasi pembatalan</Button></form>)}</Resource>}{task.error?.status===409&&<div className="mt-3"><Button onClick={()=>{task.clear();detail.reload();}}>Muat ulang data transaksi</Button></div>}</Dialog>}
  </div>;
}
