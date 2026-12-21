import React from 'react';
import { advisorBlocks, advisorInline } from '../utils/advisorMarkdown.js';

function Inline({text}) {
  return advisorInline(text).map((part,index)=>{
    if(part.type==='bold')return <strong key={index} className="font-bold">{part.text}</strong>;
    if(part.type==='italic')return <em key={index}>{part.text}</em>;
    if(part.type==='code')return <code key={index} className="rounded bg-surface-container-low px-1 py-0.5 font-mono text-xs wrap-anywhere">{part.text}</code>;
    return <React.Fragment key={index}>{part.text}</React.Fragment>;
  });
}

export default function AdvisorAnswer({text}) {
  return <div className="space-y-3 text-sm sm:text-[15px] leading-7 text-on-surface wrap-anywhere">
    {advisorBlocks(text).map((block,index)=>{
      switch(block.type){
        case 'heading': return <h3 key={index} className="pt-1 font-bold text-base leading-relaxed"><Inline text={block.text}/></h3>;
        case 'list': {
          const Tag=block.ordered?'ol':'ul';
          return <Tag key={index} start={block.ordered?block.start:undefined} className={(block.ordered?'list-decimal':'list-disc')+' pl-5 space-y-1 marker:text-primary'}>
            {block.items.map((item,i)=><li key={i} className="pl-1"><Inline text={item}/></li>)}
          </Tag>;
        }
        case 'table': return <div key={index} className="overflow-x-auto rounded-xl border border-outline-variant/30">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-surface-container-low"><tr>{block.headers.map((cell,i)=><th key={i} scope="col" className="px-3 py-2 font-bold"><Inline text={cell}/></th>)}</tr></thead>
            <tbody className="divide-y divide-outline-variant/20">{block.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j} className="px-3 py-2 align-top"><Inline text={cell}/></td>)}</tr>)}</tbody>
          </table>
        </div>;
        case 'code': return <pre key={index} className="overflow-x-auto rounded-xl bg-surface-container-low px-4 py-3 text-xs leading-6"><code>{block.text}</code></pre>;
        case 'rule': return <hr key={index} className="border-outline-variant/25"/>;
        default: return <p key={index} className="whitespace-pre-wrap"><Inline text={block.text}/></p>;
      }
    })}
  </div>;
}
