import React from 'react';
import {analysisApi} from '../api/analysis.js';
import {analysisPickerLabel} from '../utils/pagedPicker.js';
import PagedPicker from './PagedPicker.jsx';

export default function AnalysisRunPicker({value,onChange,selected,disabled=false,defaultLabel=null}) {
  return <PagedPicker label="Hasil analisis selesai" value={value} selected={selected} onChange={row=>onChange(row?String(row.id):'')}
    disabled={disabled} scope="completed-analysis-runs" rowsKey="analyses" limit={20}
    fetchPage={({page,limit},signal)=>analysisApi.list({page,limit,status:'completed',mode:'all'},signal)}
    getLabel={analysisPickerLabel} emptyLabel={defaultLabel??(value?'Pilih hasil analisis':null)}
    placeholder="Pilih hasil analisis" searchPlaceholder="Cari nama, ID, atau tanggal analisis..."/>
}
