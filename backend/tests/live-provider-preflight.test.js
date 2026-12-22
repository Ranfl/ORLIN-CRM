const test=require("node:test"),assert=require("node:assert/strict");
const {checkFonnte,checkBrevo,listBrevoFolders,checkLocal}=require("../scripts/check-live-providers");
const env={CRM_SCHEDULER_ENABLED:"true",CRM_LIVE_DELIVERY_ENABLED:"false",FONNTE_TOKEN:"synthetic",FONNTE_DEVICE_NUMBER:"6281234567890",FONNTE_WEBHOOK_SECRET:"a".repeat(64),BREVO_API_KEY:"synthetic",BREVO_FOLDER_ID:"42",BREVO_SENDER_EMAIL:"sender@example.test",BREVO_SENDER_NAME:"ORLIN",BREVO_WEBHOOK_SECRET:"b".repeat(64)};
test("Fonnte preflight calls only device profile and validates connected matching device",async()=>{
 const http={post:async(url,body,opts)=>{
  assert.equal(url,"https://api.fonnte.com/device");assert.equal(body,null);assert.equal(opts.headers.Authorization,env.FONNTE_TOKEN);
  return {status:200,data:{status:true,device:"6281234567890",device_status:"connect",quota:"20"}};
 }};
 const result=await checkFonnte({env,http});
 assert.ok(result.every(x=>x.ok));
});
test("Fonnte preflight rejects mismatch, disconnected state and empty quota",async()=>{
 const http={post:async()=>({status:200,data:{status:true,device:"6281234567891",device_status:"disconnect",quota:"0"}})};
 assert.deepEqual((await checkFonnte({env,http})).map(x=>x.ok),[false,false,false]);
});
test("Brevo preflight reads only senders and chosen folder",async()=>{
 const calls=[];
 const http={get:async(url,opts)=>{
  calls.push(url);assert.equal(opts.headers["api-key"],env.BREVO_API_KEY);
  if(url.endsWith("/senders"))return {status:200,data:{senders:[{active:true,email:env.BREVO_SENDER_EMAIL}]}};
  if(url.endsWith("/folders/42"))return {status:200,data:{id:42,name:"ORLIN"}};
  throw Error("Unexpected request");
 }};
 assert.ok((await checkBrevo({env,http})).every(x=>x.ok));
 assert.deepEqual(calls,["https://api.brevo.com/v3/senders","https://api.brevo.com/v3/contacts/folders/42"]);
});
test("Brevo incomplete sender or missing folder fails, provider error payload never surfaced",async()=>{
 const result=await checkBrevo({env:{...env,BREVO_FOLDER_ID:""},http:{get:async()=>({status:403,data:{private:"SECRET"}})}});
 assert.ok(result.every(x=>!x.ok));assert.doesNotMatch(JSON.stringify(result),/SECRET|synthetic/);
});
test("folder discovery reads only folder IDs and names",async()=>{
 const http={get:async url=>{assert.match(url,/\/contacts\/folders\?limit=50&offset=0$/);return {status:200,data:{count:1,folders:[{id:42,name:"ORLIN CRM",totalSubscribers:200}]}};}};
 assert.deepEqual(await listBrevoFolders({env,http}),{ok:true,folders:[{id:"42",name:"ORLIN CRM"}]});
});
test("setup requires scheduler, two distinct secrets and live gate off",()=>{
 assert.ok(checkLocal(env,"--all").every(x=>x.ok));
 assert.ok(checkLocal({...env,CRM_LIVE_DELIVERY_ENABLED:"true"},"--all").some(x=>!x.ok));
 assert.ok(checkLocal({...env,BREVO_WEBHOOK_SECRET:env.FONNTE_WEBHOOK_SECRET},"--all").some(x=>!x.ok));
});
