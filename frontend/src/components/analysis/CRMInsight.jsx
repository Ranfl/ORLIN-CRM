import React,{useState} from 'react';
import {analysisApi} from '../../api/analysis.js';
import {useResource} from '../../hooks/useResource.js';
import {SEGMENTS,formatCount,percentText,ppText} from '../../utils/analysisLogic.js';
import {money} from '../../utils/coreLogic.js';
import {Button,Dialog,ErrorNote,Resource,Table,Cell,useTask,card,Disclosure} from '../CoreUI.jsx';

export default function CRMInsight({run,user,onShowToast,onNotificationsChanged}){
  const resource=useResource(['crm-insight-run',run.id],signal=>analysisApi.insight(run.id,signal));
  const data=resource.data,task=useTask();
  const [confirm,setConfirm]=useState(false),[generated,setGenerated]=useState(null);
  const send=()=>task.run(async signal=>{
    const result=await analysisApi.generateNotifications(run.id);
    if(signal.aborted)return;
    const count=result.data?.notifications;
    if(count?.created==null||count?.skipped==null)throw new Error('Respons notifikasi tidak lengkap. Periksa status sebelum mengulang.');
    setGenerated(result.data);setConfirm(false);onNotificationsChanged?.();
    onShowToast('Insight: '+count.created+' notifikasi dibuat, '+count.skipped+' dilewati.','check_circle');
  });
  return <div className="space-y-5"><div className={card+' space-y-3'}><div className="flex flex-wrap justify-between items-start gap-3"><div><h2 className="font-serif text-xl font-bold">Wawasan pelanggan</h2><p className="text-xs text-on-surface-variant">Saran ini mengikuti aturan bisnis berdasarkan hasil segmentasi.</p></div><div className="flex flex-wrap gap-2"><Button icon="refresh" onClick={resource.reload}>Muat ulang</Button>{user.role==='owner'&&<Button primary icon="notifications_active" disabled={resource.status!=='ready'||!data?.insights?.length||task.busy} onClick={()=>{task.clear();setConfirm(true);}}>Buat notifikasi</Button>}</div></div>
      {generated&&<div role="status" className="rounded-xl p-3 bg-emerald-50 text-emerald-800 text-sm">Hasil analisis: {formatCount(generated.generatedInsights)} wawasan · {formatCount(generated.notifications.created)} notifikasi dibuat · {formatCount(generated.notifications.skipped)} sudah tersedia.</div>}
      <Resource resource={resource} empty={!data?.insights?.length} message="Belum ada wawasan untuk analisis ini."><div className="divide-y divide-outline-variant/20">{data?.insights?.map(i=><article key={i.type} className="py-3 flex items-start gap-3"><span className="material-symbols-outlined text-primary">{i.severity==='warning'?'warning':'insights'}</span><div className="min-w-0"><h3 className="text-sm font-bold">{i.title}</h3><p className="text-sm mt-2 opacity-90">{i.message}</p>{user.role==='owner'&&i.data?.threshold!=null&&<p className="text-xs opacity-80 mt-2">Ambang aturan: {i.data.threshold}{i.type==='crm_segment_change'?' pp':'%'}</p>}</div></article>)}</div></Resource>
    </div>
    {data&&<><div className={card+' space-y-3'}><h2 className="font-serif text-lg font-bold">Layanan Terpopuler</h2>{data.topService?<div className="flex flex-wrap gap-4 items-center"><div className="flex-1"><b className="font-serif text-xl">{data.topService.serviceName}</b><p className="text-xs text-on-surface-variant mt-1">{data.topService.serviceCode} · {data.analysis?.startDate} – {data.analysis?.endDate}</p></div><div className="text-sm"><b>{formatCount(data.topService.totalQuantity)}</b> unit · {formatCount(data.topService.totalTransactions)} transaksi<p className="font-bold">{money(data.topService.revenue)}</p></div></div>:<p className="text-sm">Tidak ada layanan pada periode analisis.</p>}
      <p className="text-xs text-on-surface-variant">{data.topServiceSource==='historical_import_completed_in_analysis_period'?'Sumber: transaksi historis yang selesai dalam periode penelitian.':'Sumber: transaksi selesai dalam periode analisis; dapat berubah jika ada koreksi transaksi.'}</p>
    </div><div className={card+' space-y-3'}><h2 className="font-serif text-lg font-bold">Perbandingan Segmen</h2>{data.comparison?.available&&data.previousAnalysis?<><p className="text-xs">Perbandingan {data.previousAnalysis.referenceDate} dengan {run.referenceDate}.</p><Table headers={['Segmen','Sebelumnya','Saat ini','Perubahan proporsi']}>{data.segmentChanges?.map(s=><tr key={s.code}><Cell>{s.code}</Cell><Cell>{percentText(s.previousPercentage)}</Cell><Cell>{percentText(s.currentPercentage)}</Cell><Cell className="font-semibold">{ppText(s.change)}</Cell></tr>)}</Table></>:<p className="text-sm text-on-surface-variant">Belum ada hasil analisis operasional sebelumnya yang dapat dibandingkan secara adil.</p>}
      <p className="text-xs text-on-surface-variant">Perubahan proporsi tidak selalu berarti pelanggan berpindah segmen atau promosi berhasil.</p>{user.role==='owner'&&data.comparison?.note&&<details className="text-xs"><summary className="cursor-pointer text-primary">Dasar perbandingan</summary><p className="mt-2">{data.comparison.note}</p></details>}
    </div></>}
    <Disclosure title="Arah strategi CRM"><p className="text-xs text-on-surface-variant">Panduan bisnis berdasarkan segmen. Owner menentukan tawaran, nilai promo, jadwal, dan channel; campaign tidak dibuat maupun dikirim dari halaman ini.</p><div className="grid sm:grid-cols-2 gap-3">{SEGMENTS.map(s=><div key={s.code} className="rounded-xl bg-surface-container-low p-3"><strong style={{color:s.color}} className="text-xs">{s.label} · {s.objective}</strong><p className="mt-1 text-sm">{s.recommendation}</p></div>)}</div></Disclosure>
    {confirm&&<Dialog title="Buat notifikasi wawasan" busy={task.busy} onClose={()=>setConfirm(false)}><p className="text-sm">Buat notifikasi internal dari hasil analisis ini? Notifikasi yang sudah tersedia tidak akan dibuat ulang. Tidak ada WhatsApp/email atau campaign yang dikirim.</p><div className="mt-4"><ErrorNote error={task.error}/></div><div className="flex gap-2 justify-end mt-4"><Button disabled={task.busy} onClick={()=>setConfirm(false)}>Batal</Button><Button primary disabled={task.busy} onClick={send}>{task.busy?'Memproses…':'Konfirmasi'}</Button></div></Dialog>}
  </div>;
}
