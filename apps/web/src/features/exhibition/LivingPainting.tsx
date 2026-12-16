import { useEffect, useRef, type CSSProperties } from 'react';
import { reducedMotion } from '@/lib/motion';

const compositions = ['anshi-changan.webp', 'anshi-palace.webp', 'anshi-river.webp'];

/** The image is always present, including before the canvas chunk has loaded. */
export function LivingPainting({ src, paused = false, moving = true }: {
  src: string; paused?: boolean; moving?: boolean;
}) {
  const image = useRef<HTMLImageElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const index = compositions.indexOf(src.split('/').at(-1) || '');
  const x = [.61, .87, .625][index] ?? .5;
  const narrow = [.78, .92, .665][index] ?? x;
  useEffect(() => {
    const canvas = surface.current, bitmap = image.current;
    if (!bitmap || !canvas) return;
    if (!moving || index < 0 || reducedMotion()) { canvas.hidden = true; return; }
    if (paused) return;
    let disposed = false, seen = false, id = 0, last = 0;
    let render: typeof import('./paintScroll').paintScroll | undefined;
    const frame = (now: number) => {
      if (!render || !seen || disposed || document.hidden) return;
      id = requestAnimationFrame(frame);
      const delta = now - last;
      if (delta < 1000 / 30 - 1) return;
      if (last) elapsed.current += Math.min(delta, 80) / 1000;
      last = now;
      render(canvas, bitmap, index, elapsed.current, [matchMedia('(max-width: 799px)').matches ? narrow : x, .52]);
      canvas.hidden = false;
    };
    const resume = () => {
      cancelAnimationFrame(id);
      last = 0;
      if (render && seen && !document.hidden) id = requestAnimationFrame(frame);
    };
    const visibility = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; resume(); });
    visibility.observe(canvas.parentElement!);
    const size = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const ratio = Math.min(devicePixelRatio || 1, 2, 2300 / Math.max(1, width));
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.hidden = true;
      resume();
    });
    size.observe(canvas.parentElement!);
    document.addEventListener('visibilitychange', resume);
    Promise.all([import('./paintScroll'), bitmap.decode()]).then(([module]) => {
      if (!disposed) { render = module.paintScroll; resume(); }
    }).catch(() => { canvas.hidden = true; });
    return () => {
      disposed = true;
      visibility.disconnect();
      size.disconnect();
      document.removeEventListener('visibilitychange', resume);
      cancelAnimationFrame(id);
    };
  }, [index, x, narrow, src, moving, paused]);
  return <div className="lf-painting" aria-hidden="true" style={{ '--landscape': x * 100 + '%', '--portrait': narrow * 100 + '%' } as CSSProperties}>
    <img ref={image} alt="" src={'/' + src} fetchPriority="high" />
    <canvas ref={surface} hidden />
  </div>;
}
