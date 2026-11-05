import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { HistoryMap, type FocusRequest } from './HistoryMap';
import { atlasUrl, homeCamera, placeType, readAtlasState, safeSourceUrl, useAtlas, yearLabel, type AtlasState, type Camera, type HistoricalPlace } from './atlas';
import { useTerritories, useTerritoryIndex, type Territory } from './territories';

function SearchIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>; }
function CrossIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>; }
function LocateIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="1" /></svg>; }
function WorldIcon() { return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>; }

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
    <button className="focus-territory" type="button" onClick={onFocus}><LocateIcon />定位这片疆域</button>
    {source && <a className="source-link" href={source} target="_blank" rel="noreferrer">查看数据出处 <span aria-hidden="true">↗</span></a>}
    {wikipedia && <a className="related-link" href={wikipedia} target="_blank" rel="noreferrer">阅读相关历史 ↗</a>}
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

export function App() {
  const { data: placeData, error: placeError, retry: retryPlaces } = useAtlas();
  const { index, error: indexError, retry: retryIndex } = useTerritoryIndex();
  const [state, setState] = useState(readAtlasState);
  const latest = useRef(state);
  latest.current = state;
  const frame = useTerritories(state.year, index);
  const [yearInput, setYearInput] = useState(String(state.year));
  const [yearError, setYearError] = useState('');
  const [showPlaces, setShowPlaces] = useState(Boolean(state.place));
  const [showTerritories, setShowTerritories] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [limit, setLimit] = useState(40);
  const focusNonce = useRef(0);

  const update = useCallback((patch: Partial<AtlasState>, replace = false) => {
    const next = { ...latest.current, ...patch };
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
  useEffect(() => { setLimit(40); }, [state.year, state.query]);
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
    return uniqueEntities(frame.features.filter(feature => visible.has(feature.properties.id)));
  }, [frame.features, visibleIds]);
  const territoryMatches = useMemo(() => query
    ? uniqueEntities(frame.features.filter(feature => `${feature.properties.name} ${feature.properties.nativeName}`.toLocaleLowerCase().includes(query)))
    : visibleTerritories, [query, frame.features, visibleTerritories]);
  const globalCount = useMemo(() => uniqueEntities(frame.features).length, [frame.features]);
  const selectedPlace = activePlaces.find(place => place.id === state.place);
  const selectedTerritory = frame.features.find(territory => territory.properties.id === state.territory);
  const minYear = index?.dataset.minYear ?? -3400;
  const maxYear = index?.dataset.maxYear ?? 1912;
  const sliderYear = Math.max(minYear, Math.min(state.year, maxYear));
  const loading = !indexError && frame.loading;
  const loadError = indexError || frame.error;
  const sourceUrl = safeSourceUrl(index?.dataset.sourceUrl);

  const onCamera = useCallback((camera: Camera) => {
    if (camera.lng !== latest.current.camera.lng || camera.lat !== latest.current.camera.lat || camera.zoom !== latest.current.camera.zoom) update({ camera }, true);
  }, [update]);
  const onVisibleTerritories = useCallback((ids: string[]) => {
    ids.sort();
    setVisibleIds(previous => previous.length === ids.length && previous.every((id, i) => id === ids[i]) ? previous : ids);
  }, []);
  const selectPlace = useCallback((id: string) => {
    const place = placeData?.places.find(item => item.id === id);
    if (!place) return;
    update({ place: id, territory: '', camera: { lng: place.longitude, lat: place.latitude, zoom: Math.max(latest.current.camera.zoom, 6) } });
    setShowPlaces(true);
    setSidebarOpen(false);
  }, [placeData, update]);
  const selectTerritory = useCallback((id: string) => {
    update({ territory: id, place: '' });
    setShowTerritories(true);
    setSidebarOpen(false);
  }, [update]);

  function focusTerritory(territory: Territory) {
    selectTerritory(territory.properties.id);
    setFocusRequest({ bounds: territory.properties.bbox, nonce: ++focusNonce.current });
  }
  function setYear(year: number, replace = false) {
    if (year === 0) year = state.year < 0 ? 1 : -1;
    update({ year, place: '', territory: '' }, replace);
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
      places={placeMatches} territories={frame.features}
      selected={selectedPlace?.id || ''} selectedTerritory={selectedTerritory?.properties.id || ''}
      camera={state.camera} showPlaces={showPlaces} showTerritories={showTerritories && !loading && !loadError}
      focusRequest={focusRequest} onSelect={selectPlace} onSelectTerritory={selectTerritory}
      onVisibleTerritories={onVisibleTerritories} onCamera={onCamera}
    />
    <header className="atlas-header">
      <a className="atlas-brand" href="/" onClick={event => { event.preventDefault(); update({ query: '', place: '', territory: '', camera: homeCamera }); }}>
        <span className="brand-symbol" aria-hidden="true">九</span><span><strong>九州长歌</strong><small>JIUZHOU · HISTORICAL ATLAS</small></span>
      </a>
      <div className="atlas-header-title"><span />历史疆域</div>
      <div className="header-actions">
        <button className={`layer-toggle ${showTerritories ? 'is-on' : ''}`} type="button" aria-pressed={showTerritories} onClick={() => setShowTerritories(!showTerritories)}><span className="territory-layer-icon" aria-hidden="true" />疆域</button>
        <button className={`label-toggle ${showPlaces ? 'is-on' : ''}`} type="button" aria-pressed={showPlaces} onClick={() => setShowPlaces(!showPlaces)}><span aria-hidden="true">文</span>地名</button>
        <button className="reset-button" type="button" onClick={() => update({ camera: homeCamera, place: '', territory: '' })}><LocateIcon /><span>中国</span></button>
        <button className="world-button" type="button" onClick={() => update({ camera: { lng: 15, lat: 20, zoom: 1.15 }, place: '', territory: '' })}><WorldIcon /><span>世界</span></button>
      </div>
    </header>

    <button className="mobile-search" type="button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-expanded={sidebarOpen}>
      <SearchIcon />{state.query || '国家、势力与历史地名'}<span>{loading ? '…' : territoryMatches.length}</span>
    </button>
    <aside className="explorer-panel" aria-label="国家与势力检索">
      <div className="explorer-title"><div><p>疆界更替，诸国并立</p><h1>天下形势</h1></div><button className="close-search icon-button" type="button" onClick={() => setSidebarOpen(false)} aria-label="收起国家列表"><CrossIcon /></button></div>
      <label className="search-field"><SearchIcon /><input aria-label="搜索国家、势力或地名" type="search" placeholder="搜索国家、势力或地名" value={state.query} onChange={event => update({ query: event.target.value.slice(0, 100), place: '', territory: '' }, true)} />{state.query && <button type="button" onClick={() => update({ query: '' })} aria-label="清空搜索"><CrossIcon /></button>}</label>
      <div className="list-heading"><span>{query ? '这一年的搜索结果' : '当前视野的国家与势力'}</span><strong>{loading || loadError ? '—' : territoryMatches.length}<small>个</small></strong></div>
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
              {limit < territoryMatches.length && <button className="more-places" type="button" onClick={() => setLimit(limit + 40)}>展开更多 <span>↓</span></button>}
              {territoryMatches.length === 0 && <div className="list-message"><p>{query ? '没有找到匹配的国家或势力。' : '这一视野内暂无疆域记录。'}</p><span>{query ? '也可以搜索历史地名。' : '拖动地图，或切换年份。'}</span></div>}
            </>}
        {(query || showPlaces) && <div className="place-results">
          <div className="result-section-label">历史地名 <span>{placeMatches.length}</span></div>
          {placeError ? <div className="list-message"><button type="button" onClick={retryPlaces}>重新加载地名 ↻</button></div> : placeMatches.slice(0, 30).map(place => <button type="button" className={`place-row ${selectedPlace?.id === place.id ? 'is-selected' : ''}`} key={place.id} onClick={() => selectPlace(place.id)}>
            <span className="place-dot" /><span className="place-row-copy"><strong>{place.name}</strong><small>{place.romanizedName}</small></span><span className="place-row-kind">{placeType(place)}</span><span className="place-row-arrow" aria-hidden="true">↗</span>
          </button>)}
        </div>}
      </div>
      <details className="dataset-credit"><summary><span className="data-dot" />{index?.dataset.title || '历史疆域资料'} <span>ⓘ</span></summary>{index && <div><p>{index.dataset.entityCount.toLocaleString('zh-CN')} 个国家与势力 · {index.dataset.recordCount.toLocaleString('zh-CN')} 条疆域记录</p><p>实线为国家与政权，虚线为势力范围。</p><a href={sourceUrl} target="_blank" rel="noreferrer">查看数据来源 ↗</a></div>}</details>
    </aside>

    <div className="map-caption" aria-hidden="true"><span>HISTORICAL WORLD</span><strong>{yearLabel(state.year)} 年 · 天下形势</strong><p>{state.camera.lat.toFixed(2)}° N / {state.camera.lng.toFixed(2)}° E</p></div>
    {loading && <div className="territory-loading" role="status"><span className="loading-dot" />正在展开 {yearLabel(state.year)} 年疆域</div>}
    {selectedTerritory && <TerritoryDetail territory={selectedTerritory} onClose={() => update({ territory: '' })} onFocus={() => focusTerritory(selectedTerritory)} />}
    {selectedPlace && <PlaceDetail place={selectedPlace} onClose={() => update({ place: '' })} />}
    <div className="map-legend"><span><i className="polity-key" />国家与政权</span><span><i className="relation-key" />势力范围</span>{showPlaces && <span><i />历史地点</span>}</div>

    <section className="time-dock" aria-label="历史年份选择">
      <div className="time-dock-top"><div className="time-eyebrow">时间坐标 <span>TIME</span></div><div className="periods">{index?.periods.map(period => <button type="button" key={period.year} className={state.year === period.year ? 'active' : ''} onClick={() => setYear(period.year)}>{period.label}<span>{yearLabel(period.year)}</span></button>)}</div><span className="year-count">{!loading && !loadError ? `全球 ${globalCount} 个势力` : ''}</span></div>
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
    <footer className="map-attribution"><a href={sourceUrl} target="_blank" rel="noreferrer">{index?.dataset.attribution || 'Cliopatria'}</a><span>自然地理底图 · 现代海岸与河流</span><a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>{showPlaces && <span>地名 · CHGIS</span>}</footer>
  </main>;
}
