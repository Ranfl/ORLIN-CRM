import {periodLabel} from './intelligenceLogic.js';
import {MODES,TYPES,CAMPAIGN_STATES} from './marketingLogic.js';
import {modeLabel} from './analysisLogic.js';
import {showDate} from './coreLogic.js';
import {sortRows} from './tableSorting.js';
const col=(label,key,format='text')=>({label,key,format});
const section=(title,scope,columns,rows)=>({title,scope,columns,rows});
export function reportSections(tab,data,sorts={}){
 if(!data)return [];
 const result=[];
 const tp=tab==='summary'?data.periods?.transactions:data.period;
 const cp=tab==='summary'?data.periods?.campaigns:data.period;
 if(['summary','overview'].includes(tab)){
  const o=data.overview;
  if(o){
   result.push(section('Data pelanggan saat ini','Status pelanggan sekarang (seluruh periode)',[col('Metrik','label'),col('Jumlah','value','number')],[
    {label:'Total pelanggan',value:o.totalCustomers},{label:'Pelanggan aktif',value:o.activeCustomers},{label:'Pelanggan nonaktif',value:o.inactiveCustomers}
   ]));
   result.push(section('Aktivitas transaksi selesai',periodLabel(tp),[col('Metrik','label'),col('Nilai','value')],[
    {label:'Pelanggan yang bertransaksi',value:o.uniqueCustomers,format:'number'},
    {label:'Pelanggan kunjungan pertama',value:o.newCustomers,format:'number'},
    {label:'Jumlah transaksi',value:o.totalTransactions,format:'number'},
    {label:'Pendapatan bersih transaksi (Rp)',value:o.totalRevenueExact??o.totalRevenue,format:'money'},
    ...(Number(o.totalOtherFees??0)>0?[{label:'Biaya lainnya (Rp)',value:o.totalOtherFees,format:'money'}]:[]),
    {label:'Potongan promo (Rp)',value:o.totalPromotionDiscount??0,format:'money'},
    {label:'Transaksi dengan promo',value:o.transactionsWithPromo,format:'number'},
    {label:'Rata-rata transaksi (Rp)',value:o.averageTransactionValue,format:'money'},
    {label:'Minimum transaksi (Rp)',value:o.minimumTransaction,format:'money'},
    {label:'Maksimum transaksi (Rp)',value:o.maximumTransaction,format:'money'}
   ]));
  }
 }
 if(['summary','transactions'].includes(tab)){
  const t=tab==='summary'?data.transactions:data, scope=periodLabel(tp)+' · transaksi selesai';
  if(t){
   result.push(section('Tren bulanan transaksi',scope,[col('Bulan','month'),col('Transaksi','totalTransactions','number'),col('Pelanggan yang bertransaksi','uniqueCustomers','number'),col('Pendapatan (Rp)','revenue','money'),col('Rata-rata (Rp)','averageTransactionValue','money')],t.monthlyTrend||[]));
   result.push(section('Top 10 layanan',scope+' · berdasarkan jumlah layanan',[col('Kode','serviceCode'),col('Layanan','serviceName'),col('Jumlah','totalQuantity','number'),col('Transaksi','totalTransactions','number'),col('Nilai layanan sebelum promo (Rp)','revenue','money')],t.topServices||[]));
   result.push(section('Top 10 pelanggan',scope+' · berdasarkan total belanja',[col('Kode','customerCode'),col('Nama','name'),col('Transaksi','totalTransactions','number'),col('Total belanja (Rp)','totalSpending','money')],t.topCustomers||[]));
  }
 }
 if(['summary','segmentation'].includes(tab)){
  const s=tab==='summary'?data.segmentation:data;
  const a=s?.analysis,scope=a?(a.analysisName||a.name||'Analisis pelanggan')+' · '+a.startDate+' – '+a.endDate+' · referensi '+a.referenceDate:'Belum ada hasil analisis';
  result.push(section('Ringkasan segmentasi',scope,[col('Metrik','label'),col('Nilai','value')],a?[
   {label:'Nama analisis',value:a.analysisName||a.name},{label:'Jenis analisis',value:modeLabel(a)},{label:'Periode mulai',value:a.startDate},{label:'Periode akhir',value:a.endDate},{label:'Tanggal referensi',value:a.referenceDate},{label:'Pelanggan dianalisis',value:a.totalCustomers,format:'number'},{label:'Jumlah segmen',value:a.kValue,format:'number'}
  ]:[]));
  result.push(section('Profil segmen RFM',scope,[col('Kode','code'),col('Segmen','name'),col('Tujuan','objective'),col('Pelanggan','total','number'),col('Proporsi (%)','percentage','percent'),col('Rata-rata jarak kunjungan (hari)','averageRecency','number'),col('Rata-rata jumlah kunjungan','averageFrequency','number'),col('Rata-rata belanja (Rp)','averageMonetary','money')],(s?.distribution||[]).map(r=>({...r,...r.rfm}))));
 }
 if(['summary','campaigns'].includes(tab)){
  const rows=(data.campaigns||[]).map(r=>({...r,status:(CAMPAIGN_STATES[r.status]||r.status)+(r.deletedAt?" (Arsip)":""),deliveryMode:MODES[r.deliveryMode]||r.deliveryMode,promotionType:TYPES[r.promotionType]||r.promotionType,promotionUnit:({percent:'Persen',amount:'Rupiah'})[r.promotionUnit]||r.promotionUnit})),scope=periodLabel(cp);
  result.push(section('Daftar campaign',scope,[col('Kode','campaignCode'),col('Nama','campaignName'),col('Status','status'),col('Mode','deliveryMode'),col('Segmen','segmentCode'),col('Strategi','strategyName'),col('Tipe promo','promotionType'),col('Nilai','promotionValue','number'),col('Unit','promotionUnit'),col('Mulai WIB','startDatetime','date'),col('Selesai WIB','endDatetime','date')],rows));
  result.push(section('Penggunaan promo transaksi',scope+' · Transaksi selesai yang memakai promo dalam campaign ini (seluruh riwayat)',[col('Kode','campaignCode'),col('Nama','campaignName'),col('Transaksi promo','redeemedTransactions','number'),col('Pelanggan berbeda','redeemedCustomers','number'),col('Potongan (Rp)','redeemedDiscount','money')],rows));
  result.push(section('Riwayat pengiriman campaign',scope,[col('Kode','campaignCode'),col('Mode','deliveryMode'),col('Target dikunci','totalTargets','number'),...((data.campaigns||[]).some(r=>r.deliveryMode!=='live')?[col('Target pengujian lama','uniqueSimulatedTargets','number'),col('Percobaan pengujian lama','simulated','number')]:[]),col('Terkirim (provider)','sent','number'),col('Diterima (provider)','delivered','number'),col('Diterima untuk diproses','accepted','number'),col('Diproses','sending','number'),col('Gagal','failed','number'),col('Menunggu','pending','number'),col('Perlu diperiksa','unknown','number'),col('Dilewati','skipped','number')],rows));
 }
 return result.map(s=>sortReportSection(s,sorts[s.title]));
}
// Separate technical section for owner UI/export. Standard report and PDF never include these fields.
export function technicalReportSections(tab,data,sorts={}){
 const a=tab==='summary'?data?.segmentation?.analysis:tab==='segmentation'?data?.analysis:null;
 if(!a)return [];
 const scope='Analisis #'+a.id+' · '+(a.analysisName||a.name||'—')+' · '+a.startDate+' – '+a.endDate+' · referensi '+a.referenceDate;
 const rows=[
   {label:'Analysis run ID',value:a.id,description:'Nomor identitas hasil analisis yang tersimpan.'},
   {label:'Nama',value:a.analysisName||a.name,description:'Nama yang digunakan untuk mengenali hasil analisis.'},
   {label:'Mode',value:modeLabel(a),description:'Jenis analisis yang dijalankan.'},
   {label:'Mulai',value:a.startDate,description:'Tanggal awal transaksi yang dianalisis.'},
   {label:'Akhir',value:a.endDate,description:'Tanggal akhir transaksi yang dianalisis.'},
   {label:'Referensi',value:a.referenceDate,description:'Tanggal acuan untuk menghitung jarak kunjungan pelanggan.'},
   {label:'Pelanggan',value:a.totalCustomers,description:'Jumlah pelanggan yang masuk dalam analisis.'},
   {label:'K',value:a.kValue,description:'Jumlah kelompok pelanggan yang dibentuk model.'},
   {label:'Model version',value:a.modelVersion,description:'Versi model segmentasi yang digunakan.'},
   {label:'SHA-256 artifact',value:a.artifactSha256,description:'Identitas digital file model untuk pemeriksaan konsistensi.'},
   {label:'Silhouette Score',value:a.metrics?.silhouetteScore,description:'Menilai kedekatan anggota segmen dan pemisahannya dari segmen lain. Lebih tinggi umumnya lebih baik.'},
   {label:'Davies-Bouldin Index',value:a.metrics?.daviesBouldinIndex,description:'Menilai kemiripan antarsegmen relatif terhadap penyebaran anggotanya. Lebih rendah umumnya lebih baik.'},
   {label:'Calinski-Harabasz Index',value:a.metrics?.calinskiHarabaszScore,description:'Menilai pemisahan segmen dibanding penyebaran dalam segmen. Bandingkan pada data yang sebanding; lebih tinggi umumnya lebih baik.'}
 ];
 const s=section('Identitas & evaluasi teknis analisis',scope,[col('Metrik','label'),col('Nilai','value'),col('Keterangan','description')],rows);
 return [sortReportSection(s,sorts[s.title])];
}
// Sort actual values rather than formatted currency/date strings. All report
// rows are loaded by the report endpoint, so no hidden per-page sorting.
export function sortReportSection(s,sort){
 if(!s.columns.some(c=>c.key===sort?.sortBy)||!['asc','desc'].includes(sort?.sortDirection))return s;
 const fields=Object.fromEntries(s.columns.map(c=>{
  const values=s.rows.map(r=>r[c.key]).filter(v=>v!=null&&v!=='');
  const numeric=['number','money','percent'].includes(c.format)||
    (c.key==='value'&&values.length>0&&values.every(v=>typeof v==='number'||typeof v==='string'&&/^[+-]?\d+(?:\.\d+)?$/.test(v)));
  return [c.key,{type:numeric?'number':c.format==='date'?'date':'text',get:r=>c.format==='boolean'?(r[c.key]===true?'Ya':r[c.key]===false?'Belum':null):r[c.key]}];
 }));
 return {...s,rows:sortRows(s.rows,sort,fields)};
}
// Long-format CSV preserves each section, scope, row number, field and raw numeric value.
// No mixing snapshot RFM values with transaction periods.
export function reportCsvRows(sections){
 return sections.flatMap(s=>s.rows.length?s.rows.flatMap((r,i)=>Object.hasOwn(r,'label')&&Object.hasOwn(r,'value')?[{section:s.title,scope:s.scope,row:i+1,field:r.label,value:r.value??''}]:s.columns.map(c=>({
  section:s.title,scope:s.scope,row:i+1,field:c.label,value:c.format==='date'&&r[c.key]?showDate(r[c.key]):r[c.key]??''
 }))):[{section:s.title,scope:s.scope,row:'',field:'Status',value:'Tidak ada data'}]);
}
export const REPORT_CSV_COLUMNS=[['Bagian',r=>r.section],['Cakupan',r=>r.scope],['Baris',r=>r.row],['Field',r=>r.field],['Nilai',r=>r.value]];
