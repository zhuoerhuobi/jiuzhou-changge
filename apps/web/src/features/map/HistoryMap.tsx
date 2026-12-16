import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { LngLat, Map, Marker, setWorkerUrl, type ExpressionSpecification, type GeoJSONSource, type LayerSpecification, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { FeatureCollection, Point } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Camera, HistoricalPlace, RegionBounds } from '@/lib/atlas';
import type { Territory } from '@/lib/territories';
import type { Division } from '@/lib/divisions';
import { labelAnchor, type LabelAnchor } from '@/lib/polylabel';
import { easeInOut, motionMs, reducedMotion } from '@/lib/motion';
import { portraitUrl } from '@/lib/portraits';
import { FOLIO } from '@/app/layout';
import { LocateIcon } from '@/ui/marks';
import type { SceneCamera } from '@/features/exhibition/timeline';
import { createTheaterCanvas } from './theaterCanvas';

setWorkerUrl(workerUrl);

const emptyCollection: FeatureCollection = { type: 'FeatureCollection', features: [] };
const fonts = ['sans-serif'];
const labelFont = '600 13px "Noto Serif SC"';
const zhu = '#b73a2a';
const divisionLevels = [
  { id: 'polity', minZoom: 2, labelMaxZoom: 10, width: 1.6, size: 14, dash: false },
  { id: 'province', minZoom: 3.8, labelMaxZoom: 5.7, width: 1.1, size: 13, dash: false },
  { id: 'prefecture', minZoom: 5, labelMaxZoom: 7.2, width: 0.8, size: 12, dash: false },
  { id: 'county', minZoom: 6.5, labelMaxZoom: 11, width: 0.6, size: 12, dash: true },
] as const;
const divisionHitLayers = ['division-county-hit', 'division-prefecture-hit', 'division-province-hit', 'division-polity-hit'];
const divisionLabelLayers = divisionLevels.map(level => `division-${level.id}-labels`);
const divisionVisibleLayers = [...divisionHitLayers, 'division-selected-fill', 'division-selected-edge', ...divisionLevels.flatMap(level => [`division-${level.id}-edge`, `division-${level.id}-labels`])];
/**
 * 疆域图层。年份变化时用“化”过渡（DESIGN.md“动效”）：上一帧交给残影图层（ghost-）淡出，
 * 新一帧在主图层淡入；只在相邻两条记录之间过渡，不插值中间形状。
 */
const territoryLayers: LayerSpecification[] = [
  { id: 'relation-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'kind'], 'relation'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.06 } },
  { id: 'territory-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'kind'], 'polity'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.13 } },
  { id: 'territory-band', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'kind'], 'polity'], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 6, 7, 12], 'line-blur': ['interpolate', ['linear'], ['zoom'], 3, 5, 7, 10], 'line-opacity': 0.3 } },
  { id: 'territory-edge', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'kind'], 'polity'], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 1, 'line-opacity': 0.7 } },
  { id: 'relation-edge', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'kind'], 'relation'], paint: { 'line-color': ['get', 'color'], 'line-width': 1.2, 'line-opacity': 0.7, 'line-dasharray': [4, 3] } },
];
const ghostLayers = territoryLayers.map(layer => ({ ...layer, id: `ghost-${layer.id}`, source: `ghost-${(layer as { source: string }).source}` }) as LayerSpecification);
/** 各疆域图层的满值不透明度；detail 是放大到区划层级时按缩放退淡的分档。 */
const territoryOpacity: {
  layer: string; property: 'fill-opacity' | 'line-opacity'; base: number;
  highlight?: { primary: number; ally: number; rival: number; dim: number };
  detail?: number[];
}[] = [
  { layer: 'relation-fill', property: 'fill-opacity', base: 0.06, highlight: { primary: 0.06, ally: 0.06, rival: 0.06, dim: 0.02 } },
  { layer: 'territory-fill', property: 'fill-opacity', base: 0.13, highlight: { primary: 0.24, ally: 0.16, rival: 0.16, dim: 0.04 }, detail: [4.5, 0.13, 6, 0.06, 8, 0.03] },
  { layer: 'territory-band', property: 'line-opacity', base: 0.3, highlight: { primary: 0.45, ally: 0.32, rival: 0.32, dim: 0.1 }, detail: [4.5, 0.3, 6, 0.12, 8, 0.05] },
  { layer: 'territory-edge', property: 'line-opacity', base: 0.7, highlight: { primary: 0.92, ally: 0.78, rival: 0.78, dim: 0.25 } },
  { layer: 'relation-edge', property: 'line-opacity', base: 0.7, highlight: { primary: 0.7, ally: 0.7, rival: 0.7, dim: 0.25 } },
];
function roleScaleExpr(scale: number, hl: NonNullable<typeof territoryOpacity[number]['highlight']>, dimOthers: boolean): ExpressionSpecification {
  const noneVal = (dimOthers ? hl.dim : hl.ally) * scale;
  return ['case',
    ['==', ['get', 'highlightRole'], 'primary'], hl.primary * scale,
    ['==', ['get', 'highlightRole'], 'ally'], hl.ally * scale,
    ['==', ['get', 'highlightRole'], 'rival'], hl.rival * scale,
    ['==', ['get', 'highlightRole'], 'none'], noneVal,
    hl.ally * scale,
  ] as unknown as ExpressionSpecification;
}
function opacityValue(entry: typeof territoryOpacity[number], scale: number, detailed: boolean, theaterDim?: { active: boolean; dimOthers: boolean }): ExpressionSpecification | number {
  if (theaterDim?.active && entry.highlight) {
    if (detailed && entry.detail) {
      const ratio = (v: number) => v / entry.base;
      const hl = entry.highlight;
      return ['interpolate', ['linear'], ['zoom'],
        ...entry.detail.map((value, index) => index % 2 ? roleScaleExpr(scale * ratio(value), hl, theaterDim.dimOthers) : value),
      ] as unknown as ExpressionSpecification;
    }
    return roleScaleExpr(scale, entry.highlight, theaterDim.dimOthers);
  }
  if (detailed && entry.detail) return ['interpolate', ['linear'], ['zoom'], ...entry.detail.map((value, index) => index % 2 ? value * scale : value)] as ExpressionSpecification;
  return entry.base * scale;
}
/** 残影的比例：让新旧两帧重叠处的合成浓度保持不变，只有增减的部分在变。 */
function ghostScale(base: number, progress: number) {
  return progress >= 1 ? 0 : (1 - progress) / (1 - base * progress);
}
const territoryVisibleLayers = ['territory-hit', ...territoryLayers.map(layer => layer.id), ...ghostLayers.map(layer => layer.id), 'territory-selected-glow', 'territory-selected-edge'];

const divisionLayers: LayerSpecification[] = divisionLevels.flatMap(level => [
  { id: `division-${level.id}-hit`, type: 'fill', source: 'divisions', minzoom: level.minZoom, filter: ['==', ['get', 'level'], level.id], paint: { 'fill-opacity': 0 } },
  { id: `division-${level.id}-edge`, type: 'line', source: 'divisions', minzoom: level.minZoom, filter: ['==', ['get', 'level'], level.id], paint: { 'line-color': '#8a7656', 'line-width': level.width, 'line-opacity': level.id === 'polity' ? 0.8 : 0.55, ...(level.dash ? { 'line-dasharray': [3, 2] } : {}) } },
] as LayerSpecification[]);
const divisionLabels: LayerSpecification[] = divisionLevels.map(level => ({
  id: `division-${level.id}-labels`, type: 'symbol', source: 'division-names', minzoom: level.minZoom, maxzoom: level.labelMaxZoom,
  filter: ['==', ['get', 'level'], level.id],
  layout: { 'text-field': ['get', 'name'], 'text-font': fonts, 'text-size': level.size, 'text-letter-spacing': 0.12, 'text-padding': 4, 'text-max-width': 7, 'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': 0.4, 'symbol-sort-key': ['get', 'labelPriority'] },
  paint: { 'text-color': '#5a4e3e', 'text-halo-color': 'rgba(244,236,219,0.9)', 'text-halo-width': 1.6 },
}));

const mapStyle: StyleSpecification = {
  version: 8,
  // 图层样式变化不走引擎自带的渐变，疆域溶解由脚本逐帧驱动。
  transition: { duration: 0, delay: 0 },
  sources: {
    land: { type: 'geojson', data: '/atlas/land.geojson' },
    lakes: { type: 'geojson', data: '/atlas/lakes.geojson' },
    rivers: { type: 'geojson', data: '/atlas/rivers.geojson' },
    relief: { type: 'raster', tiles: ['/atlas/relief/{z}/{x}/{y}.webp'], tileSize: 256, minzoom: 3, maxzoom: 6, bounds: [70, 10, 146, 60] },
    places: { type: 'geojson', data: emptyCollection },
    territories: { type: 'geojson', data: emptyCollection },
    'territory-borders': { type: 'geojson', data: emptyCollection },
    'ghost-territories': { type: 'geojson', data: emptyCollection },
    'ghost-territory-borders': { type: 'geojson', data: emptyCollection },
    divisions: { type: 'geojson', data: emptyCollection },
    'division-names': { type: 'geojson', data: emptyCollection },
  },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': '#bcd3c8' } },
    { id: 'land-fill', type: 'fill', source: 'land', paint: { 'fill-color': '#eee4cd' } },
    { id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-opacity': 1, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } },
    { id: 'lakes-fill', type: 'fill', source: 'lakes', paint: { 'fill-color': '#bcd3c8' } },
    { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#5c756f', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 8, 1.2], 'line-opacity': 0.6 } },
    { id: 'river-lines', type: 'line', source: 'rivers', filter: ['<=', ['coalesce', ['get', 'scalerank'], 9], 7], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#78a09e', 'line-opacity': 0.9, 'line-width': ['interpolate', ['linear'], ['zoom'], 3, ['match', ['coalesce', ['get', 'scalerank'], 9], [0, 1, 2], 1.5, [3, 4], 1, 0.6], 8, ['match', ['coalesce', ['get', 'scalerank'], 9], [0, 1, 2], 3, [3, 4], 2, 1.2]] } },
    ...ghostLayers,
    ...territoryLayers.slice(0, 2),
    { id: 'territory-hit', type: 'fill', source: 'territories', paint: { 'fill-opacity': 0 } },
    ...territoryLayers.slice(2),
    ...divisionLayers,
    { id: 'division-selected-fill', type: 'fill', source: 'divisions', filter: ['==', ['get', 'id'], ''], paint: { 'fill-color': zhu, 'fill-opacity': 0.08 } },
    { id: 'division-selected-edge', type: 'line', source: 'divisions', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': zhu, 'line-width': 1.8 } },
    { id: 'territory-selected-glow', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': zhu, 'line-width': 8, 'line-blur': 6, 'line-opacity': 0.25 } },
    { id: 'territory-selected-edge', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': zhu, 'line-width': 1.8 } },
    { id: 'place-points', type: 'circle', source: 'places', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 2, 8, 4], 'circle-color': '#f4ecdb', 'circle-stroke-color': '#2b241b', 'circle-stroke-width': 1.1 } },
    ...divisionLabels,
    { id: 'place-labels', type: 'symbol', source: 'places', minzoom: 4.5, layout: { 'text-field': ['get', 'name'], 'text-font': fonts, 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 14], 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-padding': 4, 'text-max-width': 8 }, paint: { 'text-color': '#2b241b', 'text-halo-color': 'rgba(244,236,219,0.9)', 'text-halo-width': 1.5 } },
    { id: 'selected-halo', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': 11, 'circle-color': zhu, 'circle-opacity': 0.12, 'circle-stroke-color': zhu, 'circle-stroke-width': 1.2 } },
    { id: 'selected-point', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': 4.5, 'circle-color': zhu, 'circle-stroke-color': '#f4ecdb', 'circle-stroke-width': 1.5 } },
  ],
};

/**
 * 地图上的对象印记。event：本年事件，纸签墨印"事"；trace：聚焦人物时其经历的编号点，不连线。
 * approximate 的点外加虚线晕，表示只是大致位置。
 */
/** 地图印记：事件（事）、人物经历（编号）、文明对象（类型印，如物、文）；faint 为读专题时本年之外的落点。 */
export interface MapMark { key: string; objectId: string; lngLat: [number, number]; kind: 'event' | 'trace' | 'culture'; label: string; note?: string; order?: number; seal?: string; faint?: boolean; approximate: boolean; selected: boolean }

export interface MapTheaterRoute {
  startAt?: number; endAt?: number;
  id: string; label: string; points: [number, number][]; curve: 'straight' | 'arc_left' | 'arc_right';
  style: 'advance' | 'retreat' | 'expedition' | 'envoy'; color: string; order: number;
}
export interface MapTheaterPin {
  key: string; objectId: string; lngLat: [number, number]; style: 'portrait' | 'event' | 'city';
  label: string; sublabel?: string; location?: string; emphasis: 'primary' | 'secondary';
}
/** Keep city seals on their coordinates, even when their labels need to move. */
function placeCityLabels(map: Map, pins: Iterable<Marker>) {
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const entries = Array.from(pins, pin => {
    const { x, y } = map.project(pin.getLngLat());
    const label = pin.getElement().querySelector<HTMLElement>('.theater-pin-name')!;
    return { x, y, label, hw: label.offsetWidth / 2, hh: label.offsetHeight / 2 };
  });
  const used = entries.map(({ x, y }) => [x - 10, y - 10, x + 10, y + 10]);
  const bottom = height - (height < 500 ? 48 : 100);
  for (const { x, y, hw, hh, label } of entries) {
    const a = hw + 14, b = hh + 14;
    // 当两座城相距不足一个地名宽度时，先往两侧排，名下仍有落点。
    const neighbor = entries.find(p => p.label !== label && Math.abs(p.y - y) < b && Math.abs(p.x - x) < a + p.hw);
    const side = neighbor && neighbor.x > x ? -a : a;
    const choices = [
      ...(neighbor ? [[side, 0], [side, b], [side, -b]] : []),
      [0, b], [0, -b], [a, 0], [-a, 0], [a, b], [-a, b], [a, -b], [-a, -b],
      [0, 2.5 * b], [0, -2.5 * b], [a, 2.5 * b], [-a, 2.5 * b], [a, -2.5 * b], [-a, -2.5 * b],
    ];
    const [dx, dy] = choices.find(([ox, oy]) => {
      const l = x + ox - hw - 2, r = x + ox + hw + 2, t = y + oy - hh - 2, d = y + oy + hh + 2;
      if (l < 2 || r > width - 2 || t < 2 || d > bottom || used.some(([left, top, right, end]) =>
        r > left && l < right && t < end && d > top)) return false;
      used.push([l, t, r, d]);
      return true;
    }) ?? choices[0];
    const pin = label.parentElement!;
    // A travelling shot may take an entire settlement off screen. Never strand its label on the edge.
    pin.parentElement!.classList.toggle('is-offsheet', x < 5 || y < 5 || x > width - 5 || y > height - 5);
    pin.style.setProperty('--leader-length', Math.hypot(dx, dy) + 'px');
    pin.style.setProperty('--leader-angle', Math.atan2(dy, dx) + 'rad');
    label.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
}

export interface MapTheaterPolity { objectId: string; role: 'primary' | 'ally' | 'rival'; colorOverride?: string | null }
export interface MapTheaterOverlay {
  camera?: SceneCamera;
  startCamera?: SceneCamera;
  continuous?: boolean;
  cameraPadding?: Props['padding'];
  interactive?: boolean;
  routeProgressRef: RefObject<number>;
  echoRoutes: MapTheaterRoute[];
  showPins?: boolean;
  onRedrawReady?: (draw: (() => void) | null) => void;
  routes: MapTheaterRoute[];
  pins: MapTheaterPin[];
  highlightPolities: MapTheaterPolity[];
  dimOtherPolities: boolean;
  hideZoomControls?: boolean;
}

export interface FocusRequest { bounds?: [number, number, number, number]; point?: [number, number]; zoom?: number; nonce: number; maximumZoom?: number; fitVisibleMap?: boolean }
interface Props {
  places: HistoricalPlace[];
  territories: Territory[];
  divisions: Division[];
  selected: string;
  selectedTerritory: string;
  selectedDivision: string;
  camera: Camera;
  regionBounds: RegionBounds;
  showPlaces: boolean;
  showTerritories: boolean;
  showDivisions: boolean;
  hasVisibleDivisions: boolean;
  focusRequest: FocusRequest | null;
  padding: { left: number; right: number; top: number; bottom: number };
  onSelect: (id: string) => void;
  onSelectTerritory: (id: string) => void;
  onSelectDivision: (id: string) => void;
  marks: MapMark[];
  theater?: MapTheaterOverlay;
  onSelectObject: (objectId: string) => void;
  onVisibleTerritories: (ids: string[]) => void;
  onVisibleDivisions: (ids: string[]) => void;
  onCamera: (camera: Camera) => void;
  onResetHome?: () => void;
}

/** 画布字体按需切片加载：先把要用到的字载入，再交给地图绘制，避免首帧落到回退字体。 */
async function ensureGlyphs(text: string) {
  if (!('fonts' in document) || !text) return;
  try { await document.fonts.load(labelFont, text); } catch { /* 回退字体也可读 */ }
}

/** setData 之后引擎还要重切瓦片；等这些源的新瓦片切好再继续，否则过渡跑完新图才突然出现。 */
function whenTilesReady(map: Map, sources: string[]): Promise<void> {
  return new Promise(resolve => {
    let timer = 0;
    const check = () => { if (sources.every(id => map.isSourceLoaded(id))) done(); };
    const done = () => { map.off('sourcedata', check); window.clearTimeout(timer); resolve(); };
    timer = window.setTimeout(done, 2000);
    map.on('sourcedata', check);
    check();
  });
}

const noRoutes: MapTheaterRoute[] = [];

interface LabelEntry { marker: Marker; element: HTMLButtonElement; territory: Territory; anchor: LabelAnchor }

export function HistoryMap(props: Props) {
  const { places, territories, divisions, selected, selectedTerritory, selectedDivision, camera, regionBounds, showPlaces, showTerritories, showDivisions, hasVisibleDivisions, focusRequest, theater } = props;
  const container = useRef<HTMLDivElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const scrubCamera = useRef<(() => void) | null>(null);
  const drawInk = useRef<(() => void) | null>(null);
  const mapRef = useRef<Map | null>(null);
  const wasInTheater = useRef(Boolean(theater));
  const stoppingCamera = useRef(false);
  const territoryUpdate = useRef(0);
  const divisionUpdate = useRef(0);
  const placeUpdate = useRef(0);
  const loadedTerritories = useRef<Territory[] | null>(null);
  const loadedDivisions = useRef<Division[] | null>(null);
  const labels = useRef<LabelEntry[]>([]);
  const leavingLabels = useRef(new Set<Marker>());
  const markEntries = useRef(new globalThis.Map<string, Marker>());
  const theaterPinEntries = useRef(new globalThis.Map<string, Marker>());
  /** 主图层上现在画着的一帧，换年时交给残影图层。 */
  const shownFrame = useRef<{ fills: FeatureCollection; borders: FeatureCollection } | null>(null);
  const fade = useRef({ frame: 0, progress: 1 });
  const detailed = useRef(false);
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [renderedDivisions, setRenderedDivisions] = useState<Division[] | null>(null);
  const [viewportRevision, setViewportRevision] = useState(0);

  /** 按溶解进度设置新旧两帧的不透明度；progress 为 1 时只剩新一帧。 */
  function paintTerritories(progress: number) {
    const map = mapRef.current;
    if (!map) return;
    fade.current.progress = progress;
    const th = latest.current.theater;
    const theaterDim = th && th.highlightPolities.length > 0 ? { active: true, dimOthers: th.dimOtherPolities } : undefined;
    for (const entry of territoryOpacity) {
      map.setPaintProperty(entry.layer, entry.property, opacityValue(entry, progress, detailed.current, theaterDim));
      map.setPaintProperty(`ghost-${entry.layer}`, entry.property, opacityValue(entry, ghostScale(entry.base, progress), detailed.current, theaterDim));
    }
  }

  /** 政权名随新一帧更新：同一政权的名号原地保留，新出现的淡入，消失的淡出后移除。 */
  function placeLabels(map: Map, territories: Territory[], duration: number) {
    const previous = new globalThis.Map(labels.current.map(entry => [entry.territory.properties.entityId, entry]));
    const next: LabelEntry[] = [];
    for (const territory of territories) {
      if (territory.properties.kind !== 'polity') continue;
      const anchor = labelAnchor(territory.geometry);
      if (!anchor) continue;
      // 地图上只写简称：括注（如"（平安时代）""（战国）"）用于列表与卷宗区分，不占用疆域空间。
      const text = territory.properties.name.replace(/[（(][^）)]*[）)]/g, '').trim() || territory.properties.name;
      const kept = previous.get(territory.properties.entityId);
      if (kept && kept.element.textContent === text) {
        previous.delete(territory.properties.entityId);
        Object.assign(kept, { territory, anchor });
        kept.element.title = territory.properties.name;
        kept.marker.setLngLat(anchor.lngLat);
        next.push(kept);
        continue;
      }
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'polity-label';
      element.textContent = text;
      element.title = territory.properties.name;
      element.hidden = true;
      const entry: LabelEntry = { marker: new Marker({ element, anchor: 'center' }).setLngLat(anchor.lngLat), element, territory, anchor };
      element.addEventListener('click', event => { event.stopPropagation(); latest.current.onSelectTerritory(entry.territory.properties.id); });
      entry.marker.addTo(map);
      next.push(entry);
    }
    for (const entry of previous.values()) {
      if (!duration || entry.element.hidden) { entry.marker.remove(); continue; }
      entry.element.classList.add('is-leaving');
      leavingLabels.current.add(entry.marker);
      window.setTimeout(() => { entry.marker.remove(); leavingLabels.current.delete(entry.marker); }, duration);
    }
    labels.current = next;
    layoutLabels();
  }

  function layoutLabels() {
    const map = mapRef.current;
    if (!map) return;
    const visible = latest.current.showTerritories && loadedTerritories.current !== null;
    const canvas = map.getContainer();
    const frame = canvas.getBoundingClientRect();
    /* 题签等压在地图上的界面元素先占位，政权名不写到它们底下 */
    const placed: [number, number, number, number][] = [...document.querySelectorAll('[data-map-avoid]')].map(element => {
      const box = element.getBoundingClientRect();
      return [box.left - frame.left - 12, box.top - frame.top - 8, box.right - frame.left + 12, box.bottom - frame.top + 8];
    });
    const sorted = [...labels.current].sort((a, b) => b.anchor.radius - a.anchor.radius);
    const worldSize = 512 * 2 ** map.getZoom();
    for (const entry of sorted) {
      // 字号由最大内切圆决定：窄长的疆域（如列岛）字小，宽阔的疆域字大。
      const radius = entry.anchor.radius * worldSize;
      const glyphs = Math.max(1, [...entry.element.textContent || ''].length);
      const fitted = Math.min(46, radius * 1.5, (radius * 2.4) / (glyphs * 1.1));
      const size = Math.max(13, latest.current.theater?.showPins ? Math.min(21, fitted) : fitted);
      const point = map.project(entry.anchor.lngLat);
      const half = (size * glyphs * 1.1) / 2 + 4;
      const box: [number, number, number, number] = [point.x - half, point.y - size / 2, point.x + half, point.y + size / 2];
      const overlaps = placed.some(other => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
      const safe = latest.current.padding;
      const inside = box[0] > safe.left - 40 && box[2] < canvas.clientWidth - safe.right + 40 && box[1] > safe.top - 30 && box[3] < canvas.clientHeight - safe.bottom + 20;
      const nearPin = latest.current.theater?.showPins && latest.current.theater.pins.some(pin => {
        const pos = map.project(pin.lngLat);
        return Math.abs(pos.x - point.x) < half + 50 && Math.abs(pos.y - point.y) < 75;
      });
      const show = visible && fitted >= 13 && inside && !overlaps && !nearPin;
      entry.element.style.fontSize = `${Math.round(size)}px`;
      entry.element.hidden = !show;
      entry.element.classList.toggle('is-selected', entry.territory.properties.id === latest.current.selectedTerritory);
      if (show) placed.push(box);
    }
  }

  /** 印记名称避让：先排右侧，挤不下排左侧，再挤不下只留印（悬停或选中时显示）。印本身不动。 */
  function layoutMarks() {
    const map = mapRef.current;
    if (!map) return;
    type Box = [number, number, number, number];
    const entries = [...markEntries.current.values()].map(marker => {
      const element = marker.getElement();
      const point = map.project(marker.getLngLat());
      const text = element.querySelector('.map-mark-name')?.textContent || '';
      const width = [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 0x2e7f ? 13.2 : 7), 8);
      return { element, point, width, selected: element.classList.contains('is-selected'), faint: element.classList.contains('is-faint') };
    });
    const placed: Box[] = entries.map(({ point }) => [point.x - 12, point.y - 12, point.x + 12, point.y + 12]);
    /* 题签等压在地图上的界面元素，名称不写到它们底下 */
    const frame = map.getContainer().getBoundingClientRect();
    for (const element of document.querySelectorAll('[data-map-avoid]')) {
      const box = element.getBoundingClientRect();
      placed.push([box.left - frame.left - 8, box.top - frame.top - 8, box.right - frame.left + 8, box.bottom - frame.top + 8]);
    }
    const free = (box: Box, self: number) => !placed.some((other, index) => index !== self && box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
    const order = entries.map((_, index) => index).sort((a, b) => Number(entries[b].selected) - Number(entries[a].selected));
    for (const index of order) {
      const { element, point, width, selected, faint } = entries[index];
      if (faint && !selected) { element.classList.remove('is-left', 'is-bare'); continue; }
      const right: Box = [point.x + 14, point.y - 9, point.x + 20 + width, point.y + 9];
      const left: Box = [point.x - 20 - width, point.y - 9, point.x - 14, point.y + 9];
      const side = free(right, index) ? 'right' : free(left, index) ? 'left' : selected ? 'right' : 'none';
      element.classList.toggle('is-left', side === 'left');
      element.classList.toggle('is-bare', side === 'none');
      if (side !== 'none') placed.push(side === 'left' ? left : right);
    }
  }

  useEffect(() => {
    if (!container.current || !inkCanvas.current) return;
    setReady(false);
    setFailure(false);
    let map: Map;
    try {
      map = new Map({ container: container.current, style: mapStyle, center: [latest.current.camera.lng, latest.current.camera.lat], zoom: latest.current.camera.zoom, minZoom: 2, maxZoom: 10, renderWorldCopies: false, attributionControl: false, dragRotate: false, pitchWithRotate: false, localIdeographFontFamily: '"Noto Serif SC", "Songti SC", serif', canvasContextAttributes: { antialias: true } });
    } catch (error) {
      console.error('历史地图初始化失败', error);
      setFailure(true);
      return;
    }
    mapRef.current = map;
    const ink = createTheaterCanvas(inkCanvas.current, map);
    const draw = () => {
      const overlay = latest.current.theater;
      ink.setRoutes(overlay?.routes ?? noRoutes, overlay?.echoRoutes ?? noRoutes);
      ink.draw(overlay?.routeProgressRef.current ?? 0);
    };
    const moveInk = () => { ink.invalidate(); draw(); };
    drawInk.current = draw;
    map.on('render', draw);
    map.on('move', moveInk);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', moveInk);
    const territoriesInteractive = () => latest.current.showTerritories && loadedTerritories.current === latest.current.territories;
    const divisionsInteractive = () => latest.current.showDivisions && loadedDivisions.current === latest.current.divisions;
    const reportVisible = () => {
      if (latest.current.theater?.continuous || !map.getLayer('territory-hit')) return;
      const ids = territoriesInteractive() ? Array.from(new Set(map.queryRenderedFeatures({ layers: ['territory-hit'] }).map(feature => String(feature.properties.id)))) : [];
      latest.current.onVisibleTerritories(ids);
      const divisionIds = divisionsInteractive() ? Array.from(new Set(map.queryRenderedFeatures({ layers: divisionHitLayers }).map(feature => String(feature.properties.id)))) : [];
      latest.current.onVisibleDivisions(divisionIds);
    };
    let frame = 0;
    const scheduleLabels = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { layoutLabels(); layoutMarks(); }); };
    map.on('load', () => setReady(true));
    map.on('idle', reportVisible);
    map.on('move', scheduleLabels);
    map.on('error', event => {
      if ('sourceId' in event && event.sourceId === 'relief') return; // 地势底色缺块不影响阅读
      console.error('历史地图加载失败', event.error);
      setFailure(true);
    });
    map.on('moveend', event => {
      reportVisible();
      if (latest.current.theater || stoppingCamera.current || 'atlasCamera' in event) return;
      const center = map.getCenter();
      latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(map.getZoom().toFixed(2)) });
    });
    map.on('click', event => {
      const coarse = window.matchMedia('(pointer: coarse)').matches || map.getContainer().clientWidth < 640;
      const hitTarget: Parameters<Map['queryRenderedFeatures']>[0] = coarse
        ? [[event.point.x - 8, event.point.y - 8], [event.point.x + 8, event.point.y + 8]]
        : event.point;
      if (latest.current.showPlaces) {
        const place = map.queryRenderedFeatures(hitTarget, { layers: ['place-points', 'place-labels'] })[0];
        if (place) { latest.current.onSelect(String(place.properties.id)); return; }
      }
      if (divisionsInteractive()) {
        const label = map.queryRenderedFeatures(hitTarget, { layers: divisionLabelLayers })[0];
        const hits = map.queryRenderedFeatures(event.point, { layers: divisionHitLayers });
        const division = label || divisionHitLayers.map(layer => hits.find(feature => feature.layer.id === layer)).find(Boolean);
        if (division && latest.current.divisions.some(item => item.properties.id === division.properties.id)) { latest.current.onSelectDivision(String(division.properties.id)); return; }
      }
      if (territoriesInteractive()) {
        const hits = map.queryRenderedFeatures(event.point, { layers: ['territory-hit'] }).filter(feature => latest.current.territories.some(item => item.properties.id === feature.properties.id));
        const territory = hits.find(feature => feature.properties.kind === 'polity') || hits[0];
        if (territory) latest.current.onSelectTerritory(String(territory.properties.id));
      }
    });
    map.on('mousemove', event => {
      const layers = [
        ...(territoriesInteractive() ? ['territory-hit'] : []),
        ...(latest.current.showPlaces ? ['place-points', 'place-labels'] : []),
        ...(divisionsInteractive() ? divisionHitLayers : []),
      ];
      map.getCanvas().style.cursor = layers.length && map.queryRenderedFeatures(event.point, { layers }).length ? 'pointer' : '';
    });
    const observer = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = map.getContainer();
      ink.resize(clientWidth, clientHeight);
      map.resize({ atlasCamera: true });
      moveInk();
      setViewportRevision(value => value + 1);
    });
    observer.observe(container.current);
    return () => {
      map.off('render', draw);
      map.off('move', moveInk);
      map.off('move', scheduleLabels);
      motion.removeEventListener('change', moveInk);
      drawInk.current = null;
      cancelAnimationFrame(frame); cancelAnimationFrame(fade.current.frame);
      territoryUpdate.current++; divisionUpdate.current++; placeUpdate.current++;
      loadedTerritories.current = null; loadedDivisions.current = null; shownFrame.current = null;
      labels.current.forEach(entry => entry.marker.remove()); labels.current = [];
      leavingLabels.current.forEach(marker => marker.remove()); leavingLabels.current.clear();
      markEntries.current.forEach(marker => marker.remove()); markEntries.current.clear();
      theaterPinEntries.current.forEach(marker => marker.remove()); theaterPinEntries.current.clear();
      observer.disconnect(); map.remove(); mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const token = ++placeUpdate.current;
    const features: FeatureCollection<Point> = { type: 'FeatureCollection', features: places.map(place => ({ type: 'Feature', properties: { id: place.id, name: place.name }, geometry: { type: 'Point', coordinates: [place.longitude, place.latitude] } })) };
    void ensureGlyphs(places.map(place => place.name).join('')).then(() => {
      if (token === placeUpdate.current && mapRef.current === map) void (map.getSource('places') as GeoJSONSource).setData(features);
    });
  }, [places, ready]);

  const highlightKey = theater?.highlightPolities.map(item => `${item.objectId}:${item.role}:${item.colorOverride || ''}`).join('|') || '';
  const dimOthersKey = Boolean(theater?.dimOtherPolities);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const token = ++territoryUpdate.current;
    const stale = () => token !== territoryUpdate.current || mapRef.current !== map;
    cancelAnimationFrame(fade.current.frame);
    const hlMap = new globalThis.Map((theater?.highlightPolities || []).map(item => [item.objectId, item]));
    const fills: FeatureCollection = {
      type: 'FeatureCollection',
      features: territories.map(territory => {
        const properties = { ...territory.properties };
        delete properties.borderGeometry;
        const hl = hlMap.get(territory.properties.entityId);
        return {
          ...territory,
          properties: {
            ...properties,
            color: hl?.colorOverride || properties.color,
            highlightRole: hl ? hl.role : hlMap.size > 0 ? 'none' : 'ally',
          },
        };
      }),
    };
    const borders: FeatureCollection = {
      type: 'FeatureCollection',
      features: territories.map(territory => {
        const hl = hlMap.get(territory.properties.entityId);
        return {
          type: 'Feature',
          properties: {
            id: territory.properties.id,
            kind: territory.properties.kind,
            color: hl?.colorOverride || territory.properties.color,
            highlightRole: hl ? hl.role : hlMap.size > 0 ? 'none' : 'ally',
          },
          geometry: territory.properties.borderGeometry || territory.geometry,
        };
      }),
    };
    const previous = shownFrame.current;
    const duration = previous && latest.current.showTerritories ? motionMs('--dur-dissolve') : 0;
    // 先把上一帧交给残影图层，再换主图层的数据，换的过程中画面不空。
    const handOver = previous && duration ? Promise.all([
      (map.getSource('ghost-territories') as GeoJSONSource).setData(previous.fills),
      (map.getSource('ghost-territory-borders') as GeoJSONSource).setData(previous.borders),
    ]).then(() => whenTilesReady(map, ['ghost-territories', 'ghost-territory-borders'])).then(() => { if (!stale()) paintTerritories(0); }) : Promise.resolve();
    void handOver.then(() => stale() ? undefined : Promise.all([
      (map.getSource('territories') as GeoJSONSource).setData(fills),
      (map.getSource('territory-borders') as GeoJSONSource).setData(borders),
    ]).then(() => duration ? whenTilesReady(map, ['territories', 'territory-borders']) : undefined).then(() => {
      if (stale()) return;
      shownFrame.current = { fills, borders };
      loadedTerritories.current = territories;
      placeLabels(map, territories, duration);
      if (!duration) { paintTerritories(1); return; }
      const start = performance.now();
      const step = (now: number) => {
        if (stale()) return;
        const progress = Math.min(1, (now - start) / duration);
        paintTerritories(easeInOut(progress));
        if (progress < 1) { fade.current.frame = requestAnimationFrame(step); return; }
        void (map.getSource('ghost-territories') as GeoJSONSource).setData(emptyCollection);
        void (map.getSource('ghost-territory-borders') as GeoJSONSource).setData(emptyCollection);
      };
      fade.current.frame = requestAnimationFrame(step);
    })).catch(error => {
      if (token !== territoryUpdate.current) return;
      console.error('疆域数据更新失败', error);
      setFailure(true);
    });
  }, [territories, ready, highlightKey, dimOthersKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const token = ++divisionUpdate.current;
    loadedDivisions.current = null;
    setRenderedDivisions(null);
    for (const layer of divisionVisibleLayers) map.setLayoutProperty(layer, 'visibility', 'none');
    const names: FeatureCollection<Point> = {
      type: 'FeatureCollection',
      features: divisions.map(division => {
        const item = division.properties;
        const [west, south, east, north] = item.bbox;
        return { type: 'Feature', properties: { id: item.id, name: item.name, level: item.level, labelPriority: -Math.abs((east - west) * (north - south)) }, geometry: { type: 'Point', coordinates: item.labelPoint } };
      }),
    };
    void ensureGlyphs(divisions.map(division => division.properties.name).join('')).then(() => {
      if (token !== divisionUpdate.current || mapRef.current !== map) return;
      return Promise.all([
        (map.getSource('divisions') as GeoJSONSource).setData({ type: 'FeatureCollection', features: divisions }),
        (map.getSource('division-names') as GeoJSONSource).setData(names),
      ]).then(() => {
        if (token === divisionUpdate.current && mapRef.current === map) {
          loadedDivisions.current = divisions;
          setRenderedDivisions(divisions);
        }
      });
    }).catch(error => {
      if (token !== divisionUpdate.current) return;
      console.error('内部区划数据更新失败', error);
      setFailure(true);
    });
  }, [divisions, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const drawn = showDivisions && renderedDivisions === divisions;
    map.setFilter('division-selected-fill', ['==', ['get', 'id'], selectedDivision]);
    map.setFilter('division-selected-edge', ['==', ['get', 'id'], selectedDivision]);
    for (const layer of divisionVisibleLayers) map.setLayoutProperty(layer, 'visibility', drawn ? 'visible' : 'none');
    detailed.current = drawn && hasVisibleDivisions;
    paintTerritories(fade.current.progress);
  }, [selectedDivision, showDivisions, hasVisibleDivisions, renderedDivisions, divisions, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter('selected-halo', ['==', ['get', 'id'], selected]);
    map.setFilter('selected-point', ['==', ['get', 'id'], selected]);
    map.setFilter('territory-selected-glow', ['==', ['get', 'id'], selectedTerritory]);
    map.setFilter('territory-selected-edge', ['==', ['get', 'id'], selectedTerritory]);
    for (const layer of ['place-points', 'place-labels', 'selected-halo', 'selected-point']) map.setLayoutProperty(layer, 'visibility', showPlaces ? 'visible' : 'none');
    for (const layer of territoryVisibleLayers) map.setLayoutProperty(layer, 'visibility', showTerritories ? 'visible' : 'none');
    layoutLabels();
  }, [selected, selectedTerritory, showPlaces, showTerritories, theater?.pins, theater?.showPins, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const [west, south, east, north] = regionBounds;
    const mercatorY = (latitude: number) => (1 - Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360)) / Math.PI) / 2;
    const width = map.getContainer().clientWidth;
    const height = map.getContainer().clientHeight;
    const minimumZoom = Math.max(2, Math.log2(width / (512 * (east - west) / 360)), Math.log2(height / (512 * (mercatorY(south) - mercatorY(north)))));
    stoppingCamera.current = true;
    try {
      map.stop();
      map.setMinZoom(Math.ceil(minimumZoom * 100) / 100);
      map.setMaxBounds([[west, south], [east, north]]);
    } finally {
      stoppingCamera.current = false;
    }
    if (latest.current.theater) return;
    const center = map.getCenter();
    latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(map.getZoom().toFixed(2)) });
  }, [ready, regionBounds, viewportRevision]);

  useLayoutEffect(() => {
    const map = mapRef.current;
    const returning = wasInTheater.current;
    wasInTheater.current = Boolean(theater);
    if (!map || theater) return;
    if (returning) {
      // 先恢复入场坐标，避免书口重新占位时的 resize 把剧场镜头写回网址。
      map.jumpTo({ center: [camera.lng, camera.lat], zoom: camera.zoom }, { atlasCamera: true });
      return;
    }
    const center = map.getCenter();
    if (Math.abs(center.lng - camera.lng) > 0.001 || Math.abs(center.lat - camera.lat) > 0.001 || Math.abs(map.getZoom() - camera.zoom) > 0.02) {
      stoppingCamera.current = true;
      map.stop();
      stoppingCamera.current = false;
      map.easeTo({ center: [camera.lng, camera.lat], zoom: camera.zoom, duration: motionMs('--dur-camera') }, { atlasCamera: true });
    }
  }, [camera.lng, camera.lat, camera.zoom, Boolean(theater)]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focusRequest || latest.current.theater) return;
    const point = focusRequest.point;
    const pointZoom = Math.max(map.getZoom(), focusRequest.zoom || 6);
    if (point && !focusRequest.fitVisibleMap) {
      latest.current.onCamera({ lng: point[0], lat: point[1], zoom: pointZoom });
      return;
    }
    const bounds = focusRequest.bounds ?? (point ? [...point, ...point] : null);
    if (!bounds) return;
    const [west, south, east, north] = bounds;
    let padding = latest.current.padding;
    if (point && map.getContainer().clientWidth >= 900) {
      // 节点的卷宗可能还在取数，先给即将展开的卷宗留出位置。
      padding = { ...padding, right: Math.max(padding.right, FOLIO + 48) };
    }
    const target = map.cameraForBounds([[west, south], [east, north]], { padding, maxZoom: point ? pointZoom : focusRequest.maximumZoom || 6 });
    if (!target || target.center === undefined || target.zoom === undefined) return;
    const center = LngLat.convert(target.center);
    latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(Math.max(map.getMinZoom(), target.zoom).toFixed(2)) });
  }, [focusRequest, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    // 已在图上的印记原地更新，只有新出现的才“钤”一下（动画写在样式里，元素插入时播放）。
    const next = new globalThis.Map<string, Marker>();
    for (const mark of props.marks) {
      let marker = markEntries.current.get(mark.key);
      if (!marker) {
        const element = document.createElement('button');
        element.type = 'button';
        element.classList.add('map-mark');
        const seal = document.createElement('span');
        seal.className = 'map-mark-seal';
        const name = document.createElement('span');
        name.className = 'map-mark-name';
        element.append(seal, name);
        element.addEventListener('click', event => { event.stopPropagation(); latest.current.onSelectObject(element.dataset.objectId || ''); });
        marker = new Marker({ element, anchor: 'left', offset: [-11, 0] }).setLngLat(mark.lngLat).addTo(map);
      }
      const element = marker.getElement();
      // MapLibre 在同一元素上维护定位类，更新印记样式时要保留它们。
      for (const kind of ['event', 'trace', 'culture']) element.classList.toggle(`is-${kind}`, mark.kind === kind);
      element.classList.toggle('is-approx', mark.approximate);
      element.classList.toggle('is-faint', Boolean(mark.faint));
      element.classList.toggle('is-selected', mark.selected);
      element.title = [mark.label, mark.note, mark.approximate ? '近似点位' : ''].filter(Boolean).join(' · ');
      element.dataset.objectId = mark.objectId;
      element.querySelector('.map-mark-seal')!.textContent = mark.kind === 'trace' ? String(mark.order ?? '') : mark.kind === 'culture' ? mark.seal || '物' : '事';
      element.querySelector('.map-mark-name')!.textContent = mark.kind === 'trace' && mark.note ? `${mark.label} ${mark.note}` : mark.label;
      marker.setLngLat(mark.lngLat);
      next.set(mark.key, marker);
    }
    markEntries.current.forEach((marker, key) => { if (!next.has(key)) marker.remove(); });
    markEntries.current = next;
    layoutMarks();
  }, [props.marks, ready]);

  useEffect(() => {
    const callback = theater?.onRedrawReady;
    callback?.(() => {
      scrubCamera.current?.();
      drawInk.current?.();
    });
    return () => callback?.(null);
  }, [theater?.onRedrawReady, ready]);

  useEffect(() => { drawInk.current?.(); }, [theater?.routes, theater?.echoRoutes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handlers = [map.scrollZoom, map.dragPan, map.doubleClickZoom, map.boxZoom, map.keyboard, map.touchZoomRotate];
    if (theater?.interactive === false) handlers.forEach(handler => handler.disable());
    else handlers.forEach(handler => handler.enable());
    if (theater?.interactive) map.stop();
  }, [theater?.interactive, ready]);

  const pad = theater?.cameraPadding;
  useLayoutEffect(() => {
    const map = mapRef.current;
    const shot = latest.current.theater?.camera;
    if (!map || !ready || !shot || (!shot.bounds && !shot.center) ||
      !map.getContainer().clientWidth || !map.getContainer().clientHeight) return;
    const target = shot.bounds
      ? map.cameraForBounds(shot.bounds, { padding: latest.current.theater?.cameraPadding, maxZoom: shot.maxZoom ?? map.getMaxZoom() })
      : shot;
    if (!target?.center || target.zoom == null) return;
    const center = LngLat.convert(target.center);
    const zoom = Math.max(map.getMinZoom(), target.zoom);
    if (latest.current.theater?.interactive) {
      if (latest.current.theater.continuous) map.jumpTo({ center, zoom }, { atlasCamera: true });
      return;
    }
    if (latest.current.theater?.continuous) {
      // 只在读者滚动时调整镜头。地图自身的 render 和 move 只重投影墨迹。
      const frames = shot.travel?.flatMap(({ at, bounds }) => {
        const frame = map.cameraForBounds(bounds, { padding: pad, maxZoom: shot.maxZoom ?? 7.7 });
        return frame?.center && frame.zoom != null ? [{ at, center: LngLat.convert(frame.center), zoom: frame.zoom }] : [];
      });
      const spec = latest.current.theater.startCamera;
      const start = spec?.bounds
        ? map.cameraForBounds(spec.bounds, { padding: pad, maxZoom: spec.maxZoom ?? map.getMaxZoom() })
        : spec;
      const from = start?.center ? LngLat.convert(start.center) : center;
      const z = Math.max(map.getMinZoom(), start?.zoom ?? zoom);
      const path = frames?.length ? frames : [{ at: 0, center: from, zoom: z }];
      const end = path.at(-1)!;
      if (end.at < 1) path.push(end.at > .8 ? { ...end, at: 1 } : { at: 1, center, zoom });
      let last = -1;
      const follow = () => {
        const progress = latest.current.theater?.routeProgressRef.current ?? 0;
        const at = reducedMotion() ? -2 : progress;
        if (last === at) return;
        last = at;
        if (at < 0) { map.jumpTo({ center, zoom }, { atlasCamera: true }); return; }
        const next = path.findIndex((frame, i) => i > 0 && frame.at >= at);
        const a = path[next - 1], b = path[next];
        const u = (at - a.at) / (b.at - a.at);
        const p = u * u * (3 - 2 * u);
        map.jumpTo({ center: [a.center.lng + (b.center.lng - a.center.lng) * p,
          a.center.lat + (b.center.lat - a.center.lat) * p], zoom: a.zoom + (b.zoom - a.zoom) * p }, { atlasCamera: true });
      };
      scrubCamera.current = follow;
      follow();
      return () => { scrubCamera.current = null; };
    }
    const distance = map.project(center).dist(map.project(map.getCenter()));
    const delta = Math.abs(map.getZoom() - zoom);
    if (distance < 1 && delta < 0.01) return;
    const event = { atlasCamera: true };
    if (reducedMotion() || delta > 1.8 || distance > map.getContainer().clientWidth) map.jumpTo({ center, zoom }, event);
    else map.easeTo({ center, zoom, duration: 440, easing: t => 1 - (1 - t) ** 3 }, event);
  }, [theater?.camera, theater?.startCamera, theater?.interactive, pad?.left, pad?.right, pad?.top, pad?.bottom, ready, viewportRevision]);

  /* 以屏幕像素避让，牵引线指回原落点。河阳与洛阳等相近地点在窄屏也能分别点按。 */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const pins = theater?.pins || [];
    const next = new globalThis.Map<string, Marker>();
    for (const pin of pins) {
      let marker = theaterPinEntries.current.get(pin.key);
      if (!marker) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'theater-pin';
        el.addEventListener('click', event => { event.stopPropagation(); latest.current.onSelectObject(pin.objectId); });
        marker = new Marker({ element: el, anchor: 'center' }).setLngLat(pin.lngLat).addTo(map);
      }
      const el = marker.getElement();
      el.dataset.objectId = pin.objectId;
      el.classList.toggle('is-portrait', pin.style === 'portrait');
      el.classList.toggle('is-primary', pin.emphasis === 'primary');
      el.title = [...new Set([pin.label, pin.location, pin.sublabel].filter(Boolean))].join(' · ');
      el.setAttribute('aria-label', el.title);
      const inner = document.createElement('span');
      inner.className = 'theater-pin-inner';
      el.replaceChildren(inner);
      if (pin.style === 'portrait') {
        const img = document.createElement('img');
        img.src = portraitUrl(pin.objectId);
        img.alt = '';
        img.onerror = () => { img.onerror = null; img.src = '/portraits/default.webp'; };
        inner.append(img);
      } else {
        const dot = document.createElement('span');
        dot.className = 'map-mark-seal';
        dot.textContent = pin.style === 'event' ? '事' : '城';
        inner.append(dot);
      }
      const label = document.createElement('span');
      label.className = 'theater-pin-name';
      label.textContent = pin.label;
      if (pin.location && pin.location !== pin.label) {
        const place = document.createElement('small');
        place.textContent = pin.location;
        label.append(place);
      }
      inner.append(label);
      next.set(pin.key, marker);
    }
    theaterPinEntries.current.forEach((marker, key) => { if (!next.has(key)) marker.remove(); });
    theaterPinEntries.current = next;
    const arrange = () => {
      if (theater?.continuous) {
        placeCityLabels(map, next.values());
        return;
      }
      const taken: number[][] = [];
      const { clientWidth: w, clientHeight: h } = map.getContainer();
      const offsets: [number, number][] = [[0, 0], [48, -20], [-48, -20], [52, 20], [-52, 20], [0, -52], [0, 72], [-62, -42], [62, -42], [-90, 0], [90, 0]];
      for (const marker of next.values()) {
        const el = marker.getElement();
        const label = el.querySelector<HTMLElement>('.theater-pin-name')!;
        const { x, y } = map.project(marker.getLngLat());
        const half = Math.max(el.offsetWidth, label.offsetWidth) / 2 + 4;
        const radius = el.offsetHeight / 2 + 4;
        const [dx, dy] = offsets.find(([ox, oy]) => {
          const l = x + ox - half, r = x + ox + half, t = y + oy - radius, b = y + oy + radius + label.offsetHeight;
          if (l < 0 || r > w || t < 0 || b > h || taken.some(([a, b1, c, d]) => r > a && l < c && t < d && b > b1)) return false;
          taken.push([l, t, r, b]);
          return true;
        }) || offsets[0];
        marker.setOffset([dx, dy]);
        el.style.setProperty('--leader-length', Math.hypot(dx, dy) + 'px');
        el.style.setProperty('--leader-angle', Math.atan2(-dy, -dx) + 'rad');
      }
    };
    arrange();
    map.on('moveend', arrange);
    return () => { map.off('moveend', arrange); };
  }, [theater?.pins, theater?.continuous, ready, viewportRevision]);

  useEffect(() => {
    const hidden = theater?.showPins === false;
    for (const marker of theaterPinEntries.current.values()) {
      const button = marker.getElement() as HTMLButtonElement;
      button.classList.toggle('is-hidden', hidden);
      button.disabled = hidden;
      button.setAttribute('aria-hidden', String(hidden));
    }
  }, [theater?.pins, theater?.showPins, ready]);

  return <div className="map-stage">
    <div ref={container} className="map-canvas" aria-label="可缩放和平移的中国及周边历史地图" />
    <canvas ref={inkCanvas} className="theater-canvas" aria-hidden="true" />
    <div className="map-grain" aria-hidden="true" />
    {failure && <div className="map-status" role="status">底图加载遇到问题，请刷新页面重试。</div>}
    {!theater?.hideZoomControls && <div className="map-zoom" aria-label="地图缩放">
      <button type="button" aria-label="放大地图" title="放大" onClick={() => mapRef.current?.zoomIn()}>＋</button>
      <button type="button" aria-label="缩小地图" title="缩小" onClick={() => mapRef.current?.zoomOut()}>−</button>
      {props.onResetHome && <button type="button" className="map-zoom-reset" aria-label="复位全图" title="复位全图" onClick={props.onResetHome}><LocateIcon /></button>}
    </div>}
  </div>;
}
