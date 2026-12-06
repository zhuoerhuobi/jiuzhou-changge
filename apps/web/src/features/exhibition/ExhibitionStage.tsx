import { useEffect, useMemo, useRef, useState } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { ExhibitionScene, ExhibitionView, NextLink } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { CrossIcon, ListIcon, MusicOffIcon, MusicOnIcon } from '@/ui/marks';
import { ExhibitionAudioEngine, type AudioStatus } from './audio';
import { CoverScene } from './scenes/CoverScene';
import { DeskScene } from './scenes/DeskScene';
import { JuxtaposeScene } from './scenes/JuxtaposeScene';
import { MapScene } from './scenes/MapScene';
import { PortraitsScene } from './scenes/PortraitsScene';

export interface ExhibitionExtensionContext {
  exhibitionId: string;
  sceneId: string;
  year: number | null;
  focusId: string;
  activeClaimIds: string[];
  visibleObjectIds: string[];
}

export function buildExtensionContext(view: ExhibitionView, scene: ExhibitionScene, focusId: string): ExhibitionExtensionContext {
  return {
    exhibitionId: view.exhibition.id,
    sceneId: scene.id,
    year: scene.year ?? view.exhibition.yearStart,
    focusId,
    activeClaimIds: scene.claimIds,
    visibleObjectIds: scene.objectIds,
  };
}

const kindShort: Record<ExhibitionScene['kind'], string> = {
  cover: '扉',
  map: '图',
  portraits: '人',
  desk: '案',
  juxtapose: '照',
};

export function ExhibitionStage({
  view, error, sceneId, registry, mobile, hasFolio,
  onSelectScene, onExit, onOpenObject, onNextLink, onReplayRoutes, onResetCamera, autoUnlockAudio,
}: {
  view: ExhibitionView | null;
  error: boolean;
  sceneId: string;
  registry: ObjectTypeRegistry | null;
  mobile: boolean;
  hasFolio: boolean;
  onSelectScene: (sceneId: string) => void;
  onExit: () => void;
  onOpenObject: (id: string) => void;
  onNextLink: (link: NextLink) => void;
  onReplayRoutes: () => void;
  onResetCamera: () => void;
  autoUnlockAudio?: boolean;
}) {
  const [tocOpen, setTocOpen] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>('idle');
  const engineRef = useRef<ExhibitionAudioEngine | null>(null);
  const wheelLockRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number; isolated: boolean } | null>(null);

  const scenes = view?.exhibition.scenes || [];
  const currentIndex = useMemo(() => {
    if (!scenes.length) return 0;
    const found = scenes.findIndex(s => s.id === sceneId);
    return found >= 0 ? found : 0;
  }, [scenes, sceneId]);
  const scene = scenes[currentIndex] || null;
  const acts = useMemo(() => {
    const grouped: { act: string; items: { scene: ExhibitionScene; index: number }[] }[] = [];
    scenes.forEach((s, index) => {
      const act = s.act || '正文';
      const last = grouped[grouped.length - 1];
      if (last && last.act === act) last.items.push({ scene: s, index });
      else grouped.push({ act, items: [{ scene: s, index }] });
    });
    return grouped;
  }, [scenes]);

  useEffect(() => {
    if (!view) return;
    const engine = new ExhibitionAudioEngine(view.exhibition.audioTracks, setAudioStatus);
    engineRef.current = engine;
    if (autoUnlockAudio && view.exhibition.audioTracks.length) {
      engine.unlock(view.exhibition.scenes[0]?.audioCue, view.exhibition.defaultTrackId);
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [view?.exhibition.id]);

  useEffect(() => {
    if (!view || !scene || !engineRef.current) return;
    engineRef.current.applyCue(scene.audioCue, view.exhibition.defaultTrackId);
  }, [view?.exhibition.id, scene?.id]);

  const go = (idx: number) => {
    if (!scenes.length) return;
    const clamped = Math.max(0, Math.min(scenes.length - 1, idx));
    setTocOpen(false);
    onSelectScene(scenes[clamped].id);
  };

  useEffect(() => {
    if (!scenes.length) return;
    const onKey = (event: KeyboardEvent) => {
      if (hasFolio) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === 'Escape') {
        if (tocOpen) { setTocOpen(false); return; }
        onExit();
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || (event.key === ' ' && !['BUTTON', 'A'].includes(target?.tagName || ''))) {
        event.preventDefault();
        go(currentIndex + 1);
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        go(currentIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scenes.length, currentIndex, hasFolio, tocOpen]);

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (hasFolio || tocOpen || !scene || scene.kind === 'map') return;
    const now = performance.now();
    if (now - wheelLockRef.current < 420) return;
    const scrollable = (event.target as HTMLElement | null)?.closest('.ex-stage-body');
    if (scrollable && scrollable.scrollHeight > scrollable.clientHeight + 4) {
      const atTop = scrollable.scrollTop <= 2;
      const atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 2;
      if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) return;
    }
    if (Math.abs(event.deltaY) < 28) return;
    wheelLockRef.current = now;
    if (event.deltaY > 0 && currentIndex < scenes.length - 1) go(currentIndex + 1);
    else if (event.deltaY < 0 && currentIndex > 0) go(currentIndex - 1);
  };

  const onTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!mobile || hasFolio || event.touches.length !== 1) return;
    const t = event.target as HTMLElement | null;
    const isolated = Boolean(t?.closest('[data-gesture-isolate="true"], .map-canvas'));
    touchStartRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, isolated };
  };

  const onTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.isolated || !mobile || hasFolio || event.changedTouches.length !== 1) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (dx < 0 && currentIndex < scenes.length - 1) go(currentIndex + 1);
      else if (dx > 0 && currentIndex > 0) go(currentIndex - 1);
    }
  };

  if (!view || !scene) {
    return <div className="ex-stage is-loading">
      <header className="ex-topbar">
        <button type="button" className="ex-exit-btn" onClick={onExit}>‹ 退展</button>
        <span className="ex-topbar-center">{error ? '特展暂不可读' : '正在展卷…'}</span>
        <span />
      </header>
      <div className="ex-stage-loading-msg">{error ? '未找到该特展或尚无权限访问。' : '正在加载特展典籍与画像…'}</div>
    </div>;
  }

  const { exhibition } = view;

  return <div
    className={`ex-stage ${mobile ? 'is-mobile' : ''} is-kind-${scene.kind}`}
    style={{
      '--ex-accent': exhibition.theme.accent,
      '--ex-accent-soft': exhibition.theme.accentSoft,
    } as React.CSSProperties}
    onWheel={onWheel}
    onTouchStart={onTouchStart}
    onTouchEnd={onTouchEnd}
  >
    <header className="ex-topbar">
      <button type="button" className="ex-exit-btn" onClick={onExit}>‹ 退展</button>
      <div className="ex-topbar-center">
        <b>{exhibition.title}</b>
        {scene.act && <span>{scene.act}</span>}
        {(scene.yearLabel || scene.year != null) && <time>{scene.yearLabel || `${compactYear(scene.year!)} 年`}</time>}
      </div>
      <div className="ex-topbar-right">
        {exhibition.audioTracks.length > 0 && audioStatus !== 'unavailable' && (
          <button
            type="button"
            className={`ex-music-seal ${audioStatus === 'playing' ? 'is-playing' : ''}`}
            onClick={() => engineRef.current?.toggle(scene.audioCue, exhibition.defaultTrackId)}
            aria-label={audioStatus === 'playing' ? '暂停配乐' : '开启配乐'}
            title={audioStatus === 'playing' ? '暂停配乐' : '开启配乐'}
          >
            {audioStatus === 'playing' ? <MusicOnIcon /> : <MusicOffIcon />}
          </button>
        )}
        <button
          type="button"
          className="ex-toc-btn"
          aria-expanded={tocOpen}
          onClick={() => setTocOpen(v => !v)}
        >
          <ListIcon />
          <span>目录</span>
        </button>
      </div>
    </header>

    <main className={`ex-stage-body ${scene.kind === 'map' ? 'is-passthrough' : ''}`} key={scene.id}>
      {scene.kind === 'cover' && (
        <CoverScene
          scene={scene}
          view={view}
          hasAudio={exhibition.audioTracks.length > 0 && audioStatus !== 'unavailable'}
          audioPlaying={audioStatus === 'playing'}
          onStart={() => go(1)}
          onStartWithAudio={() => { engineRef.current?.unlock(scene.audioCue, exhibition.defaultTrackId); go(1); }}
          onOpenObject={onOpenObject}
        />
      )}
      {scene.kind === 'map' && (
        <MapScene
          scene={scene}
          view={view}
          registry={registry}
          mobile={mobile}
          onOpenObject={onOpenObject}
          onReplayRoutes={onReplayRoutes}
          onResetCamera={onResetCamera}
        />
      )}
      {scene.kind === 'portraits' && (
        <PortraitsScene scene={scene} view={view} onOpenObject={onOpenObject} />
      )}
      {scene.kind === 'desk' && (
        <DeskScene scene={scene} view={view} mobile={mobile} onOpenObject={onOpenObject} />
      )}
      {scene.kind === 'juxtapose' && (
        <JuxtaposeScene
          scene={scene}
          view={view}
          mobile={mobile}
          onOpenObject={onOpenObject}
          onNextLink={onNextLink}
          onReplayExhibition={() => go(0)}
        />
      )}
    </main>

    {tocOpen && (
      <div className="ex-toc-backdrop" onPointerDown={e => { if (e.target === e.currentTarget) setTocOpen(false); }}>
        <aside className="ex-toc-drawer" aria-label="分卷目录">
          <header className="ex-toc-head">
            <h3>分卷幕次</h3>
            <button type="button" className="icon-button" onClick={() => setTocOpen(false)} aria-label="关闭目录"><CrossIcon /></button>
          </header>
          <div className="ex-toc-list">
            {acts.map(group => (
              <div key={group.act} className="ex-toc-group">
                <h4>{group.act}</h4>
                <ul>
                  {group.items.map(({ scene: item, index }) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={index === currentIndex ? 'is-active' : ''}
                        onClick={() => go(index)}
                      >
                        <span className={`ex-toc-badge is-${item.kind}`}>{kindShort[item.kind]}</span>
                        <span className="ex-toc-name">{item.title}</span>
                        {item.year != null && <time>{compactYear(item.year)}</time>}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </aside>
      </div>
    )}

    <footer className="ex-bottombar" aria-label="幕次进度">
      <button type="button" className="ex-step-btn" disabled={currentIndex === 0} onClick={() => go(currentIndex - 1)}>
        ‹ 上一幕
      </button>
      <ol className="ex-ruler" aria-label="幕次刻度">
        {scenes.map((item, idx) => (
          <li key={item.id}>
            <button
              type="button"
              className={`ex-tick is-${item.kind} ${idx === currentIndex ? 'is-current' : ''}`}
              aria-current={idx === currentIndex ? 'step' : undefined}
              title={`${idx + 1}. ${item.title}`}
              onClick={() => go(idx)}
            >
              <span className="ex-tick-mark" />
            </button>
          </li>
        ))}
      </ol>
      <div className="ex-bottom-right">
        <span className="ex-count-num">{currentIndex + 1} / {scenes.length}</span>
        <button type="button" className="ex-step-btn is-next" disabled={currentIndex >= scenes.length - 1} onClick={() => go(currentIndex + 1)}>
          下一幕 ›
        </button>
      </div>
    </footer>
  </div>;
}
