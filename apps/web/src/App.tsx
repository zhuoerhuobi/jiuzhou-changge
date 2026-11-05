import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { HistoryMap, type FocusRequest } from './HistoryMap';
import { atlasUrl, defaultRegionBounds, homeCamera, placeType, readAtlasState, regionCamera, safeSourceUrl, useAtlas, yearLabel, type AtlasState, type Camera, type HistoricalPlace } from './atlas';
import { useTerritories, useTerritoryIndex, type Territory } from './territories';
import { divisionLevelForZoom, divisionType, useDivisionIndex, useDivisions, type Division, type DivisionLevel } from './divisions';

function SearchIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>; }
function CrossIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>; }
function LocateIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="1" /></svg>; }

function dateSpan(start: number, end: number) {
  return start === end ? `${yearLabel(start)} 年` : `${yearLabel(start)} — ${yearLabel(end)} 年`;
}

function PlaceDetail({ place, onClose }: { place: HistoricalPlace; onClose: () => void }) {
  const source = safeSourceUrl(place.sourceUrl);
  return <section className="place-detail" aria-label={`${place.name}地点详情`}>
    <div className="detail-topline"><span>地点档案</span><button className="icon-button" type="button" onClick={onClose} aria-label="关闭地点详情"><CrossIcon /></button></div>
    <p className="place-kind"><i />{placeType(place)}</p>
    <h2>{place.name}</h2>
    {place.romanizedName && <p className="romanized">{place.romanizedName}</p>}
    <dl className="place-facts">
      <div><dt>记录年代</dt><dd>{dateSpan(place.startYear, place.endYear)}</dd></div>
      {place.parentName && <div><dt>所属地区</dt><dd>{place.parentName}</dd></div>}
      <div><dt>地理位置</dt><dd>{place.longitude.toFixed(3)}° E · {place.latitude.toFixed(3)}° N</dd></div>
    </dl>
    {place.note && <p className="place-note">{place.note}</p>}
    {source && <a className="source-link" href={source} target="_blank" rel="noreferrer">查看原始记录 <span aria-hidden="true">↗</span></a>}
  </section>;
}

function TerritoryDetail({ territory, onClose, onFocus }: { territory: Territory; onClose: () => void; onFocus: () => void }) {
  const item = territory.properties;
  const source = safeSourceUrl(item.sourceUrl);
  const wikipedia = safeSourceUrl(item.wikipediaUrl || undefined);
  return <section className="place-detail territory-detail" aria-label={`${item.name}疆域详情`}>
    <div className="detail-topline"><span>国家与势力</span><button className="icon-button" type="button" onClick={onClose} aria-label="关闭疆域详情"><CrossIcon /></button></div>
    <p className="place-kind"><i style={{ background: item.color }} />{item.kind === 'relation' ? '势力范围' : '国家与政权'}</p>
    <h2>{item.name}</h2>
    {item.nativeName && item.nativeName !== item.name && <p className="romanized">{item.nativeName}</p>}
    <dl className="place-facts"><div><dt>这版疆域的年代</dt><dd>{dateSpan(item.startYear, item.endYear)}</dd></div></dl>
    <p className="place-note">这是来源提供的概略范围，边界和实际控制程度尚未逐段核实。</p>
    {item.calibrationNote && <p className="place-note">{item.calibrationNote}</p>}
    <button className="focus-territory" type="button" onClick={onFocus}><LocateIcon />定位这片疆域</button>
    {source && <a className="source-link" href={source} target="_blank" rel="noreferrer">查看数据出处 <span aria-hidden="true">↗</span></a>}
    {wikipedia && <a className="related-link" href={wikipedia} target="_blank" rel="noreferrer">阅读相关历史 ↗</a>}
    {item.calibrationSources?.map(reference => {
      const url = safeSourceUrl(reference.url);
      return url && <a className="related-link" key={url} href={url} target="_blank" rel="noreferrer">勘正依据 · {reference.title} ↗</a>;
    })}
  </section>;
}

function DivisionDetail({ division, onClose, onFocus }: { division: Division; onClose: () => void; onFocus: () => void }) {
  const item = division.properties;
  const source = safeSourceUrl(item.sourceUrl);
  return <section className="place-detail division-detail" aria-label={`${item.name}区划详情`}>
    <div className="detail-topline"><span>{item.level === 'polity' ? '政权边界' : '内部区划'}</span><button className="icon-button" type="button" onClick={onClose} aria-label="关闭区划详情"><CrossIcon /></button></div>
    <p className="place-kind"><i />{divisionType(item)}</p>
    <h2>{item.name}</h2>
    {item.romanizedName && <p className="romanized">{item.romanizedName}</p>}
    <dl className="place-facts">
      <div><dt>{item.snapshotYear ? '区划快照' : '这条区划记录的年代'}</dt><dd>{item.snapshotYear ? `${yearLabel(item.snapshotYear)} 年` : dateSpan(item.startYear, item.endYear)}</dd></div>
      {item.parentName && <div><dt>上级隶属</dt><dd>{item.parentName}</dd></div>}
      {item.provinceName && item.provinceName !== item.parentName && <div><dt>所属区域</dt><dd>{item.provinceName}</dd></div>}
      <div><dt>资料来源</dt><dd>{item.sourceLabel}</dd></div>
    </dl>
    {!item.snapshotYear && item.level !== 'polity' && <p className="place-note">此时序区划图层主要收录华南及东南地区。</p>}
    <button className="focus-territory" type="button" onClick={onFocus}><LocateIcon />定位这片区划</button>
    {source && <a className="source-link" href={source} target="_blank" rel="noreferrer">查看数据出处 <span aria-hidden="true">↗</span></a>}
  </section>;
}

function uniqueEntities(features: Territory[]) {
  const entities = new Map<string, Territory>();
  for (const feature of features) {
    const key = `${feature.properties.kind}:${feature.properties.entityId}`;
    if (!entities.has(key)) entities.set(key, feature);
  }
  return [...entities.values()].sort((a, b) => {
    if (a.properties.kind !== b.properties.kind) return a.properties.kind === 'polity' ? -1 : 1;
    return a.properties.name.localeCompare(b.properties.name, 'zh-CN');
  });
}

function distanceFromCamera(territory: Territory, camera: Camera) {
  const [longitude, latitude] = territory.properties.labelPoint;
  const eastWest = (longitude - camera.lng) * Math.cos((latitude + camera.lat) * Math.PI / 360);
  return eastWest * eastWest + (latitude - camera.lat) ** 2;
}

export function App() {
  const { data: placeData, error: placeError, retry: retryPlaces } = useAtlas();
  const { index, error: indexError, retry: retryIndex } = useTerritoryIndex();
  const { index: divisionIndex, error: divisionIndexError, retry: retryDivisionIndex } = useDivisionIndex();
  const regionBounds = index?.regionBounds || defaultRegionBounds;
  const regionRef = useRef(regionBounds);
  regionRef.current = regionBounds;
  const [state, setState] = useState(readAtlasState);
  const latest = useRef(state);
  latest.current = state;
  const frame = useTerritories(state.year, index);
  const divisionFrame = useDivisions(state.year, divisionIndex);
  const [yearInput, setYearInput] = useState(String(state.year));
  const [yearError, setYearError] = useState('');
  const [showPlaces, setShowPlaces] = useState(Boolean(state.place));
  const [showTerritories, setShowTerritories] = useState(true);
  const [showDivisions, setShowDivisions] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [visibleDivisionIds, setVisibleDivisionIds] = useState<string[]>([]);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [limit, setLimit] = useState(state.query.trim() ? 40 : 4);
  const [divisionLimit, setDivisionLimit] = useState(20);
  const focusNonce = useRef(0);

  const update = useCallback((patch: Partial<AtlasState>, replace = false) => {
    const next = { ...latest.current, ...patch, camera: regionCamera(patch.camera || latest.current.camera, regionRef.current) };
    latest.current = next;
    const url = atlasUrl(next);
    if (`${window.location.pathname}${window.location.search}` !== url) window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
    setState(next);
  }, []);

  useEffect(() => {
    const restore = () => {
      const next = readAtlasState();
      latest.current = next;
      setState(next);
      if (next.place) setShowPlaces(true);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => { setYearInput(String(state.year)); setYearError(''); }, [state.year]);
  useEffect(() => { document.title = `${yearLabel(state.year)}年 · 九州长歌历史疆域`; }, [state.year]);
  useEffect(() => { setLimit(state.query.trim() ? 40 : 4); setDivisionLimit(20); }, [state.year, state.query]);
  useEffect(() => {
    if (index && !new URLSearchParams(window.location.search).has('year')) {
      update({ year: Math.max(index.dataset.minYear, Math.min(1820, index.dataset.maxYear)) }, true);
    }
  }, [index, update]);

  const query = state.query.trim().toLocaleLowerCase();
  const activePlaces = useMemo(() => placeData?.places.filter(place => place.startYear <= state.year && place.endYear >= state.year) || [], [placeData, state.year]);
  const placeMatches = useMemo(() => query ? activePlaces.filter(place => `${place.name} ${place.romanizedName || ''} ${place.parentName || ''}`.toLocaleLowerCase().includes(query)) : activePlaces, [activePlaces, query]);
  const visibleTerritories = useMemo(() => {
    const visible = new Set(visibleIds);
    return uniqueEntities(frame.features.filter(feature => visible.has(feature.properties.id)))
      .sort((a, b) => distanceFromCamera(a, state.camera) - distanceFromCamera(b, state.camera));
  }, [frame.features, visibleIds, state.camera]);
  const territoryMatches = useMemo(() => query
    ? uniqueEntities(frame.features.filter(feature => `${feature.properties.name} ${feature.properties.nativeName}`.toLocaleLowerCase().includes(query)))
    : visibleTerritories, [query, frame.features, visibleTerritories]);
  const regionalCount = useMemo(() => uniqueEntities(frame.features).length, [frame.features]);
  const coverageGaps = useMemo(() => [...new Set(index?.coverageGaps
    ?.filter(gap => gap.startYear <= state.year && gap.endYear >= state.year).map(gap => gap.name) || [])], [index, state.year]);
  const hasRelations = frame.features.some(feature => feature.properties.kind === 'relation');
  const autoDivisionLevel = divisionLevelForZoom(state.camera.zoom);
  const divisionListing = useMemo(() => {
    const visible = new Set(visibleDivisionIds);
    const candidates = divisionFrame.features.filter(division => visible.has(division.properties.id));
    const preferred: DivisionLevel[] = autoDivisionLevel === 'county' ? ['county', 'prefecture', 'province'] : autoDivisionLevel === 'prefecture' ? ['prefecture', 'province'] : ['province'];
    const visibleLevel = preferred.find(item => candidates.some(division => division.properties.level === item));
    const level = visibleLevel || preferred.find(item => divisionFrame.features.some(division => division.properties.level === item))
      || (divisionFrame.features.some(division => division.properties.level === 'polity') ? 'polity' : null);
    const matches = query ? divisionFrame.features.filter(division => {
      const item = division.properties;
      return `${item.name} ${item.romanizedName || ''} ${item.parentName || ''} ${item.provinceName || ''}`.toLocaleLowerCase().includes(query);
    }) : candidates.filter(division => division.properties.level === visibleLevel || division.properties.level === 'polity');
    return { matches, level, hasVisible: candidates.length > 0 };
  }, [query, divisionFrame.features, visibleDivisionIds, autoDivisionLevel]);
  const divisionMatches = divisionListing.matches;
  const searchResultCount = territoryMatches.length + divisionMatches.length + placeMatches.length;
  const displayedResultCount = query ? searchResultCount : territoryMatches.length;
  const divisionLevelLabel = divisionListing.level ? divisionIndex?.levels.find(level => level.id === divisionListing.level)?.label || ({ province: '州 / 路 / 省', prefecture: '府 / 州 / 郡', county: '县级区划', polity: '政权' }[divisionListing.level]) : '';
  const selectedPlace = activePlaces.find(place => place.id === state.place);
  const selectedTerritory = frame.features.find(territory => territory.properties.id === state.territory);
  const selectedDivision = divisionFrame.features.find(division => division.properties.id === state.division);
  const minYear = index?.dataset.minYear ?? -3400;
  const maxYear = index?.dataset.maxYear ?? 1912;
  const sliderYear = Math.max(minYear, Math.min(state.year, maxYear));
  const loading = !indexError && frame.loading;
  const loadError = indexError || frame.error;
  const sourceUrl = safeSourceUrl(index?.dataset.sourceUrl);
  const divisionLoading = !divisionIndexError && divisionFrame.loading;
  const divisionLoadError = divisionIndexError || divisionFrame.error;

  const onCamera = useCallback((camera: Camera) => {
    if (camera.lng !== latest.current.camera.lng || camera.lat !== latest.current.camera.lat || camera.zoom !== latest.current.camera.zoom) update({ camera }, true);
  }, [update]);
  const onVisibleTerritories = useCallback((ids: string[]) => {
    ids.sort();
    setVisibleIds(previous => previous.length === ids.length && previous.every((id, i) => id === ids[i]) ? previous : ids);
  }, []);
  const onVisibleDivisions = useCallback((ids: string[]) => {
    ids.sort();
    setVisibleDivisionIds(previous => previous.length === ids.length && previous.every((id, i) => id === ids[i]) ? previous : ids);
  }, []);
  const selectPlace = useCallback((id: string) => {
    const place = placeData?.places.find(item => item.id === id);
    if (!place) return;
    update({ place: id, territory: '', division: '', camera: { lng: place.longitude, lat: place.latitude, zoom: Math.max(latest.current.camera.zoom, 6) } });
    setShowPlaces(true);
    setSidebarOpen(false);
  }, [placeData, update]);
  const selectTerritory = useCallback((id: string) => {
    update({ territory: id, place: '', division: '' });
    setShowTerritories(true);
    setSidebarOpen(false);
  }, [update]);
  const selectDivision = useCallback((id: string) => {
    update({ division: id, place: '', territory: '' });
    setShowDivisions(true);
    setSidebarOpen(false);
  }, [update]);

  function focusTerritory(territory: Territory) {
    selectTerritory(territory.properties.id);
    setFocusRequest({ bounds: territory.properties.bbox, nonce: ++focusNonce.current });
  }
  function focusDivision(division: Division) {
    selectDivision(division.properties.id);
    setFocusRequest({ bounds: division.properties.bbox, nonce: ++focusNonce.current, maximumZoom: division.properties.level === 'county' ? 8 : division.properties.level === 'prefecture' ? 7 : 6 });
  }
  function setYear(year: number, replace = false) {
    if (year === 0) year = state.year < 0 ? 1 : -1;
    update({ year, place: '', territory: '', division: '' }, replace);
  }
  function submitYear(event: FormEvent) {
    event.preventDefault();
    const value = Number(yearInput);
    if (!/^-?[1-9]\d*$/.test(yearInput.trim()) || !Number.isSafeInteger(value) || value < minYear || value > maxYear) {
      setYearError(`请输入 ${yearLabel(minYear)} 至 ${yearLabel(maxYear)} 之间的年份`);
      return;
    }
    setYear(value);
  }
  function retry() { if (indexError) retryIndex(); else frame.retry(); }

  return <main className={`atlas-app ${sidebarOpen ? 'panel-open' : ''}`}>
    <HistoryMap
      places={placeMatches} territories={frame.features} divisions={divisionFrame.features}
      selected={selectedPlace?.id || ''} selectedTerritory={selectedTerritory?.properties.id || ''}
      selectedDivision={selectedDivision?.properties.id || ''}
      camera={state.camera} regionBounds={regionBounds} showPlaces={showPlaces} showTerritories={showTerritories && !loading && !loadError}
      showDivisions={showDivisions && !divisionLoading && !divisionLoadError}
      hasVisibleDivisions={divisionListing.hasVisible}
      focusRequest={focusRequest} onSelect={selectPlace} onSelectTerritory={selectTerritory}
      onSelectDivision={selectDivision} onVisibleDivisions={onVisibleDivisions}
      onVisibleTerritories={onVisibleTerritories} onCamera={onCamera}
    />
    <header className="atlas-header">
      <a className="atlas-brand" href="/" onClick={event => { event.preventDefault(); update({ query: '', place: '', territory: '', division: '', camera: homeCamera }); }}>
        <span className="brand-symbol" aria-hidden="true">九</span><span><strong>九州长歌</strong><small>JIUZHOU · HISTORICAL ATLAS</small></span>
      </a>
      <div className="atlas-header-title"><span />中国及周边</div>
      <div className="header-actions">
        <button className={`layer-toggle ${showTerritories ? 'is-on' : ''}`} type="button" aria-pressed={showTerritories} onClick={() => setShowTerritories(!showTerritories)}><span className="territory-layer-icon" aria-hidden="true" />疆域</button>
        <button className={`division-toggle ${showDivisions ? 'is-on' : ''}`} type="button" aria-pressed={showDivisions} onClick={() => setShowDivisions(!showDivisions)}><span className="division-layer-icon" aria-hidden="true" />内部区划</button>
        <button className={`label-toggle ${showPlaces ? 'is-on' : ''}`} type="button" aria-pressed={showPlaces} onClick={() => setShowPlaces(!showPlaces)}><span aria-hidden="true">文</span>地名</button>
        <button className="reset-button" type="button" onClick={() => update({ camera: homeCamera, place: '', territory: '', division: '' })}><LocateIcon /><span>中国</span></button>
      </div>
    </header>

    <button className="mobile-search" type="button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-expanded={sidebarOpen}>
      <SearchIcon />{state.query || '国家、区划与历史地名'}<span>{loading && !query ? '…' : displayedResultCount}</span>
    </button>
    <aside className="explorer-panel" aria-label="国家与势力检索">
      <div className="explorer-title"><div><p>疆界更替，诸国并立</p><h1>天下形势</h1></div><button className="close-search icon-button" type="button" onClick={() => setSidebarOpen(false)} aria-label="收起国家列表"><CrossIcon /></button></div>
      <label className="search-field"><SearchIcon /><input aria-label="搜索国家、区划或地名" type="search" placeholder="搜索国家、区划或地名" value={state.query} onChange={event => update({ query: event.target.value.slice(0, 100), place: '', territory: '', division: '' }, true)} />{state.query && <button type="button" onClick={() => update({ query: '' })} aria-label="清空搜索"><CrossIcon /></button>}</label>
      <div className="list-heading"><span>{query ? '这一年的搜索结果' : '当前视野的国家与势力'}</span><strong>{!query && (loading || loadError) ? '—' : displayedResultCount}<small>{query ? '项' : '个'}</small></strong></div>
      <div className="place-list">
        {loadError ? <div className="list-message"><p>疆域资料加载失败。</p><button type="button" onClick={retry}>重新加载 ↻</button></div>
          : loading ? <div className="list-message" role="status"><span className="loading-dot" />正在加载 {yearLabel(state.year)} 年…</div>
            : <>
              {territoryMatches.slice(0, limit).map(territory => {
                const item = territory.properties;
                const chosen = selectedTerritory?.properties.entityId === item.entityId;
                return <button type="button" className={`place-row territory-row ${chosen ? 'is-selected' : ''}`} key={`${item.kind}:${item.entityId}`} onClick={() => focusTerritory(territory)}>
                  <span className={`territory-swatch ${item.kind}`} style={{ '--polity-color': item.color } as CSSProperties} />
                  <span className="place-row-copy"><strong>{item.name}</strong><small>{item.nativeName !== item.name ? item.nativeName : dateSpan(item.startYear, item.endYear)}</small></span>
                  {item.kind === 'relation' && <span className="place-row-kind">势力范围</span>}<span className="place-row-arrow" aria-hidden="true">↗</span>
                </button>;
              })}
              {limit < territoryMatches.length && <button className="more-places" type="button" onClick={() => setLimit(limit + 40)}>展开更多势力 <span>↓</span></button>}
              {territoryMatches.length === 0 && (!query || searchResultCount === 0) && <div className="list-message"><p>{query ? '没有找到匹配的国家、区划或地名。' : '这一视野内暂无疆域记录。'}</p><span>{query ? '试试其他名称或年份。' : '拖动地图，或切换年份。'}</span></div>}
            </>}
        {(showDivisions || query) && <section className="division-results" aria-label="内部区划列表">
          <div className="result-section-label"><span>{query || !divisionLevelLabel ? '内部区划' : `内部区划 · ${divisionLevelLabel}`}</span><span>{divisionLoading || divisionLoadError ? '—' : divisionMatches.length}</span></div>
          {divisionIndex && <div className="division-snapshots"><span>区划快照</span>{divisionIndex.snapshots.map(year => <button type="button" key={year} onClick={() => { setShowDivisions(true); setYear(year); }}>{year}{year === 1820 ? ' 省府' : year === 1911 ? ' 府县' : ''}</button>)}</div>}
          {divisionLoadError ? <div className="list-message"><button type="button" onClick={() => { if (divisionIndexError) retryDivisionIndex(); else divisionFrame.retry(); }}>重新加载区划 ↻</button></div>
            : divisionLoading ? <div className="list-message" role="status"><span className="loading-dot" />正在载入区划…</div>
              : divisionMatches.length === 0 ? <p className="division-empty">{query ? '当前年份没有匹配的区划。' : '这一视野与年份暂无内部区划记录。'}</p>
                : <>
                  {divisionMatches.slice(0, divisionLimit).map(division => {
                    const item = division.properties;
                    return <button type="button" className={`place-row division-row ${selectedDivision?.properties.id === item.id ? 'is-selected' : ''}`} key={item.id} onClick={() => focusDivision(division)}>
                      <span className={`division-swatch ${item.level}`} /><span className="place-row-copy"><strong>{item.name}</strong><small>{item.parentName || item.provinceName || item.romanizedName || dateSpan(item.startYear, item.endYear)}</small></span><span className="place-row-kind">{divisionType(item)}</span><span className="place-row-arrow" aria-hidden="true">↗</span>
                    </button>;
                  })}
                  {divisionLimit < divisionMatches.length && <button className="more-places" type="button" onClick={() => setDivisionLimit(divisionLimit + 30)}>展开更多区划 ↓</button>}
                </>}
        </section>}
        {(query || showPlaces) && <div className="place-results">
          <div className="result-section-label">历史地名 <span>{placeMatches.length}</span></div>
          {placeError ? <div className="list-message"><button type="button" onClick={retryPlaces}>重新加载地名 ↻</button></div> : placeMatches.slice(0, 30).map(place => <button type="button" className={`place-row ${selectedPlace?.id === place.id ? 'is-selected' : ''}`} key={place.id} onClick={() => selectPlace(place.id)}>
            <span className="place-dot" /><span className="place-row-copy"><strong>{place.name}</strong><small>{place.romanizedName}</small></span><span className="place-row-kind">{placeType(place)}</span><span className="place-row-arrow" aria-hidden="true">↗</span>
          </button>)}
        </div>}
      </div>
      <details className="dataset-credit"><summary><span className="data-dot" />中国及周边 · 历史疆域资料 <span>ⓘ</span></summary>{index && <div><p>{index.dataset.entityCount.toLocaleString('zh-CN')} 个国家与势力 · {index.dataset.recordCount.toLocaleString('zh-CN')} 条疆域记录</p><p>{index.coverageNote || '色块为来源提供的概略范围。'} 联盟和时期汇总图不作为领土绘制。</p>{coverageGaps.length > 0 && <p>本年缺图：{coverageGaps.join('、')}。没有用前朝、后朝或邻年疆域补绘。</p>}<a href={sourceUrl} target="_blank" rel="noreferrer">查看数据来源 ↗</a></div>}</details>
    </aside>

    <div className="map-caption"><span>CHINA & NEIGHBORS</span><strong>{yearLabel(state.year)} 年 · 天下形势</strong><p>{state.camera.lat.toFixed(2)}° N / {state.camera.lng.toFixed(2)}° E</p>{!loading && !loadError && coverageGaps.length > 0 && <p className="coverage-notice" role="status">部分疆域缺图：{coverageGaps.slice(0, 3).join('、')}{coverageGaps.length > 3 ? '等' : ''}。<br />空白处不表示无人管辖。</p>}</div>
    {loading && <div className="territory-loading" role="status"><span className="loading-dot" />正在展开 {yearLabel(state.year)} 年疆域</div>}
    {selectedTerritory && <TerritoryDetail territory={selectedTerritory} onClose={() => update({ territory: '' })} onFocus={() => focusTerritory(selectedTerritory)} />}
    {selectedDivision && <DivisionDetail division={selectedDivision} onClose={() => update({ division: '' })} onFocus={() => focusDivision(selectedDivision)} />}
    {selectedPlace && <PlaceDetail place={selectedPlace} onClose={() => update({ place: '' })} />}
    <div className="map-legend"><span><i className="polity-key" />政权与势力概图</span>{hasRelations && <span><i className="relation-key" />势力范围</span>}{showDivisions && <span className="division-legend"><i className="division-key" />{divisionLoading ? '区划载入中' : divisionLevelLabel ? `内部区划 · ${divisionLevelLabel}` : '内部区划'}</span>}{showPlaces && <span><i />历史地点</span>}</div>

    <section className="time-dock" aria-label="历史年份选择">
      <div className="time-dock-top"><div className="time-eyebrow">时间坐标 <span>TIME</span></div><div className="periods">{index?.periods.map(period => <button type="button" key={period.year} className={state.year === period.year ? 'active' : ''} onClick={() => setYear(period.year)}>{period.label}<span>{yearLabel(period.year)}</span></button>)}</div><span className="year-count">{!loading && !loadError ? `区域内 ${regionalCount} 个势力` : ''}</span></div>
      <div className="timeline-main">
        <form className="year-form" onSubmit={submitYear}><label htmlFor="atlas-year">年份</label><input id="atlas-year" aria-label="年份" inputMode="numeric" value={yearInput} onChange={event => setYearInput(event.target.value)} /><span>年</span><button type="submit" aria-label="跳转到指定年份" title="跳转">↵</button></form>
        <div className="slider-group"><div className="slider-controls">
          <button type="button" aria-label="前一年" disabled={!index || state.year <= minYear} onClick={() => setYear(state.year === 1 ? -1 : state.year - 1)}>‹</button>
          <input aria-label="历史年份时间轴" type="range" min={minYear} max={maxYear} step="1" disabled={!index} value={sliderYear} onChange={event => setYear(Number(event.target.value), true)} style={{ '--progress': `${(sliderYear - minYear) / (maxYear - minYear) * 100}%` } as CSSProperties} />
          <button type="button" aria-label="后一年" disabled={!index || state.year >= maxYear} onClick={() => setYear(state.year === -1 ? 1 : state.year + 1)}>›</button>
        </div><div className="timeline-ticks"><span>{index ? `${yearLabel(minYear)} 年` : '—'}</span><span>拖动时间，观看疆域变化</span><span>{index ? `${yearLabel(maxYear)} 年` : '—'}</span></div></div>
      </div>
      {yearError && <p className="year-error" role="alert">{yearError}</p>}
    </section>
    <footer className="map-attribution"><a href={sourceUrl} target="_blank" rel="noreferrer">{index?.dataset.attribution || 'Cliopatria'}</a>{showDivisions && divisionIndex && <a href={safeSourceUrl(divisionIndex.dataset.sourceUrl)} target="_blank" rel="noreferrer">{divisionIndex.dataset.attribution}</a>}<span>自然地理底图 · 现代海岸与河流</span><a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>{showPlaces && <span>地名 · CHGIS</span>}</footer>
  </main>;
}
