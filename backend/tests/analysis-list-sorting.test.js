const test = require("node:test");
const assert = require("node:assert/strict");
Object.assign(process.env,{DB_NAME:"unit_test",DB_USER:"unit_test",DB_PASSWORD:"",DB_HOST:"127.0.0.1",DB_PORT:"3306",NODE_ENV:"test"});
const {AnalysisRun,ClusterResult}=require("../src/models");
const c=require("../src/controllers/analysis.controller");
const {analysisHistoryOrder,analysisCustomerOrder,ANALYSIS_FIELDS,ANALYSIS_CUSTOMER_FIELDS}=require("../src/utils/listSorting");

test("analysis sorting defaults remain backward compatible and reject injected keys, arrays and directions",()=>{
  assert.deepEqual(analysisHistoryOrder({}),[["created_at","DESC"],["id","DESC"]]);
  assert.deepEqual(analysisCustomerOrder({}),[["rfmResult","monetary","DESC"],["id","ASC"]]);
  assert.deepEqual(analysisCustomerOrder({sortBy:"customerName",sortDirection:"asc"}),[["customer","name","ASC"],["id","ASC"]]);
  for(const fn of [analysisHistoryOrder,analysisCustomerOrder]){
    for(const sortBy of ["__proto__","name; DROP TABLE analysis_runs",["name"],null,"unknown"])assert.throws(()=>fn({sortBy}),{status:400});
    for(const sortDirection of ["ASC","desc;SELECT 1",["asc"],null])assert.throws(()=>fn({sortDirection}),{status:400});
  }
});

test("analysis history uses real Sequelize global ORDER BY before LIMIT/OFFSET for every supported column",async t=>{
  const queries=[];
  t.mock.method(AnalysisRun.sequelize,"query",async(sql,options)=>{if(options?.plain)return {count:23};queries.push(sql);return []});
  for(const sortBy of Object.keys(ANALYSIS_FIELDS))for(const sortDirection of ["asc","desc"]){
    let payload;
    await c.getAnalyses({query:{page:"2",limit:"10",sortBy,sortDirection,status:"completed",mode:"operational"}},{json:r=>payload=r},e=>{throw e});
    const sql=queries.at(-1);
    const dir=sortDirection.toUpperCase();
    assert.match(sql,new RegExp("ORDER BY .+ "+dir+", `AnalysisRun`\\.`id` "+dir+" LIMIT 10, 10;$"));
    assert.match(sql,/`AnalysisRun`\.`status` = 'completed'/);
    assert.match(sql,/`AnalysisRun`\.`analysis_mode` = 'operational'/);
    assert.equal(payload.data.pagination.totalPages,3);
  }
});

test("analysis customer ordering sorts joined numeric/text fields before pagination, preserves run and segment filters",async t=>{
  t.mock.method(AnalysisRun,"findByPk",async id=>({id,status:"completed"}));
  const queries=[];
  t.mock.method(ClusterResult.sequelize,"query",async(sql,options)=>{if(options?.plain)return {count:35};queries.push(sql);return []});
  const fields={
    customerName:"`customer`.`name`",recency:"`rfmResult`.`recency`",
    frequency:"`rfmResult`.`frequency`",monetary:"`rfmResult`.`monetary`",
    segment:"`segment`.`segment_name`",clusterNumber:"`clusterNumber`",silhouetteValue:"`silhouetteValue`",
  };
  assert.deepEqual(Object.keys(fields),Object.keys(ANALYSIS_CUSTOMER_FIELDS));
  for(const [sortBy,sqlField] of Object.entries(fields))for(const sortDirection of ["asc","desc"]){
    let payload;
    await c.getAnalysisCustomers({params:{id:"7"},query:{page:"3",limit:"10",sortBy,sortDirection,search:"Rani",segment:"AT_RISK"}},{json:r=>payload=r},e=>{throw e});
    const sql=queries.at(-1);
    assert.ok(sql.endsWith("ORDER BY "+sqlField+" "+sortDirection.toUpperCase()+", `ClusterResult`.`id` ASC LIMIT 20, 10;"),sql);
    assert.match(sql,/`ClusterResult`\.`analysis_run_id` = 7/);
    assert.match(sql,/`segment`\.`segment_code` = 'AT_RISK'/);
    assert.match(sql,/%Rani%/);
    assert.equal(payload.data.pagination.totalPages,4);
    assert.equal(payload.data.pagination.page,3);
  }
});

test("OpenAPI advertises both new sort query parameters with exact whitelists",()=>{
  const doc=require("yamljs").load(require("node:path").join(__dirname,"../docs/openapi.yaml"));
  for(const [route,keys] of [["/api/analysis",ANALYSIS_FIELDS],["/api/analysis/{id}/customers",ANALYSIS_CUSTOMER_FIELDS]]){
    const params=doc.paths[route].get.parameters;
    assert.deepEqual(params.find(p=>p.name==="sortBy").schema.enum,Object.keys(keys));
    assert.deepEqual(params.find(p=>p.name==="sortDirection").schema.enum,["asc","desc"]);
  }
});
