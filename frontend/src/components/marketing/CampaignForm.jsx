import React,{useState} from 'react';
import {marketingApi} from '../../api/marketing.js';
import {useResource} from '../../hooks/useResource.js';
import {Button,Dialog,Field,ErrorNote,Resource,input,useTask} from '../CoreUI.jsx';
import {RunPicker,useMarketingRun,ModeBadge} from './MarketingShared.jsx';
import {SEGMENTS,formatCount,validRunId} from '../../utils/analysisLogic.js';
import {initialCampaign,campaignPayload,TYPES,MODES} from '../../utils/marketingLogic.js';

export default function CampaignForm({campaign,intent,onClose,onSaved}){
  const [form,setForm]=useState(()=>initialCampaign(campaign,intent));
  const change=(key,value)=>{task.clear();setForm(f=>({...f,[key]:value,...(key==='segmentCode'?{promotionStrategyId:''}:{}),...(key==='promotionType'&&value==='bundling'?{promotionValue:''}:{})}));};
  const context=useMarketingRun(form.analysisRunId);
  const strategies=useResource(['form-strategies',form.segmentCode],signal=>marketingApi.strategies(form.segmentCode,signal),{enabled:!!form.segmentCode});
  const task=useTask();
  const rows=strategies.data?.strategies||[];
  const segment=context.summary.data?.segmentDistribution?.find(s=>s.code===form.segmentCode);
  const save=e=>{e.preventDefault();task.run(async signal=>{
    if(context.detail.status==='loading')throw new Error('Tunggu hasil analisis selesai dimuat.');
    if(form.promotionStrategyId&&strategies.status!=='ready')throw new Error('Strategi belum dimuat. Pilih kembali atau tunggu.');
    const body=campaignPayload(form,{run:context.run,strategies:rows});
    const result=await marketingApi.save(campaign?.id,body);
    if(signal.aborted)return;
    const savedId=validRunId(result?.campaign?.id);
    if(!savedId)throw new Error('Respons simpan tidak lengkap. Periksa daftar campaign sebelum mencoba lagi.');
    onSaved(savedId);
  });};
  const field=(key,label,max,area=false,required=false)=> <Field label={label+(required?' *':' (opsional)')}>{area?<textarea className={input} rows={4} maxLength={max} required={required} value={form[key]} onChange={e=>change(key,e.target.value)}/>:<input className={input} maxLength={max} required={required} value={form[key]} onChange={e=>change(key,e.target.value)}/>}</Field>;
  return <Dialog wide title={campaign?'Edit draft campaign':'Buat campaign'} busy={task.busy} onClose={onClose}><form onSubmit={save} noValidate className="space-y-4">
    <p className="text-xs text-on-surface-variant">Isi kolom bertanda * untuk menyimpan draft. Promo kasir disetujui Owner setelah draft tersimpan.</p>
    <fieldset disabled={task.busy} className="space-y-4">
      <section className="space-y-3"><h3 className="text-base font-bold">Target & strategi</h3>{field('campaignName','Nama campaign',150,false,true)}
        <RunPicker value={form.analysisRunId} onChange={v=>change('analysisRunId',v)} context={context} disabled={task.busy}/>
        <div className="grid sm:grid-cols-2 gap-3"><Field label="Segmen pelanggan *"><select className={input} value={form.segmentCode} onChange={e=>change('segmentCode',e.target.value)}><option value="">Pilih segment</option>{SEGMENTS.map(s=><option key={s.code} value={s.code}>{s.label}</option>)}</select></Field>
        <Field label="Strategi promosi (opsional)"><select className={input} value={form.promotionStrategyId} onChange={e=>change('promotionStrategyId',e.target.value)} disabled={!form.segmentCode||strategies.status!=='ready'}><option value="">Tanpa strategi master</option>{form.promotionStrategyId&&!rows.some(s=>String(s.id)===form.promotionStrategyId)&&<option value={form.promotionStrategyId}>Strategi #{form.promotionStrategyId} (verifikasi)</option>}{rows.map(s=><option key={s.id} value={s.id}>{s.strategyName}</option>)}</select></Field></div>
        {form.segmentCode&&strategies.status!=='ready'&&<Resource resource={strategies}/>}
        {context.run?.status==='completed'&&<Resource resource={context.summary}>{form.segmentCode&&<p className="text-xs text-on-surface-variant">Jumlah pelanggan dalam segmen: {formatCount(segment?.total??(context.summary.data?.segmentDistribution?0:null))} pelanggan. Target yang memenuhi syarat dihitung setelah draft tersimpan.</p>}</Resource>}
      </section>
      <section className="border-t border-outline-variant/25 pt-4 space-y-3"><h3 className="text-base font-bold">Penawaran & periode</h3><div className="grid sm:grid-cols-3 gap-3">
        <Field label="Jenis promosi"><select className={input} value={form.promotionType} onChange={e=>change('promotionType',e.target.value)}>{Object.entries(TYPES).filter(([id])=>id!=="cashback").map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></Field>
        {form.promotionType!=='bundling'&&<><Field label={form.promotionType==='discount'?'Nilai diskon *':'Nilai potongan (opsional)'}><input className={input} inputMode="decimal" placeholder="Gunakan titik untuk desimal" maxLength={16} value={form.promotionValue} onChange={e=>change('promotionValue',e.target.value)}/></Field>
        <Field label="Unit"><select className={input} value={form.promotionUnit} onChange={e=>change('promotionUnit',e.target.value)}><option value="percent">Persen (%)</option><option value="amount">Nominal (Rp)</option></select></Field></>}
        </div>{form.promotionType==='bundling'&&<p className="text-xs text-on-surface-variant">Layanan, jumlah, dan harga paket diatur ketika Owner menyetujui promo transaksi.</p>}{field('offerDescription','Deskripsi penawaran / syarat',5000,true,form.promotionType==='bundling'||(['voucher','other'].includes(form.promotionType)&&!form.promotionValue.trim()))}
        <div className="grid sm:grid-cols-2 gap-3">{[['startDatetime','Mulai (WIB) *'],['endDatetime','Selesai (WIB) *']].map(([key,label])=><Field key={key} label={label}><input type="datetime-local" step="1" required className={input} value={form[key]} onChange={e=>change(key,e.target.value)}/></Field>)}</div>
      </section>
      <section className="border-t border-outline-variant/25 pt-4 space-y-3"><h3 className="text-base font-bold">Cara pengiriman & pesan</h3>
        <div className="flex flex-wrap gap-4 text-sm font-semibold">{[['whatsappEnabled','WhatsApp'],['emailEnabled','Email']].map(([key,label])=><label key={key} className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={form[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}</div>
        {form.whatsappEnabled&&field('whatsappMessage','Pesan WhatsApp',4096,true,true)}
        {form.emailEnabled&&<>{field('emailSubject','Subjek email',255,false,true)}{field('emailBody','Isi email',10000,true,true)}</>}
        <h3 className="text-base font-bold pt-2">Mode pengiriman</h3>
        <div className="grid sm:grid-cols-3 gap-2">{Object.entries(MODES).map(([id,label])=><label key={id} className={'border rounded-xl p-3 space-y-1 cursor-pointer '+(form.deliveryMode===id?'border-primary bg-primary-fixed/30':'border-outline-variant/30')}><div className="flex gap-2 items-center"><input type="radio" name="deliveryMode" className="accent-primary" value={id} checked={form.deliveryMode===id} onChange={()=>change('deliveryMode',id)}/><ModeBadge mode={id}/></div><p className="text-xs text-on-surface-variant">{id==='simulation'?'Simulasi tanpa mengirim pesan.':id==='test'?'Uji terkendali setelah layanan pengiriman siap.':'Campaign bisnis setelah layanan pengiriman dan persetujuan siap.'}</p></label>)}</div>
        <p className="text-xs text-on-surface-variant">Pilih minimal satu cara pengiriman. Simpan draft tidak mengirim pesan; persetujuan promo kasir tidak bergantung pada pengiriman pesan.</p>
      </section>
    </fieldset>
    <div className="sticky bottom-0 bg-surface-container-lowest border-t border-outline-variant/25 pt-3 space-y-2">
    <ErrorNote error={task.error}/>
    {task.error&&(task.error.status===0||task.error.status>=500)&&<p className="text-xs text-on-surface-variant">Jika status simpan tidak pasti, tutup dan periksa daftar campaign sebelum mengulang.</p>}
    <div className="flex flex-wrap justify-end gap-2"><Button disabled={task.busy} onClick={onClose}>Batal</Button><Button primary type="submit" disabled={task.busy}>{task.busy?'Menyimpan...':'Simpan draft'}</Button></div>
    </div>
  </form></Dialog>;
}
