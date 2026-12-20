// Dry run by default. Update integration points without replacing app.js or the full OpenAPI file.
const fs = require('node:fs');
const path = require('node:path');
const YAML = require('yamljs');
const apply = process.argv.includes('--apply');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const edits = new Map();
function change(file, transform) {
  const original = read(file);
  const normalized = original.replace(/\r\n/g, '\n');
  const next = transform(normalized);
  if (next !== normalized) edits.set(file, original.includes('\r\n') ? next.replace(/\n/g,'\r\n') : next);
}
function replaceOnce(s, re, replacement, name) {
  const matches = [...s.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))];
  if (matches.length !== 1) throw Error(name+': anchor count '+matches.length+' (need exactly 1)');
  return s.replace(re,replacement);
}
try {
  change('src/app.js',s=>{
    if (/allowedHeaders\s*:\s*\[[^\]]*["']X-ORLIN-SESSION["']/.test(s)) return s;
    return replaceOnce(s,/allowedHeaders\s*:\s*\[[^\]]*["']X-ORLIN-CSRF["'][^\]]*\]/,match=>match.replace(/,?\s*\]$/,', "X-ORLIN-SESSION"]'),'CORS');
  });
  change('src/config/swagger.js',s=>{
    if (!/persistAuthorization\s*:\s*false/.test(s)) s=replaceOnce(s,/persistAuthorization\s*:\s*true/,'persistAuthorization: false','Swagger session persistence');
    // Set browser credentials; do not override an existing interceptor blindly.
    if (!/requestInterceptor\s*:/.test(s)) s=replaceOnce(s,/withCredentials\s*:\s*true\s*,/,match=>match+`
    requestInterceptor: (req) => {
      const target = new URL(req.url, window.location.href);
      if (target.origin !== window.location.origin) throw new Error("Only same-origin requests are allowed");
      if (!["GET", "HEAD", "OPTIONS"].includes(String(req.method || "GET").toUpperCase())) {
        req.headers = req.headers || {};
        req.headers["X-ORLIN-CSRF"] = "1";
      }
      return req;
    },`,'Swagger CSRF');
    return s;
  });
  change('docs/openapi.yaml',s=>{
    const before=YAML.parse(s);
    if(!before?.paths?.['/api/auth/login']?.post)throw Error('Login operation missing');
    if(!before.components?.securitySchemes?.tabSession) {
      s=replaceOnce(s,/    cookieAuth:\n      type: apiKey\n      name: [^\n]+\n      in: cookie/,`    tabSession:
      type: apiKey
      in: header
      name: X-ORLIN-SESSION
      description: Paste data.sessionKey from login. The corresponding HttpOnly cookie must also be present.`,'OpenAPI security scheme');
      s=s.replace(/\bcookieAuth\b/g,'tabSession');
      s=replaceOnce(s,/Cookie HttpOnly \(nama default\s*\n\s*orlin_token\); wajib login\./,'Cookie HttpOnly per halaman dan header X-ORLIN-SESSION; wajib login.','OpenAPI overview');
      s=replaceOnce(s,/description: HttpOnly session cookie; default orlin_token/,'description: HttpOnly session cookie khusus sesi dengan path /api.','OpenAPI cookie description');
      const start=s.indexOf('  /api/auth/login:\n');
      const end=s.indexOf('\n  /api/',start+1);
      if(start<0||end<0)throw Error('Login block not found');
      let login=s.slice(start,end);
      login=replaceOnce(login,/^(                    properties:\n)(                      user:)$/m,(m,prefix,user)=>prefix+'                      sessionKey:\n                        type: string\n                        pattern: "^[a-f0-9]{64}$"\n                        description: Secret selector for X-ORLIN-SESSION; never persist in browser storage.\n'+user,'Login schema');
      login=replaceOnce(login,/^(                data:\n)(                  user: [^\n]+)$/m,(m,prefix,user)=>prefix+'                  sessionKey: "0000000000000000000000000000000000000000000000000000000000000000"\n'+user,'Login example');
      s=s.slice(0,start)+login+s.slice(end);
    }
    const after=YAML.parse(s);
    const operation=after.paths['/api/auth/login'].post;
    if(after.components.securitySchemes.tabSession.name!=='X-ORLIN-SESSION'||after.security?.[0]?.tabSession===undefined||
       !Array.isArray(operation.security)||operation.security.length||
       !operation.responses['200'].content['application/json'].schema.properties.data.properties.sessionKey||
       JSON.stringify(Object.keys(after.paths).sort())!==JSON.stringify(Object.keys(before.paths).sort()))
      throw Error('OpenAPI verification failed');
    return s;
  });
  change('scripts/smoke-readonly.js',s=>{
    if(s.includes('ORLIN_SMOKE_SESSION_KEY'))return s;
    s=replaceOnce(s,/const cookie=process\.env\.ORLIN_SMOKE_COOKIE;/,'$&\nconst sessionKey=process.env.ORLIN_SMOKE_SESSION_KEY;','Smoke session key');
    s=replaceOnce(s,/if\(!cookie\|\|!cookie\.includes\("\="\)\|\|\/\[\\r\\n\]\/\.test\(cookie\)\)\{/,'if(!cookie||!cookie.includes("=")||/[\\r\\n]/.test(cookie)||!sessionKey||!/^[a-f0-9]{64}$/.test(sessionKey)){','Smoke key validation');
    s=s.replace('ORLIN_SMOKE_COOKIE belum diisi.', 'ORLIN_SMOKE_COOKIE / ORLIN_SMOKE_SESSION_KEY belum diisi.');
    return replaceOnce(s,/headers:\{Cookie:cookie,Accept:"application\/json"\}/,'headers:{Cookie:cookie,"X-ORLIN-SESSION":sessionKey,Accept:"application/json"}','Smoke header');
  });
  // All anchors/parse checks before any writes.
  for(const [file,content] of edits) {
    console.log((apply?'UPDATE ':'WOULD UPDATE ')+file);
    if(apply)fs.writeFileSync(path.join(root,file),content,'utf8');
  }
  console.log(edits.size?(apply?'Installed. Restart backend.':'Dry run only. Run again with --apply.'):'Already installed.');
} catch(error){ console.error('INSTALL STOPPED:',error.message);process.exitCode=1; }
