import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { citationsOf, type ExhibitionScene, type ExhibitionView } from '@/lib/knowledge';
import { safeSourceUrl } from '@/lib/atlas';
import { hasPortrait } from '@/lib/portraits';
import { CrossIcon, Portrait } from '@/ui/marks';
import { catalogue, credit, plates } from './ManuscriptTable';
import { highlighted } from './scenes/DeskScene';

export type Sheet =
  | { kind: 'contents' }
  | { kind: 'sources'; scene: ExhibitionScene; ids?: string[] }
  | { kind: 'compare'; scene: ExhibitionScene }
  | { kind: 'object'; scene: ExhibitionScene; id: string }
  | { kind: 'scan'; scene: ExhibitionScene };

export function ReadingSheet({ title, small, back, close, children }: {
  title: string; small?: boolean; back?: () => void; close: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    body.current!.scrollTop = 0;
    ref.current?.querySelector<HTMLButtonElement>('.lf-close')?.focus({ preventScroll: true });
  }, [title]);
  return <dialog className={'lf-dialog' + (small ? ' lf-brief' : '')} aria-label={title} ref={ref}
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <section>
      <header>
        {back && <button type="button" className="lf-back" onClick={back} aria-label="返回上一条">‹</button>}
        <h2>{title}</h2>
        <button type="button" className="lf-close" onClick={close} aria-label="返回正文"><CrossIcon /></button>
      </header>
      <div className="lf-sheet-body" ref={body}>{children}</div>
    </section>
  </dialog>;
}

type Citation = ReturnType<typeof citationsOf>[number];
function SourceLine({ citation }: { citation: Citation }) {
  const { evidence, edition, source } = citation;
  const link = safeSourceUrl(evidence.url || edition?.url || source?.url || undefined);
  return <p className="lf-citation">
    <span>{source && '《' + source.title.replace(/^《|》$/g, '') + '》'}{evidence.locator}</span>
    {link && <a href={link} target="_blank" rel="noopener noreferrer">查看原文 ↗</a>}
  </p>;
}

export function Sources({ scene, view, ids }: {
  scene: ExhibitionScene; view: ExhibitionView; ids?: string[];
}) {
  return <>
    <p className="lf-dateline">{scene.act}　{scene.title}</p>
    {!ids && scene.lead && <p className="lf-context">{scene.lead}</p>}
    {(ids || scene.claimIds).map(id => {
      const claim = view.claims.find(c => c.id === id);
      return claim && <article className="lf-cite" key={id}>
        <p>{claim.statement}</p>
        {claim.qualifiers && <small>{claim.qualifiers}</small>}
        {citationsOf(claim, view).map(citation => <div key={citation.evidence.id}>
          {citation.evidence.excerpt && <blockquote>{citation.evidence.excerpt}</blockquote>}
          <SourceLine citation={citation} />
        </div>)}
      </article>;
    })}
    {scene.id === 'family-letter' && <aside className="gs-provenance">
      <p>{credit}</p>
      <a href={catalogue} target="_blank" rel="noreferrer">故宫典藏　↗</a>
      <a href={plates} target="_blank" rel="noreferrer">原图　↗</a>
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0　↗</a>
    </aside>}
    {!ids && <small className="lf-credit">{view.exhibition.scenes[0].kind === 'cover' && view.exhibition.scenes[0].sourcesNote}</small>}
  </>;
}

export function Compare({ scene, view }: { scene: ExhibitionScene; view: ExhibitionView }) {
  const [index, choose] = useState(0);
  const current = scene.cases[index];
  return <>
    {scene.cases.length > 1 && <nav className="lf-choices">
      {scene.cases.map((item, i) => <button type="button" key={item.id} aria-pressed={i === index} onClick={() => choose(i)}>{item.label}</button>)}
    </nav>}
    {scene.cases.length === 1 && <p className="lf-dateline">{current.label}</p>}
    <div className="lf-differences" key={current.id}>
      {current.entries.map(entry => {
        const claim = view.claims.find(c => c.id === entry.claimId);
        const sources = claim ? citationsOf(claim, view) : [];
        const citation = entry.evidenceId ? sources.find(c => c.evidence.id === entry.evidenceId) : sources[0];
        return <article className="lf-cite" key={entry.id}>
          <h3>{entry.stanceLabel}</h3>
          {citation?.evidence.excerpt && <blockquote>{highlighted(citation.evidence.excerpt, entry.highlightSpans)}</blockquote>}
          <p>{entry.gloss}</p>
          {citation && <SourceLine citation={citation} />}
        </article>;
      })}
    </div>
  </>;
}

export function Note({ id, scene, view, follow, open }: {
  id: string; scene: ExhibitionScene; view: ExhibitionView; follow: (sheet: Sheet) => void; open: (id: string) => void;
}) {
  const obj = view.objects.find(o => o.id === id)!;
  const note = scene.notes.find(n => n.objectId === id)!;
  const relation = view.relations.find(item => item.id === note.relationId);
  const peer = relation && view.objects.find(o => o.id === (relation.fromId === id ? relation.toId : relation.fromId));
  const claims = [...new Set([...note.claimIds, ...(relation?.claimIds || [])])];
  const links = note.relatedIds.flatMap(key => {
    const other = view.objects.find(o => o.id === key);
    return other && scene.notes.some(n => n.objectId === key) ? [other] : [];
  });
  return <>
    <p className="lf-dateline">{scene.yearLabel}{peer && <>　·　{peer.name}</>}</p>
    <div className="lf-note">
      {obj.type === 'person' && hasPortrait(id) && <Portrait id={id} name={obj.name} />}
      <p>{relation?.summary || note.text}</p>
    </div>
    {links.length > 0 && <nav className="lf-related" aria-label="相关条目">{links.map(other =>
      <button key={other.id} onClick={() => follow({ kind: 'object', scene, id: other.id })}>{other.name}</button>)}</nav>}
    <footer className="lf-note-actions">
      <button onClick={() => open(id)}>查看完整卷宗<span aria-hidden="true">　›</span></button>
      {claims.length > 0 && <button onClick={() => follow({ kind: 'sources', scene, ids: claims })}>查看史料</button>}
    </footer>
    {peer && !links.some(other => other.id === peer.id) && <button className="lf-peer" onClick={() => open(peer.id)}>{peer.name} · 卷宗　›</button>}
  </>;
}
