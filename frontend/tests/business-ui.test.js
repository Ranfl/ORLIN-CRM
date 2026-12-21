import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reportSections,technicalReportSections,reportCsvRows} from '../src/utils/reportLogic.js';
import {analysisCustomerColumns} from '../src/utils/analysisLogic.js';
import {csvText} from '../src/utils/coreLogic.js';
const source=p=>readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const a={id:7,analysisName:'Analisis Desember',analysisMode:'operational',startDate:'2023-12-20',endDate:'2026-12-19',referenceDate:'2026-12-19',totalCustomers:200,kValue:4,modelVersion:'kmeans-v1',artifactSha256:'abcdef0123456789',metrics:{silhouetteScore:0.750899,daviesBouldinIndex:0.276075,calinskiHarabaszScore:null}};
test('standard report sections/CSV exclude model identity, fingerprint and all research metrics',()=>{
 const data={analysis:a,distribution:[{code:'VVIP',name:'VVIP',total:10,rfm:{averageRecency:14,averageFrequency:5,averageMonetary:500000}}]};
 for(const [tab,d] of [['segmentation',data],['summary',{segmentation:data}]]){
  const sections=reportSections(tab,d),csv=reportCsvRows(sections);
  const serialized=JSON.stringify(csv);
  assert.doesNotMatch(serialized,/kmeans-v1|abcdef0123456789|Silhouette|Davies-Bouldin|Calinski-Harabasz|Analysis run ID|SHA-256/);
  assert.equal(csv.find(r=>r.field==='Pelanggan dianalisis').value,200);
  assert.equal(csv.find(r=>r.field==='Jumlah segmen').value,4);
  assert.equal(csv.find(r=>r.field==='Rata-rata belanja (Rp)').value,500000);
  const technical=reportCsvRows(technicalReportSections(tab,d));
  assert.equal(technical.find(r=>r.field==='Analysis run ID').value,7);
  assert.equal(technical.find(r=>r.field==='SHA-256 artifact').value,a.artifactSha256);
  assert.equal(technical.find(r=>r.field==='Silhouette Score').value,0.750899);
  assert.equal(technical.find(r=>r.field==='Calinski-Harabasz Index').value,'');
 }
 assert.deepEqual(technicalReportSections('segmentation',{analysis:null}),[]);
 assert.deepEqual(technicalReportSections('overview',{analysis:a}),[]);
});
test('customer business CSV is default; technical CSV retains model result and both exclude contacts',()=>{
 const run={...a,name:a.analysisName};
 const row={customer:{id:2,customerCode:'C2',name:'Pelanggan',email:'private@example.com',whatsapp:'628000'},rfmResult:{recency:14,frequency:5,monetary:500000,lastTransactionDate:'2026-12-05'},segment:{code:'VVIP',name:'VVIP'},clusterNumber:0,silhouetteValue:0.77};
 const business=csvText(analysisCustomerColumns(run),[row]);
 const technical=csvText(analysisCustomerColumns(run,{technical:true}),[row]);
 assert.doesNotMatch(business,/Cluster|Silhouette|Customer ID|Analysis ID|0\.77/);
 assert.match(business,/Total belanja/);
 assert.match(technical,/Silhouette individu/);
 assert.match(technical,/0\.77/);
 for(const result of [business,technical]){assert.match(result,/500000/);assert.doesNotMatch(result,/private@example\.com|628000/);}
});
test('advanced controls are guarded by Owner, collapsed and excluded from ordinary PDF',()=>{
 const detail=source('pages/AnalysisDetailPage.jsx'),history=source('pages/RfmSegmentasiPage.jsx'),report=source('components/reporting/ReportContent.jsx'),ai=source('pages/AiAdvisorPage.jsx'),campaign=source('components/marketing/CampaignDetail.jsx');
 assert.match(detail,/const owner\s*=\s*user\?\.role\s*===\s*['"]owner['"]/);
 assert.match(detail,/owner\s*&&\s*visibleTab\s*===\s*['"]model['"]\s*&&\s*<ModelInformation/);
 assert.match(detail,/owner\s*&&\s*<details[^>]*>\s*<summary[^>]*>Informasi teknis analisis/);
 assert.match(detail,/const showTechnical\s*=\s*owner\s*&&\s*technical/);
 assert.match(history,/const showCompare\s*=\s*owner\s*&&\s*compare/);
 assert.match(report,/owner\s*&&\s*technicalReportSections[\s\S]*?<details[^>]*report-no-print/);
 assert.match(source('pages/LaporanPage.jsx'),/\.report-no-print\s*\{display:none!important\}/);
 assert.match(ai,/user\?\.role\s*===\s*['"]owner['"]\s*&&\s*<details/);
 assert.match(campaign,/const showTechnical\s*=\s*owner\s*&&\s*technical/);
});
