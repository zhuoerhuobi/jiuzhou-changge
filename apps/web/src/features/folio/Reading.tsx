import { useEffect, useRef, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { objectType, type ObjectTypeRegistry } from '@/lib/catalog';
import type { Backlink, Reading, ReadingRef, RelatedObjects } from '@/lib/knowledge';
import { hasPortrait } from '@/lib/portraits';
import { Eyebrow, Portrait, Seal } from '@/ui/marks';
import { Prose } from '@/ui/Prose';
import { jointStories } from './stories';

export interface Navigation {
  url: (id: string, pair?: string, at?: string) => string;
  open: (id: string, at?: string) => void;
  pair: (other: ReadingRef) => void;
}

/** Ordinary clicks stay in the atlas. Copy link, open in another tab and modified clicks stay native. */
export function Jump({ go, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { go: () => void }) {
  return <a {...props} onClick={event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    event.preventDefault();
    go();
  }} />;
}

type Registry = ObjectTypeRegistry | null;
export function Imprint({ item, registry, large = false }: { item: ReadingRef; registry: Registry; large?: boolean }) {
  return <span className="reading-imprint" aria-hidden="true">
    {item.type === 'person' && hasPortrait(item.id)
      ? <Portrait id={item.id} name={item.name} size={large ? 'md' : 'sm'} />
      : <Seal registry={registry} type={item.type} size={large ? 'lg' : 'sm'} />}
  </span>;
}

type NamedRef = ReadingRef & { lead?: string };
function Word({ item, text, nav, registry, repeat }: { item: NamedRef; text: string; nav: Navigation; registry: Registry; repeat?: boolean }) {
  const [box, setBox] = useState<DOMRect | null>(null);
  const timer = useRef(0);
  const dismiss = () => { window.clearTimeout(timer.current); setBox(null); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!box) return;
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [box]);
  const above = box && box.top > 160;
  const name = item.name === text ? text : `${text}（${item.name}）`;
  return <Jump className={`reading-word${text.length <= 5 ? ' is-short' : ''}${repeat ? ' is-repeat' : ''}`}
    data-mention={item.id} href={nav.url(item.id)} tabIndex={repeat ? -1 : undefined}
    aria-label={name} go={() => nav.open(item.id)}
    onPointerEnter={e => {
      if (e.pointerType !== 'mouse') return;
      const word = e.currentTarget;
      timer.current = window.setTimeout(() => setBox(word.getBoundingClientRect()), 240);
    }}
    onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setBox(e.currentTarget.getBoundingClientRect()); }}
    onKeyDown={e => { if (e.key === 'Escape') { dismiss(); e.stopPropagation(); } }}
    onPointerLeave={dismiss} onBlur={dismiss}>
    {text}
    {box && createPortal(<span className="reading-preview" aria-hidden="true" style={{
      left: Math.max(12, Math.min(window.innerWidth - 304, box.left + box.width / 2 - 146)),
      ...(above ? { bottom: window.innerHeight - box.top + 8 } : { top: box.bottom + 8 }),
    }}>
      <Imprint item={item} registry={registry} />
      <span><b>{item.name}</b><small>{objectType(registry, item.type)?.label}</small>
        {item.lead && <span className="preview-text">{item.lead}</span>}
      </span>
    </span>, document.body)}
  </Jump>;
}

export function LinkedProse({ text, reading, registry, nav, rich, tail, collapsed, maxBlocks, mobile }: {
  text: string; reading?: Reading; registry: Registry; nav: Navigation; rich: boolean;
  tail?: ReactNode; collapsed: boolean; maxBlocks: number; mobile?: boolean;
}) {
  const links = reading?.mentions.flatMap(item => item.hits.map(hit => ({
    ...hit, node: <Word key={hit.start} item={item} text={hit.text} repeat={hit.repeat} nav={nav} registry={registry} />,
  }))).sort((a, b) => a.start - b.start);
  return <Prose text={text} links={links} className={`folio-prose${rich ? ' is-rich' : ''}`}
    collapsed={collapsed} maxBlocks={maxBlocks} previewLength={mobile ? 100 : 152} tail={tail} />;
}

/** 小记只在两卷提供的对象中匹配，随在线资料一起更新。书名内不嵌套人名。 */
export function StoryText({ text, refs, nav, registry }: {
  text: string; refs: NamedRef[]; nav: Navigation; registry: Registry;
}) {
  const words = new Map<string, NamedRef | null>();
  for (const ref of refs) {
    const old = words.get(ref.name);
    if (ref.name.length >= 2 && text.includes(ref.name)) {
      words.set(ref.name, old === undefined || old?.id === ref.id ? ref : null);
    }
  }
  const names = [...words.keys()].sort((a, b) => b.length - a.length);
  const nodes: ReactNode[] = [];
  let last = 0;
  for (let pos = 0; pos < text.length; pos++) {
    const name = text[pos] === '《' ? text.slice(pos).match(/^《[^》]+》/)?.[0] : names.find(n => text.startsWith(n, pos));
    if (!name) continue;
    const item = words.get(name);
    if (item) {
      nodes.push(text.slice(last, pos), <Word key={pos} item={item} text={name} nav={nav} registry={registry} />);
      words.delete(name);
      last = pos + name.length;
    }
    pos += name.length - 1;
  }
  return <p>{nodes}{text.slice(last)}</p>;
}

export function storiesFor(id: string, related: RelatedObjects | null, reading?: Reading) {
  return jointStories.flatMap(story => {
    if (!story.ids.includes(id)) return [];
    const otherId = story.ids.find(i => i !== id);
    const other = reading?.peers.find(item => item.id === otherId)
      || related?.objects.find(item => item.id === otherId && related.items.some(r => r.fromId === otherId || r.toId === otherId));
    return other ? [{ story, other }] : [];
  });
}

export function StoryEntries({ id, stories, nav, registry }: {
  id: string; stories: ReturnType<typeof storiesFor>; nav: Navigation; registry: Registry;
}) {
  if (!stories.length) return null;
  return <section className="story-entries">
    <Eyebrow>对读小记</Eyebrow>
    {stories.map(({ story, other }) => <Jump className="story-entry" key={other.id}
      href={nav.url(id, other.id)} go={() => nav.pair(other)}>
      <Imprint item={other} registry={registry} />
      <span><small>{other.name}</small><b>{story.title}</b></span><span aria-hidden="true">›</span>
    </Jump>)}
  </section>;
}

export function Snippet({ item }: { item: Backlink }) {
  const pos = item.excerpt.indexOf(item.term);
  return <span className="reading-snippet">{pos < 0 ? item.excerpt : <>
    {item.excerpt.slice(0, pos)}<mark>{item.term}</mark>{item.excerpt.slice(pos + item.term.length)}
  </>}</span>;
}

export type Section = 'direct' | 'peers' | 'mentions' | 'mentionedBy';
export function sectionsFor(reading: Reading | undefined, total: number) {
  return ([
    { id: 'direct', title: '可考关系', count: total },
    { id: 'peers', title: '同涉诸人', count: reading?.peers.length ?? 0 },
    { id: 'mentions', title: '本篇所及', count: reading?.mentions.length ?? 0 },
    { id: 'mentionedBy', title: '见于他卷', count: reading?.mentionedBy.length ?? 0 },
  ] as const).filter(s => s.count);
}

export function PairLink({ id, other, nav }: { id: string; other: ReadingRef; nav: Navigation }) {
  return <Jump href={nav.url(id, other.id)} className="reading-pair-link" go={() => nav.pair(other)}
    aria-label={`与${other.name}对读`}>对读</Jump>;
}

export function ReadingList({ id, section, reading, nav, registry, limit, more }: {
  id: string; section: Exclude<Section, 'direct'>; reading: Reading; nav: Navigation;
  registry: Registry; limit: number; more: () => void;
}) {
  const items = reading[section];
  const from = section === 'mentionedBy';
  return <div className="reading-list">
    {items.slice(0, limit).map(item => {
      const at = from ? id : undefined;
      return <div className="reading-row" key={item.id}>
        <Jump className="reading-ref" href={nav.url(item.id, undefined, at)} go={() => nav.open(item.id, at)}>
          <Imprint item={item} registry={registry} />
          <span><b>{item.name}</b>{'events' in item
            ? <small>{item.events.map(e => e.name).join('、')}</small>
            : from ? <Snippet item={item} /> : <small>{'lead' in item && typeof item.lead === 'string' && item.lead || item.excerpt}</small>}
          </span>
        </Jump>
        <PairLink id={id} other={item} nav={nav} />
      </div>;
    })}
    {items.length > limit && <button type="button" className="text-button reading-more" onClick={more}>
      展阅更多（余 {items.length - limit}）</button>}
  </div>;
}
