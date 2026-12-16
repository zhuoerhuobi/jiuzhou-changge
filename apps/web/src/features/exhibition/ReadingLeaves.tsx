import { memo, type ReactNode } from 'react';
import type { ExhibitionScene, ExhibitionView, PlateScene } from '@/lib/knowledge';
import { portraitUrl } from '@/lib/portraits';
import { ExpandIcon } from '@/ui/marks';
import { LivingPainting } from './LivingPainting';
import type { Sheet } from './ReadingSheet';

type Open = (sheet: Sheet) => void;
interface Context { view: ExhibitionView; open: Open }

function SourceLeaf({ scene }: { scene: PlateScene }) {
  const longest = Math.max(...scene.lines.map(line => line.text.length));
  return <figure className={'lf-leaf' + (longest >= 14 ? ' lf-dense' : '')}>
    <div>
      {scene.heading && <b>{scene.heading}</b>}
      {scene.lines.map(({ label, text, highlight }, i) => {
        const start = highlight ? text.indexOf(highlight) : -1;
        return <div className="lf-line" key={i}>
          {label && <small>{label}</small>}
          <p>{highlight && start >= 0
            ? <>{text.slice(0, start)}<em>{highlight}</em>{text.slice(start + highlight.length)}</>
            : text}</p>
        </div>;
      })}
      <figcaption>{scene.byline}</figcaption>
    </div>
  </figure>;
}

export function Illustration({ view, scene, open, paused, moving }: Context & {
  scene: ExhibitionScene; paused: boolean; moving: boolean;
}) {
  if (scene.heroMedia) return <LivingPainting src={scene.heroMedia} paused={paused} moving={moving} />;
  if (scene.kind === 'portraits') return <div className="lf-pane">
    <div className="lf-group">{scene.figures.map(person => {
      const name = view.objects.find(o => o.id === person.objectId)?.name;
      return <button key={person.objectId} className="lf-figure"
        onClick={() => open({ kind: 'object', scene, id: person.objectId })}>
        <span><img src={portraitUrl(person.objectId)} alt="" width={300} height={400} /></span>
        <b>{name}</b><small>{person.roleTag}</small>
      </button>;
    })}</div>
  </div>;
  if (scene.kind !== 'plate') return null;
  const media = view.media.find(item => item.id === scene.mediaId);
  return <div className="lf-pane">
    {scene.lines.length > 0 && <SourceLeaf scene={scene} />}
    {media?.file && <figure className="lf-manuscript">
      <button onClick={() => open({ kind: 'scan', scene })} aria-label="放大手稿">
        <img src={'/' + media.file} alt={media.caption} width={1600} height={1198} />
        <span><ExpandIcon /> 放大手稿</span>
      </button>
      <figcaption>{media.caption}　<a href={media.pageUrl} target="_blank" rel="noreferrer">{media.license} ↗</a></figcaption>
    </figure>}
  </div>;
}

export function atDate(scene: ExhibitionScene, later: boolean): ExhibitionScene {
  return scene.nextDate && later
    ? { ...scene, year: scene.nextDate.year, yearLabel: scene.nextDate.label } : scene;
}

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

/** The entire volume stays in the DOM for find, copy, keyboard and native scrolling. */
export const ReadingLeaves = memo(function ReadingLeaves({ view, open, go, finish }: Context & {
  go: (index: number) => void; finish: () => void;
}) {
  const { scenes, title } = view.exhibition;
  const names = new Map(view.objects.map(o => [o.id, o.name]));
  const seen = new Set<string>();
  return <>{scenes.map((scene, i) => {
    const first = i === 0, last = i === scenes.length - 1;
    const chapter = first || scene.act !== scenes[i - 1].act;
    const [volume, heading] = (scene.act || '').split(' · ');
    if (chapter) seen.clear();
    return <section key={scene.id} data-section={scene.id} aria-label={scene.title}
      className={'lf-section' + (first ? ' lf-first' : chapter ? ' lf-chapter' : last ? ' lf-last' : '')}>
      {chapter && <header>
        <div className="lf-kicker">{first ? volume + '　' + heading : volume}</div>
        {first ? <h1>{title}</h1> : <h2>{heading}</h2>}
      </header>}
      {scene.text.split(/\n\n/).map((p, j) => <p key={j} data-paragraph={j}>{prose(p, atDate(scene, !!scene.nextDate && j >= scene.nextDate.paragraph), names, seen, open)}</p>)}
      {scene.kind === 'plate' && scene.verse && <figure className="lf-verse">
        <blockquote>{scene.verse.text.split(/(?<=，)/).map(line => <span key={line}>{line}</span>)}</blockquote>
        <figcaption>{prose(scene.verse.sourceLabel, scene, names, new Set(), open)}</figcaption>
      </figure>}
      {first && <button className="lf-down" onClick={() => go(1)}>向下展卷　↓</button>}
      {scene.cases.length > 0 && <button className="lf-compare" onClick={() => open({ kind: 'compare', scene })}>
        查看史料异同　<span>›</span>
      </button>}
      {last && <footer><button onClick={() => go(0)}>重返卷首　↑</button><button onClick={finish}>退出特展</button></footer>}
    </section>;
  })}</>;
});
