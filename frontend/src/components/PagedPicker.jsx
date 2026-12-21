import React,{useEffect,useId,useRef,useState} from 'react';
import {useDebounced} from '../hooks/useResource.js';
import {usePagedPicker} from '../hooks/usePagedPicker.js';
import {filterPickerRows,pickerId,pickerQuery,pickerSelection} from '../utils/pagedPicker.js';
import {IconAction,input} from './CoreUI.jsx';

// Expand in flow rather than portaling outside the form or native dialog.
// This keeps mobile layouts and dialog scrolling simple.
export default function PagedPicker({
  label,value,selected,onChange,placeholder='Pilih data',emptyLabel=null,
  searchPlaceholder='Cari data...',disabled=false,scope,fetchPage,rowsKey,
  getLabel,serverSearch=false,limit=20,
}) {
  const id=useId(),root=useRef(null),trigger=useRef(null),searchRef=useRef(null),optionList=useRef(null);
  const [open,setOpen]=useState(false),[search,setSearch]=useState(''),[remembered,setRemembered]=useState(null);
  const term=pickerQuery(useDebounced(search,250));
  const waiting=serverSearch&&pickerQuery(search)!==term;
  const data=usePagedPicker({scope,query:serverSearch?term:'',fetchPage,rowsKey,limit});
  const visible=waiting?[]:serverSearch?data.rows:filterPickerRows(data.rows,search,getLabel);
  const current=pickerSelection(value,data.rows,selected,remembered);
  const selectedText=current?getLabel(current):value?'#'+value:emptyLabel||placeholder;
  const expanded=open&&!disabled;

  function close(focus=false){
    setOpen(false);setSearch('');
    if(focus)trigger.current?.focus();
  }
  useEffect(()=>{
    if(disabled){setOpen(false);setSearch('');}
  },[disabled]);
  useEffect(()=>{
    if(!expanded)return;
    searchRef.current?.focus();
    const outside=e=>{if(root.current&&!root.current.contains(e.target)){setOpen(false);setSearch('');}};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[expanded]);

  // Analysis list has no server-side search; continue through pages only while
  // a debounced search is active and the panel is visible. No false "not found"
  // until all pages have been inspected. Scroll also fetches unfiltered pages.
  useEffect(()=>{
    if(expanded&&!serverSearch&&term&&term===pickerQuery(search)&&data.hasMore&&!data.pending&&!data.error)data.loadMore();
  },[expanded,serverSearch,term,search,data.hasMore,data.pending,data.error,data.loadMore,data.page]);

  function choose(row){
    if(disabled)return;
    if(row)setRemembered(row);
    onChange(row);
    close(true);
  }
  function moveFocus(event){
    if(event.key==='Escape'){
      if(expanded){event.preventDefault();event.stopPropagation();close(true);}
      return;
    }
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
    const options=[...optionList.current?.querySelectorAll('button[data-picker-option]:not(:disabled)')||[]];
    if(!options.length)return;
    event.preventDefault();
    const index=options.indexOf(document.activeElement);
    const next=event.key==='ArrowDown'?Math.min(options.length-1,index+1):index<0?options.length-1:index-1;
    if(next<0)searchRef.current?.focus();else options[next]?.focus();
  }
  function onScroll(e){
    const el=e.currentTarget;
    if(el.scrollHeight-el.scrollTop-el.clientHeight<56&&!waiting&&!data.error&&data.hasMore&&!data.pending)data.loadMore();
  }
  const loading=waiting||data.pending;
  const scanning=!serverSearch&&!!term&&data.hasMore&&!data.error;
  return <div ref={root} className="space-y-2 min-w-0" onKeyDown={moveFocus} onBlur={e=>{if(e.relatedTarget&&!root.current?.contains(e.relatedTarget)){setOpen(false);setSearch('');}}}>
    <span id={id+'-label'} className="block text-xs font-bold text-on-surface-variant">{label}</span>
    <div className="flex items-center gap-2">
      <button ref={trigger} type="button" disabled={disabled} aria-labelledby={id+'-label '+id+'-selection'} aria-expanded={expanded} aria-controls={id+'-panel'}
       className={input+' flex min-w-0 flex-1 items-center justify-between gap-2 text-left disabled:opacity-50'}
       onClick={()=>expanded?close():setOpen(true)}>
        <span id={id+'-selection'} className={'min-w-0 truncate '+(!value?'text-on-surface-variant':'')}>{selectedText}</span>
        <span aria-hidden="true" className="material-symbols-outlined shrink-0 text-outline">{expanded?'expand_less':'expand_more'}</span>
      </button>
      <IconAction icon="refresh" title="Muat ulang pilihan" disabled={disabled||data.pending} onClick={data.reload}/>
    </div>
    {expanded&&<div id={id+'-panel'} className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-xs overflow-hidden">
      <div className="p-2.5 border-b border-outline-variant/20">
        <div className="flex items-center gap-2 rounded-lg border border-outline-variant/30 bg-surface-container-low px-3 py-2">
          <span aria-hidden="true" className="material-symbols-outlined text-outline text-lg">search</span>
          <input ref={searchRef} aria-label={searchPlaceholder} placeholder={searchPlaceholder} value={search} onChange={e=>setSearch(e.target.value)} maxLength={150} className="w-full min-w-0 bg-transparent text-sm outline-none" onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();}}}/>
        </div>
      </div>
      <div ref={optionList} className="max-h-60 overflow-y-auto overscroll-contain p-1.5 space-y-0.5" onScroll={onScroll} role="group" aria-label={label+' tersedia'}>
        {emptyLabel!==null&&<button data-picker-option type="button" aria-pressed={!value} onClick={()=>choose(null)} className={'w-full rounded-lg px-3 py-2.5 text-left text-sm '+(!value?'bg-primary-fixed/45 font-semibold text-primary':'hover:bg-surface-container-low')}>{emptyLabel}</button>}
        {visible.map(row=><button data-picker-option type="button" key={pickerId(row)} aria-pressed={String(value??'')===pickerId(row)} onClick={()=>choose(row)}
          className={'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm '+(String(value??'')===pickerId(row)?'bg-primary-fixed/45 font-semibold text-primary':'hover:bg-surface-container-low')}>
          <span className="min-w-0 wrap-anywhere">{getLabel(row)}</span>
          {String(value??'')===pickerId(row)&&<span aria-hidden="true" className="material-symbols-outlined text-lg shrink-0">check</span>}
        </button>)}
        {loading&&<p role="status" className="p-3 text-xs text-on-surface-variant text-center">{search?'Mencari data…':'Memuat data…'}</p>}
        {!loading&&!scanning&&!data.error&&!visible.length&&<p className="p-3 text-xs text-on-surface-variant text-center">Tidak ada data yang sesuai.</p>}
        {data.error&&!waiting&&<div role="alert" className="p-3 text-xs text-red-800 bg-red-50 rounded-lg space-y-2"><p>{data.error?.message||'Gagal memuat pilihan.'}</p><button type="button" onClick={data.loadMore} className="font-semibold underline">Coba lagi</button></div>}
        {data.hasMore&&!loading&&!data.error&&<button type="button" onClick={data.loadMore} className="w-full rounded-lg py-2.5 text-xs text-primary font-semibold hover:bg-surface-container-low">Muat lebih banyak</button>}
      </div>
    </div>}
    {!expanded&&data.error&&<p role="alert" className="text-xs text-red-800">{data.error.message||'Gagal memuat pilihan.'} Gunakan Muat ulang.</p>}
  </div>;
}
