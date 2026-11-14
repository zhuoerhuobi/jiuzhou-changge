import { useEffect, useState } from 'react';
import type { Edition, HistoricalTime, KnowledgeObject, Source } from '@/lib/knowledge';
import { signedYear } from '@/lib/knowledge';
import { newId, unknownTime, type EditingDraft, type Stored } from '@/lib/authoring';
import { isRecord, useJson } from '@/lib/useJson';
import { errorMessage, useSession } from '@/lib/session';

export type UpdateDraft = (update: (draft: EditingDraft) => EditingDraft) => void;
export type Confirm = (message: string, accept: () => void, label?: string) => void;

export function TimeFields({ label, value, onChange }: { label: string; value: HistoricalTime | null | undefined; onChange: (value: HistoricalTime | null) => void }) {
  const year = (text: string) => text === '' ? null : { era: text.startsWith('-') ? 'BCE' as const : 'CE' as const, year: Math.abs(Number(text)) };
  const update = (patch: Partial<HistoricalTime>) => onChange({ ...value!, ...patch });
  return <fieldset className="editor-group"><legend>{label}</legend>
    {!value ? <button type="button" className="text-button" onClick={() => onChange(unknownTime())}>填写年代</button> : <>
      <div className="field-pair"><label>年代精度<select value={value.precision} onChange={event => {
        const precision = event.target.value as HistoricalTime['precision'];
        update({ precision, ...(precision === 'unknown' ? { start: null, end: null } : precision === 'year' ? { end: null } : {}) });
      }}><option value="unknown">未详</option><option value="year">单年</option><option value="range">区间</option></select></label>
      <label>确定程度<select value={value.certainty || 'unknown'} onChange={event => update({ certainty: event.target.value })}><CertaintyOptions /></select></label></div>
      {value.precision !== 'unknown' && <div className="field-pair"><label>{value.precision === 'year' ? '年份' : '起年'}<input type="number" step="1" value={value.start ? signedYear(value.start) : ''} onChange={event => update({ start: year(event.target.value) })} /></label>
        {value.precision === 'range' && <label>止年<input type="number" step="1" value={value.end ? signedYear(value.end) : ''} onChange={event => update({ end: year(event.target.value) })} /></label>}</div>}
      <label>原始纪年<input value={value.originalText || ''} required onChange={event => update({ originalText: event.target.value })} /></label>
      <label>换算依据<input value={value.conversionBasis || ''} onChange={event => update({ conversionBasis: event.target.value || null })} /></label>
      <div className="field-bottom"><small className="form-hint">公元前年份填负数，无公元 0 年；未知一端留空。</small><button type="button" className="text-button" onClick={() => onChange(null)}>移除年代</button></div>
    </>}
  </fieldset>;
}

export function CertaintyOptions() {
  return <><option value="certain">确定</option><option value="approximate">近似</option><option value="disputed">有争议</option><option value="unknown">未定</option></>;
}

export function ClaimChecks({ draft, value, onChange, label = '所据记载' }: { draft: EditingDraft; value: string[]; onChange: (ids: string[]) => void; label?: string }) {
  const choices = [...draft.claims.map(claim => ({ id: claim.id, statement: claim.statement || '尚未填写陈述' })),
    ...value.filter(id => !draft.claims.some(claim => claim.id === id)).map(id => ({ id, statement: draft.referenceClaims.find(claim => claim.id === id)?.statement || '已移除的记载，请取消引用' }))];
  return <fieldset className="editor-group claim-choices"><legend>{label}</legend>
    {choices.length ? choices.map(claim => <label className="check-field" key={claim.id}><input type="checkbox" checked={value.includes(claim.id)} onChange={event => onChange(event.target.checked ? [...value, claim.id] : value.filter(id => id !== claim.id))} /><span>{claim.statement}</span></label>)
      : <p className="form-hint">先在“记载与出处”中添加记载。</p>}
  </fieldset>;
}

export function ObjectPicker({ label, value, draft, update, onChange, types }: { label: string; value: string | null; draft: EditingDraft; update: UpdateDraft; onChange: (id: string | null) => void; types?: string[] }) {
  const { request } = useSession();
  const [pickError, setPickError] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const timer = window.setTimeout(() => setSearch(query.trim()), 200); return () => window.clearTimeout(timer); }, [query]);
  const { data, error } = useJson(search ? `/api/v1/objects?q=${encodeURIComponent(search)}&limit=20` : null, (value): value is { items: KnowledgeObject[] } => isRecord(value) && Array.isArray(value.items));
  const selected = [draft.object, ...draft.references].find(item => item.id === value);
  return <div className="object-picker"><label>{label}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索对象名称" autoComplete="off" /></label>
    {value && <div className="selected-object"><b>{selected?.name || value}</b><button type="button" className="text-button" onClick={() => onChange(null)}>移除</button></div>}
    {pickError && <p className="form-error" role="alert">{pickError}</p>}
    {query && <ul className="picker-results">{data?.items.filter(item => !types || types.includes(item.type)).map(item => <li key={item.id}><button type="button" onClick={async () => {
      try {
        const object = await request<KnowledgeObject>(`/api/v1/objects/${encodeURIComponent(item.id)}`);
        update(current => ({ ...current, references: current.references.some(ref => ref.id === object.id) ? current.references : [...current.references, object] }));
        onChange(object.id); setQuery(''); setSearch(''); setPickError('');
      } catch (cause) { setPickError(errorMessage(cause)); }
    }}>{item.name}</button></li>)}{data && !data.items.some(item => !types || types.includes(item.type)) && <li className="form-hint">没有符合类型的对象。</li>}{error && <li className="form-hint">检索失败，请重新输入。</li>}</ul>}
  </div>;
}

function SourceCreate({ draft, update, onCreated, onCancel, sourceId }: { draft: EditingDraft; update: UpdateDraft; onCreated: (edition: string) => void; onCancel: () => void; sourceId?: string }) {
  const existing = draft.sources.find(source => source.id === sourceId);
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState('text');
  const [creators, setCreators] = useState('');
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  return <fieldset className="editor-group source-create"><legend>{existing ? '补建版本' : '补建来源与版本'}</legend>
    {!existing && <><label>书名或来源名<input value={title} onChange={event => setTitle(event.target.value)} /></label>
      <div className="field-pair"><label>来源类型<select value={sourceType} onChange={event => setSourceType(event.target.value)}><option value="text">文献</option><option value="archaeology">考古材料</option><option value="research">研究</option><option value="dataset">数据集</option><option value="other">其他</option></select></label>
      <label>作者<input value={creators} onChange={event => setCreators(event.target.value)} placeholder="多人用顿号分隔" /></label></div></>}
    <label>版本名称<input value={label} onChange={event => setLabel(event.target.value)} /></label>
    <label>版本链接<input type="url" pattern="https?://.+" value={url} onChange={event => setUrl(event.target.value)} /></label>
    <div className="form-actions"><button type="button" className="text-button" onClick={onCancel}>取消补建</button><button type="button" className="button" disabled={!(existing || title.trim()) || !label.trim()} onClick={event => {
      const invalid = [...event.currentTarget.closest('fieldset')!.querySelectorAll('input')].find(input => !input.checkValidity());
      if (invalid) { invalid.reportValidity(); return; }
      const source: Stored<Source> = existing || { id: newId('source'), title: title.trim(), creators: creators.split('、').filter(Boolean), sourceType, url: url || null, coverage: '' };
      const edition: Stored<Edition> = { id: newId('edition'), sourceId: source.id, label: label.trim(), url: url || null };
      update(current => ({ ...current, sources: existing ? current.sources : [...current.sources, source], editions: [...current.editions, edition] }));
      onCreated(edition.id);
    }}>加入本次修订</button></div>
  </fieldset>;
}

export function SourcePicker({ draft, update, value, onChange }: { draft: EditingDraft; update: UpdateDraft; value: string; onChange: (id: string) => void }) {
  const currentEdition = draft.editions.find(item => item.id === value);
  const [selectedSource, setSelectedSource] = useState(currentEdition?.sourceId || '');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState<'source' | 'edition' | null>(null);
  useEffect(() => { if (currentEdition) setSelectedSource(currentEdition.sourceId); }, [value, currentEdition?.sourceId]);
  const sources = useJson(`/api/v1/authoring/sources?q=${encodeURIComponent(query)}`, (value): value is Stored<Source>[] => Array.isArray(value));
  const editions = useJson(selectedSource ? `/api/v1/authoring/editions?source_id=${encodeURIComponent(selectedSource)}` : null, (value): value is Stored<Edition>[] => Array.isArray(value));
  const sourceOptions = [...new Map([...draft.sources, ...(sources.data || [])].map(item => [item.id, item])).values()];
  const editionOptions = [...new Map([...draft.editions, ...(editions.data || [])].filter(item => item.sourceId === selectedSource).map(item => [item.id, item])).values()];
  return <div className="source-picker">
    <label>检索来源<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <label>来源<select value={selectedSource} onChange={event => {
      const id = event.target.value; setSelectedSource(id); onChange('');
      const source = sourceOptions.find(item => item.id === id);
      if (source && !draft.sources.some(item => item.id === id)) update(current => ({ ...current, sources: [...current.sources, source] }));
    }}><option value="">选择来源</option>{sourceOptions.map(source => <option value={source.id} key={source.id}>{source.title}</option>)}</select></label>
    {selectedSource && <label>版本<select value={value} onChange={event => {
      const id = event.target.value; const edition = editionOptions.find(item => item.id === id);
      if (edition && !draft.editions.some(item => item.id === id)) update(current => ({ ...current, editions: [...current.editions, edition] }));
      onChange(id);
    }}><option value="">选择版本</option>{editionOptions.map(edition => <option value={edition.id} key={edition.id}>{edition.label}</option>)}</select></label>}
    {(sources.error || editions.error) && <p className="form-error">出处载入失败，请重新选择来源。</p>}
    {!creating && <div className="source-create-actions"><button type="button" className="text-button" onClick={() => setCreating('source')}>补建来源</button>{selectedSource && <button type="button" className="text-button" onClick={() => setCreating('edition')}>补建版本</button>}</div>}
    {creating && <SourceCreate draft={draft} update={update} sourceId={creating === 'edition' ? selectedSource : undefined} onCancel={() => setCreating(null)} onCreated={id => {
      // New IDs are stable for the whole revision; no separate write occurs here.
      setCreating(null); onChange(id);
    }} />}
  </div>;
}
