import { useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { SessionContext as Context } from './session-context';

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
    const fields: Record<string, string> = { username: '用户名', displayName: '显示名称', password: '密码', body: '', data: '', object: '基本资料', objects: '基本资料', claims: '记载', evidence: '出处', relations: '关系', descriptions: '概述', media: '图像', sources: '来源', editions: '版本', name: '名称', statement: '陈述', validTime: '年代', originalText: '原始纪年', start: '起年', end: '止年', year: '年份', claimIds: '所据记载', evidenceIds: '出处', editionId: '版本', sourceId: '来源', text: '文字', caption: '图像说明', pageUrl: '来源页', sourceUrl: '原图地址', file: '图像文件', license: '许可' };
    const validation = (issue: { loc: (string | number)[]; msg: string; type: string; input: unknown }) => {
      const path = issue.loc.map(field => typeof field === 'number' ? String(field + 1) : fields[field] ?? field).filter(Boolean).join(' / ');
      const translations: Record<string, string> = { 'Value error, A property claim needs both property and value': '属性名称与属性值须同时填写。', 'Value error, Historical time starts after it ends': '起年不能晚于止年。', 'Value error, Year precision requires a start year and no end bound': '单年精度需要填写年份。', 'Value error, Stored images need the original file URL and a licence': '保存图像需要原图地址和许可。', 'Value error, Media URLs must use https': '图像来源链接须使用 HTTPS。', 'Value error, Footprints need a claim or a source': '点位需要所据记载或来源。' };
      const explanation = translations[issue.msg] || (issue.loc.at(-1) === 'year' && issue.input === 0 ? '纪年不能为 0。' : issue.type === 'string_too_short' || issue.type === 'string_pattern_mismatch' ? '请填写有效内容。' : issue.msg);
      return `${path}：${explanation}`;
    };
    const message = typeof detail === 'string' ? detail : detail && typeof detail === 'object' && 'message' in detail ? String(detail.message) : Array.isArray(detail)
      ? detail.map(validation).join('\n')
      : '操作未完成，请稍后重试。';
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export async function api<T>(url: string, method = 'GET', body?: unknown, csrf?: string | null): Promise<T> {
  const response = await fetch(url, {
    method, credentials: 'same-origin',
    headers: { ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const value = await response.json();
  if (!response.ok) throw new ApiError(response.status, value.detail);
  return value as T;
}

export const errorMessage = (error: unknown) => error instanceof ApiError ? error.message : '连接失败，请检查网络后重试。';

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
