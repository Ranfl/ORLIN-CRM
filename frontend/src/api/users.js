import { request } from './client.js';
import { staffTarget, validateUserList } from '../utils/usersLogic.js';

export const userApi = {
  async list(signal) {
    return validateUserList((await request('/api/users',{signal})).data);
  },
  create(body,signal) {
    const {name,username,email,password}=body;
    return request('/api/users',{method:'POST',body:{name,username,email,password},signal});
  },
  update(user,body,signal) {
    const id=staffTarget(user), {name,username,email}=body;
    return request('/api/users/'+id,{method:'PATCH',body:{name,username,email},signal});
  },
  status(user,isActive,signal) {
    if (typeof isActive!=='boolean') throw new TypeError('Status harus boolean.');
    return request('/api/users/'+staffTarget(user)+'/status',{method:'PATCH',body:{isActive},signal});
  },
  resetPassword(user,newPassword,signal) {
    return request('/api/users/'+staffTarget(user)+'/reset-password',{method:'POST',body:{newPassword},signal});
  },
};
