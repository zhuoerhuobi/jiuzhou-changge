import { useState } from 'react';
import type { EditingDraft } from '@/lib/authoring';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import { claimKindLabel, timeLabel } from '@/lib/knowledge';
import { safeSourceUrl } from '@/lib/atlas';
import { lifeSpan } from '@/lib/objects';
import { spanLabel } from '@/lib/time';
import { Eyebrow, Portrait, Seal } from '@/ui/marks';
import { Prose } from '@/ui/Prose';

/** 只读预览直接使用本次表单里的资料，不请求已保存的旧记录。 */
export function EditorPreview({ draft, registry }: { draft: EditingDraft; registry: ObjectTypeRegistry }) {
  const [tab, setTab] = useState('summary');
  const image = draft.media.find(item => item.primary && item.file);
  const life = draft.object.type === 'person' ? lifeSpan(draft) : undefined;
  const nameOf = (id: string) => [draft.object, ...draft.references].find(item => item.id === id)?.name || id;
  return <section className="editor-preview" aria-label="卷宗预览">
    <p className="preview-label">卷宗预览</p>
    <div className="preview-title"><Seal registry={registry} type={draft.object.type} /><h2>{draft.object.name || '未命名对象'}</h2></div>
    <p className="preview-time">{life ? `${life.label} ${spanLabel(life.start, life.end)}` : timeLabel(draft.object.validTime)}</p>
    <div className="tabs" role="tablist" aria-label="预览内容">{[['summary', '概要'], ['relations', '关系'], ['evidence', '证据']].map(([id, label]) => <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
    {tab === 'summary' && <div className="preview-body">
      {image ? <figure><img src={`/${image.file}`} alt={image.caption} /><figcaption>{image.caption}</figcaption></figure> : draft.object.type === 'person' && <Portrait id={draft.object.id} name={draft.object.name} />}
      {draft.descriptions[0] && <Prose text={draft.descriptions[0].text} className="folio-prose" />}
      {draft.object.names.length > 0 && <p className="preview-aliases">{draft.object.names.map(item => item.name).filter(Boolean).join('、')}</p>}
      {draft.descriptions[0]?.passages?.map((passage, index) => { const edition = draft.editions.find(item => item.id === passage.editionId); const source = draft.sources.find(item => item.id === edition?.sourceId); return <p className="form-hint" key={index}>{source?.title} {edition?.label} {passage.locator}</p>; })}
      {draft.media.filter(item => item !== image).map(item => <figure key={item.id}>{item.file && <img src={`/${item.file}`} alt={item.caption} />}<figcaption>{item.caption}</figcaption></figure>)}
    </div>}
    {tab === 'relations' && <ul className="preview-relations">{draft.relations.map(item => <li key={item.id}><b>{nameOf(item.fromId)}</b><span>{registry.relationTypes.find(type => type.id === item.relationType)?.label}</span><b>{nameOf(item.toId)}</b><small>{timeLabel(item.validTime)}</small></li>)}</ul>}
    {tab === 'evidence' && <div className="preview-body">{draft.claims.map(claim => <article className="claim" key={claim.id}><header className="claim-head"><span className="claim-kind">{claimKindLabel[claim.kind]}</span><span>{timeLabel(claim.validTime)}</span></header><p className="claim-statement">{claim.statement}</p>{claim.qualifiers && <p className="claim-qualifier">{claim.qualifiers}</p>}
      {draft.evidence.filter(item => item.claimId === claim.id).map(item => { const edition = draft.editions.find(edition => edition.id === item.editionId); const source = draft.sources.find(source => source.id === edition?.sourceId); const url = safeSourceUrl(item.url || edition?.url || undefined); return <div className="preview-citation" key={item.id}><Eyebrow>{source?.title || '尚未选择来源'}</Eyebrow>{edition && <small>{edition.label}</small>}<p>{item.locator}</p>{item.excerpt && <blockquote className="ev-excerpt">{item.excerpt}</blockquote>}{url && <a href={url} target="_blank" rel="noreferrer">查看出处</a>}</div>; })}
    </article>)}</div>}
  </section>;
}
