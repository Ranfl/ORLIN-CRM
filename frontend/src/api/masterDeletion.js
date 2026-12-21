import { request } from './client.js';

export function deleteMasterPermanently(kind, id, { signal } = {}) {
  const table = kind === 'customer' ? 'customers' : kind === 'service' ? 'services' : null;
  const value = String(id);
  if (!table || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new TypeError('Jenis master atau ID tidak valid.');
  }
  return request(`/api/${table}/${value}/permanent`, { method: 'DELETE', signal });
}
