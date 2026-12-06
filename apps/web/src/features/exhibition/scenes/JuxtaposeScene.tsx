import { useState } from 'react';
import type { ExhibitionView, JuxtaposeScene as JuxtaposeSceneData, NextLink } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { Portrait } from '@/ui/marks';

export function JuxtaposeScene({
  scene, view, mobile, onOpenObject, onNextLink, onReplayExhibition,
}: {
  scene: JuxtaposeSceneData;
  view: ExhibitionView;
  mobile: boolean;
  onOpenObject: (id: string) => void;
  onNextLink: (link: NextLink) => void;
  onReplayExhibition: () => void;
}) {
  const [mobileCol, setMobileCol] = useState(0);
  const [openMetricClaim, setOpenMetricClaim] = useState('');
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const claims = new Map(view.claims.map(item => [item.id, item]));

  if (scene.mode === 'coda') {
    return <section className="ex-scene ex-juxtapose is-coda" aria-label={scene.title}>
      <div className="ex-stage-container ex-coda-wrap">
        <header className="ex-scene-header">
          <div className="ex-scene-kicker">
            <span>{scene.label || '尾声'}</span>
            {(scene.yearLabel || scene.year != null) && <time>{scene.yearLabel || `${compactYear(scene.year!)} 年`}</time>}
          </div>
          <h2>{scene.title}</h2>
          {scene.lead && <p className="ex-scene-lead">{scene.lead}</p>}
        </header>

        <p className="ex-coda-prose">{scene.text}</p>
        <blockquote className="ex-coda-synthesis">{scene.synthesis}</blockquote>

        {scene.nextLinks.length > 0 && (
          <div className="ex-next-grid" aria-label="继续探索">
            {scene.nextLinks.map((link, idx) => (
              <button key={idx} type="button" className="ex-next-card" onClick={() => onNextLink(link)}>
                <b>{link.label}</b>
                {link.note && <span>{link.note}</span>}
              </button>
            ))}
          </div>
        )}

        <footer className="ex-coda-actions">
          <button type="button" className="button" onClick={onReplayExhibition}>重观本展第一幕</button>
        </footer>
      </div>
    </section>;
  }

  return <section className="ex-scene ex-juxtapose is-split" aria-label={scene.title}>
    <div className="ex-stage-container">
      <header className="ex-scene-header">
        <div className="ex-scene-kicker">
          <span>{scene.label || '对照'}</span>
          {(scene.yearLabel || scene.year != null) && <time>{scene.yearLabel || `${compactYear(scene.year!)} 年`}</time>}
        </div>
        <h2>{scene.title}</h2>
        {scene.lead && <p className="ex-scene-lead">{scene.lead}</p>}
      </header>

      {mobile && scene.columns.length === 2 && (
        <div className="ex-desk-tabs" role="tablist">
          {scene.columns.map((col, idx) => (
            <button
              key={col.label}
              type="button"
              role="tab"
              aria-selected={idx === mobileCol}
              className={`ex-desk-tab ${idx === mobileCol ? 'is-active' : ''}`}
              onClick={() => setMobileCol(idx)}
            >
              {col.label}
            </button>
          ))}
        </div>
      )}

      <div className="ex-split-grid">
        {scene.columns.map((col, idx) => {
          if (mobile && idx !== mobileCol) return null;
          return (
            <article key={col.label} className={`ex-split-col tone-${col.tone}`}>
              <header className="ex-split-col-head">
                <span className="ex-split-year">{col.yearLabel}</span>
                <h3>{col.label}</h3>
              </header>
              <p className="ex-split-summary">{col.summary}</p>

              {col.metrics.length > 0 && (
                <dl className="ex-metrics">
                  {col.metrics.map(m => {
                    const active = openMetricClaim === m.claimId;
                    const cl = claims.get(m.claimId);
                    return (
                      <div key={`${m.label}-${m.claimId}`} className="ex-metric-row">
                        <dt>
                          <button type="button" className="ex-metric-btn" onClick={() => setOpenMetricClaim(active ? '' : m.claimId)}>
                            <span>{m.label}</span>
                            {m.note && <small>{m.note}</small>}
                          </button>
                        </dt>
                        <dd>
                          <strong>{m.value}</strong>
                          {m.unit && <span>{m.unit}</span>}
                        </dd>
                        {active && cl && <p className="ex-metric-claim">{cl.statement}</p>}
                      </div>
                    );
                  })}
                </dl>
              )}

              {col.portraitIds.length > 0 && (
                <div className="ex-split-portraits">
                  {col.portraitIds.map(pid => {
                    const p = objects.get(pid);
                    if (!p) return null;
                    return (
                      <button key={pid} type="button" className="ex-cast-card" onClick={() => onOpenObject(pid)}>
                        <Portrait id={pid} name={p.name} size="sm" />
                        <span>{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <footer className="ex-juxtapose-foot">
        <blockquote className="ex-coda-synthesis">{scene.synthesis}</blockquote>
        <p className="ex-scene-prose">{scene.text}</p>
      </footer>
    </div>
  </section>;
}
