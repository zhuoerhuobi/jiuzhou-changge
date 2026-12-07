import { useState } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionView, PortraitsScene as Script } from '@/lib/knowledge';
import { Engraving, SceneHeading, SceneNotes } from './SceneParts';

export function PortraitsScene({ scene, view, onOpenObject }: { scene: Script; view: ExhibitionView; onOpenObject: (id: string) => void }) {
  const [hover, setHover] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const tension = chosen === null ? null : scene.tensions[chosen];
  const highlighted = new Set<string>();
  if (hover) {
    highlighted.add(hover);
    scene.tensions.filter(t => t.fromId === hover || t.toId === hover).forEach(t => { highlighted.add(t.fromId); highlighted.add(t.toId); });
  } else if (tension) { highlighted.add(tension.fromId); highlighted.add(tension.toId); }
  const claim = tension && view.claims.find(item => item.id === tension.claimId);
  const duel = scene.arrangement === 'duel';
  const figures = duel ? [...scene.figures].sort((a, b) => Number(a.side === 'right') - Number(b.side === 'right')) : scene.figures;
  const tensions = <div className="ex-tensions">
    {duel && <svg className="ex-tension-axis" viewBox="0 0 180 38" fill="none" aria-hidden="true">
      <path d="M1 19h61l18-7 10 7-10 7-18-7m117 0h-61l-18-7-10 7 10 7 18-7" />
      <path d="M90 4v30" strokeDasharray="2 3" />
    </svg>}
    {scene.tensions.map((t, index) => <button key={index} aria-expanded={chosen === index}
      onClick={() => setChosen(chosen === index ? null : index)}>{t.label}</button>)}
  </div>;
  return <section className={`ex-page ex-portraits is-${scene.arrangement}`} aria-label={scene.title}>
    <div className="ex-page-content"><SceneHeading scene={scene} />
      <div className="ex-gallery">
        {figures.map(figure => {
          const name = view.objects.find(item => item.id === figure.objectId)?.name ?? figure.roleTag;
          return <article key={figure.objectId} className={highlighted.size && !highlighted.has(figure.objectId) ? 'is-dim' : ''}
            onMouseEnter={() => setHover(figure.objectId)} onMouseLeave={() => setHover('')}
            onFocus={() => setHover(figure.objectId)} onBlur={() => setHover('')}>
            <button className="ex-figure" onClick={() => onOpenObject(figure.objectId)}>
              <Engraving id={figure.objectId} name={name} /><strong>{name}</strong>
            </button>
            <div className="ex-figure-note">{figure.roleTag}<time>{figure.lifeLabel}</time></div>
            <p>{figure.stance}</p>
            {figure.quote && <blockquote>{figure.quote.text}<cite>{figure.quote.sourceLabel}</cite></blockquote>}
          </article>;
        })}
        {duel && tensions}
      </div>
      {!duel && tensions}
      {claim && <div className="ex-tension-source"><CitedClaims claims={[claim]} view={view} /></div>}
      <SceneNotes scene={scene} view={view} />
    </div>
  </section>;
}
