// ORLIN CRM: targeted Tailwind v4 canonical class cleanup.
// Default = dry run. Does not install packages, suppress diagnostics, or replace pages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.some(arg => !['--apply','--check'].includes(arg)) ||
    (args.includes('--apply') && args.includes('--check'))) {
  console.error('Usage: node scripts/clean-tailwind-warnings.mjs [--apply | --check]');
  process.exit(2);
}
const apply = args.includes('--apply');
const check = args.includes('--check');
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fixed = new Map([
  ['break-words', 'wrap-break-word'],
  ['[overflow-wrap:anywhere]', 'wrap-anywhere'],
  ['!p-0', 'p-0!'], ['!p-4', 'p-4!'],
  ['!py-3', 'py-3!'], ['!py-4', 'py-4!'], ['!w-auto', 'w-auto!'],
  ['w-[calc(100%_-_2rem)]', 'w-[calc(100%-2rem)]'],
  ['text-on-surface/[0.04]', 'text-on-surface/4'],
  ...['t','tr','r','br','b','bl','l','tl'].map(direction => [
    'bg-gradient-to-' + direction, 'bg-linear-to-' + direction
  ]),
]);

// Explicit width/height sizes, using the standard v4 spacing scale (0.25rem).
// No font-size, border-radius or other arbitrary classes are generalized.
const dimensions = [
  ['w',190], ['h',190], ['min-w',180], ['min-w',420],
  ['min-w',480], ['min-w',560], ['min-w',700], ['max-w',250],
  ['max-w',460], ['max-w',1440], ['max-h',440],
  // Identical spacing rules used in other existing frontend modules.
  ['w',540], ['w',560], ['h',520], ['max-h',220], ['max-h',460],
  ['max-h',560], ['min-h',340], ['min-h',540], ['min-h',550],
  ['min-h',565], ['max-w',390], ['max-w',430], ['max-w',940],
];

function filesIn(dir, extensions) {
  return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))
    .flatMap(entry => {
      const full = path.join(dir,entry.name);
      if (entry.isSymbolicLink()) return [];
      if (entry.isDirectory()) return filesIn(full,extensions);
      return entry.isFile() && extensions.includes(path.extname(entry.name).toLowerCase()) ? [full] : [];
    });
}

try {
  const pkg = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
  const version = pkg.devDependencies?.tailwindcss ?? pkg.dependencies?.tailwindcss ?? '';
  if (!/^[~^]?4\./.test(version)) throw Error('Script hanya untuk Tailwind CSS v4. Ditemukan: '+version);
  const src = path.join(root,'src');
  const css = filesIn(src,['.css']).map(file=>fs.readFileSync(file,'utf8')).join('\n');
  const spacingValues = [...css.matchAll(/--spacing\s*:\s*([^;{}]+);/g)].map(m=>m[1].trim());
  if (spacingValues.every(value=>/^(?:0?\.25rem|4px)$/i.test(value))) {
    for (const [utility,px] of dimensions) fixed.set(utility+'-['+px+'px]',utility+'-'+(px/4));
  } else {
    console.warn('SKIP width/height normalization: tema --spacing bukan 0.25rem/4px.');
  }
  // Respect local theme color instead of blindly replacing a literal color.
  const espresso = [...css.matchAll(/--color-espresso\s*:\s*([^;{}]+);/gi)].map(m=>m[1].trim());
  if (espresso.length && espresso.every(value=>/^#2b1810$/i.test(value))) {
    fixed.set('from-[#2B1810]','from-espresso');
    fixed.set('from-[#2b1810]','from-espresso');
  } else {
    console.warn('SKIP literal espresso color: token --color-espresso tidak cocok.');
  }

  // Match complete utility tokens, allowing ordinary responsive/state variants.
  // This avoids modifying identifiers, style properties, partial class names,
  // template expressions, or arbitrary styles that are not in the allowlist.
  const alternatives = [...fixed.keys()].sort((a,b)=>b.length-a.length).map(escapeRegExp).join('|');
  const boundaryStart = '(?<![^\\s"\'\x60])';
  const boundaryEnd = '(?=[\\s"\'\x60]|$)';
  const token = new RegExp(boundaryStart+'((?:[a-zA-Z0-9_-]+:)*?)('+alternatives+')'+boundaryEnd,'g');
  // Explicit conflict: two wrap utilities for the SAME element in one class list.
  // Keep wrap-anywhere, the intended long-text handling in report/chat cells.
  const wrapBreak='(?:break-words|wrap-break-word)';
  const wrapAnywhere='(?:wrap-anywhere|\\[overflow-wrap:anywhere\\])';
  const pair=new RegExp(boundaryStart+'(?:'+wrapBreak+'[ \\t\\r\\n]+'+wrapAnywhere+'|'+wrapAnywhere+'[ \\t\\r\\n]+'+wrapBreak+')'+boundaryEnd,'g');

  const changes = [];
  const counts = new Map();
  const addCount = (oldValue,newValue)=> {
    const name=oldValue+' -> '+newValue;
    counts.set(name,(counts.get(name)||0)+1);
  };
  for (const file of filesIn(src,['.jsx','.tsx'])) {
    const before = fs.readFileSync(file,'utf8');
    let count=0;
    const after=before.replace(pair,(match)=>{
      count++;addCount(match.replace(/\s+/g,' '),'wrap-anywhere');return 'wrap-anywhere';
    }).replace(token,(match,variant,utility)=>{
      count++;const replacement=variant+fixed.get(utility);addCount(match,replacement);return replacement;
    });
    if (after!==before) changes.push({file,after,count});
  }
  console.log(apply?'APPLY':check?'CHECK':'DRY RUN (no files changed)');
  for (const {file,count} of changes)
    console.log((apply?'UPDATE ': 'WOULD UPDATE ')+path.relative(root,file)+' ('+count+' edit'+(count===1?'':'s')+')');
  if (changes.length) {
    console.log('\nClass changes:');
    for (const [name,count] of counts) console.log('  '+count+'x '+name);
  }
  // All files have been read and planned before the first write.
  if (apply) for (const {file,after} of changes) fs.writeFileSync(file,after,'utf8');
  console.log('\n'+changes.length+' file(s), '+changes.reduce((sum,item)=>sum+item.count,0)+' edit(s).');
  if (!changes.length) console.log('No remaining matches for the cleanup allowlist.');
  else if (!apply&&!check) console.log('Review above; apply using: node scripts/clean-tailwind-warnings.mjs --apply');
  else if (apply) console.log('Done. Run npm test and npm run build, then recheck VS Code Problems.');
  if (check && changes.length) process.exitCode=1;
} catch (error) {
  console.error('STOPPED:',error.message);
  process.exitCode=1;
}
