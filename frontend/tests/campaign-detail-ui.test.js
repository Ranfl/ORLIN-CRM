import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=file=>readFileSync(new URL('../src/components/marketing/'+file,import.meta.url),'utf8');
const detail=source('CampaignDetail.jsx');
const checkout=source('CheckoutApproval.jsx');
const shared=source('MarketingShared.jsx');

test('campaign overview keeps separate dashboard-style usage KPIs and business information',()=>{
  const kpis=checkout.match(/<SummaryStrip\s+items=\{\[([\s\S]*?)\]\}/)?.[1];
  assert.ok(kpis);
  for(const field of ['redeemedTransactions','redeemedCustomers','redeemedDiscount'])
    assert.match(kpis,new RegExp('usage\\?\\.'+field));
  assert.equal([...kpis.matchAll(/icon:/g)].length,3);
  assert.match(detail,/tab\s*===\s*(['\"])overview\1\s*&&\s*\(?\s*<CheckoutApproval[^>]*>\s*<CampaignInfo/);
  assert.match(detail,/Informasi campaign/);
  assert.match(detail,/onOpenAnalysis\(c\.analysisRunId,\s*c\.segment\?\.code\)/);
  assert.match(checkout,/Persetujuan promo kasir/);
  assert.match(checkout,/grid gap-5/);
});

test('campaign status, delivery method and segment stay visible when switching all five tabs',()=>{
  assert.match(detail,/<Tabs\s+value=\{tab\}/);
  for(const key of ['overview','delivery','targets','logs','message'])
    assert.match(detail,new RegExp("\\[\\s*(['\"])"+key+"\\1\\s*,"));
  assert.match(detail,/<SegmentBadge\s+code=\{c\.segment\?\.code\}/);
  assert.match(detail,/<Status\s+value=\{c\.status\}/);
  assert.match(detail,/<ModeBadge\s+mode=\{c\.deliveryMode\}/);
});

test('provider diagnostics and internal lifecycle metadata are collapsed for Owner only',()=>{
  assert.match(detail,/<Readiness\s+resource=\{readiness\}\s+owner=\{owner\}/);
  assert.match(detail,/owner\s*&&\s*\(?\s*<details[^>]*>\s*<summary[^>]*>\s*Detail teknis riwayat\s*<\/summary>[\s\S]*?c\.lastTransitionSource[\s\S]*?c\.lastTransitionReason/);
  assert.match(shared,/owner&&<details[^>]*><summary[^>]*>Detail teknis pengiriman<\/summary>[\s\S]*?v\.reason[\s\S]*?data\.note/);
  assert.doesNotMatch(shared,/font-serif/);
});

test('approval controls keep status and business eligibility independent of message delivery',()=>{
  assert.match(checkout,/owner&&!ended&&c\.promotionType!=='cashback'/);
  assert.match(checkout,/marketingApi\.approveCheckout\(c\.id,body\)/);
  assert.match(checkout,/marketingApi\.revokeCheckout\(c\.id\)/);
  assert.match(checkout,/maxUsesPerCustomer:Number\(limit\)/);
  assert.match(checkout,/body\.bundleItems=items\.map/);
  assert.match(checkout,/body\.bundlePrice=price/);
  assert.match(checkout,/showDate\(c\.checkoutRevokedAt\)/);
  assert.doesNotMatch(checkout,/readiness|deliveryMode|targetFrozen/);
});

test('empty usage is not invented; missing customer status is shown as unknown',()=>{
  assert.match(checkout,/value:numberText\(usage\?\.redeemedTransactions\)/);
  assert.match(checkout,/value:money\(usage\?\.redeemedDiscount\)/);
  assert.match(detail,/r\.customer\s*\?\s*\(?\s*<Status\s+value=\{r\.customer\.isActive\s*\?\s*(['\"])active\1\s*:\s*(['\"])inactive\2\}\s*\/>\s*\)?\s*:\s*\(?\s*(['\"])—\3/);
  assert.match(detail,/filter\(\(\[,\s*date\]\)\s*=>\s*date\)/);
});
