import { useState } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionView, PortraitsScene as PortraitsSceneData } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { Portrait } from '@/ui/marks';

export function PortraitsScene({
  scene, view, onOpenObject,
}: {
  scene: PortraitsSceneData;
  view: ExhibitionView;
  onOpenObject: (id: string) => void;
}) {
  const [cited, setCited] = useState(false);
  const [activeTension, setActiveTension] = useState<string>('');
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const claims = new Map(view.claims.map(item => [item.id, item]));
  const citedClaims = scene.claimIds.map(id => claims.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item));
  const tensionClaim = activeTension ? claims.get(activeTension) : undefined;

  return <section className={`ex-scene ex-portraits is-${scene.arrangement}`} aria-label={scene.title}>
    <div className="ex-stage-container">
      <header className="ex-scene-header">
        <div className="ex-scene-kicker">
          <span>{scene.label || '人物'}</span>
          {(scene.yearLabel || scene.year != null) && <time>{scene.yearLabel || `${compactYear(scene.year!)} 年`}</time>}
        </div>
        <h2>{scene.title}</h2>
        {scene.lead && <p className="ex-scene-lead">{scene.lead}</p>}
      </header>

      <div className={`ex-figures-grid is-${scene.arrangement}`}>
        {scene.figures.map((fig, index) => {
          const person = objects.get(fig.objectId);
          const name = person?.name || fig.objectId;
          return (
            <article
              key={fig.objectId}
              className={`ex-figure-card ${fig.emphasis ? 'is-emphasis' : ''} ${fig.side ? `side-${fig.side}` : ''}`}
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <button type="button" className="ex-figure-portrait-btn" onClick={() => onOpenObject(fig.objectId)} title={`打开 ${name} 卷宗`}>
                <Portrait id={fig.objectId} name={name} size="fill" />
              </button>
              <div className="ex-figure-body">
                <div className="ex-figure-title-row">
                  <h3>
                    <button type="button" className="ex-name-link" onClick={() => onOpenObject(fig.objectId)}>{name}</button>
                  </h3>
                  <span className="ex-role-tag">{fig.roleTag}</span>
                </div>
                {fig.lifeLabel && <p className="ex-life-label">{fig.lifeLabel}</p>}
                <p className="ex-figure-stance">{fig.stance}</p>
                {fig.quote && (
                  <blockquote className="ex-figure-quote">
                    <p>“{fig.quote.text}”</p>
                    <footer>—— {fig.quote.sourceLabel}</footer>
                  </blockquote>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {scene.tensions.length > 0 && (
        <div className="ex-tensions" aria-label="人物关系张力">
          {scene.tensions.map((t, idx) => {
            const fromName = objects.get(t.fromId)?.name || t.fromId;
            const toName = objects.get(t.toId)?.name || t.toId;
            const selected = activeTension === t.claimId;
            return (
              <button
                key={`${t.fromId}-${t.toId}-${idx}`}
                type="button"
                className={`ex-tension-pill is-${t.kind} ${selected ? 'is-active' : ''}`}
                onClick={() => setActiveTension(selected ? '' : t.claimId)}
              >
                <b>{fromName}</b>
                <span className="ex-tension-arrow">{t.label}</span>
                <b>{toName}</b>
              </button>
            );
          })}
          {tensionClaim && (
            <p className="ex-tension-claim">{tensionClaim.statement}</p>
          )}
        </div>
      )}

      <div className="ex-scene-foot">
        <p className="ex-scene-prose">{scene.text}</p>
        <button type="button" className="more-button" aria-expanded={cited} onClick={() => setCited(v => !v)}>
          {cited ? '收起出处' : `所据 ${citedClaims.length} 条记载`}
        </button>
        {cited && <CitedClaims claims={citedClaims} view={view} />}
      </div>
    </div>
  </section>;
}
