import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { objectType, type Chronology, type ObjectTypeRegistry } from '@/lib/catalog';
import {
  VARIANT_PAGE, citationsOf, editionLabel, evidenceRelationLabel, useAllClaims, useCitations, useEditionClaims, usePeople, useTimelineOf, useVariants,
  type Claim, type Edition, type EventEntry, type ObjectSummary, type VariantPage,
} from '@/lib/knowledge';
import { hasPortrait } from '@/lib/portraits';
import { compactYear, ganzhi, spanLabel } from '@/lib/time';
import { Eyebrow, Portrait, Seal, VariantMark } from '@/ui/marks';
import { Page } from '@/ui/Page';
import { jointStories } from '@/features/folio/stories';

import type { YearRange } from '@/app/useSpineWindow';

/* ---------- 年表 ---------- */

/** 主条目：事件、政权起讫、制度与政权的带年代记载。 */
interface Entry { key: string; objectId: string; type: string; title: string; text: string; disputed: boolean; approximate: boolean }
/** 生卒：同一人同一年只列一个名字，说法不同的标异。 */
interface Life { id: string; name: string; disputed: boolean }
interface YearBlock { entries: Entry[]; births: Life[]; deaths: Life[] }

/**
 * 年表：本段收录的、带年代的记录按年排列，同年条目不排先后。
 * 事件、政权与制度是主条目；人物生卒收成每年末尾一行小字。同一对象同一属性在同一年的多条记载并成一条。
 */
export function ChronicleLens({ range, year, registry, focusId, events, onOpen, onClose }: {
  range: YearRange | null; year: number; registry: ObjectTypeRegistry | null; focusId: string; events: EventEntry[] | null;
  onOpen: (id: string, year: number) => void; onClose: () => void;
}) {
  const spans = useTimelineOf(range, 'polity');
  const query = range ? `start=${range.start}&end=${range.end}` : null;
  const lives = useAllClaims(query && `${query}&types=person&properties=birth,death`);
  const institutions = useAllClaims(query && `${query}&types=institution`);
  const polityProperties = registry?.types.find(item => item.id === 'polity')?.properties.map(item => item.id).join(',');
  const polityClaims = useAllClaims(query && polityProperties ? `${query}&types=polity&properties=${polityProperties}` : null);
  const failed = spans.error && lives.error && institutions.error;

  const years = useMemo(() => {
    const blocks = new Map<number, YearBlock>();
    if (!range) return [];
    const at = (value: number) => {
      if (!blocks.has(value)) blocks.set(value, { entries: [], births: [], deaths: [] });
      return blocks.get(value)!;
    };
    const inside = (value: number | null): value is number => value !== null && value >= range.start && value <= range.end;
    for (const entry of events || []) {
      if (inside(entry.startYear)) at(entry.startYear).entries.push({
        key: `e:${entry.id}`, objectId: entry.id, type: entry.type, title: entry.name, text: entry.originalText,
        disputed: entry.certainty === 'disputed', approximate: entry.certainty === 'approximate',
      });
    }
    for (const entry of spans.data?.items || []) {
      if (inside(entry.startYear)) at(entry.startYear).entries.push({
        key: `p:${entry.object.id}`, objectId: entry.object.id, type: entry.object.type, title: entry.object.name,
        text: `政权 · ${entry.endYear !== null ? spanLabel(entry.startYear, entry.endYear) : `${compactYear(entry.startYear)} 起`}`,
        disputed: entry.certainty === 'disputed', approximate: entry.certainty === 'approximate',
      });
    }
    /* 同一对象同一属性在同一年的多条记载并成一条，只留第一条的陈述 */
    const seen = new Map<string, Entry>();
    for (const page of [institutions.data, polityClaims.data]) for (const item of page?.items || []) {
      if (!inside(item.startYear)) continue;
      const key = `c:${item.startYear}:${item.subject.id}:${item.claim.property || item.claim.id}`;
      const previous = seen.get(key);
      if (previous) { previous.disputed = previous.disputed || item.claim.certainty === 'disputed'; continue; }
      const entry: Entry = {
        key, objectId: item.subject.id, type: item.subject.type, title: item.subject.name, text: item.claim.statement,
        disputed: item.claim.certainty === 'disputed', approximate: item.claim.certainty === 'approximate',
      };
      seen.set(key, entry);
      at(item.startYear).entries.push(entry);
    }
    for (const item of lives.data?.items || []) {
      if (!inside(item.startYear)) continue;
      const list = item.claim.property === 'birth' ? at(item.startYear).births : at(item.startYear).deaths;
      const previous = list.find(life => life.id === item.subject.id);
      const disputed = item.claim.certainty === 'disputed';
      if (previous) previous.disputed = previous.disputed || disputed;
      else list.push({ id: item.subject.id, name: item.subject.name, disputed });
    }
    return [...blocks.entries()].sort(([a], [b]) => a - b);
  }, [events, spans.data, lives.data, institutions.data, polityClaims.data, range]);

  const current = useRef<HTMLLIElement>(null);
  const shownYear = years.reduce<number | null>((best, [value]) => (value <= year ? value : best), null);
  useEffect(() => { current.current?.scrollIntoView({ block: 'nearest' }); }, [shownYear]);
  const people = (label: string, list: Life[], value: number) => list.length > 0 && <span>
    <i>{label}</i>
    {list.map((life, index) => <Fragment key={life.id}>
      {index > 0 && '、'}
      <button type="button" className={life.id === focusId ? 'is-focus' : ''} onClick={() => onOpen(life.id, value)}>{life.name}</button>
      {life.disputed && <VariantMark title="有不同记载" />}
    </Fragment>)}
  </span>;

  const note = range ? spanLabel(range.start, range.end) : '';
  return <Page title="年表" note={note} onClose={onClose}>
    {!range && <p className="lens-muted">正在确定年代范围…</p>}
    {failed && <p className="lens-muted">年表暂不可读。</p>}
    {range && !failed && !years.length && <p className="lens-muted">{events ? '这段时间暂无记录。' : '正在整理…'}</p>}
    {shownYear !== null && <div className="chronicle-jump">
      <button type="button" className="text-button" onClick={() => current.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>
        定位至 {compactYear(shownYear)} 年
      </button>
    </div>}
    <ol className="chronicle">
      {years.map(([value, block]) => <li key={value} ref={value === shownYear ? current : undefined} className={value === year ? 'is-current' : ''}>
        <div className="chronicle-year"><b>{compactYear(value)}</b><small>{ganzhi(value)}</small></div>
        <div className="chronicle-day">
          {block.entries.length > 0 && <ul>
            {block.entries.map(item => <li key={item.key}>
              <button type="button" className={item.objectId === focusId ? 'is-focus' : ''} onClick={() => onOpen(item.objectId, value)}>
                <span className="chronicle-title"><Seal registry={registry} type={item.type} size="sm" />{item.title}
                  {item.approximate && <small>约</small>}{item.disputed && <VariantMark title="有不同记载" />}</span>
                <span className="chronicle-text">{item.text}</span>
              </button>
            </li>)}
          </ul>}
          {(block.births.length > 0 || block.deaths.length > 0) && <p className="chronicle-lives">
            {people('生', block.births, value)}{people('卒', block.deaths, value)}
          </p>}
        </div>
      </li>)}
    </ol>
  </Page>;
}

/* ---------- 人物：画像墙 ---------- */

const lifeLabel = (item: ObjectSummary) => {
  if (item.spanBasis !== 'own' || (item.startYear == null && item.endYear == null)) return '';
  if (item.startYear != null && item.endYear != null) return spanLabel(item.startYear, item.endYear);
  return item.startYear != null ? `${compactYear(item.startYear)} 生` : `卒 ${compactYear(item.endYear!)}`;
};

/**
 * 人物：当前时期的画像墙。有画像的排图，其余排姓名目录，都按生年先后；点人打开卷宗。
 * 人物之间的关系在卷宗的关系栏里。
 */
export function PeopleWall({ focusId, year, era, onOpen, onPair, onClose }: {
  focusId: string; year: number; era: Chronology['eras'][number] | null; onOpen: (id: string) => void; onClose: () => void;
  onPair: (focus: string, pair: string) => void;
}) {
  const range = useMemo(() => (era ? { start: era.startYear, end: era.endYear } : null), [era]);
  const { data, error, loading, retry } = usePeople(range);
  const [alive, setAlive] = useState(false);
  const [filter, setFilter] = useState('');
  useEffect(() => { setFilter(''); }, [era?.name]);
  const living = (item: ObjectSummary) => item.spanBasis === 'own' && item.startYear != null && item.endYear != null && item.startYear <= year && year <= item.endYear;
  const query = filter.trim();
  const people = (data?.items || []).filter(item => (!alive || living(item)) && (!query || item.name.includes(query)));
  const pictured = people.filter(item => hasPortrait(item.id));
  const named = people.filter(item => !hasPortrait(item.id));
  const peopleById = new Map(people.map(p => [p.id, p]));
  const stories = jointStories.flatMap(({ ids, title }) => {
    const first = peopleById.get(ids[0]);
    const second = peopleById.get(ids[1]);
    return first && second ? [{ first, second, title }] : [];
  });
  const livingCount = (data?.items || []).filter(living).length;
  /* 从别处带着焦点进来时，把这个人滚到视野里 */
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.querySelector('.is-focus')?.scrollIntoView({ block: 'nearest' }); }, [focusId, data, alive]);
  return <Page title="人物" note={era ? `${era.name} · ${spanLabel(era.startYear, era.endYear)}` : ''} onClose={onClose} className="is-wall">
    {error && <p className="lens-muted" role="alert">{data ? '其余人物加载失败。' : '人物加载失败。'}<button type="button" className="text-button" onClick={retry}>重新加载</button></p>}
    {(!range || loading) && <p className="lens-muted" role="status">{data ? `已载入 ${data.items.length} / ${data.total} 人，正在加载其余人物…` : '正在加载人物…'}</p>}
    {data && !data.items.length && <p className="lens-muted">这个时期暂无人物。</p>}
    {data && data.items.length > 0 && <div ref={body}>
      {(livingCount > 0 || data.items.length > 20) && <div className="wall-tools">
        {data.items.length > 20 && <input type="search" className="wall-filter" value={filter} onChange={event => setFilter(event.target.value)} placeholder="筛本朝人名" aria-label="筛选本朝人名" />}
        {livingCount > 0 && <button type="button" className="text-button" aria-pressed={alive} onClick={() => setAlive(!alive)}>{alive ? `全部 ${data.items.length} 人` : `${compactYear(year)} 年在世 ${livingCount} 人`}</button>}
      </div>}
      {stories.length > 0 && <section className="wall-pairs" aria-label="并传小记">
        <h3>并传小记</h3>
        <div>{stories.map(({ first, second, title }) => <button key={title} type="button"
          onClick={() => onPair(first.id, second.id)}>
          <span className="wall-pair-art" aria-hidden="true">
            <Portrait id={first.id} name={first.name} size="sm" />
            <Portrait id={second.id} name={second.name} size="sm" />
          </span>
          <span><b>{title}</b><small>{first.name}与{second.name}</small></span>
        </button>)}</div>
      </section>}
      {query && !people.length && <p className="lens-muted">本朝无匹配“{query}”的人物。</p>}
      {pictured.length > 0 && <div className="wall">
        {pictured.map(item => <button key={item.id} type="button" className={`wall-tile ${item.id === focusId ? 'is-focus' : ''}`} onClick={() => onOpen(item.id)}>
          <Portrait id={item.id} name={item.name} size="fill" />
          <b>{item.name}</b>
          <small>{lifeLabel(item)}</small>
        </button>)}
      </div>}
      {named.length > 0 && <>
        {pictured.length > 0 && <Eyebrow aside={<span className="count">{named.length}</span>}>名录</Eyebrow>}
        <ul className="wall-names">
          {named.map(item => <li key={item.id}>
            <button type="button" className={item.id === focusId ? 'is-focus' : ''} onClick={() => onOpen(item.id)}><b>{item.name}</b><small>{lifeLabel(item)}</small></button>
          </li>)}
        </ul>
      </>}
    </div>}
  </Page>;
}

/* ---------- 史料 ---------- */

/** 版本标签里的卷次，如"卷77"；没有卷次时用整段标签。 */
function volumeOf(edition: Edition) {
  const label = editionLabel(edition.label);
  return label.match(/卷\s*([^\s·（》]+)/)?.[0].replace(/\s/g, '') || label;
}
function volumeOrder(edition: Edition) {
  const value = Number(volumeOf(edition).replace(/^卷0*/, ''));
  return Number.isFinite(value) ? value : Infinity;
}

function EditionClaims({ editionId, registry, onOpen }: { editionId: string; registry: ObjectTypeRegistry | null; onOpen: (id: string) => void }) {
  const { data, error } = useEditionClaims(editionId);
  if (error) return <p className="lens-muted">这一卷的引用暂不可读。</p>;
  if (!data) return <p className="lens-muted">正在读取…</p>;
  return <ul className="cited">
    {data.items.map(item => <li key={item.claim.id}>
      <button type="button" className="cited-subject" onClick={() => onOpen(item.subject.id)}>
        <Seal registry={registry} type={item.subject.type} size="sm" />{item.subject.name}
        {item.claim.certainty === 'disputed' && <VariantMark title="有不同记载" />}
      </button>
      <p className="cited-statement">{item.claim.statement}</p>
      {item.evidence.map(evidence => <div key={evidence.id} className="claim-cite">
        <p><span className={`ev-rel ev-${evidence.relation}`} title={evidenceRelationLabel[evidence.relation].label}>{evidenceRelationLabel[evidence.relation].char}</span>{evidence.locator}</p>
        {evidence.excerpt && <p className="ev-excerpt">{evidence.excerpt}</p>}
      </div>)}
    </li>)}
    {data.total > data.items.length && <li className="lens-muted">另有 {data.total - data.items.length} 条未列出。</li>}
  </ul>;
}

/** 史料：按文献与卷次浏览本库引用的位置。 */
export function SourcesLens({ registry, onOpen, onClose }: { registry: ObjectTypeRegistry | null; onOpen: (id: string) => void; onClose: () => void }) {
  const [open, setOpen] = useState('');
  const { data: cited, error } = useCitations(true);
  const texts = (cited || []).filter(item => item.source.sourceType === 'text');
  const datasets = (cited || []).filter(item => item.source.sourceType !== 'text');
  return <Page title="史料" onClose={onClose}>
    {error && <p className="lens-muted">史料暂不可读。</p>}
    <div className="works">
      {texts.map(({ source, editions }) => <section key={source.id} className="work">
        <h3>《{source.title}》<small>{source.creators.join('、')}</small></h3>
        {source.coverage && <p className="lens-muted">{source.coverage}</p>}
        <ul className="volumes">
          {[...editions].sort((a, b) => volumeOrder(a.edition) - volumeOrder(b.edition)).map(({ edition, claims }) => <li key={edition.id}>
            <button type="button" aria-expanded={open === edition.id} title={editionLabel(edition.label)} onClick={() => setOpen(open === edition.id ? '' : edition.id)}>
              <b>{volumeOf(edition)}</b><span>{claims} 条</span>
            </button>
            {open === edition.id && <div className="volume-claims">
              <p className="lens-muted">{editionLabel(edition.label)}{edition.url && <> · <a href={edition.url} target="_blank" rel="noreferrer">查看该版本</a></>}</p>
              <EditionClaims editionId={edition.id} registry={registry} onOpen={onOpen} />
            </div>}
          </li>)}
        </ul>
      </section>)}
      {datasets.length > 0 && <section className="work">
        <h3>数据集</h3>
        <ul className="datasets">
          {datasets.map(({ source, editions }) => <li key={source.id}><b>{source.title}</b><span>{editions.reduce((sum, item) => sum + item.claims, 0).toLocaleString('zh-CN')} 条</span></li>)}
        </ul>
      </section>}
    </div>
  </Page>;
}

/* ---------- 异说 ---------- */

/** 一种说法：陈述、限定说明，以及每条出处的书名、定位与摘录。 */
function Account({ claim, page }: { claim: Claim; page: VariantPage }) {
  return <div className="account">
    <p className="account-statement">{claim.statement}</p>
    {claim.qualifiers && <p className="claim-qualifier">{claim.qualifiers}</p>}
    {citationsOf(claim, page).map(({ evidence, source }) => <div key={evidence.id} className="claim-cite">
      <p><b>{source ? `《${source.title.replace(/^《|》$/g, '')}》` : '出处'}</b> {evidence.locator}</p>
      {evidence.excerpt && <p className="ev-excerpt">{evidence.excerpt}</p>}
    </div>)}
  </div>;
}

function VariantBatch({ range, offset, registry, focusId, onOpen, onTotal }: {
  range: YearRange; offset: number; registry: ObjectTypeRegistry | null; focusId: string; onOpen: (id: string) => void; onTotal: (total: number) => void;
}) {
  const { data, error } = useVariants(range, offset);
  useEffect(() => { if (data) onTotal(data.total); }, [data, onTotal]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector('.variant.is-focus')?.scrollIntoView({ block: 'nearest' }); }, [focusId, data]);
  if (error) return <p className="lens-muted">异说暂不可读。</p>;
  if (!data) return <p className="lens-muted">正在读取…</p>;
  if (!data.total) return <p className="lens-muted">这个时期暂无并列的不同记载。</p>;
  return <div ref={box}>
    {data.items.map(({ subject, groups }) => {
      const properties = objectType(registry, subject.type)?.properties || [];
      return <section key={subject.id} className={`variant ${subject.id === focusId ? 'is-focus' : ''}`}>
        <h3><button type="button" onClick={() => onOpen(subject.id)}><Seal registry={registry} type={subject.type} size="sm" />{subject.name}</button></h3>
        {groups.map(group => <div key={group.property || ''} className="variant-group">
          {group.property && <h4>{properties.find(item => item.id === group.property)?.label || group.property}</h4>}
          <div className="variant-claims">{group.claims.map(claim => <Account key={claim.id} claim={claim} page={data} />)}</div>
        </div>)}
      </section>;
    })}
  </div>;
}

/** 异说：当前时期有不同记载的对象。同一属性的各说并排，各附出处与摘录，不裁定。 */
export function VariantsLens({ range, era, registry, focusId, onOpen, onClose }: {
  range: YearRange | null; era: string; registry: ObjectTypeRegistry | null; focusId: string; onOpen: (id: string) => void; onClose: () => void;
}) {
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => { setPages(1); setTotal(null); }, [range?.start, range?.end]);
  const rest = total === null ? 0 : total - pages * VARIANT_PAGE;
  return <Page title="异说" note={range ? `${era} · ${spanLabel(range.start, range.end)}` : ''} onClose={onClose}>
    {!range && <p className="lens-muted">正在确定年代范围…</p>}
    {range && <div className="variants">
      {Array.from({ length: pages }, (_, index) => <VariantBatch key={`${range.start}:${index}`} range={range} offset={index * VARIANT_PAGE}
        registry={registry} focusId={focusId} onOpen={onOpen} onTotal={setTotal} />)}
      {rest > 0 && <button type="button" className="more-button" onClick={() => setPages(pages + 1)}>另有 {rest} 个对象 ↓</button>}
    </div>}
  </Page>;
}
