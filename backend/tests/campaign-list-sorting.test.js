const test=require("node:test");
const assert=require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const {Campaign,CampaignTarget,CampaignDeliveryLog,Transaction,AnalysisRun,Segment,PromotionStrategy}=require("../src/models");
const controller=require("../src/controllers/campaign.controller");
const {CAMPAIGN_FIELDS,CAMPAIGN_TARGET_FIELDS,CAMPAIGN_LOG_FIELDS,campaignListOrder,campaignTargetOrder,campaignLogOrder}=require("../src/utils/listSorting");
const sequelize=Campaign.sequelize;
async function invoke(fn,req){
  let response,status;
  const res={status(s){status=s;return this},json(r){response=r;return this}};
  await fn(req,res,e=>{throw e});
  assert.ok(response?.success);
  return {data:response.data,status};
}
test("campaign sorting validates keys/directions and preserves historical defaults",()=>{
  assert.deepEqual(campaignListOrder({}),[["created_at","DESC"],["id","DESC"]]);
  for(const fn of [campaignTargetOrder,campaignLogOrder])assert.deepEqual(fn({}),[["id","ASC"]]);
  for(const fn of [campaignListOrder,campaignTargetOrder,campaignLogOrder]){
    for(const sortBy of ["__proto__", "recipient","name; DROP TABLE customers",["status"],null])assert.throws(()=>fn({sortBy}),{status:400});
    for(const sortDirection of ["ASC","desc;SELECT 1",["asc"],null])assert.throws(()=>fn({sortDirection}),{status:400});
  }
});
test("campaign, targets and logs order all matching rows before LIMIT, with real Sequelize SQL",async t=>{
  const queries=[];
  t.mock.method(sequelize,"transaction",async fn=>fn({}));
  t.mock.method(Campaign,"findByPk",async id=>({id}));
  // findAndCountAll still executes actual model/query generation; only SQL IO is mocked.
  t.mock.method(sequelize,"query",async(sql,options)=>{
    if(options?.plain)return {count:35};
    if(sql.includes("GROUP BY")&&sql.includes("count("))return [{status:"draft",count:35}];
    queries.push(sql);return [];
  });
  const cases=[
    [controller.getCampaigns,CAMPAIGN_FIELDS,"Campaign",{status:"draft",deliveryMode:"simulation",search:"Promo"}],
    [controller.getTargets,CAMPAIGN_TARGET_FIELDS,"CampaignTarget",{}],
    [controller.getDeliveryLogs,CAMPAIGN_LOG_FIELDS,"CampaignDeliveryLog",{channel:"email",status:"failed"}]
  ];
  for(const [fn,fields,model,filters] of cases)for(const sortBy of Object.keys(fields))for(const sortDirection of ["asc","desc"]){
    const {data}=await invoke(fn,{params:{id:"7"},query:{page:"3",limit:"10",sortBy,sortDirection,...filters}});
    const sql=queries.at(-1),dir=sortDirection.toUpperCase();
    assert.match(sql,new RegExp("ORDER BY .+ "+dir+" LIMIT 20, 10;$"));
    assert.ok(sql.endsWith("`"+model+"`.`id` "+dir+" LIMIT 20, 10;"),sql);
    if(sortBy==="customerName")assert.match(sql,/ORDER BY `customer`\.`name`/);
    if(sortBy==="segment")assert.match(sql,/ORDER BY `segment`\.`segment_name`/);
    if(model==="Campaign"){assert.match(sql,/\`Campaign\`\.\`status\` = 'draft'/);assert.equal(data.statusCounts.draft,35);}
    else assert.match(sql,new RegExp("`"+model+"`\\.`campaign_id` = 7"));
    if(model==="CampaignDeliveryLog")assert.match(sql,/\`channel\` = 'email'/);
    assert.equal(data.pagination.totalData,35);
    assert.equal(data.pagination.page,3);
  }
});
test("detail usage counts completed promo transactions and distinct customers; real aggregation SQL uses mapped columns",async t=>{
  const c={id:7,deliveryMode:"simulation",whatsappEnabled:true,emailEnabled:false,status:"draft"};
  t.mock.method(Campaign,"findByPk",async()=>c);
  t.mock.method(CampaignTarget,"count",async()=>0);
  const queries=[];
  t.mock.method(sequelize,"query",async sql=>{
    queries.push(sql);
    if(sql.includes("sum("))return {sum:"20000.00"};
    if(sql.includes("DISTINCT"))return {count:1};
    return {count:2};
  });
  const {data}=await invoke(controller.getCampaignById,{params:{id:"7"}});
  assert.equal(data.campaign,c);
  assert.deepEqual(data.checkoutUsage,{redeemedTransactions:2,redeemedCustomers:1,redeemedDiscount:"20000"});
  assert.equal(queries.length,3);
  for(const sql of queries){assert.match(sql,/\`Transaction\`\.\`promo_campaign_id\` = 7/);assert.match(sql,/\`Transaction\`\.\`status\` = 'completed'/);}
  assert.ok(queries.some(s=>s.includes("DISTINCT(`customer_id`)")||s.includes("DISTINCT(`Transaction`.`customer_id`)")),queries.join("\n"));
  assert.ok(queries.some(s=>s.includes("sum(`promotion_discount`)")),queries.join("\n"));
});
test("frontend draft payload passes backend policy and creates a draft through controller/service for all supported offer types",async t=>{
  const {initialCampaign,campaignPayload}=await import("../../frontend/src/utils/marketingLogic.js");
  t.mock.method(sequelize,"transaction",async fn=>fn({}));
  t.mock.method(AnalysisRun,"findByPk",async()=>({status:"completed"}));
  t.mock.method(Segment,"findOne",async()=>({id:3}));
  t.mock.method(PromotionStrategy,"findOne",async()=>({id:4}));
  t.mock.method(Campaign,"create",async values=>({get:()=>({id:15,...values})}));
  const now=Date.now();
  for(const promotionType of ["discount","voucher","none"]){
    const form={...initialCampaign(null,{analysisRunId:7,segmentCode:"AT_RISK"},now),campaignName:"Promo uji",promotionType,promotionValue:promotionType==="none"?"":"15",offerDescription:"Ketentuan promo",whatsappEnabled:true,emailEnabled:false,whatsappMessage:"Pesan uji"};
    const body=campaignPayload(form,{run:{id:7,status:"completed"},strategies:[],now});
    const {data,status}=await invoke(controller.createCampaign,{body,user:{id:1}});
    assert.equal(status,201);assert.equal(data.campaign.id,15);
    assert.equal(data.campaign.status,"draft");assert.equal(data.campaign.promotionType,promotionType);assert.equal(data.campaign.createdBy,1);
    assert.equal(data.campaign.policyVersion,2);assert.equal(!!data.campaign.checkoutApprovedAt,promotionType!=="none");assert.equal(!!data.campaign.voucherCode,promotionType==="voucher");
    assert.equal(data.campaign.segmentId,3);assert.equal(data.campaign.promotionValue,promotionType==="none"?null:"15.00");
  }
});
test("OpenAPI documents exact sort whitelists",()=>{
  const doc=require("yamljs").load(require("node:path").join(__dirname,"../docs/openapi.yaml"));
  for(const [route,fields] of [["/api/campaigns",CAMPAIGN_FIELDS],["/api/campaigns/{id}/targets",CAMPAIGN_TARGET_FIELDS],["/api/campaigns/{id}/delivery-logs",CAMPAIGN_LOG_FIELDS]]){
    const p=doc.paths[route].get.parameters;
    assert.deepEqual(p.find(x=>x.name==="sortBy").schema.enum,Object.keys(fields));
    assert.deepEqual(p.find(x=>x.name==="sortDirection").schema.enum,["asc","desc"]);
  }
});
