// Category labels are display groupings derived from master service names,
// not an extra database field. Unknown names stay visible in Layanan Lainnya.
export const CATEGORIES = [
  {id:'hair', label:'Perawatan Rambut & Styling', icon:'content_cut', description:'Potong dan perawatan rambut serta penataan rambut.'},
  {id:'chemical', label:'Chemical & Smoothing', icon:'auto_fix_high', description:'Pelurusan, pengeritingan dan pewarnaan rambut.'},
  {id:'facial', label:'Wajah & Estetika', icon:'spa', description:'Perawatan wajah dan layanan estetika.'},
  {id:'bridal', label:'Special Event & Bridal', icon:'diamond', description:'Tata rias dan penataan rambut untuk acara.'},
  {id:'other', label:'Layanan Lainnya', icon:'spa', description:'Pilihan layanan lain dari katalog salon.'},
];
export function categoryForName(name) {
  const text=name.toLowerCase();
  if (/pengantin|bridal|make[ -]?up|rias|hair[ -]?do|sanggul|wisuda/.test(text)) return 'bridal';
  if (/smoothing|smoting|rebonding|keratin|keriting|perming|cat[ -]?rambut|warna|color|bleach|toning|highlight/.test(text)) return 'chemical';
  if (/facial|wajah|alis|eyelash|lash|lulur|manicure|pedicure|wax|nail/.test(text)) return 'facial';
  if (/rambut|hair|blow|keramas|kramas|catok|creambath|cream[ -]?bath|potong|kepang|gunting/.test(text)) return 'hair';
  return 'other';
}
export function validateCatalog(data) {
  if (!Array.isArray(data?.services)) throw new Error('Respons katalog tidak valid.');
  const names = new Set();
  return data.services.map(item => {
    if (typeof item?.serviceName !== 'string' || !item.serviceName.trim() ||
        typeof item.price !== 'string' || !/^\d{1,13}(\.\d{1,2})?$/.test(item.price) ||
        names.has(item.serviceName)) throw new Error('Data katalog tidak valid.');
    const priceMax=item.priceMax ?? item.price;
    if(typeof priceMax !== "string" || !/^\d{1,13}(\.\d{1,2})?$/.test(priceMax) || cents(priceMax)<cents(item.price)) throw new Error("Rentang harga katalog tidak valid.");
    names.add(item.serviceName);
    return { serviceName:item.serviceName,price:item.price,priceMax,cat:categoryForName(item.serviceName) };
  });
}
export const filterCatalog = (services, category) => category === 'all' ? services : services.filter(s=>s.cat===category);
const cents = price => {
  const [whole,fraction='']=price.split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
};
export function categorySummary(services,id) {
  const rows=filterCatalog(services,id);
  const lowest=rows.reduce((best,row)=>!best||cents(row.price)<cents(best.price)?row:best,null);
  return {count:rows.length,lowest:lowest?.price??null};
}
export function featuredServices(services) {
  // Not asserted to be popular / on discount: only available master entries.
  if(!services.length) return [];
  const first=services[0];
  const second=services.find(s=>s.cat!==first.cat)||services[1];
  return second?[first,second]:[first];
}
