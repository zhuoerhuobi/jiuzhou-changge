import { useEffect, useRef, useState } from 'react';
import { LngLat, Map, Marker, setWorkerUrl, type GeoJSONSource, type LayerSpecification, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { FeatureCollection, Point } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Camera, HistoricalPlace, RegionBounds } from './atlas';
import type { Territory } from './territories';
import type { Division } from './divisions';
import { labelAnchor, type LabelAnchor } from './lib/polylabel';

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
const territoryVisibleLayers = ['territory-hit', 'territory-fill', 'relation-fill', 'territory-band', 'territory-edge', 'relation-edge', 'territory-selected-glow', 'territory-selected-edge'];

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
  sources: {
    land: { type: 'geojson', data: '/atlas/land.geojson' },
    lakes: { type: 'geojson', data: '/atlas/lakes.geojson' },
    rivers: { type: 'geojson', data: '/atlas/rivers.geojson' },
    relief: { type: 'raster', tiles: ['/atlas/relief/{z}/{x}/{y}.webp'], tileSize: 256, minzoom: 3, maxzoom: 6, bounds: [70, 10, 146, 60] },
    places: { type: 'geojson', data: emptyCollection },
    territories: { type: 'geojson', data: emptyCollection },
    'territory-borders': { type: 'geojson', data: emptyCollection },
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
    { id: 'relation-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'kind'], 'relation'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.06 } },
    { id: 'territory-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'kind'], 'polity'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.13 } },
    { id: 'territory-hit', type: 'fill', source: 'territories', paint: { 'fill-opacity': 0 } },
    { id: 'territory-band', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'kind'], 'polity'], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 6, 7, 12], 'line-blur': ['interpolate', ['linear'], ['zoom'], 3, 5, 7, 10], 'line-opacity': 0.3 } },
    { id: 'territory-edge', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'kind'], 'polity'], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 1, 'line-opacity': 0.7 } },
    { id: 'relation-edge', type: 'line', source: 'territory-borders', filter: ['==', ['get', 'kind'], 'relation'], paint: { 'line-color': ['get', 'color'], 'line-width': 1.2, 'line-opacity': 0.7, 'line-dasharray': [4, 3] } },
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
export interface MapMark { key: string; objectId: string; lngLat: [number, number]; kind: 'event' | 'trace'; label: string; note?: string; order?: number; approximate: boolean; selected: boolean }

export interface FocusRequest { bounds?: [number, number, number, number]; point?: [number, number]; zoom?: number; nonce: number; maximumZoom?: number }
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
  onSelectObject: (objectId: string) => void;
  onVisibleTerritories: (ids: string[]) => void;
  onVisibleDivisions: (ids: string[]) => void;
  onCamera: (camera: Camera) => void;
}

/** 画布字体按需切片加载：先把要用到的字载入，再交给地图绘制，避免首帧落到回退字体。 */
async function ensureGlyphs(text: string) {
  if (!('fonts' in document) || !text) return;
  try { await document.fonts.load(labelFont, text); } catch { /* 回退字体也可读 */ }
}

interface LabelEntry { marker: Marker; element: HTMLButtonElement; territory: Territory; anchor: LabelAnchor }

export function HistoryMap(props: Props) {
  const { places, territories, divisions, selected, selectedTerritory, selectedDivision, camera, regionBounds, showPlaces, showTerritories, showDivisions, hasVisibleDivisions, focusRequest } = props;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const stoppingCamera = useRef(false);
  const territoryUpdate = useRef(0);
  const divisionUpdate = useRef(0);
  const placeUpdate = useRef(0);
  const loadedTerritories = useRef<Territory[] | null>(null);
  const loadedDivisions = useRef<Division[] | null>(null);
  const labels = useRef<LabelEntry[]>([]);
  const markEntries = useRef<Marker[]>([]);
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [renderedTerritories, setRenderedTerritories] = useState<Territory[] | null>(null);
  const [renderedDivisions, setRenderedDivisions] = useState<Division[] | null>(null);
  const [viewportRevision, setViewportRevision] = useState(0);

  function layoutLabels() {
    const map = mapRef.current;
    if (!map) return;
    const visible = latest.current.showTerritories && loadedTerritories.current === latest.current.territories;
    const placed: [number, number, number, number][] = [];
    const sorted = [...labels.current].sort((a, b) => b.anchor.radius - a.anchor.radius);
    const worldSize = 512 * 2 ** map.getZoom();
    for (const entry of sorted) {
      // 字号由最大内切圆决定：窄长的疆域（如列岛）字小，宽阔的疆域字大。
      const radius = entry.anchor.radius * worldSize;
      const glyphs = Math.max(1, [...entry.element.textContent || ''].length);
      const fitted = Math.min(46, radius * 1.5, (radius * 2.4) / (glyphs * 1.1));
      const size = Math.max(13, fitted);
      const point = map.project(entry.anchor.lngLat);
      const half = (size * glyphs * 1.1) / 2 + 4;
      const box: [number, number, number, number] = [point.x - half, point.y - size / 2, point.x + half, point.y + size / 2];
      const overlaps = placed.some(other => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
      const safe = latest.current.padding;
      const canvas = map.getContainer();
      const inside = box[0] > safe.left - 40 && box[2] < canvas.clientWidth - safe.right + 40 && box[1] > safe.top - 30 && box[3] < canvas.clientHeight - safe.bottom + 20;
      const show = visible && fitted >= 13 && inside && !overlaps;
      entry.element.style.fontSize = `${Math.round(size)}px`;
      entry.element.hidden = !show;
      entry.element.classList.toggle('is-selected', entry.territory.properties.id === latest.current.selectedTerritory);
      if (show) placed.push(box);
    }
  }

  useEffect(() => {
    if (!container.current) return;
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
    const territoriesInteractive = () => latest.current.showTerritories && loadedTerritories.current === latest.current.territories;
    const divisionsInteractive = () => latest.current.showDivisions && loadedDivisions.current === latest.current.divisions;
    const reportVisible = () => {
      if (!map.getLayer('territory-hit')) return;
      const ids = territoriesInteractive() ? Array.from(new Set(map.queryRenderedFeatures({ layers: ['territory-hit'] }).map(feature => String(feature.properties.id)))) : [];
      latest.current.onVisibleTerritories(ids);
      const divisionIds = divisionsInteractive() ? Array.from(new Set(map.queryRenderedFeatures({ layers: divisionHitLayers }).map(feature => String(feature.properties.id)))) : [];
      latest.current.onVisibleDivisions(divisionIds);
    };
    let frame = 0;
    const scheduleLabels = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layoutLabels); };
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
      if (stoppingCamera.current || 'atlasCamera' in event) return;
      const center = map.getCenter();
      latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(map.getZoom().toFixed(2)) });
    });
    map.on('click', event => {
      if (latest.current.showPlaces) {
        const place = map.queryRenderedFeatures(event.point, { layers: ['place-points', 'place-labels'] })[0];
        if (place) { latest.current.onSelect(String(place.properties.id)); return; }
      }
      if (divisionsInteractive()) {
        const label = map.queryRenderedFeatures(event.point, { layers: divisionLabelLayers })[0];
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
    const observer = new ResizeObserver(() => { map.resize(); setViewportRevision(value => value + 1); });
    observer.observe(container.current);
    return () => {
      cancelAnimationFrame(frame);
      territoryUpdate.current++; divisionUpdate.current++; placeUpdate.current++;
      loadedTerritories.current = null; loadedDivisions.current = null;
      labels.current.forEach(entry => entry.marker.remove()); labels.current = [];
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const token = ++territoryUpdate.current;
    loadedTerritories.current = null;
    setRenderedTerritories(null);
    for (const layer of territoryVisibleLayers) map.setLayoutProperty(layer, 'visibility', 'none');
    labels.current.forEach(entry => entry.marker.remove());
    labels.current = territories.filter(territory => territory.properties.kind === 'polity').flatMap(territory => {
      const anchor = labelAnchor(territory.geometry);
      if (!anchor) return [];
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'polity-label';
      // 地图上只写简称：括注（如"（平安时代）""（战国）"）用于列表与卷宗区分，不占用疆域空间。
      element.textContent = territory.properties.name.replace(/[（(][^）)]*[）)]/g, '').trim() || territory.properties.name;
      element.title = territory.properties.name;
      element.hidden = true;
      element.addEventListener('click', event => { event.stopPropagation(); latest.current.onSelectTerritory(territory.properties.id); });
      const marker = new Marker({ element, anchor: 'center' }).setLngLat(anchor.lngLat).addTo(map);
      return [{ marker, element, territory, anchor }];
    });
    const fills: FeatureCollection = {
      type: 'FeatureCollection',
      features: territories.map(territory => {
        const properties = { ...territory.properties };
        delete properties.borderGeometry;
        return { ...territory, properties };
      }),
    };
    const borders: FeatureCollection = {
      type: 'FeatureCollection',
      features: territories.map(territory => ({ type: 'Feature', properties: { id: territory.properties.id, kind: territory.properties.kind, color: territory.properties.color }, geometry: territory.properties.borderGeometry || territory.geometry })),
    };
    void Promise.all([
      (map.getSource('territories') as GeoJSONSource).setData(fills),
      (map.getSource('territory-borders') as GeoJSONSource).setData(borders),
    ]).then(() => {
      if (token === territoryUpdate.current && mapRef.current === map) {
        loadedTerritories.current = territories;
        setRenderedTerritories(territories);
      }
    }).catch(error => {
      if (token !== territoryUpdate.current) return;
      console.error('疆域数据更新失败', error);
      setFailure(true);
    });
  }, [territories, ready]);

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
    const detailed = drawn && hasVisibleDivisions;
    map.setPaintProperty('territory-fill', 'fill-opacity', detailed ? ['interpolate', ['linear'], ['zoom'], 4.5, 0.13, 6, 0.06, 8, 0.03] : 0.13);
    map.setPaintProperty('territory-band', 'line-opacity', detailed ? ['interpolate', ['linear'], ['zoom'], 4.5, 0.3, 6, 0.12, 8, 0.05] : 0.3);
  }, [selectedDivision, showDivisions, hasVisibleDivisions, renderedDivisions, divisions, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter('selected-halo', ['==', ['get', 'id'], selected]);
    map.setFilter('selected-point', ['==', ['get', 'id'], selected]);
    map.setFilter('territory-selected-glow', ['==', ['get', 'id'], selectedTerritory]);
    map.setFilter('territory-selected-edge', ['==', ['get', 'id'], selectedTerritory]);
    for (const layer of ['place-points', 'place-labels', 'selected-halo', 'selected-point']) map.setLayoutProperty(layer, 'visibility', showPlaces ? 'visible' : 'none');
    for (const layer of territoryVisibleLayers) map.setLayoutProperty(layer, 'visibility', showTerritories && renderedTerritories === territories ? 'visible' : 'none');
    layoutLabels();
  }, [selected, selectedTerritory, showPlaces, showTerritories, ready, renderedTerritories, territories]);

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
    const center = map.getCenter();
    latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(map.getZoom().toFixed(2)) });
  }, [ready, regionBounds, viewportRevision]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    if (Math.abs(center.lng - camera.lng) > 0.001 || Math.abs(center.lat - camera.lat) > 0.001 || Math.abs(map.getZoom() - camera.zoom) > 0.02) {
      stoppingCamera.current = true;
      map.stop();
      stoppingCamera.current = false;
      map.easeTo({ center: [camera.lng, camera.lat], zoom: camera.zoom, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700 }, { atlasCamera: true });
    }
  }, [camera]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focusRequest) return;
    const padding = latest.current.padding;
    if (focusRequest.point) {
      latest.current.onCamera({ lng: focusRequest.point[0], lat: focusRequest.point[1], zoom: Math.max(map.getZoom(), focusRequest.zoom || 6) });
      return;
    }
    if (!focusRequest.bounds) return;
    const [west, south, east, north] = focusRequest.bounds;
    const target = map.cameraForBounds([[west, south], [east, north]], { padding, maxZoom: focusRequest.maximumZoom || 6 });
    if (!target || target.center === undefined || target.zoom === undefined) return;
    const center = LngLat.convert(target.center);
    latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(Math.max(map.getMinZoom(), target.zoom).toFixed(2)) });
  }, [focusRequest, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markEntries.current.forEach(marker => marker.remove());
    markEntries.current = props.marks.map(mark => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `map-mark is-${mark.kind}${mark.approximate ? ' is-approx' : ''}${mark.selected ? ' is-selected' : ''}`;
      element.title = [mark.label, mark.note, mark.approximate ? '近似点位' : ''].filter(Boolean).join(' · ');
      const seal = document.createElement('span');
      seal.className = 'map-mark-seal';
      seal.textContent = mark.kind === 'trace' ? String(mark.order ?? '') : '事';
      const name = document.createElement('span');
      name.className = 'map-mark-name';
      name.textContent = mark.kind === 'trace' && mark.note ? `${mark.label} ${mark.note}` : mark.label;
      element.append(seal, name);
      element.addEventListener('click', event => { event.stopPropagation(); latest.current.onSelectObject(mark.objectId); });
      return new Marker({ element, anchor: 'left', offset: [-11, 0] }).setLngLat(mark.lngLat).addTo(map);
    });
    return () => { markEntries.current.forEach(marker => marker.remove()); markEntries.current = []; };
  }, [props.marks, ready]);

  return <div className="map-stage">
    <div ref={container} className="map-canvas" aria-label="可缩放和平移的中国及周边历史地图" />
    <div className="map-grain" aria-hidden="true" />
    {failure && <div className="map-status" role="status">底图加载遇到问题，请刷新页面重试。</div>}
    <div className="map-zoom" aria-label="地图缩放">
      <button type="button" aria-label="放大地图" title="放大" onClick={() => mapRef.current?.zoomIn()}>＋</button>
      <button type="button" aria-label="缩小地图" title="缩小" onClick={() => mapRef.current?.zoomOut()}>−</button>
    </div>
  </div>;
}
