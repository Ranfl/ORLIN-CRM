import { useEffect, useRef, useState, useCallback } from 'react';

// key expresses the exact filter identity; stale results never render under a new filter.
export function useResource(key, load, { enabled = true } = {}) {
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const identity = JSON.stringify([key, version, enabled]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;
    const loadCurrent = loadRef.current;
    Promise.resolve().then(() => { if (!controller.signal.aborted) return loadCurrent(controller.signal); }).then(data => {
      if (active && !controller.signal.aborted) setResult({ identity, data, error: null, status: 'ready' });
    }).catch(error => {
      if (active && !controller.signal.aborted) setResult({ identity, data: null, error, status: 'error' });
    });
    return () => { active = false; controller.abort(); };
  }, [identity, enabled]);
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
