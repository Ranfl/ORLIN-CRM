export const numberText = value => value === null || value === undefined ? '—' : new Intl.NumberFormat('id-ID').format(value);
export const money = value => {
  if (value === null || value === undefined || value === '') return '—';
  const str = String(value);
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(str);
  if (match) {
    const integer = BigInt(match[1]).toLocaleString('id-ID');
    const cents = (match[2] || '').padEnd(2, '0');
    return 'Rp ' + integer + (cents === '00' ? '' : ',' + cents);
  }
  return Number.isFinite(Number(value)) ? 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(value)) : '—';
};
export const flexiblePrice = service => !!service && cents(service.price) !== null && cents(service.priceMax ?? service.price) !== null && cents(service.priceMax ?? service.price) > cents(service.price);
export const servicePriceLabel = service => !service ? "—" : flexiblePrice(service) ? money(service.price)+" – "+money(service.priceMax) : money(service.price);
export function wibLocal(value = new Date()) {
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const part = type => parts.find(x => x.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}`;
}
export const todayWib = () => wibLocal().slice(0, 10);
export const showDate = value => !value ? '—' : /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : wibLocal(value).replace('T', ' ').slice(0, 16) + ' WIB';
export const monthStart = (date = todayWib()) => date.slice(0, 7) + '-01';
export const editableTransaction = tx => tx?.source === 'manual' && tx?.status === 'completed';
export const active = row => row?.isActive === true || row?.isActive === 1;
export function transactionPayload(form, original = null, estimate = null) {
  const id = String(form.customerId || '');
  if (!/^[1-9]\d*$/.test(id)) throw new Error('Pilih pelanggan.');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(form.transactionDate || '')) throw new Error('Isi tanggal dan waktu kunjungan.');
  const date = form.transactionDate.length === 16 ? form.transactionDate + ':00' : form.transactionDate;
  if (date > wibLocal()) throw new Error('Tanggal transaksi tidak boleh di masa depan.');
  if (!form.items.length || form.items.length > 100) throw new Error('Transaksi harus berisi 1–100 jenis layanan.');
  const items = form.items.map(x => {
    if (!/^[1-9]\d*$/.test(String(x.serviceId)) || !/^[1-9]\d*$/.test(String(x.quantity)) || Number(x.quantity) > 1000)
      throw new Error('Pilih layanan dan quantity 1–1000 tiap item.');
    if (Object.hasOwn(x,"unitPrice") && cents(x.unitPrice)===null) throw new Error("Harga satuan tidak valid.");
    return { serviceId: String(x.serviceId), quantity: Number(x.quantity), ...(Object.hasOwn(x,"unitPrice")?{unitPrice:String(x.unitPrice)}:{}) };
  });
  if (new Set(items.map(i => i.serviceId)).size !== items.length) throw new Error('Layanan tidak boleh duplikat.');
  if (original && !editableTransaction(original)) throw new Error('Transaksi ini tidak dapat dikoreksi.');
  if (original && (original.revision == null || !Number.isSafeInteger(Number(original.revision)) || Number(original.revision) < 0)) throw new Error('Revision belum tersedia; muat ulang detail.');
  const promo=Object.hasOwn(form,'promoCampaignId')?String(form.promoCampaignId||''):undefined;
  if(promo&& !/^[1-9]\d*$/.test(promo))throw new Error('Promo tidak valid.');
  return { customerId: id, transactionDate: date + '+07:00', items,
    ...(promo!==undefined?{promoCampaignId:promo||null}:{}),
    ...(promo&&form.voucherCode?.trim()?{voucherCode:form.voucherCode.trim().toUpperCase()}:{}),
    ...(estimate ? { expectedTotalAmount: String(estimate.totalAmount) } : {}),
    ...(original ? { revision: Number(original.revision) } : {}) };
}
function cents(price) {
  const m = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(String(price));
  return m ? BigInt(m[1]) * 100n + BigInt((m[2] || '').padEnd(2, '0')) : null;
}
// Mirror the server price policy; the server independently validates and recomputes.
export function itemUnitPrice(item, services, original = null) {
  const key=String(item.serviceId);
  const service=services.find(s=>String(s.id)===key);
  const prior=original?.items?.find(i=>String(i.serviceId)===key);
  if(!service && !prior) return null;
  const min=cents(service?.price ?? prior?.unitPrice), max=cents(service?.priceMax ?? service?.price ?? prior?.unitPrice);
  const previous=prior ? cents(prior.unitPrice) : null;
  const chosen=Object.hasOwn(item,'unitPrice') ? cents(item.unitPrice) : (previous ?? min);
  if(chosen===null || min===null || max===null || max<min) return null;
  if(chosen!==previous && (chosen<min || chosen>max || (prior && min===max))) return null;
  return chosen;
}
export function estimatedTotal(items, services, original = null) {
  let total = 0n;
  for (const i of items) {
    const price = itemUnitPrice(i,services,original);
    if (price === null || !/^[1-9]\d*$/.test(String(i.quantity)) || Number(i.quantity) > 1000) return null;
    total += price * BigInt(i.quantity);
  }
  return String(total / 100n) + '.' + String(total % 100n).padStart(2, '0');
}
export function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[\s\uFEFF]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function csvText(columns, rows) {
  return '\uFEFF' + [columns.map(c => csvCell(c[0])).join(','), ...rows.map(row => columns.map(c => csvCell(c[1](row))).join(','))].join('\r\n');
}
export function downloadCsv(filename, columns, rows) {
  const url = URL.createObjectURL(new Blob([csvText(columns,rows)], {type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href=url; a.download=filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function collectPages(load, key, signal, cap = 10000) {
  let rows = [], total;
  const ids = new Set();
  for (let page = 1; ; page++) {
    if (signal?.aborted) throw signal.reason || new Error('Ekspor dibatalkan.');
    const result = await load(page, 100, signal);
    const current = result?.[key], p = result?.pagination;
    if (!Array.isArray(current) || !p || !Number.isSafeInteger(Number(p.totalData))) throw new Error('Respons pagination tidak valid.');
    if (total === undefined) {
      total = Number(p.totalData);
      if (total < 0) throw new Error('Respons pagination tidak valid.');
      if (total > cap) throw new Error('Data terlalu banyak untuk satu ekspor. Persempit filter (maksimal ' + cap + ' baris).');
    }
    if (Number(p.totalData) !== total) throw new Error('Data berubah ketika ekspor. Coba lagi.');
    for (const row of current) {
      if (ids.has(String(row.id))) throw new Error('Data berubah ketika ekspor. Coba lagi.');
      ids.add(String(row.id)); rows.push(row);
    }
    if (rows.length === total) return rows;
    if (!current.length || rows.length > total || page >= Math.max(1, Number(p.totalPages))) throw new Error('Data ekspor tidak lengkap.');
  }
}

export function estimateCheckout(items,services,original,feeInput,policy){
  const subtotalText=estimatedTotal(items,services,original);
  if(subtotalText===null)return null;
  const subtotal=cents(subtotalText),fee=cents(feeInput||'0');
  if(subtotal===null||fee===null)throw new Error('Biaya lainnya atau subtotal tidak valid.');
  let discount=0n;
  if(policy&&!["discount","voucher","bundling","other"].includes(policy.type))throw new Error("Jenis promo tidak valid.");
  if(policy?.type==='bundling'){
    let packageSubtotal=0n;
    for(const i of policy.bundleItems||[]){
      const row=items.find(x=>String(x.serviceId)===String(i.serviceId));
      if(!row||Number(row.quantity)<Number(i.quantity))throw new Error('Lengkapi layanan dan jumlah pada paket.');
      const price=itemUnitPrice(row,services,original);if(price===null)throw new Error('Harga paket belum tersedia.');
      packageSubtotal+=price*BigInt(i.quantity);
    }
    if(!policy.bundleItems?.length)throw new Error("Aturan paket belum tersedia.");
    const packagePrice=cents(policy.bundlePrice);
    if(packagePrice===null||packagePrice>packageSubtotal)throw new Error('Harga paket melebihi subtotal paket.');
    discount=packageSubtotal-packagePrice;
  }else if(policy?.value!=null){
    const value=cents(policy.value);
    if(value===null||value<=0n||!['percent','amount'].includes(policy.unit)||(policy.unit==='percent'&&value>10000n))throw new Error('Nilai promo tidak valid.');
    discount=policy.unit==='percent'?(subtotal*value+5000n)/10000n:value;
  }else if(policy&&policy.type!=='other')throw new Error('Nilai promo belum tersedia.');
  if(discount>subtotal)discount=subtotal;
  const dec=x=>String(x/100n)+'.'+String(x%100n).padStart(2,'0');
  const total=subtotal+fee-discount;
  if(total>999999999999999n)throw new Error('Total melebihi kapasitas nominal transaksi.');
  return {subtotal:dec(subtotal),otherFee:dec(fee),promotionDiscount:dec(discount),totalAmount:dec(total)};
}

// Presentation only. Internal API storage remains digits-only for delivery compatibility.
export function whatsappDisplay(value) {
  if (value==null || String(value).trim()==='') return '';
  const raw=String(value).trim();
  if (!/^\+?[\d ()-]+$/.test(raw)) return raw;
  let digits=raw.replace(/\D/g,'');
  if (!raw.startsWith('+') && digits.startsWith('0')) digits='62'+digits.slice(1);
  return /^[1-9]\d{7,14}$/.test(digits)?'+'+digits:raw;
}
