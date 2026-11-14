import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

let revision = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function useDataRevision() { return useSyncExternalStore(subscribe, () => revision); }
export function invalidateKnowledge() { revision += 1; listeners.forEach(listener => listener()); }

/** 读取一份 JSON；url 为 null 时不请求。结果按 url 缓存在本次会话中。 */
export function useJson<T>(url: string | null, accept: (value: unknown) => value is T, timeoutMs = 20_000) {
  const cache = useRef(new Map<string, T>());
  const generation = useDataRevision();
  const cacheGeneration = useRef(generation);
  const [state, setState] = useState<{ url: string; data: T; generation: number } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  useEffect(() => {
    if (cacheGeneration.current !== generation) { cache.current.clear(); cacheGeneration.current = generation; }
    if (!url) return;
    const hit = cache.current.get(url);
    if (hit) { setState({ url, data: hit, generation }); setFailed(null); return; }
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
        setState({ url, data: value, generation });
      } catch {
        if (active) setFailed(url);
      } finally {
        window.clearTimeout(timer);
      }
    })();
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [url, attempt, timeoutMs, generation]);

  const data = url && state?.url === url && state.generation === generation ? state.data : null;
  return { data, error: Boolean(url && failed === url), loading: Boolean(url && !data && failed !== url), retry: () => { if (url) cache.current.delete(url); setState(null); setAttempt(value => value + 1); } };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
