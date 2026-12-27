import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {estimatedTotal,estimateCheckout,servicePriceLabel,flexiblePrice,transactionPayload} from '../src/utils/coreLogic.js';
import {validateCatalog} from '../src/utils/publicCatalogLogic.js';
const range={id:1,price:'250000.00',priceMax:'500000.00'},fixed={id:2,price:'30000',priceMax:'30000'};
test('fixed and ranged labels, default minimum, bounds, actual amount and discount',()=>{
 assert.equal(servicePriceLabel(range),'Rp 250.000 – Rp 500.000');
 assert.equal(servicePriceLabel(fixed),'Rp 30.000');assert.equal(flexiblePrice(fixed),false);
 assert.equal(estimatedTotal([{serviceId:1,quantity:1}],[range]),'250000.00');
 const items=[{serviceId:1,quantity:2,unitPrice:'350000'},{serviceId:2,quantity:1}];
 assert.equal(estimateCheckout(items,[range,fixed],null,0,{type:'discount',value:'10',unit:'percent'}).totalAmount,'657000.00');
 for(const unitPrice of ['','249999.99','500000.01'])assert.equal(estimatedTotal([{serviceId:1,quantity:1,unitPrice}],[range]),null);
});
test('keeps old snapshot and fee while allowing explicit valid correction, no new extra fee in payload',()=>{
 const original={source:'manual',status:'completed',revision:0,otherFee:'20000',items:[{serviceId:1,unitPrice:'200000'}]};
 const item={serviceId:1,quantity:1};
 assert.equal(estimatedTotal([item],[range],original),'200000.00');
 const items=[{...item,unitPrice:'400000'}];
 const estimate=estimateCheckout(items,[range],original,original.otherFee,null);
 assert.equal(estimate.totalAmount,'420000.00');
 const p=transactionPayload({customerId:1,transactionDate:'2023-01-01T12:00',items,otherFee:'50000'},original,estimate);
 assert.equal(p.items[0].unitPrice,'400000');assert.equal(p.expectedTotalAmount,'420000.00');assert.equal(p.otherFee,undefined);
});
test('catalog receives and retains range amount, rejects inverted range',()=>{
 const r={serviceName:'Smoothing',price:range.price,priceMax:range.priceMax};
 assert.equal(validateCatalog({services:[r]})[0].priceMax,range.priceMax);
 assert.throws(()=>validateCatalog({services:[{...r,priceMax:'1'}]}));
});
test('UI hides global quick actions on both pages, aligns menu left and highlights applied periods',()=>{
 const layout=readFileSync(new URL('../src/components/DashboardLayout.jsx',import.meta.url),'utf8');
 const services=readFileSync(new URL('../src/pages/ServicesPage.jsx',import.meta.url),'utf8');
 const transaction=readFileSync(new URL('../src/pages/TransaksiPage.jsx',import.meta.url),'utf8');
 assert.match(layout,/assets\/orlin\/logo\.webp/);
 assert.match(layout,/!\['customers', 'transaksi'\]\.includes\(currentPage\)/);
 assert.match(layout,/min-w-0 text-left leading-tight/);
 for(const key of ['all','month','last','year','custom'])assert.ok(services.includes('activePeriod==="'+key+'"'));
 assert.match(transaction,/unitPrice:String\(service.price\)/);
 assert.doesNotMatch(transaction,/Biaya lainnya \(Rp, opsional\)/);
});
test('dashboard and latest responsive landing show range without losing fixed-price and facility layout',()=>{
 const dashboard=readFileSync(new URL('../src/components/dashboard/DashboardPanels.jsx',import.meta.url),'utf8');
 const landing=readFileSync(new URL('../src/pages/LandingPage.jsx',import.meta.url),'utf8');
 assert.match(dashboard,/\{servicePriceLabel\(m\)\}/);
 assert.match(landing,/\{servicePriceLabel\(s\)\}/);
 assert.match(landing,/flexiblePrice\(srv\)\s*\?/);
 assert.match(landing,/– \{money\(srv.priceMax\)\}/);
 assert.match(landing,/lg:flex-row lg:items-baseline lg:gap-1/);
 assert.match(landing,/<span>\{money\(srv.price\)\}<\/span>/);
 assert.doesNotMatch(landing,/sm:inline-grid sm:w-36/);
 assert.match(landing,/sm:hidden divide-y divide-outline-variant/);
 assert.match(landing,/hidden sm:block overflow-x-auto/);
 const mobile=landing.slice(landing.indexOf('aria-label="Daftar harga layanan"'),landing.indexOf('hidden sm:block overflow-x-auto'));
 assert.match(mobile,/filteredServices\.map\(\(srv\)/);
 assert.match(mobile,/\{servicePriceLabel\(srv\)\}/);
 assert.doesNotMatch(mobile,/whitespace-nowrap/);
 assert.match(landing,/assets\/orlin\/hero-viz\.webp/);
 assert.match(landing,/styles\/facility-gallery\.css/);
});

test('browser tab favicon references the existing ORLINA logo asset',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/<link rel="icon" type="image\/webp" href="\/src\/assets\/orlin\/logo\.webp" \/>/);
});
