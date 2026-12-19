import { request } from './client.js';
import { validRunId } from '../utils/analysisLogic.js';

const id = value => {
  const parsed=validRunId(value);
  if (!parsed) throw new TypeError('ID analisis tidak valid.');
  return parsed;
};
const data = async (path,opts) => (await request(path,opts)).data;
const runPath = (runId,suffix='') => '/api/analysis/'+id(runId)+suffix;

export const analysisApi = {
  list: (query,signal)=>data('/api/analysis',{query,signal}),
  detail: (runId,signal)=>data(runPath(runId),{signal}),
  summary: (runId,signal)=>data(runPath(runId,'/summary'),{signal}),
  profiles: (runId,signal)=>data(runPath(runId,'/profiles'),{signal}),
  charts: (runId,query,signal)=>data(runPath(runId,'/charts'),{query,signal}),
  customers: (runId,query,signal)=>data(runPath(runId,'/customers'),{query,signal}),
  customer: (runId,customerId,signal)=>data(runPath(runId,'/customers/'+id(customerId)),{signal}),
  modelInfo: signal=>data('/api/analysis/model-info',{signal}),
  // Backend waits for ML response, so use a longer timeout. Never retry this POST automatically.
  run: body=>request('/api/analysis/run',{method:'POST',body,timeoutMs:180000}),
  insight: (runId,signal)=>data('/api/crm-insights/'+id(runId),{signal}),
  generateNotifications: runId=>request('/api/crm-insights/'+id(runId)+'/generate-notifications',{method:'POST',timeoutMs:60000}),
};
