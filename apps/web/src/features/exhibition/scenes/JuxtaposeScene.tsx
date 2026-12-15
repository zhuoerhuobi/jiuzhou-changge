import { useState } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionView, JuxtaposeScene as Script, NextLink } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { castOf, Narrative, SceneHeading, SceneNotes } from './SceneParts';

export function JuxtaposeScene({ scene, view, beforeYear, afterYear, selectedYear, transparent, onYear, onTransparent,
  onOpenObject, onNextLink, onRestart }: {
  scene: Script; view: ExhibitionView; beforeYear: number; afterYear: number; selectedYear: number;
  transparent: boolean; onYear: (year: number) => void; onTransparent: () => void;
  onOpenObject: (id: string) => void; onNextLink: (link: NextLink) => void; onRestart: () => void;
}) {
  const [openMetric, setOpenMetric] = useState('');
  if (scene.mode === 'coda') return <section className="ex-illustrated ex-coda" aria-label={scene.title}>
    {view.exhibition.id === 'ex-tang-anshi-rebellion' &&
      <img className="ex-painting" loading="lazy" src="/media/exhibitions/anshi-v3/anshi-river.webp" alt="" />}
    <article className="ex-illustrated-copy">
      <SceneHeading scene={scene} />
      <Narrative scene={scene} view={view} onOpenObject={onOpenObject} />
      <blockquote className="ex-reflection">{scene.synthesis}</blockquote>
      <SceneNotes scene={scene} view={view} />
      <nav className="ex-next-links" aria-label="卷外延伸">
        {scene.nextLinks.map((link, i) => <button key={i} onClick={() => onNextLink(link)} title={link.note || undefined}>
          {link.label} <span aria-hidden="true">›</span>
        </button>)}
      </nav>
      <div className="ex-actions"><button className="ex-text-link" onClick={onRestart}>重展全卷 ↑</button>
        <button className="ex-cta" onClick={() => onNextLink({ kind: 'map', label: '回到舆图', year: afterYear })}>回到舆图</button>
      </div>
    </article>
  </section>;

  const years = [...new Set([scene.columns[0]?.year ?? beforeYear, scene.columns[1]?.year ?? afterYear])];
  const controls = <div className="ex-compare-controls">
    {transparent && years.map(year => <button key={year} aria-pressed={selectedYear === year} onClick={() => onYear(year)}>
      {compactYear(year)} 年疆域</button>)}
    <button className="ex-text-link" aria-pressed={transparent} onClick={onTransparent}>
      {transparent ? '阅读正文' : '查看疆域'}</button>
  </div>;
  return <section className={`ex-page ex-split ${transparent ? 'is-transparent' : ''}`} aria-label={scene.title}>
    {transparent ? <>
      {controls}
      <p className="ex-comparison-note">{scene.columns[selectedYear === years[0] ? 0 : 1].summary}</p>
    </> : <div className="ex-spread">
      <article className="ex-story">
        <SceneHeading scene={scene} />
        <Narrative scene={scene} view={view} onOpenObject={onOpenObject} />
        <div className="ex-actions">{controls}<SceneNotes scene={scene} view={view} /></div>
      </article>
      <div className="ex-ledger">
        <div className="ex-columns">{scene.columns.map((col, i) => <article key={i}>
          <time>{col.yearLabel}</time><h3>{col.label}</h3>
          <dl>{col.metrics.map((metric, j) => {
            const key = `${i}/${j}`;
            const claim = openMetric === key && view.claims.find(c => c.id === metric.claimId);
            return <div className="ex-metric" key={key}>
              <dt><button aria-expanded={openMetric === key} onClick={() => setOpenMetric(openMetric === key ? '' : key)}>
                {metric.label} <span aria-hidden="true">{claim ? '−' : '＋'}</span></button></dt>
              <dd>{metric.value}{metric.unit && <small>{metric.unit}</small>}</dd>
              {metric.note && <small>{metric.note}</small>}
              {claim && <div className="ex-metric-source"><CitedClaims claims={[claim]} view={view} /></div>}
            </div>;
          })}</dl>
          <div className="ex-objects">{castOf(view, col.objectIds).map(obj =>
            <button key={obj.id} className="ex-text-link" onClick={() => onOpenObject(obj.id)}>{obj.name}</button>)}</div>
        </article>)}</div>
        <p className="ex-reflection">{scene.synthesis}</p>
      </div>
    </div>}
  </section>;
}
