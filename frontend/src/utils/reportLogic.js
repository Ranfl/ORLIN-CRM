import {periodLabel} from './intelligenceLogic.js';
import {MODES,TYPES,CAMPAIGN_STATES} from './marketingLogic.js';
import {modeLabel} from './analysisLogic.js';
import {showDate} from './coreLogic.js';
const col=(label,key,format='text')=>({label,key,format});
const section=(title,scope,columns,rows)=>({title,scope,columns,rows});
export function reportSections(tab,data){
 if(!data)return [];
 const result=[];
 const tp=tab==='summary'?data.periods?.transactions:data.period;
 const cp=tab==='summary'?data.periods?.campaigns:data.period;
 if(['summary','overview'].includes(tab)){
  const o=data.overview;
  if(o){
   result.push(section('Master pelanggan saat ini','Status master sekarang; tidak mengikuti periode transaksi',[col('Metrik','label'),col('Jumlah','value','number')],[
    {label:'Total master pelanggan',value:o.totalCustomers},{label:'Pelanggan aktif',value:o.activeCustomers},{label:'Pelanggan nonaktif',value:o.inactiveCustomers}
   ]));
   result.push(section('Aktivitas transaksi selesai',periodLabel(tp),[col('Metrik','label'),col('Nilai','value')],[
    {label:'Pelanggan unik bertransaksi',value:o.uniqueCustomers,format:'number'},
    {label:'Pelanggan kunjungan pertama',value:o.newCustomers,format:'number'},
    {label:'Jumlah transaksi',value:o.totalTransactions,format:'number'},
    {label:'Pendapatan bersih transaksi (Rp)',value:o.totalRevenueExact??o.totalRevenue,format:'money'},
    {label:'Biaya lainnya (Rp)',value:o.totalOtherFees??0,format:'money'},
    {label:'Potongan promo (Rp)',value:o.totalPromotionDiscount??0,format:'money'},
    {label:'Rata-rata transaksi (Rp)',value:o.averageTransactionValue,format:'money'},
    {label:'Minimum transaksi (Rp)',value:o.minimumTransaction,format:'money'},
    {label:'Maksimum transaksi (Rp)',value:o.maximumTransaction,format:'money'}
   ]));
  }
 }
 if(['summary','transactions'].includes(tab)){
  const t=tab==='summary'?data.transactions:data, scope=periodLabel(tp)+' · transaksi selesai';
  if(t){
   result.push(section('Tren bulanan transaksi',scope,[col('Bulan','month'),col('Transaksi','totalTransactions','number'),col('Pelanggan unik per bulan','uniqueCustomers','number'),col('Pendapatan (Rp)','revenue','money'),col('Rata-rata (Rp)','averageTransactionValue','money')],t.monthlyTrend||[]));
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
  const rows=(data.campaigns||[]).map(r=>({...r,status:CAMPAIGN_STATES[r.status]||r.status,deliveryMode:MODES[r.deliveryMode]||r.deliveryMode,promotionType:TYPES[r.promotionType]||r.promotionType,promotionUnit:({percent:'Persen',amount:'Rupiah'})[r.promotionUnit]||r.promotionUnit})),scope=periodLabel(cp)+' · periode beririsan; status dan log saat laporan diambil';
  result.push(section('Daftar campaign',scope,[col('Kode','campaignCode'),col('Nama','campaignName'),col('Status','status'),col('Mode','deliveryMode'),col('Segmen','segmentCode'),col('Strategi','strategyName'),col('Tipe promo','promotionType'),col('Nilai','promotionValue','number'),col('Unit','promotionUnit'),col('Mulai WIB','startDatetime','date'),col('Selesai WIB','endDatetime','date')],rows));
  result.push(section('Penggunaan promo transaksi',scope+' · seluruh transaksi selesai yang menggunakan campaign',[col('Kode','campaignCode'),col('Nama','campaignName'),col('Transaksi promo','redeemedTransactions','number'),col('Pelanggan berbeda','redeemedCustomers','number'),col('Potongan (Rp)','redeemedDiscount','money')],rows));
  result.push(section('Riwayat pengiriman campaign',scope+' · status per percobaan pengiriman; bukan pelanggan unik',[col('Kode','campaignCode'),col('Mode','deliveryMode'),col('Target dikunci','totalTargets','number'),col('Target unik disimulasikan','uniqueSimulatedTargets','number'),col('Simulasi','simulated','number'),col('Status terkirim','sent','number'),col('Gagal','failed','number'),col('Menunggu','pending','number'),col('Pengiriman terverifikasi','actualDeliveryVerified','boolean')],rows));
 }
 return result;
}
// Separate technical section for owner UI/export. Standard report and PDF never include these fields.
export function technicalReportSections(tab,data){
 const a=tab==='summary'?data?.segmentation?.analysis:tab==='segmentation'?data?.analysis:null;
 if(!a)return [];
 const scope='Analisis #'+a.id+' · '+(a.analysisName||a.name||'—')+' · '+a.startDate+' – '+a.endDate+' · referensi '+a.referenceDate;
 return [section('Identitas & evaluasi teknis analisis',scope,[col('Metrik','label'),col('Nilai','value')],[
   {label:'Analysis run ID',value:a.id},{label:'Nama',value:a.analysisName||a.name},{label:'Mode',value:a.analysisMode},{label:'Mulai',value:a.startDate},{label:'Akhir',value:a.endDate},{label:'Referensi',value:a.referenceDate},{label:'Pelanggan',value:a.totalCustomers},{label:'K',value:a.kValue},{label:'Model version',value:a.modelVersion},{label:'SHA-256 artifact',value:a.artifactSha256},{label:'Silhouette Score',value:a.metrics?.silhouetteScore},{label:'Davies-Bouldin Index',value:a.metrics?.daviesBouldinIndex},{label:'Calinski-Harabasz Index',value:a.metrics?.calinskiHarabaszScore}
 ])];
}
// Long-format CSV preserves each section, scope, row number, field and raw numeric value.
// No mixing snapshot RFM values with transaction periods.
export function reportCsvRows(sections){
 return sections.flatMap(s=>s.rows.length?s.rows.flatMap((r,i)=>Object.hasOwn(r,'label')&&Object.hasOwn(r,'value')?[{section:s.title,scope:s.scope,row:i+1,field:r.label,value:r.value??''}]:s.columns.map(c=>({
  section:s.title,scope:s.scope,row:i+1,field:c.label,value:c.format==='date'&&r[c.key]?showDate(r[c.key]):r[c.key]??''
 }))):[{section:s.title,scope:s.scope,row:'',field:'Status',value:'Tidak ada data'}]);
}
export const REPORT_CSV_COLUMNS=[['Bagian',r=>r.section],['Cakupan',r=>r.scope],['Baris',r=>r.row],['Field',r=>r.field],['Nilai',r=>r.value]];
