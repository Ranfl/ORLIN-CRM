import React from 'react';
import {card,SummaryStrip} from '../CoreUI.jsx';
import {money,numberText} from '../../utils/coreLogic.js';

export default function CheckoutApproval({campaign:c,usage,children}){
  if(c.promotionType==='none')return <div className="space-y-4">{children}<section className={card}><h2 className="font-bold">Campaign informasi</h2><p className="text-sm text-on-surface-variant mt-1">Hanya mengirim pesan kepada pelanggan sasaran. Tidak ada potongan harga atau promo di kasir.</p></section></div>;
  const approved=!!c.checkoutApprovedAt,revoked=!!c.checkoutRevokedAt;
  const time=Date.now(),ended=!!c.deletedAt||Date.parse(c.endDatetime)<=time||['cancelled','completed'].includes(c.status);
  const available=approved&&!revoked&&!ended&&Date.parse(c.startDatetime)<=time&&(c.policyVersion!==2||c.status==='active');
  return <div className="space-y-5">
    <SummaryStrip items={[
      {icon:'receipt_long',label:'Transaksi promo',value:numberText(usage?.redeemedTransactions)},
      {icon:'groups',label:'Pelanggan pengguna promo',value:numberText(usage?.redeemedCustomers)},
      {icon:'sell',label:'Total potongan',value:money(usage?.redeemedDiscount)}
    ]}/>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
      {children}
      <section className={card+' space-y-4 min-w-0'}>
        <h2 className="text-lg font-bold">Promo transaksi</h2>
        <span className={'inline-flex rounded-full px-3 py-1.5 text-xs font-bold '+(available?'bg-emerald-100 text-emerald-800':'bg-surface-container-high text-on-surface-variant')}>{c.deletedAt?'Arsip':revoked?'Tidak berlaku':ended?'Periode berakhir':available?'Berlaku di kasir':approved?'Menunggu campaign aktif':'Promo lama belum diaktifkan'}</span>
        {approved&&<dl className="grid gap-3 text-sm">
          <div><dt className="text-xs text-on-surface-variant">Batas penggunaan</dt><dd className="mt-1 font-semibold">{numberText(c.checkoutOffer?.maxUsesPerCustomer)} kali per pelanggan</dd></div>
          {c.voucherCode&&<div><dt className="text-xs text-on-surface-variant">Kode voucher</dt><dd className="mt-1 font-semibold font-mono wrap-break-word">{c.voucherCode}</dd></div>}
          {c.promotionType==='bundling'&&<div><dt className="text-xs text-on-surface-variant">Harga paket (riwayat)</dt><dd className="mt-1 font-semibold">{money(c.checkoutOffer?.bundlePrice)}</dd></div>}
        </dl>}
        <p className="text-sm text-on-surface-variant">{c.policyVersion===2?'Promo otomatis tersedia saat campaign aktif bagi pelanggan dalam daftar sasaran yang masih aktif dan memiliki sisa penggunaan.':'Ketentuan campaign lama dipertahankan untuk riwayat transaksi.'}</p>
      </section>
    </div>
  </div>;
}
