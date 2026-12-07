import { covers, type ExhibitionScene, type ExhibitionView, type HighlightPolity, type MapScene } from '@/lib/knowledge';
import type { MapTheaterPin, MapTheaterRoute } from '@/features/map/HistoryMap';

export interface SceneCamera {
  key: string;
  bounds?: [number, number, number, number];
  center?: [number, number];
  zoom?: number;
  maxZoom?: number;
}

export interface SceneBeatMeta {
  index: number;
  scene: ExhibitionScene;
  act: string;
  displayYear: number;
  mapYear: number;
  camera: SceneCamera;
  veil: { opacity: number; blur: number };
  routes: MapTheaterRoute[];
  echoRoutes: MapTheaterRoute[];
  pins: MapTheaterPin[];
  highlightPolities: HighlightPolity[];
  dimOtherPolities: boolean;
  autoPlayMs: number;
}

const paper = {
  cover: { opacity: 0.62, blur: 1.5 }, map: { opacity: 0, blur: 0 },
  portraits: { opacity: 0.56, blur: 2 }, desk: { opacity: 0.76, blur: 3 },
  split: { opacity: 0.72, blur: 2.5 }, coda: { opacity: 0.80, blur: 3 },
};
const dwell = { cover: 2800, map: 5800, portraits: 6200, desk: 7800, split: 6800, coda: 0 };

function scriptedCamera(scene: MapScene): SceneCamera {
  const { bounds, center, zoom, maxZoom } = scene.camera;
  return { key: scene.id, bounds: bounds ?? undefined, center: center ?? undefined, zoom: zoom ?? undefined, maxZoom: maxZoom ?? undefined };
}

export function compileExhibitionTimeline(view: ExhibitionView): SceneBeatMeta[] {
  const { scenes, yearStart, theme } = view.exhibition;
  const objects = new Map(view.objects.map(object => [object.id, object]));
  const point = (id: string, year: number): [number, number] | null => {
    // 与资料包的 resolve_point_footprint 一致：先取本年点，再取未限定年代的地望。
    const points = objects.get(id)?.footprints.filter(p => p.form === 'point'
      && p.longitude != null && Math.abs(p.longitude) <= 180 && p.latitude != null && Math.abs(p.latitude) <= 90);
    const fp = points?.find(p => p.validTime && (p.validTime.precision === 'unknown' || covers(p.validTime, year)))
      ?? points?.find(p => !p.validTime);
    return fp ? [fp.longitude!, fp.latitude!] : null;
  };
  const maps = scenes.flatMap((scene, index) => scene.kind === 'map' ? [{ scene, index }] : []);
  const colors = { ink: '#221c15', zhu: '#b73a2a', ochre: '#a07b40', polity: theme.accent };
  let lastMap = maps[0]?.scene;
  let mapYear = lastMap?.year ?? yearStart;
  let previousRoutes: MapTheaterRoute[] = [];
  let pins: MapTheaterPin[] = [];

  return scenes.map((scene, index) => {
    const kind = scene.kind === 'juxtapose' ? scene.mode : scene.kind;
    const routes: MapTheaterRoute[] = [];
    let echoRoutes: MapTheaterRoute[] = [];
    let camera: SceneCamera = { key: scene.id };
    if (scene.kind === 'map') {
      lastMap = scene;
      mapYear = scene.year;
      camera = scriptedCamera(scene);
      for (const route of scene.routes) {
        const points = route.waypoints.map(id => point(id, scene.year));
        if (points.length < 2 || !points.every(p => p !== null)) continue;
        routes.push({ id: route.id, points, curve: route.curve, label: route.label, style: route.style, order: route.order, color: colors[route.colorRole] });
      }
      routes.sort((a, b) => a.order - b.order);
      echoRoutes = previousRoutes;
      previousRoutes = [...previousRoutes, ...routes].slice(-3);
      pins = scene.pins.flatMap((pin, i) => {
        const lngLat = point(pin.anchorId, scene.year);
        return lngLat ? [{ ...pin, key: `${scene.id}/${i}`, lngLat, label: pin.label || objects.get(pin.objectId)?.name || pin.objectId, sublabel: pin.sublabel ?? undefined }] : [];
      });
    } else {
      previousRoutes = [];
      mapYear = scene.kind === 'juxtapose' ? scene.year ?? mapYear : lastMap?.year ?? yearStart;
      const ids = new Set([scene.focusId, ...scene.objectIds]);
      if (scene.kind === 'portraits') scene.figures.forEach(figure => ids.add(figure.objectId));
      if (scene.kind === 'desk') scene.witnessIds.forEach(id => ids.add(id));
      const points = [...ids].flatMap(id => {
        const xy = id && point(id, scene.year ?? mapYear);
        return xy ? [xy] : [];
      });
      if (points.length) {
        const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
        const west = Math.min(...xs), east = Math.max(...xs), south = Math.min(...ys), north = Math.max(...ys);
        const dx = Math.max((3.2 - east + west) / 2, (east - west) * 0.10);
        const dy = Math.max((2 - north + south) / 2, (north - south) * 0.10);
        camera = { key: scene.id, bounds: [west - dx, south - dy, east + dx, north + dy], maxZoom: 5.8 };
      } else if (maps.length) {
        const nearest = maps.reduce((a, b) => Math.abs(a.index - index) <= Math.abs(b.index - index) ? a : b);
        camera = scriptedCamera(nearest.scene);
      }
    }
    return {
      index, scene, act: scene.act || '正文', displayYear: scene.year ?? mapYear, mapYear, camera,
      routes, echoRoutes, pins, veil: paper[kind], highlightPolities: lastMap?.highlightPolities ?? [],
      dimOtherPolities: lastMap?.dimOtherPolities ?? false,
      autoPlayMs: scene.kind === 'map' && scene.routes.length ? 7800 + scene.routes.length * 1400 : dwell[kind],
    };
  });
}
