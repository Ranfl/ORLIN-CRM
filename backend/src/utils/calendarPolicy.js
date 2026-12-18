const {dateOnly,formatWib,addDays,daysBetween}=require("./businessDate");
const {httpError}=require("./account");
function mondayOf(day){
  const weekday=new Date(dateOnly(day)+"T00:00:00Z").getUTCDay();
  return addDays(day,-((weekday+6)%7));
}
function weekBounds(start,today=formatWib()){
  dateOnly(start);if(mondayOf(start)!==start)throw httpError(400,"weekStart wajib hari Senin (WIB).");
  const weekEnd=addDays(start,6);
  if(weekEnd>=today)throw httpError(400,"Gunakan minggu kalender yang sudah selesai.");
  return {weekStart:start,weekEnd};
}
function resolveRange(start,end,min,max,today=formatWib(),allowFuture=false){
  if(start!==null)dateOnly(start);if(end!==null)dateOnly(end);
  // Explicit one-sided range uses the existing data bound if it intersects;
  // otherwise a single day at the supplied boundary, so an empty report is valid.
  const startDate=start||((min&&(!end||min<=end))?min:(end||today));
  const endDate=end||((max&&max>=startDate)?max:(start||today));
  dateOnly(startDate);dateOnly(endDate);
  if(endDate==="9999-12-31")throw httpError(400,"Tanggal akhir melampaui batas periode.");
  if(startDate>endDate)throw httpError(400,"startDate tidak boleh melebihi endDate.");
  if(!allowFuture&&endDate>today)throw httpError(400,"Periode transaksi tidak boleh di masa depan.");
  if(daysBetween(startDate,endDate)>3660)throw httpError(400,"Rentang laporan maksimal 10 tahun.");
  return {startDate,endDate};
}
function fillMonths(rows,start,end,zero){
  const first=new Date(dateOnly(start).slice(0,7)+"-01T00:00:00Z"),last=end.slice(0,7);
  const byMonth=new Map(rows.map(r=>[r.month,r]));
  const result=[];
  for(let d=first;d.toISOString().slice(0,7)<=last;d.setUTCMonth(d.getUTCMonth()+1)){
    const month=d.toISOString().slice(0,7);
    result.push(byMonth.get(month)||{month,...zero});
  }
  return result;
}
module.exports={mondayOf,weekBounds,resolveRange,fillMonths};
