// View-only helpers. All authoritative monetary and offer calculations remain
// in the checkout service.
export function normalizeLocalTime(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? value+':00' : value;
}

export function checkoutChoices(offers, original, sameOriginal) {
  const list=(offers||[]).map(offer=>({...offer,campaignId:String(offer.campaignId)}));
  if(!sameOriginal||!original?.promotionSnapshot||original.promoCampaignId==null)return list;
  const id=String(original.promoCampaignId);
  // A retained original offer is always priced from the immutable snapshot.
  // A current campaign offer with the same ID must not override that snapshot.
  return [{...original.promotionSnapshot,campaignId:id},...list.filter(p=>p.campaignId!==id)];
}

export const sourceLabel=source=>source==='historical_import'?'Data lama (impor)':source==='manual'?'Dicatat di sistem':'—';

export function serviceValueShares(rows=[],total) {
  const gross=Number(total);
  if(!Number.isFinite(gross)||gross<=0)return [];
  const positive=rows.filter(row=>Number.isFinite(Number(row.revenue))&&Number(row.revenue)>0).slice(0,5)
    .map(row=>({key:'service-'+row.id,name:row.serviceName,value:Number(row.revenue)}));
  const sum=positive.reduce((n,row)=>n+row.value,0);
  // Reject inconsistent aggregate rather than displaying over 100%.
  if(sum>gross+Math.max(0.01,gross*Number.EPSILON*8))return [];
  const other=Math.max(0,gross-sum);
  if(other>Math.max(0.005,gross*Number.EPSILON*8))positive.push({key:'others',name:'Layanan lainnya',value:other});
  let offset=0;
  return positive.map(row=>{
    const percent=Math.min(100-offset,100*row.value/gross);
    const result={...row,percent,offset};
    offset+=percent;
    return result;
  });
}

// Dates are calendar days in WIB, provided by todayWib() at the call site.
// UTC is used only for date-only arithmetic, independent of browser timezone.
export const TRANSACTION_PERIODS = [
  ['all', 'Semua waktu'],
  ['month', 'Bulan ini'],
  ['previousMonth', 'Bulan lalu'],
  ['year', 'Tahun ini'],
  ['custom', 'Kustom'],
];

export function transactionPeriod(preset, today) {
  switch (preset) {
    case 'all':
      return { startDate: '', endDate: '' };
    case 'month':
      return { startDate: today.slice(0,7)+'-01', endDate: today };
    case 'previousMonth': {
      const lastDay = new Date(today.slice(0,7)+'-01T00:00:00Z');
      lastDay.setUTCDate(0);
      const endDate = lastDay.toISOString().slice(0,10);
      return { startDate: endDate.slice(0,7)+'-01', endDate };
    }
    case 'year':
      return { startDate: today.slice(0,4)+'-01-01', endDate: today };
    default:
      throw new Error('Pilihan periode tidak valid.');
  }
}

export function transactionPeriodError(range, today) {
  const { startDate, endDate } = range;
  if (!startDate && !endDate) return 'Pilih tanggal mulai atau sampai.';
  for (const day of [startDate, endDate].filter(Boolean)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < '1000-01-01') return 'Tanggal tidak valid.';
    const parsed = new Date(day+'T00:00:00Z');
    if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0,10)!==day) return 'Tanggal tidak valid.';
    if (day > today) return 'Tanggal tidak boleh melebihi hari ini.';
  }
  if (startDate && endDate && startDate > endDate) return 'Tanggal mulai tidak boleh setelah tanggal akhir.';
  if (startDate && endDate && (Date.parse(endDate)-Date.parse(startDate))/86400000 > 3660) return 'Rentang laporan maksimal 10 tahun.';
  return '';
}
