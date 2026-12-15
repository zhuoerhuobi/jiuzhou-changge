import { Fragment, useRef, useState, type ReactNode } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionScene, ExhibitionView } from '@/lib/knowledge';
import { portraitUrl } from '@/lib/portraits';
import { compactYear } from '@/lib/time';
import { CrossIcon } from '@/ui/marks';

export function sealOrder(text: string): string[] {
  const chars = Array.from(text).slice(0, 4);
  return chars.length === 4 ? [chars[2], chars[0], chars[3], chars[1]] : chars;
}

export function Engraving({ id, name }: { id: string; name: string }) {
  return <span className="ex-portrait" aria-hidden="true"><img src={portraitUrl(id)} alt={name} loading="lazy" width="300" height="400"
    onError={event => { if (!event.currentTarget.src.endsWith('/default.webp')) event.currentTarget.src = '/portraits/default.webp'; }} /></span>;
}

export function Cast({ people, onOpen }: { people: { id: string; name: string }[]; onOpen: (id: string) => void }) {
  return <div className="ex-cast">{people.map(({ id, name }) => <button key={id} onClick={() => onOpen(id)}>
    <Engraving id={id} name={name} /><span>{name}</span>
  </button>)}</div>;
}

export function castOf(view: ExhibitionView, ids: string[]) {
  return ids.flatMap(id => {
    const person = view.objects.find(object => object.id === id);
    return person ? [{ id, name: person.name }] : [];
  });
}

export function SceneHeading({ scene }: { scene: ExhibitionScene }) {
  const date = scene.yearLabel || (scene.year != null ? `${compactYear(scene.year)} 年` : '');
  return <header className="ex-heading">
    <div className="ex-date"><span>{scene.label}</span><time>{date}</time></div>
    <h2>{scene.title}</h2>
  </header>;
}

const knownAs: Record<string, string[]> = {
  'st-person-li-longji': ['唐玄宗', '玄宗'], 'st-person-li-heng': ['唐肃宗', '肃宗'],
  'st-person-li-yu-daizong': ['李俶', '唐代宗', '代宗'], 'st-person-li-kuo': ['唐德宗', '德宗'],
};

/** 只链接本展引用的对象。完整书名和长名优先，同一个对象在一段里只落一次专名号。 */
export function Narrative({ scene, view, onOpenObject }: {
  scene: ExhibitionScene; view: ExhibitionView; onOpenObject: (id: string) => void;
}) {
  const names = new Map<string, string>();
  for (const o of view.objects) {
    for (const name of [o.name, ...(knownAs[o.id] || [])]) {
      if (name.length > 1 && (scene.lead?.includes(name) || scene.text.includes(name))) {
        names.set(name, names.has(name) && names.get(name) !== o.id ? '' : o.id);
      }
    }
  }
  const terms = [...names.keys()].sort((a, b) => b.length - a.length);
  const linked = new Set<string>();
  const inline = (text: string) => {
    const nodes: ReactNode[] = [];
    let from = 0;
    for (let i = 0; i < text.length; i++) {
      const word = text[i] === '《' ? text.slice(i).match(/^《[^》]+》/)?.[0] : terms.find(t => text.startsWith(t, i));
      if (!word) continue;
      const id = names.get(word);
      if (id && !linked.has(id)) {
        linked.add(id);
        nodes.push(<Fragment key={i}>{text.slice(from, i)}<button className="ex-name" onClick={() => onOpenObject(id)}>{word}</button></Fragment>);
        from = i + word.length;
      }
      i += word.length - 1;
    }
    return <>{nodes}{text.slice(from)}</>;
  };
  return <div className="ex-narrative">
    {scene.lead && <p className="ex-lead">{scene.lead.split(/(?<=[，。！？])/).map((part, i) =>
      <span key={i} className={part.length <= 14 ? 'ex-phrase' : undefined}>{inline(part)}</span>)}</p>}
    {scene.text.split(/\n+/).map((text, i) => <p className="ex-prose" key={i}>{inline(text)}</p>)}
  </div>;
}

/** 史料在独立的卷页中展开，读完回到原句，不改变任一幕的高度或滚动位置。 */
export function SceneNotes({ scene, view, children }: { scene: ExhibitionScene; view: ExhibitionView; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const claims = scene.claimIds.flatMap(id => view.claims.find(claim => claim.id === id) ?? []);
  return <>
    <button className="ex-source-link" aria-haspopup="dialog" onClick={() => {
      setOpen(true); dialog.current?.showModal();
    }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14M5 9h4m-4 4h4m6-4h4m-4 4h4" /></svg>
      史料与出处<small>{claims.length}</small>
    </button>
    <dialog className="ex-source-dialog" ref={dialog} onClose={() => setOpen(false)} aria-label={`${scene.title} · 史料与出处`}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {open && <div className="ex-dialog-sheet">
        <header><h2>{scene.title}</h2>
          <button className="icon-button" aria-label="关闭出处" onClick={() => dialog.current?.close()}><CrossIcon /></button>
        </header>
        <div className="ex-note-body">{children}<CitedClaims claims={claims} view={view} /></div>
      </div>}
    </dialog>
  </>;
}
