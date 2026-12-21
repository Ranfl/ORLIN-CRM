import { todayWib, numberText } from './coreLogic.js';

export const BASELINE = Object.freeze({startDate:'2023-07-01',endDate:'2026-06-30',referenceDate:'2026-06-30'});
export const SEGMENTS = Object.freeze([
  {code:'VVIP',label:'VVIP',cluster:0,color:'#9A6009',tint:'#FFF3D9',icon:'workspace_premium',purpose:'Pertahankan pelanggan bernilai tinggi',objective:'Retention',recommendation:'Pertimbangkan apresiasi eksklusif dan loyalitas bernilai tinggi.'},
  {code:'LOYAL',label:'Loyal',cluster:3,color:'#087D70',tint:'#E4F6F1',icon:'favorite',purpose:'Jaga loyalitas pelanggan',objective:'Retention',recommendation:'Pertimbangkan benefit loyalitas dan kunjungan berulang.'},
  {code:'AT_RISK',label:'At Risk',cluster:1,color:'#A84920',tint:'#FFEBE1',icon:'warning',purpose:'Ajak kembali berkunjung',objective:'Reactivation',recommendation:'Pertimbangkan penawaran comeback untuk mendorong kunjungan kembali.'},
  {code:'INACTIVE',label:'Inactive',cluster:2,color:'#4E60A3',tint:'#EDF0FC',icon:'person_off',purpose:'Jangkau kembali pelanggan lama',objective:'Win-back / Re-engagement',recommendation:'Pertimbangkan win-back dan evaluasi kelayakan kontak.'},
]);
export const MODE_LABELS={baseline:'Baseline penelitian',operational:'Operasional (36 bulan)',custom:'Periode pilihan',legacy:'Analisis lama'};
export const validRunId=value=>{
  const s=String(value??'');
  return /^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s))?s:null;
};
export const modeLabel = run=>run?.isBaseline?'Baseline penelitian':MODE_LABELS[run?.analysisMode]||'Mode tidak tersedia';
export const numberValue=value=>value===null||value===undefined||value===''||!Number.isFinite(Number(value))?null:Number(value);
export const metricText=(value,maxDigits=6)=>{
  const n=numberValue(value);
  return n===null?'—':new Intl.NumberFormat('id-ID',{maximumFractionDigits:maxDigits,useGrouping:true}).format(n);
};
export const percentText=value=>numberValue(value)===null?'—':metricText(value,2)+'%';
export const ppText=value=>numberValue(value)===null?'—':(Number(value)>0?'+':'')+metricText(value,2)+' pp';
export function isDateOnly(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.slice(0,4)<'1000')return false;
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function rollingStart(referenceDate){
  if(!isDateOnly(referenceDate))return '';
  const date=new Date(referenceDate+'T00:00:00Z');
  const y=date.getUTCFullYear()-3,m=date.getUTCMonth(),day=date.getUTCDate();
  const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  const start=new Date(Date.UTC(y,m,Math.min(last,day)+1));
  return start.toISOString().slice(0,10);
}
export function analysisPayload(form,today=todayWib()){
  const mode=form.mode;
  if(!['baseline','operational','custom'].includes(mode))throw new Error('Pilih mode analisis.');
  const name=String(form.name||'').trim();
  if(name.length>150||/[\u0000-\u001f\u007f]/.test(name)) throw new Error('Nama analisis tidak valid (maksimal 150 karakter).');
  const dates=mode==='baseline'?BASELINE:mode==='operational'?{startDate:rollingStart(form.referenceDate),endDate:form.referenceDate,referenceDate:form.referenceDate}:{startDate:form.startDate,endDate:form.endDate,referenceDate:form.referenceDate||form.endDate};
  if(!Object.values(dates).every(isDateOnly))throw new Error('Tanggal analisis tidak valid.');
  if(dates.startDate>dates.endDate||dates.endDate>dates.referenceDate||dates.referenceDate>today)throw new Error('Periode harus mulai ≤ akhir ≤ referensi ≤ hari ini (WIB).');
  if((Date.parse(dates.referenceDate)-Date.parse(dates.startDate))/86400000>3660)throw new Error('Periode analisis maksimal 10 tahun.');
  // Baseline/operational dates are derived authoritatively by backend.
  return {mode,...(name?{name}:{}),...(mode==='custom'?dates:mode==='operational'?{referenceDate:dates.referenceDate}:{})};
}
export function orderedSegments(rows){
  if(!Array.isArray(rows))return [];
  return SEGMENTS.map(meta=>{
    const row=rows.find(r=>r.code===meta.code);
    return {...meta,...(row||{}),total:row?.total??0,percentage:row?.percentage??0};
  });
}
export function analysisCustomerColumns(run,{technical=false}={}){
  if(!technical)return [
    ['Nama analisis',()=>run.name],['Jenis analisis',()=>modeLabel(run)],['Tanggal mulai',()=>run.startDate],['Tanggal akhir',()=>run.endDate],['Referensi',()=>run.referenceDate],
    ['Kode pelanggan',r=>r.customer?.customerCode],['Nama',r=>r.customer?.name],['Transaksi terakhir',r=>r.rfmResult?.lastTransactionDate],
    ['Hari sejak kunjungan terakhir',r=>r.rfmResult?.recency],['Jumlah kunjungan',r=>r.rfmResult?.frequency],['Total belanja (Rp)',r=>r.rfmResult?.monetary],['Segmen',r=>r.segment?.name||r.segment?.code],
  ];
  return [
    ['Analysis ID',()=>run.id],['Mode',()=>modeLabel(run)],['Tanggal mulai',()=>run.startDate],['Tanggal akhir',()=>run.endDate],['Referensi',()=>run.referenceDate],
    ['Customer ID',r=>r.customer?.id],['Kode',r=>r.customer?.customerCode],['Nama',r=>r.customer?.name],['Transaksi terakhir',r=>r.rfmResult?.lastTransactionDate],
    ['Recency (hari)',r=>r.rfmResult?.recency],['Frequency (kunjungan)',r=>r.rfmResult?.frequency],['Monetary (Rp)',r=>r.rfmResult?.monetary],
    ['Cluster',r=>r.clusterNumber],['Segment',r=>r.segment?.code],['Silhouette individu',r=>r.silhouetteValue],
  ];
}
// Chart endpoint has no stable row ID; preserve backend order and count, not deduplicate equal coordinates.
export async function collectScatter(load,signal,expectedTotal){
  const expected=Number(expectedTotal);
  if(!Number.isSafeInteger(expected)||expected<0||expected>5000)throw new Error('Jumlah pelanggan analisis tidak valid.');
  const points=[];
  for(let page=1;page<=Math.max(1,Math.ceil(expected/500));page++){
    if(signal?.aborted)throw signal.reason;
    const result=await load(page,500,signal);
    const p=result.pagination, items=result.scatterPoints;
    if(!Array.isArray(items)||Number(p?.totalData)!==expected||Number(p?.page)!==page||
       items.length!==Math.min(500,expected-(page-1)*500))throw new Error('Pagination titik cluster tidak konsisten; muat ulang.');
    for(const row of items){
      if(!SEGMENTS.some(m=>m.code===row.segmentCode&&m.cluster===Number(row.clusterNumber))||!['recency','frequency','monetary'].every(k=>numberValue(row[k])!==null&&Number(row[k])>=0))throw new Error('Titik cluster tidak valid.');
      points.push(row);
    }
  }
  if(points.length!==expected)throw new Error('Titik cluster belum lengkap.');
  return points;
}
export const AXES={recency:{label:'Hari sejak kunjungan terakhir',format:v=>metricText(v,1)},frequency:{label:'Jumlah kunjungan',format:v=>metricText(v,1)},monetary:{label:'Total belanja (Rp)',format:v=>new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(v)}};
export function scatterDomain(points,axis){
  const max=Math.max(0,...points.map(p=>Number(p[axis])));
  return max>0?max:1;
}
export const formatCount=value=>numberValue(value)===null?'—':numberText(value);

// Real positions within each metric's observed min/max; never a quality score.
export function rangePosition(statistics){
  const min=numberValue(statistics?.min),max=numberValue(statistics?.max),average=numberValue(statistics?.average);
  if(min===null||max===null||average===null||max<min||average<min||average>max)return null;
  if(max===min)return 50;
  return (average-min)/(max-min)*100;
}

// Keep selected-run data separate from the master strategy descriptions.
export function profileForRun(response, runId, segmentCode){
  if(!runId||String(response?.analysisRunId)!==String(runId)||!Array.isArray(response?.profiles))return null;
  return response.profiles.find(p=>p.code===segmentCode)??null;
}
