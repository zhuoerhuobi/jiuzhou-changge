import { useEffect, useState } from 'react';

export interface HistoricalPlace {
  id: string;
  name: string;
  romanizedName?: string | null;
  kind: string;
  level?: string | null;
  startYear: number;
  endYear: number;
  longitude: number;
  latitude: number;
  sourceUrl: string;
  parentName?: string | null;
  note?: string | null;
  objectId?: string;
}

export interface AtlasData {
  dataset: {
    id: string;
    title: string;
    sourceUrl: string;
    attribution: string;
    recordCount: number;
    minYear: number;
    maxYear: number;
    coverage?: string | null;
    queryYears?: number[];
  };
  places: HistoricalPlace[];
}

function isAtlas(value: unknown): value is AtlasData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<AtlasData>;
  if (!data.dataset || !Array.isArray(data.places)) return false;
  return typeof data.dataset.title === 'string'
    && Number.isInteger(data.dataset.minYear)
    && Number.isInteger(data.dataset.maxYear)
    && data.dataset.minYear <= data.dataset.maxYear
    && data.places.every((place) => typeof place.id === 'string' && typeof place.name === 'string'
      && Number.isFinite(place.longitude) && Number.isFinite(place.latitude)
      && Number.isInteger(place.startYear) && Number.isInteger(place.endYear));
}

export function useAtlas() {
  const [data, setData] = useState<AtlasData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setError(false);
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    void (async () => {
      try {
        const response = await fetch('/api/v1/atlas', { signal: controller.signal });
        if (!response.ok) throw new Error('Atlas unavailable');
        const result: unknown = await response.json();
        if (!isAtlas(result)) throw new Error('Invalid atlas');
        if (active) setData(result);
      } catch {
        if (active) setError(true);
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [attempt]);
  return { data, error, retry: () => setAttempt((value) => value + 1) };
}

export interface Camera { lng: number; lat: number; zoom: number }
/** 旧链接中的图层记录（territory/division/place 参数），载入后换算为对象 ID。 */
export interface LegacyFocus { layer: 'territory' | 'division' | 'place'; id: string }
/** focus 是焦点对象的统一 ID，跨年份不变。 */
/** 透镜：观察同一时空坐标的方式。切换透镜不改年份与焦点。 */
export const lensIds = ['map', 'chronicle', 'people', 'sources', 'culture', 'periods'] as const;
export type LensId = typeof lensIds[number];
/** tour/step：正在走的导览及其步骤（从 1 起）；导览驱动年份、焦点与地图。topic：文明透镜里打开的专题。 */
export interface AtlasState { year: number; query: string; focus: string; legacy?: LegacyFocus; camera: Camera; lens: LensId; tour: string; step: number; topic: string }
export type RegionBounds = [number, number, number, number];
export const defaultRegionBounds: RegionBounds = [70, 10, 146, 60];
export const homeCamera: Camera = { lng: 108, lat: 34, zoom: 4 };
/** 窄屏视野小，默认镜头退远一级，让中国本部完整入画。 */
export const homeCameraFor = (): Camera => (window.matchMedia('(max-width: 899px)').matches ? { ...homeCamera, zoom: 3 } : homeCamera);

export function regionCamera(camera: Camera, bounds: RegionBounds = defaultRegionBounds): Camera {
  return {
    lng: Math.max(bounds[0], Math.min(bounds[2], camera.lng)),
    lat: Math.max(bounds[1], Math.min(bounds[3], camera.lat)),
    zoom: Math.max(2, Math.min(10, camera.zoom)),
  };
}

function numberParam(params: URLSearchParams, name: string, fallback: number, min: number, max: number) {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

function readLegacy(params: URLSearchParams): LegacyFocus | undefined {
  if (params.get('focus')) return undefined;
  for (const layer of ['territory', 'division', 'place'] as const) {
    const id = params.get(layer);
    if (id) return { layer, id };
  }
  return undefined;
}

export function readAtlasState(): AtlasState {
  const params = new URLSearchParams(window.location.search);
  const year = numberParam(params, 'year', 1820, -10000, 1912);
  const home = homeCameraFor();
  const camera = {
    lng: numberParam(params, 'lng', home.lng, -180, 180),
    lat: numberParam(params, 'lat', home.lat, -85, 85),
    zoom: numberParam(params, 'z', home.zoom, 1, 10),
  };
  const insideRegion = camera.lng >= defaultRegionBounds[0] && camera.lng <= defaultRegionBounds[2]
    && camera.lat >= defaultRegionBounds[1] && camera.lat <= defaultRegionBounds[3] && camera.zoom >= 2;
  return {
    year: Number.isInteger(year) && year !== 0 ? year : 1820,
    query: (params.get('q') || '').slice(0, 100),
    focus: (params.get('focus') || '').slice(0, 200),
    legacy: readLegacy(params),
    camera: insideRegion ? camera : { ...home },
    lens: (lensIds as readonly string[]).includes(params.get('lens') || '') ? params.get('lens') as LensId : 'map',
    tour: (params.get('tour') || '').slice(0, 200),
    step: Math.max(1, Math.floor(numberParam(params, 'step', 1, 1, 999))),
    topic: (params.get('topic') || '').slice(0, 200),
  };
}

export function atlasUrl(state: AtlasState) {
  const params = new URLSearchParams();
  params.set('year', String(state.year));
  if (state.lens !== 'map') params.set('lens', state.lens);
  if (state.tour) { params.set('tour', state.tour); params.set('step', String(state.step)); }
  if (state.lens === 'culture' && state.topic) params.set('topic', state.topic);
  if (state.query) params.set('q', state.query);
  if (state.focus) params.set('focus', state.focus);
  else if (state.legacy) params.set(state.legacy.layer, state.legacy.id);
  params.set('lng', state.camera.lng.toFixed(4));
  params.set('lat', state.camera.lat.toFixed(4));
  params.set('z', state.camera.zoom.toFixed(2));
  return `${window.location.pathname}?${params}`;
}

export function placeType(place: HistoricalPlace) {
  return place.level || ({administrative_seat:'行政治所',settlement:'聚落',place:'地点'}[place.kind] ?? place.kind) || '历史地名';
}

export function safeSourceUrl(url: string | undefined) {
  if (!url) return undefined;
  try { const parsed = new URL(url); return /^https?:$/.test(parsed.protocol) ? parsed.href : undefined; }
  catch { return undefined; }
}
