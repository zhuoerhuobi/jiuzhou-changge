import { useState } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionView, JuxtaposeMetric, JuxtaposeScene as Script, NextLink } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { RedSeal } from '@/ui/marks';
import { plainFirstSentence } from '@/ui/Prose';
import { Cast, castOf, SceneHeading, SceneNotes } from './SceneParts';

/** 只给同一行、同一量纲的数值画比例，数量先统一到基本单位。 */
function quantity(metric?: JuxtaposeMetric) {
  if (!metric) return null;
  const match = metric.value.trim().match(/^(\d+(?:\.\d+)?)\s*([万亿]?)\s*([^\d\s]*)$/);
  if (!match) return null;
  const value = Number(match[1]) * (match[2] === '亿' ? 1e8 : match[2] === '万' ? 1e4 : 1);
  return { value, unit: match[3] || metric.unit || '' };
}

export function JuxtaposeScene({ scene, view, beforeYear, afterYear, selectedYear, transparent, onYear, onTransparent,
  onOpenObject, onNextLink, onRestart }: {
  scene: Script; view: ExhibitionView; beforeYear: number; afterYear: number; selectedYear: number;
  transparent: boolean; onYear: (year: number) => void; onTransparent: () => void;
  onOpenObject: (id: string) => void; onNextLink: (link: NextLink) => void; onRestart: () => void;
}) {
  const [sameYearColumn, setSameYearColumn] = useState(0);
  const column = beforeYear === afterYear ? sameYearColumn : Number(selectedYear === afterYear);
  const [openMetric, setOpenMetric] = useState('');
  if (scene.mode === 'coda') return <section className="ex-page ex-coda" aria-label={scene.title}>
    <div className="ex-page-content">
      <RedSeal chars={['跋']} /><h2>{scene.title}</h2>
      <blockquote className="ex-question">{scene.synthesis}</blockquote>
      <p className="ex-prose">{plainFirstSentence(scene.text)}</p>
      <div className="ex-next-links">{scene.nextLinks.map((link, i) => <button key={i} onClick={() => onNextLink(link)}>
        <b>{link.label} ↗</b>{link.note && <small>{link.note}</small>}
      </button>)}</div>
      <div className="ex-actions"><button className="ex-cta is-secondary" onClick={onRestart}>重展全卷 ↑</button>
        <button className="ex-cta" onClick={() => onNextLink({ kind: 'map', label: '退展入图', year: afterYear })}>退展入图</button></div>
      <SceneNotes scene={scene} view={view} />
    </div></section>;

  return <section className={`ex-page ex-split ${transparent ? 'is-transparent' : ''}`} aria-label={scene.title}>
    <div className="ex-page-content"><SceneHeading scene={scene} />
      <div className="ex-compare-controls" aria-label="底图疆域截面">
        {[...new Set([beforeYear, afterYear])].map(year => <button key={year} aria-pressed={selectedYear === year} onClick={() => onYear(year)}>
          {compactYear(year)} 年疆域</button>)}
        <button className="ex-see-through" aria-pressed={transparent} onClick={onTransparent}>透视疆域</button>
      </div>
      <div className="tabs ex-column-tabs" role="tablist" aria-label="对照栏">
        {scene.columns.map((col, i) => <button key={i} role="tab" aria-selected={column === i} onClick={() => {
          setSameYearColumn(i); onYear(i ? afterYear : beforeYear);
        }}>{col.label}</button>)}
      </div>
      <div className="ex-columns">{scene.columns.map((col, i) => <article key={i} className={column === i ? 'is-selected' : ''}>
        <time>{col.yearLabel}</time><h3>{col.label}</h3><p className="ex-prose">{col.summary}</p>
        <dl>{col.metrics.map((metric, j) => {
          const key = `${i}/${j}`;
          const values = scene.columns.map(other => quantity(other.metrics[j]));
          const value = values[i];
          const comparable = value && values.length > 1 && values.every(v => v && v.unit === value.unit);
          const max = comparable ? Math.max(...values.map(v => v!.value)) : 0;
          const claim = openMetric === key && view.claims.find(c => c.id === metric.claimId);
          return <div className="ex-metric" key={key}>
            <dt><button aria-expanded={openMetric === key} onClick={() => setOpenMetric(openMetric === key ? '' : key)}>{metric.label}</button></dt>
            <dd>{metric.value}{metric.unit && <small>{metric.unit}</small>}</dd>
            {max > 0 && value && <div className="ex-metric-line" aria-hidden="true"><i style={{ width: `${value.value / max * 100}%` }} /></div>}
            {metric.note && <small>{metric.note}</small>}
            {claim && <div className="ex-metric-source"><CitedClaims claims={[claim]} view={view} /></div>}
          </div>;
        })}</dl>
        <Cast people={castOf(view, col.portraitIds)} onOpen={onOpenObject} />
        <div className="ex-objects">{castOf(view, col.objectIds).map(obj => <button key={obj.id} onClick={() => onOpenObject(obj.id)}>{obj.name}</button>)}</div>
      </article>)}</div>
      <SceneNotes scene={scene} view={view}><p>{scene.synthesis}</p></SceneNotes>
    </div></section>;
}
