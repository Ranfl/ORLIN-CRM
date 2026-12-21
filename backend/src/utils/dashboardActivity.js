const {addDays,dateOnly}=require("./businessDate");
function moneyCents(value) {
  const match=/^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if(!match) throw new Error("Invalid dashboard amount");
  return BigInt(match[1])*100n+BigInt((match[2]||"").padEnd(2,"0"));
}
function decimal(value){return String(value/100n)+"."+String(value%100n).padStart(2,"0");}
function weeklyActivity(rows,referenceDate){
  dateOnly(referenceDate);
  const byDate=new Map(rows.map(row=>[row.date,row]));
  const days=Array.from({length:14},(_,index)=>{
    const date=addDays(referenceDate,index-13);
    const r=byDate.get(date);
    const transactions=Number(r?.transactions??0);
    if(!Number.isSafeInteger(transactions)||transactions<0)throw new Error("Invalid dashboard transaction count");
    return {date,transactions,revenue:decimal(moneyCents(r?.revenue??0))};
  });
  const summarize=selected=>({
    startDate:selected[0].date,endDate:selected.at(-1).date,
    transactions:selected.reduce((sum,row)=>sum+row.transactions,0),
    revenue:decimal(selected.reduce((sum,row)=>sum+moneyCents(row.revenue),0n)),
  });
  return {days:days.slice(7),current:summarize(days.slice(7)),previous:summarize(days.slice(0,7))};
}
module.exports={weeklyActivity};
