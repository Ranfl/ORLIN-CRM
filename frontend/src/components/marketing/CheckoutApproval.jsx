import React,{useState} from 'react';
import {marketingApi} from '../../api/marketing.js';
import {coreApi} from '../../api/core.js';
import {useResource} from '../../hooks/useResource.js';
import {Button,Dialog,Field,Resource,ErrorNote,useTask,input,card,IconAction} from '../CoreUI.jsx';
import {money,showDate} from '../../utils/coreLogic.js';

export default function CheckoutApproval({campaign:c,owner,onChanged,onShowToast,usage}){
  const [mode,setMode]=useState(null),[limit,setLimit]=useState('1'),[items,setItems]=useState([{serviceId:'',quantity:'1'},{serviceId:'',quantity:'1'}]),[price,setPrice]=useState('');
  const task=useTask();
  const bundle=c.promotionType==='bundling';
  const services=useResource('checkout-bundle-services',signal=>coreApi.services({status:'active'},signal),{enabled:mode==='approve'&&bundle});
  const started=Date.parse(c.startDatetime)<=Date.now(),ended=Date.parse(c.endDatetime)<=Date.now()||['cancelled','completed'].includes(c.status);
  const approved=!!c.checkoutApprovedAt,revoked=!!c.checkoutRevokedAt;
  const available=approved&&!revoked&&!ended;
  function run(e){
    e.preventDefault();
    task.run(async signal=>{
      if(mode==='revoke')await marketingApi.revokeCheckout(c.id);
      else{
        const body={maxUsesPerCustomer:Number(limit)};
        if(bundle){body.bundleItems=items.map(i=>({serviceId:i.serviceId,quantity:Number(i.quantity)}));body.bundlePrice=price;}
        await marketingApi.approveCheckout(c.id,body);
      }
      if(signal.aborted)return;
      setMode(null);onChanged();onShowToast?.('Pengaturan promo kasir disimpan.','check_circle');
    });
  }
  return <section className={card+' space-y-3'}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-lg font-bold">Promo transaksi</h2><p className="text-sm text-on-surface-variant">{revoked?'Persetujuan dicabut':ended?'Periode berakhir':available?(started?'Berlaku di kasir':'Disetujui · menunggu periode'):'Belum disetujui'}</p></div>
      {owner&&!ended&&c.promotionType!=='cashback'&&(!approved?<Button primary icon="check_circle" onClick={()=>{task.clear();setMode('approve');}}>Setujui promo kasir</Button>:!revoked?<Button icon="block" onClick={()=>{task.clear();setMode('revoke');}}>Cabut persetujuan</Button>:null)}
    </div>
    {approved&&<div className="rounded-xl bg-surface-container-low p-3 text-sm space-y-1">
      <p>Batas: <b>{c.checkoutOffer?.maxUsesPerCustomer} kali per pelanggan</b></p>
      <p>Disetujui: {showDate(c.checkoutApprovedAt)}</p>
      {bundle&&<p>Harga paket: <b>{money(c.checkoutOffer?.bundlePrice)}</b> · {c.checkoutOffer?.bundleItems?.length} jenis layanan</p>}
    </div>}
    {usage&&<div className="grid grid-cols-3 gap-2 text-sm">
      <div className="bg-surface-container-low rounded-xl p-3"><p className="text-xs">Transaksi promo</p><b>{usage.redeemedTransactions}</b></div>
      <div className="bg-surface-container-low rounded-xl p-3"><p className="text-xs">Pelanggan berbeda</p><b>{usage.redeemedCustomers}</b></div>
      <div className="bg-surface-container-low rounded-xl p-3"><p className="text-xs">Total potongan</p><b>{money(usage.redeemedDiscount)}</b></div>
    </div>}
    <p className="text-xs text-on-surface-variant">Berlaku untuk pelanggan aktif pada segmen hasil analisis campaign. Persetujuan kasir terpisah dari pengiriman WhatsApp/email.</p>
    {mode&&<Dialog title={mode==='approve'?'Setujui promo kasir':'Cabut persetujuan promo'} busy={task.busy} onClose={()=>setMode(null)} wide={bundle&&mode==='approve'}>
      <form onSubmit={run} className="space-y-4">
        {mode==='approve'?<>
          <Field label="Batas penggunaan per pelanggan"><input className={input} type="number" min="1" max="10000" step="1" required value={limit} disabled={task.busy} onChange={e=>setLimit(e.target.value)}/></Field>
          {bundle&&<Resource resource={services}>
            <div className="space-y-2">
              {items.map((item,index)=><div key={index} className="grid grid-cols-[minmax(0,1fr)_85px_36px] gap-2 items-end">
                <Field label={'Layanan '+(index+1)}><select className={input} required disabled={task.busy} value={item.serviceId} onChange={e=>setItems(old=>old.map((x,i)=>i===index?{...x,serviceId:e.target.value}:x))}><option value="">Pilih layanan</option>{services.data?.services?.map(s=><option key={s.id} value={s.id} disabled={items.some((x,i)=>i!==index&&String(x.serviceId)===String(s.id))}>{s.serviceName} · {money(s.price)}</option>)}</select></Field>
                <Field label="Jumlah"><input className={input} type="number" required min="1" max="1000" step="1" value={item.quantity} disabled={task.busy} onChange={e=>setItems(old=>old.map((x,i)=>i===index?{...x,quantity:e.target.value}:x))}/></Field>
                <IconAction icon="delete" title="Hapus layanan" disabled={items.length<=1||task.busy} onClick={()=>setItems(old=>old.filter((_,i)=>i!==index))}/>
              </div>)}
              <Button icon="add" disabled={task.busy||items.length>=100} onClick={()=>setItems(old=>[...old,{serviceId:'',quantity:'1'}])}>Tambah layanan paket</Button>
              <Field label="Harga paket (Rp)"><input className={input} type="number" required min="0" max="9999999999999.99" step="0.01" value={price} disabled={task.busy} onChange={e=>setPrice(e.target.value)}/></Field>
            </div>
          </Resource>}
          <p className="text-sm">Persetujuan mengaktifkan promo transaksi sungguhan saat periode berlaku, bukan simulasi kasir. Ketentuan tidak dapat diedit setelah disetujui. Tidak ada pesan yang dikirim.</p>
        </>:<p className="text-sm">Promo tidak dapat digunakan pada transaksi baru setelah dicabut. Riwayat transaksi yang sudah menggunakan promo tetap tersimpan.</p>}
        <ErrorNote error={task.error}/>
        <div className="flex justify-end gap-2"><Button disabled={task.busy} onClick={()=>setMode(null)}>Batal</Button><Button type="submit" primary disabled={task.busy||(mode==='approve'&&bundle&&services.status!=='ready')}>{task.busy?'Memproses…':mode==='approve'?'Konfirmasi persetujuan':'Cabut promo'}</Button></div>
      </form>
    </Dialog>}
  </section>;
}
