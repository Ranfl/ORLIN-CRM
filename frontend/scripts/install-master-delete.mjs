// Targeted JSX insertion; preserves existing UI and manual styling changes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apply = process.argv.includes('--apply');
const plans = [];
try {
  for (const [page, row, kind] of [['CustomersPage.jsx','c','customer'],['ServicesPage.jsx','s','service']]) {
    const rel = 'src/pages/' + page;
    const file = path.join(root,rel);
    const old = fs.readFileSync(file,'utf8');
    if (old.includes('MasterDeleteAction')) {
      if (!old.includes('../components/MasterDeleteAction.jsx') || !new RegExp(`<MasterDeleteAction\\s+kind=["']${kind}["']\\s+record=\\{${row}\\}`).test(old))
        throw new Error(rel + ': conflicting existing MasterDeleteAction.');
      plans.push({rel,file,old,next:old});
      continue;
    }
    if (!/\bconst\s+owner\s*=/.test(old) || !/\bconst\s+refresh\s*=/.test(old) || !old.includes('onShowToast')) throw new Error(rel + ': expected owner/refresh/toast hooks not found.');
    // Insert separate owner-only action. For customers the status IconAction
    // is in its own conditional; services already use an owner-only fragment.
    const anchor = new RegExp(`onClick\\s*=\\s*\\{\\s*\\(\\s*\\)\\s*=>\\s*open\\(\\s*(["'])status\\1\\s*,\\s*${row}\\.id\\s*\\)\\s*\\}\\s*\\/\\s*>` + (kind==='customer'?'\\s*\\)?\\s*\\}':'') ,'g');
    const hits = [...old.matchAll(anchor)];
    if (hits.length !== 1) throw new Error(rel + ': expected exactly one row status action, got ' + hits.length + '. No files updated.');
    const action = `<MasterDeleteAction kind="${kind}" record={${row}} onDeleted={message => { refresh(); onShowToast(message, 'check_circle'); }} />`;
    const insertion = kind==='customer' ? '{owner && '+action+'}' : action;
    const at = hits[0].index + hits[0][0].length;
    const eol = old.includes('\r\n') ? '\r\n' : '\n';
    const next = "import MasterDeleteAction from '../components/MasterDeleteAction.jsx';"+eol+old.slice(0,at)+insertion+old.slice(at);
    plans.push({rel,file,old,next});
  }
  for (const item of plans) {
    const changed = item.old !== item.next;
    console.log((!changed?'ALREADY INSTALLED ':apply?'UPDATE ':'WOULD UPDATE ')+item.rel);
    if (apply && changed) fs.writeFileSync(item.file,item.next);
  }
  console.log(apply?'MASTER DELETE FRONTEND INSTALLED.':'Dry run only. Run again with --apply to install.');
} catch(error) { console.error('STOPPED: '+error.message); process.exitCode=1; }
