import {request} from './client.js';
import {validRunId} from '../utils/analysisLogic.js';
const id=x=>{const v=validRunId(x);if(!v)throw new TypeError('ID tidak valid.');return v;};
const data=async(path,opts)=>(await request(path,opts)).data;
const sessions='/api/ai-advisor/sessions';
const notifications='/api/notifications';
const report='/api/reports';
export const advisorApi={
 list:(query,signal)=>data(sessions,{query,signal}),
 detail:(x,signal)=>data(sessions+'/'+id(x),{signal}),
 messages:(x,query,signal)=>data(sessions+'/'+id(x)+'/messages',{query,signal}),
 create:(body={},signal)=>data(sessions,{method:'POST',body,signal}),
 rename:(x,title,signal)=>data(sessions+'/'+id(x),{method:'PATCH',body:{title},signal}),
 remove:(x,signal)=>request(sessions+'/'+id(x),{method:'DELETE',signal}),
 ask:(body,signal)=>data('/api/ai-advisor/ask',{method:'POST',body,signal,timeoutMs:65000}),
};
export const notificationApi={
 list:(query,signal)=>data(notifications,{query,signal}),
 unread:signal=>data(notifications+'/unread-count',{signal}),
 read:(x,signal)=>data(notifications+'/'+id(x)+'/read',{method:'PATCH',signal}),
 readAll:signal=>data(notifications+'/read-all',{method:'PATCH',signal}),
 weekly:(weekStart,signal)=>data(notifications+'/generate-weekly-customers',{method:'POST',body:{weekStart},signal,timeoutMs:60000}),
};
export const reportApi={
 summary:(query,signal)=>data(report+'/summary',{query,signal,timeoutMs:60000}),
 overview:(query,signal)=>data(report+'/overview',{query,signal}),
 transactions:(query,signal)=>data(report+'/transactions',{query,signal}),
 segmentation:(query,signal)=>data(report+'/segmentation',{query,signal}),
 campaigns:(query,signal)=>data(report+'/campaigns',{query,signal,timeoutMs:60000}),
};
