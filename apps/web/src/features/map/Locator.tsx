import { useEffect, useRef } from 'react';
import { LngLatBounds, Map, Marker, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import type { Geometry } from 'geojson';
import { ExpandIcon } from '@/ui/marks';

/** 定位小图要标的位置：若干点，或一片范围（可带轮廓）。 */
export interface Spot { points?: [number, number][]; bounds?: [number, number, number, number]; shape?: Geometry }

const empty = { type: 'FeatureCollection' as const, features: [] };
const zhu = '#b73a2a';
/* 与主图同一套纸色与水色，只画海陆、湖泊与大河 */
const style: StyleSpecification = {
  version: 8,
  sources: {
    land: { type: 'geojson', data: '/atlas/land.geojson' },
    lakes: { type: 'geojson', data: '/atlas/lakes.geojson' },
    rivers: { type: 'geojson', data: '/atlas/rivers.geojson' },
    shape: { type: 'geojson', data: empty },
  },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': '#bcd3c8' } },
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#eee4cd' } },
    { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': '#bcd3c8' } },
    { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#5c756f', 'line-width': 0.6, 'line-opacity': 0.6 } },
    { id: 'rivers', type: 'line', source: 'rivers', filter: ['<=', ['coalesce', ['get', 'scalerank'], 9], 4], paint: { 'line-color': '#78a09e', 'line-width': 0.9, 'line-opacity': 0.9 } },
    { id: 'shape-fill', type: 'fill', source: 'shape', paint: { 'fill-color': zhu, 'fill-opacity': 0.14 } },
    { id: 'shape-edge', type: 'line', source: 'shape', paint: { 'line-color': zhu, 'line-width': 1.2 } },
  ],
};

/**
 * 定位小图：对开时地图被书页盖住，卷宗里放这一幅，只回答“在哪里”。
 * 只画海陆、河流与焦点的位置，不画疆域与年份；点它回到地图。
 */
export function Locator({ spot, onOpen }: { spot: Spot; onOpen: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const markers = useRef<Marker[]>([]);
  const latest = useRef(spot);
  latest.current = spot;

  function draw(map: Map, target: Spot) {
    markers.current.forEach(marker => marker.remove());
    markers.current = (target.points || []).map(point => {
      const element = document.createElement('span');
      element.className = 'locator-dot';
      return new Marker({ element }).setLngLat(point).addTo(map);
    });
    (map.getSource('shape') as GeoJSONSource | undefined)?.setData(target.shape ? { type: 'Feature', properties: {}, geometry: target.shape } : empty);
    const points = target.points || [];
    if (target.bounds) {
      const [west, south, east, north] = target.bounds;
      map.fitBounds([[west, south], [east, north]], { padding: 22, maxZoom: 4.4, duration: 0 });
    } else if (points.length === 1) map.jumpTo({ center: points[0], zoom: 3.3 });
    else if (points.length > 1) {
      const box = points.reduce((bounds, point) => bounds.extend(point), new LngLatBounds(points[0], points[0]));
      map.fitBounds(box, { padding: 34, maxZoom: 4.2, duration: 0 });
    }
  }

  useEffect(() => {
    if (!container.current) return;
    let map: Map;
    try {
      map = new Map({ container: container.current, style, center: [108, 34], zoom: 3, interactive: false, attributionControl: false, renderWorldCopies: false });
    } catch { return; }
    mapRef.current = map;
    map.on('load', () => draw(map, latest.current));
    return () => { markers.current.forEach(marker => marker.remove()); markers.current = []; map.remove(); mapRef.current = null; };
  }, []);

  /* 位置没变就不重画；轮廓跟着范围走，不必逐点比较 */
  const key = JSON.stringify([spot.points, spot.bounds]);
  useEffect(() => {
    const map = mapRef.current;
    if (map?.isStyleLoaded()) draw(map, latest.current);
  }, [key]);

  return <div className="locator">
    <div ref={container} className="locator-canvas" aria-hidden="true" />
    <button type="button" onClick={onOpen} aria-label="回到地图" title="回到地图"><ExpandIcon /></button>
  </div>;
}
