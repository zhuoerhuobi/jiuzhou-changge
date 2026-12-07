import { useState, type ReactNode } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionScene, ExhibitionView } from '@/lib/knowledge';
import { portraitUrl } from '@/lib/portraits';
import { compactYear } from '@/lib/time';
import { Eyebrow, RedSeal } from '@/ui/marks';

export function sealOrder(text: string): string[] {
  const chars = Array.from(text).slice(0, 4);
  return chars.length === 4 ? [chars[2], chars[0], chars[3], chars[1]] : chars;
}

export function TitleLeaf({ title, kicker, seal, label }: { title: string; kicker: string; seal: string[]; label?: string }) {
  const [main, ...rest] = title.split('：');
  return <header className="ex-title-leaf">
    <p className="ex-era-slip">{kicker}</p>
    <h2><strong>{main}</strong>{rest.length > 0 && <span>{rest.join('：')}</span>}</h2>
    {seal.length > 0 && <RedSeal chars={seal} label={label} />}
  </header>;
}

export function Engraving({ id, name }: { id: string; name: string }) {
  return <span className="ex-portrait"><img src={portraitUrl(id)} alt={name} loading="lazy" width="300" height="400"
    onError={event => { if (!event.currentTarget.src.endsWith('/default.webp')) event.currentTarget.src = '/portraits/default.webp'; }} /></span>;
}

export function Cast({ people, onOpen }: { people: { id: string; name: string }[]; onOpen?: (id: string) => void }) {
  return <div className="ex-cast">{people.map(({ id, name }) => {
    const portrait = <><Engraving id={id} name={name} />{name && <span>{name}</span>}</>;
    return onOpen ? <button type="button" key={id} onClick={() => onOpen(id)}>{portrait}</button> : <div key={id}>{portrait}</div>;
  })}</div>;
}

export function castOf(view: ExhibitionView, ids: string[]) {
  return ids.flatMap(id => {
    const person = view.objects.find(object => object.id === id);
    return person ? [{ id, name: person.name }] : [];
  });
}

export function SceneHeading({ scene, children }: { scene: ExhibitionScene; children?: ReactNode }) {
  const year = scene.yearLabel || (scene.year != null ? `${compactYear(scene.year)} 年` : '');
  return <header className="ex-heading">
    <Eyebrow aside={<time>{year}</time>}>{scene.label || scene.act || '正文'}</Eyebrow>
    <h2>{scene.title}</h2>
    {(children || scene.lead) && <p className="ex-lead">{children || scene.lead}</p>}
  </header>;
}

export function SceneNotes({ scene, view, label, children }: { scene: ExhibitionScene; view: ExhibitionView; label?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const claims = scene.claimIds.flatMap(id => view.claims.find(claim => claim.id === id) ?? []);
  return <details className="ex-notes" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{label || '详述与出处'}{!label && <small>所据 {claims.length} 条记载</small>}</summary>
    {open && <div className="ex-notes-body"><p>{scene.text}</p>{children}
      {claims.length > 0 && <CitedClaims claims={claims} view={view} />}</div>}
  </details>;
}
