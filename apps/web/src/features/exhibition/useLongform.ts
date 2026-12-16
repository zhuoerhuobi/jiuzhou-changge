import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Exhibition } from '@/lib/knowledge';
import { floor01, type Score } from './sequence';
import type { ScrollScore } from './useExhibitionScroll';

interface Spot {
  exhibition: string; revision: number; scene: string; paragraph: number; offset: number; part?: number; edge?: 'start' | 'end';
}
const storageKey = (id: string) => 'jiuzhou:exhibition:' + id;

function matches(spot: Spot | null, book: Exhibition): spot is Spot {
  return !!spot && spot.exhibition === book.id && spot.revision === book.revision
    && Number.isInteger(spot.paragraph) && Number.isFinite(spot.offset) && book.scenes.some(s => s.id === spot.scene);
}

export function lastSpot(book: Exhibition): Spot | null {
  try {
    const spot = JSON.parse(localStorage.getItem(storageKey(book.id)) || 'null');
    return matches(spot, book) && !spot.edge ? spot : null;
  } catch { return null; } // 私密浏览仍可按本次历史记录返回。
}

export function markReturn(book: Exhibition) {
  const spot = lastSpot(book);
  if (spot) history.replaceState({ ...history.state, longform: spot }, '');
}

export interface Position {
  index: number;
  fraction: number;
  progress: number;
}

/**
 * The scroller is a continuous clock. Each cue is centred on an integral position,
 * and all graphics, including reverse travel, read the same fractional position.
 */
export function useLongform(input: ScrollScore, score: Score, blocked: boolean, date: (year: number | null) => void) {
  const { scrollRef, restored } = input;
  const { cues, book } = score;
  const latest = useRef({ ...input, date });
  latest.current = { ...input, date };
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const position = useRef<Position>({ index: 0, fraction: 0, progress: 0 });
  const updateFrame = useRef<(() => void) | null>(null);
  const save = useRef<() => void>(() => {});
  const seek = useRef<(at: number) => void>(() => {});
  const stride = useRef(0);
  const [playing, play] = useState(input.autoPlay);
  const [index, setIndex] = useState(0);
  const last = cues.length - 1;

  useLayoutEffect(() => {
    const el = scrollRef.current!;
    const node = stage.current!;
    let scheduled = 0, timer = 0, active = -1, w = 0, h = 0;
    let anchor: Spot | null = null;
    const measure = () => {
      w = el.clientWidth;
      h = el.clientHeight;
      stride.current = Math.round(Math.max(240, Math.min(525, h * (w < 800 ? .37 : .46))));
      track.current!.style.height = stride.current * last + 'px';
    };
    const persist = () => {
      if (!anchor || new URLSearchParams(location.search).get('exhibition') !== book.id) return;
      latest.current.onSyncScene(anchor.scene);
      history.replaceState({ ...history.state, longform: anchor }, '');
      try {
        if (anchor.edge) localStorage.removeItem(storageKey(book.id));
        else localStorage.setItem(storageKey(book.id), JSON.stringify(anchor));
      } catch { /* In private mode the current history entry is sufficient. */ }
    };
    const draw = () => {
      scheduled = 0;
      if (el.clientWidth !== w || el.clientHeight !== h) return;
      const at = Math.max(0, Math.min(last, el.scrollTop / stride.current));
      const i = Math.round(at), cue = cues[i];
      const fraction = at - i;
      const progress = floor01((cue.part + fraction + .25) / Math.max(.5, cue.total - .55));
      const previous = cues[active];
      position.current = { index: i, fraction, progress };
      anchor = { exhibition: book.id, revision: book.revision, scene: cue.scene.id, paragraph: cue.paragraph + 1,
        part: cue.part, offset: fraction, edge: at <= .001 ? 'start' : at >= last - .001 ? 'end' : undefined };
      if (active !== i) {
        active = i;
        setIndex(i);
        if (cue.section !== previous?.section) {
          latest.current.onActiveScene(cue.scene.id);
          latest.current.onVisibleMap(cue.scene.kind === 'map' ? cue.scene.id : '');
        }
        if (cue.year !== previous?.year || cue.section !== previous?.section) latest.current.date(cue.year);
      }
      if (cue.scene.kind === 'map') {
        latest.current.routeProgressRef.current = progress;
        if (previous?.section === cue.section) latest.current.canvasRedraw.current?.();
      }
      if (slider.current) slider.current.value = String(at);
      node.style.setProperty('--travel', String(at / last));
      node.style.setProperty('--fraction', String(fraction));
      node.style.setProperty('--position', String(cue.part + fraction));
      node.style.setProperty('--progress', String(progress));
      updateFrame.current?.();
      clearTimeout(timer);
      timer = window.setTimeout(persist, 180);
    };
    const move = (target: number) => {
      el.scrollTop = Math.max(0, Math.min(last, target)) * stride.current;
      draw();
    };
    measure();
    const spot = history.state?.longform;
    const start = score.byId.get(latest.current.sceneId) ?? 0;
    let target = start;
    if (matches(spot, book) && spot.scene === cues[start].scene.id) {
      const saved = cues.find(c => c.scene.id === spot.scene && (spot.part != null ? c.part === spot.part
        : c.paragraph + 1 === spot.paragraph && !c.title));
      if (saved) target = saved.index + (spot.part != null ? spot.offset : 0);
    }
    move(target);
    seek.current = at => { play(false); move(at); };
    save.current = () => { draw(); persist(); };
    const scroll = () => { if (!scheduled) scheduled = requestAnimationFrame(draw); };
    const resize = new ResizeObserver(() => {
      if (el.clientWidth === w && el.clientHeight === h) return;
      const { index, fraction } = position.current;
      measure();
      move(index + fraction);
    });
    resize.observe(el);
    const stop = () => play(false);
    const hide = () => { if (document.hidden) { stop(); persist(); } };
    el.addEventListener('scroll', scroll, { passive: true });
    el.addEventListener('wheel', stop, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', persist);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(scheduled);
      resize.disconnect();
      el.removeEventListener('scroll', scroll);
      el.removeEventListener('wheel', stop);
      el.removeEventListener('touchstart', stop);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', persist);
    };
  }, [score, book, cues, last, restored, scrollRef]);

  useEffect(() => {
    if (blocked || !playing) return;
    const el = scrollRef.current!;
    let id = 0, at = el.scrollTop / stride.current, previous = 0;
    const tick = (time: number) => {
      const cue = cues[Math.round(at)];
      if (previous && !document.hidden) {
        at = Math.min(last, at + Math.min(time - previous, 80) / Math.max(4300, cue.text.length * 210));
        el.scrollTop = at * stride.current;
        if (at >= last) { play(false); return; }
      }
      previous = time;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, blocked, cues, last, scrollRef]);

  const go = useCallback((at: number) => seek.current(at), []);
  const record = useCallback(() => save.current(), []);
  return { cue: cues[index], stage, track, slider, index, last, go, position, updateFrame, save: record, playing, play };
}
