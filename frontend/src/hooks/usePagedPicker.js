import {useCallback,useEffect,useRef,useState} from 'react';
import {mergePickerRows,readPickerPage} from '../utils/pagedPicker.js';

// Each filter/reload owns its own controller and mutable request lock.
// Rows from a previous search or a request resolved after abort never publish.
export function usePagedPicker({scope,query='',fetchPage,rowsKey,limit=20}) {
  const [version,setVersion]=useState(0),[snapshot,setSnapshot]=useState(null);
  const sessionRef=useRef(null),fetchRef=useRef(fetchPage);
  fetchRef.current=fetchPage;
  const key=JSON.stringify([scope,query,rowsKey,limit,version]);
  const publish=useCallback(session=>{
    if(sessionRef.current!==session||session.controller.signal.aborted)return;
    setSnapshot({key:session.key,rows:session.rows,page:session.page,hasMore:session.hasMore,pending:session.pending,error:session.error});
  },[]);

  const runNext=useCallback(async session=>{
    if(!session||sessionRef.current!==session||session.controller.signal.aborted||session.pending||!session.hasMore)return;
    session.pending=true;session.error=null;publish(session);
    const page=session.page+1;
    try {
      const response=await session.fetchPage({page,limit:session.limit,query:session.query},session.controller.signal);
      if(sessionRef.current!==session||session.controller.signal.aborted)return;
      const result=readPickerPage(response,session.rowsKey,page);
      session.rows=mergePickerRows(session.rows,result.rows);
      session.page=result.page;
      session.hasMore=result.hasMore;
    } catch(error) {
      if(sessionRef.current===session&&!session.controller.signal.aborted)session.error=error;
    } finally {
      session.pending=false;publish(session);
    }
  },[publish]);

  useEffect(()=>{
    const session={key,query,rowsKey,limit,fetchPage:fetchRef.current,controller:new AbortController(),
      rows:[],page:0,hasMore:true,pending:false,error:null};
    sessionRef.current=session;
    runNext(session);
    return ()=>{
      session.controller.abort();
      if(sessionRef.current===session)sessionRef.current=null;
    };
  },[key,query,rowsKey,limit,runNext]);

  const loadMore=useCallback(()=>{
    const session=sessionRef.current;
    if(session?.key===key)runNext(session);
  },[key,runNext]);

  const reload=useCallback(()=>{
    sessionRef.current?.controller.abort();
    setVersion(v=>v+1);
  },[]);

  const result=snapshot?.key===key?snapshot:{rows:[],page:0,hasMore:true,pending:true,error:null};
  return {...result,loadMore,reload};
}
