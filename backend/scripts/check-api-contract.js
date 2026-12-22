// Standalone static contract check. Uses synthetic settings only; makes NO DB/provider request.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),YAML=require("yamljs");
process.env.JWT_SECRET="contract-check-only-not-a-real-password-"+ "x".repeat(32);
process.env.DB_NAME="contract_check";process.env.DB_USER="contract_check";process.env.DB_HOST="127.0.0.1";process.env.DB_PORT="3306";
process.env.JWT_EXPIRES_IN="8h";process.env.NODE_ENV="test";
const mounts={health:"/api",auth:"/api/auth",user:"/api/users",customer:"/api/customers",service:"/api/services",public:'/api/public',transaction:"/api/transactions",analysis:"/api/analysis",promotion:"/api/promotion-strategies",campaign:"/api/campaigns",notification:"/api/notifications",crmInsight:"/api/crm-insights",dashboard:"/api/dashboard",report:"/api/reports",aiAdvisor:"/api/ai-advisor",emailTest:"/api/email-test",whatsapp:"/api/whatsapp",deliveryWebhook:"/api/delivery-webhooks"};
const routes=[];
for(const [name,prefix] of Object.entries(mounts)){
  const routeModule = require("../src/routes/" + name + ".routes");

  const r = [routeModule, routeModule?.router, routeModule?.default].find(
    (item) => Array.isArray(item?.stack),
  );

  if (!r) {
    throw new Error(
      `Invalid router export: ${name}.routes.js. ` +
        `Exported keys: ${Object.keys(routeModule || {}).join(", ")}`,
    );
  }

  console.log(`[CHECK] ${name}.routes.js`);
  for(const layer of r.stack.filter(x=>x.route)){
    const p=prefix+(layer.route.path==="/"?"":layer.route.path.replace(/:([A-Za-z0-9_]+)/g,"{$1}"));
    for(const method of Object.keys(layer.route.methods))routes.push(method.toUpperCase()+" "+p);
  }
}
if(process.argv.includes("--list")){console.log(routes.sort().join("\n"));process.exit(0);}
const doc=YAML.load(path.join(__dirname,"../docs/openapi.yaml"));
const ops=[];
for(const [p,methods] of Object.entries(doc.paths)){
  for(const [method,o] of Object.entries(methods)){
    if(!["get","post","put","patch","delete"].includes(method))continue;
    const key=method.toUpperCase()+" "+p;ops.push(key);
    const codes=Object.keys(o.responses);
    assert(codes.some(c=>/^2/.test(c)||c==="503"||c==="403"),key+" missing response");
    for(const [code,r] of Object.entries(o.responses)){
      assert(r.content?.["application/json"]?.example,key+" "+code+" missing JSON example");
    }
    if(o.requestBody)assert(o.requestBody.content["application/json"].example,key+" missing body example");
    const params=[...(methods.parameters||[]),...(o.parameters||[])];
    for(const m of p.matchAll(/\{([^}]+)\}/g)) assert(params.some(x=>x.in==="path"&&x.required&&x.name===m[1]),key+" missing path parameter");
  }
}
assert.deepEqual(ops.sort(),routes.sort(),"Routes/OpenAPI mismatch");
console.log("API CONTRACT OK — "+routes.length+" operations, no network calls.");
