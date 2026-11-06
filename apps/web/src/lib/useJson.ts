import { useEffect, useRef, useState } from 'react';

/** 读取一份 JSON；url 为 null 时不请求。结果按 url 缓存在本次会话中。 */
export function useJson<T>(url: string | null, accept: (value: unknown) => value is T, timeoutMs = 20_000) {
  const cache = useRef(new Map<string, T>());
  const [state, setState] = useState<{ url: string; data: T } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  useEffect(() => {
    if (!url) return;
    const hit = cache.current.get(url);
    if (hit) { setState({ url, data: hit }); setFailed(null); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    let active = true;
    setFailed(null);
    void (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`${response.status}`);
        const value: unknown = await response.json();
        if (!acceptRef.current(value)) throw new Error('Unexpected response');
        if (!active) return;
        cache.current.set(url, value);
        setState({ url, data: value });
      } catch {
        if (active) setFailed(url);
      } finally {
        window.clearTimeout(timer);
      }
    })();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [url, attempt, timeoutMs]);

  const data = url && state?.url === url ? state.data : null;
  return { data, error: Boolean(url && failed === url), loading: Boolean(url && !data && failed !== url), retry: () => setAttempt(value => value + 1) };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
