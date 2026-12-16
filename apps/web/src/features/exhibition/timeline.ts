import { covers, type ExhibitionScene, type ExhibitionView, type HighlightPolity, type MapCameraSpec, type MapScene } from '@/lib/knowledge';
import type { MapTheaterPin, MapTheaterRoute } from '@/features/map/HistoryMap';

export interface SceneCamera {
  key: string;
  travel?: { at: number; bounds: [number, number, number, number] }[];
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

// These are shots, not alternate city coordinates. All positions still come from the collection.
const shots: Record<string, NonNullable<SceneCamera['travel']>> = {
  east: [{ at: 0, bounds: [107.35, 33.2, 111.8, 35.5] }, { at: .88, bounds: [108.25, 33.8, 113.5, 35.45] }],
  border: [{ at: 0, bounds: [76, 29, 114, 46] }, { at: .43, bounds: [93, 30, 124, 47] }],
  yuyang: [{ at: 0, bounds: [112.6, 36.1, 118.6, 41.5] }, { at: .42, bounds: [108.3, 33.2, 117.9, 41.3] },
    { at: .92, bounds: [108.4, 32.7, 115.3, 36.8] }],
  tongguan: [{ at: 0, bounds: [108.3, 33.5, 113.2, 36.4] }, { at: .41, bounds: [109, 34, 111.7, 35.35] }],
  lingwu: [{ at: 0, bounds: [105.8, 32.7, 109.7, 35.55] }, { at: .37, bounds: [103.4, 29.95, 110, 38.65] }],
  suiyang: [{ at: 0, bounds: [110.8, 33, 117.5, 36.5] }],
  'chang-an-return': [{ at: 0, bounds: [105.6, 33, 111, 36] }],
  luoyang: [{ at: 0, bounds: [106.8, 32.5, 116.2, 36.4] }, { at: .92, bounds: [109.4, 33.4, 116.8, 38] }],
  xiangzhou: [{ at: 0, bounds: [111.7, 34.6, 117, 37.7] }, { at: .54, bounds: [112, 34.6, 115.6, 36.6] }],
  hebei: [{ at: 0, bounds: [107.9, 33.4, 118.8, 40.9] }, { at: .69, bounds: [112.2, 35.5, 119, 40.9] }],
};
const intervals: Record<string, number[][]> = {
  east: [[.27, .83]], yuyang: [[.06, .54]], tongguan: [[0, .37]], lingwu: [[.03, .6], [.05, .39]],
  xiangzhou: [[.75, .97]], luoyang: [[0, .35]], 'chang-an-return': [[.5, .89]],
};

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
  const colors = view.exhibition.continuous
    ? { ink: '#66d4cd', zhu: '#f16c3c', ochre: '#f9cd7d', polity: theme.accent }
    : { ink: '#221c15', zhu: '#b73a2a', ochre: '#a07b40', polity: theme.accent };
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
      const staged = view.exhibition.continuous && view.exhibition.id === 'ex-tang-anshi-rebellion';
      camera = scriptedCamera(scene);
      if (staged) camera.travel = shots[scene.id];
      for (const route of scene.routes) {
        const points = route.waypoints.map(id => point(id, scene.year));
        if (points.length < 2 || !points.every(p => p !== null)) continue;
        const [startAt, endAt] = (staged && intervals[scene.id]?.[routes.length]) || [route.startAt, route.endAt];
        routes.push({ id: route.id, points, curve: route.curve, label: route.label, style: route.style, order: route.order,
          ...(view.exhibition.continuous && { startAt, endAt }), color: colors[route.colorRole] });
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
      mobileCamera: scene.kind === 'map' && scene.mobileCamera ? { ...scriptedCamera(scene, scene.mobileCamera), travel: camera.travel } : undefined,
      routes, echoRoutes: view.exhibition.continuous ? [] : echoRoutes, pins, highlightPolities: lastMap?.highlightPolities ?? [],
      dimOtherPolities: lastMap?.dimOtherPolities ?? false,
      autoPlayMs: 1000 * (scene.readingSeconds ?? Math.max(12, Math.ceil(((scene.lead?.length || 0) + scene.text.length) / 5))),
    };
  });
}
