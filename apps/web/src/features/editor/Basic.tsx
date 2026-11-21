import { useState } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import { newId, type EditableFootprint, type EditingDraft } from '@/lib/authoring';
import { ClaimChecks, SourcePicker, TimeFields, type Confirm, type UpdateDraft } from './Fields';

export function BasicFields({ draft, update, registry, creating }: { draft: EditingDraft; update: UpdateDraft; registry: ObjectTypeRegistry; creating: boolean }) {
  const object = draft.object;
  const [namespace, setNamespace] = useState('');
  const [identifier, setIdentifier] = useState('');
  const patch = (value: Partial<typeof object>) => update(current => ({ ...current, object: { ...current.object, ...value } }));
  const point = (index: number, value: Partial<EditableFootprint>) => update(current => ({ ...current, object: { ...current.object, footprints: current.object.footprints.map((item, i) => i === index ? { ...item, ...value } : item) } }));
  return <>
    <h2 className="editor-section-title">基本资料</h2>
    <div className="field-pair object-name-fields"><label>名称<input required value={object.name} onChange={event => patch({ name: event.target.value })} /></label>
      <label>类型<select disabled={!creating} value={object.type} onChange={event => patch({ type: event.target.value })}>{registry.types.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}</select></label></div>
    <TimeFields label="对象年代" value={object.validTime} onChange={validTime => patch({ validTime })} />
    <fieldset className="editor-group"><legend>别名与分期名称</legend>
      {object.names.map((item, index) => <div className="editor-entry" key={index}>
        <label>名称<input required value={item.name} onChange={event => patch({ names: object.names.map((name, i) => i === index ? { ...name, name: event.target.value } : name) })} /></label>
        <TimeFields label="名称适用年代" value={item.validTime} onChange={validTime => patch({ names: object.names.map((name, i) => i === index ? { ...name, validTime } : name) })} />
        <ClaimChecks draft={draft} value={item.claimIds} onChange={claimIds => patch({ names: object.names.map((name, i) => i === index ? { ...name, claimIds } : name) })} />
        <button type="button" className="text-button" onClick={() => patch({ names: object.names.filter((_, i) => i !== index) })}>移除这个名称</button>
      </div>)}
      <button type="button" className="text-button" onClick={() => patch({ names: [...object.names, { name: '', validTime: null, claimIds: [] }] })}>添加名称</button>
    </fieldset>
    <fieldset className="editor-group"><legend>外部编号</legend>
      {Object.entries(object.externalIds || {}).map(([key, value]) => <div className="inline-field" key={key}><label>{key}<input value={value} onChange={event => patch({ externalIds: { ...object.externalIds, [key]: event.target.value } })} /></label><button type="button" className="text-button" onClick={() => patch({ externalIds: Object.fromEntries(Object.entries(object.externalIds || {}).filter(([name]) => name !== key)) })}>移除</button></div>)}
      <div className="field-pair"><label>编号来源<input value={namespace} onChange={event => setNamespace(event.target.value)} placeholder="如 wikidata、cbdb" /></label><label>编号<input value={identifier} onChange={event => setIdentifier(event.target.value)} /></label></div>
      <button type="button" className="text-button" disabled={!namespace.trim() || !identifier.trim() || Object.hasOwn(object.externalIds || {}, namespace.trim())} onClick={() => { patch({ externalIds: { ...object.externalIds, [namespace.trim()]: identifier.trim() } }); setNamespace(''); setIdentifier(''); }}>添加编号</button>
    </fieldset>
    {object.footprints.map((footprint, index) => footprint.form === 'point' ? <fieldset className="editor-group" key={index}><legend>点位 {index + 1}</legend>
      <div className="field-pair"><label>经度<input type="number" step="any" min={-180} max={180} required value={footprint.longitude ?? ''} onChange={event => point(index, { longitude: event.target.value === '' ? null : Number(event.target.value) })} /></label><label>纬度<input type="number" step="any" min={-90} max={90} required value={footprint.latitude ?? ''} onChange={event => point(index, { latitude: event.target.value === '' ? null : Number(event.target.value) })} /></label></div>
      <div className="field-pair"><label>位置精度<select value={footprint.precision} onChange={event => point(index, { precision: event.target.value as EditableFootprint['precision'] })}><option value="exact">明确点位</option><option value="approximate">近似点位</option><option value="schematic">示意点位</option></select></label><label>位置性质<select value={footprint.nature} onChange={event => point(index, { nature: event.target.value })}><option value="location">位置</option><option value="seat">治所</option><option value="territory">疆域</option><option value="influence">影响范围</option><option value="administration">行政区划</option></select></label></div>
      <TimeFields label="点位年代" value={footprint.validTime} onChange={validTime => point(index, { validTime })} />
      <ClaimChecks draft={draft} value={(footprint as EditableFootprint).claimIds || []} onChange={claimIds => point(index, { claimIds })} />
      <label>来源<select value={(footprint as EditableFootprint).sourceId || ''} onChange={event => point(index, { sourceId: event.target.value || null })}><option value="">选择来源，或勾选所据记载</option>{draft.sources.map(source => <option value={source.id} key={source.id}>{source.title}</option>)}</select></label>
      <button type="button" className="text-button" onClick={() => patch({ footprints: object.footprints.filter((_, i) => i !== index) })}>移除点位</button>
    </fieldset> : <p className="form-hint" key={index}>{footprint.form === 'region' ? '区域' : '路线'}记录 {index + 1} · 在地图资料中维护</p>)}
    {registry.types.find(type => type.id === object.type)?.spatial.includes('point') && <button type="button" className="text-button" onClick={() => patch({ footprints: [...object.footprints, { form: 'point', precision: 'approximate', nature: 'location', longitude: null, latitude: null, validTime: null, claimIds: [], sourceId: null } as EditableFootprint] })}>添加点位</button>}
  </>;
}

export function DescriptionFields({ draft, update, confirm }: { draft: EditingDraft; update: UpdateDraft; confirm: Confirm }) {
  const description = draft.descriptions[0];
  const patch = (value: Partial<NonNullable<typeof description>>) => update(current => ({ ...current, descriptions: current.descriptions.map(item => ({ ...item, ...value })) }));
  return <>
    <h2 className="editor-section-title">概述</h2>
    {!description ? <button type="button" className="button" onClick={() => update(current => ({ ...current, descriptions: [{ id: newId('description'), objectId: current.object.id, text: '', claimIds: [], passages: [], authoring: { method: '在线整理', aiAssisted: false, note: '' } }] }))}>撰写概述</button> : <>
      <label>概述文字<textarea className="description-text" rows={14} required placeholder="空行分段；长文可自第二段起用 ### 小标题，引文用 > 开头" value={description.text} onChange={event => patch({ text: event.target.value })} /></label>
      <ClaimChecks draft={draft} value={description.claimIds} onChange={claimIds => patch({ claimIds })} />
      <PassageFields draft={draft} update={update} />
      <label className="check-field"><input type="checkbox" checked={description.authoring.aiAssisted} onChange={event => patch({ authoring: { ...description.authoring, aiAssisted: event.target.checked } })} />AI 辅助整理</label>
      <button type="button" className="text-button" onClick={() => confirm('移除这段概述？', () => update(current => ({ ...current, descriptions: [] })), '移除概述')}>移除概述</button>
    </>}
  </>;
}

function PassageFields({ draft, update }: { draft: EditingDraft; update: UpdateDraft }) {
  const description = draft.descriptions[0];
  const passages = description.passages || [];
  const patch = (index: number, value: Partial<(typeof passages)[number]>) => update(current => ({ ...current, descriptions: current.descriptions.map(item => ({ ...item, passages: (item.passages || []).map((passage, i) => i === index ? { ...passage, ...value } : passage) })) }));
  return <fieldset className="editor-group"><legend>所据篇章</legend>
    {passages.map((passage, index) => <div className="editor-entry" key={index}>
      <SourcePicker draft={draft} update={update} value={passage.editionId} onChange={editionId => patch(index, { editionId })} />
      <label>卷篇或定位<input required value={passage.locator} onChange={event => patch(index, { locator: event.target.value })} /></label>
      <button type="button" className="text-button" onClick={() => update(current => ({ ...current, descriptions: current.descriptions.map(item => ({ ...item, passages: (item.passages || []).filter((_, i) => i !== index) })) }))}>移除篇章</button>
    </div>)}
    <button type="button" className="text-button" onClick={() => patchPassages([...passages, { editionId: '', locator: '' }])}>添加所据篇章</button>
  </fieldset>;
  function patchPassages(value: typeof passages) { update(current => ({ ...current, descriptions: current.descriptions.map(item => ({ ...item, passages: value })) })); }
}
