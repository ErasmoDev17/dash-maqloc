import { useEffect, useRef, useState } from 'react';

export function usePolling(fetchFn, { enabled = true, intervalMs, deps = [], isSameData }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const fetchRef = useRef(fetchFn);
  fetchRef.current = fetchFn;
  const isSameDataRef = useRef(isSameData);
  isSameDataRef.current = isSameData;
  const lastDataRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    let inFlight = false;
    let controller = null;
    lastDataRef.current = null;

    async function load() {
      if (inFlight) return;
      inFlight = true;
      controller = new AbortController();
      try {
        setLoading(true);
        setError('');
        const result = await fetchRef.current(controller.signal);
        if (active) {
          const unchanged = isSameDataRef.current?.(lastDataRef.current, result);
          if (!unchanged) {
            lastDataRef.current = result;
            setData(result);
          }
        }
      } catch (err) {
        if (active && err.name !== 'AbortError') setError(err.message);
      } finally {
        inFlight = false;
        if (active) setLoading(false);
      }
    }

    load();
    const timer = setInterval(load, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
      controller?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, intervalMs, ...deps]);

  return { data, loading, error };
}
