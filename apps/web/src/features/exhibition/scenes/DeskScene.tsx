import { useState } from 'react';
import { citationsOf, type DeskScene as Script, type ExhibitionView } from '@/lib/knowledge';
import { Cast, castOf, Narrative, SceneHeading, SceneNotes } from './SceneParts';

export function highlighted(text: string, spans: string[]) {
  const words = spans.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!words.length) return text;
  const escaped = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text.split(new RegExp(`(${escaped.join('|')})`, 'g')).map((part, i) => words.includes(part) ? <mark key={i}>{part}</mark> : part);
}

export function DeskScene({ scene, view, onOpenObject }: {
  scene: Script; view: ExhibitionView; onOpenObject: (id: string) => void;
}) {
  const [caseIndex, setCaseIndex] = useState(0);
  const [original, setOriginal] = useState(false);
  const current = scene.cases[caseIndex];
  return <section className="ex-page ex-desk" aria-label={scene.title}>
    <div className="ex-spread">
      <article className="ex-story">
        <SceneHeading scene={scene} />
        <Narrative scene={scene} view={view} onOpenObject={onOpenObject} />
        <footer className="ex-desk-foot">
          <Cast people={castOf(view, scene.witnessIds)} onOpen={onOpenObject} />
          <SceneNotes scene={scene} view={view}>{scene.context && <p>{scene.context}</p>}</SceneNotes>
        </footer>
      </article>
      <article className="ex-sources">
        <h3>{scene.question}</h3>
        <div className="ex-case-tools">
          {scene.cases.length > 1 && <div className="ex-cases">{scene.cases.map((c, i) =>
            <button key={c.id} aria-pressed={i === caseIndex} onClick={() => setCaseIndex(i)}>{c.label}</button>)}</div>}
          <button className="ex-source-toggle" aria-pressed={original} onClick={() => setOriginal(!original)}>
            {original ? '白话解说' : '对照原文'}
          </button>
        </div>
        <div className="ex-entries" key={current.id + String(original)} aria-live="polite">
          {current.entries.map(entry => {
            const claim = view.claims.find(c => c.id === entry.claimId);
            const citations = claim ? citationsOf(claim, view) : [];
            const source = entry.evidenceId ? citations.find(c => c.evidence.id === entry.evidenceId) : citations[0];
            return <section className="ex-entry" key={entry.id}>
              <h4>{entry.stanceLabel}{original && <small>{entry.sourceMeta}</small>}</h4>
              {original && source?.evidence.excerpt
                ? <blockquote>{highlighted(source.evidence.excerpt, entry.highlightSpans)}</blockquote>
                : <p>{original && claim ? claim.statement : entry.gloss}</p>}
            </section>;
          })}
        </div>
        {scene.afterthought && caseIndex === 0 && <p className="ex-reflection">{scene.afterthought}</p>}
      </article>
    </div>
  </section>;
}
