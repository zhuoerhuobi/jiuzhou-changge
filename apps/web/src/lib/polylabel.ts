import type { MultiPolygon, Polygon } from 'geojson';

/**
 * 疆域标注点：在墨卡托平面上求最大内切圆（不可达极点）。
 * 圆心是视觉中心，半径决定这片疆域能放多大的字。坐标单位为世界宽度 1。
 */
export interface LabelAnchor { lngLat: [number, number]; radius: number }

type Ring = [number, number][];

function toWorld([lng, lat]: number[]): [number, number] {
  const clamped = Math.max(-85, Math.min(85, lat));
  const sin = Math.sin((clamped * Math.PI) / 180);
  return [(lng + 180) / 360, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)];
}

function toLngLat([x, y]: [number, number]): [number, number] {
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
  return [x * 360 - 180, lat];
}

function segmentDistanceSq(px: number, py: number, a: [number, number], b: [number, number]) {
  let [x, y] = a;
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = px - x;
  dy = py - y;
  return dx * dx + dy * dy;
}

/** 点到多边形边界的有向距离：在内部为正。 */
function signedDistance(x: number, y: number, rings: Ring[]) {
  let inside = false;
  let minSq = Infinity;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      minSq = Math.min(minSq, segmentDistanceSq(x, y, a, b));
    }
  }
  return (inside ? 1 : -1) * Math.sqrt(minSq);
}

interface Cell { x: number; y: number; h: number; d: number; max: number }
function cell(x: number, y: number, h: number, rings: Ring[]): Cell {
  const d = signedDistance(x, y, rings);
  return { x, y, h, d, max: d + h * Math.SQRT2 };
}

function poleOfInaccessibility(rings: Ring[]): { point: [number, number]; radius: number } {
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const [x, y] of rings[0]) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  const width = maxX - minX;
  const height = maxY - minY;
  const size = Math.min(width, height);
  if (size === 0) return { point: [minX, minY], radius: 0 };
  const precision = Math.max(width, height) / 400;
  const queue: Cell[] = [];
  const h = size / 2;
  for (let x = minX; x < maxX; x += size) for (let y = minY; y < maxY; y += size) queue.push(cell(x + h, y + h, h, rings));
  let best = cell(minX + width / 2, minY + height / 2, 0, rings);
  for (let iterations = 0; queue.length && iterations < 4000; iterations += 1) {
    let index = 0;
    for (let i = 1; i < queue.length; i += 1) if (queue[i].max > queue[index].max) index = i;
    const current = queue.splice(index, 1)[0];
    if (current.d > best.d) best = current;
    if (current.max - best.d <= precision) continue;
    const half = current.h / 2;
    queue.push(cell(current.x - half, current.y - half, half, rings), cell(current.x + half, current.y - half, half, rings),
      cell(current.x - half, current.y + half, half, rings), cell(current.x + half, current.y + half, half, rings));
  }
  return { point: [best.x, best.y], radius: Math.max(0, best.d) };
}

export function labelAnchor(geometry: Polygon | MultiPolygon): LabelAnchor | null {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let best: { point: [number, number]; radius: number } | null = null;
  for (const polygon of polygons) {
    if (!polygon.length || polygon[0].length < 4) continue;
    const rings = polygon.map(ring => ring.map(toWorld));
    const result = poleOfInaccessibility(rings);
    if (!best || result.radius > best.radius) best = result;
  }
  return best && best.radius > 0 ? { lngLat: toLngLat(best.point), radius: best.radius } : null;
}
