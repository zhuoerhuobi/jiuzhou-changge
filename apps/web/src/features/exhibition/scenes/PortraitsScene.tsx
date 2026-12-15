import { useState } from 'react';
import type { ExhibitionView, PortraitsScene as Script } from '@/lib/knowledge';
import { Engraving, Narrative, SceneHeading, SceneNotes } from './SceneParts';
import { Manuscript } from './Manuscript';

export function PortraitsScene({ scene, view, onOpenObject }: {
  scene: Script; view: ExhibitionView; onOpenObject: (id: string) => void;
}) {
  const duel = scene.arrangement === 'duel';
  const figures = duel ? [...scene.figures].sort((a, b) => Number(a.side === 'right') - Number(b.side === 'right')) : scene.figures;
  const [selected, setSelected] = useState(() => Math.max(0, figures.findIndex(f => f.emphasis)));
  const person = figures[selected];
  const manuscript = view.media.find(m => m.objectId === scene.focusId && m.file && m.id === 'tx-media-jizhi-wengao-npm-000060');
  const [showPeople, setShowPeople] = useState(false);
  const nameOf = (id: string) => view.objects.find(o => o.id === id)?.name;
  const names = figures.map(f => nameOf(f.objectId) || f.roleTag);
  return <section className={`ex-page ex-portraits is-${scene.arrangement}`} aria-label={scene.title}>
    <div className="ex-spread">
      <article className="ex-story">
        <SceneHeading scene={scene} />
        <Narrative scene={scene} view={view} onOpenObject={onOpenObject} />
        {manuscript && <blockquote className="ex-hand">父陷子死，巢傾卵覆</blockquote>}
        {manuscript && <button className="ex-text-link ex-change-view" aria-pressed={showPeople}
          onClick={() => setShowPeople(!showPeople)}>{showPeople ? '《祭侄文稿》' : '看同时期人物'}</button>}
        <SceneNotes scene={scene} view={view} />
      </article>
      {manuscript && !showPeople ? <Manuscript media={manuscript} onOpen={() => onOpenObject(manuscript.objectId)} /> : <div className="ex-players">
        <div className="ex-gallery">{figures.map((figure, i) =>
          <button key={figure.objectId} className="ex-figure" aria-pressed={duel ? undefined : selected === i}
            onClick={() => duel ? onOpenObject(figure.objectId) : setSelected(i)}>
            <Engraving id={figure.objectId} name={names[i]} />
            <strong>{names[i]}</strong><small>{figure.roleTag}</small>
            {duel && <span className="ex-stance">{figure.stance}</span>}
          </button>)}</div>
        {!duel && <div className="ex-character" key={person.objectId} aria-live="polite">
          <header><b>{names[selected]}</b><time>{person.lifeLabel}</time>
            <button className="ex-text-link" onClick={() => onOpenObject(person.objectId)}>查看卷宗 <span aria-hidden="true">›</span></button>
          </header>
          <p>{person.stance}</p>
          {person.quote && <blockquote>{person.quote.text}<cite>{person.quote.sourceLabel}</cite></blockquote>}
        </div>}
        {scene.tensions.map(t => {
          const claim = view.claims.find(c => c.id === t.claimId);
          return claim && <details className="ex-relation" key={t.claimId}>
            <summary>{nameOf(t.fromId)}<i />{t.label}<i />{nameOf(t.toId)}</summary>
            <p>{claim.statement}</p>
          </details>;
        })}
      </div>}
    </div>
  </section>;
}
