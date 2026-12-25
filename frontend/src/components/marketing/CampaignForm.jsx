import React,{useEffect,useState} from 'react';
import {wibLocal} from '../../utils/coreLogic.js';
import {marketingApi} from '../../api/marketing.js';
import {useResource} from '../../hooks/useResource.js';
import {Button,Dialog,Field,ErrorNote,Resource,input,useTask} from '../CoreUI.jsx';
import {RunPicker,useMarketingRun} from './MarketingShared.jsx';
import {SEGMENTS,formatCount,validRunId} from '../../utils/analysisLogic.js';
import {initialCampaign,campaignPayload,strategyDraft} from '../../utils/marketingLogic.js';

import {compressCampaignPhoto} from '../../utils/campaignImage.js';

export default function CampaignForm({campaign,intent,onClose,onSaved}){
  const [form,setForm]=useState(()=>{const initial=initialCampaign(campaign,intent);const suggestion=!campaign&&intent?.strategyId?strategyDraft(initial.segmentCode,true):null;if(!suggestion)return initial;const {goal,...draft}=suggestion;return {...initial,...draft};});
  const [photoPreview,setPhotoPreview]=useState(campaign?.emailImageKey?'/api/public/campaign-images/'+campaign.emailImageKey:null);
  const [photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState(null);
  const [followNow,setFollowNow]=useState(!campaign);
  const [clock,setClock]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const minStart=wibLocal(clock).slice(0,16);
  const selectedStart=followNow?minStart:form.startDatetime;
  const change=(key,value)=>{
    task.clear();
    if(key==='startDatetime')setFollowNow(false);
    setForm(f=>{
      const textKeys=['campaignName','emailSubject','emailBody','whatsappMessage'];
      const suggestion=key==='promotionStrategyId'&&value?strategyDraft(f.segmentCode,f.promotionType!=='none'):null;
      const fields=suggestion?Object.fromEntries(textKeys.filter(k=>!f[k].trim()).map(k=>[k,suggestion[k]])):{};
      // Switching promo/information updates generated template text only;
      // keep custom copy intact, and never carry structured discount values to info mode.
      if(key==='promotionType'&&f.promotionStrategyId&&(value==='none')!==(f.promotionType==='none')){
        const prev=strategyDraft(f.segmentCode,f.promotionType!=='none'),next=strategyDraft(f.segmentCode,value!=='none');
        if(prev&&next)for(const k of textKeys)if(!f[k].trim()||f[k]===prev[k])fields[k]=next[k];
      }
      return {...f,...fields,[key]:value,...(key==='segmentCode'?{promotionStrategyId:''}:{}),
        ...(key==='promotionType'&&value==='none'?{promotionValue:'',offerDescription:''}:{}),
        ...(key==='emailEnabled'&&!value?{emailImage:null}:{})};
    });
  };
  const context=useMarketingRun(form.analysisRunId);
  const strategies=useResource(['form-strategies',form.segmentCode],signal=>marketingApi.strategies(form.segmentCode,signal),{enabled:!!form.segmentCode});
  const task=useTask();
  const rows=strategies.data?.strategies||[];
  const strategy=rows.find(s=>String(s.id)===form.promotionStrategyId);
  const recommendation=strategy?strategyDraft(form.segmentCode,form.promotionType!=='none'):null;
  const applyRecommendation=()=>{if(!recommendation)return;const {goal,...suggestion}=recommendation;setForm(f=>({...f,...suggestion}));task.clear();};
  async function choosePhoto(event){const file=event.target.files?.[0];event.target.value='';if(!file)return;setPhotoBusy(true);setPhotoError(null);try{const photo=await compressCampaignPhoto(file);change('emailImage',photo.base64);setPhotoPreview(photo.preview);}catch(e){setPhotoError(e);}finally{setPhotoBusy(false);}}
  const segment=context.summary.data?.segmentDistribution?.find(s=>s.code===form.segmentCode);
  const save=e=>{e.preventDefault();task.run(async signal=>{
    if(photoBusy)throw new Error('Tunggu foto selesai diproses.');
    if(context.detail.status==='loading')throw new Error('Tunggu hasil analisis selesai dimuat.');
    if(form.promotionStrategyId&&strategies.status!=='ready')throw new Error('Strategi belum dimuat. Pilih kembali atau tunggu.');
    const body=campaignPayload({...form,startDatetime:followNow?wibLocal().slice(0,16):form.startDatetime,deliveryMode:'live'},{run:context.run,strategies:rows});
    const result=await marketingApi.save(campaign?.id,body);
    if(signal.aborted)return;
    const savedId=validRunId(result?.campaign?.id);
    if(!savedId)throw new Error('Respons simpan tidak lengkap. Periksa daftar campaign sebelum mencoba lagi.');
    onSaved(savedId);
  });};
  const field=(key,label,max,area=false,required=false)=> <Field label={label+(required?' *':' (opsional)')}>{area?<textarea className={input} rows={4} maxLength={max} required={required} value={form[key]} onChange={e=>change(key,e.target.value)}/>:<input className={input} maxLength={max} required={required} value={form[key]} onChange={e=>change(key,e.target.value)}/>}</Field>;
  return <Dialog wide title={campaign?'Edit draft campaign':'Buat campaign'} busy={task.busy} onClose={onClose}><form onSubmit={save} noValidate className="space-y-4">
    <fieldset disabled={task.busy||photoBusy} className="space-y-4">
      {campaign&&!["discount","voucher","none"].includes(campaign.promotionType)&&<p className="rounded-xl bg-primary-fixed/30 p-3 text-sm">Draft lama menggunakan jenis promo yang sudah tidak tersedia. Pilih diskon, voucher, atau tanpa promo saat menyimpan ulang.</p>}
      <section className="space-y-3"><h3 className="text-base font-bold">Target & strategi</h3>{field('campaignName','Nama campaign',150,false,true)}
        <RunPicker value={form.analysisRunId} onChange={v=>change('analysisRunId',v)} context={context} disabled={task.busy}/>
        <div className="grid sm:grid-cols-2 gap-3"><Field label="Segmen pelanggan *"><select className={input} value={form.segmentCode} onChange={e=>change('segmentCode',e.target.value)}><option value="">Pilih segmen</option>{SEGMENTS.map(s=><option key={s.code} value={s.code}>{s.label}</option>)}</select></Field>
        <Field label="Strategi promosi (opsional)"><select className={input} value={form.promotionStrategyId} onChange={e=>change('promotionStrategyId',e.target.value)} disabled={!form.segmentCode||strategies.status!=='ready'}><option value="">Tanpa strategi</option>{form.promotionStrategyId&&!rows.some(s=>String(s.id)===form.promotionStrategyId)&&<option value={form.promotionStrategyId}>Strategi #{form.promotionStrategyId} (verifikasi)</option>}{rows.map(s=><option key={s.id} value={s.id}>{s.strategyName}</option>)}</select></Field></div>
        {recommendation?<div className="rounded-xl border border-primary/20 bg-primary-fixed/30 p-3 space-y-2"><p className="text-sm font-semibold">{strategy.strategyName}</p><p className="text-xs text-on-surface-variant">{recommendation.goal}</p><p className="text-xs text-on-surface-variant">{form.promotionType==='none'?'Rekomendasi pesan informasi tanpa potongan.':'Rekomendasi: '+(recommendation.promotionType==='voucher'?'voucher':'diskon')+'. Nominal tetap ditentukan Owner.'}</p><Button icon="auto_awesome" onClick={applyRecommendation}>Gunakan rekomendasi</Button></div>:<p className="text-xs text-on-surface-variant">Tanpa strategi, tentukan target dan tulis pesan sendiri.</p>}
        {form.segmentCode&&strategies.status!=='ready'&&<Resource resource={strategies}/>}
        {context.run?.status==='completed'&&<Resource resource={context.summary}>{form.segmentCode&&<p className="text-xs text-on-surface-variant">Jumlah pelanggan dalam segmen: {formatCount(segment?.total??(context.summary.data?.segmentDistribution?0:null))} pelanggan</p>}</Resource>}
      </section>
      <section className="border-t border-outline-variant/25 pt-4 space-y-3"><h3 className="text-base font-bold">Jenis campaign & periode</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {[['discount','Dengan promo','Diskon atau voucher yang dapat digunakan di kasir.'],['none','Tanpa promo','Iklan, informasi layanan, atau ajakan berkunjung tanpa potongan.']].map(([type,label,description])=>{const selected=type==='none'?form.promotionType==='none':form.promotionType!=='none';return <button key={type} type="button" aria-pressed={selected} onClick={()=>{if(!selected)change('promotionType',type);}} className={'text-left rounded-xl border p-4 space-y-1 '+(selected?'border-primary bg-primary-fixed/40 ring-1 ring-primary':'border-outline-variant/35 hover:bg-surface-container-low')}><span className="font-bold text-sm">{label}</span><span className="block text-xs text-on-surface-variant">{description}</span></button>;})}
        </div>
        {form.promotionType!=='none'&&<>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field label="Jenis promo"><select className={input} value={form.promotionType} onChange={e=>change('promotionType',e.target.value)}><option value="discount">Diskon</option><option value="voucher">Voucher</option></select></Field>
          <Field label="Nilai potongan *"><input className={input} inputMode="decimal" maxLength={16} placeholder="0" value={form.promotionValue} onChange={e=>change('promotionValue',e.target.value)}/></Field>
          <Field label="Unit"><select className={input} value={form.promotionUnit} onChange={e=>change('promotionUnit',e.target.value)}><option value="percent">Persen (%)</option><option value="amount">Nominal (Rp)</option></select></Field>
        </div>
        <Field label="Batas penggunaan per pelanggan *"><input type="number" min="1" max="10000" className={input} value={form.maxUsesPerCustomer} onChange={e=>change('maxUsesPerCustomer',e.target.value)}/></Field>
        {form.promotionType==='voucher'&&<p className="text-xs text-on-surface-variant">Kode voucher unik dibuat otomatis, disertakan di pesan, dan wajib dimasukkan di kasir.</p>}
        {field('offerDescription','Deskripsi penawaran / syarat',5000,true)}
        </>}
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Mulai (WIB) *"><input type="datetime-local" step="1" min={minStart} required className={input} value={selectedStart} onChange={e=>change('startDatetime',e.target.value)}/></Field>
          <Field label="Selesai (WIB) *"><input type="datetime-local" step="1" min={selectedStart} required className={input} value={form.endDatetime} onChange={e=>change('endDatetime',e.target.value)}/></Field>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
            <Button icon="schedule" onClick={()=>{task.clear();setClock(Date.now());setFollowNow(true);}}>Mulai sekarang</Button>
            <span className="text-xs text-on-surface-variant">{followNow?'Mengikuti waktu sekarang: ':'Waktu mulai dipilih: '}{(selectedStart||'—').replace('T',' ').slice(0,16)} WIB</span>
          </div>
        </div>
      </section>
      <section className="border-t border-outline-variant/25 pt-4 space-y-3"><h3 className="text-base font-bold">Cara pengiriman & pesan</h3>
        <div className="flex flex-wrap gap-4 text-sm font-semibold">{[['whatsappEnabled','WhatsApp'],['emailEnabled','Email']].map(([key,label])=><label key={key} className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={form[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}</div>
        {form.whatsappEnabled&&field('whatsappMessage','Pesan WhatsApp',4096,true,true)}
        {form.emailEnabled&&<>{field('emailSubject','Subjek email',255,false,true)}{field('emailBody','Isi email',10000,true,true)}
          <div className="rounded-xl border border-outline-variant/30 p-3 space-y-3">
            <Field label="Foto email (opsional)"><input type="file" className={input} accept="image/jpeg,image/png,image/webp" onChange={choosePhoto}/></Field>
            <p className="text-xs text-on-surface-variant">JPG, PNG, WebP maksimal 2 MB. Foto ditampilkan di isi email melalui tautan publik; jangan unggah data pribadi pelanggan.</p>
            {photoBusy&&<p className="text-xs">Memproses foto...</p>}{form.emailImage!==null&&photoPreview&&<div className="space-y-2"><img className="max-h-56 max-w-full rounded-lg object-contain" src={photoPreview} alt="Pratinjau foto email"/><Button icon="delete" onClick={()=>{change('emailImage',null);setPhotoPreview(null);setPhotoError(null);}}>Hapus foto</Button></div>}
            <ErrorNote error={photoError}/>
          </div></>}
      </section>
    </fieldset>
    <div className="sticky bottom-0 bg-surface-container-lowest border-t border-outline-variant/25 pt-3 space-y-2">
    <ErrorNote error={task.error}/>
    {task.error&&(task.error.status===0||task.error.status>=500)&&<p className="text-xs text-on-surface-variant">Jika status simpan tidak pasti, tutup dan periksa daftar campaign sebelum mengulang.</p>}
    <div className="flex flex-wrap justify-end gap-2"><Button disabled={task.busy} onClick={onClose}>Batal</Button><Button primary type="submit" disabled={task.busy||photoBusy}>{task.busy?'Menyimpan...':'Simpan draft'}</Button></div>
    </div>
  </form></Dialog>;
}
