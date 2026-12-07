import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { ExhibitionScene, ExhibitionView, NextLink } from '@/lib/knowledge';
import { reducedMotion } from '@/lib/motion';
import { compactYear } from '@/lib/time';
import { CrossIcon } from '@/ui/marks';
import { ExhibitionAudioEngine, probeAudioAvailable, type AudioStatus } from './audio';
import { useExhibitionScroll, type ScrollScore } from './useExhibitionScroll';
import { CoverScene } from './scenes/CoverScene';
import { DeskScene } from './scenes/DeskScene';
import { JuxtaposeScene } from './scenes/JuxtaposeScene';
import { MapScene } from './scenes/MapScene';
import { PortraitsScene } from './scenes/PortraitsScene';

export interface ExhibitionExtensionContext {
  exhibitionId: string; sceneId: string; year: number | null; focusId: string; activeClaimIds: string[]; visibleObjectIds: string[];
}
export function buildExtensionContext(view: ExhibitionView, scene: ExhibitionScene, focusId: string): ExhibitionExtensionContext {
  return { exhibitionId: view.exhibition.id, sceneId: scene.id, year: scene.year ?? view.exhibition.yearStart,
    focusId, activeClaimIds: scene.claimIds, visibleObjectIds: scene.objectIds };
}

interface StageProps extends ScrollScore {
  view: ExhibitionView | null;
  error: boolean;
  mobile: boolean;
  registry: ObjectTypeRegistry | null;
  activeIndex: number;
  hasFolio: boolean;
  mapExplore: boolean;
  mapYear: number;
  onOverrideMapYear: (year: number | null) => void;
  onExploreChange: (explore: boolean) => void;
  onCloseFolio: () => void;
  onExit: () => void;
  onOpenObject: (id: string) => void;
  onNextLink: (link: NextLink) => void;
}

function Year({ year }: { year: number }) {
  const node = useRef<HTMLTimeElement>(null);
  const initial = useRef(year), current = useRef(year);
  useLayoutEffect(() => {
    const from = current.current, start = performance.now();
    let frame = 0;
    function draw(now: number) {
      const t = from === year || reducedMotion() ? 1 : Math.min(1, (now - start) / 420);
      const value = Math.round(from + (year - from) * (1 - (1 - t) ** 3));
      current.current = value || (year > from ? 1 : -1);
      if (node.current) node.current.textContent = compactYear(current.current);
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [year]);
  return <time ref={node}>{compactYear(initial.current)}</time>;
}

function useSoundtrack(view: ExhibitionView, index: number) {
  const [status, setStatus] = useState<AudioStatus>('unavailable');
  const engine = useRef<ExhibitionAudioEngine | null>(null);
  const fallback = useRef('');
  const { exhibition } = view;
  const cue = exhibition.scenes.slice(0, index + 1).reverse().find(s => s.audioCue && s.audioCue.mode !== 'inherit')?.audioCue;
  const current = useRef(cue);
  current.current = cue;
  useEffect(() => {
    let live = true;
    void Promise.all(exhibition.audioTracks.map(async track => await probeAudioAvailable(track.file) ? track : null)).then(results => {
      if (!live) return;
      const tracks = results.filter(track => track !== null);
      if (!tracks.length) return;
      fallback.current = tracks.find(t => t.id === exhibition.defaultTrackId)?.id ?? tracks[0].id;
      engine.current = new ExhibitionAudioEngine(tracks, setStatus);
      engine.current.applyCue(current.current, fallback.current);
    });
    return () => { live = false; engine.current?.dispose(); engine.current = null; };
  }, [exhibition]);
  useEffect(() => { engine.current?.applyCue(cue, fallback.current); }, [cue]);
  return { status, toggle: () => engine.current?.toggle(cue, fallback.current) };
}

function canScrollInside(target: EventTarget | null, scroll: HTMLElement, delta: number) {
  for (let el = target instanceof Element ? target : null; el && el !== scroll; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/^(auto|scroll)$/.test(getComputedStyle(el).overflowY)) continue;
    if (delta < 0 ? el.scrollTop > 1 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
  }
  return false;
}

export function ExhibitionStage(props: StageProps) {
  if (!props.view || !props.timeline.length) return <div className="ex-loading">
    <button className="ex-cta is-secondary" onClick={props.onExit}>‹ 退展</button>
    <p role="status">{props.error ? '特展暂不可读。' : '正在展卷…'}</p>
  </div>;
  return <Reader {...props} view={props.view} />;
}

function Reader(props: StageProps & { view: ExhibitionView }) {
  const { view, timeline, activeIndex, mobile, hasFolio, mapExplore, onExploreChange } = props;
  const { exhibition } = view;
  const beat = timeline[activeIndex], { scene } = beat;
  const [toc, setToc] = useState(false);
  const [transparentId, setTransparentId] = useState('');
  const { stageRef, scrollRef, cursor, play, playing, pause, go, speed, setSpeed, replayRoutes } = useExhibitionScroll(props, transparentId);
  const sound = useSoundtrack(view, activeIndex);
  const tocButton = useRef<HTMLButtonElement>(null);
  const closeTocButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; y: number; index?: number; moved: boolean } | null>(null);
  const select = (index: number) => { setToc(false); go(index); };
  const closeToc = () => { setToc(false); requestAnimationFrame(() => tocButton.current?.focus()); };
  const atBeat = (index: number, action: () => void) => {
    if (cursor.current !== index) go(index, false);
    action();
  };
  const togglePlay = () => { if (playing) pause(); else play(); };
  const openObject = (id: string) => { pause(); props.onSyncScene(timeline[cursor.current].scene.id); props.onOpenObject(id); };

  useEffect(() => {
    if (hasFolio || mapExplore || toc) pause();
    if (toc) closeTocButton.current?.focus();
  }, [hasFolio, mapExplore, toc, pause]);

  useEffect(() => {
    const scroll = scrollRef.current!;
    const wheel = (event: WheelEvent) => {
      pause();
      if (mobile || hasFolio || toc || mapExplore || event.ctrlKey || event.metaKey || !event.deltaY) return;
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroll.clientHeight : 1);
      if (canScrollInside(event.target, scroll, delta)) return;
      event.preventDefault();
      scroll.scrollTop += delta;
    };
    const contact = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-ex-playback]')) return;
      pause();
      if (event.target instanceof Element && event.target.closest('.map-stage') && cursor.current >= 0) {
        props.onSyncScene(timeline[cursor.current].scene.id);
      }
    };
    const hidden = () => { if (document.hidden) pause(); };
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('pointerdown', contact, true);
    window.addEventListener('touchstart', contact, { passive: true, capture: true });
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('pointerdown', contact, true);
      window.removeEventListener('touchstart', contact, true);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [mobile, hasFolio, toc, mapExplore, pause, timeline, scrollRef, cursor, props.onSyncScene]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable=true]')) return;
      if (event.key === 'Escape') {
        event.preventDefault(); pause();
        if (hasFolio) props.onCloseFolio();
        else if (toc) closeToc();
        else if (mapExplore) onExploreChange(false);
        else props.onExit();
        return;
      }
      if (hasFolio || toc || mapExplore) return;
      const control = event.target instanceof Element && event.target.closest('button, a, summary, [role=button]');
      if (event.key.toLowerCase() === 'p' || (event.key === ' ' && !control)) {
        event.preventDefault(); if (!event.repeat) togglePlay(); return;
      }
      if (control && control.closest('[data-ex-playback]') && [' ', 'Enter'].includes(event.key)) return;
      pause();
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(event.key)) { event.preventDefault(); go(cursor.current + 1); }
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) { event.preventDefault(); go(cursor.current - 1); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const scrub = (event: ReactPointerEvent<HTMLElement>) => {
    const scroll = scrollRef.current!, rect = event.currentTarget.getBoundingClientRect();
    if (rect.height) scroll.scrollTop = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) * (scroll.scrollHeight - scroll.clientHeight);
  };
  const modal = hasFolio || toc;
  const beforeYear = timeline.find(b => b.scene.kind === 'map')?.mapYear ?? exhibition.yearStart;
  const split = scene.kind === 'juxtapose' && scene.mode === 'split';
  return <div ref={stageRef} className={`ex-stage ${mobile ? 'is-mobile' : ''} ${mapExplore ? 'is-exploring' : ''} ${split ? 'is-comparing' : ''}`}>
    <div className="ex-veil" aria-hidden="true" />
    <div ref={scrollRef} className="ex-scroll" inert={modal || mapExplore} tabIndex={0} aria-label={exhibition.title}
      onClickCapture={e => { if (e.target instanceof Element && !e.target.closest('[data-ex-playback]')) pause(); }}>
      {timeline.map(item => {
        const s = item.scene;
        return <div key={s.id} data-scene={s.id} className="ex-beat">
          {s.kind === 'cover' && <CoverScene scene={s} view={view} onStart={() => go(item.index + 1)} onPlay={play} onOpenObject={openObject} />}
          {s.kind === 'map' && <MapScene scene={s} view={view} registry={props.registry} onOpenObject={openObject}
            onExplore={() => atBeat(item.index, () => { pause(); onExploreChange(true); })} onReplay={() => atBeat(item.index, replayRoutes)} />}
          {s.kind === 'portraits' && <PortraitsScene scene={s} view={view} onOpenObject={openObject} />}
          {s.kind === 'desk' && <DeskScene scene={s} view={view} onOpenObject={openObject} onInteract={pause} />}
          {s.kind === 'juxtapose' && <JuxtaposeScene scene={s} view={view} beforeYear={beforeYear} afterYear={item.mapYear}
            selectedYear={item.index === activeIndex ? props.mapYear : item.mapYear} transparent={transparentId === s.id}
            onYear={year => atBeat(item.index, () => props.onOverrideMapYear(year))}
            onTransparent={() => atBeat(item.index, () => setTransparentId(transparentId === s.id ? '' : s.id))}
            onOpenObject={openObject} onRestart={() => go(0)} onNextLink={props.onNextLink} />}
        </div>;
      })}
    </div>
    <div className="ex-mobile-progress" aria-hidden="true" />
    <div className="ex-hud-left" inert={modal || mapExplore}>
      <button onClick={props.onExit}>‹ 退展</button>
      {activeIndex > 0 && <span><b>{exhibition.title.split('：')[0]}</b> {beat.act}</span>}
    </div>
    <div className="ex-hud-right" inert={modal || mapExplore}>
      <div className="ex-year" title={scene.yearLabel ?? undefined}><Year year={beat.displayYear} />
        <small>{mobile ? scene.title : (scene.yearLabel || '').replace(/[（(].*/, '')}</small></div>
      <button className="ex-play" data-ex-playback aria-label={playing ? '暂停自动展卷' : '自动展卷'} aria-pressed={playing} onClick={togglePlay}>
        <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" /><circle className="ex-ring" cx="16" cy="16" r="13" pathLength="100" /></svg>
        <span aria-hidden="true">{playing ? '❚❚' : '▶'}</span><b>{playing ? '暂停' : '展卷'}</b>
      </button>
      {playing && <button className="ex-speed" data-ex-playback aria-label="切换播放倍速" onClick={() => setSpeed(speed === 1 ? 1.5 : 1)}>{speed}×</button>}
      <button ref={tocButton} aria-expanded={toc} onClick={() => { pause(); setToc(true); }}>目录</button>
      {sound.status !== 'unavailable' && <button className="ex-music" aria-label="配乐" aria-pressed={sound.status === 'playing'} onClick={sound.toggle}>乐</button>}
    </div>
    <nav className="ex-spine" aria-label="分卷刻度尺" inert={modal || mapExplore}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        pause();
        const target = (e.target as Element).closest<HTMLElement>('[data-index]');
        drag.current = { id: e.pointerId, y: e.clientY, index: target ? Number(target.dataset.index) : undefined, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerMove={e => {
        const start = drag.current;
        if (!start || start.id !== e.pointerId) return;
        if (Math.abs(e.clientY - start.y) > 3) start.moved = true;
        if (start.moved) scrub(e);
      }} onPointerUp={e => {
        const start = drag.current;
        if (!start || start.id !== e.pointerId) return;
        if (!start.moved && start.index != null) go(start.index);
        else scrub(e);
        drag.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }} onLostPointerCapture={() => { drag.current = null; }}>
      {timeline.map((item, i) => <button key={item.scene.id} data-index={i}
        className={`${item.act !== timeline[i - 1]?.act ? 'is-act' : ''} is-${item.scene.kind}`}
        aria-label={item.scene.title} aria-current={i === activeIndex ? 'step' : undefined} onClick={e => { if (!e.detail) go(i); }}>
        <span>{item.act} · {compactYear(item.displayYear)} · {item.scene.title}</span>
      </button>)}<i className="ex-spine-cursor" />
    </nav>
    {mapExplore && <div className="ex-explore-slip" inert={hasFolio}><span>自由浏览舆图 · 点击标点查卷宗</span>
      <button onClick={() => onExploreChange(false)}>回到长卷</button></div>}
    {toc && <div className="ex-toc-shade" onClick={e => { if (e.target === e.currentTarget) closeToc(); }}>
      <aside className="ex-toc" aria-label="分卷目录" role="dialog" aria-modal="true" onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const buttons = event.currentTarget.querySelectorAll('button');
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
      }}>
        <header><h2>分卷目录</h2><button ref={closeTocButton} className="icon-button" aria-label="关闭目录" onClick={closeToc}><CrossIcon /></button></header>
        {timeline.map((item, i) => <div key={item.scene.id}>
          {item.act !== timeline[i - 1]?.act && <h3>{item.act}</h3>}
          <button aria-current={i === activeIndex ? 'step' : undefined} onClick={() => select(i)}>
            <span>{item.scene.title}</span><time>{compactYear(item.displayYear)}</time></button>
        </div>)}
      </aside>
    </div>}
  </div>;
}
