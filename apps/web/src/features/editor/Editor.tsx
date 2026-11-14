import { useEffect, useRef, useState, type FormEvent } from 'react';
import { newDraft, hasChanges, savePayload, sectionLabels, type EditingDraft, type Section } from '@/lib/authoring';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import { ApiError, errorMessage, useSession } from '@/lib/session';
import { invalidateKnowledge } from '@/lib/useJson';
import { AccountPanel } from '@/features/settings/Accounts';
import { BasicFields, DescriptionFields } from './Basic';
import { ClaimsFields } from './Claims';
import { MediaFields, RelationFields } from './RelationsMedia';
import { EditorPreview } from './Preview';
import type { Confirm } from './Fields';

export function Editor({ id, registry, onClose, onSaved }: { id: string | 'new'; registry: ObjectTypeRegistry; onClose: () => void; onSaved: (id: string) => void }) {
  const { request, session } = useSession();
  const [draft, setDraft] = useState<EditingDraft | null>(null);
  const [original, setOriginal] = useState<EditingDraft | null>(null);
  const [section, setSection] = useState<Section>('basic');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const working = busy || uploading;
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [comparison, setComparison] = useState<EditingDraft | null>(null);
  const [note, setNote] = useState('');
  const [invalidClaim, setInvalidClaim] = useState<string>();
  const [invalidRelation, setInvalidRelation] = useState<string>();
  const [confirmation, setConfirmation] = useState<{ message: string; accept: () => void; label: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const confirm: Confirm = (message, accept, label = '确认') => setConfirmation({ message, accept, label });
  useEffect(() => {
    if (!confirmation) return;
    const element = dialog.current!; const trigger = document.activeElement;
    element.showModal();
    return () => { element.close(); if (trigger instanceof HTMLElement) trigger.focus(); };
  }, [confirmation]);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const dirty = Boolean(draft && original && (hasChanges(draft, original) || note));
  const creating = id === 'new' && !draft?.object.revision;
  const load = async () => {
    const target = id === 'new' && conflict && draft ? draft.object.id : id;
    const value = target === 'new' ? newDraft() : await request<EditingDraft>(`/api/v1/objects/${encodeURIComponent(target)}/editing`);
    setDraft(value); setOriginal(value); setError(''); setConflict(false); setComparison(null); setNote('');
  };
  useEffect(() => { if (!initialized.current) { initialized.current = true; void load().catch(cause => setError(errorMessage(cause))); } heading.current?.focus(); }, []);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  const close = () => { if (dirty) confirm('放弃未保存的修改？', onClose, '放弃修改'); else onClose(); };
  const update = (apply: (current: EditingDraft) => EditingDraft) => setDraft(current => current ? apply(current) : current);
  const save = async (event: FormEvent) => {
    event.preventDefault(); if (!draft || !original) return;
    setBusy(true); setError(''); setConflict(false); setInvalidClaim(undefined); setInvalidRelation(undefined);
    const payload = savePayload(draft, original, note);
    try {
      const saved = await request<EditingDraft>(creating ? '/api/v1/objects' : `/api/v1/objects/${encodeURIComponent(draft.object.id)}/editing`, creating ? 'POST' : 'PUT', payload);
      setDraft(saved); setOriginal(saved); setNote('');
      invalidateKnowledge(); onSaved(saved.object.id);
    } catch (cause) {
      setError(errorMessage(cause));
      if (cause instanceof ApiError) {
        setConflict(cause.status === 409);
        if (Array.isArray(cause.detail)) {
          const area = cause.detail[0]?.loc?.[1];
          const index = cause.detail[0]?.loc?.[2];
          const recordId = (payload as Record<string, unknown>)[area] as { id: string }[] | undefined;
          const id = recordId?.[index]?.id;
          if (area === 'claims') setInvalidClaim(id);
          if (area === 'evidence') setInvalidClaim(draft.evidence.find(item => item.id === id)?.claimId);
          if (area === 'relations') setInvalidRelation(id);
          setSection(area === 'object' || area === 'objects' ? 'basic' : area === 'descriptions' ? 'description' : area === 'relations' ? 'relations' : area === 'media' ? 'media' : 'claims');
          setPreview(false);
        }
      }
      content.current?.scrollTo({ top: 0 });
    } finally { setBusy(false); }
  };
  return <section className={`authoring-workspace ${preview ? 'shows-preview' : ''}`} aria-label="编辑资料">
    <header className="editor-head"><button className="text-button" type="button" disabled={working} onClick={close}>返回阅读</button><div><h1 tabIndex={-1} ref={heading}>{id === 'new' ? '新建资料' : '编辑资料'}</h1><p>{draft?.object.name || ''}</p></div><div className="editor-head-actions"><button type="button" className="button" disabled={working} onClick={close}>取消</button><button type="submit" form="object-editor" className="button is-primary" disabled={working || !draft || !dirty || !session.user}>{busy ? '正在保存…' : uploading ? '正在上传…' : '保存修改'}</button></div></header>
    <div className="editor-mobile-tabs" role="tablist" aria-label="工作区"><button type="button" role="tab" aria-selected={!preview} onClick={() => setPreview(false)}>编辑</button><button type="button" role="tab" aria-selected={preview} onClick={() => setPreview(true)}>预览</button></div>
    <div className="editor-layout">
      <nav className="editor-nav" aria-label="资料栏目">{(Object.keys(sectionLabels) as Section[]).map(key => <button type="button" key={key} aria-current={section === key ? 'page' : undefined} disabled={working} onClick={() => { setSection(key); content.current?.scrollTo({ top: 0 }); }}>{sectionLabels[key]}</button>)}</nav>
      <div className="editor-content" ref={content}>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!session.user && <AccountPanel />}
        {conflict && draft && <div className="conflict-actions"><button type="button" className="button" onClick={async () => {
          try { setComparison(await request<EditingDraft>(`/api/v1/objects/${encodeURIComponent(draft.object.id)}/editing`)); } catch (cause) { setError(errorMessage(cause)); }
        }}>查看当前资料</button><button type="button" className="text-button" onClick={() => {
          confirm('放弃未保存的修改并重新载入？', () => void load().catch(cause => setError(errorMessage(cause))), '放弃并载入');
        }}>重新载入</button></div>}
        {comparison && <details className="conflict-comparison" open><summary>当前已保存资料（你的输入仍保留）</summary><EditorPreview draft={comparison} registry={registry} /></details>}
        {!draft && !error && <p role="status" className="form-note">正在读取资料…</p>}
        {!draft && error && <button type="button" className="button" onClick={() => void load().catch(cause => setError(errorMessage(cause)))}>重新读取</button>}
        {draft && <form id="object-editor" className="edit-form" noValidate onSubmit={event => void save(event)}><fieldset className="editor-fields" disabled={working}>
          {section === 'basic' && <BasicFields draft={draft} update={update} registry={registry} creating={creating} />}
          {section === 'description' && <DescriptionFields draft={draft} update={update} confirm={confirm} />}
          {section === 'claims' && <ClaimsFields draft={draft} update={update} registry={registry} confirm={confirm} focusId={invalidClaim} />}
          {section === 'relations' && <RelationFields draft={draft} update={update} registry={registry} confirm={confirm} focusId={invalidRelation} />}
          {section === 'media' && <MediaFields draft={draft} update={update} onBusy={setUploading} confirm={confirm} />}
          <label className="revision-note">修订说明<input value={note} maxLength={1000} onChange={event => setNote(event.target.value)} /></label>
        </fieldset></form>}
      </div>
      <aside className="editor-preview-pane">{draft && <EditorPreview draft={draft} registry={registry} />}</aside>
    </div>
    {confirmation && <dialog className="editor-confirm" ref={dialog} aria-labelledby="editor-confirm-heading" onCancel={event => { event.preventDefault(); setConfirmation(null); }}>
      <h2 id="editor-confirm-heading">{confirmation.message}</h2><div className="form-actions"><button type="button" className="button" autoFocus onClick={() => setConfirmation(null)}>继续编辑</button><button type="button" className="button is-primary" onClick={() => { setConfirmation(null); confirmation.accept(); }}>{confirmation.label}</button></div>
    </dialog>}
  </section>;
}
