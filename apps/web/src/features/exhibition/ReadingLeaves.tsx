import type { ReactNode } from 'react';
import type { ExhibitionScene } from '@/lib/knowledge';
import type { Sheet } from './ReadingSheet';
import type { Gallery } from './GalleryParts';

type Open = (sheet: Sheet) => void;

function prose(text: string, scene: ExhibitionScene, names: Map<string, string>, seen: Set<string>, open: Open) {
  const terms = new Map<string, string>();
  for (const note of scene.notes) {
    for (const term of [names.get(note.objectId), ...note.aliases]) if (term) terms.set(term, note.objectId);
  }
  const words = [...terms.keys()].sort((a, b) => b.length - a.length).map(word => word.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&'));
  if (!words.length) return text;
  const pieces: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(new RegExp(words.join('|'), 'g'))) {
    const word = match[0], index = match.index!;
    if (index < cursor || (word === '平原' && /关中|华北|河北|宁夏|黄淮|河洛/.test(text.slice(Math.max(0, index - 2), index)))) continue;
    const id = terms.get(word)!;
    const relation = scene.notes.find(note => note.objectId === id)?.relationId;
    const key = relation || id;
    const first = index > cursor && '“〈（「'.includes(text[index - 1]) ? index - 1 : index;
    const last = index + word.length;
    let end = last;
    if (text.startsWith('副之', last)) end += 2;
    while (end < text.length && '，。；、”〉）！』」：'.includes(text[end])) end++;
    pieces.push(text.slice(cursor, first),
      <span className="lf-bind" key={index}>{text.slice(first, index)}
        <button className={'lf-term' + (seen.has(key) ? ' is-repeat' : '')} aria-haspopup="dialog"
          onClick={() => open({ kind: 'object', scene, id })}>{word}</button>{text.slice(last, end)}
      </span>);
    seen.add(key);
    cursor = end;
  }
  pieces.push(text.slice(cursor));
  return pieces;
}


export function Caption({ gallery }: { gallery: Gallery }) {
  const { cue, names, open } = gallery;
  const scene = cue.scene;
  if (cue.title || cue.verse) return null;
  const when = { ...scene, year: cue.year, yearLabel: cue.date };
  return <article className="gs-caption" aria-live="polite" aria-atomic="true" aria-label={scene.title} data-section={scene.id} data-part={cue.part}>
    <p key={cue.index}>{prose(cue.text, when, names, new Set(), open)}</p>
  </article>;
}
