import MasterDeleteAction from '../components/MasterDeleteAction.jsx';
import React, { useEffect, useState } from 'react';
import { coreApi } from '../api/core.js';
import { useDebounced, useResource } from '../hooks/useResource.js';
import { money, numberText, showDate, active, downloadCsv, collectPages, whatsappDisplay } from '../utils/coreLogic.js';
import { nextSort } from '../utils/tableSorting.js';
import { getInitials } from '../utils/crmLogic.js';
import { Button, IconAction, Header, SummaryStrip, Status, Tabs, Search, Resource, Table, Cell, Pagination, Dialog, Field, ErrorNote, useTask, card, input } from '../components/CoreUI.jsx';

function CustomerForm({ customer, onSave, busy, error }) {
  const [form,setForm]=useState({name:customer?.name||'',whatsapp:whatsappDisplay(customer?.whatsapp),email:customer?.email||''});
  const change=(key,value)=>setForm(f=>({...f,[key]:value}));
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();onSave({name:form.name.trim(),whatsapp:whatsappDisplay(form.whatsapp)||null,email:form.email.trim()||null});}}>
    <Field label="Nama pelanggan"><input className={input} maxLength={150} required disabled={busy} value={form.name} onChange={e=>change('name',e.target.value)} /></Field>
    <Field label="Nomor WhatsApp (opsional)"><input className={input} type="tel" autoComplete="tel" maxLength={30} disabled={busy} value={form.whatsapp} onChange={e=>change('whatsapp',e.target.value)} onBlur={()=>change('whatsapp',whatsappDisplay(form.whatsapp))} placeholder="+6281234567890" /></Field>
    <Field label="Email (opsional)"><input className={input} type="email" maxLength={150} disabled={busy} value={form.email} onChange={e=>change('email',e.target.value)} /></Field>
    <ErrorNote error={error}/>
    <div className="flex justify-end"><Button primary type="submit" disabled={busy}>{busy?'Menyimpan...':'Simpan'}</Button></div>
  </form>;
}
function MarketingConsent({customer,owner,onChanged}){
  const task=useTask();
  const [confirm,setConfirm]=useState(null);
  const change=(channel,granted)=>task.run(async signal=>{
    await coreApi.marketingConsent(customer.id,{channel,granted,contact:customer[channel]||null});
    if(signal.aborted)return;
    setConfirm(null);onChanged();
  });
  return <section className="rounded-xl border border-outline-variant/25 p-4 space-y-3">
    <h3 className="font-bold">Izin menerima promosi</h3>
    <p className="text-xs text-on-surface-variant">Catat izin yang benar-benar diberikan pelanggan. Perubahan kontak atau penonaktifan membatalkan izin terkait.</p>
    {[['whatsapp','WhatsApp'],['email','Email']].map(([ch,label])=>{
      const granted=!!customer[ch+'ConsentAt'];
      return <div key={ch} className="flex flex-wrap gap-2 items-center justify-between text-sm">
        <div><b>{label}</b><p className="text-xs text-on-surface-variant">{granted?'Diizinkan · '+showDate(customer[ch+'ConsentAt']):'Belum diizinkan'}</p></div>
        {owner&&<Button disabled={task.busy||(!granted&&(!customer[ch]||!active(customer)))} onClick={()=>setConfirm({ch,granted:!granted})}>{granted?'Cabut izin':'Catat izin'}</Button>}
      </div>;
    })}
    {confirm&&<div className="rounded-lg bg-surface-container-low p-3 space-y-2"><p className="text-sm">{confirm.granted?'Saya memastikan pelanggan telah memberikan izin menerima promosi pada kontak ini.':'Cabut izin promosi untuk kontak ini?'}</p><div className="flex justify-end gap-2"><Button disabled={task.busy} onClick={()=>setConfirm(null)}>Batal</Button><Button primary disabled={task.busy} onClick={()=>change(confirm.ch,confirm.granted)}>Konfirmasi</Button></div></div>}
    <ErrorNote error={task.error}/>
  </section>;
}
function CustomerDetail({ customer, analysis, onTransactionFilter, owner, onConsentChanged }) {
  const [page,setPage]=useState(1);
  const history=useResource(['customer-history',customer.id,page],signal=>coreApi.transactions({customerId:customer.id,page,limit:5,status:'all'},signal));
  const rfm=useResource(['customer-rfm',analysis?.id,customer.id],async signal=>{
    try {return await coreApi.customerAnalysis(analysis.id,customer.id,signal);}
    catch(error){if(error.status===404)return null;throw error;}
  },{enabled:!!analysis?.id});
  const data=rfm.data;
  return <div className="space-y-5">
    <div className="flex gap-3 items-center"><div className="rounded-full w-12 h-12 bg-linear-to-br from-primary to-primary-container text-white flex items-center justify-center font-bold">{getInitials(customer.name)}</div><div><h3 className="text-xl font-bold">{customer.name}</h3><div className="text-xs text-on-surface-variant">{customer.customerCode}</div></div><div className="ml-auto"><Status value={active(customer)?'active':'inactive'}/></div></div>
    <div className="grid sm:grid-cols-2 gap-3 text-sm"><div><strong>WhatsApp</strong><p className="break-all">{whatsappDisplay(customer.whatsapp)||'—'}</p></div><div><strong>Email</strong><p className="break-all">{customer.email||'—'}</p></div><div><strong>Dibuat</strong><p>{showDate(customer.created_at)}</p></div><div><strong>Diubah</strong><p>{showDate(customer.updated_at)}</p></div></div>
    <MarketingConsent customer={customer} owner={owner} onChanged={onConsentChanged}/>
    <div className="rounded-2xl bg-surface-container-low p-4 space-y-2"><h3 className="font-bold">Segmentasi pelanggan (RFM)</h3>
      {analysis?<><p className="text-xs text-on-surface-variant">{analysis.analysisName||analysis.name||'Analisis pelanggan'} · Referensi {analysis.referenceDate}</p><Resource resource={rfm} empty={!data} message="Pelanggan belum tercakup dalam analisis ini.">{data&&<><p className="font-bold text-primary">{data.clustering?.segment?.name || data.clustering?.segment?.code || '—'}</p><div className="grid grid-cols-3 gap-2 text-xs"><div>Sejak kunjungan terakhir<b className="block">{numberText(data.rfm?.recency)} hari</b></div><div>Jumlah kunjungan<b className="block">{numberText(data.rfm?.frequency)} kunjungan</b></div><div>Total belanja<b className="block">{money(data.rfm?.monetary)}</b></div></div></>}</Resource></>:<p className="text-xs">Belum ada hasil analisis yang tersedia.</p>}
    </div>
    <div className="flex justify-between items-center gap-2"><h3 className="text-lg font-bold">Riwayat transaksi</h3><Button onClick={()=>onTransactionFilter?.(customer)}>Lihat semua transaksi</Button></div>
    <Resource resource={history} empty={!history.data?.transactions?.length} message="Belum ada transaksi.">
      <div className="space-y-2">{history.data?.transactions?.map(t=><div key={t.id} className="flex justify-between gap-3 py-2 border-b border-outline-variant/15 text-xs"><div><b>{t.transactionCode}</b><p>{showDate(t.transactionDate)}</p></div><Status value={t.status}/><b>{money(t.totalAmount)}</b></div>)}</div><Pagination p={history.data?.pagination} page={page} onChange={setPage}/>
    </Resource>
  </div>;
}
const columns=[['Kode',r=>r.customerCode],['Nama',r=>r.name],['WhatsApp',r=>whatsappDisplay(r.whatsapp)],['Email',r=>r.email],['Status',r=>active(r)?'Aktif':'Nonaktif'],['Dibuat',r=>showDate(r.created_at)]];
export default function CustomersPage({user,onShowToast,action=null,onConsumeAction,onTransactionFilter}) {
  const owner=user.role==='owner';
  const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(1),[limit,setLimit]=useState(10),[modal,setModal]=useState(null);
  const [sort,setSort]=useState({sortBy:'created_at',sortDirection:'desc'});
  const changeSort=key=>{setSort(old=>nextSort(old,key));setPage(1);};
  const term=useDebounced(search);
  const task=useTask(), exporting=useTask();
  const query={search:term,status,page,limit,...sort};
  const list=useResource(['customers',query],signal=>coreApi.customers(query,signal));
  const dash=useResource('customer-kpi',signal=>coreApi.dashboard(null,signal));
  const detail=useResource(['customer',modal?.id],signal=>coreApi.customer(modal.id,signal),{enabled:!!modal?.id});
  const kpi=dash.data?.kpi, p=list.data?.pagination;
  const open=(mode,id=null)=>{task.clear();setModal({mode,id});};
  useEffect(()=>{if(action){open(action.mode,action.id);onConsumeAction?.();}},[action]);
  useEffect(()=>{if(p&&page>Math.max(1,p.totalPages))setPage(Math.max(1,p.totalPages));},[p,page]);
  const refresh=()=>{setPage(1);list.reload();dash.reload();};
  const save=body=>task.run(async(signal)=>{const r=await coreApi.saveCustomer(modal.id,body);if(signal.aborted)return;setModal(null);refresh();onShowToast(r.message||'Pelanggan tersimpan.','check_circle');});
  const changeStatus=()=>task.run(async(signal)=>{const r=await coreApi.customerStatus(modal.id,!active(detail.data.customer));if(signal.aborted)return;setModal(null);refresh();onShowToast(r.message||'Status diperbarui.','check_circle');});
  const exportAll=()=>exporting.run(async(signal)=>{const rows=await collectPages((page,limit,signal)=>coreApi.customers({...query,page,limit},signal),'customers',signal);if(signal.aborted)return;downloadCsv('pelanggan-orlin.csv',columns,rows);onShowToast('CSV pelanggan disiapkan.','check_circle');});
  return <div className="space-y-6"><Header title="Pelanggan"><Button icon="download" disabled={exporting.busy||search!==term} onClick={exportAll}>{exporting.busy?'Mengekspor...':'Ekspor CSV'}</Button><Button icon="person_add" primary onClick={()=>open('create')}>Tambah pelanggan</Button></Header>
    <ErrorNote error={exporting.error}/>
    <Resource resource={dash}><SummaryStrip items={[
      {icon:'groups',label:'Total pelanggan',value:numberText(kpi?.totalCustomers)},
      {icon:'person_check',label:'Aktif',value:numberText(kpi?.activeCustomers)},
      {icon:'person_off',label:'Nonaktif',value:kpi?numberText(kpi.totalCustomers-kpi.activeCustomers):'—'},
      {icon:'person_add',label:'Pelanggan baru (7 hari)',value:numberText(kpi?.newCustomersThisWeek)}
    ]}/></Resource>
    <div className={card+' space-y-4'}><div className="flex flex-wrap justify-between gap-3"><Tabs value={status} onChange={v=>{setStatus(v);setPage(1);}} options={[['all','Semua'],['active','Aktif'],['inactive','Nonaktif']]}/><div className="flex gap-2 flex-wrap"><Search value={search} onChange={v=>{setSearch(v);setPage(1);}} placeholder="Cari kode, nama, WA, email..."/><Button onClick={()=>{setSearch('');setStatus('all');setPage(1);setSort({sortBy:'created_at',sortDirection:'desc'});list.reload();}}>Reset</Button></div></div>
      <Table headers={['Pelanggan','WhatsApp','Email','Terdaftar','Status','Aksi']} sortKeys={['name','whatsapp','email','created_at','isActive']} sort={sort} onSort={changeSort} resource={list} empty={!list.data?.customers?.length} message="Tidak ada pelanggan sesuai filter.">{list.data?.customers?.map(c=><tr key={c.id} className="hover:bg-surface-container-low/40"><Cell><div className="flex gap-3 items-center"><span className="w-9 h-9 shrink-0 rounded-full bg-linear-to-br from-primary to-primary-container text-white flex items-center justify-center font-bold">{getInitials(c.name)}</span><div className="min-w-0"><b>{c.name}</b><p className="text-xs text-on-surface-variant">{c.customerCode}</p></div></div></Cell><Cell className="whitespace-nowrap tabular-nums">{whatsappDisplay(c.whatsapp)||'—'}</Cell><Cell className="max-w-56 wrap-anywhere">{c.email||'—'}</Cell><Cell>{showDate(c.created_at)}</Cell><Cell><Status value={active(c)?'active':'inactive'}/></Cell><Cell><div className="flex whitespace-nowrap"><IconAction icon="visibility" title="Detail pelanggan" onClick={()=>open('detail',c.id)}/><IconAction icon="edit" title="Edit pelanggan" onClick={()=>open('edit',c.id)}/>{owner&&<IconAction icon={active(c)?'person_off':'person_add'} title={active(c)?'Nonaktifkan':'Aktifkan kembali'} onClick={()=>open('status',c.id)}/>}{owner && <MasterDeleteAction kind="customer" record={c} onDeleted={message => { refresh(); onShowToast(message, 'check_circle'); }} />}</div></Cell></tr>)}</Table>
      <div className="flex items-center gap-2 text-xs">Baris per halaman <select aria-label="Baris per halaman" value={limit} onChange={e=>{setLimit(+e.target.value);setPage(1);}} className="border border-outline-variant/30 rounded-lg p-1">{[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></div><Pagination p={p} page={page} onChange={setPage}/>
    </div>
    {modal&&<Dialog title={{create:'Tambah Pelanggan',edit:'Edit Pelanggan',detail:'Detail Pelanggan',status:'Konfirmasi Status'}[modal.mode]} onClose={()=>setModal(null)} busy={task.busy} wide={modal.mode==='detail'}>{modal.mode==='create'?<CustomerForm onSave={save} busy={task.busy} error={task.error}/>:<Resource resource={detail}>{detail.data?.customer&&(modal.mode==='edit'?<CustomerForm customer={detail.data.customer} busy={task.busy} error={task.error} onSave={save}/>:modal.mode==='detail'?<CustomerDetail customer={detail.data.customer} analysis={dash.data?.analysis} onTransactionFilter={onTransactionFilter} owner={owner} onConsentChanged={()=>{detail.reload();list.reload();}}/>:<div className="space-y-4"><p className="text-sm">{active(detail.data.customer)?'Nonaktifkan':'Aktifkan kembali'} pelanggan <b>{detail.data.customer.name}</b>? Riwayat transaksi tetap tersimpan.</p><ErrorNote error={task.error}/><Button primary disabled={task.busy||!owner} onClick={changeStatus}>Konfirmasi</Button></div>)}</Resource>}</Dialog>}
  </div>;
}
