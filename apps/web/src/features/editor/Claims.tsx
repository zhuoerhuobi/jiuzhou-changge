import { useEffect, useState } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import { claimKindLabel, type Claim, type ClaimValue, type Evidence } from '@/lib/knowledge';
import { newId, unknownTime, type EditableClaim, type EditingDraft } from '@/lib/authoring';
import { CertaintyOptions, ObjectPicker, SourcePicker, TimeFields, type Confirm, type UpdateDraft } from './Fields';

export function ClaimsFields({ draft, update, registry, confirm, focusId }: { draft: EditingDraft; update: UpdateDraft; registry: ObjectTypeRegistry; confirm: Confirm; focusId?: string }) {
  const [selected, setSelected] = useState(draft.claims[0]?.id || '');
  useEffect(() => { if (focusId) setSelected(focusId); }, [focusId]);
  const claim = draft.claims.find(item => item.id === selected) || draft.claims[0];
  const patch = (value: Partial<EditableClaim>) => update(current => ({ ...current, claims: current.claims.map(item => item.id === claim.id ? { ...item, ...value } : item) }));
  const properties = registry.types.find(type => type.id === draft.object.type)?.properties || [];
  const property = properties.find(item => item.id === claim?.property);
  return <>
    <div className="editor-section-head"><h2 className="editor-section-title">记载与出处</h2><button type="button" className="button" onClick={() => {
      const id = newId('claim');
      update(current => ({ ...current, object: { ...current.object, claimIds: [...current.object.claimIds, id] }, claims: [...current.claims, { id, subjectId: current.object.id, statement: '', kind: 'source_record', property: null, value: null, relatedIds: [], validTime: null, qualifiers: '', evidenceIds: [], certainty: 'unknown', reviewStatus: 'draft' }] }));
      setSelected(id);
    }}>添加记载</button></div>
    {claim ? <>
      <label>选择记载<select value={claim.id} onChange={event => setSelected(event.target.value)}>{draft.claims.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.statement.slice(0, 55) || '尚未填写陈述'}</option>)}</select></label>
      <div className="field-pair"><label>陈述种类<select value={claim.kind} onChange={event => patch({ kind: event.target.value as Claim['kind'] })}>{Object.entries(claimKindLabel).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label>确定程度<select value={claim.certainty} onChange={event => patch({ certainty: event.target.value as Claim['certainty'] })}><CertaintyOptions /></select></label></div>
      <label>陈述<textarea required rows={4} value={claim.statement} onChange={event => patch({ statement: event.target.value })} /></label>
      <label>限定说明<textarea rows={2} value={claim.qualifiers} onChange={event => patch({ qualifiers: event.target.value })} /></label>
      <TimeFields label="记载适用年代" value={claim.validTime} onChange={validTime => patch({ validTime })} />
      <fieldset className="editor-group"><legend>属性</legend>
        <label>属性名称<select value={claim.property || ''} onChange={event => {
          const property = properties.find(item => item.id === event.target.value);
          const value: ClaimValue | null = property ? property.valueType === 'text' ? { valueType: 'text', text: '' } : property.valueType === 'number' ? { valueType: 'number', number: 0, unit: '' } : property.valueType === 'time' ? { valueType: 'time', time: unknownTime() } : { valueType: 'object', objectId: '' } : null;
          patch({ property: property?.id || null, value });
        }}><option value="">不指定属性</option>{properties.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
        {claim.value?.valueType === 'text' && <label>属性值<input value={claim.value.text || ''} onChange={event => patch({ value: { ...claim.value!, text: event.target.value } })} /></label>}
        {claim.value?.valueType === 'number' && <div className="field-pair"><label>数值<input type="number" step="any" required value={claim.value.number ?? ''} onChange={event => patch({ value: { ...claim.value!, number: event.target.value === '' ? null : Number(event.target.value) } })} /></label><label>单位<input required value={claim.value.unit || ''} onChange={event => patch({ value: { ...claim.value!, unit: event.target.value } })} /></label></div>}
        {claim.value?.valueType === 'time' && <TimeFields label="属性年代" value={claim.value.time} onChange={time => patch({ value: { ...claim.value!, time } })} />}
        {claim.value?.valueType === 'object' && <ObjectPicker label="属性对象" value={claim.value.objectId || null} draft={draft} update={update} types={property?.objectTypes?.length ? property.objectTypes : undefined} onChange={id => patch({ value: { ...claim.value!, objectId: id } })} />}
      </fieldset>
      <fieldset className="editor-group"><legend>记载涉及的其他对象</legend>
        <div className="selected-objects">{claim.relatedIds.map(id => <div className="selected-object" key={id}><b>{[draft.object, ...draft.references].find(item => item.id === id)?.name || id}</b><button type="button" className="text-button" onClick={() => patch({ relatedIds: claim.relatedIds.filter(other => other !== id) })}>移除</button></div>)}</div>
        <ObjectPicker label="添加涉及对象" value={null} draft={draft} update={update} onChange={id => { if (id && !claim.relatedIds.includes(id)) patch({ relatedIds: [...claim.relatedIds, id] }); }} />
      </fieldset>
      <EvidenceFields draft={draft} update={update} claim={claim} />
      <button type="button" className="text-button" onClick={() => confirm('删除这条记载及其出处？其他资料中的引用须先调整。', () => update(current => ({ ...current, object: { ...current.object, claimIds: current.object.claimIds.filter(id => id !== claim.id) }, claims: current.claims.filter(item => item.id !== claim.id), evidence: current.evidence.filter(item => item.claimId !== claim.id) })), '删除记载')}>删除这条记载</button>
    </> : <p className="form-note">添加一条记载，填写材料的说法与出处。</p>}
  </>;
}

function EvidenceFields({ draft, update, claim }: { draft: EditingDraft; update: UpdateDraft; claim: EditableClaim }) {
  const evidence = draft.evidence.filter(item => item.claimId === claim.id);
  const patch = (id: string, value: Partial<Evidence>) => update(current => ({ ...current, evidence: current.evidence.map(item => item.id === id ? { ...item, ...value } : item) }));
  return <fieldset className="editor-group"><legend>出处</legend>
    {evidence.map((item, index) => <div className="editor-entry" key={item.id}>
      <h3>出处 {index + 1}</h3>
      <SourcePicker key={item.id} draft={draft} update={update} value={item.editionId} onChange={editionId => patch(item.id, { editionId })} />
      <label>卷、篇、页或定位<input required value={item.locator} onChange={event => patch(item.id, { locator: event.target.value })} /></label>
      <label>与陈述的关系<select value={item.relation} onChange={event => patch(item.id, { relation: event.target.value as Evidence['relation'] })}><option value="supports">支持</option><option value="refutes">反驳</option><option value="qualifies">限定</option></select></label>
      <label>引句<textarea className="excerpt-input" value={item.excerpt || ''} rows={3} onChange={event => patch(item.id, { excerpt: event.target.value || null })} /></label>
      <label>判断说明<textarea rows={2} value={item.interpretation} onChange={event => patch(item.id, { interpretation: event.target.value })} /></label>
      <label>定位链接<input type="url" value={item.url || ''} onChange={event => patch(item.id, { url: event.target.value || null })} /></label>
      <button type="button" className="text-button" onClick={() => update(current => ({ ...current, evidence: current.evidence.filter(other => other.id !== item.id), claims: current.claims.map(other => other.id === claim.id ? { ...other, evidenceIds: other.evidenceIds.filter(id => id !== item.id) } : other) }))}>移除这条出处</button>
    </div>)}
    <button type="button" className="text-button" onClick={() => {
      const id = newId('evidence');
      update(current => ({ ...current, claims: current.claims.map(item => item.id === claim.id ? { ...item, evidenceIds: [...item.evidenceIds, id] } : item), evidence: [...current.evidence, { id, claimId: claim.id, editionId: '', locator: '', relation: 'supports', excerpt: null, interpretation: '', url: null }] }));
    }}>添加出处</button>
  </fieldset>;
}
