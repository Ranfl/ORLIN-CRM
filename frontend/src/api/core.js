import { request } from './client.js';
const data = async (path, opts) => (await request(path, opts)).data;
const list = (resource, query, signal) => data('/api/' + resource, { query, signal });
const detail = (resource, id, signal) => data('/api/' + resource + '/' + id, { signal });
const write = (resource, method, body, suffix = '') => request('/api/' + resource + suffix, { method, body });
export const coreApi = {
  dashboard: (referenceDate, signal) => list('dashboard/summary', { referenceDate }, signal),
  insights: (id, signal) => detail('crm-insights', id, signal),
  customers: (query, signal) => list('customers', query, signal),
  customer: (id, signal) => detail('customers', id, signal),
  saveCustomer: (id, body) => write('customers', id ? 'PUT' : 'POST', body, id ? '/' + id : ''),
  marketingConsent: (id, body) => write('customers','PATCH',body,'/'+id+'/marketing-consent'),
  customerStatus: (id, active) => write('customers', active ? 'PATCH' : 'DELETE', undefined, '/' + id + (active ? '/reactivate' : '')),
  services: (query, signal) => list('services', query, signal),
  service: (id, signal) => detail('services', id, signal),
  saveService: (id, body) => write('services', id ? 'PUT' : 'POST', body, id ? '/' + id : ''),
  serviceStatus: (id, active) => write('services', active ? 'PATCH' : 'DELETE', undefined, '/' + id + (active ? '/reactivate' : '')),
  transactions: (query, signal) => list('transactions', query, signal),
  eligiblePromos: (query,signal) => list('transactions/eligible-promos',query,signal),
  transaction: (id, signal) => detail('transactions', id, signal),
  saveTransaction: (id, body) => write('transactions', id ? 'PUT' : 'POST', body, id ? '/' + id : ''),
  cancelTransaction: (id, body) => write('transactions', 'PATCH', body, '/' + id + '/cancel'),
  history: (id, query, signal) => list('transactions/' + id + '/history', query, signal),
  customerAnalysis: (runId, customerId, signal) => detail('analysis/' + runId + '/customers', customerId, signal),
  overview: (query, signal) => list('reports/overview', query, signal),
  transactionReport: (query, signal) => list('reports/transactions', query, signal),
};
