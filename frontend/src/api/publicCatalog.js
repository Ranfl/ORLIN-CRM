import {request} from './client.js';
import {validateCatalog} from '../utils/publicCatalogLogic.js';
export const publicCatalogApi = {
  async list(signal) {
    const response = await request('/api/public/services', {signal, sessionEvents:false, credentials:'omit'});
    return validateCatalog(response.data);
  }
};
