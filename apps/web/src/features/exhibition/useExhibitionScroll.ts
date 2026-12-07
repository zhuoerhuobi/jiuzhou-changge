import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { reducedMotion } from '@/lib/motion';
import type { SceneBeatMeta } from './timeline';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
interface MeasuredBeat { node: HTMLElement; top: number; height: number }

export interface ScrollScore {
  timeline: SceneBeatMeta[];
  sceneId: string;
  restored: number;
  autoPlay: boolean;
  routeProgressRef: RefObject<number>;
  canvasRedraw: RefObject<(() => void) | null>;
  onActiveScene: (id: string) => void;
  onSyncScene: (id: string) => void;
}

export function useExhibitionScroll(score: ScrollScore, transparentId: string) {
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bounds = useRef<MeasuredBeat[]>([]);
  const cursor = useRef(-1);
  const latest = useRef(score);
  latest.current = score;
  const peek = useRef(transparentId);
  peek.current = transparentId;
  const repaint = useRef<() => void>(() => {});
  const replay = useRef<{ index: number; progress: number } | null>(null);
  const replayFrame = useRef(0);
  const playFrame = useRef(0);
  const [playing, setPlaying] = useState(score.autoPlay);
  const running = useRef(playing);
  const [speed, setSpeed] = useState<1 | 1.5>(1);
  const pace = useRef<number>(speed);
  pace.current = speed;

  const pause = useCallback(() => {
    running.current = false;
    cancelAnimationFrame(playFrame.current);
    setPlaying(false);
  }, []);

  useLayoutEffect(() => {
    const root = stageRef.current!, scroll = scrollRef.current!;
    const { timeline } = score;
    const leaves = Array.from(scroll.children) as HTMLElement[];
    const ticks = root.querySelectorAll<HTMLElement>('.ex-spine [data-index]');
    let viewport = 0, extent = 0, frame = 0, syncTimer = 0;
    function measure() {
      viewport = scroll.clientHeight;
      extent = Math.max(0, scroll.scrollHeight - viewport);
      bounds.current = leaves.map(node => ({ node, top: node.offsetTop, height: node.offsetHeight }));
      bounds.current.forEach(({ top }, i) => ticks[i]?.style.setProperty('--tick-at', String(extent ? Math.min(1, top / extent) : 0)));
    }
    function paint() {
      frame = 0;
      if (!viewport || !leaves.length) return;
      const top = scroll.scrollTop;
      const line = top + viewport * 0.45;
      let index = 0;
      bounds.current.forEach((box, i) => {
        if (box.top <= line) index = i;
        box.node.classList.toggle('is-visible', box.top < top + viewport && box.top + box.height > top);
      });
      const beat = timeline[index], box = bounds.current[index];
      if (index !== cursor.current) {
        cursor.current = index;
        leaves.forEach((el, i) => { el.classList.toggle('is-active', i === index); el.classList.toggle('is-past', i < index); });
        latest.current.onActiveScene(beat.scene.id);
        window.clearTimeout(syncTimer);
        syncTimer = window.setTimeout(() => latest.current.onSyncScene(beat.scene.id), 280);
      }
      // 以阅读线为幕界，在它两边各留八分之一屏晕开纸色。
      const half = viewport / 8;
      const boundary = line - box.top < half ? index : index + 1;
      const next = bounds.current[boundary];
      const veil = (i: number) => timeline[i].scene.id === peek.current ? { opacity: 0.18, blur: 0 } : timeline[i].veil;
      let { opacity, blur } = veil(index);
      if (boundary > 0 && next && Math.abs(next.top - line) < half) {
        const a = veil(boundary - 1), b = veil(boundary);
        const t = clamp((line - next.top + half) / (half * 2));
        opacity = a.opacity + (b.opacity - a.opacity) * t;
        blur = a.blur + (b.blur - a.blur) * t;
      }
      root.style.setProperty('--scroll-p', String(extent ? clamp(top / extent) : 0));
      root.style.setProperty('--beat-p', String(clamp((line - box.top) / box.height)));
      root.style.setProperty('--veil-opacity', String(opacity));
      root.style.setProperty('--veil-blur', blur + 'px');
      const local = clamp(((line - box.top) / box.height - 0.15) / 0.57);
      const p = replay.current?.index === index ? replay.current.progress : local;
      box.node.style.setProperty('--route-p', String(p));
      latest.current.routeProgressRef.current = beat.scene.kind === 'map' ? p : 0;
      latest.current.canvasRedraw.current?.();
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
    function onScroll() {
      cancelAnimationFrame(replayFrame.current);
      replay.current = null;
      schedule();
    }
    measure();
    const target = Math.max(0, timeline.findIndex(b => b.scene.id === latest.current.sceneId));
    if (cursor.current !== target) scroll.scrollTo({ top: bounds.current[target].top, behavior: 'instant' });
    cursor.current = -1;
    paint();
    repaint.current = () => { cancelAnimationFrame(frame); paint(); };
    const resize = new ResizeObserver(() => { measure(); schedule(); });
    resize.observe(scroll);
    leaves.forEach(el => resize.observe(el));
    scroll.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      resize.disconnect();
      scroll.removeEventListener('scroll', onScroll);
      window.clearTimeout(syncTimer);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(replayFrame.current);
      replay.current = null;
      repaint.current = () => {};
    };
  }, [score.timeline, score.restored]);

  useLayoutEffect(() => { repaint.current(); }, [transparentId]);

  const go = useCallback((index: number, smooth = true) => {
    pause();
    const box = bounds.current[Math.max(0, Math.min(bounds.current.length - 1, index))];
    if (box) {
      const animate = smooth && !reducedMotion();
      scrollRef.current?.scrollTo({ top: box.top, behavior: animate ? 'smooth' : 'instant' });
      if (!animate) repaint.current();
    }
  }, [pause]);

  const play = () => {
    if (running.current) return;
    const scroll = scrollRef.current!;
    if (cursor.current === score.timeline.length - 1) scroll.scrollTop = 0;
    // 取消可能还在进行的目录平滑定位，从眼前的位置接着读。
    scroll.scrollTo({ top: scroll.scrollTop, behavior: 'instant' });
    running.current = true;
    setPlaying(true);
  };

  useEffect(() => {
    if (!playing) return;
    running.current = true;
    const scroll = scrollRef.current!;
    let position = scroll.scrollTop, last = performance.now(), elapsed = 0;
    const step = (now: number) => {
      if (!running.current) return;
      const dt = Math.max(0, now - last) * pace.current;
      last = now;
      const boxes = bounds.current;
      let i = 0;
      while (i + 1 < boxes.length && boxes[i + 1].top <= position + 0.01) i++;
      const end = Math.min(boxes[i + 1]?.top ?? Infinity, scroll.scrollHeight - scroll.clientHeight);
      const ms = score.timeline[i].autoPlayMs;
      if (!ms || end <= position + 0.01) { pause(); return; }
      const length = end - boxes[i].top;
      if (reducedMotion()) {
        elapsed += dt;
        if (elapsed >= ms * (end - position) / length) { position = end; elapsed = 0; }
      } else position = Math.min(end, position + length * dt / ms);
      scroll.scrollTop = position;
      playFrame.current = requestAnimationFrame(step);
    };
    playFrame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(playFrame.current);
  }, [playing, score.timeline, pause]);

  const replayRoutes = () => {
    pause();
    cancelAnimationFrame(replayFrame.current);
    const index = cursor.current;
    const start = performance.now();
    const tick = (now: number) => {
      if (cursor.current !== index) return;
      const t = reducedMotion() ? 1 : clamp((now - start) / 1100);
      const progress = 1 - (1 - t) ** 3;
      replay.current = { index, progress };
      latest.current.routeProgressRef.current = progress;
      bounds.current[index].node.style.setProperty('--route-p', String(progress));
      latest.current.canvasRedraw.current?.();
      if (t < 1) replayFrame.current = requestAnimationFrame(tick);
    };
    tick(start);
  };
  return { stageRef, scrollRef, cursor, playing, play, pause, go, speed, setSpeed, replayRoutes };
}
