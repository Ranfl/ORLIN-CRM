// Targeted installer. Dry run by default; preserves the existing routes/docs.
const fs = require("node:fs");
const path = require("node:path");
const YAML = require("yamljs");
const root = path.join(__dirname, "..");
const apply = process.argv.includes("--apply");
const plans = [];
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
function plan(rel, old, next) {
  plans.push({ rel, changed: old !== next, next });
}
function patchRoute(kind, cap) {
  const rel = "src/routes/" + kind + ".routes.js";
  const old = read(rel);
  const fn = "delete" + cap + "Permanently";
  const validator = "validate" + cap + "Id";
  const existing = /router\.delete\(\s*["']\/:id\/permanent["']/;
  if (existing.test(old)) {
    if (!new RegExp(`router\\.delete\\(\\s*["']/:id/permanent["']\\s*,\\s*authorize\\(["']owner["']\\)\\s*,\\s*${validator}\\s*,\\s*${fn}`).test(old) ||
        !old.includes("../controllers/masterDeletion.controller")) {
      throw new Error(rel + ": conflicting existing permanent endpoint; inspect manually.");
    }
    return plan(rel, old, old);
  }
  if (!old.includes(validator) || !/router\.use\(authenticate\)/.test(old) ||
      !/router\.delete\(\s*["']\/:id["']\s*,\s*authorize\(["']owner["']\)/.test(old)) {
    throw new Error(rel + ": expected existing authenticated/owner routes not found.");
  }
  const end = /^module\.exports\s*=\s*router\s*;\s*$/m;
  if (!end.test(old)) throw new Error(rel + ": router export not found.");
  const eol = old.includes("\r\n") ? "\r\n" : "\n";
  const lines = [
    '// Hapus permanen - OWNER ONLY (endpoint deactivation tetap terpisah).',
    'router.delete("/:id/permanent", authorize("owner"), ' + validator + ', ' + fn + ');',
    '', 'module.exports = router;',
  ].join(eol) + eol;
  const next = 'const { ' + fn + ' } = require("../controllers/masterDeletion.controller");' + eol + old.replace(end, lines);
  plan(rel, old, next);
}
function operation(kind, label) {
  const tag = kind === "customers" ? "customers" : "services";
  const type = kind === "customers" ? "customer" : "service";
  const code = type === "customer" ? "CUS_EXAMPLE" : "SRV_EXAMPLE";
  const responses = [
    ["200", label + " dihapus permanen", {success:true,message:label+" berhasil dihapus permanen.",data:{id:"123",code,type}}],
    ["400", "ID tidak valid", {success:false,message:"ID tidak valid."}],
    ["401", "Sesi tidak valid", {success:false,message:"Invalid or expired session"}],
    ["403", "Owner only atau akses ditolak", {success:false,message:"Access forbidden"}],
    ["404", "Master tidak ditemukan", {success:false,message:label+" tidak ditemukan.",code:"MASTER_NOT_FOUND"}],
    ["409", "Master memiliki riwayat transaksi atau relasi bisnis", {success:false,message:label+" memiliki riwayat atau relasi bisnis. Data tidak dapat dihapus permanen; nonaktifkan saja.",code:"MASTER_HAS_HISTORY"}],
    ["503", "Migrasi perlindungan belum terpasang", {success:false,message:"Fitur hapus permanen belum siap. Hubungi administrator.",code:"MASTER_DELETE_UNAVAILABLE"}],
  ];
  return {
    delete: {
      tags:[tag],
      operationId:"delete_"+type+"_permanently",
      summary:"Hapus "+label.toLowerCase()+" permanen (Owner)",
      description:"Hanya untuk data tanpa riwayat bisnis, termasuk revisi transaksi. Tidak dapat dibatalkan. Berbeda dari DELETE /api/"+kind+"/{id} yang hanya menonaktifkan.",
      parameters:[{name:"id",in:"path",required:true,schema:{type:"integer",format:"int64",minimum:1,maximum:9007199254740991},example:123}],
      responses:Object.fromEntries(responses.map(([status,description,example])=>[status,{
        description,content:{"application/json":{schema:{type:"object",required:["success","message"],properties:{success:{type:"boolean"},message:{type:"string"},...(status==="200"?{data:{type:"object",required:["id","code","type"],properties:{id:{type:"string"},code:{type:"string"},type:{type:"string",enum:[type]}}}}:{code:{type:"string"}})}},example}}
      }]))
    }
  };
}
function patchDocs() {
  const rel = "docs/openapi.yaml";
  const old = read(rel);
  const doc = YAML.parse(old);
  if (!doc.paths || !doc.paths["/api/customers/{id}"]?.delete || !doc.paths["/api/services/{id}"]?.delete) throw new Error(rel + ": existing OpenAPI deactivation contract missing.");
  const missing = {};
  for (const [kind,label] of [["customers","Pelanggan"],["services","Layanan"]]) {
    const p = "/api/"+kind+"/{id}/permanent";
    if (doc.paths[p]) {
      if (doc.paths[p].delete?.operationId !== operation(kind,label).delete.operationId) throw new Error("Conflicting OpenAPI path: "+p);
    } else missing[p] = operation(kind,label);
  }
  if (!Object.keys(missing).length) return plan(rel,old,old);
  const fragment = YAML.stringify(missing, 20, 2).trimEnd().split("\n").map(x=>"  "+x).join("\n");
  const eol = old.includes("\r\n") ? "\r\n" : "\n";
  if (!/^paths:\s*$/m.test(old)) throw new Error("OpenAPI paths anchor missing.");
  const next = old.replace(/^paths:[ \t]*\r?$/m, "paths:"+eol+fragment.replace(/\n/g,eol));
  const after = YAML.parse(next);
  for (const p of Object.keys(missing)) if (!after.paths[p]?.delete?.responses["200"]?.content["application/json"].example) throw new Error("Swagger patch verification failed: "+p);
  plan(rel,old,next);
}
try {
  patchRoute("customer","Customer");
  patchRoute("service","Service");
  patchDocs();
  for (const item of plans) {
    console.log((!item.changed ? "ALREADY INSTALLED " : apply ? "UPDATE " : "WOULD UPDATE ")+item.rel);
    if (apply && item.changed) fs.writeFileSync(path.join(root,item.rel),item.next);
  }
  console.log(apply ? "MASTER DELETE BACKEND INSTALLED." : "Dry run only. Run again with --apply to install.");
} catch (error) { console.error("STOPPED: "+error.message); process.exitCode=1; }
