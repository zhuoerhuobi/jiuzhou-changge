import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { HistoryMap } from './HistoryMap';
import { atlasUrl, homeCamera, placeType, readAtlasState, safeSourceUrl, useAtlas, yearLabel, type AtlasState, type Camera, type HistoricalPlace } from './atlas';

const periods=[{year:-221,label:'秦'},{year:100,label:'汉'},{year:750,label:'唐'},{year:1080,label:'宋'},{year:1400,label:'明'},{year:1820,label:'清'},{year:1911,label:'清末'}];
function SearchIcon(){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>;}
function CrossIcon(){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>;}
function LocateIcon(){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1"/></svg>;}

function PlaceDetail({place,onClose}:{place:HistoricalPlace;onClose:()=>void}){
  const source=safeSourceUrl(place.sourceUrl);
  return <section className="place-detail" aria-label={`${place.name}地点详情`}>
    <div className="detail-topline"><span>地点档案</span><button className="icon-button" type="button" onClick={onClose} aria-label="关闭地点详情"><CrossIcon/></button></div>
    <p className="place-kind"><i/>{placeType(place)}</p>
    <h2>{place.name}</h2>
    {place.romanizedName && <p className="romanized">{place.romanizedName}</p>}
    <dl className="place-facts">
      <div><dt>记录年代</dt><dd>{yearLabel(place.startYear)} — {yearLabel(place.endYear)}<small>年</small></dd></div>
      {place.parentName && <div><dt>所属地区</dt><dd>{place.parentName}</dd></div>}
      <div><dt>地理位置</dt><dd>{place.longitude.toFixed(3)}° E · {place.latitude.toFixed(3)}° N</dd></div>
    </dl>
    {place.note && <p className="place-note">{place.note}</p>}
    {source && <a className="source-link" href={source} target="_blank" rel="noreferrer">查看原始记录 <span aria-hidden="true">↗</span></a>}
    <p className="record-id">记录 {place.id}</p>
  </section>;
}

export function App(){
  const {data,error,retry}=useAtlas();
  const [state,setState]=useState(readAtlasState);
  const latest=useRef(state);latest.current=state;
  const [yearInput,setYearInput]=useState(String(state.year));
  const [yearError,setYearError]=useState('');
  const [labels,setLabels]=useState(true);
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [limit,setLimit]=useState(40);

  const update=useCallback((patch:Partial<AtlasState>,replace=false)=>{
    const next={...latest.current,...patch};
    latest.current=next;
    const url=atlasUrl(next);
    if(`${window.location.pathname}${window.location.search}`!==url) window.history[replace?'replaceState':'pushState'](null,'',url);
    setState(next);
  },[]);
  useEffect(()=>{
    const restore=()=>{const next=readAtlasState();latest.current=next;setState(next);};
    window.addEventListener('popstate',restore);
    return()=>window.removeEventListener('popstate',restore);
  },[]);
  useEffect(()=>{setYearInput(String(state.year));setYearError('');},[state.year]);
  useEffect(()=>{document.title=`${yearLabel(state.year)}年 · 九州长歌历史地图`;},[state.year]);
  useEffect(()=>{setLimit(40);},[state.year,state.query]);
  useEffect(()=>{
    if(data && !new URLSearchParams(window.location.search).has('year')) update({year:Math.max(data.dataset.minYear,Math.min(1820,data.dataset.maxYear))},true);
  },[data,update]);

  const activePlaces=useMemo(()=>data?.places.filter(place=>place.startYear<=state.year && place.endYear>=state.year) || [],[data,state.year]);
  const matches=useMemo(()=>{
    const query=state.query.trim().toLocaleLowerCase();
    return query?activePlaces.filter(place=>`${place.name} ${place.romanizedName || ''} ${place.parentName || ''}`.toLocaleLowerCase().includes(query)):activePlaces;
  },[activePlaces,state.query]);
  const selected=activePlaces.find(place=>place.id===state.place);
  const visiblePeriods=periods.filter(period=>data && period.year>=data.dataset.minYear && period.year<=data.dataset.maxYear);
  const minYear=data?.dataset.minYear ?? -221;
  const maxYear=data?.dataset.maxYear ?? 1912;
  const canSlide=Boolean(data && minYear<maxYear);
  const sliderYear=Math.max(minYear,Math.min(state.year,maxYear));
  const onCamera=useCallback((camera:Camera)=>{
    if(camera.lng!==latest.current.camera.lng || camera.lat!==latest.current.camera.lat || camera.zoom!==latest.current.camera.zoom) update({camera},true);
  },[update]);
  const selectPlace=useCallback((id:string)=>{
    const place=data?.places.find(item=>item.id===id);
    if(!place) return;
    update({place:id,camera:{lng:place.longitude,lat:place.latitude,zoom:Math.max(latest.current.camera.zoom,6)}});
    setSidebarOpen(false);
  },[data,update]);

  function setYear(year:number,replace=false){
    if(year===0) year=state.year<0?1:-1;
    update({year,place:''},replace);
  }
  function submitYear(event:FormEvent){
    event.preventDefault();
    const value=Number(yearInput);
    if(!/^-?[1-9]\d*$/.test(yearInput.trim()) || !Number.isSafeInteger(value) || value<minYear || value>maxYear){setYearError(`请输入 ${yearLabel(minYear)} 至 ${yearLabel(maxYear)} 之间的年份`);return;}
    setYear(value);
  }

  return <main className={`atlas-app ${sidebarOpen?'panel-open':''}`}>
    <HistoryMap places={matches} selected={selected?.id || ''} camera={state.camera} labels={labels} onSelect={selectPlace} onCamera={onCamera}/>
    <header className="atlas-header">
      <a className="atlas-brand" href="/" onClick={event=>{event.preventDefault();update({query:'',place:'',camera:homeCamera});}}><span className="brand-symbol" aria-hidden="true">九</span><span><strong>九州长歌</strong><small>JIUZHOU · HISTORICAL ATLAS</small></span></a>
      <div className="atlas-header-title"><span/>历史地图</div>
      <div className="header-actions"><button className={`label-toggle ${labels?'is-on':''}`} type="button" aria-pressed={labels} onClick={()=>setLabels(!labels)}><span aria-hidden="true">文</span>地名</button><button className="reset-button" type="button" onClick={()=>update({camera:homeCamera,place:''})}><LocateIcon/><span>全图</span></button></div>
    </header>
    <button className="mobile-search" type="button" onClick={()=>setSidebarOpen(!sidebarOpen)} aria-expanded={sidebarOpen}><SearchIcon/>{state.query || '查找历史地点'}<span>{data?matches.length:'…'}</span></button>
    <aside className="explorer-panel" aria-label="地点检索">
      <div className="explorer-title"><div><p>沿地名，走入历史</p><h1>山河之间</h1></div><button className="close-search icon-button" type="button" onClick={()=>setSidebarOpen(false)} aria-label="收起地点列表"><CrossIcon/></button></div>
      <label className="search-field"><SearchIcon/><input aria-label="搜索历史地名" type="search" placeholder="搜索地名或拼音" value={state.query} onChange={event=>update({query:event.target.value.slice(0,100),place:''},true)} />{state.query && <button type="button" onClick={()=>update({query:''})} aria-label="清空搜索"><CrossIcon/></button>}</label>
      <div className="list-heading"><span>{state.query?'搜索结果':'这一年的地点'}</span><strong>{data?matches.length.toLocaleString('zh-CN'):'—'}<small>处</small></strong></div>
      <div className="place-list">
        {error?<div className="list-message"><p>地点资料暂时没有加载成功。</p><button type="button" onClick={retry}>重新加载 ↻</button></div>:!data?<div className="list-message" role="status"><span className="loading-dot"/>正在展开历史地图…</div>:matches.length===0?<div className="list-message"><p>{state.query?'这个年份没有找到相应地名。':'当前年份暂无地点记录。'}</p><span>{state.query?'试试其他名称，或切换年份。':'拖动下方时间轴，看看其他年份。'}</span></div>:<>
          {matches.slice(0,limit).map(place=><button type="button" className={`place-row ${selected?.id===place.id?'is-selected':''}`} key={place.id} onClick={()=>selectPlace(place.id)}><span className="place-dot"/><span className="place-row-copy"><strong>{place.name}</strong><small>{place.parentName || place.romanizedName || `${yearLabel(place.startYear)}—${yearLabel(place.endYear)}`}</small></span><span className="place-row-kind">{placeType(place)}</span><span className="place-row-arrow" aria-hidden="true">↗</span></button>)}
          {limit<matches.length && <button className="more-places" type="button" onClick={()=>setLimit(limit+40)}>展开更多地点 <span>↓</span></button>}
        </>}
      </div>
      <details className="dataset-credit"><summary><span className="data-dot"/>{data?data.dataset.title:'历史地名资料'} <span>ⓘ</span></summary>{data && <div><p>{data.dataset.coverage || `${data.dataset.recordCount.toLocaleString('zh-CN')} 条地点记录`}</p><a href={safeSourceUrl(data.dataset.sourceUrl)} target="_blank" rel="noreferrer">查看数据来源 ↗</a></div>}</details>
    </aside>
    <div className="map-caption" aria-hidden="true"><span>CHINA</span><strong>山河 · 历史地名</strong><p>{state.camera.lat.toFixed(2)}° N / {state.camera.lng.toFixed(2)}° E</p></div>
    {selected && <PlaceDetail place={selected} onClose={()=>update({place:''})}/>}
    <div className="map-legend"><span><i/>历史地点</span><span><i className="river-key"/>河流与湖泊</span></div>
    <section className="time-dock" aria-label="历史年份选择">
      <div className="time-dock-top"><div className="time-eyebrow">时间坐标 <span>TIME</span></div><div className="periods">{visiblePeriods.map(period=><button type="button" key={period.year} className={state.year===period.year?'active':''} onClick={()=>setYear(period.year)}>{period.label}<span>{yearLabel(period.year)}</span></button>)}</div><span className="year-count">{data?`${activePlaces.length} 处地点`:''}</span></div>
      <div className="timeline-main"><form className="year-form" onSubmit={submitYear}><label htmlFor="atlas-year">年份</label><input id="atlas-year" aria-label="年份" inputMode="numeric" value={yearInput} onChange={event=>setYearInput(event.target.value)}/><span>年</span><button type="submit" aria-label="跳转到指定年份" title="跳转">↵</button></form>
        <div className="slider-group"><div className="slider-controls"><button type="button" aria-label="前一年" disabled={!data || state.year<=minYear} onClick={()=>setYear(state.year===1?-1:state.year-1)}>‹</button><input aria-label="历史年份时间轴" type="range" min={minYear} max={maxYear} step="1" disabled={!canSlide} value={sliderYear} onChange={event=>setYear(Number(event.target.value),true)} style={{'--progress':`${maxYear>minYear?(sliderYear-minYear)/(maxYear-minYear)*100:0}%`} as CSSProperties}/><button type="button" aria-label="后一年" disabled={!data || state.year>=maxYear} onClick={()=>setYear(state.year===-1?1:state.year+1)}>›</button></div><div className="timeline-ticks"><span>{data?`${yearLabel(minYear)} 年`:'—'}</span><span>拖动时间，查看地点变化</span><span>{data?`${yearLabel(maxYear)} 年`:'—'}</span></div></div>
      </div>
      {yearError && <p className="year-error" role="alert">{yearError}</p>}
    </section>
    <footer className="map-attribution"><span>自然地理底图 · 现代海岸与河流</span><a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>{data && <span>{data.dataset.attribution}</span>}</footer>
  </main>;
}
