import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Chronology, ObjectTypeRegistry } from '../lib/catalog';
import {
  evidenceRelationLabel, relationGroups, useCitations, useClaims, useEditionClaims, useObjectsOfType, useObjectSummary, useProvenance, useRelations,
  useTimeline, useTimelineOf, type ClaimEntry, type Edition, type TimelineEntry,
} from '../lib/knowledge';
import { compactYear, ganzhi, spanLabel } from '../lib/time';
import { CrossIcon, Seal, VariantMark } from './marks';

export type YearRange = { start: number; end: number };

/** 非地图透镜的纸片主面板：浮在地图上，地图仍在背后，选中对象照常打开卷宗。 */
export function LensSheet({ title, note, onClose, children }: { title: string; note?: ReactNode; onClose: () => void; children: ReactNode }) {
  return <section className="lens-sheet paper" aria-label={title}>
    <header className="lens-head">
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      <button type="button" className="icon-button" onClick={onClose} aria-label="回到地图"><CrossIcon /></button>
    </header>
    <div className="lens-body">{children}</div>
  </section>;
}

/** 主张的出处：书名、卷次定位与摘录，展开时才请求。 */
export function ClaimSource({ claimId }: { claimId: string }) {
  const { data, error } = useProvenance(claimId);
  if (error) return <p className="lens-muted">出处暂不可读。</p>;
  if (!data) return <p className="lens-muted">正在读取出处…</p>;
  const editions = new Map(data.editions.map(item => [item.id, item]));
  const sources = new Map(data.sources.map(item => [item.id, item]));
  return <div className="claim-source">
    <p>{data.claim.statement}</p>
    {data.claim.qualifiers && <p className="lens-muted">{data.claim.qualifiers}</p>}
    {data.evidence.map(item => {
      const edition = editions.get(item.editionId);
      const source = edition ? sources.get(edition.sourceId) : undefined;
      return <div key={item.id} className="claim-cite">
        <p><b>{source ? `《${source.title}》` : '出处'}</b> {item.locator}</p>
        {item.excerpt && <p className="ev-excerpt">{item.excerpt}</p>}
      </div>;
    })}
  </div>;
}

interface ChronicleItem { key: string; year: number; objectId: string; type: string; title: string; text: string; disputed: boolean; approximate: boolean }

const datedProperties = 'birth,death';

/** 年表：本段收录的、带年代的记录按年排列。同年条目不排先后。 */
export function ChronicleLens({ range, year, chronology, registry, focusId, onOpen, onClose }: {
  range: YearRange | null; year: number; chronology: Chronology | null; registry: ObjectTypeRegistry | null; focusId: string;
  onOpen: (id: string, year: number) => void; onClose: () => void;
}) {
  const events = useTimeline(range);
  const spans = useTimelineOf(range, 'polity');
  const query = range ? `start=${range.start}&end=${range.end}&limit=100` : null;
  const lives = useClaims(query && `${query}&types=person&properties=${datedProperties}`);
  const institutions = useClaims(query && `${query}&types=institution`);
  const polityProperties = registry?.types.find(item => item.id === 'polity')?.properties.map(item => item.id).join(',');
  const polityClaims = useClaims(query && polityProperties ? `${query}&types=polity&properties=${polityProperties}` : null);
  const failed = events.error && spans.error && lives.error;

  const items = useMemo(() => {
    const result: ChronicleItem[] = [];
    const inRange = (value: number | null): value is number => value !== null && !!range && value >= range.start && value <= range.end;
    const fromTimeline = (entry: TimelineEntry, text: string) => {
      if (!inRange(entry.startYear)) return;
      result.push({
        key: `t:${entry.object.id}`, year: entry.startYear, objectId: entry.object.id, type: entry.object.type, title: entry.object.name,
        text, disputed: entry.certainty === 'disputed', approximate: entry.certainty === 'approximate',
      });
    };
    for (const entry of events.data?.items || []) fromTimeline(entry, entry.originalText);
    for (const entry of spans.data?.items || []) fromTimeline(entry, `政权 · ${entry.endYear !== null ? spanLabel(entry.startYear!, entry.endYear) : `${compactYear(entry.startYear!)} 起`}`);
    /* 地图导入的政权多无对象存续期，按时间轴已关联对象的条目补上政权起始 */
    for (const entry of chronology?.entries || []) {
      if (entry.kind !== 'regime' || !entry.objectId || !inRange(entry.startYear)) continue;
      if (result.some(item => item.objectId === entry.objectId && item.year === entry.startYear)) continue;
      result.push({
        key: `y:${entry.id}`, year: entry.startYear, objectId: entry.objectId, type: 'polity', title: entry.name,
        text: `政权 · ${spanLabel(entry.startYear, entry.endYear)}`, disputed: false, approximate: Boolean(entry.approxStart),
      });
    }
    const fromClaim = (entry: ClaimEntry) => {
      if (!inRange(entry.startYear)) return;
      result.push({
        key: `c:${entry.claim.id}`, year: entry.startYear, objectId: entry.subject.id, type: entry.subject.type, title: entry.subject.name,
        text: entry.claim.statement, disputed: entry.claim.certainty === 'disputed', approximate: entry.claim.certainty === 'approximate',
      });
    };
    for (const page of [lives.data, institutions.data, polityClaims.data]) for (const entry of page?.items || []) fromClaim(entry);
    return result;
  }, [events.data, spans.data, lives.data, institutions.data, polityClaims.data, chronology, range]);

  const years = useMemo(() => {
    const groups = new Map<number, ChronicleItem[]>();
    for (const item of items) groups.set(item.year, [...(groups.get(item.year) || []), item]);
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [items]);

  const current = useRef<HTMLLIElement>(null);
  const shownYear = years.reduce<number | null>((best, [value]) => (value <= year ? value : best), null);
  useEffect(() => { current.current?.scrollIntoView({ block: 'nearest' }); }, [shownYear]);

  const note = range ? `${spanLabel(range.start, range.end)} · 同年条目不排先后` : '';
  return <LensSheet title="年表" note={note} onClose={onClose}>
    {!range && <p className="lens-muted">正在确定年代范围…</p>}
    {failed && <p className="lens-muted">知识库暂不可用，年表无法列出。地图仍可使用。</p>}
    {range && !failed && !years.length && <p className="lens-muted">{events.loading ? '正在整理…' : '这段时间本库还没有收录带年代的记录。'}</p>}
    <ol className="chronicle">
      {years.map(([value, entries]) => <li key={value} ref={value === shownYear ? current : undefined} className={value === year ? 'is-current' : ''}>
        <div className="chronicle-year"><b>{compactYear(value)}</b><small>{ganzhi(value)}</small></div>
        <ul>
          {entries.map(item => <li key={item.key}>
            <button type="button" className={item.objectId === focusId ? 'is-focus' : ''} onClick={() => onOpen(item.objectId, item.year)}>
              <span className="chronicle-title"><Seal registry={registry} type={item.type} size="sm" />{item.title}
                {item.approximate && <small>约</small>}{item.disputed && <VariantMark title="有不同记载" />}</span>
              <span className="chronicle-text">{item.text}</span>
            </button>
          </li>)}
        </ul>
      </li>)}
    </ol>
    {years.length > 0 && <p className="lens-foot">只列本库收录、带年代的记录：事件、政权起始、人物生卒、制度与户口等；没有年代的记载不在这里出现。</p>}
  </LensSheet>;
}

/** 关系：以一位人物为中心，列出与其他人物带时间、带出处的关系。不画网络图。 */
export function PeopleLens({ centerId, year, range, eraName, registry, onOpen, onClose }: {
  centerId: string; year: number; range: YearRange | null; eraName: string; registry: ObjectTypeRegistry | null; onOpen: (id: string) => void; onClose: () => void;
}) {
  /* 索引只列当前时期有记录的人物；焦点人物不在其中时另行读取，排在最前 */
  const { data: listed, error } = useObjectsOfType('person', range);
  const { data: focused } = useObjectSummary(centerId);
  const people = listed && {
    ...listed,
    items: focused?.type === 'person' && !listed.items.some(item => item.id === focused.id) ? [focused, ...listed.items] : listed.items,
  };
  const person = people?.items.find(item => item.id === centerId);
  const { data: related } = useRelations(person ? person.id : '');
  const [onlyCurrent, setOnlyCurrent] = useState(false);
  const [open, setOpen] = useState('');
  const groups = useMemo(() => {
    if (!person || !related) return [];
    return relationGroups(person.id, related, registry, year)
      .map(group => ({ ...group, rows: group.rows.filter(row => row.other?.type === 'person' && (!onlyCurrent || row.current)) }))
      .filter(group => group.rows.length);
  }, [person, related, registry, year, onlyCurrent]);
  const others = related && person ? related.items.filter(item => {
    const other = related.objects.find(object => object.id === (item.fromId === person.id ? item.toId : item.fromId));
    return other?.type !== 'person';
  }).length : 0;

  return <LensSheet title="关系" note="人物之间的关系，每条都有出处；只表示材料记载，不推定长期从属或结盟" onClose={onClose}>
    {error && <p className="lens-muted">知识库暂不可用，关系无法列出。地图仍可使用。</p>}
    <div className="people">
      <nav className="people-index" aria-label="人物">
        {eraName && <p className="people-era">{eraName}</p>}
        {people && !listed?.items.length && <p className="lens-muted">这个时期本库还没有收录人物。</p>}
        {(people?.items || []).map(item => <button key={item.id} type="button" aria-current={item.id === person?.id ? 'true' : undefined} onClick={() => onOpen(item.id)}>{item.name}</button>)}
      </nav>
      <div className="people-main">
        {!person && people && people.items.length > 0 && <p className="lens-muted">从人物索引里选一位，这里列出这位人物与其他人物的关系。</p>}
        {person && <>
          <div className="people-head">
            <h3><Seal registry={registry} type="person" size="sm" />{person.name}</h3>
            <label><input type="checkbox" checked={onlyCurrent} onChange={event => setOnlyCurrent(event.target.checked)} /> 只看 {compactYear(year)} 年有效</label>
          </div>
          {related && !groups.length && <p className="lens-muted">{onlyCurrent ? '这一年没有有效的人物关系记录。' : '本库还没有收录这位人物与其他人物的关系。'}</p>}
          {groups.map(group => <section key={group.label} className="people-group">
            <h4>{group.label}<small>{group.rows.length}</small></h4>
            <ul>
              {group.rows.map(row => <li key={row.relation.id} className={row.current ? 'is-current' : ''}>
                <div className="people-row">
                  <span className="people-span">{row.span}</span>
                  <button type="button" className="people-name" onClick={() => onOpen(row.otherId)}>{row.other?.name || row.otherId}</button>
                  <button type="button" className="mark-zheng" aria-expanded={open === row.relation.id} aria-label="查看出处" title="查看出处"
                    onClick={() => setOpen(open === row.relation.id ? '' : row.relation.id)}><span>证</span></button>
                </div>
                {open === row.relation.id && row.relation.claimIds.map(id => <ClaimSource key={id} claimId={id} />)}
              </li>)}
            </ul>
          </section>)}
          {others > 0 && <p className="lens-foot">另有 {others} 条与事件、政权、制度的关系，见卷宗。</p>}
        </>}
      </div>
    </div>
  </LensSheet>;
}

const VOLUME = /卷\s*([0-9〇零一二两三四五六七八九十百千]+)([上中下])?/;
const DIGITS: Record<string, number> = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNITS: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };

/** 汉字或阿拉伯数字卷号转为数值，如"一百零三"→103、"三百九"→309。 */
function volumeNumber(text: string) {
  if (/^\d+$/.test(text)) return Number(text);
  let total = 0;
  let digit = 0;
  for (const char of text) {
    if (char in DIGITS) digit = DIGITS[char];
    else { total += (digit || 1) * UNITS[char]; digit = 0; }
  }
  return total + digit;
}

/** 版本标签里的卷次，如"卷七十七""卷四上"；没有卷次时用整段标签。 */
function volumeOf(edition: Edition) {
  const match = edition.label.match(VOLUME);
  return match ? `卷${match[1]}${match[2] || ''}` : edition.label;
}
function volumeOrder(edition: Edition) {
  const match = edition.label.match(VOLUME);
  return match ? volumeNumber(match[1]) + (match[2] ? ' 上中下'.indexOf(match[2]) / 10 : 0) : Infinity;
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

/** 史料：按文献与卷次浏览本库引用的位置；异说栏集中列出有不同记载的条目，并列不裁定。 */
export function SourcesLens({ registry, onOpen, onClose }: { registry: ObjectTypeRegistry | null; onOpen: (id: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<'works' | 'variants'>('works');
  const [open, setOpen] = useState('');
  const { data: cited, error } = useCitations(tab === 'works');
  const { data: disputed, error: disputedError } = useClaims(tab === 'variants' ? 'certainty=disputed&limit=100' : null);
  const texts = (cited || []).filter(item => item.source.sourceType === 'text');
  const datasets = (cited || []).filter(item => item.source.sourceType !== 'text');
  const variants = useMemo(() => {
    const groups = new Map<string, ClaimEntry[]>();
    for (const entry of disputed?.items || []) groups.set(entry.subject.id, [...(groups.get(entry.subject.id) || []), entry]);
    return [...groups.values()];
  }, [disputed]);

  return <LensSheet title="史料" note="本库引用的材料与位置。材料有某种说法，不等于说法属实" onClose={onClose}>
    <div className="lens-tabs" role="tablist">
      <button type="button" role="tab" aria-selected={tab === 'works'} onClick={() => setTab('works')}>文献</button>
      <i aria-hidden="true" />
      <button type="button" role="tab" aria-selected={tab === 'variants'} onClick={() => setTab('variants')}>异说{disputed ? ` ${variants.length}` : ''}</button>
    </div>
    {tab === 'works' && <>
      {error && <p className="lens-muted">知识库暂不可用，史料无法列出。地图仍可使用。</p>}
      {texts.map(({ source, editions }) => <section key={source.id} className="work">
        <h3>《{source.title}》<small>{source.creators.join('、')}</small></h3>
        {source.coverage && <p className="lens-muted">{source.coverage}</p>}
        <ul className="volumes">
          {[...editions].sort((a, b) => volumeOrder(a.edition) - volumeOrder(b.edition)).map(({ edition, claims }) => <li key={edition.id}>
            <button type="button" aria-expanded={open === edition.id} title={edition.label} onClick={() => setOpen(open === edition.id ? '' : edition.id)}>
              <b>{volumeOf(edition)}</b><span>{claims} 条</span>
            </button>
            {open === edition.id && <div className="volume-claims">
              <p className="lens-muted">{edition.label}{edition.url && <> · <a href={edition.url} target="_blank" rel="noreferrer">查看该版本</a></>}</p>
              <EditionClaims editionId={edition.id} registry={registry} onOpen={onOpen} />
            </div>}
          </li>)}
        </ul>
      </section>)}
      {datasets.length > 0 && <section className="work">
        <h3>数据集</h3>
        <p className="lens-muted">地图与地名的来源，按记录引用，这里只列条数。</p>
        <ul className="datasets">
          {datasets.map(({ source, editions }) => <li key={source.id}><b>{source.title}</b><span>{editions.reduce((sum, item) => sum + item.claims, 0).toLocaleString('zh-CN')} 条</span></li>)}
        </ul>
      </section>}
    </>}
    {tab === 'variants' && <>
      {disputedError && <p className="lens-muted">知识库暂不可用，异说无法列出。</p>}
      <p className="lens-foot">同一件事有不同记载时，各条说法与出处并列，本库不替读者裁定。</p>
      {variants.map(entries => <section key={entries[0].subject.id} className="variant">
        <h3><button type="button" onClick={() => onOpen(entries[0].subject.id)}><Seal registry={registry} type={entries[0].subject.type} size="sm" />{entries[0].subject.name}</button></h3>
        <div className="variant-claims">
          {entries.map(entry => <ClaimSource key={entry.claim.id} claimId={entry.claim.id} />)}
        </div>
      </section>)}
    </>}
  </LensSheet>;
}

