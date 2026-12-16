import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultCamera, defaultRegionBounds, regionCamera, type Camera, type RegionBounds } from '@/lib/atlas';

/**
 * 时空坐标：全站唯一的全局状态（年份、视野、焦点、透镜、专题、导览），写在网址里。
 * 网址不带任何参数时是扉页；从扉页进入后才开始写网址。
 */
/** 旧链接中的图层记录（territory/division/place 参数），载入后换算为对象 ID。 */
export interface LegacyFocus { layer: 'territory' | 'division' | 'place'; id: string }
/** focus 是焦点对象的统一 ID，跨年份不变。 */
/** 透镜：观察同一时空坐标的方式。切换透镜不改年份与焦点。 */
export const lensIds = ['map', 'chronicle', 'people', 'culture', 'variants', 'exhibition', 'sources', 'periods'] as const;
export type LensId = typeof lensIds[number];
/** exhibition/scene：特展大厅与剧场当前幕次；topic：文明透镜里打开的专题。 */
export interface AtlasState { year: number; query: string; focus: string; pair?: string; at?: string; legacy?: LegacyFocus; camera: Camera; lens: LensId; exhibition: string; scene: string; topic: string }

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
  const baseCamera = defaultCamera();
  const camera = {
    lng: numberParam(params, 'lng', baseCamera.lng, -180, 180),
    lat: numberParam(params, 'lat', baseCamera.lat, -85, 85),
    zoom: numberParam(params, 'z', baseCamera.zoom, 1, 10),
  };
  const insideRegion = camera.lng >= defaultRegionBounds[0] && camera.lng <= defaultRegionBounds[2]
    && camera.lat >= defaultRegionBounds[1] && camera.lat <= defaultRegionBounds[3] && camera.zoom >= 2;
  const focus = (params.get('focus') || '').slice(0, 200);
  const pair = (params.get('with') || '').slice(0, 200);
  return {
    year: Number.isInteger(year) && year !== 0 ? year : 1820,
    query: (params.get('q') || '').slice(0, 100),
    focus,
    pair: focus && pair && pair !== focus ? pair : undefined,
    at: focus && !pair ? params.get('at')?.slice(0, 200) : undefined,
    legacy: readLegacy(params),
    camera: insideRegion ? camera : baseCamera,
    lens: (lensIds as readonly string[]).includes(params.get('lens') || '') ? params.get('lens') as LensId : 'map',
    exhibition: (params.get('exhibition') || '').slice(0, 200),
    scene: (params.get('scene') || '').slice(0, 200),
    topic: (params.get('topic') || '').slice(0, 200),
  };
}

export function atlasUrl(state: AtlasState) {
  const params = new URLSearchParams();
  params.set('year', String(state.year));
  if (state.lens !== 'map') params.set('lens', state.lens);
  if (state.lens === 'exhibition' && state.exhibition) {
    params.set('exhibition', state.exhibition);
    if (state.scene) params.set('scene', state.scene);
  }
  if (state.lens === 'culture' && state.topic) params.set('topic', state.topic);
  if (state.query) params.set('q', state.query);
  if (state.focus) params.set('focus', state.focus);
  else if (state.legacy) params.set(state.legacy.layer, state.legacy.id);
  if (state.focus && state.pair) params.set('with', state.pair);
  else if (state.focus && state.at) params.set('at', state.at);
  params.set('lng', state.camera.lng.toFixed(4));
  params.set('lat', state.camera.lat.toFixed(4));
  params.set('z', state.camera.zoom.toFixed(2));
  return `${window.location.pathname}?${params}`;
}


const onCover = () => window.location.search === '';
/** 网址里有没有写镜头。手写或外来的链接常常只带年份与焦点。 */
export const cameraInUrl = () => { const params = new URLSearchParams(window.location.search); return params.has('lng') && params.has('lat'); };

/** 读写时空坐标。update 合并补丁并写入网址；replace 为真时不新增历史记录（拖动、镜头等连续变化）。 */
export function useAtlasState(region: RegionBounds) {
  const [state, setState] = useState(readAtlasState);
  const [cover, setCover] = useState(onCover);
  /** 每次前进后退加一，供界面清掉只属于上一页的临时状态。 */
  const [restored, setRestored] = useState(0);
  const latest = useRef(state);
  latest.current = state;
  const coverRef = useRef(cover);
  coverRef.current = cover;
  const regionRef = useRef(region);
  regionRef.current = region;

  const update = useCallback((patch: Partial<AtlasState>, replace = false) => {
    const previous = latest.current;
    const next = { ...latest.current, ...('focus' in patch ? { pair: undefined, at: undefined } : {}), ...patch, camera: regionCamera(patch.camera || latest.current.camera, regionRef.current) };
    latest.current = next;
    setState(next);
    if (coverRef.current) return;
    const url = atlasUrl(next);
    const keep = previous.exhibition && previous.exhibition === next.exhibition && next.lens === 'exhibition'
      && history.state?.longform ? { longform: history.state.longform } : null;
    if (`${window.location.pathname}${window.location.search}` !== url) window.history[replace ? 'replaceState' : 'pushState'](replace ? history.state : keep, '', url);
  }, []);

  /** 离开扉页：从这里开始写网址。 */
  const enter = useCallback((patch: Partial<AtlasState> = {}) => {
    coverRef.current = false;
    setCover(false);
    update(patch);
  }, [update]);

  /** 回到扉页：网址清空，坐标复位。 */
  const leave = useCallback(() => {
    const next: AtlasState = { ...latest.current, query: '', focus: '', pair: undefined, at: undefined, legacy: undefined, camera: defaultCamera(), lens: 'map', exhibition: '', scene: '', topic: '' };
    latest.current = next;
    setState(next);
    if (!coverRef.current) window.history.pushState(null, '', window.location.pathname);
    coverRef.current = true;
    setCover(true);
  }, []);

  useEffect(() => {
    const restore = () => {
      const next = readAtlasState();
      latest.current = next;
      coverRef.current = onCover();
      setState(next);
      setCover(coverRef.current);
      setRestored(value => value + 1);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  return { state, latest, update, cover, enter, leave, restored };
}
