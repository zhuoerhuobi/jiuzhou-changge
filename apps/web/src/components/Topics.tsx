import { useEffect, useState } from 'react';
import type { ObjectTypeRegistry } from '../lib/catalog';
import { citationsOf, timeLabel, useTopic, useTopics, type Authoring, type Claim, type Composition } from '../lib/knowledge';
import { compactYear } from '../lib/time';
import { LensSheet } from './Lenses';
import { Seal, VariantMark } from './marks';

/** AI 整理的文字另加标识，不冒充史料原文；方法写在旁边。 */
export function AuthoringTag({ authoring }: { authoring: Authoring }) {
  if (!authoring.aiAssisted) return null;
  return <span className="ai-tag" title={authoring.method}>AI 整理</span>;
}

/** 一组主张及其出处，数据取自专题或导览的组合结果。 */
export function CitedClaims({ claims, view }: { claims: Claim[]; view: Composition }) {
  return <ul className="cited">
    {claims.map(claim => <li key={claim.id}>
      <p className="cited-statement">{claim.statement}{claim.certainty === 'disputed' && <VariantMark title="有不同记载" />}</p>
      {claim.qualifiers && <p className="claim-qualifier">{claim.qualifiers}</p>}
      {citationsOf(claim, view).map(({ evidence, source }) => <div key={evidence.id} className="claim-cite">
        <p><b>{source ? `《${source.title}》` : '出处'}</b> {evidence.locator}</p>
        {evidence.excerpt && <p className="ev-excerpt">{evidence.excerpt}</p>}
      </div>)}
    </li>)}
  </ul>;
}

/** 数值主张：值、单位、年代与口径并列，口径写在限定说明里。 */
function Figures({ claims, registry }: { claims: Claim[]; registry: ObjectTypeRegistry | null }) {
  const label = (id: string) => registry?.types.flatMap(type => type.properties).find(item => item.id === id)?.label || id;
  const figures = claims.filter(claim => claim.value?.number != null);
  if (!figures.length) return null;
  return <table className="figures">
    <thead><tr><th>项目</th><th>数值</th><th>年代</th></tr></thead>
    <tbody>
      {figures.map(claim => <tr key={claim.id}>
        <td>{label(claim.property || '')}</td>
        <td><b>{claim.value!.number!.toLocaleString('zh-CN')}</b> {claim.value!.unit}</td>
        <td>{timeLabel(claim.validTime)}</td>
      </tr>)}
    </tbody>
    <caption>{[...new Set(figures.map(claim => claim.qualifiers).filter(Boolean))].join(' ')}</caption>
  </table>;
}

/** 文明：制度与生活专题。研究问题在前，分节叙述，每节所据主张可展开查证。 */
export function CultureLens({ registry, year, onOpen, onYear, onClose }: {
  registry: ObjectTypeRegistry | null; year: number; onOpen: (id: string) => void; onYear: (year: number) => void; onClose: () => void;
}) {
  const { data: listed, error } = useTopics(true);
  const topics = listed && [...listed].sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));
  const [chosen, setChosen] = useState('');
  useEffect(() => { if (!chosen && topics?.length) setChosen(topics[0].id); }, [topics, chosen]);
  const { data: view, error: viewError } = useTopic(chosen || null);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => setOpen(null), [chosen]);
  const claims = new Map((view?.claims || []).map(item => [item.id, item]));
  const objects = new Map((view?.objects || []).map(item => [item.id, item]));
  const topic = view?.topic;

  return <LensSheet title="文明" note="制度与生活专题。数字注明单位、年代与口径；叙述是整理文字，出处可逐条查证" onClose={onClose}>
    {error && <p className="lens-muted">知识库暂不可用，专题无法列出。地图仍可使用。</p>}
    {topics && !topics.length && <p className="lens-muted">本库还没有收录专题。</p>}
    {topics && topics.length > 1 && <div className="lens-tabs" role="tablist">
      {topics.map((item, index) => <span key={item.id} className="lens-tab-item">
        {index > 0 && <i aria-hidden="true" />}
        <button type="button" role="tab" aria-selected={item.id === chosen} onClick={() => setChosen(item.id)}>{item.title}</button>
      </span>)}
    </div>}
    {viewError && <p className="lens-muted">这个专题暂不可读。</p>}
    {topic && view && <article className="topic">
      <header>
        <h3>{topic.title}<AuthoringTag authoring={topic.authoring} /></h3>
        <p className="topic-question">{topic.researchQuestion}</p>
        {topic.summary && <p className="topic-summary">{topic.summary}</p>}
        {topic.scope && <p className="folio-note"><b>口径</b>{topic.scope}</p>}
        <div className="topic-actions">
          {topic.year != null && topic.year !== year && <button type="button" className="text-button" onClick={() => onYear(topic.year!)}>转到 {compactYear(topic.year)} 年</button>}
        </div>
      </header>
      {topic.sections.map((section, index) => {
        const cited = section.claimIds.flatMap(id => (claims.has(id) ? [claims.get(id)!] : []));
        return <section key={section.title} className="topic-section">
          <h4>{section.title}</h4>
          <p>{section.text}</p>
          <Figures claims={cited} registry={registry} />
          <button type="button" className="more-button" aria-expanded={open === index} onClick={() => setOpen(open === index ? null : index)}>
            {open === index ? '收起出处' : `所据 ${cited.length} 条记载`}
          </button>
          {open === index && <CitedClaims claims={cited} view={view} />}
        </section>;
      })}
      {topic.objectIds.length > 0 && <section className="topic-section">
        <h4>相关对象</h4>
        <div className="topic-objects">
          {topic.objectIds.map(id => <button key={id} type="button" onClick={() => onOpen(id)}>
            <Seal registry={registry} type={objects.get(id)?.type || ''} size="sm" />{objects.get(id)?.name || id}
          </button>)}
        </div>
      </section>}
      <p className="lens-foot">整理方式：{topic.authoring.method}{topic.authoring.note && ` ${topic.authoring.note}`}</p>
    </article>}
  </LensSheet>;
}
