import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { ExhibitionView } from '@/lib/knowledge';
import { reducedMotion } from '@/lib/motion';
import { CrossIcon, PauseIcon, PlayIcon, RedSeal } from '@/ui/marks';
import type { StageProps } from './ExhibitionStage';
import { useLongform } from './useLongform';
import { Caption } from './ReadingLeaves';
import { artRoot, compileScore, partIndex, type Cue, type Score } from './sequence';
import { murals, type Gallery } from './GalleryParts';
import { Capital, CourtRoad, Village, Temple, Transit, AfterSong } from './PaintedWorlds';
import { Conscription, Emblems, TangPass, RiverBridge, Succession, FieldMap } from './FieldWorlds';
import { TwinFronts, SendingLetter, twinPhase } from './TwinFronts';
import { ManuscriptTable } from './ManuscriptTable';
import { Marshal, Register, Household, Library } from './FiscalWorlds';
import { Compare, Note, ReadingSheet, Sources, type Sheet } from './ReadingSheet';
import { ScanReader } from './ScanReader';

const exhibits = [
  { id: 'grain', label: '江淮漕运', image: 'ferry' },
  { id: 'mawei', label: '马嵬驿之变', image: 'station' },
  { id: 'chang-an-return', label: '两京与睢阳', image: 'besiege' },
  { id: 'family-letter', label: '祭侄文稿', image: 'yan-5' },
  { id: 'temple', label: '仙游寺', image: 'temple' },
];

function ReadingTools({ view, index, choose, start, moving, toggle, reduced }: {
  view: ExhibitionView; index: number; choose: (i: number) => void; start: () => void;
  moving: boolean; toggle: () => void; reduced: boolean;
}) {
  const { scenes } = view.exhibition;
  const active = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = active.current;
    const body = button?.closest('.lf-sheet-body');
    if (button && body && button.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom) {
      body.scrollTop += button.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom + 12;
    }
  }, []);
  return <>
    <div className="lf-settings">
      <button onClick={start}><PlayIcon />自动展卷</button>
      {!reduced && <button onClick={toggle} aria-pressed={moving}>{moving ? '切换静止画面' : '恢复动态画面'}</button>}
      <button onClick={() => choose(0)}>从头阅读</button>
    </div>
    <nav className="gs-exhibits" aria-label="展品图录">
      {exhibits.map(({ id, label, image }) => {
        const i = scenes.findIndex(s => s.id === id);
        return i < 0 ? null : <button key={id} onClick={() => choose(i)}>
          <img src={artRoot + image + '.webp'} alt="" />
          <span>{label}</span>
        </button>;
      })}
    </nav>
    <nav className="lf-contents" aria-label="分卷目录">
      {scenes.map((chapter, i) => (i === 0 || chapter.act !== scenes[i - 1].act) &&
        <details key={chapter.id} open={chapter.act === scenes[index].act}>
          <summary><span>{chapter.act}</span><small>{chapter.year}</small></summary>
          {scenes.map((scene, j) => scene.act === chapter.act &&
            <button key={scene.id} ref={index === j ? active : undefined} aria-current={index === j ? 'location' : undefined}
              onClick={() => choose(j)}><span>{scene.title}</span><time>{scene.yearLabel}</time></button>)}
        </details>)}
    </nav>
  </>;
}

function useFullscreen() {
  const [full, fullscreen] = useState(Boolean(document.fullscreenElement));
  const [hidden, hide] = useState(false);
  const [enabled, enable] = useState(document.fullscreenEnabled);
  useEffect(() => {
    const change = () => fullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  useEffect(() => {
    hide(false);
    if (!full) return;
    let timer = 0;
    const reveal = () => {
      hide(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => hide(true), 2300);
    };
    reveal();
    window.addEventListener('pointermove', reveal);
    window.addEventListener('pointerdown', reveal);
    window.addEventListener('keydown', reveal);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', reveal);
      window.removeEventListener('pointerdown', reveal);
      window.removeEventListener('keydown', reveal);
    };
  }, [full]);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => enable(false));
  };
  return { full, hidden, enabled, toggle };
}

function Floor({ g }: { g: Gallery }) {
  if (twinPhase(g.cue) >= 0) return <TwinFronts g={g} />;
  switch (g.cue.scene.id) {
    case 'changan': return <Capital g={g} />;
    case 'grain': return <Transit g={g} salt={false} />;
    case 'salt': return <Transit g={g} salt />;
    case 'fubing': return <Conscription g={g} />;
    case 'fanyang': return <Emblems g={g} />;
    case 'tianbao': case 'song': return <AfterSong g={g} />;
    case 'changshan': return <SendingLetter g={g} />;
    case 'lingbao': return <TangPass g={g} />;
    case 'mawei': return <CourtRoad g={g} />;
    case 'family-letter': return <ManuscriptTable g={g} />;
    case 'wujia': return <Village g={g} />;
    case 'heyang': return <RiverBridge g={g} />;
    case 'last-yan': return <Succession g={g} />;
    case 'again': return <Marshal g={g} />;
    case 'register': return <Register g={g} />;
    case 'taxes': return <Household g={g} />;
    case 'temple': return <Temple g={g} />;
    case 'duyou': case 'book': return <Library g={g} />;
    default: return <FieldMap g={g} />;
  }
}

function ArtworkRail({ score, cue, go, slider }: {
  score: Score; cue: Cue; go: (at: number) => void;
  slider: ReturnType<typeof useLongform>['slider'];
}) {
  const [peek, preview] = useState<number | null>(null);
  const last = score.cues.length - 1;
  const target = peek == null ? null : score.cues[peek];
  const railStyle = (v: number) => ({ '--tick': v / last } as CSSProperties);
  return <footer className="gs-progress">
    <button aria-label="前一段" disabled={!cue.index} onClick={() => go(cue.index - 1)}>‹</button>
    <div className="gs-rail" onPointerMove={event => {
      if (event.pointerType !== 'mouse') return;
      const rect = event.currentTarget.getBoundingClientRect();
      preview(Math.max(0, Math.min(last, Math.round(last * (event.clientX - rect.left) / rect.width))));
    }} onPointerLeave={() => preview(null)}>
      <div className="gs-rule"><b /></div>
      {score.starts.map((at, i) => <i key={i} style={railStyle(at)}
        className={score.book.scenes[i - 1]?.act !== score.book.scenes[i].act ? 'is-volume' : ''} />)}
      <span className="gs-scrub" />
      <input type="range" ref={slider} defaultValue="0" min="0" max={last} step=".01" aria-label="展卷进度"
        aria-valuetext={cue.date + '　' + cue.scene.title} onChange={e => go(e.currentTarget.valueAsNumber)}
        onKeyDown={e => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault(); go(cue.index + (e.key === 'ArrowRight' ? 1 : -1));
          }
        }} />
      {target && <span className="gs-tip" style={railStyle(target.index)}>{target.date}　{target.scene.title}</span>}
    </div>
    <button aria-label="下一段" disabled={cue.index === last} onClick={() => go(cue.index + 1)}>›</button>
  </footer>;
}

export function LongformReader(props: StageProps & { view: ExhibitionView }) {
  const { view, mapExplore, hasFolio, onExploreChange, noteOpener, onOverrideMapYear, scrollRef, onExit } = props;
  const book = view.exhibition;
  const score = useMemo(() => compileScore(book), [book]);
  const names = useMemo(() => new Map(view.objects.map(o => [o.id, o.name])), [view]);
  const ids = useMemo(() => new Map(view.objects.map(o => [o.name, o.id])), [view]);
  const [panels, setPanels] = useState<Sheet[]>([]);
  const [clear, clearText] = useState(false);
  const [memory, remember] = useState<{ position: number; scene: string; origin: string } | null>(null);
  const panel = panels.at(-1);
  const blocked = mapExplore || hasFolio || !!panel;
  const run = useLongform(props, score, blocked, onOverrideMapYear);
  const { cue, go, save, playing, play } = run;
  const scene = cue.scene;
  const [moving, setMoving] = useState(true);
  const [reduced, setReduced] = useState(reducedMotion);
  const screen = useFullscreen();
  const open = useCallback((sheet: Sheet) => {
    play(false);
    setPanels(old => [...old, sheet]);
  }, [play]);
  const close = () => setPanels([]);
  const choose = (i: number) => {
    close(); clearText(false); go(score.starts[i]);
    requestAnimationFrame(() => scrollRef.current?.focus({ preventScroll: true }));
  };
  const finish = () => {
    save();
    if (document.fullscreenElement) void document.exitFullscreen();
    onExit();
  };
  const explore = (value: boolean) => {
    play(false); save(); clearText(false);
    onExploreChange(value);
    if (!value) scrollRef.current?.focus({ preventScroll: true });
  };
  const openDossier = (id: string) => {
    save(); close();
    const entry = panel && 'scene' in panel ? panel.scene : scene;
    props.onOpenObject(id, entry.id === scene.id ? cue.year : entry.year ?? undefined, entry.id);
  };
  const inspectId = (id: string) => {
    if (hasFolio) return;
    const local = scene.notes.some(n => n.objectId === id);
    const other = local ? scene : book.scenes.find(s => s.year === cue.year && s.notes.some(n => n.objectId === id));
    if (other) open({ kind: 'object', scene: { ...other, year: cue.year, yearLabel: cue.date }, id });
    else if (names.has(id)) openDossier(id);
  };
  const inspect = (name: string, earlierScene?: string) => {
    const id = ids.get(name);
    if (!id) return;
    const earlier = earlierScene && book.scenes.find(item => item.id === earlierScene);
    if (earlier && earlier.notes.some(note => note.objectId === id)) open({ kind: 'object', scene: earlier, id });
    else inspectId(id);
  };
  const revisit = (id: string, part: number) => {
    remember({ position: cue.index + run.position.current.fraction, scene: id, origin: scene.id });
    go(partIndex(score, id, part));
  };
  const back = () => { if (memory) go(memory.position); remember(null); };
  useEffect(() => { if (memory && memory.scene !== scene.id) remember(null); }, [memory, scene.id]);
  const gallery: Gallery = { score, cue, go, open, inspect, revisit, names, ids, view, position: run.position,
    updateFrame: run.updateFrame, paused: blocked, motion: moving && !reduced, pause: () => play(false) };
  useLayoutEffect(() => {
    noteOpener.current = inspectId;
    return () => { noteOpener.current = null; };
  });
  useEffect(() => {
    const node = scrollRef.current!;
    if (!hasFolio) node.focus({ preventScroll: true });
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(motion.matches);
    motion.addEventListener('change', change);
    return () => motion.removeEventListener('change', change);
  }, [scrollRef, hasFolio]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || panel || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape' && !document.fullscreenElement) {
        if (hasFolio) props.onCloseFolio();
        else if (mapExplore) explore(false);
        else if (clear) clearText(false);
        else if (memory) back();
        else finish();
        return;
      }
      if (blocked || event.target instanceof HTMLInputElement) return;
      if (event.key === 'Tab') { play(false); return; }
      if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
      const n = event.key === 'Home' ? 0 : event.key === 'End' ? run.last
        : ['ArrowRight','PageDown','ArrowDown',' '].includes(event.key) ? run.index + 1
        : ['ArrowLeft','PageUp','ArrowUp'].includes(event.key) ? run.index - 1 : null;
      if (n !== null) { event.preventDefault(); go(n); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const panelTitle = panel?.kind === 'contents' ? '分卷目录' : panel?.kind === 'compare' ? '史料异同'
    : panel?.kind === 'object' ? names.get(panel.id) || '' : '所据史料';
  const onMap = scene.kind === 'map';
  const group = twinPhase(cue) >= 0 ? 'fronts' : scene.id;
  // Decode the next work before reaching it. The dossier and the sources stay on demand.
  useEffect(() => {
    const index = book.scenes.indexOf(scene);
    const next = book.scenes[index + 1];
    const files = !next ? [] : next.id === 'family-letter' ? ['yan-4', 'yan-5', 'yan-6']
      : next.id === 'suiyang' ? ['besiege', 'dawn'] : murals[next.id] ? [murals[next.id]] : [];
    const links = files.map(name => artRoot + name + '.webp');
    if (next?.heroMedia) links.push('/' + next.heroMedia);
    const pending = links.map(src => {
      const img = new Image();
      img.fetchPriority = 'low';
      img.src = src;
      return img;
    });
    return () => { for (const img of pending) if (!img.complete) img.removeAttribute('src'); };
  }, [scene, book]);
  const pure = clear || screen.hidden && screen.full && !blocked;
  const style = { '--title-art': 'url(/media/exhibitions/anshi-v5/dawn.webp)' } as CSSProperties;
  return <div ref={run.stage} className="ex-stage lf-reader gs-reader" data-active={scene.id} data-cue={cue.index}
    data-still={reduced || !moving} data-title={!!cue.title} data-part={cue.part} data-end={!!cue.verse} data-clear={clear} inert={hasFolio} style={style}>
    <div className="gs-screen">
      <div className="gs-world" key={group} data-world={group} data-on-map={onMap}
        hidden={mapExplore} aria-label={scene.title}>
        <Floor g={gallery} />
      </div>
      <header className={'lf-mast gs-mast' + (pure ? ' is-quiet' : '')}>
        <div className="lf-brand">
          <button onClick={finish} aria-label="退出特展" title="退出特展">
            <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
            <strong>{cue.title ? '九州长歌' : book.title}</strong>
          </button>
          {!cue.title && <button className="gs-act" onClick={() => open({ kind: 'contents' })}>{scene.act}</button>}
          <time>{cue.title ? book.eraLabel : cue.date}</time>
        </div>
        {mapExplore ? <button className="lf-return" onClick={() => explore(false)}>‹　返回正文</button> :
          <nav aria-label="展读">
            <button aria-label={clear ? '显示文字' : '隐文观画'} title={clear ? '显示文字' : '隐文观画'} aria-pressed={clear}
              onClick={() => { play(false); clearText(!clear); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          <button onClick={() => open({ kind: 'sources', scene: { ...scene, year: cue.year, yearLabel: cue.date } })} aria-label="查看史料" title="查看史料">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M5 9h4m-4 4h4m6-4h4m-4 4h4"/></svg>
            <span>查看史料</span>
          </button>
          <button onClick={() => open({ kind: 'contents' })} aria-label="目录" title="目录">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/></svg>
            <span>目录</span>
          </button>
          {screen.enabled && <button onClick={screen.toggle} aria-label={screen.full ? '退出全屏' : '全屏'} title={screen.full ? '退出全屏' : '全屏'}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={screen.full
              ? 'M8 3v5H3m13-5v5h5M8 21v-5H3m13 5v-5h5'
              : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'}/></svg>
          </button>}
          <button aria-label="退展" title="退出特展" onClick={finish}><CrossIcon /></button>
          </nav>}
      </header>
      {memory && !mapExplore && !clear && <button className="gs-remember" onClick={back}>
        ‹　{memory.origin === 'family-letter' ? '回到真迹' : '沿时序继续'}</button>}
      {!mapExplore && !clear && <>
        <div className="gs-reading">
          <Caption gallery={gallery} />
          {!cue.title && !cue.verse && <nav className="gs-access">
            {scene.cases.length > 0 && <button className="lf-compare" onClick={() => open({ kind: 'compare', scene })}>查看史料异同　›</button>}
            {onMap && <button className="gs-expand-map" onClick={() => explore(true)}>自由看图　↗</button>}
          </nav>}
        </div>
        {!pure && <ArtworkRail score={score} cue={cue} go={go} slider={run.slider} />}
        {playing && !blocked && <button className="lf-pause" onClick={() => play(false)}><PauseIcon />暂停</button>}
      </>}
      {clear && <button className="gs-show" onClick={() => clearText(false)}>显示文字</button>}
      {mapExplore && <small className="gs-map-credit">舆图示意　·　Natural Earth　·　Terrain Tiles　·　Cliopatria</small>}
    </div>
    <div ref={run.track} aria-hidden="true" />
    {panel?.kind === 'scan' ? <ScanReader close={close} /> : panel && <ReadingSheet title={panelTitle} small={panel.kind === 'object'}
      back={panels.length > 1 ? () => setPanels(old => old.slice(0, -1)) : undefined} close={close}>
      {panel.kind === 'contents' && <ReadingTools view={view} index={cue.section} choose={choose} reduced={reduced}
        start={() => { close(); play(true); }} moving={moving} toggle={() => setMoving(value => !value)} />}
      {panel.kind === 'object' && <Note scene={panel.scene} view={view} id={panel.id} follow={open} open={openDossier} />}
      {panel.kind === 'compare' && <Compare scene={panel.scene} view={view} />}
      {panel.kind === 'sources' && <Sources view={view} scene={panel.scene} ids={panel.ids} />}
    </ReadingSheet>}
  </div>;
}
