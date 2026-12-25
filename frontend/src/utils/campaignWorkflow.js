import {campaignChannels,CHANNELS} from './marketingLogic.js';

// Presentation only. The existing policy and server authorize every mutation.
export function campaignWorkflow({detail,preview,readiness,summary,allowed,now=Date.now()}){
  const c=detail?.campaign||{};
  const state=(title,description,checks=[])=>({title,description,checks});
  if(c.deletedAt)return state('Campaign dihapus dari daftar','Riwayat pengiriman dan transaksi tetap tersedia. Campaign tidak dapat dijalankan atau diubah.');
  if(c.status==='cancelled')return state('Campaign dibatalkan','Campaign tidak dapat dijalankan kembali. Riwayat tetap tersedia.');
  if(c.status==='completed')return state('Periode campaign selesai','Periksa riwayat pengiriman untuk mengetahui hasil setiap pesan.');
  if(c.deliveryMode!=='live')return state('Riwayat campaign pengujian','Campaign lama tidak dapat dijalankan kembali. Buat campaign aktual baru jika diperlukan.');
  const start=Date.parse(c.startDatetime),end=Date.parse(c.endDatetime);
  const valid=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
  const future=valid&&now<start, openPeriod=valid&&now<end;
  const frozen=detail.targetFrozen===true;
  const configured=readiness?.mode==='live'&&readiness?.liveReady===true&&readiness?.actualDeliveryEnabled===true;
  const missing=campaignChannels(c).filter(ch=>readiness?.channels?.[ch]?.liveReady!==true).map(ch=>CHANNELS[ch]);
  const providerText=!readiness?'Kesiapan belum diketahui. Muat ulang jika belum tersedia.':configured?'Konfigurasi tersedia; pengiriman diperiksa saat berjalan.':(missing.length?missing.join(' dan ')+' belum siap. ':'Pengiriman belum siap. ')+'Hubungi administrator sistem.';
  const consent=preview?.consentedTargets;
  const hasRecipients=Number(consent)>0;
  const locked=!!(frozen&&c.targetsFrozenAt&&Number(detail.targetCount)>0);
  // Consent and unique-contact checks are still required for dispatch. Combine
  // them with the target row instead of creating a separate routine UI step.
  const needsRecipientReview=locked&&consent!=null&&!hasRecipients;
  const targetReady=locked?(consent==null?null:hasRecipients):false;
  const targetText=locked
    ? consent==null?'Daftar sudah dikunci. Kelayakan penerima belum diketahui; muat ulang.':
      hasRecipients?Number(consent).toLocaleString('id-ID')+' dari '+Number(detail.targetCount).toLocaleString('id-ID')+' pelanggan sasaran siap dihubungi.':
      'Daftar sudah dikunci, tetapi belum ada penerima yang memenuhi syarat. Periksa persetujuan promosi dan kontak unik di data pelanggan.'
    : frozen?'Kunci target lama tidak lengkap. Buat campaign baru.':
      preview?.eligibleTargets==null?'Jumlah target belum diketahui.':
      Number(preview.eligibleTargets)>0?Number(preview.eligibleTargets).toLocaleString('id-ID')+' calon pelanggan; periksa daftar lalu kunci target.':'Tidak ada pelanggan aktif dengan kontak valid.';
  const checks=[
    {key:'targets',label:'Pelanggan sasaran',ready:targetReady,text:targetText,needsRecipientReview,showTargetPreview:!frozen&&c.status==='draft'&&Number(preview?.eligibleTargets)>0},
    {key:'delivery',label:'Layanan pengiriman',ready:readiness?configured:null,text:providerText},
    {key:'schedule',label:'Jadwal campaign',ready:openPeriod,text:future?'Waktu mulai masih berlaku.':openPeriod?'Waktu mulai telah tiba; periode campaign masih berlaku.':'Periode campaign sudah berakhir atau tidak valid.'}
  ];
  if(c.status==='draft'){
    if(!openPeriod)return state('Perbarui periode campaign',allowed.edit?'Edit draft dan pilih periode yang baru.': 'Periode tidak dapat digunakan. Batalkan dan buat campaign baru dengan jadwal yang valid bila diperlukan.',checks);
    if(!frozen)return state('Kunci daftar pelanggan',allowed.freeze?'Periksa calon pelanggan, lalu kunci target. Setelah itu daftar sasaran dan penawaran tidak dapat diubah.':'Periksa calon pelanggan pada segmen dan data kontak sebelum mengunci target.',checks);
    if(!locked)return state('Target perlu diperbarui','Data target lama tidak lengkap. Batalkan dan buat campaign baru bila diperlukan.',checks);
    if(summary?.summary?.total==null)return state('Periksa riwayat pengiriman','Riwayat belum tersedia. Muat ulang sebelum menjadwalkan.',checks);
    if(Number(summary.summary.total)!==0)return state('Campaign sudah memiliki riwayat pengiriman','Buat campaign baru jika ingin mengirim pesan kembali.',checks);
    if(!configured||!hasRecipients)return state('Lengkapi kesiapan pengiriman','Selesaikan persyaratan di bawah sebelum menjadwalkan campaign.',checks);
    return state('Siap dijadwalkan',future?'Owner dapat mengonfirmasi jadwal. Pesan aktual diproses otomatis pada periode campaign.':'Waktu mulai telah tiba. Setelah Owner mengonfirmasi jadwal, scheduler memulai campaign pada pemeriksaan berikutnya.',checks);
  }
  if(c.status==='scheduled'){
    if(!c.liveAuthorizedAt)return state('Campaign lama belum memiliki izin pengiriman','Batalkan dan buat campaign aktual baru bila diperlukan.');
    if(!valid||now>=end)return state('Periode terjadwal telah lewat','Muat ulang untuk melihat status terbaru dari sistem. Owner dapat membatalkan campaign bila perlu.');
    if(!configured)return state('Pengiriman belum siap',providerText+' Muat ulang setelah konfigurasi diperbaiki.');
    if(future)return state('Menunggu waktu mulai','Sistem akan memulai campaign secara otomatis pada waktunya selama scheduler dan layanan pengiriman aktif.');
    return state('Waktu mulai telah tiba','Sistem memulai campaign otomatis. Status diperbarui otomatis. Tidak perlu menekan tombol mulai.');
  }
  if(c.status==='active'){
    if(valid&&now>=end)return state('Periode berakhir','Sistem akan menutup campaign secara otomatis. Status diperbarui otomatis.');
    if(!configured)return state('Campaign aktif, pengiriman belum siap',providerText+' Periksa riwayat untuk status masing-masing pesan.');
    return state('Campaign sedang berlangsung','Sistem memproses pesan sesuai jadwal dan izin pelanggan. Pantau hasilnya di riwayat pengiriman.');
  }
  return state('Periksa status campaign','Muat ulang untuk mengetahui status terbaru.');
}
