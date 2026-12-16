import { useState } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import { relationGroups, timeBounds, timeLabel, useDossier, type Backlink, type Reading, type ReadingRef, type RelatedObjects } from '@/lib/knowledge';
import { ClaimSource } from '@/ui/ClaimSource';
import { EvidenceMark, Eyebrow } from '@/ui/marks';
import { Imprint, Jump, Snippet, StoryEntries, StoryText, storiesFor, type Navigation } from './Reading';

type Registry = ObjectTypeRegistry | null;

export function pairFor(id: string, otherId: string, related: RelatedObjects | null, reading?: Reading) {
  const peer = reading?.peers.find(p => p.id === otherId);
  const outgoing = reading?.mentions.find(m => m.id === otherId);
  const incoming = reading?.mentionedBy.find(m => m.id === otherId);
  const direct = related?.items.some(r => r.fromId === otherId || r.toId === otherId)
    ? related.objects.find(o => o.id === otherId) : undefined;
  const other = direct || peer || outgoing || incoming;
  if (!other || id === otherId) return null;
  const story = storiesFor(id, related, reading).find(s => s.other.id === otherId)?.story;
  return { other, peer, outgoing, incoming, story };
}
export type Pair = NonNullable<ReturnType<typeof pairFor>>;

function Endpoint({ item, registry, nav }: { item: ReadingRef; registry: Registry; nav: Navigation }) {
  return <Jump className="pair-end" href={nav.url(item.id)} go={() => nav.open(item.id)}>
    <Imprint item={item} registry={registry} large />
    <b>{item.name}</b>
  </Jump>;
}

function Passage({ source, target, item, nav }: {
  source: ReadingRef; target: string; item: Backlink; nav: Navigation;
}) {
  return <Jump className="pair-passage" href={nav.url(source.id, undefined, target)} go={() => nav.open(source.id, target)}>
    <span><b>{source.name}</b><small>回看原处 <span aria-hidden="true">›</span></small></span>
    <Snippet item={item} />
  </Jump>;
}

function EventSources({ ids, show }: { ids: string[]; show: boolean }) {
  const [expanded, setExpanded] = useState(show);
  return <>
    <EvidenceMark label="查看双方记载" expanded={expanded} onClick={() => setExpanded(!expanded)} />
    {expanded && <div className="pair-sources">{ids.map(id => <ClaimSource key={id} claimId={id} />)}</div>}
  </>;
}

export function PairPage({ subject, pair, reading, related, registry, year, nav }: {
  subject: ReadingRef; pair: Pair; reading?: Reading; related: RelatedObjects | null;
  registry: Registry; year: number; nav: Navigation;
}) {
  const { other, peer, story, incoming, outgoing } = pair;
  const { data: companion } = useDossier(story ? other.id : '');
  const [shown, setShown] = useState<string[]>([]);
  const groups = related ? relationGroups(subject.id, related, registry, year) : [];
  const direct = groups.flatMap(g => g.rows.filter(r => r.otherId === other.id).map(row => ({ label: g.label, row })));
  const start = (id: string) => timeBounds(related?.objects.find(o => o.id === id)?.validTime)?.start ?? Infinity;
  const common = [...(peer?.events || [])].sort((a, b) => start(a.id) - start(b.id));
  const others = reading?.peers.filter(p => p.id !== other.id && p.events.some(e => common.some(c => c.id === e.id))).slice(0, 5);
  const next = storiesFor(subject.id, related, reading).filter(item => item.other.id !== other.id);
  const label = direct[0]?.label || '对读';
  return <article className="pair-page" aria-label={`${subject.name}与${other.name}对读`}>
    <div className="pair-heading">
      <Endpoint item={subject} registry={registry} nav={nav} />
      <h2><span>{label}</span></h2>
      <Endpoint item={other} registry={registry} nav={nav} />
    </div>
    {story && <section className="pair-story">
      <h3>{story.title}</h3>
      <StoryText text={story.text} nav={nav} registry={registry}
        refs={[subject, other, ...(related?.objects || []), ...(reading?.peers || []),
          ...(reading?.mentions || []), ...(companion?.reading?.mentions || [])]} />
    </section>}
    {direct.map(({ label, row }) => {
      const expanded = shown.includes(label);
      const fold = Boolean(story && (common.length || incoming || outgoing || next.length));
      return <section className="pair-section" key={label}>
        <Eyebrow aside={<span className="pair-time">
          {row.relation.validTime && row.span}
          {fold && <EvidenceMark label="查看关系依据" expanded={expanded}
            onClick={() => setShown(expanded ? shown.filter(s => s !== label) : [...shown, label])} />}
        </span>}>
          {subject.name} · {label} · {other.name}
        </Eyebrow>
        {row.role && <p className="pair-role">{[row.side, row.role].filter(Boolean).join(' · ')}</p>}
        {row.relation.summary && <StoryText text={row.relation.summary} nav={nav} registry={registry}
          refs={[subject, other, ...(related?.objects || []), ...(reading?.mentions || [])]} />}
        {(!fold || expanded) && row.relation.claimIds.map(id => <ClaimSource key={id} claimId={id} />)}
      </section>;
    })}
    {common.length > 0 && <section className="pair-section">
      <Eyebrow>同涉之事</Eyebrow>
      {common.map((event, index) => {
        const target = related?.objects.find(o => o.id === event.id);
        return <div className="pair-event" key={event.id}>
          <Jump href={nav.url(event.id)} go={() => nav.open(event.id)}>
            {target?.validTime && <small>{timeLabel(target.validTime)}</small>}<b>{event.name}</b><span aria-hidden="true">›</span>
          </Jump>
          <EventSources ids={event.claimIds} show={!story && !direct.length && index === 0} />
        </div>;
      })}
    </section>}
    {(outgoing || incoming) && <section className="pair-section">
      <Eyebrow>{outgoing && incoming ? '文中互见' : outgoing ? '本篇所及' : '见于他卷'}</Eyebrow>
      {outgoing && <Passage source={subject} target={other.id} item={outgoing} nav={nav} />}
      {incoming && <Passage source={other} target={subject.id} item={incoming} nav={nav} />}
    </section>}
    <StoryEntries id={subject.id} stories={next} nav={nav} registry={registry} />
    {others && others.length > 0 && <section className="pair-section">
      <Eyebrow>同涉诸人</Eyebrow>
      <div className="pair-others">{others.map(p => <Jump key={p.id} href={nav.url(subject.id, p.id)}
        aria-label={`${subject.name}与${p.name}对读`} go={() => nav.pair(p)}>
        <Imprint item={p} registry={registry} />{p.name}
      </Jump>)}</div>
    </section>}
  </article>;
}
