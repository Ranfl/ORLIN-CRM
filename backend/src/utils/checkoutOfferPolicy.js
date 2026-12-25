// Pure business rules, shared by approval, quote and persistence through checkout.service.
const {httpError,checkBody}=require("./account");
const {id,integer,cents,decimal}=require("./coreValidation");
const TYPES=["discount","voucher","bundling","other"];
function approvalBody(body,campaign){
  checkBody(body,["maxUsesPerCustomer","bundleItems","bundlePrice"],["maxUsesPerCustomer"]);
  const type=campaign.promotionType;
  if(!TYPES.includes(type))throw httpError(400,"Jenis promo ini tidak tersedia di kasir.");
  const maxUsesPerCustomer=integer(body.maxUsesPerCustomer,1,10000,"Batas penggunaan per pelanggan");
  let bundleItems=null,bundlePrice=null;
  if(type==="bundling"){
    if(!Array.isArray(body.bundleItems)||body.bundleItems.length<1||body.bundleItems.length>100)throw httpError(400,"Paket harus berisi 1–100 jenis layanan.");
    bundleItems=body.bundleItems.map(item=>{
      checkBody(item,["serviceId","quantity"],["serviceId","quantity"]);
      return {serviceId:id(item.serviceId),quantity:integer(item.quantity,1,1000,"Jumlah paket")};
    });
    if(new Set(bundleItems.map(i=>i.serviceId)).size!==bundleItems.length)throw httpError(400,"Layanan paket tidak boleh duplikat.");
    if(bundleItems.reduce((sum,item)=>sum+item.quantity,0)<2)throw httpError(400,"Paket minimal berisi 2 unit layanan.");
    bundlePrice=decimal(cents(body.bundlePrice));
  }else{
    if(body.bundleItems!=null||body.bundlePrice!=null)throw httpError(400,"Aturan paket hanya untuk bundling.");
    if(["discount","voucher"].includes(type)&&campaign.promotionValue==null)throw httpError(400,"Diskon dan voucher memerlukan nilai promo.");
    if(campaign.promotionValue!=null){
      const val=cents(campaign.promotionValue);
      if(val<=0n||!["percent","amount"].includes(campaign.promotionUnit)||(campaign.promotionUnit==="percent"&&val>10000n))throw httpError(400,"Nilai promo tidak valid.");
    }else if(!campaign.offerDescription?.trim())throw httpError(400,"Isi manfaat promo tanpa potongan.");
  }
  return {maxUsesPerCustomer,bundleItems,bundlePrice};
}
function discountFor(details,policy){
  const subtotal=details.reduce((sum,d)=>sum+cents(d.subtotal),0n);
  let discount=0n;
  if(policy){
    if(!TYPES.includes(policy.type))throw httpError(409,"Jenis promo tidak dapat diterapkan.");
    if(policy.type==="bundling"){
      const items=new Map(details.map(d=>[String(d.serviceId),d]));
      let packageSubtotal=0n;
      for(const item of policy.bundleItems||[]){
        const d=items.get(String(item.serviceId));
        if(!d||Number(d.quantity)<Number(item.quantity))throw httpError(400,"Layanan dan jumlah dalam paket belum lengkap.");
        packageSubtotal+=cents(d.unitPrice)*BigInt(item.quantity);
      }
      if(!policy.bundleItems?.length)throw httpError(409,"Aturan paket tidak tersedia.");
      const packagePrice=cents(policy.bundlePrice);
      if(packagePrice>packageSubtotal)throw httpError(400,"Harga paket melebihi subtotal layanan paket.");
      discount=packageSubtotal-packagePrice; // One package per redemption; excess units use regular snapshot price.
    }else if(policy.value!=null){
      const value=cents(policy.value);
      if(value<=0n)throw httpError(409,"Nilai promo tidak valid.");
      if(policy.unit==="percent"&&value<=10000n)discount=(subtotal*value+5000n)/10000n; // half-up to cents
      else if(policy.unit==="amount")discount=value;
      else throw httpError(409,"Unit promo tidak valid.");
    }else if(policy.type!=="other")throw httpError(409,"Nilai promo tidak tersedia.");
  }
  if(discount>subtotal)discount=subtotal;
  return {subtotal:decimal(subtotal),promotionDiscount:decimal(discount)};
}
function totalWithOffer(details,otherFee,policy){
  const {subtotal,promotionDiscount}=discountFor(details,policy);
  return {otherFee:decimal(cents(otherFee)),promotionDiscount,
    totalAmount:decimal(cents(subtotal)+cents(otherFee)-cents(promotionDiscount))};
}
function policyFromCampaign(c){
  return {campaignId:String(c.id),campaignName:c.campaignName,type:c.promotionType,
    value:c.promotionType==="bundling"?null:c.promotionValue??null,
    unit:c.promotionType==="bundling"?null:c.promotionUnit??null,
    description:c.offerDescription??null,
    maxUsesPerCustomer:c.checkoutOffer.maxUsesPerCustomer,
    bundleItems:c.checkoutOffer.bundleItems??null,bundlePrice:c.checkoutOffer.bundlePrice??null,
    requiresVoucherCode:c.policyVersion===2&&c.promotionType==="voucher",
    approvedAt:new Date(c.checkoutApprovedAt).toISOString()};
}
function withinOffer(c,transactionDate,now=new Date()){
  if(c.deletedAt||c.policyVersion===2&&(c.deliveryMode!=="live"||c.status!=="active"||!["discount","voucher"].includes(c.promotionType)))return false;
  if(!c.checkoutOffer||!c.checkoutApprovedAt||c.checkoutRevokedAt||["cancelled","completed"].includes(c.status)||!TYPES.includes(c.promotionType))return false;
  const start=+new Date(c.startDatetime),end=+new Date(c.endDatetime),approved=+new Date(c.checkoutApprovedAt);
  // Second precision matches persisted transaction_datetime. Never approve redemptions before approval or after expiration.
  const earliest=Math.max(start,Math.floor(approved/1000)*1000);
  return +now>=earliest&&+now<end&&+transactionDate>=earliest&&+transactionDate<end;
}
module.exports={TYPES,approvalBody,discountFor,totalWithOffer,policyFromCampaign,withinOffer};
