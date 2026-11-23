import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { eraAt, eraScale, layoutBands, type Chronology } from '@/lib/catalog';
import type { YearRange } from '@/app/useSpineWindow';
import { compactYear, ganzhi, stepYear } from '@/lib/time';
import { pigments, pigmentIndex } from '@/lib/objects';
import { PauseIcon, PlayIcon } from '@/ui/marks';

interface Props {
  chronology: Chronology | null;
  year: number;
  minYear: number;
  maxYear: number;
  changeYears: number[];
  onYear: (year: number, replace?: boolean) => void;
  /** 近景视窗；null 为全史。 */
  range: YearRange | null;
  onRange: (range: YearRange | null) => void;
  focusId: string;
  focusSpan?: YearRange;
  /** 窄屏：上面是当前朝代的年份尺，下面是可横向滑动的朝代条；不分全史与近景。 */
  compact?: boolean;
}

const HEIGHT = 58;
const ERA_Y = 12;
const TRACK_TOP = 18;
const BAND_TOP = 30;
const BAND_HEIGHT = 10;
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

export function TimeSpine({ chronology, year, minYear, maxYear, changeYears, onYear, range: wideLens, onRange: onLens, focusId, focusSpan, compact = false }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [nearMode, setNearMode] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [precision, setPrecision] = useState<1 | 2 | 5>(1);
  const [loupeLeft, setLoupeLeft] = useState(50);
  const dragging = useRef(false);
  const dragState = useRef({ startY: 0, lastX: 0, accumAstro: astro(year), precision: 1 as 1 | 2 | 5 });
  const latestYear = useRef(year);
  latestYear.current = year;
  const currentEra = eraAt(chronology?.eras, year);
  const eraSpan = currentEra ? astro(currentEra.endYear) - astro(currentEra.startYear) : 0;
  const canNear = compact && eraSpan > 120;

  /* 窄屏的年份尺取整个朝代（或百年的近景窗口）；边界年归后一段，所以止于下一段起年的前一年 */
  const compactLens = useMemo(() => {
    if (!compact || !currentEra || !chronology) return null;
    if (nearMode && eraSpan > 120) {
      const last = currentEra === chronology.eras[chronology.eras.length - 1];
      const eraEnd = last ? currentEra.endYear : stepYear(currentEra.endYear, -1);
      return lensAround(year, 100, Math.max(minYear, currentEra.startYear), Math.min(maxYear, eraEnd));
    }
    const last = currentEra === chronology.eras[chronology.eras.length - 1];
    return { start: currentEra.startYear, end: last ? currentEra.endYear : stepYear(currentEra.endYear, -1) };
  }, [compact, currentEra, chronology, nearMode, eraSpan, year, minYear, maxYear]);
  const lens = compact ? compactLens : wideLens;
  const activeRegimes = useMemo(() => {
    if (!chronology) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const entry of chronology.entries) {
      if (entry.kind === 'regime' && entry.startYear <= year && year <= entry.endYear && !seen.has(entry.name)) {
        seen.add(entry.name);
        list.push(entry.name);
      }
    }
    return list;
  }, [chronology, year]);
  const eraNav = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const nav = eraNav.current;
    const chip = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (nav && chip) nav.scrollTo({ left: chip.offsetLeft - (nav.clientWidth - chip.clientWidth) / 2 });
  }, [currentEra, compact]);

  useEffect(() => {
    const element = svgRef.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.max(240, Math.round(entries[0].contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => {
    if (lens) return linearScale(lens, 6, width - 12);
    return chronology ? eraScale(chronology, 6, width - 12) : null;
  }, [chronology, width, lens]);
  const bands = useMemo(() => chronology ? layoutBands(chronology.entries) : null, [chronology]);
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
    if (compact) {
      setScrubbing(true);
      setPrecision(1);
      dragState.current = { startY: event.clientY, lastX: event.clientX, accumAstro: astro(value), precision: 1 };
      if (svgRef.current) {
        const box = svgRef.current.getBoundingClientRect();
        const pct = ((event.clientX - box.left) / Math.max(1, box.width)) * 100;
        setLoupeLeft(Math.max(18, Math.min(82, pct)));
      }
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    onYear(value);
  }
  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const value = yearAt(event);
    setHover(value);
    if (!dragging.current) return;
    if (compact && svgRef.current && lens) {
      const box = svgRef.current.getBoundingClientRect();
      const pct = ((event.clientX - box.left) / Math.max(1, box.width)) * 100;
      setLoupeLeft(Math.max(18, Math.min(82, pct)));
      const lift = Math.max(0, dragState.current.startY - event.clientY);
      const nextPrecision: 1 | 2 | 5 = lift > 85 ? 5 : lift > 40 ? 2 : 1;
      if (nextPrecision !== dragState.current.precision) {
        dragState.current.precision = nextPrecision;
        setPrecision(nextPrecision);
      }
      if (nextPrecision === 1) {
        dragState.current.lastX = event.clientX;
        if (value !== null) {
          dragState.current.accumAstro = astro(value);
          if (value !== latestYear.current) onYear(value, true);
        }
        return;
      }
      const dx = event.clientX - dragState.current.lastX;
      dragState.current.lastX = event.clientX;
      const span = astro(lens.end) + 1 - astro(lens.start);
      dragState.current.accumAstro += (dx / Math.max(1, box.width)) * span / nextPrecision;
      const nextYear = clamp(signed(Math.round(dragState.current.accumAstro)));
      if (nextYear !== latestYear.current) onYear(nextYear, true);
      return;
    }
    if (value !== null && value !== latestYear.current) onYear(value, true);
  }
  function endDrag() {
    dragging.current = false;
    if (compact) {
      setScrubbing(false);
      setPrecision(1);
    }
  }
  /** 滚轮缩放：全史中向前滚进入所在朝代的近景；近景中围绕光标缩放，放大超过六百年回到全史。横向滚动平移。 */
  function onWheel(event: WheelEvent<SVGSVGElement>) {
    const at = yearAt(event);
    if (at === null || compact) return;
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
  /* 近景的年份刻度：按视窗宽度取 5/10/20/50/100 年 */
  const ticks = useMemo(() => {
    if (!lens || !scale) return [];
    const span = astro(lens.end) - astro(lens.start);
    const step = [5, 10, 20, 50, 100, 200, 500, 1000].find(value => (span / value) * 46 <= width) || 1000;
    const result: number[] = [];
    for (let value = Math.ceil(astro(lens.start) / step) * step; value <= astro(lens.end); value += step) result.push(signed(value));
    return result;
  }, [lens, scale, width]);

  const cursorX = scale ? scale.toX(year) + (lens ? scale.toX(year + 1) - scale.toX(year) : 0) / 2 : 0;
  const x0 = 6;
  const x1 = width - 6;
  const clipX = (value: number) => Math.max(x0, Math.min(x1, value));

  return <section className={`spine ${lens ? 'is-near' : ''} ${compact ? 'is-compact' : ''}`} aria-label="历史时间">
    <button type="button" className={`play-button ${playing ? 'is-playing' : ''}`} onClick={() => setPlaying(!playing)}
      aria-label={playing ? '暂停' : '按疆域变化播放'} title={playing ? '暂停' : '按疆域变化播放'}>
      {playing ? <PauseIcon /> : <PlayIcon />}
    </button>
    <div className="spine-track">
      <svg ref={svgRef} viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" role="slider" tabIndex={0}
        aria-label={lens ? `时间轴近景，${compactYear(lens.start)} 至 ${compactYear(lens.end)} 年` : '中国王朝时间轴，按王朝和分裂时期分段'}
        aria-valuemin={minYear} aria-valuemax={maxYear} aria-valuenow={year} aria-valuetext={`${compactYear(year)} 年`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onWheel={onWheel}
        onDoubleClick={event => { if (!lens && !compact) { const at = yearAt(event); if (at !== null) onLens(eraRange(at)); } }}
        onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={() => setHover(null)} onKeyDown={onKeyDown}>
        {chronology && scale && bands && <>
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
          {/* 条带：一家存续时用它的矿彩；并立时合成一条墨色，悬停列出这一小段的各家。年份含首含尾，右缘画到止年的下一年 */}
          <g className="spine-bands">
            {bands.filter(segment => inLens(segment.start, segment.end)).map(segment => {
              const x = clipX(scale.toX(segment.start));
              const w = Math.max(0.8, clipX(scale.toX(stepYear(segment.end, 1))) - x - 0.5);
              if (!segment.plural) {
                const entry = segment.slices[0].entries[0];
                return <rect key={`${entry.id}-${segment.start}`} x={x} y={BAND_TOP} width={w} height={BAND_HEIGHT}
                  style={{ fill: pigments[pigmentIndex(entry.name)] }}>
                  <title>{`${entry.name} ${compactYear(entry.startYear)}—${compactYear(entry.endYear)}${entry.note ? `\n${entry.note}` : ''}`}</title>
                </rect>;
              }
              return <g key={`plural-${segment.start}`}>
                <rect x={x} y={BAND_TOP} width={w} height={BAND_HEIGHT} className="is-plural" />
                {segment.slices.filter(slice => inLens(slice.start, slice.end)).map(slice => {
                  const sx = clipX(scale.toX(slice.start));
                  return <rect key={slice.start} x={sx} y={BAND_TOP} width={Math.max(0, clipX(scale.toX(stepYear(slice.end, 1))) - sx)} height={BAND_HEIGHT} className="spine-band-hit">
                    <title>{slice.entries.map(entry => `${entry.name} ${compactYear(entry.startYear)}—${compactYear(entry.endYear)}`).join('\n')}</title>
                  </rect>;
                })}
              </g>;
            })}
            {chronology.entries.filter(entry => entry.objectId && entry.objectId === focusId && inLens(entry.startYear, entry.endYear)).map(entry => {
              const x = clipX(scale.toX(entry.startYear));
              return <rect key={`focus-${entry.id}`} x={x} y={BAND_TOP} width={Math.max(0.8, clipX(scale.toX(stepYear(entry.endYear, 1))) - x - 0.5)} height={BAND_HEIGHT} className="spine-band-focus" />;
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
          {hover !== null && Math.abs(scale.toX(hover) - cursorX) > 30 && <g className="spine-hover">
            <line x1={scale.toX(hover)} x2={scale.toX(hover)} y1={TRACK_TOP} y2={HEIGHT - 12} />
            <text x={scale.toX(hover)} y={HEIGHT - 2}>{compactYear(hover)}</text>
          </g>}
          {(!lens || inLens(year, year)) && <>
            <line x1={cursorX} x2={cursorX} y1={0} y2={BAND_TOP + BAND_HEIGHT + 3} className="spine-cursor" />
          </>}
        </>}
      </svg>
      {/* 游标上的年签：年份只在这里和题签上出现 */}
      {scale && (!lens || inLens(year, year)) && <span className="spine-flag" style={{ left: `clamp(28px, ${(cursorX / width) * 100}%, calc(100% - 28px))` }} aria-hidden="true">{compactYear(year)}</span>}
      {compact && scrubbing && <div className="spine-loupe" style={{ left: `${loupeLeft}%` }} aria-hidden="true">
        <strong>{compactYear(year)} 年 · {ganzhi(year)}</strong>
        {activeRegimes.length > 0 && <span>{activeRegimes.slice(0, 4).join(' · ')}{activeRegimes.length > 4 ? ` 等${activeRegimes.length}家` : ''}</span>}
        <small>{precision === 5 ? '逐年微调 1/5 速' : precision === 2 ? '精细微调 1/2 速' : '上滑手指可微调年份'}</small>
      </div>}
    </div>
    {compact && canNear && <button type="button" className={`spine-near-btn ${nearMode ? 'is-active' : ''}`} aria-pressed={nearMode}
      onClick={() => setNearMode(value => !value)} title={nearMode ? '回到整朝' : '放大到前后百年'}>
      {nearMode ? '朝' : '近'}
    </button>}
    {compact ? <ol className="spine-eras-nav" ref={eraNav} aria-label="朝代">
      {(chronology?.eras || []).map(era => <li key={era.name}>
        <button type="button" aria-current={era === currentEra ? 'true' : undefined} onClick={() => { setPlaying(false); setNearMode(false); onYear(clamp(era.startYear)); }}>{era.name}</button>
      </li>)}
    </ol> : <button type="button" className="spine-lens" onClick={() => onLens(lens ? null : eraRange(year))}
      title={lens ? '回到全史' : '放大到当前朝代'}>
      {lens ? '全史' : '近景'}
    </button>}
  </section>;
}
