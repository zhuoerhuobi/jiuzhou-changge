import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { easeInOut, reducedMotion } from '@/lib/motion';
import type { SceneBeatMeta } from './timeline';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
interface Layout { top: number; height: number }

export interface ScrollScore {
  timeline: SceneBeatMeta[];
  sceneId: string;
  restored: number;
  autoPlay: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  routeProgressRef: RefObject<number>;
  canvasRedraw: RefObject<(() => void) | null>;
  onActiveScene: (id: string) => void;
  onVisibleMap: (id: string) => void;
  onSyncScene: (id: string) => void;
}

/** 书页、舆图和标注同处一个原生滚动容器。帧内只读 scrollTop，版面变动时再测量。 */
export function useExhibitionScroll(score: ScrollScore) {
  const { timeline, restored, scrollRef } = score;
  const pagesRef = useRef<HTMLDivElement>(null);
  const cursor = useRef(-1);
  const latest = useRef(score);
  latest.current = score;
  const layout = useRef<Layout[]>([]);
  const [playing, setPlaying] = useState(score.autoPlay);
  const [speed, setSpeed] = useState<1 | 1.5>(1);
  const pace = useRef<number>(speed);
  pace.current = speed;
  const running = useRef(playing);
  const elapsed = useRef(0);
  const progress = useRef<HTMLSpanElement>(null);
  const animation = useRef(0);
  const routeFrame = useRef(0);
  const destination = useRef<number | null>(null);
  const paintNow = useRef(() => {});

  const stopMotion = useCallback(() => {
    cancelAnimationFrame(animation.current);
    destination.current = null;
  }, []);
  const pause = useCallback(() => {
    stopMotion();
    if (running.current) { running.current = false; setPlaying(false); }
  }, [stopMotion]);

  const replayRoutes = useCallback(() => {
    cancelAnimationFrame(routeFrame.current);
    const { routeProgressRef, canvasRedraw } = latest.current;
    const start = performance.now();
    const tick = (now: number) => {
      const t = reducedMotion() ? 1 : clamp((now - start) / 1350);
      routeProgressRef.current = easeInOut(t);
      canvasRedraw.current?.();
      if (t < 1) routeFrame.current = requestAnimationFrame(tick);
    };
    tick(start);
  }, []);

  useLayoutEffect(() => {
    const scroll = scrollRef.current!;
    const leaves = Array.from(pagesRef.current!.children) as HTMLElement[];
    const map = scroll.querySelector<HTMLElement>('.map-stage')!;
    let viewport = 0, frame = 0, syncTimer = 0, mapHeight = 0, mapIndex = -1;
    const compact = window.matchMedia('(max-width: 799px)');
    function measure() {
      viewport = scroll.clientHeight;
      mapHeight = map.clientHeight;
      layout.current = leaves.map(node => ({ top: node.offsetTop, height: node.offsetHeight }));
    }
    function paint() {
      frame = 0;
      if (!viewport) return;
      const top = scroll.scrollTop;
      const line = top + viewport * .47;
      let index = 0;
      while (index + 1 < layout.current.length && layout.current[index + 1].top <= line) index++;
      // 手机的地图窗口比一幕短，图先于正文进入视野。按实际可见的窗口对齐同一块画布。
      const visible = (i: number) => {
        const box = layout.current[i];
        return box && timeline[i].scene.kind === 'map' && box.top < top + viewport && box.top + mapHeight > top;
      };
      const nextMap = visible(index) ? index : visible(index + 1) ? index + 1 : visible(index - 1) ? index - 1 : -1;
      if (nextMap !== mapIndex) {
        mapIndex = nextMap;
        latest.current.onVisibleMap(timeline[mapIndex]?.scene.id || '');
        cancelAnimationFrame(routeFrame.current);
        if (timeline[mapIndex]?.routes.length) replayRoutes();
        else latest.current.routeProgressRef.current = 1;
      }
      if (compact.matches && mapIndex >= 0) {
        map.style.setProperty('--window-top', (layout.current[mapIndex].top - top) + 'px');
      }
      if (index === cursor.current) return;
      const beat = timeline[index];
      cursor.current = index;
      if (!running.current) elapsed.current = 0;
      progress.current?.style.setProperty('transform', 'scaleX(0)');
      window.clearTimeout(syncTimer);
      latest.current.onActiveScene(beat.scene.id);
      syncTimer = window.setTimeout(() => latest.current.onSyncScene(beat.scene.id), 140);
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
    measure();
    const initial = Math.max(0, timeline.findIndex(b => b.scene.id === latest.current.sceneId));
    if (cursor.current !== initial) {
      scroll.scrollTop = layout.current[initial].top;
      cursor.current = -1;
    }
    paint();
    paintNow.current = () => { cancelAnimationFrame(frame); paint(); };
    const resize = new ResizeObserver(() => {
      const old = layout.current[cursor.current];
      const offset = old ? scroll.scrollTop - old.top : 0;
      const resized = scroll.clientHeight !== viewport;
      measure();
      if (old && !running.current && destination.current === null) {
        const box = layout.current[cursor.current];
        // 前面各幕字体或插画就绪时也要保住当前段落，尤其是窄屏深链。
        if (resized || box.top !== old.top) {
          scroll.scrollTop = box.top + (resized ? offset / old.height * box.height : offset);
        }
      }
      schedule();
    });
    resize.observe(scroll);
    resize.observe(map);
    leaves.forEach(el => resize.observe(el));
    scroll.addEventListener('scroll', schedule, { passive: true });
    return () => {
      resize.disconnect();
      scroll.removeEventListener('scroll', schedule);
      window.clearTimeout(syncTimer);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(routeFrame.current);
      map.style.removeProperty('--window-top');
      latest.current.onVisibleMap('');
      stopMotion();
      paintNow.current = () => {};
    };
  }, [timeline, restored, scrollRef, replayRoutes, stopMotion]);

  /** 短距离用可被手势打断的缓动，跨卷直达，避免沿途逐幕换底图。 */
  const go = useCallback((index: number, smooth = true) => {
    pause();
    const scroll = scrollRef.current;
    const target = Math.max(0, Math.min(layout.current.length - 1, index));
    const box = layout.current[target];
    if (!scroll || !box) return;
    const from = scroll.scrollTop, distance = box.top - from;
    if (!smooth || reducedMotion() || Math.abs(distance) > scroll.clientHeight * 1.6 || Math.abs(distance) < 2) {
      scroll.scrollTop = box.top;
      paintNow.current();
      return;
    }
    destination.current = target;
    const start = performance.now();
    const tick = (now: number) => {
      const t = clamp((now - start) / 390);
      scroll.scrollTop = from + distance * easeInOut(t);
      if (t < 1) animation.current = requestAnimationFrame(tick);
      else { destination.current = null; paintNow.current(); }
    };
    animation.current = requestAnimationFrame(tick);
  }, [pause, scrollRef]);

  const step = (by: number) => go((destination.current ?? cursor.current) + by);
  const play = () => {
    if (running.current) return;
    stopMotion();
    if (cursor.current === timeline.length - 1) go(0, false);
    running.current = true;
    setPlaying(true);
  };

  // 自动展卷先留出稳定的阅读时间。超过一屏的长段落匀速读完，再平滑移到下一幕。
  useEffect(() => {
    if (!playing) return;
    const scroll = scrollRef.current!;
    let frame = 0, last = performance.now();
    let i = Math.max(0, cursor.current);
    let origin = scroll.scrollTop;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (elapsed.current >= timeline[i].autoPlayMs) elapsed.current = 0;
    let resumedAt = elapsed.current / timeline[i].autoPlayMs;
    const tick = (now: number) => {
      if (!running.current) return;
      const box = layout.current[i], next = layout.current[i + 1];
      if (!box || !next) { pause(); return; }
      const ms = timeline[i].autoPlayMs;
      elapsed.current += Math.min(100, now - last) * pace.current;
      last = now;
      const t = clamp(elapsed.current / ms);
      const overflow = Math.max(0, box.height - scroll.clientHeight);
      const bottom = Math.max(origin, box.top + overflow);
      progress.current?.style.setProperty('transform', `scaleX(${t})`);
      if (t < 1) {
        if (bottom > origin) {
          const from = Math.max(.2, resumedAt);
          const fraction = clamp((t - from) / Math.max(.1, .85 - from));
          // 减少动态效果时按可见页分段停读，避免略过一屏以外的正文。
          const stops = Math.ceil((bottom - origin) / (scroll.clientHeight * .84));
          const progress = motion.matches ? Math.min(stops, Math.floor(fraction * (stops + 1))) / stops : fraction;
          scroll.scrollTop = origin + (bottom - origin) * progress;
        }
      } else {
        const f = motion.matches ? 1 : clamp((elapsed.current - ms) / 750);
        scroll.scrollTop = bottom + (next.top - bottom) * easeInOut(f);
        if (f === 1) { i++; origin = next.top; resumedAt = 0; elapsed.current = 0; paintNow.current(); }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, timeline, pause, scrollRef]);

  return { pagesRef, cursor, playing, play, pause, go, step, speed, setSpeed, replayRoutes, progress };
}
