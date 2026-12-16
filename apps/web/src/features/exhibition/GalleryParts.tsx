import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { ExhibitionView } from '@/lib/knowledge';
import { hasPortrait, portraitUrl } from '@/lib/portraits';
import { artRoot, partIndex, type Cue, type Score } from './sequence';
import type { Position } from './useLongform';
import type { Sheet } from './ReadingSheet';

export interface Gallery {
  cue: Cue;
  score: Score;
  view: ExhibitionView;
  go: (at: number) => void;
  open: (sheet: Sheet) => void;
  inspect: (name: string, earlierScene?: string) => void;
  revisit: (id: string, part: number) => void;
  names: Map<string, string>;
  ids: Map<string, string>;
  motion: boolean;
  paused: boolean;
  position: RefObject<Position>;
  updateFrame: RefObject<(() => void) | null>;
  pause: () => void;
}

export type Mural = 'dawn' | 'ferry' | 'station' | 'village' | 'besiege' | 'temple' | 'pass' | 'north' | 'bridge';
export const murals: Record<string, Mural> = {
  changan: 'dawn', grain: 'ferry', mawei: 'station', 'held-city': 'besiege',
  wujia: 'village', salt: 'ferry', temple: 'temple', fanyang: 'north', heyang: 'bridge', lingbao: 'pass',
};

/** Render independent ink marks in the coordinates of the silk original. */
export function Panorama({ art, gallery, time, children, anchor, freight = false }: {
  art: Mural; gallery: Gallery; time?: number; children?: ReactNode; anchor: string | number; freight?: boolean;
}) {
  const { motion, paused, position, updateFrame } = gallery;
  const canvas = useRef<HTMLCanvasElement>(null);
  const phase = useRef(time);
  const clock = useRef(0);
  const setting = useRef(time ?? 0);
  const request = useRef<() => void>(() => {});
  const salt = gallery.cue.scene.id === 'salt';
  useLayoutEffect(() => { phase.current = time; request.current(); }, [time]);
  useEffect(() => {
    const surface = canvas.current!, g = surface.getContext('2d');
    if (!g) return;
    let dead = false, animation = 0, last = 0;
    let paint: typeof import('./muralInk').drawMural | undefined;
    const render = (now: number) => {
      animation = 0;
      if (dead || !paint || document.hidden || paused) return;
      if (motion) animation = requestAnimationFrame(render);
      if (last && motion && now - last < 32) return;
      const dt = last ? Math.min(95, now - last) : 0;
      last = now;
      if (motion) clock.current += dt / 1000;
      const target = phase.current ?? 0;
      setting.current += (target - setting.current) * (motion ? 1 - Math.exp(-dt / 195) : 1);
      const pos = position.current;
      paint(g, art, motion ? clock.current : 0, setting.current, pos.progress, freight, salt, motion);
    };
    const redraw = () => { if (!animation && !dead && !document.hidden) animation = requestAnimationFrame(render); };
    request.current = redraw;
    updateFrame.current = redraw;
    const visibility = () => { last = 0; redraw(); };
    document.addEventListener('visibilitychange', visibility);
    void import('./muralInk').then(m => { paint = m.drawMural; redraw(); });
    return () => {
      dead = true;
      cancelAnimationFrame(animation);
      if (updateFrame.current === redraw) updateFrame.current = null;
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [art, motion, paused, position, updateFrame, freight, salt]);
  return <div className={'gs-mural is-' + art} style={{ '--anchor': anchor } as CSSProperties}>
    <div className="gs-silk">
      <img src={artRoot + art + '.webp'} fetchPriority="high" alt="" width={1921} height={819} />
      <canvas width={1921} height={819} ref={canvas} aria-hidden="true" />
      {children}
    </div>
  </div>;
}

export function Person({ name, tag, gallery, alias, focus = true, onPick, earlierScene }: {
  name: string; tag?: string; gallery: Gallery; alias?: string; focus?: boolean; onPick?: () => void; earlierScene?: string;
}) {
  const id = gallery.ids.get(name);
  return <button className={'gs-person' + (focus ? ' in-light' : '')} onClick={onPick || (() => gallery.inspect(name, earlierScene))}>
    {id && hasPortrait(id) ? <span><img width="300" height="400" src={portraitUrl(id)} alt="" /></span> : null}
    <b>{alias || name}</b>{tag && <small>{tag}</small>}
  </button>;
}

export function Choices({ names, at, choose, label, extra = '' }: {
  names: string[]; at: number; choose: (n: number) => void; label: string; extra?: string;
}) {
  return <nav className={'gs-choices ' + extra} aria-label={label}>
    {names.map((name, i) => <button key={name} aria-pressed={at === i} onClick={() => choose(i)}>{name}</button>)}
  </nav>;
}

export function sceneStep(g: Gallery, part: number, id = g.cue.scene.id) {
  g.go(partIndex(g.score, id, part));
}

/** A local inspection never evicts the narrative position. The next cue releases it. */
export function useInspection(g: Gallery, value: number) {
  const [override, set] = useState<{ cue: number; value: number }>();
  useLayoutEffect(() => { set(undefined); }, [g.cue.index]);
  const inspect = (next: number) => { g.pause(); set({ cue: g.cue.index, value: next }); };
  return [override?.cue === g.cue.index ? override.value : value, inspect] as const;
}
