import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { eraAt, eraScale, layoutBands, type Chronology } from '../lib/catalog';
import type { TimelineEntry } from '../lib/knowledge';
import { compactYear, ganzhi, stepYear } from '../lib/time';

export interface YearRange { start: number; end: number }

interface Props {
  chronology: Chronology | null;
  year: number;
  minYear: number;
  maxYear: number;
  changeYears: number[];
  onYear: (year: number, replace?: boolean) => void;
  /** 近景视窗；null 为全史。 */
  lens: YearRange | null;
  onLens: (lens: YearRange | null) => void;
  /** "近景"按钮进入的视窗：当前朝代收录事件的分布范围。 */
  suggestedLens: YearRange | null;
  /** 近景视窗（或当前朝代）内的事件条目。 */
  events: TimelineEntry[];
  /** 全史状态下，当前朝代收录的事件数，用来提示可以进入近景。 */
  eraEventCount: number;
  focusId: string;
  focusSpan?: YearRange;
  onEvent: (entry: TimelineEntry) => void;
  /** 条带颜色：与地图同一规则，传对象 ID（没有时传名称）。 */
  colorOf: (key: string) => string;
}

const HEIGHT = 56;
const ERA_Y = 10;
const TRACK_TOP = 14;
const BAND_TOP = 25;
const BAND_HEIGHT = 9;
const ERA_BOTTOM = BAND_TOP + BAND_HEIGHT + 3;
const MIN_SPAN = 20;
const MAX_SPAN = 600;

/* 带符号年份（无公元 0 年）与天文纪年互转，线性比例尺按天文纪年计算 */
const astro = (year: number) => (year > 0 ? year : year + 1);
const signed = (value: number) => (value > 0 ? value : value - 1);

function linearScale(lens: YearRange, x0: number, width: number) {
  const a = astro(lens.start);
  const span = astro(lens.end) + 1 - a;
  return {
    toX: (year: number) => x0 + ((astro(year) - a) / span) * width,
    toYear: (x: number) => signed(Math.floor(a + Math.max(0, Math.min(0.9999, (x - x0) / width)) * span)),
  };
}

function lensAround(center: number, span: number, minYear: number, maxYear: number): YearRange {
  const lo = astro(minYear);
  const hi = astro(maxYear);
  let start = Math.round(astro(center) - span / 2);
  start = Math.max(lo, Math.min(hi - span, start));
  return { start: signed(start), end: signed(Math.min(hi, start + span)) };
}

export function TimeSpine({ chronology, year, minYear, maxYear, changeYears, onYear, lens, onLens, suggestedLens, events, eraEventCount, focusId, focusSpan, onEvent, colorOf }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(year));
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const dragging = useRef(false);
  const latestYear = useRef(year);
  latestYear.current = year;

  useEffect(() => {
    const element = svgRef.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(240, Math.round(entries[0].contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (!editing) setDraft(String(year)); }, [year, editing]);

  const scale = useMemo(() => {
    if (lens) return linearScale(lens, 6, width - 12);
    return chronology ? eraScale(chronology, 6, width - 12) : null;
  }, [chronology, width, lens]);
  const layout = useMemo(() => chronology ? layoutBands(chronology.entries) : null, [chronology]);
  const clamp = (value: number) => Math.max(minYear, Math.min(maxYear, value === 0 ? 1 : value));
  const inLens = (start: number, end: number) => !lens || (end >= lens.start && start <= lens.end);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const next = changeYears.find(value => value > latestYear.current);
      if (next === undefined || next > maxYear) { setPlaying(false); return; }
      onYear(next, true);
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, changeYears, maxYear, onYear]);

  function yearAt(event: { clientX: number }) {
    if (!scale || !svgRef.current) return null;
    const box = svgRef.current.getBoundingClientRect();
    return clamp(scale.toYear(((event.clientX - box.left) / box.width) * width));
  }
  function eraRange(at: number): YearRange | null {
    const era = eraAt(chronology?.eras, at);
    if (!era) return null;
    const span = astro(era.endYear) - astro(era.startYear);
    if (span < MIN_SPAN) return lensAround(at, MIN_SPAN, minYear, maxYear);
    if (span > MAX_SPAN) return lensAround(at, MAX_SPAN, minYear, maxYear);
    return { start: era.startYear, end: era.endYear };
  }
  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    const value = yearAt(event);
    if (value === null) return;
    setPlaying(false);
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onYear(value);
  }
  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const value = yearAt(event);
    setHover(value);
    if (dragging.current && value !== null && value !== latestYear.current) onYear(value, true);
  }
  /** 滚轮缩放：全史中向前滚进入所在朝代的近景；近景中围绕光标缩放，放大超过六百年回到全史。横向滚动平移。 */
  function onWheel(event: WheelEvent<SVGSVGElement>) {
    const at = yearAt(event);
    if (at === null) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      if (!lens) return;
      const span = astro(lens.end) - astro(lens.start);
      const shift = Math.round((event.deltaX / width) * span);
      if (shift) onLens(lensAround(Math.round((astro(lens.start) + astro(lens.end)) / 2) + shift, span, minYear, maxYear));
      return;
    }
    if (!lens) { if (event.deltaY < 0) onLens(eraRange(at)); return; }
    const span = astro(lens.end) - astro(lens.start);
    const next = Math.round(span * (event.deltaY < 0 ? 0.75 : 1.35));
    if (next > MAX_SPAN) { onLens(null); return; }
    const size = Math.max(MIN_SPAN, next);
    const ratio = (astro(at) - astro(lens.start)) / Math.max(1, span);
    onLens(lensAround(signed(Math.round(astro(at) - ratio * size + size / 2)), size, minYear, maxYear));
  }
  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (delta) { event.preventDefault(); setPlaying(false); onYear(clamp(stepYear(year, delta * (event.shiftKey ? 10 : 1))), true); }
    if (event.key === 'Home') { event.preventDefault(); onYear(minYear); }
    if (event.key === 'End') { event.preventDefault(); onYear(maxYear); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(draft.trim());
    if (!/^-?[1-9]\d*$/.test(draft.trim()) || value < minYear || value > maxYear) {
      setError(`请输入 ${compactYear(minYear)} 至 ${compactYear(maxYear)} 之间的年份，公元前用负数`);
      return;
    }
    setError('');
    setEditing(false);
    onYear(value);
  }

  /* 事件轨：同一起年的事件合成一个刻度，不暗示先后 */
  const groups = useMemo(() => {
    const byYear = new Map<number, TimelineEntry[]>();
    for (const entry of events) {
      if (entry.startYear === null) continue;
      byYear.set(entry.startYear, [...(byYear.get(entry.startYear) || []), entry]);
    }
    return [...byYear.entries()].map(([start, items]) => ({ start, items }));
  }, [events]);

  /* 近景的年份刻度：按视窗宽度取 5/10/20/50/100 年 */
  const ticks = useMemo(() => {
    if (!lens || !scale) return [];
    const span = astro(lens.end) - astro(lens.start);
    const step = [5, 10, 20, 50, 100].find(value => (span / value) * 46 <= width) || 100;
    const result: number[] = [];
    for (let value = Math.ceil(astro(lens.start) / step) * step; value <= astro(lens.end); value += step) result.push(signed(value));
    return result;
  }, [lens, scale, width]);

  const cursorX = scale ? scale.toX(year) + (lens ? scale.toX(year + 1) - scale.toX(year) : 0) / 2 : 0;
  const currentEra = eraAt(chronology?.eras, year);
  const x0 = 6;
  const x1 = width - 6;
  const clipX = (value: number) => Math.max(x0, Math.min(x1, value));

  return <section className={`spine paper ${lens ? 'is-near' : ''}`} aria-label="历史时间">
    <button type="button" className={`play-button ${playing ? 'is-playing' : ''}`} onClick={() => setPlaying(!playing)}
      aria-label={playing ? '暂停' : '按疆域变化播放'} title={playing ? '暂停' : '按疆域变化播放'}>
      {playing ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6v12M16 6v12" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>}
    </button>
    <div className="spine-year">
      {editing ? <form onSubmit={submit} className="year-form">
        <input aria-label="输入年份，公元前用负数" value={draft} autoFocus inputMode="numeric"
          onChange={event => setDraft(event.target.value)} onBlur={() => { setEditing(false); setError(''); }}
          onKeyDown={event => { if (event.key === 'Escape') { setEditing(false); setError(''); } }} />
      </form> : <button type="button" className="year-display" onClick={() => setEditing(true)} title="输入年份">
        {year < 0 && <small>前</small>}<b>{Math.abs(year)}</b><small>年</small>
      </button>}
      <span className="spine-ganzhi">{ganzhi(year)}</span>
      {error && <span className="spine-error" role="alert">{error}</span>}
    </div>
    <div className="spine-track">
      <svg ref={svgRef} viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" role="slider" tabIndex={0}
        aria-label={lens ? `时间轴近景，${compactYear(lens.start)} 至 ${compactYear(lens.end)} 年` : '中国王朝时间轴，按王朝和分裂时期分段'}
        aria-valuemin={minYear} aria-valuemax={maxYear} aria-valuenow={year} aria-valuetext={`${compactYear(year)} 年`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onWheel={onWheel}
        onDoubleClick={event => { if (!lens) { const at = yearAt(event); if (at !== null) onLens(eraRange(at)); } }}
        onPointerUp={() => { dragging.current = false; }} onPointerLeave={() => setHover(null)} onKeyDown={onKeyDown}>
        {chronology && scale && layout && <>
          {/* 朝代分格：每段一格，深浅相间、竖线分隔，当前朝代染赭 */}
          <g className="spine-eras">
            {chronology.eras.map((era, index) => {
              if (!inLens(era.startYear, era.endYear)) return null;
              const a = clipX(scale.toX(era.startYear));
              const b = clipX(scale.toX(era.endYear));
              const current = era === currentEra;
              return <g key={era.name}>
                <rect x={a} y={0} width={Math.max(0, b - a)} height={ERA_BOTTOM} className={`spine-era-cell${index % 2 ? ' is-alt' : ''}${current ? ' is-current' : ''}`} />
                {(lens ? era.startYear > lens.start : index > 0) && <line x1={a} x2={a} y1={0} y2={ERA_BOTTOM} className="spine-era-rule" />}
                {b - a > era.name.length * 12 + 4 && <text x={(a + b) / 2} y={ERA_Y} className={`spine-era${current ? ' is-current' : ''}`}>{era.name}</text>}
              </g>;
            })}
          </g>
          <g className="spine-bands">
            {layout.segments.filter(segment => inLens(segment.start, segment.end)).map(segment => {
              const x = clipX(scale.toX(segment.start));
              const w = Math.max(0.8, clipX(scale.toX(segment.end)) - x - 0.5);
              // 并立时按本段家数均分条带高度，家多时去掉缝隙
              const gap = segment.lanes > 3 ? 0 : 1;
              const h = (BAND_HEIGHT - gap * (segment.lanes - 1)) / segment.lanes;
              const y = BAND_TOP + segment.lane * (h + gap);
              const multi = segment.entry.kind === 'period';
              const focused = Boolean(segment.entry.objectId && segment.entry.objectId === focusId);
              return <rect key={`${segment.entry.id}-${segment.start}`} x={x} y={y} width={w} height={h}
                style={{ fill: colorOf(segment.entry.objectId || segment.entry.name) }} className={`${multi ? 'is-period' : ''} ${focused ? 'is-focused' : ''}`}>
                <title>{`${segment.entry.name} ${compactYear(segment.entry.startYear)}—${compactYear(segment.entry.endYear)}${segment.entry.note ? `\n${segment.entry.note}` : ''}`}</title>
              </rect>;
            })}
          </g>
          {lens && <g className="spine-ticks">
            {ticks.map(value => <g key={value}>
              <line x1={scale.toX(value)} x2={scale.toX(value)} y1={BAND_TOP + BAND_HEIGHT + 1} y2={BAND_TOP + BAND_HEIGHT + 4} />
              <text x={scale.toX(value)} y={BAND_TOP + BAND_HEIGHT + 13}>{compactYear(value)}</text>
            </g>)}
          </g>}
          {lens && focusSpan && inLens(focusSpan.start, focusSpan.end) && <rect className="spine-focus-span"
            x={clipX(scale.toX(focusSpan.start))} y={TRACK_TOP + 8.5}
            width={Math.max(2, clipX(scale.toX(focusSpan.end + 1)) - clipX(scale.toX(focusSpan.start)))} height={1.6} />}
          {lens && <g className="spine-events">
            {groups.map(group => {
              const x = scale.toX(group.start);
              if (x < x0 || x > x1) return null;
              const single = group.items.length === 1 ? group.items[0] : null;
              const end = single?.endYear ?? group.start;
              const spans = Boolean(single && end > group.start);
              const w = spans ? Math.max(2, clipX(scale.toX(end + 1)) - x) : 1.5;
              const focused = group.items.some(item => item.object.id === focusId);
              const names = group.items.map(item => item.object.name).join('、');
              return <g key={group.start} className={`spine-event ${focused ? 'is-focused' : ''}`}
                onPointerDown={event => { event.stopPropagation(); if (single) onEvent(single); else onYear(group.start); }}>
                <rect x={x - 3} y={TRACK_TOP - 2} width={w + 6} height={11} className="spine-event-hit" />
                {/* 单年事件是一笔细墨线，跨年事件是一道细条 */}
                <rect x={x} y={spans ? TRACK_TOP + 2.5 : TRACK_TOP} width={w} height={spans ? 2.5 : 7.5} />
                {group.items.length > 1 && <circle cx={x + 0.75} cy={TRACK_TOP - 1.5} r={1.4} />}
                <title>{`${compactYear(group.start)} 年：${names}`}</title>
              </g>;
            })}
          </g>}
          {hover !== null && Math.abs(scale.toX(hover) - cursorX) > 30 && <g className="spine-hover">
            <line x1={scale.toX(hover)} x2={scale.toX(hover)} y1={18} y2={HEIGHT - 2} />
            <text x={scale.toX(hover)} y={HEIGHT - 1}>{compactYear(hover)}</text>
          </g>}
          {(!lens || inLens(year, year)) && <>
            <line x1={cursorX} x2={cursorX} y1={TRACK_TOP - 2} y2={BAND_TOP + BAND_HEIGHT + 3} className="spine-cursor" />
            <circle cx={cursorX} cy={BAND_TOP + BAND_HEIGHT / 2} r={5} className="spine-cursor-dot" />
          </>}
        </>}
      </svg>
    </div>
    <button type="button" className="spine-lens" onClick={() => onLens(lens ? null : suggestedLens || eraRange(year))}
      title={lens ? '回到全史' : '放大到当前朝代，显示事件'}>
      {lens ? '全 史' : <>近 景{eraEventCount > 0 && <small>{eraEventCount} 事</small>}</>}
    </button>
  </section>;
}
