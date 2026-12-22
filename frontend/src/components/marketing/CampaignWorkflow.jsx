import React from 'react';
import {Button,card} from '../CoreUI.jsx';

export default function CampaignWorkflow({workflow,owner,actions,compact,onOpenDelivery,onOpenCustomers,onOpenTargets}){
  return <section className={card+' space-y-4'}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span aria-hidden="true" className="material-symbols-outlined rounded-xl bg-primary-fixed/60 text-primary p-2.5 shrink-0">campaign</span>
        <div className="min-w-0">
          <h2 className="text-base font-bold">{workflow.title}</h2>
          <p className="text-sm text-on-surface-variant mt-1">{workflow.description}</p>
        </div>
      </div>
      {compact&&<Button primary icon="arrow_forward" onClick={onOpenDelivery}>{owner?'Kelola pengiriman':'Lihat pengiriman'}</Button>}
    </div>
    {!compact&&<>{workflow.checks.length>0&&<div className="divide-y divide-outline-variant/25 rounded-xl border border-outline-variant/25 px-3 sm:px-4">
      {workflow.checks.map(check=><div key={check.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
        <div className="flex flex-1 min-w-0 items-start gap-2.5">
          <span aria-hidden="true" className={'material-symbols-outlined text-lg shrink-0 '+(check.ready===true?'text-emerald-700':'text-primary')}>{check.ready===true?'check_circle':check.ready===null?'info':'pending'}</span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold">{check.label}</h3>
            <p className="text-xs text-on-surface-variant mt-1">{check.text}</p>
            {check.key==="targets"&&check.showTargetPreview&&onOpenTargets&&<div className="mt-2"><Button icon="group" onClick={onOpenTargets}>Lihat calon pelanggan</Button></div>}
            {check.needsRecipientReview&&onOpenCustomers&&<div className="mt-2"><Button icon="group" onClick={onOpenCustomers}>Buka pelanggan</Button></div>}
          </div>
        </div>
        <span className={'shrink-0 self-center rounded-full px-2.5 py-1 text-xs font-bold '+(check.ready===true?'bg-emerald-100 text-emerald-800':'bg-surface-container-high text-on-surface-variant')}>{check.ready===true?'Siap':check.ready===null?'Belum diketahui':'Belum siap'}</span>
      </div>)}
    </div>}
    {owner?actions.length>0&&<div className="flex flex-wrap gap-2">{actions}</div>:<p className="text-xs text-on-surface-variant">Pengelolaan campaign dilakukan oleh Owner.</p>}
    </>}
  </section>;
}
