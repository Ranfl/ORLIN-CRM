import { useEffect, useRef, useState, useCallback } from 'react';

// key expresses the exact filter identity; stale results never render under a new filter.
export function useResource(key, load, { enabled = true, pollMs = 0 } = {}) {
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const identity = JSON.stringify([key, version, enabled]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;
    let timer,hasData=false;
    const tick=async()=>{
      try{
        if(!controller.signal.aborted){
          const data=await loadRef.current(controller.signal);
          if(active&&!controller.signal.aborted){hasData=true;setResult({identity,data,error:null,status:'ready'});}
        }
      }catch(error){
        if(active&&!controller.signal.aborted&&!hasData)setResult({identity,data:null,error,status:'error'});
      }finally{
        if(active&&pollMs>0)timer=setTimeout(tick,pollMs);
      }
    };
    void tick();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [identity, enabled, pollMs]);
  const reload = useCallback(() => setVersion(v => v + 1), []);
  return { ...(enabled && result?.identity === identity ? result :
    { data: null, error: null, status: enabled ? 'loading' : 'idle' }), reload };
}

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
