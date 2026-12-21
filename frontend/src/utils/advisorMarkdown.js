// Small, text-only renderer model for typical CRM answers. No HTML, URLs,
// images, executable code, or third-party scripts are interpreted.
const linesOf = text => String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
const heading = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/;
const listItem = /^\s{0,3}([-+*]|\d+[.)])\s+(.+)$/;
const fence = /^\s{0,3}```([^\s`]*)\s*$/;
const rule = /^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(v=>v.trim());
const isTable = (line, next) => !!next && line.includes('|') && cells(next).length === cells(line).length &&
  cells(next).every(c=>/^:?-{3,}:?$/.test(c));

export function advisorBlocks(text) {
  const lines = linesOf(text), blocks = [];
  let i=0;
  while (i<lines.length) {
    const line=lines[i];
    if (!line.trim()) { i++; continue; }
    const code=line.match(fence);
    if (code) {
      const body=[]; i++;
      while(i<lines.length&&!/^\s{0,3}```\s*$/.test(lines[i])) body.push(lines[i++]);
      if(i<lines.length)i++;
      blocks.push({type:'code',text:body.join('\n')}); continue;
    }
    const title=line.match(heading);
    if(title){blocks.push({type:'heading',level:title[1].length,text:title[2]});i++;continue;}
    if(rule.test(line)){blocks.push({type:'rule'});i++;continue;}
    if(isTable(line,lines[i+1])){
      const headers=cells(line),rows=[];i+=2;
      while(i<lines.length&&lines[i].includes('|')&&lines[i].trim()){
        const row=cells(lines[i]);
        if(row.length!==headers.length)break;
        rows.push(row);i++;
      }
      blocks.push({type:'table',headers,rows});continue;
    }
    const item=line.match(listItem);
    if(item){
      const ordered=/^\d/.test(item[1]),items=[];
      const start=ordered?Number.parseInt(item[1],10):1;
      while(i<lines.length){
        const next=lines[i].match(listItem);
        if(!next||/^\d/.test(next[1])!==ordered)break;
        items.push(next[2]);i++;
      }
      blocks.push({type:'list',ordered,start,items});continue;
    }
    const paragraph=[line];i++;
    while(i<lines.length&&lines[i].trim()&&!heading.test(lines[i])&&!listItem.test(lines[i])&&!fence.test(lines[i])&&!rule.test(lines[i])&&!isTable(lines[i],lines[i+1])){
      paragraph.push(lines[i++]);
    }
    blocks.push({type:'paragraph',text:paragraph.join('\n')});
  }
  return blocks;
}

export function advisorInline(value) {
  const text=String(value??''), tokens=[];
  const pattern=/(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|(?<![\p{L}\p{N}_])_[^_\n]+_(?![\p{L}\p{N}_]))/gu;
  let offset=0;
  for(const match of text.matchAll(pattern)){
    if(match.index>offset)tokens.push({type:'text',text:text.slice(offset,match.index)});
    const raw=match[0];
    const type=raw.startsWith('`')?'code':raw.startsWith('**')||raw.startsWith('__')?'bold':'italic';
    const width=type==='bold'?2:1;
    tokens.push({type,text:raw.slice(width,-width)});
    offset=match.index+raw.length;
  }
  if(offset<text.length)tokens.push({type:'text',text:text.slice(offset)});
  return tokens;
}
