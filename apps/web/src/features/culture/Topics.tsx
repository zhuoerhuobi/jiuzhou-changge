import { useEffect, useMemo, useRef, useState } from 'react';
import { eraAt, type Chronology, type ObjectTypeRegistry } from '@/lib/catalog';
import {
  citationsOf, timeBounds, timeLabel, useTopics, type Claim, type Composition, type KnowledgeObject, type Media, type TopicListing, type TopicNode, type TopicView,
} from '@/lib/knowledge';
import { compactYear, spanLabel } from '@/lib/time';
import { safeSourceUrl } from '@/lib/atlas';
import { Page } from '@/ui/Page';
import { CrossIcon, EvidenceMark, Eyebrow, Seal, VariantMark } from '@/ui/marks';


/** 一组主张及其出处，数据取自专题或导览的组合结果。 */
export function CitedClaims({ claims, view }: { claims: Claim[]; view: Composition }) {
  return <ul className="cited">
    {claims.map(claim => <li key={claim.id}>
      <p className="cited-statement">{claim.statement}{claim.certainty === 'disputed' && <VariantMark title="有不同记载" />}</p>
      {claim.qualifiers && <p className="claim-qualifier">{claim.qualifiers}</p>}
      {citationsOf(claim, view).map(({ evidence, source }) => <div key={evidence.id} className="claim-cite">
        <p><b>{source ? `《${source.title.replace(/^《|》$/g, '')}》` : '出处'}</b> {evidence.locator}</p>
        {evidence.excerpt && <p className="ev-excerpt">{evidence.excerpt}</p>}
      </div>)}
    </li>)}
  </ul>;
}

/** 数值主张：值、单位、年代与口径并列，口径写在限定说明里。 */
function Figures({ claims, registry }: { claims: Claim[]; registry: ObjectTypeRegistry | null }) {
  const label = (id: string) => registry?.types.flatMap(type => type.properties).find(item => item.id === id)?.label || id;
  const figures = claims.filter(claim => claim.value?.number != null);
  if (!figures.length) return null;
  return <div className="figures-wrap"><table className="figures">
    <thead><tr><th>项目</th><th>数值</th><th>年代</th></tr></thead>
    <tbody>
      {figures.map(claim => <tr key={claim.id}>
        <td>{label(claim.property || '')}</td>
        <td><b>{claim.value!.number!.toLocaleString('zh-CN')}</b> {claim.value!.unit}</td>
        <td>{timeLabel(claim.validTime)}</td>
      </tr>)}
    </tbody>
    <caption>{[...new Set(figures.map(claim => claim.qualifiers).filter(Boolean))].join(' ')}</caption>
  </table></div>;
}

const claimsOf = (view: TopicView, ids: string[]) => {
  const claims = new Map(view.claims.map(item => [item.id, item]));
  return ids.flatMap(id => (claims.has(id) ? [claims.get(id)!] : []));
};

/* ---------- 首页：专题图版 ---------- */

function Plates({ topics, onTopic }: { topics: TopicListing[]; onTopic: (id: string) => void }) {
  return <div className="plates">
    {topics.map(topic => {
      const span = topic.startYear != null && topic.endYear != null ? spanLabel(topic.startYear, topic.endYear)
        : topic.year != null ? `${compactYear(topic.year)} 年前后` : '';
      const count = topic.nodes.length ? `${topic.nodeCount} 节` : `${topic.sections.length} 篇`;
      return <button key={topic.id} type="button" className="plate" onClick={() => onTopic(topic.id)}>
        <span className="plate-image">{topic.plate ? <img src={`/${topic.plate}`} alt="" loading="lazy" /> : <span className="plate-blank" aria-hidden="true">{topic.title.slice(0, 1)}</span>}</span>
        <span className="plate-text">
          <small>{[span, count].filter(Boolean).join(' · ')}</small>
          <b>{topic.title}</b>
          <span className="plate-question">{topic.researchQuestion}</span>
        </span>
      </button>;
    })}
  </div>;
}

/* ---------- 专题树 ---------- */

const ROW_BASE = 106;
const LANE = 112;
const GUTTER = 38;
const MEDAL = 46;
const MAIN_MEDAL = 54;
const TOP = 12;
/* 有立像的树：封面是竖幅，行距随之放大 */
const PLATE = { width: 76, height: 114, row: 142, centre: 61 };

interface Placed { node: TopicNode; year: number | null; row: number; cx: number; cy: number; r: number }

/** 纵轴是时间：同年同排，按朝代分段；列号由专题指定。节点是圆形的印，圆心即连线的端点。 */
function layoutTree(view: TopicView, eras: Chronology['eras'] | undefined, laneWidth = LANE, gutterWidth = GUTTER) {
  const nodes = view.topic.nodes;
  const yearOf = (node: TopicNode) => view.years[node.id] ?? node.year ?? null;
  const ordered = [...nodes].sort((a, b) => (yearOf(a) ?? -Infinity) - (yearOf(b) ?? -Infinity) || a.lane - b.lane);
  const plated = nodes.some(node => node.plate);
  const ROW = plated ? PLATE.row : ROW_BASE, centre = plated ? PLATE.centre : TOP + MAIN_MEDAL / 2;
  const rows: { year: number | null; lanes: Set<number> }[] = [];
  const placed: Placed[] = [];
  for (const node of ordered) {
    const year = yearOf(node);
    const span = node.kind === 'question' ? [node.lane, node.lane + 1] : [node.lane];
    let row = rows.findIndex(item => item.year === year && span.every(lane => !item.lanes.has(lane)));
    if (row < 0) {
      row = rows.findIndex(item => item.year !== null && year !== null && item.year > year);
      if (row < 0) row = rows.length;
      rows.splice(row, 0, { year, lanes: new Set() });
      placed.forEach(item => { if (item.row >= row) item.row += 1; });
    }
    span.forEach(lane => rows[row].lanes.add(lane));
    placed.push({ node, year, row, cx: 0, cy: 0, r: (node.plate ? PLATE.height : node.main ? MAIN_MEDAL : MEDAL) / 2 });
  }
  placed.forEach(item => { item.cx = gutterWidth + item.node.lane * laneWidth + laneWidth / 2; item.cy = item.row * ROW + centre; });
  const lanes = Math.max(0, ...nodes.map(node => node.lane + (node.kind === 'question' ? 2 : 1)));
  const bands: { name: string; from: number; to: number }[] = [];
  rows.forEach((row, index) => {
    const name = row.year === null ? '传说' : eraAt(eras, row.year)?.name || (eras && row.year < eras[0].startYear ? '史前' : '');
    const last = bands[bands.length - 1];
    if (last && last.name === name) last.to = index;
    else bands.push({ name, from: index, to: index });
  });
  return { placed, rows, bands, width: gutterWidth + lanes * laneWidth + 8, height: rows.length * ROW + 16, row: ROW, centre, laneWidth, gutterWidth };
}

/** 当前年份在树里的纵向位置：在相邻两排之间按年份插值。 */
function cursorY(rows: { year: number | null }[], year: number, ROW: number, offset: number) {
  const centre = (index: number) => index * ROW + offset;
  const dated = rows.map((row, index) => ({ year: row.year, y: centre(index) })).filter(item => item.year !== null) as { year: number; y: number }[];
  if (!dated.length) return null;
  if (year < dated[0].year) return dated[0].y - ROW / 2;
  for (let i = 0; i < dated.length - 1; i += 1) {
    const a = dated[i], b = dated[i + 1];
    if (year >= a.year && year < b.year) return b.year === a.year ? a.y : a.y + ((year - a.year) / (b.year - a.year)) * (b.y - a.y);
  }
  const last = dated[dated.length - 1];
  return year === last.year ? last.y : last.y + ROW / 2;
}

/** 节点的小图（有立像的节以立像为封面，不走这里）：指定了代表图像的取它，否则取对象自己的主图，再没有就取第一件例证的图。 */
function thumbnails(view: TopicView) {
  const files = new Map<string, string>();
  for (const item of [...view.media].sort((a, b) => Number(b.primary) - Number(a.primary))) {
    if (item.file && !files.has(item.objectId)) files.set(item.objectId, item.file);
  }
  const result = new Map<string, string>();
  for (const node of view.topic.nodes) {
    if (!node.objectId) continue;
    const own = (node.figure && files.get(node.figure)) || files.get(node.objectId);
    const example = view.relations.find(item => item.relationType === 'exemplified_by' && item.fromId === node.objectId && files.has(item.toId));
    const file = own || (example ? files.get(example.toId) : undefined);
    if (file) result.set(node.id, file);
  }
  return result;
}

function TopicTree({ view, registry, year, eras, selected, onNode, mobile }: {
  view: TopicView; registry: ObjectTypeRegistry | null; year: number; eras: Chronology['eras'] | undefined; selected: string; onNode: (node: TopicNode) => void; mobile?: boolean;
}) {
  const layout = useMemo(() => layoutTree(view, eras, mobile ? 88 : LANE, mobile ? 30 : GUTTER), [view, eras, mobile]);
  const thumbs = useMemo(() => thumbnails(view), [view]);
  const [asked, setAsked] = useState('');
  const [fitWidth, setFitWidth] = useState(false);
  const objects = useMemo(() => new Map(view.objects.map(item => [item.id, item])), [view]);
  const claims = useMemo(() => new Map(view.claims.map(item => [item.id, item])), [view]);
  const byObject = new Map(layout.placed.filter(item => item.node.objectId).map(item => [item.node.objectId!, item]));
  const byNode = new Map(layout.placed.map(item => [item.node.id, item]));
  const edges = view.relations.filter(item => item.relationType !== 'exemplified_by' && byObject.has(item.fromId) && byObject.has(item.toId));
  /* 列有名称时画列线：同一列上下相邻的两节相连，只表示先后 */
  const linked = new Set(edges.flatMap(item => [`${item.fromId}>${item.toId}`, `${item.toId}>${item.fromId}`]));
  const rails = (view.topic.lanes?.length ? view.topic.lanes : []).flatMap((_, lane) => {
    const column = layout.placed.filter(item => item.node.lane === lane && item.node.objectId).sort((a, b) => a.row - b.row);
    return column.slice(1).map((item, index) => [column[index], item] as const);
  }).filter(([a, b]) => !linked.has(`${a.node.objectId}>${b.node.objectId}`));
  const ROW = layout.row;
  const laneW = layout.laneWidth;
  const gutterW = layout.gutterWidth;
  const cursor = cursorY(layout.rows, year, ROW, layout.centre);
  const stroke = (a: Placed, b: Placed) => {
    const y1 = a.cy + a.r + 24, y2 = b.cy - b.r - 6;
    const bend = Math.max(18, (y2 - y1) * 0.55);
    return `M${a.cx},${y1} C${a.cx},${y1 + bend} ${b.cx},${y2 - bend} ${b.cx},${y2}`;
  };
  const question = layout.placed.find(item => item.node.id === asked);
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(360);
  useEffect(() => {
    if (!mobile || !box.current) return;
    const obs = new ResizeObserver(entries => setBoxWidth(Math.max(240, entries[0].contentRect.width - 16)));
    obs.observe(box.current);
    return () => obs.disconnect();
  }, [mobile]);
  const zoomScale = mobile && fitWidth ? Math.min(1, boxWidth / layout.width) : 1;
  /* 从卷宗或地图进入时，把选中的节点滚到视野里 */
  useEffect(() => { box.current?.querySelector('.tree-node.is-selected')?.scrollIntoView({ block: 'center', inline: 'nearest' }); }, [selected, view]);
  return <>
    {mobile && <div className="tree-mobile-tools">
      <button type="button" className="text-button" onClick={() => setFitWidth(value => !value)}>
        {fitWidth ? '100% 原寸' : '适应全宽'}
      </button>
    </div>}
    <div className={`tree-scroll ${mobile ? 'is-mobile-tree' : ''}`} ref={box}>
      <div className="tree-zoom-wrap" style={zoomScale < 1 ? { width: layout.width * zoomScale, height: layout.height * zoomScale + (view.topic.lanes?.length ? 34 : 0) } : undefined}>
        <div style={zoomScale < 1 ? { transform: `scale(${zoomScale})`, transformOrigin: 'top left', width: layout.width } : undefined}>
          {!!view.topic.lanes?.length && <div className="tree-heads" style={{ width: layout.width }}>
            {view.topic.lanes.map((name, lane) => <span key={name} style={{ left: gutterW + lane * laneW, width: laneW }}>{name}</span>)}
          </div>}
          <div className="tree" style={{ width: layout.width, height: layout.height }}>
            <svg className="tree-lines" width={layout.width} height={layout.height} aria-hidden="true">
              <defs>
                <filter id="tree-ink" x="-5%" y="-5%" width="110%" height="110%">
                  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
                  <feDisplacementMap in="SourceGraphic" scale="2.6" />
                </filter>
              </defs>
              {layout.bands.map((band, index) => <g key={`${band.name}-${band.from}`} className={index % 2 ? 'tree-band is-alt' : 'tree-band'}>
                <rect x={gutterW - 6} y={band.from * ROW} width={layout.width - gutterW + 6} height={(band.to - band.from + 1) * ROW + (index === layout.bands.length - 1 ? 16 : 0)} />
                {index > 0 && <><line x1={gutterW - 6} x2={layout.width} y1={band.from * ROW} y2={band.from * ROW} /><path d={`M${gutterW - 6},${band.from * ROW - 3.5} l3.5,3.5 l-3.5,3.5 l-3.5,-3.5z`} /></>}
              </g>)}
              {layout.placed.filter(item => item.node.kind === 'question').flatMap(item => (item.node.attach || []).map(id => {
                const target = byNode.get(id);
                if (!target) return null;
                return <line key={`${item.node.id}-${id}`} className="tree-ask" x1={item.cx - laneW / 2 + 18} y1={item.cy} x2={target.cx} y2={target.cy} />;
              }))}
              {rails.map(([a, b]) => <line key={`${a.node.id}-${b.node.id}`} className={a.node.main && b.node.main ? 'tree-rail is-main' : 'tree-rail'}
                x1={a.cx} x2={b.cx} y1={a.cy + a.r + 26} y2={b.cy - b.r - 8} />)}
              <g filter="url(#tree-ink)">
                {edges.map(edge => {
                  const from = byObject.get(edge.fromId)!, to = byObject.get(edge.toId)!;
                  const interpreted = edge.claimIds.every(id => claims.get(id)?.kind === 'interpretation');
                  const d = stroke(from, to);
                  const kind = `${edge.relationType === 'influenced' ? 'is-influence' : ''} ${interpreted ? 'is-interpreted' : ''}`;
                  return <g key={edge.id} className={`tree-edge ${kind}`}>
                    <path className="tree-wash" d={d} />
                    <path className="tree-stroke" d={d} />
                    <circle className="tree-dot" cx={to.cx} cy={to.cy - to.r - 4} r={2.4} />
                  </g>;
                })}
              </g>
              {cursor !== null && <line className="tree-cursor" x1={gutterW - 6} x2={layout.width} y1={cursor} y2={cursor} />}
            </svg>
            <div className="tree-era-rail" style={{ height: layout.height }}>
              {layout.bands.map(band => {
                const height = (band.to - band.from + 1) * ROW - 16;
                return <span key={`${band.name}-${band.from}`} className="tree-era"
                  style={{ top: band.from * ROW + 10, height, fontSize: Math.min(15, Math.floor(height / Math.max(1, band.name.length))) }}>{band.name}</span>;
              })}
              {cursor !== null && <span className="tree-year" style={{ top: cursor }}>{compactYear(year)}</span>}
            </div>
            {layout.placed.map(item => {
              const later = item.year !== null && item.year > year;
              if (item.node.kind === 'question') {
                return <button key={item.node.id} type="button" className={`tree-ask-node ${asked === item.node.id ? 'is-open' : ''} ${later ? 'is-later' : ''}`}
                  style={{ left: item.cx - laneW / 2 + 6, top: item.cy - 16, width: laneW * 2 - 12 }} aria-expanded={asked === item.node.id}
                  onClick={() => setAsked(asked === item.node.id ? '' : item.node.id)}>
                  <i aria-hidden="true">问</i><span>{item.node.title}</span>
                </button>;
              }
              const object = item.node.objectId ? objects.get(item.node.objectId) : undefined;
              const plate = item.node.plate;
              const thumb = plate || thumbs.get(item.node.id);
              const seal = registry?.types.find(type => type.id === object?.type)?.seal || '';
              return <button key={item.node.id} type="button"
                className={`tree-node ${item.node.main ? 'is-main' : ''} ${plate ? 'is-plate' : ''} ${selected === item.node.objectId ? 'is-selected' : ''} ${later ? 'is-later' : ''}`}
                style={{ left: item.cx - laneW / 2, top: item.cy - item.r, width: laneW, ['--medal' as string]: `${item.r * 2}px`, ['--cover' as string]: `${plate ? PLATE.width : item.r * 2}px` }} onClick={() => onNode(item.node)}>
                <span className="tree-medal">{thumb ? <img src={`/${thumb}`} alt="" loading="lazy" /> : <b>{seal}</b>}</span>
                <span className="tree-name">{object?.name || item.node.objectId}</span>
              </button>;
            })}
            {!mobile && question && <div className="tree-ask-text" style={{ left: Math.max(gutterW, Math.min(question.cx - laneW / 2, layout.width - 268)), top: question.cy + 18 }}>
              <p>{question.node.text}</p>
              {question.node.claimIds.length > 0 && <CitedClaims claims={claimsOf(view, question.node.claimIds)} view={view} />}
            </div>}
          </div>
        </div>
      </div>
    </div>
    {mobile && question && <div className="mobile-sheet-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) setAsked(''); }}>
      <section className="mobile-ask-sheet" role="dialog" aria-modal="true" aria-label={question.node.title || '专题问句'}>
        <header className="mobile-sheet-head">
          <h3><span className="ask-badge">问</span>{question.node.title}</h3>
          <button type="button" className="icon-button" onClick={() => setAsked('')} aria-label="关闭"><CrossIcon /></button>
        </header>
        <div className="mobile-ask-body">
          <p>{question.node.text}</p>
          {question.node.claimIds.length > 0 && <CitedClaims claims={claimsOf(view, question.node.claimIds)} view={view} />}
        </div>
      </section>
    </div>}
  </>;
}

/** 手机端专题默认“脉络流”：按分支筛选、按朝代分节竖排，单手轻滑阅读，点开节点直入全屏卷宗。 */
function TopicStream({ view, registry, year, eras, selected, onNode }: {
  view: TopicView; registry: ObjectTypeRegistry | null; year: number; eras: Chronology['eras'] | undefined; selected: string; onNode: (node: TopicNode) => void;
}) {
  const lanes = view.topic.lanes || [];
  const hasQuestions = view.topic.nodes.some(node => node.kind === 'question');
  const [filter, setFilter] = useState<'all' | 'main' | 'questions' | number>('all');
  const [openAsk, setOpenAsk] = useState('');
  const thumbs = useMemo(() => thumbnails(view), [view]);
  const objects = useMemo(() => new Map(view.objects.map(item => [item.id, item])), [view]);
  const streamBox = useRef<HTMLDivElement>(null);

  useEffect(() => { setFilter('all'); setOpenAsk(''); }, [view.topic.id]);
  useEffect(() => { streamBox.current?.querySelector('.is-selected')?.scrollIntoView({ block: 'center' }); }, [selected, view.topic.id]);

  const groups = useMemo(() => {
    const yearOf = (node: TopicNode) => view.years[node.id] ?? node.year ?? null;
    const filtered = view.topic.nodes.filter(node => {
      if (filter === 'all') return true;
      if (filter === 'main') return Boolean(node.main);
      if (filter === 'questions') return node.kind === 'question';
      return node.lane === filter;
    }).sort((a, b) => (yearOf(a) ?? -Infinity) - (yearOf(b) ?? -Infinity) || a.lane - b.lane);

    const out: { era: string; items: { node: TopicNode; year: number | null }[] }[] = [];
    for (const node of filtered) {
      const y = yearOf(node);
      const era = y === null ? '传说' : eraAt(eras, y)?.name || (eras && y < eras[0].startYear ? '史前' : '其他');
      const last = out[out.length - 1];
      if (last && last.era === era) last.items.push({ node, year: y });
      else out.push({ era, items: [{ node, year: y }] });
    }
    return out;
  }, [view, eras, filter]);

  return <div className="topic-stream" ref={streamBox}>
    <div className="stream-lanes" role="tablist" aria-label="分支筛选">
      <button type="button" role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>全部</button>
      {lanes.length > 0
        ? lanes.map((name, lane) => <button key={name} type="button" role="tab" aria-selected={filter === lane} onClick={() => setFilter(lane)}>{name}</button>)
        : <>
          <button type="button" role="tab" aria-selected={filter === 'main'} onClick={() => setFilter('main')}>主干</button>
          {hasQuestions && <button type="button" role="tab" aria-selected={filter === 'questions'} onClick={() => setFilter('questions')}>问</button>}
        </>}
    </div>
    {groups.map(group => <section key={group.era} className="stream-era">
      <Eyebrow aside={<span className="count">{group.items.length}</span>}>{group.era}</Eyebrow>
      <ul className="stream-list">
        {group.items.map(({ node, year: nodeYear }) => {
          const later = nodeYear !== null && nodeYear > year;
          if (node.kind === 'question') {
            const expanded = openAsk === node.id;
            return <li key={node.id} className={later ? 'is-later' : undefined}>
              <div className="stream-ask">
                <button type="button" aria-expanded={expanded} onClick={() => setOpenAsk(expanded ? '' : node.id)}>
                  <i aria-hidden="true">问</i><span>{node.title}</span>
                </button>
                {expanded && <div className="stream-ask-body">
                  <p>{node.text}</p>
                  {node.claimIds.length > 0 && <CitedClaims claims={claimsOf(view, node.claimIds)} view={view} />}
                </div>}
              </div>
            </li>;
          }
          const object = node.objectId ? objects.get(node.objectId) : undefined;
          const thumb = node.plate || thumbs.get(node.id);
          const seal = registry?.types.find(type => type.id === object?.type)?.seal || '';
          const laneName = lanes[node.lane];
          return <li key={node.id} className={later ? 'is-later' : undefined}>
            <button type="button" className={`stream-node ${selected === node.objectId ? 'is-selected' : ''}`} onClick={() => onNode(node)}>
              <span className={`stream-thumb ${node.plate ? 'is-plate' : ''} ${node.main ? 'is-main' : ''}`}>
                {thumb ? <img src={`/${thumb}`} alt="" loading="lazy" /> : <b>{seal}</b>}
              </span>
              <span className="stream-info">
                <span className="stream-head">
                  <b>{object?.name || node.objectId}</b>
                  {nodeYear !== null && <time>{compactYear(nodeYear)} 年</time>}
                </span>
                <span className="stream-tags">
                  {node.main && <em className="is-main-tag">主干</em>}
                  {laneName && <em>{laneName}</em>}
                </span>
                {node.text && <span className="stream-excerpt">{node.text}</span>}
              </span>
            </button>
          </li>;
        })}
      </ul>
    </section>)}
  </div>;
}

/** 文明透镜：首页是专题图版；进入专题后，有树的显示专题树（手机默认脉络流，可切换全景树），有分节的显示文章。 */
export function CultureLens({ registry, year, chronology, topicId, view, viewError, focusId, onTopic, onNode, onOpen, onYear, onClose, mobile }: {
  registry: ObjectTypeRegistry | null; year: number; chronology: Chronology | null; topicId: string; view: TopicView | null; viewError: boolean;
  focusId: string; onTopic: (id: string) => void; onNode: (node: TopicNode) => void; onOpen: (id: string) => void; onYear: (year: number) => void; onClose: () => void; mobile?: boolean;
}) {
  const { data: listed, error } = useTopics(true);
  const [open, setOpen] = useState<number | null>(null);
  const [treeMode, setTreeMode] = useState<'stream' | 'tree'>('stream');
  useEffect(() => { setTreeMode('stream'); }, [topicId]);
  const topic = view?.topic.id === topicId ? view.topic : null;
  if (!topicId) {
    return <Page title="文明" onClose={onClose} className="is-gallery">
      {error && <p className="lens-muted">专题暂不可读。</p>}
      {listed && !listed.length && <p className="lens-muted">暂无专题。</p>}
      {listed && listed.length > 0 && <Plates topics={listed} onTopic={onTopic} />}
    </Page>;
  }
  const first = topic?.nodes.filter(node => node.main && node.objectId)
    .sort((a, b) => (view!.years[a.id] ?? -Infinity) - (view!.years[b.id] ?? -Infinity))[0];
  return <Page title={topic?.title || ''} onClose={onClose} className={topic?.nodes.length ? 'is-tree' : 'is-article'} back={{ label: '文明', onClick: () => onTopic('') }}>
    {viewError && <p className="lens-muted">这个专题暂不可读。</p>}
    {!topic && !viewError && <p className="lens-muted">正在展开专题…</p>}
    {topic && view && <article className="topic">
      <header className={topic.plate ? 'has-plate' : undefined}>
        {topic.plate && <img className="topic-plate" src={`/${topic.plate}`} alt="" />}
        <p className="topic-question">{topic.researchQuestion}</p>
        {topic.summary && <p className="topic-summary">{topic.summary}</p>}
        <div className="topic-actions">
          {first && <button type="button" className="button is-primary" onClick={() => onNode(first)}>顺读</button>}
          {mobile && topic.nodes.length > 0 && <div className="topic-mode-switch" role="tablist" aria-label="专题视图">
            <button type="button" role="tab" aria-selected={treeMode === 'stream'} onClick={() => setTreeMode('stream')}>脉络</button>
            <button type="button" role="tab" aria-selected={treeMode === 'tree'} onClick={() => setTreeMode('tree')}>全景树</button>
          </div>}
          {!topic.nodes.length && topic.year != null && topic.year !== year && <button type="button" className="text-button" onClick={() => onYear(topic.year!)}>转到 {compactYear(topic.year)} 年</button>}
        </div>
      </header>
      {topic.nodes.length > 0 && (mobile && treeMode === 'stream'
        ? <TopicStream view={view} registry={registry} year={year} eras={chronology?.eras} selected={focusId} onNode={onNode} />
        : <TopicTree view={view} registry={registry} year={year} eras={chronology?.eras} selected={focusId} onNode={onNode} mobile={mobile} />)}
      {topic.scope && <p className="folio-note topic-scope"><b>口径</b>{topic.scope}</p>}
      {topic.sections.map((section, index) => {
        const cited = claimsOf(view, section.claimIds);
        return <section key={section.title} className="topic-section">
          <h4>{section.title}</h4>
          <p>{section.text}</p>
          <Figures claims={cited} registry={registry} />
          <button type="button" className="more-button" aria-expanded={open === index} onClick={() => setOpen(open === index ? null : index)}>
            {open === index ? '收起出处' : `所据 ${cited.length} 条记载`}
          </button>
          {open === index && <CitedClaims claims={cited} view={view} />}
        </section>;
      })}
      {!topic.nodes.length && topic.objectIds.length > 0 && <section className="topic-section">
        <h4>相关对象</h4>
        <div className="topic-objects">
          {topic.objectIds.map(id => {
            const object = view.objects.find(item => item.id === id);
            return <button key={id} type="button" onClick={() => onOpen(id)}>
              <Seal registry={registry} type={object?.type || ''} size="sm" />{object?.name || id}
            </button>;
          })}
        </div>
      </section>}
    </article>}
  </Page>;
}

/* ---------- 卷宗里的“本节” ---------- */

/** 一个节点在专题里的位置：整理文字、图片、源流与前后节。 */
export interface NodeContext {
  view: TopicView; node: TopicNode; index: number; total: number;
  previous?: TopicNode; next?: TopicNode; exemplars: KnowledgeObject[];
  sources: { node: TopicNode; relation: string }[]; targets: { node: TopicNode; relation: string }[];
}

export function nodeContext(view: TopicView | null, objectId: string): NodeContext | null {
  if (!view || !objectId) return null;
  const node = view.topic.nodes.find(item => item.objectId === objectId);
  if (!node) return null;
  const yearOf = (item: TopicNode) => view.years[item.id] ?? item.year ?? -Infinity;
  const main = view.topic.nodes.filter(item => item.main && item.objectId).sort((a, b) => yearOf(a) - yearOf(b));
  const all = view.topic.nodes.filter(item => item.objectId).sort((a, b) => yearOf(a) - yearOf(b) || a.lane - b.lane);
  const at = main.findIndex(item => item.id === node.id);
  /* 不在主干上的节，上一节、下一节取同一列里的 */
  const column = view.topic.lanes?.length ? all.filter(item => item.lane === node.lane && !item.main) : [];
  const inColumn = column.findIndex(item => item.id === node.id);
  const nodeOf = new Map(view.topic.nodes.filter(item => item.objectId).map(item => [item.objectId!, item]));
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const lines = view.relations.filter(item => item.relationType !== 'exemplified_by');
  return {
    view, node, index: all.findIndex(item => item.id === node.id) + 1, total: all.length,
    previous: at >= 0 ? main[at - 1] : column[inColumn - 1], next: at >= 0 ? main[at + 1] : column[inColumn + 1],
    exemplars: view.relations.filter(item => item.relationType === 'exemplified_by' && item.fromId === objectId)
      .flatMap(item => (objects.has(item.toId) ? [objects.get(item.toId)!] : []))
      .map((item, order) => ({ item, order, start: timeBounds(item.validTime)?.start ?? null }))
      .sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity) || a.order - b.order).map(entry => entry.item),
    sources: lines.filter(item => item.toId === objectId && nodeOf.has(item.fromId)).map(item => ({ node: nodeOf.get(item.fromId)!, relation: item.relationType === 'influenced' ? '受其影响' : '源出' })),
    targets: lines.filter(item => item.fromId === objectId && nodeOf.has(item.toId)).map(item => ({ node: nodeOf.get(item.toId)!, relation: item.relationType === 'influenced' ? '影响' : '演变为' })),
  };
}

function Figure({ item, label, onOpen }: { item: Media; label?: string; onOpen?: () => void }) {
  const page = safeSourceUrl(item.pageUrl);
  return <figure className="node-figure">
    <img src={`/${item.file}`} alt={item.caption} loading="lazy" />
    <figcaption>
      {label && onOpen && <button type="button" className="text-button" onClick={onOpen}>{label}</button>}
      <span>{item.caption}</span>
      <small>{[item.creator, item.license].filter(Boolean).join(' · ')}{page && <> · <a href={page} target="_blank" rel="noreferrer">来源 ↗</a></>}</small>
    </figcaption>
  </figure>;
}

export function NodeSection({ context, registry, onNode, onOpen, onTopic }: {
  context: NodeContext; registry: ObjectTypeRegistry | null; onNode: (node: TopicNode) => void; onOpen: (id: string) => void; onTopic: (topicId: string, nodeId: string) => void;
}) {
  const { view, node } = context;
  const [cited, setCited] = useState(false);
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const nameOf = (item: TopicNode) => (item.objectId ? objects.get(item.objectId)?.name : item.title) || item.id;
  const shown = [node.objectId!, ...context.exemplars.map(item => item.id)];
  /* 节点自己的图全列，例证每件只列主图，免得一节几十件时排不完 */
  const images = shown.flatMap(id => view.media.filter(item => item.objectId === id && item.file)
    .sort((a, b) => Number(b.primary) - Number(a.primary)).slice(0, id === node.objectId ? undefined : 1).map(item => ({ item, owner: id })));
  const unillustrated = context.exemplars.filter(item => !images.some(({ owner }) => owner === item.id));
  const links = shown.flatMap(id => view.media.filter(item => item.objectId === id && !item.file));
  const also = view.alsoIn[node.objectId!] || [];
  return <section className="node-section">
    <Eyebrow aside={<span className="count">{context.index}/{context.total}</span>}>{view.topic.title} · 本节</Eyebrow>
    {node.plate && <img className="node-plate" src={`/${node.plate}`} alt="" />}
    <p className="node-text">{node.text}<EvidenceMark onClick={() => setCited(!cited)} label="查看所据" expanded={cited} /></p>
    {cited && <CitedClaims claims={claimsOf(view, node.claimIds)} view={view} />}
    {images.length > 0 && <div className={images.length > 4 ? 'node-figures is-grid' : 'node-figures'}>
      {images.map(({ item, owner }) => <Figure key={item.id} item={item}
        label={owner !== node.objectId ? objects.get(owner)?.name : undefined} onOpen={owner !== node.objectId ? () => onOpen(owner) : undefined} />)}
    </div>}
    {(context.sources.length > 0 || context.targets.length > 0) && <ul className="node-lines">
      {[...context.sources, ...context.targets].map(item => <li key={`${item.relation}-${item.node.id}`}>
        <small>{item.relation}</small>
        <button type="button" onClick={() => onNode(item.node)}><Seal registry={registry} type={objects.get(item.node.objectId!)?.type || ''} size="sm" />{nameOf(item.node)}</button>
      </li>)}
    </ul>}
    {unillustrated.length > 0 && <p className="node-examples">
      <small>例见</small>{unillustrated.map(item => <button key={item.id} type="button" className="text-button" onClick={() => onOpen(item.id)}>{item.name}</button>)}
    </p>}
    {links.length > 0 && <ul className="node-links">
      {links.map(item => { const url = safeSourceUrl(item.pageUrl); return url ? <li key={item.id}><a href={url} target="_blank" rel="noreferrer">{item.caption} ↗</a></li> : null; })}
    </ul>}
    {also.length > 0 && <p className="node-examples"><small>亦见</small>{also.map(item => <button key={item.topicId} type="button" className="text-button" onClick={() => onTopic(item.topicId, item.nodeId)}>{item.title}</button>)}</p>}
    <div className="node-steps">
      {context.previous ? <button type="button" className="text-button" onClick={() => onNode(context.previous!)}><span aria-hidden="true">‹ </span>{nameOf(context.previous)}</button> : <span />}
      {context.next && <button type="button" className="text-button" onClick={() => onNode(context.next!)}>{nameOf(context.next)}<span aria-hidden="true"> ›</span></button>}
    </div>
  </section>;
}
