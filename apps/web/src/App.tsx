import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HistoryMap, type FocusRequest } from './HistoryMap';
import { atlasUrl, defaultRegionBounds, homeCamera, readAtlasState, regionCamera, safeSourceUrl, useAtlas, type AtlasState, type Camera, type HistoricalPlace } from './atlas';
import { useTerritories, useTerritoryIndex, type Territory } from './territories';
import { divisionLevelForZoom, useDivisionIndex, useDivisions, type Division, type DivisionLevel } from './divisions';
import { useChronology, useObjectTypes, useTerritoryEntity } from './lib/catalog';
import { divisionObjectId, divisionView, knowledgeView, pigmentIndex, pigments, placeObjectId, placeView, territoryObjectId, territoryView, type ObjectView } from './lib/objects';
import { covers, pointNear, timeBounds, useDossier, useRelations, type KnowledgeObject } from './lib/knowledge';
import { compactYear } from './lib/time';
import { Folio, type DossierState } from './components/Folio';
import { NowPanel, type PolityRow } from './components/NowPanel';
import { SearchBox } from './components/SearchBox';
import { TimeSpine } from './components/TimeSpine';
import { AboutPanel } from './components/AboutPanel';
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

/** 每个政权按名称稳定取一种矿彩；同一年范围相交的政权若撞色，依次错开。 */
function assignPigments(features: Territory[]) {
  const chosen = new Map<string, number>();
  const placed: { bbox: [number, number, number, number]; index: number }[] = [];
  const ordered = uniqueEntities(features).sort((a, b) => {
    const area = (t: Territory) => Math.abs((t.properties.bbox[2] - t.properties.bbox[0]) * (t.properties.bbox[3] - t.properties.bbox[1]));
    return area(b) - area(a);
  });
  for (const feature of ordered) {
    let index = pigmentIndex(feature.properties.name);
    const near = placed.filter(item => overlaps(item.bbox, feature.properties.bbox)).map(item => item.index);
    for (let attempt = 0; attempt < pigments.length && near.includes(index); attempt += 1) index = (index + 1) % pigments.length;
    chosen.set(feature.properties.entityId, index);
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
  const [trail, setTrail] = useState<{ id: string; title: string }[]>([]);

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
    if (index && !new URLSearchParams(window.location.search).has('year')) update({ year: Math.max(index.dataset.minYear, Math.min(1820, index.dataset.maxYear)) }, true);
  }, [index, update]);

  const pigmentMap = useMemo(() => assignPigments(frame.features), [frame.features]);
  const coloredTerritories = useMemo(() => frame.features.map(feature => ({
    ...feature, properties: { ...feature.properties, color: pigments[pigmentMap.get(feature.properties.entityId) ?? 0] },
  })), [frame.features, pigmentMap]);
  const pigmentOf = useCallback((territory: Territory) => pigments[pigmentMap.get(territory.properties.entityId) ?? 0], [pigmentMap]);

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
  const view: ObjectView | null = selectedTerritory ? territoryView(selectedTerritory, state.year, pigmentOf(selectedTerritory), entityDetail)
    : selectedDivision ? divisionView(selectedDivision)
      : selectedPlace ? placeView(selectedPlace)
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

  const minYear = index?.dataset.minYear ?? -3400;
  const maxYear = index?.dataset.maxYear ?? 1912;
  const loading = !indexError && frame.loading;
  const loadError = indexError || frame.error;
  const divisionState = !showDivisions ? 'off' : divisionIndexError || divisionFrame.error ? 'error' : divisionFrame.loading ? 'loading' : 'ready';
  const padding = wide ? { left: 360, right: view ? 400 : 60, top: 100, bottom: 120 } : { left: 24, right: 24, top: 120, bottom: view ? 340 : 140 };

  const onCamera = useCallback((camera: Camera) => {
    if (camera.lng !== latest.current.camera.lng || camera.lat !== latest.current.camera.lat || camera.zoom !== latest.current.camera.zoom) update({ camera }, true);
  }, [update]);
  const sameIds = (previous: string[], ids: string[]) => previous.length === ids.length && previous.every((id, i) => id === ids[i]);
  const onVisibleTerritories = useCallback((ids: string[]) => { ids.sort(); setVisibleIds(previous => sameIds(previous, ids) ? previous : ids); }, []);
  const onVisibleDivisions = useCallback((ids: string[]) => { ids.sort(); setVisibleDivisionIds(previous => sameIds(previous, ids) ? previous : ids); }, []);
  const focus = useCallback((target: ObjectView['focus']) => {
    if (!target) return;
    setFocusRequest('bounds' in target ? { bounds: target.bounds, maximumZoom: target.maxZoom, nonce: ++focusNonce.current } : { point: target.point, zoom: target.zoom, nonce: ++focusNonce.current });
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
    if (view) setTrail(previous => [...previous, { id: view.ref.id, title: view.title }]);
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
    update({ focus: previous.id });
  };
  const closeFolio = () => { setTrail([]); update({ focus: '', legacy: undefined }); };
  const setYear = useCallback((year: number, replace = false) => update({ year: year === 0 ? 1 : year }, replace), [update]);

  const sourceUrl = safeSourceUrl(index?.dataset.sourceUrl);
  return <main className={`atlas-app ${view ? 'has-folio' : ''}`}>
    <HistoryMap
      places={showPlaces || query ? (query ? placeMatches : activePlaces) : []} territories={coloredTerritories} divisions={divisionFrame.features}
      selected={selectedPlace?.id || ''} selectedTerritory={selectedTerritory?.properties.id || ''} selectedDivision={selectedDivision?.properties.id || ''}
      camera={state.camera} regionBounds={regionBounds} showPlaces={showPlaces || Boolean(query)} showTerritories={showTerritories && !loading && !loadError}
      showDivisions={showDivisions && divisionState === 'ready'} hasVisibleDivisions={divisionListing.hasVisible}
      focusRequest={focusRequest} padding={padding} onSelect={selectPlace} onSelectTerritory={selectTerritory}
      onSelectDivision={selectDivision} onVisibleDivisions={onVisibleDivisions} onVisibleTerritories={onVisibleTerritories} onCamera={onCamera}
    />

    <header className="topbar">
      <a className="brand" href="/" onClick={event => { event.preventDefault(); setTrail([]); update({ query: '', focus: '', legacy: undefined, camera: homeCamera }); }}>
        <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
        <span><b>九州长歌</b><small>史前至一九一二 · 中国及周边</small></span>
      </a>
      <nav className="lenses" aria-label="视图">
        <span className="lens is-active" aria-current="page">地图</span>
        <i aria-hidden="true" />
        <button type="button" className="lens" onClick={() => setAboutOpen(true)}>数据说明</button>
      </nav>
      <SearchBox year={state.year} query={state.query} onQuery={value => update({ query: value }, true)} registry={registry}
        territories={territoryMatches} divisions={divisionMatches} places={placeMatches}
        onPickTerritory={pickTerritory} onPickDivision={pickDivision} onPickPlace={pickPlace} />
      <div className="layer-chips" role="group" aria-label="图层">
        <button type="button" aria-pressed={showTerritories} onClick={() => setShowTerritories(!showTerritories)}>疆域</button>
        <button type="button" aria-pressed={showDivisions} onClick={() => setShowDivisions(!showDivisions)}>区划</button>
        <button type="button" aria-pressed={showPlaces} onClick={() => setShowPlaces(!showPlaces)}>地名</button>
      </div>
      <button type="button" className="now-toggle" onClick={() => setNowOpen(!nowOpen)} aria-expanded={nowOpen}>此刻</button>
    </header>

    <NowPanel year={state.year} chronology={chronology} registry={registry} polities={polityRows}
      polityState={loadError ? 'error' : loading ? 'loading' : 'ready'} onRetry={() => { if (indexError) retryIndex(); else frame.retry(); }}
      selectedEntity={selectedTerritory?.properties.entityId || ''} onSelectPolity={pickTerritory}
      divisions={divisionListing.items} divisionLabel={divisionLabel} divisionState={divisionState}
      selectedDivision={selectedDivision?.properties.id || ''} onSelectDivision={pickDivision}
      coverageGaps={coverageGaps} open={nowOpen} onClose={() => setNowOpen(false)} />

    {view && <Folio view={view} registry={registry} year={state.year} dossier={dossier} dossierState={dossierState} related={related}
      back={trail[trail.length - 1]?.title} onBack={goBack} onOpen={openFromFolio} onYear={year => setYear(year)}
      onClose={closeFolio} onFocus={() => focus(view.focus)} />}

    <TimeSpine chronology={chronology} year={state.year} minYear={minYear} maxYear={maxYear} changeYears={index?.changeYears || []} onYear={setYear} />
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
