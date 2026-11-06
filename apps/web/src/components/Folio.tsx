import { useEffect, useState } from 'react';
import { objectType, type ObjectTypeRegistry } from '../lib/catalog';
import type { ObjectVersions, ObjectView } from '../lib/objects';
import { spanLabel } from '../lib/time';
import { CrossIcon, EvidenceMark, Ornament, RedSeal, Seal } from './marks';

function VersionStrip({ versions, pigment }: { versions: ObjectVersions; pigment?: string }) {
  const width = 300;
  const span = Math.max(1, versions.end + 1 - versions.start);
  const x = (year: number) => ((year - versions.start) / span) * width;
  const current = versions.current;
  return <div className="versions">
    <div className="versions-head"><span>{versions.label}</span><span>{spanLabel(versions.start, versions.end)}</span></div>
    <svg viewBox={`0 0 ${width} 26`} role="img" aria-label={`${versions.label}，当前年份所在记录以深色标出`}>
      {versions.items.map(item => {
        const on = current !== undefined && item.start <= current && current <= item.end;
        return <rect key={`${item.start}-${item.end}`} x={x(item.start) + 0.6} y={6} height={11}
          width={Math.max(1.4, x(item.end + 1) - x(item.start) - 1.2)}
          style={{ fill: pigment || 'var(--ink-2)', fillOpacity: on ? 0.9 : 0.22 }}>
          <title>{spanLabel(item.start, item.end)}</title>
        </rect>;
      })}
      {current !== undefined && current >= versions.start && current <= versions.end && <line x1={x(current)} x2={x(current)} y1={2} y2={21} className="versions-cursor" />}
    </svg>
  </div>;
}

export function Folio({ view, registry, onClose, onFocus }: { view: ObjectView; registry: ObjectTypeRegistry | null; onClose: () => void; onFocus: () => void }) {
  const [tab, setTab] = useState<'summary' | 'sources'>('summary');
  useEffect(() => { setTab('summary'); }, [view.ref.id]);
  const definition = objectType(registry, view.type);
  const sourceCount = view.sources.length;
  const titleClass = view.title.length <= 2 ? 'folio-title is-short' : view.title.length <= 4 ? 'folio-title' : 'folio-title is-long';
  return <section className="folio paper" aria-label={`${view.title}卷宗`}>
    <header className="folio-top">
      <span className="folio-type"><Seal registry={registry} type={view.type} size="sm" />{definition?.label || '对象'}</span>
      <span className="folio-kicker">卷 宗</span>
      <button className="icon-button" type="button" onClick={onClose} aria-label="关闭卷宗"><CrossIcon /></button>
    </header>
    <div className="folio-head">
      <h2 className={titleClass}>{view.title}</h2>
      {definition && <RedSeal chars={[definition.seal]} label={definition.label} />}
    </div>
    {view.subtitle && <p className="folio-subtitle">{view.subtitle}</p>}
    {view.span && <p className="folio-span">{view.span.label} {spanLabel(view.span.start, view.span.end)}{view.span.hasEvidence && <EvidenceMark onClick={() => setTab('sources')} label="查看分期依据" />}</p>}
    <div className="folio-tabs" role="tablist" aria-label="卷宗内容">
      <button type="button" role="tab" aria-selected={tab === 'summary'} onClick={() => setTab('summary')}>概要</button>
      <i aria-hidden="true" />
      <button type="button" role="tab" aria-selected={tab === 'sources'} onClick={() => setTab('sources')}>出处 {sourceCount}</button>
    </div>
    <div className="folio-body">
      {tab === 'summary' ? <>
        <dl className="facts">
          {view.facts.map(fact => <div key={fact.label} className={fact.missing ? 'is-missing' : undefined}>
            <dt>{fact.label}</dt><dd>{fact.value}{fact.note && <small>{fact.note}</small>}</dd>
          </div>)}
        </dl>
        {view.versions && <><Ornament /><VersionStrip versions={view.versions} pigment={view.pigment} /></>}
        {view.notes.map(note => <p className="folio-note" key={note.label + note.text}><b>{note.label}</b>{note.text}{note.refs && note.refs.length > 0 && <EvidenceMark onClick={() => setTab('sources')} />}</p>)}
      </> : <ul className="source-list">
        {view.sources.map(source => <li key={source.title + (source.url || '')}>
          {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.title} <span aria-hidden="true">↗</span></a> : <span>{source.title}</span>}
          {source.detail && <small>{source.detail}</small>}
        </li>)}
        {sourceCount === 0 && <li className="is-missing">本条目尚未登记出处。</li>}
      </ul>}
    </div>
    <footer className="folio-actions">
      <button type="button" className="brush-button" onClick={onFocus}>定 位</button>
    </footer>
  </section>;
}
