import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { eraScale, layoutBands, type Chronology } from '../lib/catalog';
import { compactYear, ganzhi, stepYear } from '../lib/time';
import { pigments, pigmentIndex } from '../lib/objects';

interface Props {
  chronology: Chronology | null;
  year: number;
  minYear: number;
  maxYear: number;
  changeYears: number[];
  onYear: (year: number, replace?: boolean) => void;
}

const HEIGHT = 46;
const BAND_TOP = 22;
const BAND_HEIGHT = 12;

export function TimeSpine({ chronology, year, minYear, maxYear, changeYears, onYear }: Props) {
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

  const scale = useMemo(() => chronology ? eraScale(chronology, 6, width - 12) : null, [chronology, width]);
  const layout = useMemo(() => chronology ? layoutBands(chronology.entries) : null, [chronology]);
  const clamp = (value: number) => Math.max(minYear, Math.min(maxYear, value === 0 ? 1 : value));

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const next = changeYears.find(value => value > latestYear.current);
      if (next === undefined || next > maxYear) { setPlaying(false); return; }
      onYear(next, true);
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, changeYears, maxYear, onYear]);

  function yearAt(event: PointerEvent<SVGSVGElement>) {
    if (!scale || !svgRef.current) return null;
    const box = svgRef.current.getBoundingClientRect();
    return clamp(scale.toYear(((event.clientX - box.left) / box.width) * width));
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

  const trackCount = layout?.trackCount || 1;
  const gap = 1;
  const trackHeight = (BAND_HEIGHT - gap * (trackCount - 1)) / trackCount;
  const cursorX = scale ? scale.toX(year) : 0;

  return <section className="spine paper" aria-label="历史时间">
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
        aria-label="中国王朝时间轴，按王朝和分裂时期分段" aria-valuemin={minYear} aria-valuemax={maxYear} aria-valuenow={year}
        aria-valuetext={`${compactYear(year)} 年`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={() => { dragging.current = false; }} onPointerLeave={() => setHover(null)} onKeyDown={onKeyDown}>
        {chronology && scale && layout && <>
          {chronology.eras.map((era, index) => {
            const x1 = scale.toX(era.startYear);
            const x2 = scale.toX(era.endYear);
            return <g key={era.name}>
              {index > 0 && <path d={`M${x1} 13l2.2 2.2l-2.2 2.2l-2.2 -2.2z`} className="spine-diamond" />}
              {x2 - x1 > era.name.length * 12 + 4 && <text x={(x1 + x2) / 2} y={11} className="spine-era">{era.name}</text>}
            </g>;
          })}
          <g className="spine-bands">
            {layout.segments.map(segment => {
              const x = scale.toX(segment.start);
              const w = Math.max(0.8, scale.toX(segment.end) - x - 0.5);
              const y = segment.full ? BAND_TOP : BAND_TOP + segment.track * (trackHeight + gap);
              const h = segment.full ? BAND_HEIGHT : trackHeight;
              const multi = segment.entry.kind === 'period';
              return <rect key={`${segment.entry.id}-${segment.start}`} x={x} y={y} width={w} height={h}
                style={{ fill: pigments[pigmentIndex(segment.entry.name)] }} className={multi ? 'is-period' : undefined}>
                <title>{`${segment.entry.name} ${compactYear(segment.entry.startYear)}—${compactYear(segment.entry.endYear)}${segment.entry.note ? `\n${segment.entry.note}` : ''}`}</title>
              </rect>;
            })}
          </g>
          {hover !== null && Math.abs(scale.toX(hover) - cursorX) > 30 && <g className="spine-hover">
            <line x1={scale.toX(hover)} x2={scale.toX(hover)} y1={18} y2={HEIGHT - 2} />
            <text x={scale.toX(hover)} y={HEIGHT - 1}>{compactYear(hover)}</text>
          </g>}
          <line x1={cursorX} x2={cursorX} y1={16} y2={HEIGHT - 4} className="spine-cursor" />
          <circle cx={cursorX} cy={BAND_TOP + BAND_HEIGHT / 2} r={5} className="spine-cursor-dot" />
        </>}
      </svg>
    </div>
  </section>;
}
