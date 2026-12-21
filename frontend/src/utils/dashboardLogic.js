// Dashboard components only use API-provided metrics. Ratios with a zero
// denominator are unavailable, not an invented 0% or infinite growth.
export function contribution(value,total) {
  if(value==null||total==null)return null;
  const v=Number(value),t=Number(total);
  if(!Number.isFinite(v)||!Number.isFinite(t)||v<0||t<=0||v>t)return null;
  return 100*v/t;
}
export function growth(current,previous) {
  if(current==null||previous==null)return null;
  const c=Number(current),p=Number(previous);
  if(!Number.isFinite(c)||!Number.isFinite(p)||c<0||p<=0)return null;
  return (c-p)/p*100;
}
export const percentText=value=>value==null?'—':new Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(value)+'%';
export function servicePeriod(scope,reference,period) {
  return scope==='all'?{endDate:reference}:period;
}
export function dateLabelWib(value,{weekday=false}={}) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '—';
  const date=new Date(value+'T12:00:00+07:00');
  if(!Number.isFinite(+date))return '—';
  return new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',year:'numeric',...(weekday?{weekday:'short'}:{})}).format(date);
}
export const monthLabel=month=>/^\d{4}-\d{2}$/.test(month||'')?new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',month:'long',year:'numeric'}).format(new Date(month+'-01T12:00:00+07:00')):'—';
export function campaignProgress(c) {
  // Test campaigns never represent real delivery to actual target customers.
  if(c?.deliveryMode==='simulation'){
    return {label:'Target disimulasikan',count:c.simulatedTargets,total:c.totalTargets,percent:contribution(c.simulatedTargets,c.totalTargets)};
  }
  if(c?.deliveryMode==='live'){
    return {label:'Status terkirim (log)',count:c.sentLogTargets,total:c.totalTargets,percent:contribution(c.sentLogTargets,c.totalTargets)};
  }
  return null;
}
