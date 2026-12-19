// Safe, explicit install: dry-run by default. Does not touch env, schema or other routes.
// Always make a git checkpoint first.
const fs = require('node:fs');
const path = require('node:path');
const YAML = require('yamljs');
const root = path.resolve(__dirname, '..');
const apply = process.argv.includes('--apply');
const file = rel => path.join(root, rel);
const read = rel => fs.readFileSync(file(rel), 'utf8');
function insertOnce(source, pattern, replacement, label) {
  const matches = [...source.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags+'g'))];
  if (matches.length !== 1) throw new Error(label + ': expected exactly one installation anchor; found ' + matches.length);
  return source.replace(pattern, replacement);
}
function main() {
  const changes = new Map();
  const appPath = 'src/app.js';
  const appOriginal = read(appPath);
  let app = appOriginal;
  const declaration = /const\s+publicRoutes\s*=\s*require\(["']\.\/routes\/public\.routes["']\)\s*;/;
  const mount = /app\.use\(\s*["']\/api\/public["']\s*,\s*publicRoutes\s*,?\s*\)\s*;/;
  if (!declaration.test(app)) {
    app = insertOnce(app, /^(const\s+serviceRoutes\s*=\s*require\(["']\.\/routes\/service\.routes["']\)\s*;)[ \t]*\r?$/m,
      "$1\nconst publicRoutes = require('./routes/public.routes');", 'public route import');
  }
  if (!mount.test(app)) {
    app = insertOnce(app, /app\.use\(\s*["']\/api\/services["']\s*,\s*serviceRoutes\s*,?\s*\)\s*;/,
      "$&\napp.use('/api/public', publicRoutes);", 'public route mount');
  }
  if (app !== appOriginal) changes.set(appPath, app);
  const docPath = 'docs/openapi.yaml';
  const docOriginal = read(docPath);
  let doc = docOriginal;
  const parsed = YAML.parse(doc);
  if (!parsed?.paths || typeof parsed.paths !== 'object') throw new Error('OpenAPI paths missing.');
  if (!parsed.paths['/api/public/services']) {
    const fragment = read('docs/public-catalog.openapi.fragment.yaml').trimEnd();
    doc = insertOnce(doc, /^paths:[ \t]*\r?$/m, '$&\n'+fragment, 'OpenAPI paths');
  }
  const op = YAML.parse(doc).paths['/api/public/services']?.get;
  if (!op || !Array.isArray(op.security) || op.security.length !== 0) throw new Error('Public operation needs security: [].');
  if (doc !== docOriginal) changes.set(docPath, doc);
  const contractPath = 'scripts/check-api-contract.js';
  const contractOriginal = read(contractPath);
  let contract = contractOriginal;
  if (!/\bpublic\s*:\s*["']\/api\/public["']/.test(contract)) {
    contract = insertOnce(contract, /\bservice\s*:\s*["']\/api\/services["']/,
      "$&,public:'/api/public'", 'contract mounts public');
  }
  if (contract !== contractOriginal) changes.set(contractPath, contract);
  // Validate all anchors before the first write. Preserve each file's line-ending style.
  for (const [rel, content] of changes) {
    console.log((apply ? 'UPDATE ' : 'WOULD UPDATE ') + rel);
    if (apply) {
      const src=read(rel);
      const normalized = src.includes('\r\n') ? content.replace(/\r?\n/g,'\r\n') : content;
      fs.writeFileSync(file(rel), normalized, 'utf8');
    }
  }
  if (!changes.size) console.log('Public catalog mount and OpenAPI already installed.');
  console.log(apply ? 'Installation completed; run contract check and tests.' : 'Dry run only. Run again with --apply to install.');
}
try { main(); } catch(error) { console.error('INSTALL STOPPED:',error.message); process.exitCode=1; }
