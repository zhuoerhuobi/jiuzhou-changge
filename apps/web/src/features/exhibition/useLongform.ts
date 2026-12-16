import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Exhibition } from '@/lib/knowledge';
import { reducedMotion } from '@/lib/motion';
import type { ScrollScore } from './useExhibitionScroll';

interface Spot {
  exhibition: string; revision: number; scene: string; paragraph: number; offset: number; edge?: 'start' | 'end';
}
interface Measurement { top: number; end: number; stops: number[] }
interface Pair { lower: number; upper: number; later: boolean }
function preceding(stops: number[], at: number) {
  const next = stops.findIndex(top => top > at);
  return next < 0 ? stops.length - 1 : Math.max(0, next - 1);
}
const clamp = (n: number) => Math.min(1, Math.max(0, n));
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

/** A single native scroll surface. No layout reads from the animation loop. */
export function useLongform(score: ScrollScore, book: Exhibition, blocked: boolean, date: (year: number | null) => void) {
  const { scrollRef, restored, timeline } = score;
  const pages = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const current = useRef({ ...score, date });
  current.current = { ...score, date };
  const active = useRef(-1);
  const measures = useRef<Measurement[]>([]);
  const jump = useRef<(index: number) => void>(() => {});
  const save = useRef<() => void>(() => {});
  const [pair, setPair] = useState<Pair>({ lower: 0, upper: 0, later: false });
  const [playing, play] = useState(score.autoPlay);

  useLayoutEffect(() => {
    const el = scrollRef.current!, column = pages.current!, stage = frame.current!;
    const nodes = Array.from(column.querySelectorAll<HTMLElement>('[data-section]'));
    let tops: number[] = [];
    let line = 0, bottom = 0, view = 0, scheduled = 0, timer = 0;
    let width = 0, height = 0;
    let oldPair: Pair | undefined, visibleMap = '';
    let anchor: Spot | null = null;
    const measure = () => {
      const origin = el.getBoundingClientRect().top - el.scrollTop;
      const cut = column.getBoundingClientRect().top - origin;
      width = el.clientWidth;
      height = el.clientHeight;
      view = height - cut;
      line = cut + .425 * view;
      bottom = el.scrollHeight - height;
      measures.current = nodes.map(node => {
        const box = node.getBoundingClientRect();
        const top = box.top - origin, end = box.bottom - origin;
        const stops = Array.from(node.querySelectorAll('[data-paragraph]'), p => p.getBoundingClientRect().top - origin);
        return { top, end, stops: [top, ...stops, end] };
      });
      tops = measures.current.map(m => m.top);
    };
    const position = (i: number) => {
      const { top, end } = measures.current[i];
      return i === 0 ? 0 : Math.min(bottom, Math.max(0, top - line + Math.min(.32 * (end - top), .32 * view)));
    };
    const persist = () => {
      if (!anchor) return;
      const url = new URLSearchParams(location.search);
      if (url.get('exhibition') !== book.id) return;
      current.current.onSyncScene(anchor.scene);
      history.replaceState({ ...history.state, longform: anchor }, '');
      try {
        if (anchor.edge) localStorage.removeItem(storageKey(book.id));
        else localStorage.setItem(storageKey(book.id), JSON.stringify(anchor));
      } catch { /* History entries are sufficient for this tab. */ }
    };
    const draw = () => {
      scheduled = 0;
      // Rotation may clamp scrollTop before ResizeObserver runs. Keep the previous paragraph
      // until both viewport and paragraph measurements refer to the new layout.
      if (el.clientWidth !== width || el.clientHeight !== height) return;
      const y = el.scrollTop;
      const at = y + line;
      const layout = measures.current;
      const i = y >= bottom - 1 ? layout.length - 1 : preceding(tops, at);
      const { top, end, stops } = layout[i];
      const scene = book.scenes[i];
      const segment = Math.min(stops.length - 2, preceding(stops, at));
      const later = !!scene.nextDate && segment > scene.nextDate.paragraph;
      const offset = (at - stops[segment]) / Math.max(1, stops[segment + 1] - stops[segment]);
      anchor = { exhibition: book.id, revision: book.revision, scene: scene.id, paragraph: segment, offset,
        edge: y <= 1 ? 'start' : y >= bottom - 1 ? 'end' : undefined };
      if (active.current !== i || oldPair?.later !== later) {
        active.current = i;
        current.current.onActiveScene(scene.id);
        current.current.date(later ? scene.nextDate!.year : null);
      }
      // Adjacent leaves share a short scroll interval. Changing direction retraces the same pixels.
      const windowAt = (j: number) => reducedMotion() || j <= 0 || j >= layout.length ? 0 :
        Math.min(98, view * .122, (layout[j].end - layout[j].top) * .29, (layout[j - 1].end - layout[j - 1].top) * .29);
      let lower = i, upper = i, mix = 1;
      const before = windowAt(i), after = windowAt(i + 1);
      if (before && at < top + before) {
        lower = i - 1;
        mix = .5 + (at - top) / (2 * before);
      } else if (after && at > layout[i + 1].top - after) {
        upper = i + 1;
        mix = .5 + (at - layout[i + 1].top) / (2 * after);
      }
      if (lower !== oldPair?.lower || upper !== oldPair.upper || later !== oldPair.later) {
        oldPair = { lower, upper, later };
        setPair(oldPair);
      }
      const map = [i, lower, upper].find(j => book.scenes[j].kind === 'map');
      const mapId = map === undefined ? '' : book.scenes[map].id;
      if (mapId !== visibleMap) {
        current.current.onVisibleMap(mapId);
        visibleMap = mapId;
      }
      if (map !== undefined) {
        const p = map < i ? 1 : map > i ? 0 : clamp((at - top - before * .45) / Math.max(1, end - top - before * .45 - after * .65));
        current.current.routeProgressRef.current = p;
        current.current.canvasRedraw.current?.();
      }
      stage.style.setProperty('--blend', String(mix * mix * (3 - 2 * mix)));
      progress.current!.style.transform = 'scaleX(' + clamp(y / Math.max(1, bottom)) + ')';
      clearTimeout(timer);
      timer = window.setTimeout(persist, 165);
    };
    const align = (spot: Spot | null, id = '') => {
      const i = Math.max(0, book.scenes.findIndex(s => s.id === id || s.formerIds.includes(id)));
      let y = position(i);
      if (spot && spot.scene === book.scenes[i].id) {
        const stops = measures.current[i].stops;
        const j = spot.paragraph;
        if (spot.edge === 'start') y = 0;
        else if (spot.edge === 'end') y = bottom;
        else if (stops[j + 1] != null) y = stops[j] + spot.offset * (stops[j + 1] - stops[j]) - line;
      }
      el.scrollTop = y;
      draw();
    };
    measure();
    const entry = history.state?.longform;
    const id = current.current.sceneId;
    align(matches(entry, book) ? entry : null, id || book.scenes[0].id);
    jump.current = index => {
      play(false);
      el.scrollTop = position(Math.min(nodes.length - 1, Math.max(0, index)));
      draw();
      persist();
      el.focus({ preventScroll: true });
    };
    save.current = () => { draw(); persist(); };
    const scroll = () => { if (!scheduled) scheduled = requestAnimationFrame(draw); };
    const resize = new ResizeObserver(() => {
      const spot = anchor;
      measure();
      align(spot, spot?.scene);
    });
    resize.observe(column);
    resize.observe(el);
    const stop = () => play(false);
    const onHidden = () => { if (document.hidden) { stop(); persist(); } };
    document.addEventListener('visibilitychange', onHidden);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    el.addEventListener('scroll', scroll, { passive: true });
    el.addEventListener('wheel', stop, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
    motion.addEventListener('change', scroll);
    window.addEventListener('pagehide', persist);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(scheduled);
      resize.disconnect();
      el.removeEventListener('scroll', scroll);
      el.removeEventListener('wheel', stop);
      el.removeEventListener('touchstart', stop);
      motion.removeEventListener('change', scroll);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', persist);
    };
  }, [book, restored, scrollRef]);

  useEffect(() => {
    if (blocked || !playing) return;
    const el = scrollRef.current!;
    let id = 0, y = el.scrollTop, previous = 0;
    const tick = (now: number) => {
      const i = active.current;
      const { top, end } = measures.current[i];
      if (previous && !document.hidden) {
        y += Math.min(now - previous, 70) * (end - top) / timeline[i].autoPlayMs;
        el.scrollTop = y;
        if (el.scrollTop >= el.scrollHeight - el.clientHeight - 1) { play(false); return; }
      }
      previous = now;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, blocked, timeline, scrollRef]);
  const go = useCallback((i: number) => jump.current(i), []);
  const record = useCallback(() => save.current(), []);
  return { pages, frame, progress, pair, playing, play, go, save: record };
}
