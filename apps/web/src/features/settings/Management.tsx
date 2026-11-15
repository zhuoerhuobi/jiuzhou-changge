import { useEffect, useState } from 'react';
import { useObjectSearch } from '@/lib/knowledge';
import { objectType, type ObjectTypeRegistry } from '@/lib/catalog';
import { errorMessage, useSession } from '@/lib/session';
import { importDate, statusLabel, type ImportJob } from '@/lib/imports';

export function ManagementPanel({ onEdit, onImport, registry }: { onEdit: (id: string) => void; onImport: (id: string) => void; registry: ObjectTypeRegistry | null }) {
  const { request } = useSession();
  const [jobs, setJobs] = useState<ImportJob[] | null>(null);
  const [historyError, setHistoryError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true; setHistoryError('');
    void request<ImportJob[]>('/api/v1/imports').then(value => { if (active) setJobs(value); }).catch(cause => { if (active) setHistoryError(errorMessage(cause)); });
    return () => { active = false; };
  }, [request, attempt]);
  const [query, setQuery] = useState('');
  const { data, error, loading } = useObjectSearch(query);
  return <>
    <div className="settings-title-row"><h3 className="settings-title">资料管理</h3><div className="management-actions"><button type="button" className="button" disabled={!registry} onClick={() => onEdit('new')}>新建对象</button><button type="button" className="button" onClick={() => onImport('new')}>导入资料包</button></div></div>
    <div className="edit-form"><label>检索资料<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="输入名称或外部编号" /></label></div>
    {loading && <p className="form-note" role="status">正在检索…</p>}
    {error && <p className="form-error" role="alert">检索失败，请重新输入。</p>}
    {data && <ul className="management-list">{data.items.map(item => <li key={item.id}><div><b>{item.name}</b><span>{objectType(registry, item.type)?.label}</span></div><button className="text-button" type="button" disabled={!registry} onClick={() => onEdit(item.id)}>编辑</button></li>)}</ul>}
    {data && !data.items.length && <p className="form-note">没有找到这条资料，可以新建对象。</p>}
    <h4 className="management-history-title">导入记录</h4>
    {historyError && <><p className="form-error" role="alert">{historyError}</p><button type="button" className="text-button" onClick={() => setAttempt(value => value + 1)}>重新读取</button></>}
    <ul className="import-history">{jobs?.map(job => <li key={job.id}><button type="button" onClick={() => onImport(job.id)}><b>{job.filename}</b><span>{statusLabel[job.status]}</span><small>{importDate(job.createdAt)}{job.result && `　新增 ${job.result.created}，更新 ${job.result.updated}，跳过 ${job.result.skipped}`}</small></button></li>)}</ul>
    {!jobs && !historyError && <p className="form-hint" role="status">正在读取导入记录…</p>}
    {jobs?.length === 0 && !historyError && <p className="form-hint">还没有导入记录。</p>}
  </>;
}
