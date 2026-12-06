import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client.js';

// GET helper with loading/error state. Pass path = null to skip the request.
export default function useApi(path, params) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: '' });
  const key = path ? `${path}?${JSON.stringify(params ?? {})}` : null;

  const load = useCallback(async (signal) => {
    if (!key) return;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const res = await api.get(path, { params, signal });
      setState({ data: res.data, loading: false, error: '' });
    } catch (err) {
      if (signal?.aborted) return;
      setState((s) => ({ ...s, loading: false, error: errorMessage(err) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return { ...state, reload: () => load(), setData: (data) => setState((s) => ({ ...s, data })) };
}
