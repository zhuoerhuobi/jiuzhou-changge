import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export interface User {
  id: string; username: string; displayName: string; role: 'admin' | 'editor'; active: boolean;
  createdAt: string; updatedAt: string;
}
export interface Session { user: User | null; csrfToken: string | null }
export interface InitialPassword { user: User; initialPassword: string }
export const roleLabel = { admin: '管理员', editor: '编辑者' };

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, detail: unknown) {
    const fields: Record<string, string> = { username: '用户名', displayName: '显示名称', password: '密码', body: '资料', name: '名称' };
    const message = typeof detail === 'string' ? detail : Array.isArray(detail)
      ? detail.map(issue => `${issue.loc.map((field: string) => fields[field] || field).join(' / ')}：${issue.msg}`).join('\n')
      : '操作未完成，请稍后重试。';
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export async function api<T>(url: string, method = 'GET', body?: unknown, csrf?: string | null): Promise<T> {
  const response = await fetch(url, {
    method, credentials: 'same-origin',
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const value = await response.json();
  if (!response.ok) throw new ApiError(response.status, value.detail);
  return value as T;
}

export const errorMessage = (error: unknown) => error instanceof ApiError ? error.message : '连接失败，请检查网络后重试。';

interface SessionContext {
  session: Session; loading: boolean; error: string; refresh: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  request: <T>(url: string, method?: string, body?: unknown) => Promise<T>;
}
const Context = createContext<SessionContext | null>(null);
const visitor: Session = { user: null, csrfToken: null };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(visitor);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setSession(await api<Session>('/api/v1/session')); setError(''); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const request = useCallback(async <T,>(url: string, method = 'GET', body?: unknown) => {
    try { return await api<T>(url, method, body, session.csrfToken); }
    catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) setSession(visitor);
      if (cause instanceof ApiError && cause.status === 403) void refresh();
      throw cause;
    }
  }, [session.csrfToken, refresh]);
  const login = async (username: string, password: string) => {
    setSession(await api<Session>('/api/v1/session', 'POST', { username, password }));
    setError('');
  };
  const logout = async () => { await request('/api/v1/session', 'DELETE'); setSession(visitor); };
  return <Context.Provider value={{ session, loading, error, refresh, login, logout, request }}>{children}</Context.Provider>;
}

export function useSession() { return useContext(Context)!; }
