import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HistoryMap, type FocusRequest, type MapMark } from './HistoryMap';
import { atlasUrl, defaultRegionBounds, homeCameraFor, readAtlasState, regionCamera, safeSourceUrl, useAtlas, type AtlasState, type Camera, type HistoricalPlace, type LensId } from './atlas';
import { useTerritories, useTerritoryIndex, type Territory } from './territories';
import { divisionLevelForZoom, useDivisionIndex, useDivisions, type Division, type DivisionLevel } from './divisions';
import { activeEntries, eraAt, objectType, useChronology, useObjectTypes, useTerritoryEntity } from './lib/catalog';
import { allPigments, corePigments, corePrimary, pigmentFamily, divisionObjectId, divisionView, faded, knowledgeView, pigmentIndex, pigments, placeObjectId, placeView, territoryObjectId, territoryView, withKnowledge, type ObjectView } from './lib/objects';
import { covers, nearestRecordedYear, pointNear, timeBounds, useCulturePoints, useDossier, useEventPoints, useObjectSearch, useRelations, useTimeline, useTopic, useTour, useTours, type Footprint, type KnowledgeObject, type TimelineEntry, type TopicNode } from './lib/knowledge';
import { compactYear } from './lib/time';
import { Folio, type DossierState } from './components/Folio';
import { NowPanel, type PolityRow, type RegimeChip } from './components/NowPanel';
import { SearchBox } from './components/SearchBox';
import { TimeSpine, type YearRange } from './components/TimeSpine';
import { AboutPanel } from './components/AboutPanel';
import { ChronicleLens, PeopleLens, SourcesLens } from './components/Lenses';
import { PeriodsLens } from './components/Periods';
import { CultureLens, NodeSection, nodeContext } from './components/Topics';
import { TourBar } from './components/TourBar';
import { RedSeal } from './components/marks';

function uniqueEntities(features: Territory[]) {
  const entities = new Map<string, Territory>();
  for (const feature of features) {
    const key = `${feature.properties.kind}:${feature.properties.entityId}`;
    if (!entities.has(key)) entities.set(key, feature);
  }
  return [...entities.values()];
}

function distanceFromCamera(territory: Territory, camera: Camera) {
  const [longitude, latitude] = territory.properties.labelPoint;
  const eastWest = (longitude - camera.lng) * Math.cos((latitude + camera.lat) * Math.PI / 360);
  return eastWest * eastWest + (latitude - camera.lat) ** 2;
}

function overlaps(a: [number, number, number, number], b: [number, number, number, number]) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

/**
 * 每个政权按对象 ID 稳定取一种矿彩，时间脊用同一规则，地图与时间脊同色。
 * 年表收录的政权取浓色一组，周边政权取全组并向纸色退一半；同一年范围相交的若撞色（含相近色系），在本组内依次错开。
 */
function assignPigments(features: Territory[], core: Set<string>) {
  const chosen = new Map<string, string>();
  const placed: { bbox: [number, number, number, number]; index: number }[] = [];
  const isCore = (t: Territory) => core.has(territoryObjectId(t));
  const ordered = uniqueEntities(features).sort((a, b) => {
    const area = (t: Territory) => Math.abs((t.properties.bbox[2] - t.properties.bbox[0]) * (t.properties.bbox[3] - t.properties.bbox[1]));
    return Number(isCore(b)) - Number(isCore(a)) || area(b) - area(a);
  });
  for (const feature of ordered) {
    const palette = isCore(feature) ? corePigments : allPigments;
    let slot = palette.indexOf(pigmentIndex(territoryObjectId(feature), isCore(feature) ? corePrimary : allPigments));
    const near = placed.filter(item => overlaps(item.bbox, feature.properties.bbox)).map(item => pigmentFamily[item.index]);
    for (let attempt = 0; attempt < palette.length && near.includes(pigmentFamily[palette[slot]]); attempt += 1) slot = (slot + 1) % palette.length;
    const index = palette[slot];
    chosen.set(feature.properties.entityId, isCore(feature) ? pigments[index] : faded(pigments[index]));
    placed.push({ bbox: feature.properties.bbox, index });
  }
  return chosen;
}

function useWide() {
  const query = '(min-width: 900px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const listener = () => setWide(media.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);
  return wide;
}

/** 优先取本年有效的点；其余点按离本年最近的已知纪年排列，年代未详的点排在最后。 */
function topicFootprint(objects: (KnowledgeObject | undefined)[], year: number) {
  const points = objects.flatMap(object => object?.footprints || []).filter(
    (item): item is Footprint & { longitude: number; latitude: number } => item.form === 'point' && item.longitude != null && item.latitude != null,
  );
  const current = points.find(item => covers(item.validTime, year));
  if (current) return current;
  return points.map(point => {
    const recorded = nearestRecordedYear([point.validTime], year);
    return { point, distance: recorded === null ? Infinity : Math.abs(recorded - year) };
  }).sort((a, b) => a.distance - b.distance)[0]?.point;
}

export function App() {
  const { data: placeData } = useAtlas();
  const { index, error: indexError, retry: retryIndex } = useTerritoryIndex();
  const { index: divisionIndex, error: divisionIndexError } = useDivisionIndex();
  const registry = useObjectTypes();
  const { data: chronology } = useChronology();
  const wide = useWide();
  const regionBounds = index?.regionBounds || defaultRegionBounds;
  const regionRef = useRef(regionBounds);
  regionRef.current = regionBounds;
  const [state, setState] = useState(readAtlasState);
  const latest = useRef(state);
  latest.current = state;
  const frame = useTerritories(state.year, index);
  const divisionFrame = useDivisions(state.year, divisionIndex);
  const [showPlaces, setShowPlaces] = useState(state.legacy?.layer === 'place' || state.focus.startsWith('chgis-tgaz-'));
  const [showTerritories, setShowTerritories] = useState(true);
  const [showDivisions, setShowDivisions] = useState(true);
  const [nowOpen, setNowOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [visibleDivisionIds, setVisibleDivisionIds] = useState<string[]>([]);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusNonce = useRef(0);
  /** 从卷宗内跳转时记下来处，供卷宗顶部返回；从地图、列表、搜索打开时清空。 */
  const [trail, setTrail] = useState<{ id: string; title: string; year: number; camera: Camera; lens: YearRange | null }[]>([]);

  const update = useCallback((patch: Partial<AtlasState>, replace = false) => {
    const next = { ...latest.current, ...patch, camera: regionCamera(patch.camera || latest.current.camera, regionRef.current) };
    latest.current = next;
    const url = atlasUrl(next);
    if (`${window.location.pathname}${window.location.search}` !== url) window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
    setState(next);
  }, []);

  useEffect(() => {
    const restore = () => { const next = readAtlasState(); latest.current = next; setState(next); setTrail([]); if (next.focus.startsWith('chgis-tgaz-')) setShowPlaces(true); };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => { document.title = `${compactYear(state.year)} 年 · 九州长歌`; }, [state.year]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    /* 导览链接没写年份时由导览步骤定年份，不套默认年 */
    if (index && !params.has('year') && !params.has('tour')) update({ year: Math.max(index.dataset.minYear, Math.min(1820, index.dataset.maxYear)) }, true);
  }, [index, update]);

  /* 年表收录的政权是本库的叙述主体，地图上浓色、名号全尺寸；其余为周边，减一档。 */
  const coreIds = useMemo(() => new Set((chronology?.entries || []).flatMap(entry => (entry.kind === 'regime' && entry.objectId ? [entry.objectId] : []))), [chronology]);
  const pigmentMap = useMemo(() => assignPigments(frame.features, coreIds), [frame.features, coreIds]);
  const coloredTerritories = useMemo(() => frame.features.map(feature => ({
    ...feature, properties: { ...feature.properties, color: pigmentMap.get(feature.properties.entityId) ?? pigments[0], core: coreIds.has(territoryObjectId(feature)) },
  })), [frame.features, pigmentMap, coreIds]);
  const pigmentOf = useCallback((territory: Territory) => pigmentMap.get(territory.properties.entityId) ?? pigments[0], [pigmentMap]);
  /* 时间脊条带与地图同色：本年在图上的取地图所用之色，其余按同一规则取色 */
  const regimeColor = useCallback((key: string) => {
    const territory = coloredTerritories.find(item => territoryObjectId(item) === key && item.properties.kind === 'polity');
    return territory ? territory.properties.color : pigments[pigmentIndex(key, corePrimary)];
  }, [coloredTerritories]);
  // 换年取数期间地图继续画上一帧，取到后再“化”过去（DESIGN.md“动效”），不闪空。
  const shownTerritories = useRef(coloredTerritories);
  if (!frame.loading) shownTerritories.current = coloredTerritories;
  const mapTerritories = frame.loading ? shownTerritories.current : coloredTerritories;

  const query = state.query.trim().toLocaleLowerCase();
  const activePlaces = useMemo(() => placeData?.places.filter(place => place.startYear <= state.year && place.endYear >= state.year) || [], [placeData, state.year]);
  const placeMatches = useMemo(() => query ? activePlaces.filter(place => `${place.name} ${place.romanizedName || ''} ${place.parentName || ''}`.toLocaleLowerCase().includes(query)) : [], [activePlaces, query]);
  const territoryMatches = useMemo(() => query ? uniqueEntities(coloredTerritories.filter(feature => `${feature.properties.name} ${feature.properties.nativeName}`.toLocaleLowerCase().includes(query))) : [], [query, coloredTerritories]);
  const divisionMatches = useMemo(() => query ? divisionFrame.features.filter(division => {
    const item = division.properties;
    return `${item.name} ${item.romanizedName || ''} ${item.parentName || ''} ${item.provinceName || ''}`.toLocaleLowerCase().includes(query);
  }) : [], [query, divisionFrame.features]);

  const polityRows: PolityRow[] = useMemo(() => {
    const visible = new Set(visibleIds);
    return uniqueEntities(coloredTerritories.filter(feature => visible.has(feature.properties.id)))
      .sort((a, b) => a.properties.kind !== b.properties.kind ? (a.properties.kind === 'polity' ? -1 : 1) : distanceFromCamera(a, state.camera) - distanceFromCamera(b, state.camera))
      .map(territory => ({ territory, pigment: pigmentOf(territory), period: territory.properties.period }));
  }, [coloredTerritories, visibleIds, state.camera, pigmentOf]);

  const autoDivisionLevel = divisionLevelForZoom(state.camera.zoom);
  const divisionListing = useMemo(() => {
    const visible = new Set(visibleDivisionIds);
    const candidates = divisionFrame.features.filter(division => visible.has(division.properties.id));
    const preferred: DivisionLevel[] = autoDivisionLevel === 'county' ? ['county', 'prefecture', 'province'] : autoDivisionLevel === 'prefecture' ? ['prefecture', 'province'] : ['province'];
    const level = preferred.find(item => candidates.some(division => division.properties.level === item));
    return { level, items: candidates.filter(division => division.properties.level === level || division.properties.level === 'polity'), hasVisible: candidates.length > 0 };
  }, [divisionFrame.features, visibleDivisionIds, autoDivisionLevel]);
  const divisionLabel = divisionListing.level ? divisionIndex?.levels.find(level => level.id === divisionListing.level)?.label || '' : '';
  const coverageGaps = useMemo(() => [...new Set(index?.coverageGaps?.filter(gap => gap.startYear <= state.year && gap.endYear >= state.year).map(gap => gap.name) || [])], [index, state.year]);

  /* 焦点是对象而不是某一年的图层记录：换年份时卷宗保留，改由当年的记录或知识库卷宗呈现。 */
  const focusId = state.focus;
  const selectedTerritory = focusId ? coloredTerritories.filter(territory => territoryObjectId(territory) === focusId)
    .sort((a, b) => Number(b.properties.kind === 'polity') - Number(a.properties.kind === 'polity'))[0] : undefined;
  const selectedDivision = focusId ? divisionFrame.features.find(division => divisionObjectId(division) === focusId) : undefined;
  const selectedPlace = focusId ? activePlaces.find(place => placeObjectId(place) === focusId) : undefined;
  const { data: entityDetail } = useTerritoryEntity(selectedTerritory?.properties.entityId || null);
  const { data: dossier, error: dossierError } = useDossier(focusId);
  const { data: related } = useRelations(focusId);
  const dossierState: DossierState = dossier ? 'ready' : dossierError ? 'unavailable' : 'loading';
  const mapView: ObjectView | null = selectedTerritory ? territoryView(selectedTerritory, state.year, pigmentOf(selectedTerritory), entityDetail)
    : selectedDivision ? divisionView(selectedDivision)
      : selectedPlace ? placeView(selectedPlace) : null;
  const view: ObjectView | null = mapView ? withKnowledge(mapView, dossier, state.year, registry, related)
    : dossier ? knowledgeView(dossier, state.year, registry, related) : null;

  /* 旧链接（territory/division/place 参数）在图层载入后换算为对象 ID。 */
  useEffect(() => {
    const legacy = state.legacy;
    if (!legacy) return;
    const ready = legacy.layer === 'territory' ? !frame.loading && Boolean(index) : legacy.layer === 'division' ? !divisionFrame.loading && Boolean(divisionIndex) : Boolean(placeData);
    if (!ready) return;
    let id = '';
    if (legacy.layer === 'territory') { const record = frame.features.find(item => item.properties.id === legacy.id); if (record) id = territoryObjectId(record); }
    else if (legacy.layer === 'division') { const record = divisionFrame.features.find(item => item.properties.id === legacy.id); if (record) id = divisionObjectId(record); }
    else { const record = placeData?.places.find(item => item.id === legacy.id); if (record) id = placeObjectId(record); }
    update({ focus: id, legacy: undefined }, true);
  }, [state.legacy, frame.loading, frame.features, divisionFrame.loading, divisionFrame.features, placeData, index, divisionIndex, update]);

  const minYear = chronology?.eras[0]?.startYear ?? index?.dataset.minYear ?? -3400;
  const maxYear = chronology?.eras.at(-1)?.endYear ?? index?.dataset.maxYear ?? 1912;
  const loading = !indexError && frame.loading;
  const loadError = indexError || frame.error;
  const divisionState = !showDivisions ? 'off' : divisionIndexError || divisionFrame.error ? 'error' : divisionFrame.loading ? 'loading' : 'ready';
  const padding = wide ? { left: state.lens !== 'map' ? 560 : state.tour ? 420 : 60, right: view ? 400 : 60, top: 110, bottom: 130 } : { left: 24, right: 24, top: 120, bottom: view ? 340 : 140 };

  const onCamera = useCallback((camera: Camera) => {
    if (camera.lng !== latest.current.camera.lng || camera.lat !== latest.current.camera.lat || camera.zoom !== latest.current.camera.zoom) update({ camera }, true);
  }, [update]);
  const sameIds = (previous: string[], ids: string[]) => previous.length === ids.length && previous.every((id, i) => id === ids[i]);
  const onVisibleTerritories = useCallback((ids: string[]) => { ids.sort(); setVisibleIds(previous => sameIds(previous, ids) ? previous : ids); }, []);
  const onVisibleDivisions = useCallback((ids: string[]) => { ids.sort(); setVisibleDivisionIds(previous => sameIds(previous, ids) ? previous : ids); }, []);
  const focus = useCallback((target: ObjectView['focus'], fitVisibleMap = false) => {
    if (!target) return;
    setFocusRequest('bounds' in target ? { bounds: target.bounds, maximumZoom: target.maxZoom, nonce: ++focusNonce.current } : { point: target.point, zoom: target.zoom, fitVisibleMap, nonce: ++focusNonce.current });
  }, []);
  const open = useCallback((id: string) => { setTrail([]); update({ focus: id, legacy: undefined }); setNowOpen(false); }, [update]);
  const placesById = useMemo(() => new Map(activePlaces.map(place => [place.id, place])), [activePlaces]);
  const selectPlace = useCallback((id: string) => {
    const place = placesById.get(id);
    if (!place) return;
    open(placeObjectId(place));
    setShowPlaces(true);
  }, [open, placesById]);
  const selectTerritory = useCallback((id: string) => {
    const territory = frame.features.find(item => item.properties.id === id);
    if (territory) { open(territoryObjectId(territory)); setShowTerritories(true); }
  }, [open, frame.features]);
  const selectDivision = useCallback((id: string) => {
    const division = divisionFrame.features.find(item => item.properties.id === id);
    if (division) { open(divisionObjectId(division)); setShowDivisions(true); }
  }, [open, divisionFrame.features]);
  const pickTerritory = (territory: Territory) => { selectTerritory(territory.properties.id); focus({ bounds: territory.properties.bbox, maxZoom: 6 }); };
  const pickDivision = (division: Division) => { selectDivision(division.properties.id); focus(divisionView(division).focus); };
  const pickPlace = (place: HistoricalPlace) => { selectPlace(place.id); focus(placeView(place).focus); };
  /** 卷宗内跳到关联对象：记下来处；目标有点位时镜头随行。 */
  const openFromFolio = (id: string, target?: KnowledgeObject) => {
    if (view) setTrail(previous => [...previous, { id: view.ref.id, title: view.title, year: state.year, camera: state.camera, lens }]);
    /* 事件的时间就是它的坐标：打开不在本年的事件时，时间随之跳到事件起年。 */
    const bounds = target?.type === 'event' && !covers(target.validTime, state.year) ? timeBounds(target.validTime) : null;
    const year = bounds?.start ?? state.year;
    update(year !== state.year ? { focus: id, year } : { focus: id });
    const point = target ? pointNear(target, year, true) : null;
    if (point) focus({ point, zoom: 6 });
    if (target?.type === 'place') setShowPlaces(true);
  };
  const goBack = () => {
    const previous = trail[trail.length - 1];
    if (!previous) return;
    setTrail(trail.slice(0, -1));
    /* 回到来处：卷宗、年份、镜头与时间脊视窗一并恢复 */
    update({ focus: previous.id, year: previous.year, camera: previous.camera });
    setLens(previous.lens);
  };
  const closeFolio = () => { setTrail([]); update({ focus: '', legacy: undefined }); };
  const setYear = useCallback((year: number, replace = false) => update({ year: year === 0 ? 1 : year }, replace), [update]);

  /* ---------- F3：时间脊近景、本年事件、地图印记、此刻签、全类型搜索 ---------- */
  const [lens, setLens] = useState<YearRange | null>(null);
  const autoLens = useRef(false);
  const era = eraAt(chronology?.eras, state.year);
  const eraRange = useMemo(() => (era ? { start: era.startYear, end: era.endYear } : null), [era]);
  /* 一次请求同时供时间脊事件轨与此刻签：近景时取视窗，全史时取当前朝代 */
  const { data: timeline, error: timelineError } = useTimeline(lens || eraRange);
  const eventsThisYear = useMemo(() => timeline?.items.filter(entry => (entry.startYear ?? Infinity) <= state.year && state.year <= (entry.endYear ?? entry.startYear ?? -Infinity)) || [], [timeline, state.year]);
  /* 建议的近景：当前朝代收录事件的分布范围，前后留白，至少四十年；没有事件时取整个朝代 */
  const suggestedLens = useMemo(() => {
    const starts = (!lens && timeline?.items || []).flatMap(entry => (entry.startYear === null ? [] : [entry.startYear]));
    const ends = (!lens && timeline?.items || []).flatMap(entry => (entry.endYear ?? entry.startYear ?? null) === null ? [] : [(entry.endYear ?? entry.startYear)!]);
    if (!starts.length) return null;
    const first = Math.min(...starts);
    const last = Math.max(...ends, ...starts);
    const pad = Math.max(6, Math.ceil((40 - (last - first)) / 2));
    const start = Math.max(minYear, first - pad);
    const end = Math.min(maxYear, last + pad);
    return { start: start === 0 ? -1 : start, end: end === 0 ? 1 : end };
  }, [timeline, lens, minYear, maxYear]);
  /* 首次打开时，若当前朝代已有收录事件，直接进入近景，事件刻度才看得见 */
  useEffect(() => {
    if (autoLens.current || !timeline || !eraRange) return;
    autoLens.current = true;
    if (!lens && timeline.total > 0 && suggestedLens) setLens(suggestedLens);
  }, [timeline, eraRange, lens, suggestedLens]);
  /* 年份走出近景视窗时，视窗跟随平移 */
  useEffect(() => {
    if (!lens || (state.year >= lens.start && state.year <= lens.end)) return;
    const span = lens.end - lens.start;
    const start = Math.max(minYear, Math.min(maxYear - span, state.year - Math.round(span / 2)));
    setLens({ start: start === 0 ? 1 : start, end: start + span === 0 ? 1 : start + span });
  }, [state.year, lens, minYear, maxYear]);

  const { data: points } = useEventPoints(state.year);
  const { data: culturePoints } = useCulturePoints(state.year);
  /* 文明：读专题时取专题树；地图只亮本专题的落点 */
  const { data: topicView, error: topicError } = useTopic(state.lens === 'culture' && state.topic ? state.topic : null);
  const pointOf = useCallback((id: string) => points?.features.find(feature => feature.properties.objectId === id)?.geometry.coordinates || null, [points]);
  /** 打开一个事件：时间跳到事件起年，镜头只在本年有点位时随行。 */
  const openEvent = (id: string, start: number | null) => {
    setTrail([]);
    setNowOpen(false);
    const year = start !== null && start !== state.year ? start : state.year;
    update(year !== state.year ? { focus: id, year } : { focus: id });
    const point = year === state.year ? pointOf(id) : null;
    if (point) focus({ point, zoom: 6 });
  };
  /* 从搜索等处打开的对象若是视窗外的事件，卷宗载入后再跳到事件年份 */
  const pendingJump = useRef('');
  useEffect(() => {
    if (!dossier || dossier.object.id !== pendingJump.current) return;
    pendingJump.current = '';
    const bounds = dossier.object.type === 'event' && !covers(dossier.object.validTime, state.year) ? timeBounds(dossier.object.validTime) : null;
    if (bounds?.start != null) update({ year: bounds.start }, true);
  }, [dossier, state.year, update]);
  const openObject = (id: string) => {
    const entry = timeline?.items.find(item => item.object.id === id);
    if (entry) { openEvent(id, entry.startYear); return; }
    pendingJump.current = id;
    open(id);
    const point = pointOf(id);
    if (point) focus({ point, zoom: 6 });
  };

  /* 地图印记：聚焦人物（或其他有经历的对象）时显示其经历编号点，不连线；否则显示本年事件 */
  const marks: MapMark[] = useMemo(() => {
    const sealOf = (type: string) => objectType(registry, type)?.seal;
    if (state.lens === 'culture' && topicView) {
      const nodeIds = new Set(topicView.topic.nodes.flatMap(node => (node.objectId ? [node.objectId] : [])));
      const shown = [...nodeIds, ...topicView.relations.filter(item => item.relationType === 'exemplified_by' && nodeIds.has(item.fromId)).map(item => item.toId)];
      const objects = new Map(topicView.objects.map(item => [item.id, item]));
      return [...new Set(shown)].flatMap(id => {
        const target = objects.get(id);
        const footprint = topicFootprint([target], state.year);
        if (!target || !footprint) return [];
        return [{
          key: `topic:${id}`, objectId: id, lngLat: [footprint.longitude, footprint.latitude] as [number, number], kind: 'culture' as const,
          label: target.name, seal: sealOf(target.type), faint: !covers(footprint.validTime, state.year),
          approximate: footprint.precision !== 'exact', selected: id === focusId,
        }];
      });
    }
    const career = view?.career && view.type !== 'event' ? view.career : null;
    if (career && career.length && related) {
      const objects = new Map(related.objects.map(item => [item.id, item]));
      return career.flatMap((step, index) => {
        const target = objects.get(step.id);
        const footprint = target?.footprints.find(item => item.form === 'point' && item.longitude != null && item.latitude != null);
        if (!footprint) return [];
        return [{
          key: `trace:${step.id}`, objectId: step.id, lngLat: [footprint.longitude!, footprint.latitude!] as [number, number], kind: 'trace' as const,
          label: step.name, note: step.start !== null ? compactYear(step.start) : undefined, order: index + 1,
          approximate: footprint.precision !== 'exact', selected: false,
        }];
      });
    }
    const seen = new Set<string>();
    const events = (points?.features || []).flatMap(feature => {
      const id = feature.properties.objectId;
      if (seen.has(id)) return [];
      seen.add(id);
      return [{
        key: feature.id, objectId: id, lngLat: feature.geometry.coordinates, kind: 'event' as const, label: feature.properties.name,
        approximate: feature.properties.precision !== 'exact', selected: id === focusId,
      }];
    });
    const culture = (culturePoints?.features || []).flatMap(feature => {
      const id = feature.properties.objectId;
      if (seen.has(id)) return [];
      seen.add(id);
      return [{
        key: feature.id, objectId: id, lngLat: feature.geometry.coordinates, kind: 'culture' as const, label: feature.properties.name,
        seal: sealOf(feature.properties.type), approximate: feature.properties.precision !== 'exact', selected: id === focusId,
      }];
    });
    return [...events, ...culture];
  }, [view, related, points, culturePoints, focusId, registry, state.lens, state.year, topicView]);
  const onSelectMark = (id: string) => {
    const step = view?.career?.find(item => item.id === id);
    if (step) { openFromFolio(id, related?.objects.find(item => item.id === id)); return; }
    openObject(id);
  };

  /* 此刻签：年表中本年存续的政权，核对当年有无疆域记录 */
  /* 同一政权对象在年表里分两段（如汉王时期与西汉）且本年衔接时，只列较晚的一段 */
  const regimes: RegimeChip[] = useMemo(() => activeEntries(chronology, state.year).filter(entry => entry.kind === 'regime').filter((entry, _index, active) => !entry.objectId
    || !active.some(other => other !== entry && other.objectId === entry.objectId && other.startYear > entry.startYear)).map(entry => {
    const territory = entry.objectId ? coloredTerritories.find(item => territoryObjectId(item) === entry.objectId && item.properties.kind === 'polity') : undefined;
    return { id: entry.id, name: entry.name, objectId: entry.objectId, territory, pigment: territory ? pigmentOf(territory) : undefined, selected: Boolean(entry.objectId && entry.objectId === focusId) };
  }), [chronology, state.year, coloredTerritories, pigmentOf, focusId]);

  const focusSpan = view?.span ? { start: view.span.start, end: view.span.end }
    : view?.career?.length ? { start: Math.min(...view.career.map(step => step.start ?? Infinity)), end: Math.max(...view.career.map(step => step.start ?? -Infinity)) } : undefined;

  const { data: found } = useObjectSearch(state.query);
  const shownIds = new Set([...territoryMatches.map(territoryObjectId), ...divisionMatches.map(divisionObjectId), ...placeMatches.map(placeObjectId)]);
  const objectMatches = (found?.items || []).filter(item => !shownIds.has(item.id)).slice(0, 8);
  const onSpineEvent = (entry: TimelineEntry) => openEvent(entry.object.id, entry.startYear);

  const sourceUrl = safeSourceUrl(index?.dataset.sourceUrl);
  /* 透镜：年表、关系等浮在地图上的主面板；打开对象只改焦点（年表另改年份），不丢坐标 */
  const lensTabs: { id: LensId; label: string }[] = [{ id: 'map', label: '地图' }, { id: 'chronicle', label: '年表' }, { id: 'people', label: '关系' }, { id: 'culture', label: '文明' }];
  const setLensView = (id: LensId) => { update({ lens: id }); setNowOpen(false); };
  const openFromLens = (id: string, year?: number) => { setTrail([]); update(year !== undefined && year !== state.year ? { focus: id, year } : { focus: id }); };

  /* 导览：每一步设定年份与焦点；焦点本年有点位时镜头随行 */
  const { data: tours } = useTours();
  const { data: tourView, error: tourError } = useTour(state.tour || null);
  const tourActive = Boolean(state.tour) && state.lens === 'map';
  const goStep = (index: number) => {
    const step = tourView?.tour.steps[index - 1];
    if (!tourView || !step) return;
    setTrail([]);
    setNowOpen(false);
    const year = step.year ?? state.year;
    update({ lens: 'map', step: index, year, focus: step.focusId || '' });
    const target = tourView.objects.find(item => item.id === step.focusId);
    const point = target ? pointNear(target, year, true) : null;
    if (point) focus({ point, zoom: 6 });
  };
  /* 打开没写年份的导览链接时，导览载入后按当前步骤设定年份与焦点 */
  const pendingStep = useRef(-1);
  if (pendingStep.current < 0) pendingStep.current = state.tour && !new URLSearchParams(window.location.search).has('year') ? state.step : 0;
  useEffect(() => {
    if (!pendingStep.current || tourView?.tour.id !== state.tour) return;
    const index = pendingStep.current;
    pendingStep.current = 0;
    goStep(index);
  });
  const startTour = () => {
    if (state.tour) { setLensView('map'); return; }
    const id = tours?.[0]?.id;
    if (!id) return;
    pendingStep.current = 1;
    update({ tour: id, step: 1, lens: 'map' });
  };
  const closeTour = () => update({ tour: '', step: 1 });

  /* 文明：专题树的节点即对象。点节点：年份到节点处，焦点设为对象，有例证点位时镜头随行 */
  const openTopic = (id: string) => update({ topic: id });
  const openNode = (node: TopicNode) => {
    if (!node.objectId || !topicView) return;
    const year = topicView.years[node.id] ?? node.year ?? null;
    setTrail([]);
    update(year !== null && year !== state.year ? { focus: node.objectId, year } : { focus: node.objectId });
    const context = nodeContext(topicView, node.objectId);
    const candidates = [topicView.objects.find(item => item.id === node.objectId), ...(context?.exemplars || [])];
    const point = topicFootprint(candidates, year ?? state.year);
    if (point) focus({ point: [point.longitude, point.latitude], zoom: 5 }, true);
  };
  const nodeHere = state.lens === 'culture' ? nodeContext(topicView, focusId) : null;
  const topicFocus = state.lens === 'culture' && topicView?.topic.nodes.length && focusId;

  return <main className={`atlas-app ${view ? 'has-folio' : ''} ${state.lens !== 'map' ? 'has-lens' : ''} ${tourActive ? 'has-tour' : ''} ${topicFocus ? 'has-topic-focus' : ''}`}>
    <HistoryMap
      places={showPlaces || query ? (query ? placeMatches : activePlaces) : []} territories={mapTerritories} divisions={divisionFrame.features}
      selected={selectedPlace?.id || ''} selectedTerritory={selectedTerritory?.properties.id || ''} selectedDivision={selectedDivision?.properties.id || ''}
      camera={state.camera} regionBounds={regionBounds} showPlaces={showPlaces || Boolean(query)} showTerritories={showTerritories && !loadError}
      showDivisions={showDivisions && divisionState === 'ready'} hasVisibleDivisions={divisionListing.hasVisible}
      focusRequest={focusRequest} padding={padding} onSelect={selectPlace} onSelectTerritory={selectTerritory}
      onSelectDivision={selectDivision} onVisibleDivisions={onVisibleDivisions} onVisibleTerritories={onVisibleTerritories} onCamera={onCamera}
      marks={marks} onSelectObject={onSelectMark}
    />

    <header className="topbar">
      <a className="brand" href="/" onClick={event => { event.preventDefault(); setTrail([]); update({ query: '', focus: '', legacy: undefined, camera: homeCameraFor(), lens: 'map', tour: '', step: 1, topic: '' }); }}>
        <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
        <span><b>九州长歌</b><small>史前至一九一二 · 中国及周边</small></span>
      </a>
      <nav className="lenses" aria-label="视图">
        {lensTabs.map(tab => <button key={tab.id} type="button" className={`lens ${state.lens === tab.id ? 'is-active' : ''}`}
          aria-current={state.lens === tab.id ? 'page' : undefined} onClick={() => setLensView(tab.id)}>{tab.label}</button>)}
        <i aria-hidden="true" />
        {tours && tours.length > 0 && <button type="button" className={`lens ${tourActive ? 'is-active' : ''}`} aria-pressed={tourActive} onClick={startTour}>
          导览{state.tour && tourView ? <small className="lens-step">{state.step}/{tourView.tour.steps.length}</small> : null}</button>}
        <button type="button" className="lens" onClick={() => setAboutOpen(true)}>数据说明</button>
      </nav>
      <SearchBox year={state.year} query={state.query} onQuery={value => update({ query: value }, true)} registry={registry}
        territories={territoryMatches} divisions={divisionMatches} places={placeMatches}
        onPickTerritory={pickTerritory} onPickDivision={pickDivision} onPickPlace={pickPlace}
        objects={objectMatches} onPickObject={openObject} />
      <div className="layer-chips" role="group" aria-label="图层">
        <button type="button" aria-pressed={showTerritories} onClick={() => setShowTerritories(!showTerritories)}>疆域</button>
        <button type="button" aria-pressed={showDivisions} onClick={() => setShowDivisions(!showDivisions)}>区划</button>
        <button type="button" aria-pressed={showPlaces} onClick={() => setShowPlaces(!showPlaces)}>地名</button>
      </div>
      <button type="button" className="now-toggle" onClick={() => { if (state.lens !== 'map') update({ lens: 'map' }); setNowOpen(state.lens !== 'map' || !nowOpen); }} aria-expanded={nowOpen}>此刻</button>
    </header>

    {state.lens === 'chronicle' && <ChronicleLens range={lens || eraRange} year={state.year} registry={registry} focusId={focusId}
      onOpen={openFromLens} onClose={() => setLensView('map')} />}
    {state.lens === 'people' && <PeopleLens centerId={focusId} year={state.year} range={eraRange} eraName={era?.name || ''} registry={registry}
      onOpen={id => openFromLens(id)} onClose={() => setLensView('map')} />}
    {state.lens === 'culture' && <CultureLens registry={registry} year={state.year} chronology={chronology} topicId={state.topic} view={topicView} viewError={topicError}
      focusId={focusId} onTopic={openTopic} onNode={openNode} onOpen={id => openFromLens(id)} onYear={year => setYear(year)} onClose={() => setLensView('map')} />}
    {state.lens === 'periods' && <PeriodsLens year={state.year} registry={registry}
      onGo={(start, end, hasRecords) => { setLens({ start, end }); update({ year: start, lens: hasRecords ? 'chronicle' : 'map' }); }} onClose={() => setLensView('map')} />}
    {state.lens === 'sources' && <SourcesLens registry={registry} onOpen={id => openFromLens(id)} onClose={() => setLensView('map')} />}

    {tourActive && <TourBar view={tourView} error={tourError} step={state.step} registry={registry}
      onStep={goStep} onOpen={id => openFromLens(id)} onClose={closeTour} />}
    {state.lens === 'map' && !state.tour && <NowPanel year={state.year} chronology={chronology} registry={registry} polities={polityRows}
      regimes={regimes} events={eventsThisYear} eventState={timeline ? 'ready' : timelineError ? 'unavailable' : 'loading'}
      focusId={focusId} onOpenObject={openObject}
      polityState={loadError ? 'error' : loading ? 'loading' : 'ready'} onRetry={() => { if (indexError) retryIndex(); else frame.retry(); }}
      selectedEntity={selectedTerritory?.properties.entityId || ''} onSelectPolity={pickTerritory}
      divisions={divisionListing.items} divisionLabel={divisionLabel} divisionState={divisionState}
      selectedDivision={selectedDivision?.properties.id || ''} onSelectDivision={pickDivision}
      coverageGaps={coverageGaps} open={nowOpen} onClose={() => setNowOpen(false)} />}

    {view && <Folio view={view} registry={registry} year={state.year} dossier={dossier} dossierState={dossierState} related={related}
      back={trail[trail.length - 1]?.title} onBack={goBack} onOpen={openFromFolio} onYear={year => setYear(year)}
      onClose={closeFolio} onFocus={() => focus(view.focus)}
      onTopic={place => { setTrail([]); update({ lens: 'culture', topic: place.topicId, focus: place.via || view.ref.id }); }}
      lead={nodeHere ? <NodeSection context={nodeHere} registry={registry} onNode={openNode} onOpen={openFromFolio} onTopic={id => update({ topic: id })} /> : undefined} />}

    <TimeSpine chronology={chronology} year={state.year} minYear={minYear} maxYear={maxYear} changeYears={index?.changeYears || []} onYear={setYear}
      lens={lens} onLens={setLens} suggestedLens={suggestedLens} events={lens ? timeline?.items || [] : []} eraEventCount={!lens ? timeline?.total || 0 : 0}
      focusId={focusId} focusSpan={focusSpan} onEvent={onSpineEvent} colorOf={regimeColor} />
    {loading && <div className="map-toast" role="status"><span className="loading-dot" />正在展开 {compactYear(state.year)} 年</div>}
    <footer className="attribution">
      <a href={sourceUrl} target="_blank" rel="noreferrer">Cliopatria · CC BY 4.0</a>
      {divisionIndex && <a href={safeSourceUrl(divisionIndex.dataset.sourceUrl)} target="_blank" rel="noreferrer">CHGIS</a>}
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">Terrain Tiles</a>
    </footer>
    {aboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} territoryIndex={index} divisionIndex={divisionIndex} places={placeData} chronology={chronology} />}
  </main>;
}
