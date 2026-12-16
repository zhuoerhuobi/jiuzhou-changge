import { useLayoutEffect, useRef } from 'react';
import { InkRoll, credit, plates } from './ManuscriptTable';
import { CrossIcon } from '@/ui/marks';

type Point = { x: number; y: number };
const origin = { x: 0, y: 0 };
const clamp = (v: number, half: number) => Math.max(-half, Math.min(half, v));

export function ScanReader({ close }: { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLDivElement>(null);
  const change = useRef<(factor: number, detail?: boolean) => void>(() => {});
  useLayoutEffect(() => {
    const dialog = modal.current!, panel = area.current!, img = image.current!;
    dialog.showModal();
    const touches = new Map<number, Point>();
    let scale = 1, x = 0, y = 0;
    const render = (s: number, left: number, top: number) => {
      scale = Math.max(1, Math.min(s, 6));
      x = clamp(left, Math.max(0, (img.clientWidth * scale - panel.clientWidth) / 2));
      y = clamp(top, Math.max(0, (img.clientHeight * scale - panel.clientHeight) / 2));
      img.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
      panel.classList.toggle('is-larger', scale > 1);
    };
    const zoom = (factor: number, from: Point, to = from) => {
      const next = Math.max(1, Math.min(scale * factor, 6));
      render(next, to.x - (from.x - x) * next / scale, to.y - (from.y - y) * next / scale);
    };
    change.current = (factor, detail) => {
      if (detail) render(3.5, (.5 - .389) * img.clientWidth * 3.5, -.06 * img.clientHeight * 3.5);
      else if (!factor) render(1, 0, 0);
      else zoom(factor, origin);
    };
    const point = (event: MouseEvent) => {
      const bounds = panel.getBoundingClientRect();
      return { x: event.clientX - bounds.left - bounds.width / 2, y: event.clientY - bounds.top - bounds.height / 2 };
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      zoom(Math.exp(-event.deltaY * .002), point(event));
    };
    const gesture = () => {
      const [a, b = a] = touches.values();
      return { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      panel.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, point(event));
    };
    const move = (event: PointerEvent) => {
      if (!touches.has(event.pointerId)) return;
      const before = gesture();
      touches.set(event.pointerId, point(event));
      const after = gesture();
      zoom(after.distance / before.distance, before.center, after.center);
    };
    const up = (event: PointerEvent) => touches.delete(event.pointerId);
    const toggle = (event: MouseEvent) => zoom(scale === 1 ? 2.5 : 1 / scale, point(event));
    const observer = new ResizeObserver(() => render(scale, x, y));
    observer.observe(panel);
    panel.addEventListener('wheel', wheel, { passive: false });
    panel.addEventListener('pointerdown', down);
    panel.addEventListener('pointermove', move);
    panel.addEventListener('lostpointercapture', up);
    panel.addEventListener('dblclick', toggle);
    return () => {
      observer.disconnect();
      panel.removeEventListener('wheel', wheel);
      panel.removeEventListener('pointerdown', down);
      panel.removeEventListener('pointermove', move);
      panel.removeEventListener('lostpointercapture', up);
      panel.removeEventListener('dblclick', toggle);
      dialog.close();
    };
  }, []);
  return <dialog className="lf-scan" ref={modal} aria-label="放大手稿" onCancel={e => { e.preventDefault(); close(); }}>
    <header><span><a href={plates} target="_blank" rel="noreferrer">{credit} ↗</a></span><button aria-label="返回正文" onClick={close}><CrossIcon /></button></header>
    <div className="lf-scan-window" ref={area}>
      <InkRoll frame={image} />
    </div>
    <footer>
      <button onClick={() => change.current(.75)} aria-label="缩小">−</button>
      <button onClick={() => change.current(1.35)} aria-label="放大">＋</button>
      <button onClick={() => change.current(0)}>复位</button>
      <button onClick={() => change.current(0, true)}>聚焦涂改处</button>
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0 ↗</a>
    </footer>
  </dialog>;
}
