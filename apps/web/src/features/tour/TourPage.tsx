import { useEffect, useRef, useState } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { TourView } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { CrossIcon, Seal } from '@/ui/marks';
import { Page } from '@/ui/Page';
import { CitedClaims } from '@/features/culture/Topics';

/**
 * 导览条：一步设定一个年份与焦点，带整理文字和所据主张。
 * 导览只串联已收录的记载；离开导览去看别的透镜或卷宗后，可以回到当前步骤。
 */
export function TourPage({ view, error, step, registry, onStep, onOpen, onClose, mobile, collapsed, onToggleCollapse }: {
  view: TourView | null; step: number; registry: ObjectTypeRegistry | null; error: boolean;
  onStep: (index: number) => void; onOpen: (id: string) => void; onClose: () => void;
  mobile?: boolean; collapsed?: boolean; onToggleCollapse?: () => void;
}) {
  const [cited, setCited] = useState(false);
  const stepsRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    setCited(false);
    const active = stepsRef.current?.querySelector<HTMLElement>('[aria-current="step"]');
    active?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [step]);
  if (!view) return <Page title="导览" onClose={onClose} className="is-tour">
    <p className="lens-muted">{error ? '导览暂不可读。' : '正在打开导览…'}</p>
  </Page>;
  const { tour } = view;
  const index = Math.min(Math.max(step, 1), tour.steps.length) - 1;
  const current = tour.steps[index];
  const claims = new Map(view.claims.map(item => [item.id, item]));
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const shown = current.claimIds.flatMap(id => (claims.has(id) ? [claims.get(id)!] : []));
  const related = [...new Set([current.focusId, ...current.objectIds].filter((id): id is string => Boolean(id)))];

  if (mobile && collapsed) {
    return <section className="page is-tour is-collapsed" aria-label={tour.title}>
      <button type="button" className="folio-grabber" onClick={onToggleCollapse} aria-label="展开导览"><span aria-hidden="true" /></button>
      <div className="tour-peek-bar">
        <button type="button" className="tour-peek-main" onClick={onToggleCollapse}>
          <small>{index + 1}/{tour.steps.length}</small>
          <b>{current.title}</b>
        </button>
        <div className="tour-peek-actions">
          <button type="button" className="text-button" disabled={index === 0} onClick={() => onStep(index)} aria-label="上一步">‹</button>
          <button type="button" className="text-button" disabled={index + 1 >= tour.steps.length} onClick={() => onStep(index + 2)} aria-label="下一步">›</button>
          <button type="button" className="icon-button" onClick={onClose} aria-label="结束导览"><CrossIcon /></button>
        </div>
      </div>
    </section>;
  }

  return <Page title={tour.title} note="导览" onClose={onClose} className="is-tour">
    {mobile && <button type="button" className="folio-grabber tour-grabber" onClick={onToggleCollapse} aria-label="收起导览条"><span aria-hidden="true" /></button>}
    <ol className="tour-steps" ref={stepsRef} aria-label="步骤">
      {tour.steps.map((item, position) => <li key={position}>
        <button type="button" aria-current={position === index ? 'step' : undefined} title={item.title} onClick={() => onStep(position + 1)}>
          {item.year != null ? compactYear(item.year) : position + 1}
        </button>
      </li>)}
    </ol>
    <div className="tour-body" key={index}>
      <p className="tour-count">{index + 1} / {tour.steps.length}</p>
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
        ? <button type="button" className="button is-primary" onClick={() => onStep(index + 2)}>下一步</button>
        : <button type="button" className="button" onClick={onClose}>结束导览</button>}
    </footer>
  </Page>;
}
