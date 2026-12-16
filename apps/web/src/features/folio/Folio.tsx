import { Fragment, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode, type Ref } from 'react';
import type { FolioSnap } from '@/app/layout';
import { objectType, type ObjectTypeRegistry } from '@/lib/catalog';
import {
  certaintyLabel, claimKindLabel, covers, editionLabel, evidenceRelationLabel, nameAt, relationGroups, timeBounds, timeLabel,
  type Claim, type Dossier, type ExhibitionPlacement, type KnowledgeObject, type ReadingRef, type RelatedObjects, type TopicPlacement,
} from '@/lib/knowledge';
import type { ObjectVersions, ObjectView, SourceLink } from '@/lib/objects';
import type { CareerStep, Side } from '@/lib/knowledge';
import { compactYear, spanLabel } from '@/lib/time';
import { safeSourceUrl } from '@/lib/atlas';
import { CollapseIcon, CrossIcon, EvidenceMark, Eyebrow, ExpandIcon, Ornament, Portrait, Seal } from '@/ui/marks';
import { ClaimSource } from '@/ui/ClaimSource';
import { parseProse } from '@/ui/Prose';
import { hasPortrait } from '@/lib/portraits';
import { Jump, LinkedProse, PairLink, ReadingList, StoryEntries, sectionsFor, storiesFor, type Navigation, type Section } from './Reading';
import { PairPage, pairFor } from './Pair';

type Tab = 'summary' | 'relations' | 'evidence';
export interface Bookmark {
  tab: Tab; section: Section; limit: number; opened: string[]; proseOpen: boolean; scroll: number; title: string;
}
const RELATION_FOLD = 6;
const bookTitle = (title: string) => (title.startsWith('《') ? title : `《${title}》`);
export type DossierState = 'loading' | 'ready' | 'unavailable';

function VersionStrip({ versions, pigment, onYear }: { versions: ObjectVersions; pigment?: string; onYear: (year: number) => void }) {
  const width = 300;
  const span = Math.max(1, versions.end + 1 - versions.start);
  const x = (year: number) => ((year - versions.start) / span) * width;
  const current = versions.current;
  return <div className="versions">
    <div className="versions-head"><span>{versions.label}</span><span>{spanLabel(versions.start, versions.end)}</span></div>
    <svg viewBox={`0 0 ${width} 26`} role="group" aria-label={`${versions.label}，当前年份所在记录以深色标出，点击一段转到该年`}>
      {versions.items.map(item => {
        const on = current !== undefined && item.start <= current && current <= item.end;
        return <rect key={`${item.start}-${item.end}`} x={x(item.start) + 0.6} y={6} height={11}
          width={Math.max(1.4, x(item.end + 1) - x(item.start) - 1.2)} className={on ? 'is-on' : undefined}
          style={{ fill: pigment || 'var(--ink-2)', fillOpacity: on ? 0.9 : 0.22 }} onClick={() => { if (!on) onYear(item.start); }}>
          <title>{spanLabel(item.start, item.end)}{on ? '' : ' · 点击转到'}</title>
        </rect>;
      })}
      {current !== undefined && current >= versions.start && current <= versions.end && <line x1={x(current)} x2={x(current)} y1={2} y2={21} className="versions-cursor" />}
    </svg>
  </div>;
}

function SourceList({ sources }: { sources: SourceLink[] }) {
  return <ul className="source-list">
    {sources.map(source => <li key={source.title + (source.url || '')}>
      {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.title} <span aria-hidden="true">↗</span></a> : <span>{source.title}</span>}
      {source.detail && <small>{source.detail}</small>}
    </li>)}
  </ul>;
}

/** 一条主张的证据：出处·版本·定位，摘录用楷体与叙述区分，判断说明单列。 */
function ClaimEvidence({ claim, dossier }: { claim: Claim; dossier: Dossier }) {
  const lookup = useMemo(() => ({
    evidence: new Map(dossier.evidence.map(item => [item.id, item])),
    editions: new Map(dossier.editions.map(item => [item.id, item])),
    sources: new Map(dossier.sources.map(item => [item.id, item])),
  }), [dossier]);
  const items = claim.evidenceIds.map(id => lookup.evidence.get(id)).filter(item => item !== undefined);
  if (!items.length) return <p className="claim-empty">暂无证据。</p>;
  return <ul className="evidence-list">
    {items.map(item => {
      const edition = lookup.editions.get(item.editionId);
      const source = edition ? lookup.sources.get(edition.sourceId) : undefined;
      const relation = evidenceRelationLabel[item.relation];
      const url = safeSourceUrl(item.url || edition?.url || source?.url || undefined);
      return <li key={item.id}>
        <span className={`ev-rel ev-${item.relation}`} title={relation.label} aria-label={relation.label}>{relation.char}</span>
        <div className="ev-body">
          <p className="ev-source">
            {url ? <a href={url} target="_blank" rel="noreferrer">{source?.title || '未登记来源'} <span aria-hidden="true">↗</span></a> : <b>{source?.title || '未登记来源'}</b>}
            {edition && <small>{editionLabel(edition.label)}</small>}
          </p>
          <p className="ev-locator">{item.locator}</p>
          {item.excerpt && <blockquote className="ev-excerpt">{item.excerpt}</blockquote>}
          {item.interpretation && <p className="ev-note"><b>判断</b>{item.interpretation}</p>}
        </div>
      </li>;
    })}
  </ul>;
}

function ClaimCard({ claim, dossier }: { claim: Claim; dossier: Dossier }) {
  const certainty = certaintyLabel[claim.certainty];
  return <article className="claim">
    <header className="claim-head">
      <span className={`claim-kind kind-${claim.kind}`}>{claimKindLabel[claim.kind]}</span>
      <span className="claim-span">{timeLabel(claim.validTime)}</span>
      {certainty && <span className="claim-certainty">{certainty}</span>}
    </header>
    <p className="claim-statement">{claim.statement}</p>
    {claim.qualifiers && <p className="claim-qualifier">{claim.qualifiers}</p>}
    <ClaimEvidence claim={claim} dossier={dossier} />
  </article>;
}

/** 概述所据的篇章：书名、定位与固定版本链接。 */
function Passages({ dossier }: { dossier: Dossier }) {
  const passages = dossier.description?.passages || [];
  if (!passages.length) return null;
  const editions = new Map(dossier.editions.map(item => [item.id, item]));
  const sources = new Map(dossier.sources.map(item => [item.id, item]));
  return <section className="passages">
    <Eyebrow aside={<span className="count">{passages.length}</span>}>概述所据</Eyebrow>
    <ul className="source-list">
      {passages.map(passage => {
        const edition = editions.get(passage.editionId);
        const source = edition ? sources.get(edition.sourceId) : undefined;
        const url = safeSourceUrl(edition?.url || undefined);
        const title = `${source ? bookTitle(source.title) : ''}${passage.locator}`;
        return <li key={passage.editionId + passage.locator}>
          {url ? <a href={url} target="_blank" rel="noreferrer">{title} <span aria-hidden="true">↗</span></a> : <span>{title}</span>}
          {edition && <small>{editionLabel(edition.label)}</small>}
        </li>;
      })}
    </ul>
    <Ornament />
  </section>;
}

function EvidencePanel({ dossier, state, year, extra }: { dossier: Dossier | null; state: DossierState; year: number; extra: SourceLink[] }) {
  const { current, others } = useMemo(() => {
    const claims = [...(dossier?.claims || [])].sort((a, b) => (timeBounds(a.validTime)?.start ?? 0) - (timeBounds(b.validTime)?.start ?? 0));
    const timeless = (claim: Claim) => !timeBounds(claim.validTime);
    const here = (claim: Claim) => timeless(claim) || covers(claim.validTime, year);
    /* 两说并列：本年某属性有争议时，同一属性的其他说法即使年代不同也放在一起 */
    const disputedHere = new Set(claims.filter(claim => here(claim) && claim.property && claim.certainty === 'disputed').map(claim => claim.property));
    const shown = (claim: Claim) => here(claim) || (claim.certainty === 'disputed' && Boolean(claim.property) && disputedHere.has(claim.property));
    return { current: claims.filter(shown), others: claims.filter(claim => !shown(claim)) };
  }, [dossier, year]);
  return <>
    {state === 'loading' && <p className="folio-quiet">正在调取证据…</p>}
    {state === 'unavailable' && <p className="folio-quiet">暂无收录，下面是图层出处。</p>}
    {dossier && <>
      <Passages dossier={dossier} />
      {!dossier.claims.length && dossier.description?.claimIds.length ?
        dossier.description.claimIds.map(id => <ClaimSource key={id} claimId={id} />) : <>
      <Eyebrow aside={<span className="count">{current.length}</span>}>{compactYear(year)} 年的记载</Eyebrow>
      {current.length ? current.map(claim => <ClaimCard key={claim.id} claim={claim} dossier={dossier} />)
        : <p className="folio-quiet">本年暂无记载。</p>}
      {others.length > 0 && <details className="claim-others">
        <summary>其他年份 · {others.length} 条</summary>
        {others.map(claim => <details key={claim.id} className="claim-row">
          <summary><span className="claim-span">{timeLabel(claim.validTime)}</span><span>{claim.statement}</span></summary>
          <ClaimCard claim={claim} dossier={dossier} />
        </details>)}
      </details>}
      </>}
    </>}
    {extra.length > 0 && <>
      {dossier && <Ornament />}
      <Eyebrow>{dossier ? '参考' : '出处'}</Eyebrow>
      <SourceList sources={extra} />
    </>}
    {!dossier && state !== 'loading' && extra.length === 0 && <p className="folio-quiet">暂无出处。</p>}
  </>;
}

function RelationsPanel({ focusId, related, registry, year, nav, opened, expand }: {
  focusId: string; related: RelatedObjects; registry: ObjectTypeRegistry | null; year: number;
  nav: Navigation; opened: string[]; expand: (group: string) => void;
}) {
  const groups = useMemo(() => relationGroups(focusId, related, registry, year), [focusId, related, registry, year]);
  const [cited, setCited] = useState('');
  return <>
    <div className="relation-groups">{groups.map(group => {
      const open = opened.includes(group.label) || group.rows.length <= RELATION_FOLD + 1;
      const rows = open ? group.rows : group.rows.slice(0, RELATION_FOLD);
      return <section key={group.label} className="relation-group">
      <Eyebrow aside={<span className="count">{group.rows.length}</span>}>{group.label}</Eyebrow>
      <ul className="relation-list">
        {rows.map(row => <li key={row.relation.id} className={row.current ? undefined : 'is-other-year'}>
          <div className="relation-row">
            <button type="button" onClick={() => nav.open(row.otherId)}>
              {row.other?.type === 'person' && hasPortrait(row.otherId) ? <Portrait id={row.otherId} name={row.other.name} size="sm" />
                : row.other && <Seal registry={registry} type={row.other.type} size="sm" />}
              <b>{row.other ? nameAt(row.other, year) : row.otherId}</b>
              <small>{[row.role, row.side].filter(Boolean).join(' · ')}{row.relation.validTime &&
                <span>{row.role || row.side ? ' · ' : ''}{row.span}</span>}</small>
            </button>
            {row.other && <PairLink id={focusId} other={row.other} nav={nav} />}
            {row.relation.claimIds.length > 0 && <EvidenceMark expanded={cited === row.relation.id} onClick={() => setCited(cited === row.relation.id ? '' : row.relation.id)} />}
          </div>
          {row.relation.summary && <p className="relation-summary">{row.relation.summary}</p>}
          {cited === row.relation.id && row.relation.claimIds.map(id => <ClaimSource key={id} claimId={id} />)}
        </li>)}
      </ul>
      {!open && <button type="button" className="text-button relation-more" onClick={() => expand(group.label)}>
        其余 {group.rows.length - RELATION_FOLD} 条<span aria-hidden="true"> ›</span>
      </button>}
    </section>;
    })}</div>
    {related.total > related.items.length && <p className="folio-quiet">共 {related.total} 条，这里列出前 {related.items.length} 条。</p>}
  </>;
}


/** 对阵：两方时左右对列，中间一道细线；其余情况逐方列出。阵营只对本次事件成立。 */
function Sides({ sides, registry, onOpen }: { sides: Side[]; registry: ObjectTypeRegistry | null; onOpen: (id: string) => void }) {
  return <section className="sides-block">
    <Eyebrow aside={<span className="count">{sides.reduce((sum, side) => sum + side.members.length, 0)}</span>}>{sides.length === 2 ? '对阵' : '参与者'}</Eyebrow>
    <div className={sides.length === 2 ? 'sides is-versus' : 'sides'}>
      {sides.map(side => <div key={side.id || 'none'} className="side">
        {(side.id || sides.length > 1) && <h3>{side.name}</h3>}
        <ul>
          {side.members.map(member => <li key={member.id}>
            <button type="button" onClick={() => onOpen(member.id)}>
              {member.type && <Seal registry={registry} type={member.type} size="sm" />}
              <b>{member.name}</b>
              <small>{member.role}</small>
            </button>
          </li>)}
        </ul>
      </div>)}
    </div>
  </section>;
}

/** 年代序列：经历、世系、此地发生，按年代排列；同年的不排先后。 */
function Career({ title, steps, registry, onOpen }: { title: string; steps: CareerStep[]; registry: ObjectTypeRegistry | null; onOpen: (id: string) => void }) {
  return <section className="career-block">
    <Eyebrow aside={<span className="count">{steps.length}</span>}>{title}</Eyebrow>
    <ol className="career">
      {steps.map(step => <li key={step.key || step.id} className={step.current ? 'is-current' : undefined}>
        <button type="button" onClick={() => onOpen(step.id)}>
          <span className="career-year">{step.start !== null ? compactYear(step.start) : '？'}</span>
          <span className="career-main">
            <span className="career-name"><Seal registry={registry} type={step.type} size="sm" /><b>{step.name}</b></span>
            {(step.role || step.side) && <small>{[step.role, step.side].filter(Boolean).join(' · ')}</small>}
          </span>
        </button>
      </li>)}
    </ol>
  </section>;
}

function ExhibitionEntries({ entries, current, visit, year }: {
  entries: ExhibitionPlacement[]; year: number; current?: string; visit?: (id: string, scene: string) => void;
}) {
  const choices = current ? entries.filter(item => item.sceneId === current)
    : entries.filter((item, i) => entries.findIndex(e => e.exhibitionId === item.exhibitionId && e.text === item.text) === i);
  const [index, select] = useState<number | null>(null);
  const distance = (entry: ExhibitionPlacement) => entry.year == null ? Infinity : Math.abs(year - entry.year);
  const item = index === null
    ? choices.reduce<ExhibitionPlacement | undefined>((near, entry) => !near || distance(entry) < distance(near) ? entry : near, undefined)
    : choices[index];
  if (!item) return null;
  return <details className="folio-exhibitions" open={current && choices.length ? true : undefined}>
    <summary>特展　{item.title}{current && ' · ' + item.heading}</summary>
    {choices.length > 1 && <div>{choices.map((entry, i) =>
      <button key={entry.exhibitionId + '/' + entry.sceneId} type="button" title={entry.yearLabel ?? undefined} aria-pressed={item === entry}
        onClick={() => select(i)}>{entry.heading}</button>)}</div>}
    <p>{item.text}</p>
    {!current && visit && <button className="text-button" type="button" onClick={() => visit(item.exhibitionId, item.sceneId)}>
      {item.yearLabel}　{item.heading} <span aria-hidden="true">›</span>
    </button>}
  </details>;
}

interface FolioProps {
  ref?: Ref<() => Bookmark>;
  saved?: Bookmark;
  pairId?: string;
  at?: string;
  backId?: string;
  retryRelations?: () => void;
  url: Navigation['url'];
  onPair: (other: ReadingRef) => void;
  view: ObjectView;
  registry: ObjectTypeRegistry | null;
  year: number;
  dossier: Dossier | null;
  dossierState: DossierState;
  related: RelatedObjects | null;
  back?: string;
  onBack: () => void;
  onOpen: (id: string, target?: KnowledgeObject, at?: string) => void;
  onYear: (year: number) => void;
  onClose: () => void;
  onEdit?: () => void;
  onFocus: () => void;
  /** 概要栏最上方的附加内容，如专题里的“本节”。 */
  lead?: ReactNode;
  onTopic?: (place: TopicPlacement) => void;
  onExhibition?: (id: string, scene: string) => void;
  currentScene?: string;
  /** 宽卷宗（对开或展开）：roomy 时画像与图放大，columns 时正文在左、列表在右。 */
  roomy?: boolean;
  columns?: boolean;
  expanded?: boolean;
  /** 展开或收起；版式不允许切换时不给。 */
  onExpand?: () => void;
  /** 定位小图：地图被书页盖住时放在概要里。 */
  locator?: ReactNode;
  mobile?: boolean;
  viewportWidth?: number;
  snap?: FolioSnap;
  onSnap?: (snap: FolioSnap) => void;
  contextBack?: string;
}

export function Folio({ ref, saved, pairId, at, backId, retryRelations, url, onPair, view, registry, year,
  dossier, dossierState, related, back, onBack, onOpen, onYear, onClose, onEdit, onFocus, lead, onTopic, onExhibition, currentScene,
  roomy, columns, expanded, onExpand, locator, mobile, viewportWidth, snap = 'half', onSnap, contextBack }: FolioProps) {
  const [tab, setTab] = useState<Tab>(saved?.tab ?? 'summary');
  const [proseOpen, setProseOpen] = useState(saved?.proseOpen ?? Boolean(at));
  const [section, setSection] = useState<Section>(saved?.section ?? 'direct');
  const [limit, setLimit] = useState(saved?.limit ?? 10);
  const [opened, setOpened] = useState<string[]>(saved?.opened ?? []);
  const body = useRef<HTMLDivElement>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ active: false, startY: 0, startTime: 0, moved: false });
  const definition = objectType(registry, view.type);
  const extra = dossier ? view.sources.filter(source => !source.dataset) : view.sources;
  const evidenceCount = dossier ? dossier.claims.length || dossier.description?.claimIds.length || 0 : view.sources.length;
  const id = view.ref.id;
  const reading = dossier?.reading;
  const sections = sectionsFor(reading, related?.total || 0);
  const category = sections.find(s => s.id === section)?.id ?? sections[0]?.id;
  const hasRelations = sections.length > 0 || Boolean(retryRelations);
  const relationError = retryRelations && <p className="folio-quiet" role="alert">关系暂不可读。
    <button type="button" className="text-button" onClick={retryRelations}>重新加载</button></p>;
  const active = tab === 'relations' && !hasRelations ? 'summary' : tab;
  const openById = (target: string, anchor?: string) => onOpen(target, related?.objects.find(item => item.id === target), anchor);
  const nav: Navigation = { open: openById, pair: onPair, url };
  const pair = pairId && pairFor(id, pairId, related, reading);
  const previous = !pair && backId && pairFor(id, backId, related, reading);
  const stories = storiesFor(id, related, reading);
  const title = pair ? `${view.title}与${pair.other.name}` : view.title;
  useImperativeHandle(ref, () => () => ({
    tab, section, limit, opened, proseOpen, scroll: body.current?.scrollTop ?? 0, title,
  }));
  const restored = useRef(false);
  useLayoutEffect(() => {
    const node = body.current;
    if (restored.current || !node || !dossier || (!related && (pairId || saved))) return;
    restored.current = true;
    if (saved) node.scrollTop = saved.scroll;
    else if (at) {
      const link = Array.from(node.querySelectorAll<HTMLElement>('[data-mention]')).find(el => el.dataset.mention === at);
      link?.classList.add('is-located');
      link?.scrollIntoView({ block: 'center' });
    }
  }, [at, saved, dossier, related, pairId]);
  const proseBlocks = useMemo(() => (view.description ? parseProse(view.description) : []), [view.description]);
  const previewBlocks = proseBlocks.length > 1 && proseBlocks[0].kind === 'paragraph' && proseBlocks[0].text.length < 180 && proseBlocks[1].kind !== 'heading' ? 2 : 1;
  const isFullMobile = Boolean(mobile && snap === 'full');
  const canFold = Boolean(!roomy && !expanded && !isFullMobile && view.description && (proseBlocks.length > previewBlocks || view.description.length > 260));
  const folded = canFold && !proseOpen;
  /* 人物名竖排在绣像旁，像刻本绣像页的题名；其余对象横排。字号随字数收放 */
  const person = view.type === 'person';
  const primaryImage = dossier?.media?.find(item => item.file && item.primary);
  const glyphs = [...view.title].length;
  const upright = person && glyphs <= (mobile ? 4 : 6) && (!mobile || (viewportWidth ?? 390) >= 380);
  const size = mobile
    ? (upright ? [0, 32, 32, 28, 24][glyphs] : glyphs <= 4 ? 30 : glyphs <= 7 ? 25 : glyphs <= 11 ? 21 : 18)
    : Math.round((upright ? [0, 54, 54, 46, 38, 30, 25][glyphs] : glyphs <= 2 ? 68 : glyphs <= 4 ? 50 : glyphs <= 7 ? 38 : glyphs <= 11 ? 30 : 24) * (roomy ? 1.25 : 1));

  function onDragStart(event: PointerEvent<HTMLDivElement>) {
    if (!mobile || !onSnap) return;
    if ((event.target as HTMLElement).closest('button, a')) return;
    dragRef.current = { active: true, startY: event.clientY, startTime: performance.now(), moved: false };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onDragMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    const dy = event.clientY - dragRef.current.startY;
    if (Math.abs(dy) > 4) dragRef.current.moved = true;
    const clamped = snap === 'full' ? Math.max(0, dy) : Math.max(-180, dy);
    setDragY(clamped);
  }
  function onDragEnd(event: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active || !onSnap) return;
    const dy = event.clientY - dragRef.current.startY;
    const dt = Math.max(1, performance.now() - dragRef.current.startTime);
    const velocity = dy / dt;
    dragRef.current.active = false;
    setDragging(false);
    setDragY(0);
    if (!dragRef.current.moved) return;
    const up = dy < -55 || velocity < -0.45;
    const down = dy > 55 || velocity > 0.45;
    if (up) onSnap(snap === 'peek' ? 'half' : 'full');
    else if (down) {
      if (snap === 'full') onSnap('half');
      else if (snap === 'half') onSnap('peek');
      else onClose();
    }
  }
  const cycleSnap = () => {
    if (!onSnap) return;
    onSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'half');
  };
  const selectTab = (next: Tab) => {
    setTab(next);
    if (mobile && onSnap && next === 'relations') onSnap('full');
    else if (mobile && onSnap && snap === 'peek') onSnap('half');
  };
  const backLabel = back || (pairId ? view.title : mobile ? contextBack : undefined);
  const handleBack = back ? onBack : pairId ? () => openById(id) : onClose;
  /* 概要分两部分：叙述（本节、版本条、专题入口、概述、注）与列表（属性、对阵、世系、经历、此地发生） */
  const exhibitions = !!dossier?.exhibitions?.length && <ExhibitionEntries entries={dossier.exhibitions}
    current={currentScene} year={year} visit={onExhibition} />;
  const story = <>
    {lead}
    {currentScene && exhibitions}
    {view.versions && <VersionStrip versions={view.versions} pigment={view.pigment} onYear={onYear} />}
    {!lead && onTopic && dossier?.topics && dossier.topics.length > 0 && <p className="folio-note folio-topics"><b>专题</b>
      {dossier.topics.map(place => <button key={`${place.topicId}:${place.nodeId}`} type="button" className="text-button" onClick={() => onTopic(place)}>
        {place.title} · {place.via ? `${place.nodeName}之例` : place.nodeName}</button>)}
    </p>}
    {view.description && <div className={`folio-prose-wrap${folded ? ' is-collapsed' : ''}`}>
      <LinkedProse
        text={view.description}
        reading={reading} nav={nav} registry={registry} rich={proseBlocks.length > 1} mobile={mobile}
        collapsed={folded}
        maxBlocks={previewBlocks}
        tail={folded ? undefined : <EvidenceMark onClick={() => setTab('evidence')} label="查看依据" />}
      />
      {canFold && <div className="folio-prose-bar">
        <button type="button" className="text-button folio-prose-toggle" onClick={() => setProseOpen(open => !open)}>
          {proseOpen ? '收起正文' : '展读全文'}
        </button>
        {folded && <EvidenceMark onClick={() => setTab('evidence')} label="查看依据" />}
      </div>}
    </div>}
    {!currentScene && exhibitions}
    <StoryEntries id={id} stories={stories} nav={nav} registry={registry} />
    {person && primaryImage && <p className="folio-image-credit">{primaryImage.caption} <a href={primaryImage.pageUrl} target="_blank" rel="noreferrer">来源</a> {primaryImage.license}</p>}
    {!lead && dossier?.media && <div className="folio-media">{dossier.media.filter(item => !(person && item === primaryImage)).map(item => <figure key={item.id}>
      {item.file && <img src={`/${item.file}`} alt={item.caption} loading="lazy" />}
      <figcaption>{item.caption} <a href={item.pageUrl} target="_blank" rel="noreferrer">来源</a>{item.license && <small>{item.license}</small>}</figcaption>
    </figure>)}</div>}
  </>;
  const lists = <>
    <dl className="facts">
      {view.facts.map(fact => <div key={fact.label} className={fact.missing ? 'is-missing' : undefined}>
        <dt>{fact.label}</dt><dd>{fact.links?.length ? fact.links.map((link, i) => <Fragment key={link.id}>
          {i > 0 && '、'}<Jump className="reading-word" href={url(link.id)} go={() => openById(link.id)}>{link.name}</Jump>
        </Fragment>) : fact.value}{fact.note && <small>{fact.note}</small>}</dd>
      </div>)}
    </dl>
    {view.sides && view.sides.length > 0 && <Sides sides={view.sides} registry={registry} onOpen={openById} />}
    {view.lineage && view.lineage.length > 0 && <Career title="世系" steps={view.lineage} registry={registry} onOpen={openById} />}
    {view.career && view.career.length > 0 && <Career title="经历" steps={view.career} registry={registry} onOpen={openById} />}
    {view.here && view.here.length > 0 && <Career title="此地发生" steps={view.here} registry={registry} onOpen={openById} />}
  </>;
  const notes = view.notes.map(note => <p className="folio-note" key={note.label + note.text}><b>{note.label}</b>{note.text}{note.refs && note.refs.length > 0 && <EvidenceMark onClick={() => setTab('evidence')} />}</p>);
  const hasLists = view.facts.length > 0 || [view.sides, view.lineage, view.career, view.here].some(list => list && list.length > 0);
  const mobileClass = mobile ? `is-${snap}${dragging ? ' is-dragging' : ''}` : '';
  return <section className={`folio ${back || saved ? 'is-following' : ''} ${roomy ? 'is-roomy' : ''} ${columns ? 'is-columns' : ''} ${expanded ? 'is-expanded' : ''} ${mobileClass}`}
    style={mobile && dragY ? { transform: `translateY(${dragY}px)` } : undefined}
    aria-label={`${title}卷宗`}>
    <div className="folio-drag-zone" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
      {mobile && <button type="button" className="folio-grabber" onClick={cycleSnap} aria-label={snap === 'full' ? '收起至半屏' : '展开卷宗'}><span aria-hidden="true" /></button>}
      <header className="folio-top">
        {backLabel ? <button type="button" className="folio-back" onClick={handleBack}><span aria-hidden="true">‹</span>{backLabel}</button>
          : <span className="folio-type"><Seal registry={registry} type={view.type} size="sm" />{definition?.label || '对象'}</span>}
        <span className="folio-tools">
          {previous && <PairLink id={id} other={previous.other} nav={nav} />}
          {!pairId && onEdit && <button className="text-button" type="button" onClick={onEdit}>编辑</button>}
          {mobile && onSnap ? <button className="icon-button" type="button" onClick={() => onSnap(snap === 'full' ? 'half' : 'full')} aria-label={snap === 'full' ? '收起卷宗' : '展开卷宗'} title={snap === 'full' ? '收起' : '展开'}>{snap === 'full' ? <CollapseIcon /> : <ExpandIcon />}</button>
            : onExpand && <button className="icon-button" type="button" onClick={onExpand} aria-label={expanded ? '收起卷宗' : '展开卷宗'} title={expanded ? '收起' : '展开'}>{expanded ? <CollapseIcon /> : <ExpandIcon />}</button>}
          <button className="icon-button" type="button" onClick={onClose} aria-label="关闭卷宗"><CrossIcon /></button>
        </span>
      </header>
      {!pairId && <div className={`folio-head ${person ? 'is-person' : ''} ${upright ? 'is-upright' : ''}`} key={view.ref.id}>
        {person && (primaryImage ? <figure className="portrait portrait-md"><img src={`/${primaryImage.file}`} alt={primaryImage.caption} /></figure> : <Portrait id={view.ref.id} name={view.title} />)}
        <h2 className="folio-title" style={{ fontSize: size }}>{view.title}</h2>
        <div className="folio-meta">
          {backLabel && <span className="folio-type"><Seal registry={registry} type={view.type} size="sm" />{definition?.label || '对象'}</span>}
          {view.subtitle && <p className="folio-subtitle">{view.subtitle}</p>}
          {view.span && <p className="folio-span">{view.span.label} {view.span.original && <span className="folio-original">{view.span.original} · </span>}{spanLabel(view.span.start, view.span.end)}{view.span.hasEvidence && <EvidenceMark onClick={() => selectTab('evidence')} label="查看依据" />}</p>}
        </div>
      </div>}
    </div>
    {!pairId && <div className="tabs folio-tabs" role="tablist" aria-label="卷宗内容">
      <button type="button" role="tab" aria-selected={active === 'summary'} onClick={() => selectTab('summary')}>概要</button>
      {hasRelations && <button type="button" role="tab" aria-selected={active === 'relations'} onClick={() => selectTab('relations')}>关系</button>}
      <button type="button" role="tab" aria-selected={active === 'evidence'} onClick={() => selectTab('evidence')}>证据<small>{evidenceCount}</small></button>
    </div>}
    {pairId ? <div className="folio-body pair-body" ref={body}>
      {relationError}
      {pair && dossier ? <PairPage subject={dossier.object} pair={pair} reading={reading} related={related}
        registry={registry} year={year} nav={nav} />
        : !relationError && <p className="folio-quiet" role="status">{related && dossier ? '本卷未找到这条关联。' : '正在调取卷宗…'}</p>}
    </div> : <div className="folio-body" key={active} ref={body}>
      {active === 'summary' && (columns && (hasLists || locator)
        ? <div className="folio-columns"><div>{story}{notes}</div><aside>{locator}{lists}</aside></div>
        : <>{story}{locator}{lists}{notes}</>)}
      {active === 'relations' && <>
        {relationError}
        {sections.length > 1 && <div className="reading-sections" role="group" aria-label="关系分类">
          {sections.map(s => <button key={s.id} type="button" aria-pressed={s.id === category} onClick={() => {
            setSection(s.id); setLimit(10);
            if (body.current) body.current.scrollTop = 0;
          }}>{s.title}<small>{s.count}</small></button>)}
        </div>}
        {category === 'direct' && related && <RelationsPanel focusId={id} related={related} registry={registry} year={year}
          nav={nav} opened={opened} expand={group => setOpened([...opened, group])} />}
        {category && category !== 'direct' && reading && <ReadingList id={id} section={category}
          reading={reading} registry={registry} nav={nav} limit={limit} more={() => setLimit(limit + 20)} />}
      </>}
      {active === 'evidence' && <div className="folio-evidence"><EvidencePanel dossier={dossier} state={dossierState} year={year} extra={extra} /></div>}
    </div>}
    {!pairId && <footer className="folio-actions">
      {view.focus && <button type="button" className="button" onClick={onFocus}>定位</button>}
      {view.nearestYear !== undefined && <button type="button" className="text-button folio-goto" onClick={() => onYear(view.nearestYear!)}>转到 {compactYear(view.nearestYear)} 年<span aria-hidden="true"> ›</span></button>}
    </footer>}
  </section>;
}
