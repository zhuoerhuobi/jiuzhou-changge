import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { HistoryMap, type FocusRequest, type MapMark, type MapTheaterOverlay } from '@/features/map/HistoryMap';
import { Locator, type Spot } from '@/features/map/Locator';
import { Rail, type LayerToggle } from '@/features/shell/Rail';
import { Masthead, MobileNowSheet, MobileNowStrip, YearJumpModal, type RegimeChip } from '@/features/shell/Masthead';
import { CommandPalette } from '@/features/shell/CommandPalette';
import { Cover } from '@/features/shell/Cover';
import { Settings } from '@/features/shell/Settings';
import { Folio, type Bookmark } from '@/features/folio/Folio';
import { CrossIcon } from '@/ui/marks';
import { Editor } from '@/features/editor/Editor';
import { ImportWorkspace } from '@/features/imports/ImportWorkspace';
import { useSession } from '@/lib/session';
import { invalidateKnowledge } from '@/lib/useJson';
import { TimeSpine } from '@/features/spine/TimeSpine';
import { ChronicleLens, PeopleWall, SourcesLens, VariantsLens } from '@/features/lenses/Lenses';
import { PeriodsLens } from '@/features/lenses/Periods';
import { CultureLens, NodeSection, nodeContext } from '@/features/culture/Topics';
import { ExhibitionHall } from '@/features/exhibition/ExhibitionHall';
import { ExhibitionStage } from '@/features/exhibition/ExhibitionStage';
import { markReturn } from '@/features/exhibition/useLongform';
import { compileExhibitionTimeline } from '@/features/exhibition/timeline';
import { defaultCamera, defaultRegionBounds, safeSourceUrl, type Camera, type HistoricalPlace } from '@/lib/atlas';
import type { Territory } from '@/lib/territories';
import type { Division } from '@/lib/divisions';
import { activeEntries, eraAt, useChronology } from '@/lib/catalog';
import { divisionObjectId, divisionView, placeObjectId, placeView, territoryObjectId, type ObjectView } from '@/lib/objects';
import { covers, pointNear, timeBounds, useCulturePoints, useEventIndex, useEventPoints, useExhibition, useExhibitions, useTopic, type EventEntry, type KnowledgeObject, type NextLink, type TopicNode } from '@/lib/knowledge';
import { compactYear, ganzhi } from '@/lib/time';
import { MASTHEAD, folioSheetHeight, layoutOf, mapPadding, useViewport, type FolioSnap, type PageKind } from './layout';
import { atlasUrl, cameraInUrl, useAtlasState, type LensId } from './state';
import { useFocus } from './useFocus';
import { useMapLayers } from './useMapLayers';
import { topicFootprint, useMarks } from './useMarks';
import { useSearch } from './useSearch';
import { useSpineWindow, type YearRange } from './useSpineWindow';

/** 卷宗内跳转时记下的来处：卷宗、年份、镜头与时间脊视窗一并恢复。 */
interface Crumb {
  id: string; title: string; pair?: string; at?: string; year: number; camera: Camera;
  range: YearRange | null; snap: FolioSnap; expanded: boolean; bookmark?: Bookmark;
}
const noMarks: MapMark[] = [];
const noPlaces: HistoricalPlace[] = [];

/**
 * 组合层：把时空坐标（网址）、地图图层、焦点对象与各张书页接在一起。
 * 取数与派生放在 use* 钩子里，这里只留跨板块的动作：打开对象、跳年、导览与专题。
 */
export function App() {
  const { session } = useSession();
  const { data: chronology } = useChronology();
  const viewport = useViewport();
  const regionRef = useRef(defaultRegionBounds);
  const { state, latest, update, cover, enter, leave, restored } = useAtlasState(regionRef.current);
  const { data: exhibitions, error: exhibitionsError } = useExhibitions(Boolean(session.user));
  const { data: exhibitionView, error: exhibitionError } = useExhibition(
    state.lens === 'exhibition' ? state.exhibition || (exhibitions?.length === 1 ? exhibitions[0].id : null) : null,
    Boolean(session.user),
  );
  const exhibitionActive = state.lens === 'exhibition' && Boolean(state.exhibition) && !cover;
  const continuous = Boolean(exhibitionActive && exhibitionView?.exhibition.continuous);
  const noteOpener = useRef<((id: string) => void) | null>(null);
  const [originNote, setOriginNote] = useState<{ year?: number; scene?: string } | null>(null);
  const [returnTo, setReturnTo] = useState<{ exhibition: string; scene: string; spot: unknown; year: number; mark?: MapMark } | null>(null);
  const timeline = useMemo(() => exhibitionView ? compileExhibitionTimeline(exhibitionView) : [], [exhibitionView]);
  const [reading, setReading] = useState<{ id: string; exhibition: string; restored: number } | null>(null);
  const [lastRead, setLastRead] = useState<{ exhibition: string; scene: string } | null>(null);
  const [overrideYear, setOverrideYear] = useState<number | null>(null);
  const [mapExplore, setMapExplore] = useState(false);
  const [visibleMap, setVisibleMap] = useState('');
  const routeProgressRef = useRef(0);
  const exhibitionScroll = useRef<HTMLDivElement>(null);
  const canvasRedraw = useRef<(() => void) | null>(null);
  const redrawReady = useCallback((draw: (() => void) | null) => { canvasRedraw.current = draw; }, []);
  const readingId = reading?.exhibition === state.exhibition && reading.restored === restored ? reading.id : state.scene;
  const beat = timeline.find(item => item.scene.id === readingId || (readingId && item.scene.formerIds?.includes(readingId))) ?? timeline[0];
  const activeScene = beat?.scene;
  const comparing = activeScene?.kind === 'juxtapose' && activeScene.mode === 'split';
  const mapBeat = (!mapExplore && !comparing && timeline.find(item => item.scene.id === visibleMap)) || beat;
  const mapScene = mapBeat?.scene.kind === 'map' ? mapBeat.scene : null;
  const mapYear = exhibitionActive && mapBeat ? (comparing || (continuous && beat === mapBeat && mapScene) ? overrideYear ?? mapBeat.mapYear : mapBeat.mapYear) : state.year;
  // 图文幕可借用上一幅舆图，卷宗里的记载始终按读者打开它的那一幕归年。
  const folioYear = continuous ? originNote?.year ?? overrideYear ?? beat?.displayYear ?? mapYear : exhibitionActive && !comparing
    ? (timeline.find(b => b.scene.id === state.scene) ?? beat)?.displayYear ?? mapYear
    : mapYear;
  const layers = useMapLayers(mapYear, state.camera, state.legacy?.layer === 'place' || state.focus.startsWith('chgis-tgaz-'));
  const regionBounds = layers.index?.regionBounds || defaultRegionBounds;
  regionRef.current = regionBounds;
  const { registry, focusId, territory: selectedTerritory, division: selectedDivision, place: selectedPlace,
    dossier, dossierState, related, view: resolvedView, retryDossier, relationsError, retryRelations } = useFocus(
    exhibitionActive ? { ...state, year: folioYear } : state, layers, update);

  const currentScene = continuous ? originNote?.scene || activeScene?.id : undefined;
  const mapOrigin = state.lens === 'map' && focusId === returnTo?.mark?.objectId && state.year === returnTo?.year
    ? returnTo.mark : undefined;
  const pin = currentScene && resolvedView?.type === 'place'
    ? timeline.find(entry => entry.scene.id === currentScene && entry.scene.kind === 'map')?.pins.find(p => p.objectId === focusId)
    : mapOrigin;
  // The atlas can have dated records for a different dynasty and an undated point used by the exhibition.
  const view: ObjectView | null = pin && resolvedView
    ? { ...resolvedView, focus: { point: pin.lngLat, zoom: 6 }, nearestYear: undefined } : resolvedView;

  const minYear = chronology?.eras[0]?.startYear ?? layers.index?.dataset.minYear ?? -3400;
  const maxYear = chronology?.eras.at(-1)?.endYear ?? layers.index?.dataset.maxYear ?? 1912;
  const spine = useSpineWindow(chronology, state.year, minYear, maxYear);
  const search = useSearch(state.query, layers);

  const [paletteOpen, setPaletteOpen] = useState(Boolean(state.query));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [importId, setImportId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  useEffect(() => { if (!savedNotice) return; const timer = window.setTimeout(() => setSavedNotice(''), 5000); return () => window.clearTimeout(timer); }, [savedNotice]);
  const edit = (id: string) => { setSettingsOpen(false); setSavedNotice(''); setEditorId(id); };
  const beginImport = (id: string) => { setSettingsOpen(false); setSavedNotice(''); setImportId(id); };
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusNonce = useRef(0);
  const [trail, setTrail] = useState<Crumb[]>([]);
  const bookmark = useRef<(() => Bookmark) | null>(null);
  /** 读者把卷宗展开成了宽页。 */
  const [expanded, setExpanded] = useState(false);
  /** 手机端卷宗停靠态、此刻抽屉与年份跳转。 */
  const [folioSnap, setFolioSnap] = useState<FolioSnap>(state.pair || state.at ? 'full' : 'half');
  const [nowOpen, setNowOpen] = useState(false);
  const [yearJumpOpen, setYearJumpOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const returnCoordRef = useRef<{ year: number; camera: Camera } | null>(null);

  useEffect(() => {
    const entry = history.state;
    setTrail(entry?.trail || []); setMapExplore(false); setAutoPlay(false); setOverrideYear(null);
    if (entry?.reading) {
      setFolioSnap(entry.reading.snap);
      setExpanded(entry.reading.expanded);
      spine.setRange(entry.reading.range);
    } else if (latest.current.pair || latest.current.at) setFolioSnap('full');
    if (latest.current.focus.startsWith('chgis-tgaz-')) layers.setShowPlaces(true);
  }, [restored]);
  useEffect(() => {
    document.title = cover ? '九州长歌' : exhibitionActive && exhibitionView
      ? `${exhibitionView.exhibition.title} · 九州长歌` : `${compactYear(state.year)} 年 · 九州长歌`;
  }, [state.year, cover, exhibitionActive, exhibitionView]);

  /* ---------- 文明的资料 ---------- */
  const { data: topicView, error: topicError } = useTopic(state.lens === 'culture' && state.topic ? state.topic : null);
  const readingTopic = state.lens === 'culture' && topicView?.topic.id === state.topic ? topicView : null;

  /* ---------- 版式 ---------- */
  const pageKind: PageKind | null = cover || exhibitionActive ? null
    : state.lens === 'culture' ? (!state.topic ? 'gallery' : readingTopic?.topic.nodes.length ? 'tree' : 'article')
      : state.lens === 'map' ? null : state.lens;
  const folioShown = Boolean(focusId) && !cover;
  const layout = useMemo(() => layoutOf(pageKind, viewport.width, folioShown, expanded), [pageKind, viewport.width, folioShown, expanded]);
  const mobileOverlay = useMemo(() => {
    if (!viewport.mobile) return undefined;
    if (exhibitionActive && activeScene?.kind === 'map') {
      return { topPx: 54, bottomPx: Math.round(Math.max(210, viewport.height * 0.38)) };
    }
    const topPx = !folioShown && !pageKind ? 46 : 16;
    const bottomPx = folioShown && folioSnap !== 'full'
      ? folioSheetHeight(folioSnap, viewport.height) + 16
      : 144;
    return { topPx, bottomPx };
  }, [viewport.mobile, viewport.height, folioShown, folioSnap, pageKind, exhibitionActive, activeScene?.kind]);
  const compactArt = (viewport.width <= 900 && viewport.height > 540) || viewport.width / viewport.height <= 1.15;
  const padding = useMemo(() => {
    if (continuous) {
      if (mapExplore) return { left: 40, right: 40, top: 84, bottom: 90 };
      const edge = Math.round(Math.min(viewport.width * .055, 108));
      if (compactArt) return { left: 39, right: 39, top: viewport.height <= 650 ? 86 : 117, bottom: viewport.height <= 650 ? 88 : 112 };
      const short = viewport.height <= 540;
      return { left: Math.round(viewport.width * .235), right: edge, top: short ? 44 : 100,
        bottom: Math.round(viewport.height * (short ? .44 : .355)) };
    }
    if (exhibitionActive) {
      if (viewport.width < 800) return { left: 36, right: 36, top: 36, bottom: 66 };
      const caption = !mapExplore && mapScene?.captionPosition;
      const side = Math.round(viewport.width * .12);
      return { left: caption && caption !== 'right' ? side : 68, right: caption === 'right' ? side : 68, top: 74, bottom: 88 };
    }
    return mapPadding(viewport.width, layout, mobileOverlay);
  }, [viewport.width, viewport.height, viewport.mobile, layout, mobileOverlay, exhibitionActive, mapScene, mapExplore, continuous, compactArt]);
  const mastheadFits = !viewport.mobile && !cover && !exhibitionActive && pageKind !== 'gallery' && pageKind !== 'people' && pageKind !== 'exhibition' && (!viewport.wide || layout.map >= MASTHEAD);
  /* 展开与收起只在会改变版式时给出；对开是版式定的，收不回窄页 */
  const canExpand = !viewport.wide || layoutOf(pageKind, viewport.width, true, true).folio !== layoutOf(pageKind, viewport.width, true, false).folio;

  /* ---------- 镜头与打开对象 ---------- */
  const onCamera = useCallback((camera: Camera) => {
    const current = latest.current.camera;
    if (camera.lng !== current.lng || camera.lat !== current.lat || camera.zoom !== current.zoom) update({ camera }, true);
  }, [update, latest]);
  const focus = useCallback((target: ObjectView['focus'], fitVisibleMap = false) => {
    if (!target) return;
    setFocusRequest('bounds' in target ? { bounds: target.bounds, maximumZoom: target.maxZoom, nonce: ++focusNonce.current } : { point: target.point, zoom: target.zoom, fitVisibleMap, nonce: ++focusNonce.current });
  }, []);
  const open = useCallback((id: string) => { setTrail([]); setNowOpen(false); update({ focus: id, legacy: undefined }); }, [update]);
  const setYear = useCallback((year: number, replace = false) => update({ year: year === 0 ? 1 : year }, replace), [update]);

  const { setShowPlaces, setShowTerritories, setShowDivisions } = layers;
  const placesById = useMemo(() => new Map(layers.places.map(place => [place.id, place])), [layers.places]);
  const selectPlace = useCallback((id: string) => {
    const place = placesById.get(id);
    if (!place) return;
    setFolioSnap('peek');
    open(placeObjectId(place));
    setShowPlaces(true);
  }, [open, placesById, setShowPlaces]);
  const selectTerritory = useCallback((id: string) => {
    const territory = layers.frame.features.find(item => item.properties.id === id);
    if (territory) { setFolioSnap('peek'); open(territoryObjectId(territory)); setShowTerritories(true); }
  }, [open, layers.frame.features, setShowTerritories]);
  const selectDivision = useCallback((id: string) => {
    const division = layers.divisionFrame.features.find(item => item.properties.id === id);
    if (division) { setFolioSnap('peek'); open(divisionObjectId(division)); setShowDivisions(true); }
  }, [open, layers.divisionFrame.features, setShowDivisions]);
  const pickTerritory = (territory: Territory) => { selectTerritory(territory.properties.id); setFolioSnap('half'); focus({ bounds: territory.properties.bbox, maxZoom: 6 }); };
  const pickDivision = (division: Division) => { selectDivision(division.properties.id); setFolioSnap('half'); focus(divisionView(division).focus); };
  const pickPlace = (place: HistoricalPlace) => { selectPlace(place.id); setFolioSnap('half'); focus(placeView(place).focus); };

  const { data: points } = useEventPoints(state.year);
  const { data: culturePoints } = useCulturePoints(state.year);
  const pointOf = useCallback((id: string) => points?.features.find(feature => feature.properties.objectId === id)?.geometry.coordinates || null, [points]);

  /** 打开一个事件：时间跳到事件起年，镜头只在本年有点位时随行。 */
  const openEvent = (id: string, start: number | null) => {
    setTrail([]);
    setNowOpen(false);
    setFolioSnap('half');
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
  const { data: eventIndex } = useEventIndex();
  const openObject = (id: string) => {
    const entry = eventIndex?.items.find(item => item.id === id);
    if (entry) { openEvent(id, entry.startYear); return; }
    pendingJump.current = id;
    setFolioSnap('half');
    open(id);
    const point = pointOf(id);
    if (point) focus({ point, zoom: 6 });
  };
  const remember = () => {
    const mark = bookmark.current?.();
    const reading: Crumb = {
      id: focusId, title: mark?.title || view?.title || '', year: state.year, camera: state.camera,
      range: spine.range, pair: state.pair, at: state.at, snap: folioSnap, expanded, bookmark: mark,
    };
    history.replaceState({ ...history.state, reading, trail }, '');
    return reading;
  };
  const readNext = (id: string, year: number, pair?: string, at?: string) => {
    if (id === focusId && pair === state.pair && at === state.at) return;
    const next = [...trail, remember()];
    setTrail(next);
    if (viewport.mobile && (pair || at || folioSnap === 'peek')) setFolioSnap('full');
    update({ focus: id, year, pair, at, legacy: undefined });
    history.replaceState({ ...history.state, trail: next, fromFolio: true }, '');
  };
  const readingYear = (id: string) => {
    if (exhibitionActive || id === focusId) return state.year;
    const entry = eventIndex?.items.find(e => e.id === id);
    if (entry && (state.year < entry.startYear || state.year > (entry.endYear ?? entry.startYear))) return entry.startYear;
    return state.year;
  };
  /** 卷宗内跳转。正文提到的事件也沿用事件起年，特展中的镜头和年份保持不变。 */
  const openFromFolio = (id: string, target?: KnowledgeObject, at?: string) => {
    const bounds = !exhibitionActive && target?.type === 'event' && !covers(target.validTime, state.year) ? timeBounds(target.validTime) : null;
    const year = bounds?.start ?? readingYear(id);
    if (!target && !exhibitionActive && !eventIndex) pendingJump.current = id;
    readNext(id, year, undefined, at);
    const type = target?.type || dossier?.reading?.mentions.find(m => m.id === id)?.type;
    const point = target ? pointNear(target, year, true) : null;
    if (point && !exhibitionActive) focus({ point, zoom: 6 });
    if (!exhibitionActive && !target && (type === 'event' || type === 'place')) aimOnLoad.current = id;
    if (!exhibitionActive && type === 'place') setShowPlaces(true);
  };
  const goBack = () => {
    const previous = trail[trail.length - 1];
    if (!previous) return;
    if (history.state?.fromFolio) {
      remember();
      history.back();
      return;
    }
    setTrail(trail.slice(0, -1));
    update({ focus: previous.id, pair: previous.pair, at: previous.at, year: previous.year, camera: previous.camera });
    history.replaceState({ ...history.state, reading: previous, trail: trail.slice(0, -1) }, '');
    setFolioSnap(previous.snap);
    setExpanded(previous.expanded);
    spine.setRange(previous.range);
  };
  const closeFolio = () => { setOriginNote(null); setTrail([]); setExpanded(false); setFolioSnap('half'); update({ focus: '', legacy: undefined }); };
  const openFromLens = (id: string, year?: number) => { setTrail([]); setFolioSnap('full'); update(!exhibitionActive && year !== undefined && year !== state.year ? { focus: id, year } : { focus: id }); };

  /* ---------- 地图印记与此刻 ---------- */
  const marks = useMarks({ placement: mapOrigin, year: state.year, focusId, registry, topic: readingTopic, view, related, events: points, culture: culturePoints });
  /* 网址只带焦点、不带镜头时，卷宗数据到手后把镜头对准焦点；人物对准其经历的点位。逐事前进时卷宗换了事件，也用它跟上镜头 */
  const aimOnLoad = useRef(state.focus && !cameraInUrl() ? state.focus : '');
  /** 上一事、下一事：年份跳到那件事；卷宗正开着事件时一并换过去。 */
  const stepEvent = (entry: EventEntry) => {
    if (view?.type !== 'event') { setYear(entry.startYear); return; }
    setTrail([]);
    aimOnLoad.current = entry.id;
    update({ focus: entry.id, year: entry.startYear });
  };
  useEffect(() => {
    if (!aimOnLoad.current || view?.ref.id !== aimOnLoad.current) return;
    if (view.focus) { aimOnLoad.current = ''; focus(view.focus, true); return; }
    if (!related) return;
    aimOnLoad.current = '';
    const traces = marks.filter(mark => mark.kind === 'trace').map(mark => mark.lngLat);
    if (!traces.length) return;
    const lngs = traces.map(point => point[0]), lats = traces.map(point => point[1]);
    focus({ bounds: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)], maxZoom: 6 });
  });
  const onSelectMark = (id: string) => {
    if (view?.career?.some(item => item.id === id)) { openFromFolio(id, related?.objects.find(item => item.id === id)); return; }
    setFolioSnap('peek');
    openObject(id);
  };
  /* 年表中本年存续的政权，核对当年有无疆域记录。同一政权在年表里分两段且本年衔接时，只列较晚的一段 */
  const regimes: RegimeChip[] = useMemo(() => activeEntries(chronology, state.year).filter(entry => entry.kind === 'regime').filter((entry, _index, active) => !entry.objectId
    || !active.some(other => other !== entry && other.objectId === entry.objectId && other.startYear > entry.startYear)).map(entry => {
    const territory = entry.objectId ? layers.territories.find(item => territoryObjectId(item) === entry.objectId && item.properties.kind === 'polity') : undefined;
    return { id: entry.id, name: entry.name, objectId: entry.objectId, territory, pigment: territory ? layers.pigmentOf(territory) : undefined, selected: Boolean(entry.objectId && entry.objectId === focusId) };
  }), [chronology, state.year, layers.territories, layers.pigmentOf, focusId]);
  const focusSpan = view?.span ? { start: view.span.start, end: view.span.end }
    : view?.career?.length ? { start: Math.min(...view.career.map(step => step.start ?? Infinity)), end: Math.max(...view.career.map(step => step.start ?? -Infinity)) } : undefined;

  /* ---------- 透镜、特展、专题 ---------- */
  const setLens = (id: LensId) => { setNowOpen(false); update({ lens: id }); };
  const enterExhibition = (id: string, play = false, scene = '', resume = false) => {
    setOriginNote(null);
    setReturnTo(null);
    setVisibleMap('');
    setNowOpen(false);
    setTrail([]);
    setAutoPlay(play);
    setMapExplore(false);
    setOverrideYear(null);
    setReading(null);
    if (!exhibitionActive) {
      returnCoordRef.current = { year: state.year, camera: state.camera };
    }
    const patch = { lens: 'exhibition' as const, exhibition: id, scene, focus: '' };
    (cover ? enter : update)(patch);
    if (resume && exhibitionView?.exhibition.id === id) markReturn(exhibitionView.exhibition);
  };
  const rememberExhibition = () => {
    setLastRead(!continuous && beat && beat.index > 0 && beat.index < timeline.length - 1
      ? { exhibition: state.exhibition, scene: beat.scene.id } : null);
  };
  const exitExhibition = () => {
    setReturnTo(null);
    setOriginNote(null);
    rememberExhibition();
    setAutoPlay(false);
    setMapExplore(false);
    setOverrideYear(null);
    setReading(null);
    setTrail([]);
    const saved = returnCoordRef.current;
    returnCoordRef.current = null;
    update({
      lens: 'exhibition',
      exhibition: '',
      scene: '',
      focus: '',
      ...(saved ? { year: saved.year, camera: saved.camera } : {}),
    });
  };
  const syncScene = useCallback((id: string) => {
    if (latest.current.lens === 'exhibition' && latest.current.exhibition && !latest.current.focus && latest.current.scene !== id) {
      update({ scene: id, focus: '' }, true);
    }
  }, [latest, update]);
  const activeBeatChanged = useCallback((id: string) => {
    setReading({ id, exhibition: latest.current.exhibition, restored });
    setOverrideYear(null);
  }, [latest, restored]);
  const keepPlace = () => {
    if (continuous) setReturnTo({
      exhibition: state.exhibition, scene: beat.scene.id, spot: history.state?.longform, year: folioYear,
      mark: pin ? { key: 'exhibit:' + pin.objectId, objectId: pin.objectId, lngLat: pin.lngLat, kind: 'culture',
        label: pin.label, seal: '地', approximate: true, selected: true } : undefined,
    });
  };
  const returnToExhibition = () => {
    if (!returnTo) return;
    const origin = returnCoordRef.current;
    enterExhibition(returnTo.exhibition, false, returnTo.scene);
    returnCoordRef.current = origin;
    if (returnTo.spot) history.replaceState({ ...history.state, longform: returnTo.spot }, '');
  };
  const handleNextLink = (link: NextLink) => {
    keepPlace();
    rememberExhibition();
    setAutoPlay(false);
    setMapExplore(false);
    setOverrideYear(null);
    if (!continuous) returnCoordRef.current = null;
    if (link.kind === 'map') {
      update({ lens: 'map', exhibition: '', scene: '', focus: '', ...(link.year != null ? { year: link.year } : {}) });
    } else if (link.kind === 'object' && link.targetId) {
      const location = continuous && pin && link.targetId === pin.objectId
        ? { camera: { lng: pin.lngLat[0], lat: pin.lngLat[1], zoom: 6 } } : {};
      update({ lens: 'map', exhibition: '', scene: '', focus: link.targetId, ...location, ...(link.year != null ? { year: link.year } : {}) });
    } else if (link.kind === 'topic' && link.targetId) {
      update({ lens: 'culture', topic: link.targetId, exhibition: '', scene: '', focus: '' });
    } else if (link.kind === 'exhibition' && link.targetId) {
      enterExhibition(link.targetId, false);
    } else if (link.kind === 'lens' && link.lens) {
      update({ lens: link.lens, exhibition: '', scene: '', focus: '', ...(link.year != null ? { year: link.year } : {}) });
    }
  };

  const openFolioMap = (year: number, locate = false) => {
    if (!view) return;
    setTrail([]);
    if (locate) {
      setExpanded(false);
      if (viewport.mobile) setFolioSnap('peek');
    }
    if (pin && locate) {
      aimOnLoad.current = '';
      focus(view.focus, true);
    } else aimOnLoad.current = focusId;
    handleNextLink({ kind: 'object', label: view.title, targetId: focusId, year });
  };
  const curatedTerritories = useMemo(() => {
    if (!continuous) return layers.drawnTerritories;
    const allowed = new Set(mapScene?.highlightPolities.map(item => item.objectId));
    return layers.frame.loading ? [] : layers.drawnTerritories.filter(t => allowed.has(territoryObjectId(t)));
  }, [continuous, mapScene, layers.drawnTerritories, layers.frame.loading]);
  const theaterOverlay = useMemo<MapTheaterOverlay | undefined>(() => exhibitionActive ? {
    continuous, startCamera: mapBeat?.startCamera,
    camera: compactArt ? mapBeat?.mobileCamera ?? mapBeat?.camera : mapBeat?.camera, cameraPadding: padding, interactive: mapExplore, routeProgressRef, onRedrawReady: redrawReady,
    routes: mapBeat?.routes ?? [], echoRoutes: mapBeat?.echoRoutes ?? [], pins: mapBeat?.pins ?? [], showPins: Boolean(mapScene) && (!continuous || mapBeat === beat),
    highlightPolities: mapBeat?.highlightPolities ?? [], dimOtherPolities: mapBeat?.dimOtherPolities ?? false, hideZoomControls: !continuous || !mapExplore,
  } : undefined, [exhibitionActive, mapBeat, padding, mapExplore, redrawReady, mapScene, continuous, beat, compactArt]);
  /** 点专题树的节点：年份到节点处，焦点设为对象，对象或例证有点位时镜头随行。 */
  const openNode = (node: TopicNode) => {
    if (!node.objectId || !topicView) return;
    const year = topicView.years[node.id] ?? node.year ?? null;
    setTrail([]);
    setFolioSnap('full');
    update(year !== null && year !== state.year ? { focus: node.objectId, year } : { focus: node.objectId });
    const context = nodeContext(topicView, node.objectId);
    const point = topicFootprint([topicView.objects.find(item => item.id === node.objectId), ...(context?.exemplars || [])], year ?? state.year);
    if (point) focus({ point: [point.longitude, point.latitude], zoom: 5 }, true);
  };
  const nodeHere = readingTopic ? nodeContext(readingTopic, focusId) : null;

  const closePalette = () => { setPaletteOpen(false); if (state.query) update({ query: '' }, true); };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (editorId || importId || continuous) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (cover) enter(); setPaletteOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cover, enter, editorId, importId, continuous]);

  /* 对开时地图被盖住，手机全屏卷宗也放一幅定位小图 */
  const spot = useMemo<Spot | null>(() => {
    if (!(layout.spread || (viewport.mobile && folioSnap === 'full')) || !view) return null;
    if (view.focus && 'bounds' in view.focus) return { bounds: view.focus.bounds, shape: (selectedTerritory || selectedDivision)?.geometry };
    if (view.focus) return { points: [view.focus.point] };
    const node = nodeHere && readingTopic ? topicFootprint([readingTopic.objects.find(item => item.id === focusId), ...nodeHere.exemplars], state.year) : undefined;
    if (node) return { points: [[node.longitude, node.latitude]] };
    const traces = marks.filter(mark => mark.kind === 'trace').map(mark => mark.lngLat);
    return traces.length ? { points: traces } : null;
  }, [layout.spread, viewport.mobile, folioSnap, view?.ref.id, view?.focus, selectedTerritory, selectedDivision, nodeHere?.node.id, readingTopic, focusId, state.year, marks]);
  const backToMap = () => { if (continuous) { openFolioMap(folioYear, true); return; } setExpanded(false); setFolioSnap('peek'); update({ lens: 'map' }); if (view?.focus) focus(view.focus, true); };

  const currentEraName = eraAt(chronology?.eras, state.year)?.name || '';
  const hideMobileSpine = Boolean(viewport.mobile && (cover || exhibitionActive || (pageKind && ['gallery', 'tree', 'article', 'exhibition', 'sources', 'periods'].includes(pageKind))));
  const hideTabBar = Boolean(viewport.mobile && (cover || exhibitionActive || (folioShown && folioSnap === 'full')));
  const mobileContextBack = !viewport.mobile ? undefined
    : exhibitionActive ? (exhibitionView?.exhibition.title || '特展')
      : state.lens === 'exhibition' ? '特展'
        : state.lens === 'people' ? '人物'
          : state.lens === 'chronicle' ? '年表'
            : state.lens === 'culture' ? (readingTopic ? readingTopic.topic.title : '文明')
              : state.lens === 'variants' ? '异说'
                : state.lens === 'sources' ? '史料'
                  : state.lens === 'periods' ? '目录' : undefined;

  const className = ['atlas-app', folioShown && 'has-folio', layout.spread && 'is-spread', pageKind && `has-page page-${pageKind}`, exhibitionActive && 'in-exhibition', continuous && 'is-longform', continuous && mapScene && 'lf-map-visible', cover && 'on-cover', hideMobileSpine && 'hide-mobile-spine'].filter(Boolean).join(' ');
  const pick = (action: () => void) => { action(); setPaletteOpen(false); update({ query: '' }, true); };
  const sourceUrl = safeSourceUrl(layers.index?.dataset.sourceUrl);
  const layerToggles: LayerToggle[] = [
    { id: 'territories', label: '政权疆域', on: layers.showTerritories, toggle: () => layers.setShowTerritories(!layers.showTerritories) },
    { id: 'divisions', label: '内部区划', on: layers.showDivisions, toggle: () => layers.setShowDivisions(!layers.showDivisions) },
    { id: 'places', label: '历史地名', on: layers.showPlaces, toggle: () => layers.setShowPlaces(!layers.showPlaces) },
  ];

  const liveMap = (
    <HistoryMap
      places={exhibitionActive ? (!continuous && mapScene?.showPlaces ? layers.places : noPlaces) : (layers.showPlaces || search.active ? (search.active ? search.places : layers.places) : noPlaces)}
      territories={curatedTerritories}
      divisions={layers.divisionFrame.features}
      selected={exhibitionActive ? '' : (selectedPlace?.id || '')}
      selectedTerritory={exhibitionActive ? '' : (selectedTerritory?.properties.id || '')}
      selectedDivision={exhibitionActive ? '' : (selectedDivision?.properties.id || '')}
      camera={state.camera}
      regionBounds={regionBounds}
      showPlaces={exhibitionActive ? Boolean(!continuous && mapScene?.showPlaces) : (layers.showPlaces || search.active)}
      showTerritories={continuous ? !!curatedTerritories.length : exhibitionActive || (layers.showTerritories && !layers.loadError)}
      showDivisions={exhibitionActive ? Boolean(!continuous && mapScene?.showDivisions && layers.divisionState === 'ready') : (layers.showDivisions && layers.divisionState === 'ready')}
      hasVisibleDivisions={layers.divisionListing.hasVisible}
      focusRequest={focusRequest}
      padding={padding}
      onSelect={selectPlace}
      onSelectTerritory={continuous ? id => {
        const match = curatedTerritories.find(item => item.properties.id === id);
        if (match && mapExplore) noteOpener.current?.(territoryObjectId(match));
      } : selectTerritory}
      onSelectDivision={selectDivision}
      marks={exhibitionActive ? noMarks : marks}
      theater={theaterOverlay}
      onSelectObject={continuous ? id => noteOpener.current?.(id) : exhibitionActive ? id => { if (mapScene) syncScene(mapScene.id); openFromLens(id); } : onSelectMark}
      onVisibleDivisions={layers.onVisibleDivisions}
      onVisibleTerritories={layers.onVisibleTerritories}
      onCamera={onCamera}
      onResetHome={viewport.mobile && !exhibitionActive ? () => update({ camera: defaultCamera(viewport.width) }) : undefined}
    />
  );

  return <main className={className} style={{ '--page-w': `${layout.page}px`, ...(viewport.wide && folioShown ? { '--folio-w': `${layout.folio}px` } : {}) } as CSSProperties}>
    <div inert={Boolean(editorId || importId)}>
    <div ref={exhibitionScroll} className={exhibitionActive ? `ex-scroll${mapExplore ? ' is-exploring' : ''}${folioShown ? ' is-locked' : ''}${comparing ? ' is-comparing' : ''}${mapScene?.captionPosition === 'right' ? ' has-right-caption' : ''}` : undefined}
      tabIndex={exhibitionActive ? 0 : undefined} aria-label={exhibitionActive ? exhibitionView?.exhibition.title : undefined}>
      {liveMap}
      {exhibitionActive && <ExhibitionStage
        key={state.exhibition} view={exhibitionView} error={exhibitionError} sceneId={state.scene}
        noteOpener={noteOpener} registry={registry} mobile={viewport.mobile} hasFolio={Boolean(state.focus)}
        timeline={timeline} activeIndex={beat?.index ?? 0} restored={restored}
        onActiveScene={activeBeatChanged} onVisibleMap={setVisibleMap} onSyncScene={syncScene} onOverrideMapYear={setOverrideYear}
        mapYear={mapYear} mapExplore={mapExplore} onExploreChange={setMapExplore}
        scrollRef={exhibitionScroll} routeProgressRef={routeProgressRef} canvasRedraw={canvasRedraw}
        onCloseFolio={closeFolio} onExit={exitExhibition}
        onOpenObject={(id, year, origin) => { setOriginNote({ year, scene: origin }); openFromLens(id); }} onNextLink={handleNextLink} autoPlay={autoPlay}
      />}
    </div>

    {!cover && !exhibitionActive && returnTo && !folioShown && <button className="lf-rejoin" onClick={returnToExhibition}>‹　返回特展</button>}
    {!exhibitionActive && <Rail lens={state.lens} hasExhibitions={Boolean(exhibitions?.length || session.user)}
      onHome={() => { setReturnTo(null); setTrail([]); setNowOpen(false); leave(); }} onLens={setLens}
      onSearch={() => setPaletteOpen(true)} onSettings={() => setSettingsOpen(true)} layers={layerToggles}
      mobile={viewport.mobile} era={currentEraName} year={state.year} ganzhiText={ganzhi(state.year)}
      nowOpen={nowOpen} showNowTrigger={state.lens === 'map'}
      onOpenYear={() => setYearJumpOpen(true)} onToggleNow={() => setNowOpen(value => !value)} hideTabBar={hideTabBar} />}

    {viewport.mobile && !cover && !exhibitionActive && state.lens === 'map' && !folioShown && <MobileNowStrip
      year={state.year} regimes={regimes} events={eventIndex?.items || null}
      politiesCount={layers.loadError || layers.loading ? null : layers.polityRows.length}
      coverageGaps={layers.coverageGaps} onOpenSheet={() => setNowOpen(true)} onStepEvent={stepEvent} />}

    {mastheadFits && <Masthead year={state.year} minYear={minYear} maxYear={maxYear} onYear={setYear} chronology={chronology} registry={registry}
      polities={layers.polityRows} regimes={regimes} events={eventIndex?.items || null}
      focusId={focusId} onOpenObject={openObject} onStepEvent={stepEvent} polityState={layers.loadError ? 'error' : layers.loading ? 'loading' : 'ready'} onRetry={layers.retry}
      selectedEntity={selectedTerritory?.properties.entityId || ''} onSelectPolity={pickTerritory}
      divisions={layers.divisionListing.items} divisionLabel={layers.divisionLabel} divisionState={layers.divisionState}
      selectedDivision={selectedDivision?.properties.id || ''} onSelectDivision={pickDivision} coverageGaps={layers.coverageGaps} />}

    <div inert={Boolean(viewport.mobile && folioShown)}>
      {state.lens === 'chronicle' && <ChronicleLens range={spine.range || spine.eraRange} year={state.year} registry={registry} focusId={focusId}
        events={eventIndex?.items || null} onOpen={openFromLens} onClose={() => setLens('map')} />}
      {state.lens === 'people' && !cover && <PeopleWall focusId={focusId} year={state.year} era={spine.era}
        onPair={(focus, pair) => { setTrail([]); setFolioSnap('full'); update({ focus, pair }); }}
        onOpen={id => openFromLens(id)} onClose={() => setLens('map')} />}
      {state.lens === 'variants' && <VariantsLens range={spine.eraRange} era={spine.era?.name || ''} registry={registry} focusId={focusId}
        onOpen={id => openFromLens(id)} onClose={() => setLens('map')} />}
      {state.lens === 'culture' && !cover && <CultureLens registry={registry} year={state.year} chronology={chronology} topicId={state.topic} view={topicView} viewError={topicError}
        focusId={focusId} onTopic={id => update({ topic: id })} onNode={openNode} onOpen={id => openFromLens(id)} onYear={year => setYear(year)} onClose={() => setLens('map')} mobile={viewport.mobile} />}
      {state.lens === 'exhibition' && !state.exhibition && !cover && <ExhibitionHall exhibitions={exhibitions} view={exhibitionView} error={exhibitionsError}
        resume={lastRead?.exhibition === exhibitionView?.exhibition.id ? lastRead?.scene : undefined}
        onEnterExhibition={enterExhibition} onClose={() => setLens('map')} />}
      {state.lens === 'periods' && <PeriodsLens year={state.year} registry={registry}
        onGo={(start, end, hasRecords) => { spine.setRange({ start, end }); update({ year: start, lens: hasRecords ? 'chronicle' : 'map' }); }} onClose={() => setLens('map')} />}
      {state.lens === 'sources' && <SourcesLens registry={registry} onOpen={id => openFromLens(id)} onClose={() => setLens('map')} />}
    </div>
    {exhibitionActive && folioShown && !viewport.mobile && (
      <div className="ex-folio-backdrop" onPointerDown={closeFolio} aria-hidden="true" />
    )}

    {!view && folioShown && <section className={`folio folio-pending ${viewport.mobile ? 'is-' + folioSnap : ''}`} aria-label="卷宗">
      <header className="folio-top">
        {trail.length ? <button type="button" className="folio-back" onClick={goBack}>‹ {trail.at(-1)?.title}</button> : <span />}
        <button type="button" className="icon-button" onClick={closeFolio} aria-label="关闭卷宗"><CrossIcon /></button>
      </header>
      {dossierState === 'unavailable' ? <p className="folio-quiet" role="alert">卷宗暂不可读。
        <button type="button" className="text-button" onClick={retryDossier}>重新加载</button></p>
        : <p className="folio-quiet" role="status">正在调取卷宗…</p>}
    </section>}
    {view && folioShown && <Folio key={JSON.stringify([focusId, state.pair, state.at])} ref={bookmark}
      saved={history.state?.reading?.bookmark} pairId={state.pair} at={state.at}
      backId={trail.at(-1)?.pair ? undefined : trail.at(-1)?.id}
      retryRelations={relationsError ? retryRelations : undefined}
      url={(id, pair, at) => atlasUrl({ ...state, focus: id, year: readingYear(id), pair, at })}
      onPair={other => readNext(focusId, state.year, other.id)}
      view={view} registry={registry} year={folioYear} dossier={dossier} dossierState={dossierState} related={related}
      onEdit={session.user && dossier && registry ? () => edit(focusId) : undefined}
      roomy={layout.roomy} columns={layout.columns} expanded={expanded} onExpand={canExpand ? () => { setExpanded(!expanded); aimOnLoad.current = focusId; } : undefined}
      locator={spot ? <Locator spot={spot} onOpen={backToMap} /> : undefined}
      back={trail[trail.length - 1]?.title || (!state.pair && (continuous || returnTo) ? '返回特展' : undefined)}
      onBack={trail.length ? goBack : continuous ? closeFolio : returnToExhibition} onOpen={openFromFolio}
      onYear={year => exhibitionActive ? openFolioMap(year) : setYear(year)}
      onClose={closeFolio} onFocus={() => {
        if (exhibitionActive) { openFolioMap(folioYear, true); return; }
        if (viewport.mobile) {
          if (state.lens !== 'map') update({ lens: 'map' });
          setFolioSnap('peek');
          focus(view.focus, true);
        } else focus(view.focus);
      }}
      onTopic={place => { keepPlace(); setTrail([]); update({ lens: 'culture', exhibition: '', scene: '', topic: place.topicId, focus: place.via || view.ref.id }); }}
      currentScene={currentScene} onExhibition={(id, scene) => { remember(); enterExhibition(id, false, scene); }}
      lead={nodeHere ? <NodeSection context={nodeHere} registry={registry} onNode={openNode} onOpen={openFromFolio} onTopic={id => update({ topic: id })} /> : undefined}
      mobile={viewport.mobile} viewportWidth={viewport.width} snap={folioSnap} onSnap={setFolioSnap} contextBack={mobileContextBack} />}

    {!exhibitionActive && <TimeSpine chronology={chronology} year={state.year} minYear={minYear} maxYear={maxYear} changeYears={layers.index?.changeYears || []} onYear={setYear}
      range={spine.range} onRange={spine.setRange} focusId={focusId} focusSpan={focusSpan} compact={!viewport.wide} />}

    {layers.loading && !cover && !exhibitionActive && <div className="map-toast" role="status"><span className="loading-dot" />正在展开 {compactYear(state.year)} 年</div>}
    {!exhibitionActive && <footer className="attribution">
      <a href={sourceUrl} target="_blank" rel="noreferrer">Cliopatria · CC BY 4.0</a>
      {layers.divisionIndex && <a href={safeSourceUrl(layers.divisionIndex.dataset.sourceUrl)} target="_blank" rel="noreferrer">CHGIS</a>}
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">Terrain Tiles</a>
    </footer>}

    {cover && <Cover chronology={chronology} exhibitions={exhibitions || []} events={eventIndex?.items || null}
      onPerson={(id, year) => enter({ lens: 'people', focus: id, ...(year !== null ? { year } : {}) })}
      onEvent={(id, year) => { aimOnLoad.current = id; enter({ focus: id, year }); }}
      onQuestion={(topic, focus) => enter({ lens: 'culture', topic, ...(focus ? { focus } : {}) })}
      onEra={era => enter({ year: Math.max(era.startYear, layers.index?.dataset.minYear ?? era.startYear), camera: defaultCamera(viewport.width) })}
      onTopic={id => enter({ lens: 'culture', topic: id })} onCulture={() => enter({ lens: 'culture', topic: '' })}
      onExhibition={enterExhibition} onExhibitions={() => enter({ lens: 'exhibition' })} onEnter={() => enter()} />}
    {paletteOpen && !cover && <CommandPalette year={state.year} query={state.query} onQuery={value => update({ query: value }, true)} registry={registry} chronology={chronology}
      territories={search.territories} divisions={search.divisions} places={search.places} objects={search.objects}
      onPickTerritory={item => pick(() => pickTerritory(item))} onPickDivision={item => pick(() => pickDivision(item))}
      onPickPlace={item => pick(() => pickPlace(item))} onPickObject={id => pick(() => openObject(id))} onClose={closePalette} />}
    {viewport.mobile && nowOpen && !cover && <MobileNowSheet year={state.year} minYear={minYear} maxYear={maxYear} onYear={setYear} chronology={chronology} registry={registry}
      polities={layers.polityRows} regimes={regimes} events={eventIndex?.items || null}
      focusId={focusId} onOpenObject={openObject} onStepEvent={stepEvent} polityState={layers.loadError ? 'error' : layers.loading ? 'loading' : 'ready'} onRetry={layers.retry}
      selectedEntity={selectedTerritory?.properties.entityId || ''} onSelectPolity={pickTerritory}
      divisions={layers.divisionListing.items} divisionLabel={layers.divisionLabel} divisionState={layers.divisionState}
      selectedDivision={selectedDivision?.properties.id || ''} onSelectDivision={pickDivision} coverageGaps={layers.coverageGaps} onClose={() => setNowOpen(false)} />}
    {viewport.mobile && yearJumpOpen && !cover && <YearJumpModal year={state.year} minYear={minYear} maxYear={maxYear} chronology={chronology} onYear={setYear} onClose={() => setYearJumpOpen(false)} />}
    {savedNotice && <p className="saved-notice" role="status">{savedNotice}</p>}
    {settingsOpen && <Settings onClose={() => setSettingsOpen(false)} layers={layerToggles} registry={registry} onEdit={edit} onImport={beginImport}
      territoryIndex={layers.index} divisionIndex={layers.divisionIndex} places={layers.placeData} chronology={chronology}
      onLens={id => { setSettingsOpen(false); if (cover) enter({ lens: id }); else setLens(id); }} />}
    </div>
    {editorId && registry && <Editor id={editorId} registry={registry} onClose={() => { setEditorId(null); invalidateKnowledge(); }} onSaved={id => { setEditorId(null); setSavedNotice('资料已保存。'); if (cover) enter({ focus: id }); else open(id); }} />}
    {importId && <ImportWorkspace id={importId} onClose={() => setImportId(null)} onOpen={id => { setImportId(null); if (cover) enter({ focus: id }); else open(id); }} />}
  </main>;
}
