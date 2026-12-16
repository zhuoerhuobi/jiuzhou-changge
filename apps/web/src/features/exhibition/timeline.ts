import { covers, type ExhibitionScene, type ExhibitionView, type HighlightPolity, type MapCameraSpec, type MapScene } from '@/lib/knowledge';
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
  startCamera?: SceneCamera;
  mobileCamera?: SceneCamera;
  routes: MapTheaterRoute[];
  echoRoutes: MapTheaterRoute[];
  pins: MapTheaterPin[];
  highlightPolities: HighlightPolity[];
  dimOtherPolities: boolean;
  autoPlayMs: number;
}

function scriptedCamera(scene: MapScene, spec: MapCameraSpec = scene.camera): SceneCamera {
  const { bounds, center, zoom, maxZoom } = spec;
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
  const firstMap = scenes.find(scene => scene.kind === 'map');
  const colors = { ink: '#221c15', zhu: '#b73a2a', ochre: '#a07b40', polity: theme.accent };
  let lastMap = firstMap;
  let mapYear = lastMap?.year ?? yearStart;
  let previousRoutes: MapTheaterRoute[] = [];
  let pins: MapTheaterPin[] = [];

  return scenes.map((scene, index) => {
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
        routes.push({ id: route.id, points, curve: route.curve, label: route.label, style: route.style, order: route.order,
          ...(view.exhibition.continuous && { startAt: route.startAt, endAt: route.endAt }), color: colors[route.colorRole] });
      }
      routes.sort((a, b) => a.order - b.order);
      echoRoutes = previousRoutes;
      previousRoutes = [...previousRoutes, ...routes].slice(-3);
      pins = scene.pins.flatMap((pin, i) => {
        const lngLat = point(pin.anchorId, scene.year);
        const location = pin.style === 'portrait' ? objects.get(pin.anchorId)?.name : undefined;
        return lngLat ? [{ ...pin, key: `${scene.id}/${i}`, lngLat, location, label: pin.label || objects.get(pin.objectId)?.name || pin.objectId, sublabel: pin.sublabel ?? undefined }] : [];
      });
    } else {
      previousRoutes = [];
      mapYear = scene.kind === 'juxtapose' ? scene.year ?? mapYear : lastMap?.year ?? yearStart;
      // 图文页本身有纸底，不在它背后反复推镜。对照页复用开篇全图的范围。
      if (scene.kind === 'juxtapose' && scene.mode === 'split' && firstMap) {
        camera = { ...scriptedCamera(firstMap), key: scene.id };
      }
    }
    return {
      index, scene, act: scene.act || '正文', displayYear: scene.year ?? mapYear, mapYear, camera,
      startCamera: scene.kind === 'map' && scene.startCamera ? scriptedCamera(scene, scene.startCamera) : undefined,
      mobileCamera: scene.kind === 'map' && scene.mobileCamera ? scriptedCamera(scene, scene.mobileCamera) : undefined,
      routes, echoRoutes: view.exhibition.continuous ? [] : echoRoutes, pins, highlightPolities: lastMap?.highlightPolities ?? [],
      dimOtherPolities: lastMap?.dimOtherPolities ?? false,
      autoPlayMs: 1000 * (scene.readingSeconds ?? Math.max(12, Math.ceil(((scene.lead?.length || 0) + scene.text.length) / 5))),
    };
  });
}
