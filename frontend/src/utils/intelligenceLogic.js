import {validRunId,isDateOnly} from './analysisLogic.js';
import {todayWib} from './coreLogic.js';
const clean=(x,max,label)=>{
 if(typeof x!=='string'||!x.trim()||x.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x))throw new Error(label+' tidak valid (maksimal '+max+' karakter).');
 return x.trim();
};
export const chatTitle=x=>clean(x,200,'Judul');
export function askPayload(message,sessionId=null){
 const body={message:clean(message,2000,'Pertanyaan')};
 if(sessionId!=null){const id=validRunId(sessionId);if(!id)throw new Error('Sesi tidak valid.');body.sessionId=id;}
 return body;
}
export function addDays(date,offset){
 if(!isDateOnly(date))throw new Error('Tanggal tidak valid.');
 const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+offset);
 return d.toISOString().slice(0,10);
}
export function lastCompletedMonday(today=todayWib()){
 const day=new Date(today+'T00:00:00Z').getUTCDay();
 return addDays(today,-((day+6)%7)-7);
}
export function weekPeriod(start,today=todayWib()){
 if(!isDateOnly(start)||new Date(start+'T00:00:00Z').getUTCDay()!==1)throw new Error('Pilih tanggal hari Senin (WIB).');
 const end=addDays(start,6);
 if(end>=today)throw new Error('Pilih minggu kalender yang sudah selesai.');
 return {weekStart:start,weekEnd:end};
}
export const NOTIFICATION_TYPES={
 weekly_new_customer:'Pelanggan baru mingguan',
 crm_dominant_segment:'CRM · Segmen dominan',
 crm_at_risk_attention:'CRM · At Risk',
 crm_top_service:'CRM · Layanan populer',
 crm_segment_change:'CRM · Perubahan proporsi',
 campaign_started:'Campaign dimulai',
 campaign_completed:'Campaign selesai',
 campaign_cancelled:'Campaign dibatalkan',
 campaign_missed:'Campaign terlewat',
 campaign_invalid:'Campaign tidak memenuhi syarat',
};
export function notificationTarget(n){
 const id=validRunId(n?.referenceId);
 if(!id)return null;
 if(n.referenceType==='analysis')return {kind:'analysis',id};
 if(n.referenceType==='campaign')return {kind:'campaign',id};
 return null;
}
export function reportQuery(form,tab,today=todayWib()){
 const query={};
 if(tab!=='segmentation'){
  const {startDate,endDate}=form;
  if(startDate&&!isDateOnly(startDate)||endDate&&!isDateOnly(endDate))throw new Error('Tanggal laporan tidak valid.');
  if(startDate&&endDate&&startDate>endDate)throw new Error('Tanggal mulai melebihi tanggal akhir.');
  if(endDate==='9999-12-31')throw new Error('Tanggal akhir melampaui batas.');
  if(tab!=='campaigns'&&[startDate,endDate].some(x=>x&&x>today))throw new Error('Periode transaksi tidak boleh di masa depan.');
  if(startDate&&endDate&&(Date.parse(endDate)-Date.parse(startDate))/86400000>3660)throw new Error('Rentang maksimal 3660 hari.');
  if(startDate)query.startDate=startDate;
  if(endDate)query.endDate=endDate;
 }
 if(['summary','segmentation'].includes(tab)&&form.analysisRunId){
  const parsed=validRunId(form.analysisRunId);if(!parsed)throw new Error('Analysis run tidak valid.');query.analysisRunId=parsed;
 }
 return query;
}
export function campaignTotals(rows){
 const keys=['totalTargets','uniqueSimulatedTargets','sent','simulated','failed','pending'];
 return Object.fromEntries(keys.map(k=>[k,rows.reduce((sum,r)=>sum+Number(r[k]??0),0)]));
}
export const periodLabel=p=>p?.startDate&&p?.endDate?p.startDate+' – '+p.endDate+' WIB':'Tidak ada periode data';
