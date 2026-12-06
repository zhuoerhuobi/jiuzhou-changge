import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DeskEntry, DeskScene as DeskSceneData, ExhibitionView } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { FlipIcon, Portrait } from '@/ui/marks';

function renderHighlighted(text: string, spans: string[]): ReactNode {
  if (!spans.length) return text;
  const normalized = spans.filter(Boolean);
  if (!normalized.length) return text;
  const escaped = normalized.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    normalized.includes(part) ? <mark key={idx} className="ex-hl">{part}</mark> : <span key={idx}>{part}</span>,
  );
}

export function DeskScene({
  scene, view, mobile, onOpenObject,
}: {
  scene: DeskSceneData;
  view: ExhibitionView;
  mobile: boolean;
  onOpenObject: (id: string) => void;
}) {
  const [caseIndex, setCaseIndex] = useState(0);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [activeCard, setActiveCard] = useState(0);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCaseIndex(0);
    setFlipped({});
    setActiveCard(0);
  }, [scene.id]);

  const activeCase = scene.cases[Math.min(caseIndex, scene.cases.length - 1)];
  const claims = new Map(view.claims.map(item => [item.id, item]));
  const evidence = new Map(view.evidence.map(item => [item.id, item]));
  const editions = new Map(view.editions.map(item => [item.id, item]));
  const sources = new Map(view.sources.map(item => [item.id, item]));
  const objects = new Map(view.objects.map(item => [item.id, item]));

  const resolveEntry = (entry: DeskEntry) => {
    const claim = claims.get(entry.claimId);
    const ev = entry.evidenceId
      ? evidence.get(entry.evidenceId)
      : claim?.evidenceIds.map(id => evidence.get(id)).find(Boolean);
    const ed = ev ? editions.get(ev.editionId) : undefined;
    const src = ed ? sources.get(ed.sourceId) : undefined;
    const quoteText = ev?.excerpt || claim?.statement || '';
    const locator = ev ? `${src?.title || ''} · ${ev.locator}`.replace(/^ · /, '') : entry.sourceMeta;
    return { claim, ev, quoteText, locator };
  };

  const toggleFlip = (id: string) => setFlipped(prev => ({ ...prev, [id]: !prev[id] }));

  const onRailScroll = () => {
    const el = railRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setActiveCard(Math.max(0, Math.min(activeCase.entries.length - 1, idx)));
  };

  const scrollToCard = (idx: number) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
    setActiveCard(idx);
  };

  return <section className="ex-scene ex-desk" aria-label={scene.title}>
    <div className="ex-stage-container">
      <header className="ex-scene-header">
        <div className="ex-scene-kicker">
          <span>{scene.label || '史料案桌'}</span>
          {(scene.yearLabel || scene.year != null) && <time>{scene.yearLabel || `${compactYear(scene.year!)} 年`}</time>}
          <span className="ex-parallel-badge">各说并列 · 自主判断</span>
        </div>
        <h2>{scene.title}</h2>
        <blockquote className="ex-desk-question">{scene.question}</blockquote>
        {scene.context && <p className="ex-scene-lead">{scene.context}</p>}
      </header>

      {scene.cases.length > 1 && (
        <div className="ex-desk-tabs" role="tablist" aria-label="对质案宗">
          {scene.cases.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={idx === caseIndex}
              className={`ex-desk-tab ${idx === caseIndex ? 'is-active' : ''}`}
              onClick={() => { setCaseIndex(idx); setActiveCard(0); railRef.current?.scrollTo({ left: 0 }); }}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {mobile && activeCase.entries.length > 1 && (
        <div className="ex-desk-quickstrip" aria-label="分歧速览">
          {activeCase.entries.map((entry, idx) => (
            <button
              key={entry.id}
              type="button"
              className={`ex-quickstrip-pill ${idx === activeCard ? 'is-active' : ''}`}
              onClick={() => scrollToCard(idx)}
            >
              <b>{entry.stanceLabel.replace(/《|》/g, '')}</b>
              <span>{entry.highlightSpans[0] || '查看'}</span>
            </button>
          ))}
        </div>
      )}

      <div
        ref={railRef}
        className={`ex-desk-cards cols-${activeCase.entries.length}`}
        onScroll={mobile ? onRailScroll : undefined}
        data-gesture-isolate={mobile ? 'true' : undefined}
      >
        {activeCase.entries.map((entry, idx) => {
          const { claim, quoteText, locator } = resolveEntry(entry);
          const isFlipped = Boolean(flipped[entry.id]);
          return (
            <article
              key={entry.id}
              className={`ex-desk-card ${isFlipped ? 'is-flipped' : ''}`}
              style={{ animationDelay: `${idx * 65}ms` }}
            >
              <div className="ex-desk-card-head">
                <div>
                  <h3>{entry.stanceLabel}</h3>
                  <span className="ex-desk-meta">{entry.sourceMeta}</span>
                </div>
                <button
                  type="button"
                  className="ex-flip-btn"
                  aria-pressed={isFlipped}
                  onClick={() => toggleFlip(entry.id)}
                >
                  <FlipIcon />
                  <span>{isFlipped ? '回看原文' : '翻看注疏'}</span>
                </button>
              </div>

              {!isFlipped ? (
                <div className="ex-desk-face is-front">
                  <blockquote className="ex-desk-excerpt">
                    {renderHighlighted(quoteText, entry.highlightSpans)}
                  </blockquote>
                  {claim && <p className="ex-desk-statement">{claim.statement}</p>}
                  <footer className="ex-desk-locator">
                    <span>{locator}</span>
                  </footer>
                </div>
              ) : (
                <div className="ex-desk-face is-back">
                  <p className="ex-desk-gloss-label">编者注疏（不作裁定）</p>
                  <p className="ex-desk-gloss">{entry.gloss}</p>
                  <footer className="ex-desk-locator">
                    <span>{locator}</span>
                    {claim && (
                      <button type="button" className="text-button" onClick={() => onOpenObject(claim.subjectId)}>
                        查 {objects.get(claim.subjectId)?.name || '对象'} 卷宗 →
                      </button>
                    )}
                  </footer>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {mobile && activeCase.entries.length > 1 && (
        <div className="ex-desk-dots" aria-hidden="true">
          {activeCase.entries.map((entry, idx) => (
            <span key={entry.id} className={idx === activeCard ? 'is-active' : ''} />
          ))}
        </div>
      )}

      <div className="ex-desk-foot">
        <div className="ex-desk-prose-block">
          <p className="ex-scene-prose">{scene.text}</p>
          {scene.afterthought && <p className="ex-desk-afterthought">{scene.afterthought}</p>}
        </div>
        {scene.witnessIds.length > 0 && (
          <div className="ex-witnesses" aria-label="相关证人">
            <span className="ex-witnesses-label">当事者卷宗</span>
            <div className="ex-witnesses-list">
              {scene.witnessIds.map(id => {
                const person = objects.get(id);
                if (!person) return null;
                return (
                  <button key={id} type="button" className="ex-witness-btn" onClick={() => onOpenObject(id)}>
                    <Portrait id={id} name={person.name} size="sm" />
                    <span>{person.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  </section>;
}
