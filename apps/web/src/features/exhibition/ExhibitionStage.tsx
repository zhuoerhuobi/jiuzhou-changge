import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { ExhibitionScene, ExhibitionView, NextLink } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { CrossIcon } from '@/ui/marks';
import { ExhibitionAudioEngine, probeAudioAvailable, type AudioStatus } from './audio';
import { useExhibitionScroll, type ScrollScore } from './useExhibitionScroll';
import { LongformReader } from './LongformReader';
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

export interface StageProps extends ScrollScore {
  noteOpener: RefObject<((id: string) => void) | null>;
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
  onOpenObject: (id: string, year?: number, origin?: string) => void;
  onNextLink: (link: NextLink) => void;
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

export function ExhibitionStage(props: StageProps) {
  if (!props.view || !props.timeline.length) return <div className="ex-loading">
    <button className="ex-cta is-secondary" onClick={props.onExit}>‹ 退展</button>
    <p role="status">{props.error ? '特展暂不可读。' : '正在展卷…'}</p>
  </div>;
  if (props.view.exhibition.continuous) return <LongformReader {...props} view={props.view} />;
  return <Reader {...props} view={props.view} />;
}

/** 拖动时预览题名，松开才换年份和镜头。键盘调节立即生效。 */
function SceneTrack({ timeline, activeIndex, onSeek }: Pick<StageProps, 'timeline' | 'activeIndex'> & { onSeek: (i: number) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const last = timeline.length - 1;
  const i = drag ?? activeIndex;
  const preview = drag ?? hover;
  const item = preview === null ? null : timeline[preview];
  const percent = (n: number) => n * 100 / Math.max(last, 1);
  return <div className="ex-track" onPointerLeave={() => setHover(null)}
    onPointerMove={e => {
      if (e.pointerType !== 'mouse') return;
      const box = e.currentTarget.getBoundingClientRect();
      setHover(Math.max(0, Math.min(last, Math.round((e.clientX - box.left) / box.width * last))));
    }}>
    <div className="ex-track-fill" style={{ transform: `scaleX(${last ? i / last : 0})` }} />
    {timeline.map(({ scene, act }, j) => <i key={scene.id} className={`${i === j ? 'here' : ''} ${timeline[j - 1]?.act !== act ? 'chapter' : ''}`}
      style={{ left: `${percent(j)}%` }} />)}
    {item && <span className="ex-track-tip" style={{ left: `${percent(item.index)}%` }}>
      <time>{compactYear(item.displayYear)}</time>{item.scene.title}
    </span>}
    <input type="range" min={0} max={last} step={1} value={i} aria-label="跳转到指定一幕"
      aria-valuetext={`${timeline[i].act} · ${timeline[i].scene.title}`}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(i); }}
      onChange={e => drag !== null ? setDrag(e.currentTarget.valueAsNumber) : onSeek(e.currentTarget.valueAsNumber)}
      onPointerUp={e => { onSeek(e.currentTarget.valueAsNumber); setDrag(null); setHover(null); }}
      onPointerCancel={() => setDrag(null)} onLostPointerCapture={() => setDrag(null)} />
  </div>;
}

function Reader(props: StageProps & { view: ExhibitionView }) {
  const { view, timeline, activeIndex, mobile, hasFolio, mapExplore, onExploreChange, scrollRef } = props;
  const { exhibition } = view;
  const { scene, act, displayYear } = timeline[activeIndex];
  const [transparentId, setTransparentId] = useState('');
  const { pagesRef, cursor, play, playing, pause, go, step, speed, setSpeed, replayRoutes, progress } = useExhibitionScroll(props);
  const sound = useSoundtrack(view, activeIndex);
  const toc = useRef<HTMLDialogElement>(null);
  const last = timeline.length - 1;
  const togglePlay = () => playing ? pause() : play();
  const openObject = (id: string) => {
    pause();
    props.onSyncScene(timeline[cursor.current]?.scene.id || scene.id);
    props.onOpenObject(id);
  };
  const atBeat = (index: number, action: () => void) => {
    pause();
    if (cursor.current !== index) go(index, false);
    action();
  };
  const showToc = () => {
    pause();
    toc.current?.showModal();
    toc.current?.querySelector<HTMLButtonElement>('[aria-current]')?.focus({ preventScroll: true });
    toc.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  };

  useEffect(() => {
    if (hasFolio || mapExplore) pause();
  }, [hasFolio, mapExplore, pause]);
  useEffect(() => {
    // 滚轮或触摸只中止自动展卷，页内滚动、滚动惯性和轨迹板交给浏览器。
    const scroll = scrollRef.current!;
    const interrupt = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-ex-playback]')) return;
      pause();
    };
    const hidden = () => { if (document.hidden) pause(); };
    scroll.addEventListener('wheel', pause, { passive: true });
    scroll.addEventListener('pointerdown', interrupt, true);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      scroll.removeEventListener('wheel', pause);
      scroll.removeEventListener('pointerdown', interrupt, true);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [scrollRef, pause]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault(); pause();
        if (hasFolio) props.onCloseFolio();
        else if (mapExplore) onExploreChange(false);
        else if (transparentId) { props.onOverrideMapYear(null); setTransparentId(''); }
        else props.onExit();
        return;
      }
      if (hasFolio || mapExplore || event.target instanceof Element && event.target.closest('textarea,select,[contenteditable=true],input:not([type=range])')) return;
      if (event.target instanceof HTMLInputElement && event.key.toLowerCase() !== 'p') return;
      const control = event.target instanceof Element && event.target.closest('button,a,summary,[role=button]');
      if (event.key.toLowerCase() === 'p' || (event.key === ' ' && !control)) {
        event.preventDefault(); if (!event.repeat) togglePlay(); return;
      }
      if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); go(event.key === 'Home' ? 0 : last); }
      else if (['ArrowRight', 'PageDown'].includes(event.key)) { event.preventDefault(); step(1); }
      else if (['ArrowLeft', 'PageUp'].includes(event.key)) { event.preventDefault(); step(-1); }
      else if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Tab') pause();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  useEffect(() => { setTransparentId(''); }, [scene.id]);
  const beforeYear = timeline.find(b => b.scene.kind === 'map')?.mapYear ?? exhibition.yearStart;
  const title = exhibition.title.split('：')[0];
  return <div className={`ex-stage${mapExplore ? ' is-exploring' : ''}`}>
    <div className="ex-pages" ref={pagesRef} inert={hasFolio || mapExplore} onClickCapture={e => {
      if (!(e.target as Element).closest('[data-ex-playback]')) pause();
    }}>
      {timeline.map(item => {
        const s = item.scene;
        return <div key={s.id} data-scene={s.id}
          className={`ex-beat${item.index === activeIndex ? ' is-active' : ''}`}>
          {s.kind === 'cover' && <CoverScene scene={s} view={view} onStart={() => go(item.index + 1)} onOpenObject={openObject} />}
          {s.kind === 'map' && <MapScene scene={s} view={view} registry={props.registry} onOpenObject={openObject}
            onExplore={() => { go(item.index, false); onExploreChange(true); }}
            onReplay={() => atBeat(item.index, replayRoutes)} />}
          {s.kind === 'portraits' && <PortraitsScene scene={s} view={view} onOpenObject={openObject} />}
          {s.kind === 'desk' && <DeskScene scene={s} view={view} onOpenObject={openObject} />}
          {s.kind === 'juxtapose' && <JuxtaposeScene scene={s} view={view} beforeYear={beforeYear} afterYear={item.mapYear}
            selectedYear={item.index === activeIndex ? props.mapYear : item.mapYear} transparent={transparentId === s.id}
            onYear={year => atBeat(item.index, () => props.onOverrideMapYear(year))}
            onTransparent={() => {
              go(item.index, false);
              props.onOverrideMapYear(null);
              setTransparentId(transparentId === s.id ? '' : s.id);
            }}
            onOpenObject={openObject} onRestart={() => go(0)} onNextLink={props.onNextLink} />}
        </div>;
      })}
    </div>
    <header className="ex-mast" inert={hasFolio}>
      <button className="ex-leave" onClick={mapExplore ? () => onExploreChange(false) : props.onExit}>
        <span aria-hidden="true">‹</span>{mapExplore ? '回到长卷' : '退展'}
      </button>
      <div className="ex-breadcrumb"><strong>{title}</strong><span>{act}</span></div>
      <div className="ex-controls" hidden={mapExplore}>
        {sound.status !== 'unavailable' && <button className="ex-music" aria-label="配乐" aria-pressed={sound.status === 'playing'} onClick={sound.toggle}>乐</button>}
        {playing && <button data-ex-playback className="ex-speed" aria-label="切换播放倍速" onClick={() => setSpeed(speed === 1 ? 1.5 : 1)}>{speed}×</button>}
        <button className="ex-play" data-ex-playback aria-label={playing ? '暂停自动展卷' : '自动展卷'} aria-pressed={playing} onClick={togglePlay}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" />
            {playing ? <path d="M9 8v8m6-8v8" /> : <path d="M10 8l6 4-6 4z" fill="currentColor" />}</svg>
          {!mobile && (playing ? '暂停' : '自动展卷')}
        </button>
        <button className="ex-index" aria-haspopup="dialog" onClick={showToc}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h2m3 0h13M3 12h2m3 0h13M3 18h2m3 0h13" /></svg>目录
        </button>
      </div>
    </header>
    <nav className="ex-ruler" aria-label="分卷刻度尺" inert={hasFolio} hidden={mapExplore}>
      <button className="ex-prev" aria-label="上一节" disabled={!activeIndex} onClick={() => step(-1)}><span aria-hidden="true">‹</span></button>
      <div className="ex-counter"><b>{String(activeIndex + 1).padStart(2, '0')}</b> / {timeline.length}</div>
      <SceneTrack timeline={timeline} activeIndex={activeIndex} onSeek={i => go(i, false)} />
      <span className="ex-current"><time>{compactYear(transparentId ? props.mapYear : displayYear)}</time>{!mobile && <span>{scene.title}</span>}</span>
      <button className="ex-next" aria-label={activeIndex === last ? '重展全卷' : '下一节'}
        onClick={() => activeIndex === last ? go(0) : step(1)}><span aria-hidden="true">{activeIndex === last ? '↺' : '›'}</span></button>
      <span ref={progress} className="ex-elapsed" hidden={!playing} />
    </nav>
    <dialog className="ex-toc" ref={toc} aria-label="分卷目录" onClick={e => { if (e.target === toc.current) toc.current?.close(); }}>
      <div className="ex-dialog-sheet">
        <header><h2>分卷目录</h2><button className="icon-button" aria-label="关闭目录" onClick={() => toc.current?.close()}><CrossIcon /></button></header>
        <div className="ex-contents">{timeline.map((item, i) => <div key={item.scene.id}>
          {item.act !== timeline[i - 1]?.act && <h3>{item.act}</h3>}
          <button aria-current={i === activeIndex ? 'step' : undefined} onClick={() => { toc.current?.close(); go(i); }}>
            <small>{String(i + 1).padStart(2, '0')}</small><span>{item.scene.title}</span><time>{compactYear(item.displayYear)}</time>
          </button>
        </div>)}</div>
      </div>
    </dialog>
  </div>;
}
