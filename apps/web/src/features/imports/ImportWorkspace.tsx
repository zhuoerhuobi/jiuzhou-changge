import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, errorMessage, useSession } from '@/lib/session';
import { invalidateKnowledge } from '@/lib/useJson';
import { fieldLabel, importDate, kindLabel, recordKey, recordStatusLabel, statusLabel, type ImportDetail, type ImportJob, type ImportRecord, type RecordStatus } from '@/lib/imports';
import { AccountPanel } from '@/features/settings/Accounts';

function FieldValue({ value }: { value: unknown }): ReactNode {
  if (value === null || value === undefined || value === '') return <span className="import-empty">未填写</span>;
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'string' || typeof value === 'number') return <span className="import-field-text">{String(value)}</span>;
  if (Array.isArray(value)) return value.length ? <ul className="import-values">{value.map((item, index) => <li key={index}><FieldValue value={item} /></li>)}</ul> : <span className="import-empty">无</span>;
  return <dl className="import-fields">{Object.entries(value as Record<string, unknown>).map(([name, content]) => <div key={name}><dt>{fieldLabel[name] || name}</dt><dd><FieldValue value={content} /></dd></div>)}</dl>;
}

function RecordComparison({ job, row, onStale }: { job: ImportJob; row: ImportRecord; onStale: () => void }) {
  const { request } = useSession();
  const [detail, setDetail] = useState<ImportDetail | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const stale = useRef(onStale); stale.current = onStale;
  useEffect(() => {
    let active = true; setDetail(null); setError('');
    void request<ImportDetail>(`/api/v1/imports/${job.id}/record?kind=${row.kind}&record_id=${encodeURIComponent(row.id)}`).then(value => {
      if (!active) return; setDetail(value); if (value.stale) stale.current();
    }).catch(cause => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; };
  }, [job.id, job.token, row.kind, row.id, request, attempt]);
  return <section className="import-comparison" aria-label="记录比较">
    <header><span>{kindLabel[row.kind]}</span><h2>{row.title}</h2><small>{row.id}</small></header>
    {row.linked && <p className="form-note">记载或出处的归属关联会同步补齐。</p>}
    {error && <><p className="form-error" role="alert">{error}</p><button type="button" className="button" onClick={() => setAttempt(value => value + 1)}>重新读取</button></>}
    {!detail && !error && <p className="form-note" role="status">正在读取比较内容…</p>}
    {detail && row.status !== 'linked' && <>
      {detail.imageUrl && <img className="import-preview-image" src={detail.imageUrl} alt={row.title} />}
      <div className="import-diff-head"><span>字段</span><b>当前资料</b><b>包内资料</b></div>
      {(row.fields.length ? row.fields : Object.keys(detail.incoming || {})).map(field => <div className="import-diff-row" key={field}>
        <h3>{fieldLabel[field] || field}</h3><div aria-label="当前资料"><FieldValue value={detail.current?.[field]} /></div><div aria-label="包内资料"><FieldValue value={detail.incoming?.[field]} /></div>
      </div>)}
    </>}
  </section>;
}

export function ImportWorkspace({ id, onClose, onOpen }: { id: string; onClose: () => void; onOpen: (id: string) => void }) {
  const { request, session } = useSession();
  const [job, setJob] = useState<ImportJob | null>(null);
  const [loadingJob, setLoadingJob] = useState(id !== 'new');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'upload' | 'check' | 'commit' | 'cancel' | null>(null);
  const [error, setError] = useState('');
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [selectedRecord, setSelectedRecord] = useState('');
  const [filter, setFilter] = useState<RecordStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [resultPage, setResultPage] = useState(0);
  const [stale, setStale] = useState(false);
  const [mobileDetail, setMobileDetail] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const dirty = Boolean(job && JSON.stringify([...selection].sort()) !== JSON.stringify([...job.overwrite].sort()));
  const receive = (value: ImportJob) => {
    setJob(value); setSelection(new Set(value.overwrite)); setStale(false); setError(''); setResultPage(0);
    setSelectedRecord(current => value.records.some(row => recordKey(row) === current) ? current
      : recordKey(value.records.find(row => row.status === 'conflict') || value.records[0] || { kind: '', id: '' }));
  };
  useEffect(() => {
    heading.current?.focus(); if (id === 'new') { setLoadingJob(false); return; }
    setLoadingJob(true);
    let active = true;
    void request<ImportJob>(`/api/v1/imports/${id}`).then(value => { if (active) receive(value); }).catch(cause => { if (active) setError(errorMessage(cause)); }).finally(() => { if (active) setLoadingJob(false); });
    return () => { active = false; };
  }, [id, request]);
  const perform = async (action: NonNullable<typeof busy>, operation: () => Promise<ImportJob>) => {
    setBusy(action); setError('');
    try { const result = await operation(); receive(result); if (result.status === 'committed') invalidateKnowledge(); }
    catch (cause) { setError(errorMessage(cause)); if (cause instanceof ApiError && cause.status === 409) setStale(true); }
    finally { setBusy(null); }
  };
  const records = useMemo(() => job?.records.filter(row => (filter === 'all' || (filter === 'linked' ? row.linked : row.status === filter))
    && `${row.title} ${row.id} ${kindLabel[row.kind]}`.includes(query.trim())) || [], [job, filter, query]);
  const conflictKeys = useMemo(() => (job?.records || []).filter(item => item.status === 'conflict').map(recordKey), [job]);
  useEffect(() => { setPage(0); }, [filter, query, job?.id]);
  const row = job?.records.find(record => recordKey(record) === selectedRecord);
  const canCommit = Boolean(job?.status === 'preview' && job.token && !job.issues.length && !dirty && !stale && session.user && !busy);
  const phase = job?.status === 'committed' ? 3 : !job ? 0 : canCommit || busy === 'commit' ? 2 : 1;
  const busyText = busy === 'upload' || busy === 'check' ? '正在检查…' : busy === 'commit' ? '正在导入…' : busy === 'cancel' ? '正在取消…' : null;
  return <section className="authoring-workspace import-workspace" aria-label="资料包导入">
    <header className="editor-head"><button type="button" className="text-button" disabled={Boolean(busy)} onClick={onClose}>返回阅读</button><div><h1 ref={heading} tabIndex={-1}>导入资料包</h1><p>{job?.filename || file?.name || 'JSON 或 ZIP'}</p></div><span className="import-job-status" role="status">{busyText || (job ? statusLabel[job.status] : '')}</span></header>
    <ol className="import-steps" aria-label="导入步骤">{['选择文件', '检查与比较', '确认导入', '结果'].map((label, index) => <li key={label} aria-current={phase === index ? 'step' : undefined} className={index < phase ? 'is-done' : undefined}>{label}</li>)}</ol>
    {error && <p className="form-error import-error" role="alert">{error}</p>}
    {!session.user && <div className="import-login"><AccountPanel /></div>}
    {loadingJob ? <p className="import-upload form-note" role="status">正在读取导入任务…</p> : !job ? <form className="import-upload edit-form" onSubmit={event => {
      event.preventDefault(); if (!file) return; const data = new FormData(); data.set('file', file);
      void perform('upload', () => request<ImportJob>('/api/v1/imports', 'POST', data));
    }}>
      <h2>选择资料包</h2><label>JSON 或 ZIP 文件<input type="file" accept=".json,.zip" required disabled={Boolean(busy)} onChange={event => {
        const selected = event.target.files?.[0] || null;
        if (selected && selected.size > 100 * 1024 * 1024) { setError('资料包不能超过 100 MB。'); setFile(null); }
        else { setFile(selected); setError(''); }
      }} /></label>
      <p>JSON 沿用现有资料包格式。带新图像时，将 bundle.json 和 media/ 一起打成 ZIP。</p><p className="form-hint">资料包最多 100 MB；ZIP 展开后最多 250 MB、5000 个文件。</p>
      <button className="button is-primary" disabled={!file || Boolean(busy) || !session.user}>{busyText || '检查资料包'}</button>
    </form> : job.status === 'cancelled' ? <div className="import-upload"><h2>任务已取消</h2><button type="button" className="button" onClick={() => { setJob(null); setFile(null); }}>选择其他资料包</button></div> : <>
      {job.status === 'committed' && job.result ? <section className="import-result" aria-label="导入结果"><h2>已导入</h2><p>新增 <b>{job.result.created}</b> 条，更新 <b>{job.result.updated}</b> 条，跳过 <b>{job.result.skipped}</b> 条。</p><small>{importDate(job.result.committedAt)}</small>
        <details><summary>查看变更记录</summary><ul>{job.result.changes?.slice(resultPage * 40, (resultPage + 1) * 40).map(change => <li key={`${change.kind}:${change.id}`}><span>{kindLabel[change.kind]}</span><b>{change.title}</b><small>{change.before === null ? '新增' : `修订 ${change.before} → ${change.after}`}</small>{change.kind === 'objects' && <button className="text-button" type="button" onClick={() => onOpen(change.id)}>查看卷宗</button>}</li>)}</ul>
          {Boolean(job.result.changes && job.result.changes.length > 40) && <div className="import-pagination"><button className="text-button" type="button" disabled={resultPage === 0} onClick={() => setResultPage(value => value - 1)}>上一页</button><span>{resultPage + 1} / {Math.ceil((job.result.changes?.length || 0) / 40)}</span><button className="text-button" type="button" disabled={(resultPage + 1) * 40 >= (job.result.changes?.length || 0)} onClick={() => setResultPage(value => value + 1)}>下一页</button></div>}
        </details>
      </section> : <>
        {job.records.length > 0 && <div className="import-summary"><p>新增 <b>{job.counts.new || 0}</b> 条<span>相同 <b>{job.counts.same || 0}</b> 条</span><span>冲突 <b>{job.counts.conflict || 0}</b> 条</span>{Boolean(job.counts.linked) && <span>关联更新 <b>{job.counts.linked}</b> 条</span>}</p>{conflictKeys.length > 0 ? <div className="import-bulk"><small>已选使用包内 {selection.size} / {conflictKeys.length}</small><button type="button" className="text-button" disabled={Boolean(busy) || selection.size === conflictKeys.length} onClick={() => setSelection(new Set(conflictKeys))}>冲突全部使用包内</button><button type="button" className="text-button" disabled={Boolean(busy) || selection.size === 0} onClick={() => setSelection(new Set())}>全部保留当前</button></div> : <small>冲突默认保留当前资料。</small>}</div>}
        {job.issues.length > 0 && <section className="import-issues" aria-label="检查问题"><h2>检查未通过</h2><ul>{job.issues.map((issue, index) => <li key={index}><b>{issue.path}</b><p>{issue.message}</p></li>)}</ul></section>}
        {(dirty || stale) && <p className="import-recheck" role="status">{stale ? '相关资料已更新，请重新检查。' : '覆盖选择已改变，请检查所选变更。'}</p>}
        {job.records.length > 0 && <div className={`import-layout ${mobileDetail ? 'shows-detail' : ''}`}><div className="import-record-pane" ref={list}>
          <div className="import-filters edit-form"><label>检索记录<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label><label>记录状态<select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}><option value="all">全部</option>{Object.entries(recordStatusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
          <ul className="import-records">{records.slice(page * 40, (page + 1) * 40).map(record => <li key={recordKey(record)} className={selectedRecord === recordKey(record) ? 'is-selected' : undefined}><button type="button" aria-pressed={selectedRecord === recordKey(record)} onClick={() => { setSelectedRecord(recordKey(record)); setMobileDetail(true); }}><small>{kindLabel[record.kind]}<span>{recordStatusLabel[record.status]}</span></small><b>{record.title}</b></button>
            {record.status === 'conflict' && <label className="import-choice"><span className="sr-only">{record.title}的处理方式</span><select aria-label={`${record.title}的处理方式`} value={selection.has(recordKey(record)) ? 'overwrite' : 'keep'} disabled={Boolean(busy)} onChange={event => setSelection(current => { const next = new Set(current); if (event.target.value === 'overwrite') next.add(recordKey(record)); else next.delete(recordKey(record)); return next; })}><option value="keep">保留当前</option><option value="overwrite">使用包内</option></select></label>}
          </li>)}</ul>
          {!records.length && <p className="form-note">没有符合条件的记录。</p>}
          {records.length > 40 && <div className="import-pagination"><button type="button" className="text-button" disabled={page === 0} onClick={() => { setPage(value => value - 1); list.current?.scrollTo({ top: 0 }); }}>上一页</button><span>{page + 1} / {Math.ceil(records.length / 40)}</span><button type="button" className="text-button" disabled={(page + 1) * 40 >= records.length} onClick={() => { setPage(value => value + 1); list.current?.scrollTo({ top: 0 }); }}>下一页</button></div>}
        </div><div className="import-detail-pane">
          {row && <div className="import-mobile-back">
            <button type="button" className="text-button" onClick={() => setMobileDetail(false)}>‹ 返回记录目录</button>
            {row.status === 'conflict' && <label className="import-choice"><span className="sr-only">{row.title}的处理方式</span><select aria-label={`${row.title}的处理方式`} value={selection.has(recordKey(row)) ? 'overwrite' : 'keep'} disabled={Boolean(busy)} onChange={event => setSelection(current => { const next = new Set(current); if (event.target.value === 'overwrite') next.add(recordKey(row)); else next.delete(recordKey(row)); return next; })}><option value="keep">保留当前</option><option value="overwrite">使用包内</option></select></label>}
          </div>}
          {row && <RecordComparison job={job} row={row} onStale={() => setStale(true)} />}
        </div></div>}
      </>}
      <footer className="import-actions">{job.status !== 'committed' ? <><button type="button" className="text-button" disabled={Boolean(busy)} onClick={async () => { setBusy('cancel'); setError(''); try { await request(`/api/v1/imports/${job.id}`, 'DELETE'); receive({ ...job, status: 'cancelled', records: [] }); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(null); } }}>取消任务</button>
        <button type="button" className="button" disabled={Boolean(busy) || !session.user} onClick={() => void perform('check', () => request<ImportJob>(`/api/v1/imports/${job.id}/preview`, 'POST', { overwrite: [...selection] }))}>检查所选变更</button>
        <button type="button" className="button is-primary" disabled={!canCommit} onClick={() => void perform('commit', () => request<ImportJob>(`/api/v1/imports/${job.id}/commit`, 'POST', { token: job.token }))}>{busy === 'commit' ? '正在导入…' : '确认导入'}</button></> : <><button type="button" className="button" onClick={onClose}>返回阅读</button><button type="button" className="button is-primary" onClick={() => { setJob(null); setFile(null); }}>继续导入</button></>}</footer>
    </>}
  </section>;
}
