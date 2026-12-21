import React,{useState} from 'react';
import {analysisApi} from '../../api/analysis.js';
import {useResource} from '../../hooks/useResource.js';
import {AXES,SEGMENTS,collectScatter,scatterDomain,formatCount,metricText} from '../../utils/analysisLogic.js';
import {card,input,Field,Resource,Table,Cell} from '../CoreUI.jsx';
import {nextSort,sortRows} from '../../utils/tableSorting.js';
import {money} from '../../utils/coreLogic.js';

export function ScatterPlot({run}){
  const [xAxis,setX]=useState('frequency'),[yAxis,setY]=useState('monetary'),[segment,setSegment]=useState('all');
  const data=useResource(['all-scatter',run.id],signal=>collectScatter((page,limit,s)=>analysisApi.charts(run.id,{page,limit},s),signal,run.totalCustomers));
  const all=data.data||[],visible=all.filter(p=>segment==='all'||p.segmentCode===segment);
  const xMax=scatterDomain(all,xAxis),yMax=scatterDomain(all,yAxis);
  const x=v=>85+Number(v)/xMax*635,y=v=>305-Number(v)/yMax*265;
  return <div className={card+' space-y-4'}><div><h2 className="text-lg font-bold">Pola pelanggan berdasarkan segmen</h2></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3"><Field label="Indikator mendatar"><select className={input} value={xAxis} onChange={e=>{const next=e.target.value;if(next===yAxis)setY(xAxis);setX(next);}}>{Object.entries(AXES).map(([k,o])=><option value={k} key={k}>{o.label}</option>)}</select></Field><Field label="Indikator vertikal"><select className={input} value={yAxis} onChange={e=>{const next=e.target.value;if(next===xAxis)setX(yAxis);setY(next);}}>{Object.entries(AXES).map(([k,o])=><option value={k} key={k}>{o.label}</option>)}</select></Field><Field label="Segmen"><select className={input} value={segment} onChange={e=>setSegment(e.target.value)}><option value="all">Semua</option>{SEGMENTS.map(m=><option key={m.code} value={m.code}>{m.label}</option>)}</select></Field></div>
    <Resource resource={data} empty={!visible.length} message="Tidak ada titik pada segmen tersebut.">
      <div className="overflow-x-auto"><svg className="min-w-140 w-full" viewBox="0 0 760 360" role="img" aria-label={'Grafik '+AXES[xAxis].label+' terhadap '+AXES[yAxis].label}>
        {[0,.25,.5,.75,1].map(v=><g key={v}><line x1="85" x2="720" y1={y(v*yMax)} y2={y(v*yMax)} stroke="#e6d7cd" strokeDasharray="4 4"/><line x1={x(v*xMax)} x2={x(v*xMax)} y1="40" y2="305" stroke="#e6d7cd" strokeDasharray="4 4"/><text x="76" y={y(v*yMax)+4} textAnchor="end" fontSize="11" fill="#55433b">{AXES[yAxis].format(v*yMax)}</text><text x={x(v*xMax)} y="324" textAnchor="middle" fontSize="11" fill="#55433b">{AXES[xAxis].format(v*xMax)}</text></g>)}
        <text x="85" y="22" fontSize="12" fontWeight="600" fill="#55433b">{AXES[yAxis].label}</text><text x="720" y="347" textAnchor="end" fontSize="12" fontWeight="600" fill="#55433b">{AXES[xAxis].label}</text>
        {visible.map((p,i)=><circle key={i} cx={x(p[xAxis])} cy={y(p[yAxis])} r={all.length>1000?2.8:4} fill={SEGMENTS.find(s=>s.code===p.segmentCode)?.color} opacity=".66" stroke="#fff" strokeWidth=".5"><title>{(SEGMENTS.find(s=>s.code===p.segmentCode)?.label||p.segmentCode)+' · Sejak kunjungan: '+p.recency+' hari · Kunjungan: '+p.frequency+' · Belanja: '+money(p.monetary)}</title></circle>)}
      </svg></div>
      <div className="flex flex-wrap gap-3">{SEGMENTS.map(s=><span key={s.code} className="flex items-center gap-1.5 text-xs"><span className="w-3 h-3 rounded-full" style={{background:s.color}}/>{s.label} ({formatCount(all.filter(p=>p.segmentCode===s.code).length)})</span>)}</div><p className="text-xs text-on-surface-variant">{formatCount(visible.length)} dari {formatCount(all.length)} pelanggan.</p>
    </Resource>
  </div>;
}
export function ClusterProfiles({run}){
  const resource=useResource(['cluster-profile',run.id],signal=>analysisApi.profiles(run.id,signal));
  const [sort,setSort]=useState(null);
  const profiles=sortRows(resource.data?.profiles||[],sort,{
    name:r=>r.name,objective:r=>r.objective,
    ...Object.fromEntries(['total','eligibleActiveCustomers','averageRecency','averageFrequency','averageMonetary','totalMonetary'].map(k=>[k,{type:'number',get:r=>r[k]}])),
  });
  return <div className={card+' space-y-3'}><div><h2 className="text-lg font-bold">Karakteristik setiap segmen</h2></div>
    <Table headers={['Segmen','Pelanggan','Aktif saat ini','Rata-rata jarak kunjungan (hari)','Rata-rata kunjungan','Rata-rata belanja','Total belanja','Tujuan']}
      sortKeys={['name','total','eligibleActiveCustomers','averageRecency','averageFrequency','averageMonetary','totalMonetary','objective']} sort={sort} onSort={key=>setSort(old=>nextSort(old,key))} resource={resource} empty={!profiles.length}>
      {profiles.map(p=><tr key={p.code}><Cell><span className="font-bold" style={{color:SEGMENTS.find(s=>s.code===p.code)?.color}}>{p.name}</span></Cell><Cell>{formatCount(p.total)}</Cell><Cell>{formatCount(p.eligibleActiveCustomers)}</Cell><Cell>{metricText(p.averageRecency,2)}</Cell><Cell>{metricText(p.averageFrequency,2)}</Cell><Cell>{money(p.averageMonetary)}</Cell><Cell>{money(p.totalMonetary)}</Cell><Cell>{p.objective}</Cell></tr>)}</Table>
    </div>;
}
export function ModelInformation({run}){
  const resource=useResource('analysis-model',analysisApi.modelInfo);
  const model=resource.data;
  const [scale,setScale]=useState('original_scale');
  const [sort,setSort]=useState({sortBy:'cluster',sortDirection:'asc'});
  const centroids=sortRows(model?.centroids||[],sort,{
    cluster:{type:'number',get:r=>r.cluster},segment:r=>r.segment_code,
    ...Object.fromEntries(['Recency','Frequency','Monetary'].map(k=>[k,{type:'number',get:r=>r[scale]?.[k]}])),
  });
  const verified=!!run.artifactSha256&&run.artifactSha256===model?.artifact_fingerprint;
  return <div className={card+' space-y-4'}><div><h2 className="text-lg font-bold">Model dan pusat cluster</h2></div>
    <Resource resource={resource}>{model&&<>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['Model',model.model_version],['Preprocessing',model.preprocessing],['K',model.k],['scikit-learn',model.sklearn_version]].map(([k,v])=><div key={k} className="rounded-xl bg-surface-container-low p-3 text-xs"><p>{k}</p><b className="block mt-1">{v??'—'}</b></div>)}</div>

      <details className="text-xs border-t border-outline-variant/20 pt-3"><summary className="cursor-pointer font-semibold text-primary">Identitas teknis model</summary><div className="mt-2 space-y-2"><p>{verified?'Artifact analisis cocok dengan model saat ini.':'Identitas artifact historis belum cocok atau belum tercatat.'}</p><p>Artifact model saat ini: <span className="break-all">{model.artifact_fingerprint||'—'}</span></p><p>Periode training: {model.training_period?.start_date||'—'} – {model.training_period?.end_date||'—'}</p></div></details>
      {!verified&&<p className="text-xs text-on-surface-variant">Centroid di bawah berasal dari model yang sedang dimuat, bukan bukti identitas artifact historis run terpilih.</p>}
      <Field label="Skala centroid"><select className={input} value={scale} onChange={e=>setScale(e.target.value)}><option value="original_scale">Skala asli (hari, kunjungan, rupiah)</option><option value="scaled">Skala StandardScaler (z-score)</option></select></Field>
      <Table headers={['Cluster','Segmen','Recency','Frequency','Monetary']} sortKeys={['cluster','segment','Recency','Frequency','Monetary']} sort={sort} onSort={key=>setSort(old=>nextSort(old,key))}>{centroids.map(c=><tr key={c.cluster}><Cell>Cluster {c.cluster}</Cell><Cell>{c.segment_code}</Cell><Cell>{metricText(c[scale]?.Recency,4)}</Cell><Cell>{metricText(c[scale]?.Frequency,4)}</Cell><Cell>{scale==='scaled'?metricText(c[scale]?.Monetary,4):money(c[scale]?.Monetary)}</Cell></tr>)}</Table>
    </>}</Resource>
  </div>;
}
