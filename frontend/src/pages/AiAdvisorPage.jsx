import React, {useState,useEffect,useRef} from 'react';
import {advisorApi as api} from '../api/intelligence.js';
import {useResource} from '../hooks/useResource.js';
import {Header,Button,IconAction,Resource,Dialog,Field,ErrorNote,useTask,input} from '../components/CoreUI.jsx';
import AdvisorAnswer from '../components/AdvisorAnswer.jsx';
import {askPayload,chatTitle} from '../utils/intelligenceLogic.js';
import {validRunId} from '../utils/analysisLogic.js';
import {showDate,numberText} from '../utils/coreLogic.js';

const suggestions=[
 {icon:'groups',label:'Prioritas pelanggan',question:'Apa segmen pelanggan yang perlu diprioritaskan berdasarkan hasil analisis terbaru?'},
 {icon:'campaign',label:'Strategi comeback',question:'Rekomendasikan strategi comeback untuk pelanggan At Risk, beserta alasannya.'},
 {icon:'edit_note',label:'Ide pesan promosi',question:'Bantu susun contoh pesan promosi WhatsApp dan email untuk pelanggan Loyal.'},
 {icon:'monitoring',label:'Evaluasi campaign',question:'Apa yang perlu diperhatikan saat mengevaluasi campaign dan hasil segmentasi?'},
];

function Spark({large=false}) {
 return <span aria-hidden="true" className={'flex shrink-0 items-center justify-center rounded-xl bg-primary-fixed/55 text-primary '+(large?'size-14':'size-9')}><span className={'material-symbols-outlined '+(large?'text-3xl':'text-xl')}>auto_awesome</span></span>;
}

function CompactPagination({pagination,page,onChange,label,disabled=false}) {
 const total=Math.max(1,Number(pagination?.totalPages)||1);
 const current=Number(pagination?.page||page);
 if(total<=1)return null;
 return <nav aria-label={label} className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
  <IconAction icon="chevron_left" title={label+' sebelumnya'} disabled={disabled||current<=1} onClick={()=>onChange(current-1)}/>
  <span className="tabular-nums whitespace-nowrap">{current} / {total}</span>
  <IconAction icon="chevron_right" title={label+' selanjutnya'} disabled={disabled||current>=total} onClick={()=>onChange(current+1)}/>
 </nav>;
}

function ChatMessage({message}) {
 const mine=message.role==='user';
 if(mine)return <article className="flex flex-col items-end gap-1.5">
  <p className="text-[11px] text-on-surface-variant">Anda{message.createdAt?' · '+showDate(message.createdAt):''}</p>
  <div className="max-w-[88%] sm:max-w-[76%] rounded-2xl rounded-tr-md bg-espresso px-4 py-3 text-sm sm:text-[15px] leading-relaxed text-white whitespace-pre-wrap wrap-anywhere">{message.message}</div>
 </article>;
 return <article className="flex items-start gap-3">
  <Spark/>
  <div className="min-w-0 flex-1 space-y-2">
   <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="font-bold text-sm">{message.role==='assistant'?'ORLINA AI':'Sistem'}</span>{message.createdAt&&<span className="text-[11px] text-on-surface-variant">{showDate(message.createdAt)}</span>}</div>
   {message.role==='assistant'?<AdvisorAnswer text={message.message}/>:<p className="text-sm whitespace-pre-wrap wrap-anywhere">{message.message}</p>}
  </div>
 </article>;
}

function Welcome({onSuggest,disabled}) {
 return <div className="flex min-h-full flex-col justify-center py-8 sm:py-12">
  <div className="mx-auto w-full max-w-2xl space-y-7">
   <div className="space-y-3">
    <Spark large/>
    <h2 className="text-2xl sm:text-3xl font-bold leading-tight">Apa yang ingin Anda analisis?</h2>
    <p className="text-sm text-on-surface-variant leading-relaxed max-w-xl">Tanyakan hasil RFM, tren transaksi, atau strategi promosi berdasarkan data ORLIN Salon.</p>
   </div>
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {suggestions.map(item=><button key={item.label} type="button" disabled={disabled} onClick={()=>onSuggest(item.question)} className="group flex items-start gap-3 text-left rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 hover:bg-surface-container-low hover:border-primary/40 transition-colors disabled:opacity-50">
     <span className="material-symbols-outlined text-primary text-xl shrink-0">{item.icon}</span>
     <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{item.label}</span><span className="block text-xs leading-relaxed text-on-surface-variant mt-1">{item.question}</span></span>
     <span aria-hidden="true" className="material-symbols-outlined text-base text-outline group-hover:text-primary">north_east</span>
    </button>)}
   </div>
  </div>
 </div>;
}

export default function AiAdvisorPage({user,onShowToast,onNavigate}) {
 const [sessionPage,setSessionPage]=useState(1),[selected,setSelected]=useState(null),[messagePage,setMessagePage]=useState(null),[draft,setDraft]=useState(''),[version,setVersion]=useState(0),[dialog,setDialog]=useState(null),[title,setTitle]=useState(''),[context,setContext]=useState(null);
 const [showHistory,setShowHistory]=useState(false),[pendingPrompt,setPendingPrompt]=useState(null);
 const task=useTask(),chatScroll=useRef(null),composer=useRef(null);
 const list=useResource(['advisor-sessions',sessionPage,version],s=>api.list({page:sessionPage,limit:12},s));
 const detail=useResource(['advisor-detail',selected,version],s=>api.detail(selected,s),{enabled:!!selected});
 const history=useResource(['advisor-messages',selected,messagePage,version],async s=>{
  const response=await api.messages(selected,{page:messagePage||1,limit:30},s);
  const last=Math.max(1,Number(response.pagination?.totalPages)||1);
  if(messagePage==null&&last>1)return api.messages(selected,{page:last,limit:30},s);
  return response;
 },{enabled:!!selected});
 const current=detail.data?.session;
 const rows=list.data?.sessions||[];
 const messages=history.data?.messages||[];
 const currentPage=history.data?.pagination?.page||1;
 const onLastPage=currentPage>=Math.max(1,Number(history.data?.pagination?.totalPages)||1);
 useEffect(()=>{
  const node=chatScroll.current;
  if(!node)return;
  if(pendingPrompt||history.status==='ready')node.scrollTop=pendingPrompt||onLastPage?node.scrollHeight:0;
  else node.scrollTop=0;
 },[selected,history.data,history.status,onLastPage,pendingPrompt]);
 function refresh(){setVersion(v=>v+1);}
 function open(id){if(task.busy)return;task.clear();setSelected(id?String(id):null);setMessagePage(null);setDraft('');setContext(null);setShowHistory(false);}
 function create(){task.run(async signal=>{const data=await api.create({},signal);if(signal.aborted)return;const id=validRunId(data?.session?.id);if(!id)throw new Error('Sesi belum dapat dimuat. Segarkan riwayat.');setSelected(id);setMessagePage(null);setDraft('');setContext(null);setSessionPage(1);setShowHistory(false);refresh();});}
 function send(e){e.preventDefault();if(!canAsk)return;task.run(async signal=>{
  const body=askPayload(draft,selected);
  setPendingPrompt(body.message);
  try{
   const result=await api.ask(body,signal);
   if(signal.aborted)return;
   const id=validRunId(result?.session?.id);
   if(!id||typeof result?.answer!=='string')throw new Error('Respons AI tidak lengkap. Segarkan riwayat sebelum mengulang.');
   setSelected(id);setMessagePage(null);setDraft('');setContext({id,...result});setSessionPage(1);refresh();
  }catch(error){if(!signal.aborted){setSessionPage(1);setMessagePage(null);refresh();}throw error;}
  finally{if(!signal.aborted)setPendingPrompt(null);}
 });}
 function manage(){task.run(async signal=>{
  if(dialog==='rename')await api.rename(selected,chatTitle(title),signal);
  else if(dialog==='delete')await api.remove(selected,signal);
  if(signal.aborted)return;
  if(dialog==='delete'){setSelected(null);setDraft('');setMessagePage(null);setContext(null);setSessionPage(1);}
  setDialog(null);refresh();onShowToast(dialog==='delete'?'Sesi dihapus.':'Judul sesi diperbarui.','check_circle');
 });}
 function suggest(question){setDraft(question);composer.current?.focus();}
 const canAsk=!task.busy&&(!selected||current&&history.status==='ready')&&!!draft.trim();
 const emptyChat=!selected||history.status==='ready'&&!messages.length;

 return <div className="space-y-5">
  <Header title="AI Advisor" description="Konsultasi promosi dan CRM. Keputusan tetap di tangan Owner.">
   <Button icon="history" className="lg:hidden inline-flex items-center justify-center gap-2 rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-4 py-2.5 text-sm font-semibold" aria-expanded={showHistory} aria-controls="advisor-history" onClick={()=>setShowHistory(v=>!v)}>Riwayat</Button>
   <Button icon="add" primary disabled={task.busy} onClick={create}>Sesi baru</Button>
  </Header>

  <div className="grid grid-cols-1 lg:grid-cols-[250px_minmax(0,1fr)] lg:h-[clamp(540px,calc(100dvh-190px),900px)] bg-surface-container-lowest border border-outline-variant/25 rounded-2xl shadow-xs overflow-hidden">
   <aside id="advisor-history" className={(showHistory?'flex':'hidden')+' lg:flex min-w-0 min-h-0 flex-col border-b lg:border-b-0 lg:border-r border-outline-variant/25 bg-surface-container-lowest'}>
    <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-outline-variant/20">
     <h2 className="font-bold text-sm">Percakapan</h2>
     <div className="flex shrink-0 items-center">
      <IconAction icon="refresh" title="Segarkan riwayat" disabled={task.busy} onClick={()=>{setMessagePage(null);refresh();}}/>
      <IconAction icon="edit_square" title="Mulai percakapan tanpa menyimpan sesi kosong" disabled={task.busy} onClick={()=>open(null)}/>
     </div>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto max-h-60 lg:max-h-none p-2.5 space-y-1">
     <Resource resource={list} empty={!rows.length} message="Belum ada sesi tersimpan.">
      {rows.map(s=><button type="button" key={s.id} disabled={task.busy} aria-pressed={String(s.id)===selected} onClick={()=>open(s.id)} className={'flex w-full items-start gap-2.5 text-left rounded-lg px-3 py-3 disabled:opacity-60 transition-colors '+(String(s.id)===selected?'bg-primary-fixed/45 text-on-surface':'hover:bg-surface-container-low text-on-surface')}>
       <span aria-hidden="true" className={'material-symbols-outlined text-lg mt-0.5 shrink-0 '+(String(s.id)===selected?'text-primary':'text-outline')}>chat_bubble_outline</span>
       <span className="min-w-0 flex-1"><span className="block text-sm font-semibold truncate">{s.title||'Sesi #'+s.id}</span><span className="block text-[11px] mt-1 truncate text-on-surface-variant">{numberText(s.totalMessages)} pesan · {showDate(s.updatedAt)}</span></span>
      </button>)}
     </Resource>
    </div>
    {Number(list.data?.pagination?.totalPages)>1&&<div className="border-t border-outline-variant/20 px-3 py-2"><CompactPagination pagination={list.data?.pagination} page={sessionPage} onChange={setSessionPage} disabled={task.busy} label="Halaman riwayat"/></div>}
   </aside>

   <section className="flex flex-col min-w-0 min-h-0 lg:h-full">
    <div className="flex shrink-0 justify-between gap-3 items-center border-b border-outline-variant/20 px-4 sm:px-6 py-3">
     <div className="flex gap-3 items-center min-w-0"><Spark/><div className="min-w-0"><h2 className="font-bold text-sm sm:text-base truncate">{current?.title||(selected?'Sesi #'+selected:'ORLINA AI')}</h2><p className="text-xs text-on-surface-variant truncate">{selected?'ORLINA AI · CRM & Promotion Advisor':'CRM & Promotion Advisor'}</p></div></div>
     {current&&<div className="flex shrink-0 items-center gap-1"><IconAction icon="edit" title="Ubah judul" disabled={task.busy} onClick={()=>{task.clear();setTitle(current.title||'');setDialog('rename');}}/><IconAction icon="delete" title="Hapus sesi" disabled={task.busy} onClick={()=>{task.clear();setDialog('delete');}}/></div>}
    </div>

    <div ref={chatScroll} className="min-h-85 max-h-[65dvh] lg:min-h-0 lg:max-h-none lg:flex-1 overflow-y-auto px-4 sm:px-8 py-5">
     <div className="mx-auto max-w-3xl min-h-full space-y-6">
      {selected&&detail.status==='error'&&<Resource resource={detail}/>}
      {selected&&history.status==='ready'&&Number(history.data?.pagination?.totalPages)>1&&<div className="border-b border-outline-variant/20 pb-2"><CompactPagination pagination={history.data?.pagination} page={currentPage} onChange={setMessagePage} disabled={task.busy} label="Halaman pesan"/></div>}
      {emptyChat&&!pendingPrompt&&<Welcome onSuggest={suggest} disabled={task.busy}/>}
      {selected&&!emptyChat&&<Resource resource={history}>{messages.map(m=><ChatMessage key={m.id} message={m}/>)}</Resource>}
      {pendingPrompt&&<><ChatMessage message={{role:'user',message:pendingPrompt}}/><div role="status" className="flex items-center gap-3"><Spark/><div className="text-sm text-on-surface-variant"><span className="font-semibold text-on-surface block">ORLINA AI</span><span className="animate-pulse motion-reduce:animate-none">Sedang menyiapkan jawaban…</span></div></div></>}
      {task.busy&&!pendingPrompt&&!dialog&&<p role="status" className="text-xs text-on-surface-variant">Memproses permintaan…</p>}
     </div>
    </div>
    {context?.id===selected&&<details className="shrink-0 border-t border-outline-variant/20 px-4 sm:px-6 py-2 text-xs text-on-surface-variant space-y-1">
     <summary className="font-semibold cursor-pointer">Data acuan jawaban terakhir</summary>
     <p>Tanggal referensi: {context.context?.referenceDate||'—'} · Dijawab: {showDate(context.generatedAt)}</p>
     {user?.role==='owner'&&<details className="mt-2"><summary className="cursor-pointer">Informasi teknis AI</summary><p>Model: {context.model||'—'} · Token: {numberText(context.usage?.totalTokens)}</p><p>Analysis ID: {context.context?.analysisRunId??'—'} · {context.context?.analysisMode||'—'}</p></details>}
     {context.context?.analysisRunId&&<button type="button" onClick={()=>onNavigate('analysis-detail',false,context.context.analysisRunId)} className="font-bold text-primary hover:underline">Lihat hasil analisis →</button>}
    </details>}
    <form onSubmit={send} className="shrink-0 border-t border-outline-variant/20 p-4 sm:px-6">
     <div className="max-w-3xl mx-auto space-y-2">
      <ErrorNote error={!dialog&&task.error}/>
      {task.error&&!dialog&&<p className="text-xs text-on-surface-variant">Jika jawaban belum muncul, periksa riwayat percakapan sebelum mengirim ulang.</p>}
      <div className="rounded-xl border border-outline-variant/40 focus-within:border-primary/65 focus-within:ring-2 focus-within:ring-primary/10 bg-surface-container-lowest">
       <label className="sr-only" htmlFor="advisor-prompt">Pertanyaan AI</label>
       <textarea ref={composer} id="advisor-prompt" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(canAsk)e.currentTarget.form.requestSubmit();}}} maxLength={2000} rows={2} disabled={task.busy} placeholder="Tanyakan sesuatu tentang CRM ORLIN…" className="w-full min-h-14 max-h-40 resize-y px-4 pt-3 pb-1 text-sm leading-relaxed bg-transparent outline-none disabled:opacity-60"/>
       <div className="flex items-center justify-between px-3 pb-2 gap-3"><span className="text-xs text-on-surface-variant tabular-nums">{draft.length}/2000</span><Button type="submit" primary icon="send" disabled={!canAsk}>{pendingPrompt?'Memproses…':'Kirim'}</Button></div>
      </div>
      <p className="text-[11px] text-on-surface-variant">Jangan masukkan kontak pelanggan atau rahasia. AI memberi saran, bukan keputusan otomatis.</p>
     </div>
    </form>
   </section>
  </div>
  {dialog&&<Dialog title={dialog==='rename'?'Ubah judul sesi':'Hapus sesi percakapan'} busy={task.busy} onClose={()=>setDialog(null)}><div className="space-y-4">{dialog==='rename'?<Field label="Judul"><input value={title} maxLength={200} className={input} onChange={e=>setTitle(e.target.value)} disabled={task.busy}/></Field>:<p className="text-sm">Hapus sesi <b>{current?.title||'#'+selected}</b> beserta seluruh percakapannya? Tindakan ini tidak dapat dibatalkan.</p>}<ErrorNote error={task.error}/><div className="flex justify-end gap-2"><Button disabled={task.busy} onClick={()=>setDialog(null)}>Batal</Button><Button primary disabled={task.busy||dialog==='rename'&&!title.trim()} onClick={manage}>{dialog==='rename'?'Simpan':'Hapus sesi'}</Button></div></div></Dialog>}
 </div>;
}
