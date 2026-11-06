import { useEffect, useState } from 'react';
import type { ObjectTypeRegistry } from '../lib/catalog';
import type { TourView } from '../lib/knowledge';
import { compactYear } from '../lib/time';
import { CrossIcon, Seal } from './marks';
import { AuthoringTag, CitedClaims } from './Topics';

/**
 * 导览条：一步设定一个年份与焦点，带整理文字和所据主张。
 * 导览只串联已收录的记载；离开导览去看别的透镜或卷宗后，可以回到当前步骤。
 */
export function TourBar({ view, error, step, registry, onStep, onOpen, onClose }: {
  view: TourView | null; step: number; registry: ObjectTypeRegistry | null; error: boolean;
  onStep: (index: number) => void; onOpen: (id: string) => void; onClose: () => void;
}) {
  const [cited, setCited] = useState(false);
  useEffect(() => setCited(false), [step]);
  if (!view) return <aside className="tour paper" aria-label="导览">
    <header className="tour-head"><span className="tour-kicker">导览</span>
      <button type="button" className="icon-button" onClick={onClose} aria-label="结束导览"><CrossIcon /></button></header>
    <p className="lens-muted">{error ? '导览暂不可读。地图仍可使用。' : '正在打开导览…'}</p>
  </aside>;
  const { tour } = view;
  const index = Math.min(Math.max(step, 1), tour.steps.length) - 1;
  const current = tour.steps[index];
  const claims = new Map(view.claims.map(item => [item.id, item]));
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const shown = current.claimIds.flatMap(id => (claims.has(id) ? [claims.get(id)!] : []));
  const related = [...new Set([current.focusId, ...current.objectIds].filter((id): id is string => Boolean(id)))];

  return <aside className="tour paper" aria-label={`导览：${tour.title}`}>
    <header className="tour-head">
      <span className="tour-kicker">导览</span>
      <b>{tour.title}</b><AuthoringTag authoring={tour.authoring} />
      <button type="button" className="icon-button" onClick={onClose} aria-label="结束导览"><CrossIcon /></button>
    </header>
    <ol className="tour-steps" aria-label="步骤">
      {tour.steps.map((item, position) => <li key={position}>
        <button type="button" aria-current={position === index ? 'step' : undefined} title={item.title} onClick={() => onStep(position + 1)}>
          {item.year != null ? compactYear(item.year) : position + 1}
        </button>
      </li>)}
    </ol>
    <div className="tour-body">
      <p className="tour-count">第 {index + 1} 步 · 共 {tour.steps.length} 步</p>
      <h3>{current.title}</h3>
      <p className="tour-text">{current.text}</p>
      {related.length > 0 && <div className="topic-objects">
        {related.map(id => <button key={id} type="button" onClick={() => onOpen(id)}>
          <Seal registry={registry} type={objects.get(id)?.type || ''} size="sm" />{objects.get(id)?.name || id}
        </button>)}
      </div>}
      <button type="button" className="more-button" aria-expanded={cited} onClick={() => setCited(!cited)}>
        {cited ? '收起出处' : `所据 ${shown.length} 条记载`}
      </button>
      {cited && <CitedClaims claims={shown} view={view} />}
    </div>
    <footer className="tour-nav">
      <button type="button" className="text-button" disabled={index === 0} onClick={() => onStep(index)}>‹ 上一步</button>
      {index + 1 < tour.steps.length
        ? <button type="button" className="brush-button" onClick={() => onStep(index + 2)}>下一步 ›</button>
        : <button type="button" className="text-button" onClick={onClose}>结束导览</button>}
    </footer>
  </aside>;
}
