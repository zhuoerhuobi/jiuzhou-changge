import { useRef, useState } from 'react';
import { citationsOf, type DeskScene as Script, type ExhibitionView } from '@/lib/knowledge';
import { reducedMotion } from '@/lib/motion';
import { Cast, castOf, SceneHeading, SceneNotes } from './SceneParts';

function highlighted(text: string, spans: string[]) {
  const words = spans.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length) return text;
  const escaped = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text.split(new RegExp(`(${escaped.join('|')})`, 'g')).map((part, i) => words.includes(part) ? <mark key={i}>{part}</mark> : part);
}

export function DeskScene({ scene, view, onOpenObject, onInteract }: {
  scene: Script; view: ExhibitionView; onOpenObject: (id: string) => void; onInteract: () => void;
}) {
  const [caseIndex, setCaseIndex] = useState(0);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [cardIndex, setCardIndex] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const current = scene.cases[caseIndex];
  const selectCase = (index: number) => {
    onInteract();
    setCaseIndex(index);
    setCardIndex(0);
    rail.current?.scrollTo({ left: 0, behavior: 'instant' });
  };
  const showCard = (index: number) => {
    onInteract();
    rail.current?.scrollTo({ left: index * rail.current.clientWidth, behavior: reducedMotion() ? 'instant' : 'smooth' });
  };
  return <section className="ex-page ex-desk" aria-label={scene.title}><div className="ex-page-content">
    <SceneHeading scene={scene}>{scene.question}</SceneHeading>
    {scene.cases.length > 1 && <div className="tabs ex-case-tabs" role="tablist" aria-label="案宗">
      {scene.cases.map((item, index) => <button key={item.id} role="tab" aria-selected={index === caseIndex} onClick={() => selectCase(index)}>{item.label}</button>)}
    </div>}
    {current && <>
      <div className="ex-desk-quick" aria-label="分歧速览">{current.entries.map((entry, index) =>
        <button key={entry.id} aria-pressed={index === cardIndex} onClick={() => showCard(index)}>
          {entry.stanceLabel}<b>{entry.highlightSpans[0]}</b>
        </button>)}</div>
      <div ref={rail} className={`ex-desk-spread cols-${current.entries.length}`} onScroll={event => {
        const el = event.currentTarget;
        if (el.clientWidth && el.scrollWidth > el.clientWidth) setCardIndex(Math.round(el.scrollLeft / el.clientWidth));
      }}>
        {current.entries.map(entry => {
          const claim = view.claims.find(item => item.id === entry.claimId);
          const citations = claim ? citationsOf(claim, view) : [];
          const citation = entry.evidenceId ? citations.find(c => c.evidence.id === entry.evidenceId) : citations[0];
          const turned = Boolean(flipped[entry.id]);
          return <article key={entry.id} className={`ex-desk-card ${turned ? 'is-flipped' : ''}`}>
            <header><div><h3>{entry.stanceLabel}</h3><small>{entry.sourceMeta}</small></div>
              <button aria-pressed={turned} onClick={() => { onInteract(); setFlipped(previous => ({ ...previous, [entry.id]: !turned })); }}>
                {turned ? '回看原文' : '翻看注疏'} ↶
              </button></header>
            <div className="ex-desk-flipper">
              <div className="ex-desk-face is-front" inert={turned}>
                {citation?.evidence.excerpt ? <blockquote>{highlighted(citation.evidence.excerpt, entry.highlightSpans)}</blockquote> : <p>{claim?.statement}</p>}
                {citation && <cite>{citation.source?.title} · {citation.evidence.locator}</cite>}
              </div>
              <div className="ex-desk-face is-back" inert={!turned}>
                <h4>注疏</h4><p>{entry.gloss}</p>{claim && <p className="ex-desk-claim">{claim.statement}</p>}
              </div>
            </div>
          </article>;
        })}
      </div>
      <div className="ex-desk-dots">{current.entries.map((entry, i) => <button key={entry.id} aria-label={entry.stanceLabel}
        aria-pressed={i === cardIndex} onClick={() => showCard(i)} />)}</div>
    </>}
    <footer className="ex-desk-foot"><Cast people={castOf(view, scene.witnessIds)} onOpen={onOpenObject} />
      <SceneNotes scene={scene} view={view} label="编者按 · 展开详述">
        {scene.context && <p>{scene.context}</p>}{scene.afterthought && <p>{scene.afterthought}</p>}
      </SceneNotes></footer>
  </div></section>;
}
