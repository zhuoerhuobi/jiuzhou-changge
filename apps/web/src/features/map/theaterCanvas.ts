import type { Map as LibreMap } from 'maplibre-gl';
import type { MapTheaterRoute } from './HistoryMap';

type Pixel = { x: number; y: number };
type Sample = Pixel & { distance: number };
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 用屏幕弧长重新取样。长短不同的段以同一笔速行进，途经印保留原来的位置。 */
function projectRoute(map: LibreMap, route: MapTheaterRoute) {
  const stops = route.points.map(p => map.project(p));
  if (stops.length < 2) return null;
  const curve: Sample[] = [{ x: stops[0].x, y: stops[0].y, distance: 0 }];
  const distances = [0];
  let length = 0;
  const bend = route.curve === 'straight' ? 0 : route.curve === 'arc_left' ? 0.14 : -0.14;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i];
    const cx = (a.x + b.x) / 2 + (b.y - a.y) * bend;
    const cy = (a.y + b.y) / 2 - (b.x - a.x) * bend;
    const steps = bend ? 24 : 1;
    for (let j = 1; j <= steps; j++) {
      const t = j / steps, u = 1 - t;
      const x = u * u * a.x + 2 * u * t * cx + t * t * b.x;
      const y = u * u * a.y + 2 * u * t * cy + t * t * b.y;
      const last = curve[curve.length - 1];
      const segment = Math.hypot(x - last.x, y - last.y);
      if (!segment) continue;
      length += segment;
      curve.push({ x, y, distance: length });
    }
    distances.push(length);
  }
  if (!length || !Number.isFinite(length)) return null;
  const count = Math.max(2, Math.min(512, Math.ceil(length / 4)));
  const points: Pixel[] = [];
  let j = 1;
  const path = new Path2D();
  for (let i = 0; i <= count; i++) {
    const distance = length * i / count;
    while (j < curve.length - 1 && curve[j].distance < distance) j++;
    const a = curve[j - 1], b = curve[j];
    const t = (distance - a.distance) / (b.distance - a.distance);
    const p = { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
    points.push(p);
    if (i) path.lineTo(p.x, p.y); else path.moveTo(p.x, p.y);
  }
  return { route, points, path, stops, stopProgress: distances.map(d => d / length) };
}
type Trace = NonNullable<ReturnType<typeof projectRoute>>;

function nib(points: Pixel[], progress: number) {
  const cursor = progress * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(cursor));
  const a = points[index], b = points[index + 1];
  return { x: mix(a.x, b.x, cursor - index), y: mix(a.y, b.y, cursor - index), index, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

function strokeTo(ctx: CanvasRenderingContext2D, trace: Trace, progress: number) {
  if (progress >= 1) { ctx.stroke(trace.path); return; }
  const tip = nib(trace.points, progress);
  ctx.beginPath();
  ctx.moveTo(trace.points[0].x, trace.points[0].y);
  for (let i = 1; i <= tip.index; i++) ctx.lineTo(trace.points[i].x, trace.points[i].y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
}

function circle(ctx: CanvasRenderingContext2D, at: Pixel, radius: number) {
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, 2 * Math.PI);
}

function paintRoute(ctx: CanvasRenderingContext2D, trace: Trace, p: number, still: boolean) {
  const { route, points, stops, stopProgress } = trace;
  ctx.strokeStyle = route.color;
  ctx.globalAlpha = 0.09;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 5]);
  strokeTo(ctx, trace, Math.min(1, p + 0.24));
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 9;
  strokeTo(ctx, trace, p);
  ctx.globalAlpha = 0.90;
  ctx.lineWidth = 2.6;
  if (route.style === 'expedition' || route.style === 'envoy') ctx.setLineDash([6, 4]);
  strokeTo(ctx, trace, p);
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#f6f0e2';
  circle(ctx, stops[0], 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = route.color;
  for (let i = 1; i < stops.length - 1 && p >= stopProgress[i]; i++) {
    const stamp = still ? 1 : clamp((p - stopProgress[i]) / 0.04);
    ctx.globalAlpha = 0.5 + stamp * 0.4;
    circle(ctx, stops[i], 2.5 + (1 - stamp) * 2);
    ctx.fill();
  }
  if (p > 0) {
    const tip = nib(points, p);
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.translate(tip.x, tip.y);
    ctx.rotate(tip.angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-12, -4.6);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-12, 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (p >= 0.94) {
    const arrival = still ? 1 : clamp((p - 0.94) / 0.06);
    const end = stops[stops.length - 1];
    ctx.lineWidth = 1;
    for (const radius of [4, 8]) {
      ctx.globalAlpha = 0.48 - arrival * 0.25;
      circle(ctx, end, radius + arrival * radius * 0.55);
      ctx.stroke();
    }
  }
  if (route.label && p > 0.42) {
    const mid = nib(points, 0.5);
    const offset = Math.cos(mid.angle) >= 0 ? -13 : 13;
    const x = mid.x - offset * Math.sin(mid.angle), y = mid.y + offset * Math.cos(mid.angle);
    ctx.globalAlpha = clamp((p - 0.42) / 0.20);
    ctx.strokeStyle = 'rgba(246, 240, 226, 0.92)';
    ctx.lineWidth = 4;
    ctx.strokeText(route.label, x, y);
    ctx.fillText(route.label, x, y);
  }
}

/** 相机、尺寸或剧本路线改变时才重算投影。滚动帧只画屏幕上的笔迹。 */
export function createTheaterCanvas(canvas: HTMLCanvasElement, map: LibreMap) {
  const ctx = canvas.getContext('2d');
  let dpr = 1, dirty = true, painted = false, lastProgress = -1;
  let routes: MapTheaterRoute[] = [], echoes: MapTheaterRoute[] = [];
  let active: Trace[] = [], history: Trace[] = [];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const project = (items: MapTheaterRoute[]) => items.map(route => projectRoute(map, route)).filter((line): line is Trace => line !== null);

  return {
    setRoutes(next: MapTheaterRoute[], past: MapTheaterRoute[]) {
      if (next === routes && past === echoes) return;
      routes = next;
      echoes = past;
      dirty = true;
    },
    invalidate() { dirty = true; },
    resize(width: number, height: number) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(width * dpr), h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        dirty = true;
      }
    },
    draw(progress: number) {
      if (!ctx || !canvas.width || !canvas.height) return;
      const p = motion.matches ? 1 : clamp(progress);
      if (!dirty && p === lastProgress) return;
      if (dirty) {
        active = project(routes);
        history = project(echoes);
        dirty = false;
      }
      lastProgress = p;
      if (!painted && !active.length && !history.length) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      painted = Boolean(active.length || history.length);
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.font = '600 12px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ctx.fillStyle = 'rgba(85, 74, 59, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      for (const trace of history) {
        ctx.stroke(trace.path);
        for (const at of [trace.stops[0], trace.stops[trace.stops.length - 1]]) {
          circle(ctx, at, 2.4);
          ctx.fill();
        }
      }
      const stagger = Math.min(0.10, 0.35 / Math.max(1, active.length - 1));
      const span = 1 - stagger * (active.length - 1);
      active.forEach((trace, i) => paintRoute(ctx, trace, clamp((p - i * stagger) / span), motion.matches));
    },
  };
}
