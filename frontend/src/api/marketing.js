import {request} from './client.js';
import {validRunId} from '../utils/analysisLogic.js';
const data=async(path,opts)=>(await request(path,opts)).data;
const id=value=>{const checked=validRunId(value);if(!checked)throw new TypeError('ID marketing tidak valid.');return checked;};
const path=(value,suffix='')=>'/api/campaigns/'+id(value)+suffix;
const mutate=(url,method,body)=>data(url,{method,body,timeoutMs:60000});
export const marketingApi={
  strategies:(segment,signal)=>data('/api/promotion-strategies',{query:segment&&segment!=='all'?{segment}:{},signal}),
  strategy:(value,signal)=>data('/api/promotion-strategies/'+id(value),{signal}),
  campaigns:(query,signal)=>data('/api/campaigns',{query,signal}),
  campaign:(value,signal)=>data(path(value),{signal}),
  readiness:(value,signal)=>data(path(value,'/delivery-readiness'),{signal}),
  preview:(value,signal)=>data(path(value,'/target-preview'),{signal}),
  targets:(value,query,signal)=>data(path(value,'/targets'),{query,signal}),
  summary:(value,signal)=>data(path(value,'/delivery-summary'),{signal}),
  logs:(value,query,signal)=>data(path(value,'/delivery-logs'),{query,signal}),
  save:(value,body)=>mutate(value?path(value):'/api/campaigns',value?'PUT':'POST',body),
  approveCheckout:(id,body)=>mutate(path(id,"/checkout-approval"),"POST",body),
  revokeCheckout:id=>mutate(path(id,"/checkout-revoke"),"PATCH"),
  remove:value=>mutate(path(value),"DELETE"),
  freeze:value=>mutate(path(value,'/generate-targets'),'POST'),
  simulate:value=>mutate(path(value,'/simulate'),'POST'),
  testDelivery:value=>mutate(path(value,'/test-delivery'),'POST'),
  transition:(value,action)=>{
    if(!['schedule','start','complete','cancel'].includes(action))throw new TypeError('Aksi campaign tidak valid.');
    return mutate(path(value,'/'+action),'PATCH');
  }
};
