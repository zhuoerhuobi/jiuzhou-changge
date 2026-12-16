import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ExhibitionView } from '@/lib/knowledge';
import { reducedMotion } from '@/lib/motion';
import { CrossIcon, PauseIcon, PlayIcon, RedSeal } from '@/ui/marks';
import type { StageProps } from './ExhibitionStage';
import { useLongform } from './useLongform';
import { atDate, Illustration, ReadingLeaves } from './ReadingLeaves';
import { Compare, Note, ReadingSheet, Sources, type Sheet } from './ReadingSheet';
import { ScanReader } from './ScanReader';

function ReadingTools({ view, index, choose, start, moving, toggle, reduced }: {
  view: ExhibitionView; index: number; choose: (i: number) => void; start: () => void;
  moving: boolean; toggle: () => void; reduced: boolean;
}) {
  const { scenes } = view.exhibition;
  const active = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => { active.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return <>
    <div className="lf-settings">
      <button onClick={start}><PlayIcon />自动展卷</button>
      {!reduced && <button onClick={toggle} aria-pressed={moving}>{moving ? '切换静止画面' : '恢复动态画面'}</button>}
      <button onClick={() => choose(0)}>从头阅读</button>
    </div>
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

export function LongformReader(props: StageProps & { view: ExhibitionView }) {
  const { view, activeIndex, mapExplore, hasFolio, onExploreChange, noteOpener, onOverrideMapYear, scrollRef, onExit } = props;
  const book = view.exhibition;
  const scene = book.scenes[activeIndex];
  const [panels, setPanels] = useState<Sheet[]>([]);
  const panel = panels.at(-1);
  const blocked = mapExplore || hasFolio || !!panel;
  const { pages, frame, progress, pair, playing, play, go, save } = useLongform(props, book, blocked, onOverrideMapYear);
  const datedScene = atDate(scene, pair.later);
  const [moving, setMoving] = useState(true);
  const [reduced, setReduced] = useState(reducedMotion);
  const screen = useFullscreen();
  const open = useCallback((sheet: Sheet) => {
    play(false);
    setPanels(old => [...old, sheet]);
  }, [play]);
  const close = () => setPanels([]);
  const choose = (i: number) => { close(); go(i); };
  const exit = useRef(onExit);
  exit.current = onExit;
  const finish = useCallback(() => {
    save();
    if (document.fullscreenElement) void document.exitFullscreen();
    exit.current();
  }, [save]);
  const explore = (value: boolean) => {
    play(false);
    save();
    onExploreChange(value);
    if (!value) scrollRef.current?.focus({ preventScroll: true });
  };
  const openDossier = (id: string) => {
    save();
    close();
    const entry = panel && 'scene' in panel ? panel.scene : scene;
    props.onOpenObject(id, entry.year ?? undefined, entry.id);
  };

  useLayoutEffect(() => {
    noteOpener.current = id => {
      if (hasFolio) return;
      if (scene.notes.some(n => n.objectId === id)) open({ kind: 'object', scene: datedScene, id });
      else if (scene.kind === 'map' && scene.highlightPolities.some(p => p.objectId === id)) {
        save();
        props.onOpenObject(id, datedScene.year ?? undefined, scene.id);
      }
    };
    return () => { noteOpener.current = null; };
  }, [noteOpener, scene, datedScene, open, props.onOpenObject, save, hasFolio]);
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
        else finish();
        return;
      }
      if (blocked) return;
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Tab'].includes(event.key)) play(false);
      const n = event.key === 'Home' ? 0 : event.key === 'End' ? book.scenes.length - 1
        : event.key === 'ArrowRight' ? activeIndex + 1 : event.key === 'ArrowLeft' ? activeIndex - 1 : null;
      if (n !== null) { event.preventDefault(); go(n); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const { lower, upper } = pair;
  const layers = lower === upper || (book.scenes[lower].heroMedia && book.scenes[lower].heroMedia === book.scenes[upper].heroMedia)
    ? [activeIndex] : [lower, upper];
  const panelTitle = panel?.kind === 'contents' ? '分卷目录' : panel?.kind === 'compare' ? '史料异同'
    : panel?.kind === 'object' ? view.objects.find(o => o.id === panel.id)?.name || '' : '所据史料';
  const scan = panel?.kind === 'scan' && panel.scene.kind === 'plate' ? panel.scene.mediaId : null;
  const media = scan ? view.media.find(m => m.id === scan) : null;
  return <div className="ex-stage lf-reader" data-active={scene.id} inert={hasFolio}>
    <div className="lf-progress" aria-hidden="true"><div ref={progress} /></div>
    <header className={'lf-mast' + (screen.hidden && !blocked ? ' is-quiet' : '')}>
      <div className="lf-brand">
        <button onClick={finish} aria-label="退出特展" title="退出特展">
          <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
          <strong>{activeIndex === 0 ? '九州长歌' : book.title}</strong>
        </button>
        <time>{datedScene.yearLabel}</time>
      </div>
      {mapExplore ? <button className="lf-return" onClick={() => explore(false)}>‹　返回正文</button> :
        <nav aria-label="展读">
          <button onClick={() => open({ kind: 'sources', scene })} aria-label="查看史料" title="查看史料">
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
    <div ref={frame} className="lf-stage">
      {!mapExplore && layers.map(i => {
        const item = book.scenes[i];
        if (item.kind === 'map') return null;
        // Ink on two adjacent sheets must never be superimposed, even when the reader stops halfway.
        const mapBehind = book.scenes[lower].kind === 'map' || book.scenes[upper].kind === 'map';
        const opacity = layers.length === 1 ? 1 : mapBehind
          ? i === upper ? 'var(--blend)' : 'calc(1 - var(--blend))'
          : i === upper ? 'clamp(0, 2 * var(--blend) - 1, 1)' : 'clamp(0, 1 - 2 * var(--blend), 1)';
        return <div key={item.heroMedia || item.id} className="lf-layer" style={{ opacity }} inert={i !== activeIndex}>
          <Illustration scene={i === activeIndex ? datedScene : item} view={view} open={open} paused={blocked || i !== activeIndex} moving={moving && !reduced} />
        </div>;
      })}
      {scene.kind === 'map' && <div className="lf-mapnote">
        {scene.routes.length > 0 && <div className="lf-route-labels">{scene.routes.map(r =>
          <span key={r.id} className={'is-' + r.colorRole}>{r.label}</span>)}</div>}
        <div className="lf-map-actions">
          <small>{scene.routes.length ? '箭头仅示行进方向，不作精确路线' : '现代地形底图，仅作方位参照'}</small>
          {!mapExplore && <button onClick={() => explore(true)}>自由看图　↗</button>}
        </div>
      </div>}
    </div>
    <article ref={pages} className="lf-pages" inert={mapExplore} aria-label={book.title}>
      <ReadingLeaves view={view} open={open} go={go} finish={finish} />
    </article>
    {playing && !blocked && <button className="lf-pause" onClick={() => play(false)}><PauseIcon />暂停</button>}
    {media ? <ScanReader media={media} close={close} /> : panel && <ReadingSheet title={panelTitle} small={panel.kind === 'object'}
      back={panels.length > 1 ? () => setPanels(old => old.slice(0, -1)) : undefined} close={close}>
      {panel.kind === 'contents' && <ReadingTools view={view} index={activeIndex} choose={choose} reduced={reduced}
        start={() => { close(); play(true); }} moving={moving} toggle={() => setMoving(value => !value)} />}
      {panel.kind === 'object' && <Note scene={panel.scene} view={view} id={panel.id} follow={open} open={openDossier} />}
      {panel.kind === 'compare' && <Compare scene={panel.scene} view={view} />}
      {panel.kind === 'sources' && <Sources view={view} scene={panel.scene} ids={panel.ids} />}
    </ReadingSheet>}
  </div>;
}
