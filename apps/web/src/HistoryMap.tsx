import { useEffect, useRef, useState } from 'react';
import { LngLat, Map, ScaleControl, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { FeatureCollection, LineString, Point } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Camera, HistoricalPlace } from './atlas';
import type { Territory } from './territories';

setWorkerUrl(workerUrl);

function graticule(): FeatureCollection<LineString> {
  const features: FeatureCollection<LineString>['features'] = [];
  for (let lng = -180; lng <= 180; lng += 10) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[lng, -80], [lng, 80]] } });
  for (let lat = -70; lat <= 70; lat += 10) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[-180, lat], [180, lat]] } });
  return { type: 'FeatureCollection', features };
}

const emptyCollection: FeatureCollection = { type: 'FeatureCollection', features: [] };
const fonts = ['sans-serif'];
const mapStyle: StyleSpecification = {
  version: 8,
  sources: {
    land: { type: 'geojson', data: '/atlas/land.geojson' },
    lakes: { type: 'geojson', data: '/atlas/lakes.geojson' },
    rivers: { type: 'geojson', data: '/atlas/rivers.geojson' },
    grid: { type: 'geojson', data: graticule() },
    places: { type: 'geojson', data: emptyCollection },
    territories: { type: 'geojson', data: emptyCollection },
    'territory-names': { type: 'geojson', data: emptyCollection },
  },
  layers: [
    { id: 'ocean', type: 'background', paint: { 'background-color': '#102730' } },
    { id: 'land-fill', type: 'fill', source: 'land', paint: { 'fill-color': '#28413f' } },
    { id: 'relation-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'kind'], 'relation'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.13 } },
    { id: 'territory-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'kind'], 'polity'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.49 } },
    { id: 'territory-hit', type: 'fill', source: 'territories', paint: { 'fill-opacity': 0 } },
    { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#6d8c7e', 'line-width': 0.8, 'line-opacity': 0.5 } },
    { id: 'grid-lines', type: 'line', source: 'grid', paint: { 'line-color': '#a7b2a0', 'line-opacity': 0.1, 'line-width': 0.7, 'line-dasharray': [3, 4] } },
    { id: 'lakes-fill', type: 'fill', source: 'lakes', paint: { 'fill-color': '#17363e', 'fill-opacity': 0.78 } },
    { id: 'river-lines', type: 'line', source: 'rivers', paint: { 'line-color': '#8cae9c', 'line-opacity': 0.52, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.35, 6, 1.5, 10, 2] } },
    { id: 'territory-edge-shadow', type: 'line', source: 'territories', filter: ['==', ['get', 'kind'], 'polity'], paint: { 'line-color': '#142e31', 'line-width': 2.4, 'line-opacity': 0.7 } },
    { id: 'territory-edge', type: 'line', source: 'territories', filter: ['==', ['get', 'kind'], 'polity'], paint: { 'line-color': ['get', 'color'], 'line-width': 1.05, 'line-opacity': 0.94 } },
    { id: 'relation-edge', type: 'line', source: 'territories', filter: ['==', ['get', 'kind'], 'relation'], paint: { 'line-color': ['get', 'color'], 'line-width': 1.5, 'line-opacity': 0.8, 'line-dasharray': [4, 3] } },
    { id: 'territory-selected-fill', type: 'fill', source: 'territories', filter: ['==', ['get', 'id'], ''], paint: { 'fill-color': '#fff0cf', 'fill-opacity': 0.12 } },
    { id: 'territory-selected-edge', type: 'line', source: 'territories', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#ffe2ab', 'line-width': 2.7 } },
    { id: 'place-halo', type: 'circle', source: 'places', paint: { 'circle-radius': 5, 'circle-color': '#e7b879', 'circle-opacity': 0.12 } },
    { id: 'place-points', type: 'circle', source: 'places', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 1.8, 5, 3, 8, 4.5], 'circle-color': '#efbd78', 'circle-stroke-color': '#142b30', 'circle-stroke-width': 1 } },
    { id: 'territory-labels', type: 'symbol', source: 'territory-names', layout: { 'text-field': ['get', 'name'], 'text-font': fonts, 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 3, 14, 5, 19, 8, 24], 'text-letter-spacing': 0.08, 'text-max-width': 10, 'text-padding': 3, 'text-allow-overlap': false, 'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.45, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'labelPriority'] }, paint: { 'text-color': '#f2eedb', 'text-halo-color': '#233b38', 'text-halo-width': 1.8 } },
    { id: 'place-labels', type: 'symbol', source: 'places', minzoom: 4.3, layout: { 'text-field': ['get', 'name'], 'text-font': fonts, 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 8, 13], 'text-offset': [0, 0.85], 'text-anchor': 'top', 'text-padding': 4, 'text-max-width': 8 }, paint: { 'text-color': '#d7dccc', 'text-halo-color': '#203733', 'text-halo-width': 1.3 } },
    { id: 'selected-halo', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': 13, 'circle-color': '#efbd78', 'circle-opacity': 0.17, 'circle-stroke-color': '#f0c38b', 'circle-stroke-width': 1 } },
    { id: 'selected-point', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': 5, 'circle-color': '#fff0d8', 'circle-stroke-color': '#cc975b', 'circle-stroke-width': 2 } },
  ],
};

export interface FocusRequest { bounds: [number, number, number, number]; nonce: number }
interface Props {
  places: HistoricalPlace[];
  territories: Territory[];
  selected: string;
  selectedTerritory: string;
  camera: Camera;
  showPlaces: boolean;
  showTerritories: boolean;
  focusRequest: FocusRequest | null;
  onSelect: (id: string) => void;
  onSelectTerritory: (id: string) => void;
  onVisibleTerritories: (ids: string[]) => void;
  onCamera: (camera: Camera) => void;
}

export function HistoryMap(props: Props) {
  const { places, territories, selected, selectedTerritory, camera, showPlaces, showTerritories, focusRequest } = props;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const stoppingCamera = useRef(false);
  const territoryUpdate = useRef(0);
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [renderedTerritories, setRenderedTerritories] = useState<Territory[] | null>(null);

  useEffect(() => {
    if (!container.current) return;
    setReady(false);
    setFailure(false);
    let map: Map;
    try {
      map = new Map({ container: container.current, style: mapStyle, center: [latest.current.camera.lng, latest.current.camera.lat], zoom: latest.current.camera.zoom, minZoom: 1, maxZoom: 10, renderWorldCopies: false, attributionControl: false, dragRotate: false, pitchWithRotate: false, canvasContextAttributes: { antialias: true } });
    } catch (error) {
      console.error('历史地图初始化失败', error);
      setFailure(true);
      return;
    }
    mapRef.current = map;
    map.addControl(new ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');
    const reportVisible = () => {
      if (!map.getLayer('territory-hit')) return;
      const ids = Array.from(new Set(map.queryRenderedFeatures({ layers: ['territory-hit'] }).map(feature => String(feature.properties.id))));
      latest.current.onVisibleTerritories(ids);
    };
    map.on('load', () => setReady(true));
    map.on('idle', reportVisible);
    map.on('error', event => { console.error('历史地图加载失败', event.error); setFailure(true); });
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
      if (!latest.current.showTerritories) return;
      const label = map.queryRenderedFeatures(event.point, { layers: ['territory-labels'] })[0];
      const hits = map.queryRenderedFeatures(event.point, { layers: ['territory-hit'] });
      const territory = label || hits.find(feature => feature.properties.kind === 'polity') || hits[0];
      if (territory) latest.current.onSelectTerritory(String(territory.properties.id));
    });
    map.on('mousemove', event => {
      const layers = [
        ...(latest.current.showTerritories ? ['territory-hit'] : []),
        ...(latest.current.showPlaces ? ['place-points', 'place-labels'] : []),
      ];
      map.getCanvas().style.cursor = layers.length && map.queryRenderedFeatures(event.point, { layers }).length ? 'pointer' : '';
    });
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container.current);
    return () => { territoryUpdate.current++; observer.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const features: FeatureCollection<Point> = { type: 'FeatureCollection', features: places.map(place => ({ type: 'Feature', properties: { id: place.id, name: place.name }, geometry: { type: 'Point', coordinates: [place.longitude, place.latitude] } })) };
    (map.getSource('places') as GeoJSONSource).setData(features);
  }, [places, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const token = ++territoryUpdate.current;
    setRenderedTerritories(null);
    for (const layer of ['relation-fill', 'territory-fill', 'territory-edge-shadow', 'territory-edge', 'relation-edge', 'territory-selected-fill', 'territory-selected-edge', 'territory-labels']) {
      map.setLayoutProperty(layer, 'visibility', 'none');
    }
    const labels: FeatureCollection<Point> = {
      type: 'FeatureCollection',
      features: territories.map(territory => {
        const [west, south, east, north] = territory.properties.bbox;
        const area = Math.abs((east - west) * (north - south));
        return {
          type: 'Feature',
          properties: { ...territory.properties, labelPriority: (territory.properties.kind === 'relation' ? 100000 : 0) - area },
          geometry: { type: 'Point', coordinates: territory.properties.labelPoint },
        };
      }),
    };
    void Promise.all([
      (map.getSource('territories') as GeoJSONSource).setData({ type: 'FeatureCollection', features: territories }),
      (map.getSource('territory-names') as GeoJSONSource).setData(labels),
    ]).then(() => {
      if (token === territoryUpdate.current && mapRef.current === map) setRenderedTerritories(territories);
    }).catch(error => {
      if (token !== territoryUpdate.current) return;
      console.error('疆域数据更新失败', error);
      setFailure(true);
    });
  }, [territories, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter('selected-halo', ['==', ['get', 'id'], selected]);
    map.setFilter('selected-point', ['==', ['get', 'id'], selected]);
    map.setFilter('territory-selected-fill', ['==', ['get', 'id'], selectedTerritory]);
    map.setFilter('territory-selected-edge', ['==', ['get', 'id'], selectedTerritory]);
    for (const layer of ['place-halo', 'place-points', 'place-labels', 'selected-halo', 'selected-point']) {
      map.setLayoutProperty(layer, 'visibility', showPlaces ? 'visible' : 'none');
    }
    for (const layer of ['relation-fill', 'territory-fill', 'territory-edge-shadow', 'territory-edge', 'relation-edge', 'territory-selected-fill', 'territory-selected-edge', 'territory-labels']) {
      map.setLayoutProperty(layer, 'visibility', showTerritories && renderedTerritories === territories ? 'visible' : 'none');
    }
  }, [selected, selectedTerritory, showPlaces, showTerritories, ready, renderedTerritories, territories]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    if (Math.abs(center.lng - camera.lng) > 0.001 || Math.abs(center.lat - camera.lat) > 0.001 || Math.abs(map.getZoom() - camera.zoom) > 0.02) {
      stoppingCamera.current = true;
      map.stop();
      stoppingCamera.current = false;
      map.easeTo({ center: [camera.lng, camera.lat], zoom: camera.zoom, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650 }, { atlasCamera: true });
    }
  }, [camera]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focusRequest) return;
    const [west, south, east, north] = focusRequest.bounds;
    const mobile = window.innerWidth <= 760;
    const target = map.cameraForBounds([[west, south], [east, north]], {
      padding: mobile ? { left: 28, right: 28, top: 150, bottom: 210 } : { left: 330, right: 300, top: 115, bottom: 200 },
      maxZoom: 6,
    });
    if (!target || target.center === undefined || target.zoom === undefined) return;
    const center = LngLat.convert(target.center);
    latest.current.onCamera({ lng: Number(center.lng.toFixed(4)), lat: Number(center.lat.toFixed(4)), zoom: Number(Math.max(1, target.zoom).toFixed(2)) });
  }, [focusRequest, ready]);

  return <div className="map-stage">
    <div ref={container} className="map-canvas" aria-label="可缩放和平移的历史疆域地图" />
    {failure && <div className="map-status" role="status">底图加载遇到问题，请刷新页面重试。</div>}
    <div className="map-tools" aria-label="地图工具">
      <button type="button" aria-label="放大地图" title="放大" onClick={() => mapRef.current?.zoomIn()}>＋</button>
      <button type="button" aria-label="缩小地图" title="缩小" onClick={() => mapRef.current?.zoomOut()}>−</button>
    </div>
  </div>;
}
