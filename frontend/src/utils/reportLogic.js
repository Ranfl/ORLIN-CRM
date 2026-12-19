import {periodLabel} from './intelligenceLogic.js';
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
   result.push(section('Aktivitas transaksi completed',periodLabel(tp),[col('Metrik','label'),col('Nilai','value')],[
    {label:'Pelanggan unik bertransaksi',value:o.uniqueCustomers,format:'number'},
    {label:'Pelanggan kunjungan pertama',value:o.newCustomers,format:'number'},
    {label:'Jumlah transaksi',value:o.totalTransactions,format:'number'},
    {label:'Pendapatan (Rp)',value:o.totalRevenueExact??o.totalRevenue,format:'money'},
    {label:'Rata-rata transaksi (Rp)',value:o.averageTransactionValue,format:'money'},
    {label:'Minimum transaksi (Rp)',value:o.minimumTransaction,format:'money'},
    {label:'Maksimum transaksi (Rp)',value:o.maximumTransaction,format:'money'}
   ]));
  }
 }
 if(['summary','transactions'].includes(tab)){
  const t=tab==='summary'?data.transactions:data, scope=periodLabel(tp)+' · completed';
  if(t){
   result.push(section('Tren bulanan transaksi',scope,[col('Bulan','month'),col('Transaksi','totalTransactions','number'),col('Pelanggan unik per bulan','uniqueCustomers','number'),col('Pendapatan (Rp)','revenue','money'),col('Rata-rata (Rp)','averageTransactionValue','money')],t.monthlyTrend||[]));
   result.push(section('Top 10 layanan',scope+' · berdasarkan quantity',[col('Kode','serviceCode'),col('Layanan','serviceName'),col('Quantity','totalQuantity','number'),col('Transaksi','totalTransactions','number'),col('Pendapatan (Rp)','revenue','money')],t.topServices||[]));
   result.push(section('Top 10 pelanggan',scope+' · berdasarkan spending',[col('Kode','customerCode'),col('Nama','name'),col('Transaksi','totalTransactions','number'),col('Spending (Rp)','totalSpending','money')],t.topCustomers||[]));
  }
 }
 if(['summary','segmentation'].includes(tab)){
  const s=tab==='summary'?data.segmentation:data;
  const a=s?.analysis,scope=a?'Run #'+a.id+' · '+(a.analysisMode||'legacy')+' · '+a.startDate+' – '+a.endDate+' · referensi '+a.referenceDate:'Belum ada analysis run completed';
  result.push(section('Identitas analysis run',scope,[col('Metrik','label'),col('Nilai','value')],a?[
   {label:'Analysis run ID',value:a.id},{label:'Nama',value:a.analysisName},{label:'Mode',value:a.analysisMode},{label:'Mulai',value:a.startDate},{label:'Akhir',value:a.endDate},{label:'Referensi',value:a.referenceDate},{label:'Pelanggan',value:a.totalCustomers},{label:'K',value:a.kValue},{label:'Model version',value:a.modelVersion},{label:'SHA-256 artifact',value:a.artifactSha256},{label:'Silhouette Score',value:a.metrics?.silhouetteScore},{label:'Davies-Bouldin Index',value:a.metrics?.daviesBouldinIndex},{label:'Calinski-Harabasz Index',value:a.metrics?.calinskiHarabaszScore}
  ]:[]));
  result.push(section('Profil segmen RFM',scope,[col('Kode','code'),col('Segmen','name'),col('Tujuan','objective'),col('Pelanggan','total','number'),col('Proporsi (%)','percentage','percent'),col('Recency rata-rata (hari)','averageRecency','number'),col('Frequency rata-rata (kunjungan)','averageFrequency','number'),col('Monetary rata-rata (Rp)','averageMonetary','money')],(s?.distribution||[]).map(r=>({...r,...r.rfm}))));
 }
 if(['summary','campaigns'].includes(tab)){
  const rows=data.campaigns||[],scope=periodLabel(cp)+' · periode beririsan; status dan log saat laporan diambil';
  result.push(section('Daftar campaign',scope,[col('Kode','campaignCode'),col('Nama','campaignName'),col('Status','status'),col('Mode','deliveryMode'),col('Segment','segmentCode'),col('Strategi','strategyName'),col('Tipe promo','promotionType'),col('Nilai','promotionValue','number'),col('Unit','promotionUnit'),col('Mulai WIB','startDatetime','date'),col('Selesai WIB','endDatetime','date')],rows));
  result.push(section('Delivery campaign',scope+' · sent/simulated/failed/pending per percobaan channel; bukan pelanggan unik',[col('Kode','campaignCode'),col('Mode','deliveryMode'),col('Target frozen','totalTargets','number'),col('Target unik disimulasikan','uniqueSimulatedTargets','number'),col('Simulated','simulated','number'),col('Sent (log)','sent','number'),col('Failed','failed','number'),col('Pending','pending','number'),col('Delivery terverifikasi','actualDeliveryVerified','boolean')],rows));
 }
 return result;
}
// Long-format CSV preserves each section, scope, row number, field and raw numeric value.
// No mixing snapshot RFM values with transaction periods.
export function reportCsvRows(sections){
 return sections.flatMap(s=>s.rows.length?s.rows.flatMap((r,i)=>Object.hasOwn(r,'label')&&Object.hasOwn(r,'value')?[{section:s.title,scope:s.scope,row:i+1,field:r.label,value:r.value??''}]:s.columns.map(c=>({
  section:s.title,scope:s.scope,row:i+1,field:c.label,value:c.format==='date'&&r[c.key]?showDate(r[c.key]):r[c.key]??''
 }))):[{section:s.title,scope:s.scope,row:'',field:'Status',value:'Tidak ada data'}]);
}
export const REPORT_CSV_COLUMNS=[['Bagian',r=>r.section],['Cakupan',r=>r.scope],['Baris',r=>r.row],['Field',r=>r.field],['Nilai',r=>r.value]];
