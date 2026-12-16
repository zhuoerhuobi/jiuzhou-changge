import { useEffect, useState } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { Media, Relation } from '@/lib/knowledge';
import { newId, type EditingDraft } from '@/lib/authoring';
import { errorMessage, useSession } from '@/lib/session';
import { ClaimChecks, ObjectPicker, TimeFields, type Confirm, type UpdateDraft } from './Fields';

export function RelationFields({ draft, update, registry, confirm, focusId }: { draft: EditingDraft; update: UpdateDraft; registry: ObjectTypeRegistry; confirm: Confirm; focusId?: string }) {
  const [selected, setSelected] = useState(draft.relations[0]?.id || '');
  useEffect(() => { if (focusId) setSelected(focusId); }, [focusId]);
  const relation = draft.relations.find(item => item.id === selected) || draft.relations[0];
  const outgoing = relation?.fromId === draft.object.id;
  const definitions = registry.relationTypes.filter(type => (outgoing ? type.fromTypes : type.toTypes).includes(draft.object.type));
  const definition = registry.relationTypes.find(type => type.id === relation?.relationType);
  const patch = (value: Partial<Relation>) => update(current => ({ ...current, relations: current.relations.map(item => item.id === relation.id ? { ...item, ...value } : item) }));
  const nameOf = (id: string) => [draft.object, ...draft.references].find(item => item.id === id)?.name || id || '尚未选择对象';
  return <>
    <div className="editor-section-head"><h2 className="editor-section-title">关系</h2><button type="button" className="button" onClick={() => {
      const id = newId('relation'); const definition = registry.relationTypes.find(type => type.fromTypes.includes(draft.object.type))!;
      update(current => ({ ...current, relations: [...current.relations, { id, relationType: definition.id, fromId: current.object.id, toId: '', validTime: null, claimIds: [], participation: null }] })); setSelected(id);
    }}>添加关系</button></div>
    {relation ? <>
      <label>选择关系<select value={relation.id} onChange={event => setSelected(event.target.value)}>{draft.relations.map(item => <option key={item.id} value={item.id}>{registry.relationTypes.find(type => type.id === item.relationType)?.label} · {nameOf(item.fromId)} / {nameOf(item.toId)}</option>)}</select></label>
      <div className="field-pair"><label>当前对象在关系中<select value={outgoing ? 'from' : 'to'} onChange={() => {
        const candidates = registry.relationTypes.filter(type => (outgoing ? type.toTypes : type.fromTypes).includes(draft.object.type));
        const next = candidates.find(type => type.id === relation.relationType) || candidates[0];
        patch({ fromId: relation.toId, toId: relation.fromId, relationType: next.id, ...(next.id !== 'participated' ? { participation: null } : {}) });
      }}><option value="from">前一项</option><option value="to">后一项</option></select></label>
      <label>关系类型<select value={relation.relationType} onChange={event => patch({ relationType: event.target.value, ...(event.target.value !== 'participated' ? { participation: null } : {}) })}>{definitions.map(item => <option key={item.id} value={item.id}>{outgoing ? item.label : item.inverseLabel}</option>)}</select></label></div>
      <p className="relation-reading">{nameOf(relation.fromId)} · {definition?.label} · {nameOf(relation.toId)}</p>
      <ObjectPicker key={`${relation.id}:${outgoing}`} label="另一方对象" value={(outgoing ? relation.toId : relation.fromId) || null} draft={draft} update={update} types={outgoing ? definition?.toTypes : definition?.fromTypes} onChange={id => patch(outgoing ? { toId: id || '' } : { fromId: id || '' })} />
      <TimeFields label="关系年代" value={relation.validTime} onChange={validTime => patch({ validTime })} />
      <label>关系简述<textarea rows={4} value={relation.summary ?? ''} onChange={event => patch({ summary: event.target.value || null })} /></label>
      <ClaimChecks draft={draft} value={relation.claimIds} onChange={claimIds => patch({ claimIds })} />
      <p className="form-hint">依据须同时记载双方；可在“记载与出处”中补充涉及对象。</p>
      {relation.relationType === 'participated' && <fieldset className="editor-group"><legend>参与身份</legend>
        <label>角色<input value={relation.participation?.role || ''} onChange={event => patch({ participation: { role: event.target.value, sideId: relation.participation?.sideId || null } })} /></label>
        <ObjectPicker label="所属阵营" value={relation.participation?.sideId || null} draft={draft} update={update} types={['person', 'group', 'polity']} onChange={sideId => patch({ participation: { role: relation.participation?.role || '', sideId } })} />
        {relation.participation && <button type="button" className="text-button" onClick={() => patch({ participation: null })}>移除参与身份</button>}
      </fieldset>}
      <button type="button" className="text-button" onClick={() => confirm('删除这条关系？', () => update(current => ({ ...current, relations: current.relations.filter(item => item.id !== relation.id) })), '删除关系')}>删除这条关系</button>
    </> : <p className="form-note">添加关系，并选择同时记载双方的依据。</p>}
  </>;
}

const mediaKinds: Record<string, string> = { photo: '照片', rubbing: '拓片', drawing: '绘图', scan: '扫描图', map: '地图', other: '其他图像', article: '文章链接', gallery: '图集链接' };
export function MediaFields({ draft, update, onBusy, confirm }: { draft: EditingDraft; update: UpdateDraft; onBusy: (busy: boolean) => void; confirm: Confirm }) {
  const { request } = useSession();
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const patch = (id: string, value: Partial<Media>) => update(current => ({ ...current, media: current.media.map(item => item.id === id ? { ...item, ...value } : item) }));
  return <>
    <h2 className="editor-section-title">图像</h2>
    {error && <p className="form-error" role="alert">{error}</p>}
    <label className="upload-image">{uploading ? '正在处理图像…' : '上传图像'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={async event => {
      const file = event.currentTarget.files?.[0]; if (!file) return;
      const input = event.currentTarget; setUploading(true); onBusy(true); setError('');
      try {
        const form = new FormData(); form.set('file', file);
        const image = await request<{ file: string }>('/api/v1/media/uploads', 'POST', form);
        update(current => ({ ...current, media: [...current.media, { id: newId('media'), objectId: current.object.id, kind: 'photo', file: image.file, sourceUrl: '', pageUrl: '', caption: '', creator: '', license: '', primary: !current.media.some(item => item.primary) }] }));
      } catch (cause) { setError(errorMessage(cause)); }
      finally { setUploading(false); onBusy(false); input.value = ''; }
    }} /></label>
    <p className="form-hint">JPEG、PNG、WebP，单张不超过 10 MB。</p>
    {draft.media.map(item => <fieldset className="editor-group" key={item.id}><legend>{item.file ? '图像资料' : '外部图文'}</legend>
      {item.file && <img className="editor-image" src={`/${item.file}`} alt={item.caption || '本次上传的图像'} />}
      <label>说明<textarea required value={item.caption} onChange={event => patch(item.id, { caption: event.target.value })} /></label>
      <label>类型<select value={item.kind} onChange={event => patch(item.id, { kind: event.target.value })}>{Object.entries(mediaKinds).filter(([kind]) => item.file ? !['article', 'gallery'].includes(kind) : ['article', 'gallery'].includes(kind)).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label>来源页<input type="url" required pattern="https://.*" value={item.pageUrl} onChange={event => patch(item.id, { pageUrl: event.target.value })} /></label>
      {item.file && <label>原图地址<input type="url" required pattern="https://.*" value={item.sourceUrl || ''} onChange={event => patch(item.id, { sourceUrl: event.target.value })} /></label>}
      <div className="field-pair"><label>创作者<input value={item.creator} onChange={event => patch(item.id, { creator: event.target.value })} /></label><label>许可<input required={Boolean(item.file)} value={item.license} onChange={event => patch(item.id, { license: event.target.value })} /></label></div>
      {item.file && <label className="check-field"><input type="checkbox" checked={item.primary} onChange={event => update(current => ({ ...current, media: current.media.map(other => ({ ...other, primary: other.id === item.id ? event.target.checked : event.target.checked ? false : other.primary })) }))} />用作主图</label>}
      <button type="button" className="text-button" onClick={() => confirm('从对象中移除这条图像资料？', () => update(current => ({ ...current, media: current.media.filter(other => other.id !== item.id) })), '移除图像资料')}>移除图像资料</button>
    </fieldset>)}
    <button type="button" className="text-button" onClick={() => update(current => ({ ...current, media: [...current.media, { id: newId('media'), objectId: current.object.id, kind: 'article', file: null, sourceUrl: null, pageUrl: '', caption: '', creator: '', license: '', primary: false }] }))}>添加文章或图集链接</button>
  </>;
}
