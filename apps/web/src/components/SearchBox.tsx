import { useEffect, useRef, useState } from 'react';
import type { ObjectTypeRegistry } from '../lib/catalog';
import { compactYear, spanLabel } from '../lib/time';
import type { Territory } from '../territories';
import type { Division } from '../divisions';
import { divisionType } from '../divisions';
import type { HistoricalPlace } from '../atlas';
import { placeType } from '../atlas';
import type { ObjectSummary } from '../lib/knowledge';
import { CrossIcon, SearchIcon, Seal } from './marks';

interface Props {
  year: number;
  query: string;
  onQuery: (query: string) => void;
  registry: ObjectTypeRegistry | null;
  territories: Territory[];
  divisions: Division[];
  places: HistoricalPlace[];
  onPickTerritory: (territory: Territory) => void;
  onPickDivision: (division: Division) => void;
  onPickPlace: (place: HistoricalPlace) => void;
  /** 知识库对象（跨年份）：人物、事件、制度等，以及本年地图上没有的对象。 */
  objects: ObjectSummary[];
  onPickObject: (id: string) => void;
}

export function SearchBox(props: Props) {
  const { query, registry } = props;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    const onPointer = (event: PointerEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer); };
  }, []);
  const total = props.territories.length + props.divisions.length + props.places.length + props.objects.length;
  const show = open && query.trim().length > 0;
  const pick = (action: () => void) => { action(); setOpen(false); };
  return <div className="search" ref={box}>
    <label className="search-field">
      <SearchIcon />
      <input ref={input} type="search" value={query} placeholder="搜索政权、人物、事件、地名" aria-label="搜索政权、人物、事件、区划与地名"
        onFocus={() => setOpen(true)} onChange={event => { props.onQuery(event.target.value.slice(0, 60)); setOpen(true); }}
        onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); input.current?.blur(); } }} />
      {query ? <button type="button" className="icon-button" onClick={() => props.onQuery('')} aria-label="清空搜索"><CrossIcon /></button> : <kbd>⌘K</kbd>}
    </label>
    {show && <div className="search-results paper" role="listbox" aria-label={`${compactYear(props.year)} 年的搜索结果`}>
      <p className="search-scope">{compactYear(props.year)} 年 · {total} 项</p>
      {total === 0 && <p className="now-message">没有匹配的对象。换个名称或年份试试。</p>}
      {props.objects.length > 0 && <p className="search-scope">人物 · 事件 · 其他（不限年份）</p>}
      {props.objects.map(item => <button type="button" role="option" aria-selected={false} key={item.id} className="result-row" onClick={() => pick(() => props.onPickObject(item.id))}>
        <Seal registry={registry} type={item.type} size="sm" /><span>{item.name}</span><small>{registry?.types.find(type => type.id === item.type)?.label || ''}</small>
      </button>)}
      {props.objects.length > 0 && total > props.objects.length && <p className="search-scope">{compactYear(props.year)} 年的地图记录</p>}
      {props.territories.slice(0, 12).map(territory => <button type="button" role="option" aria-selected={false} key={territory.properties.id} className="result-row" onClick={() => pick(() => props.onPickTerritory(territory))}>
        <Seal registry={registry} type="polity" size="sm" /><span>{territory.properties.name}</span><small>{territory.properties.kind === 'relation' ? '势力范围' : spanLabel(territory.properties.startYear, territory.properties.endYear)}</small>
      </button>)}
      {props.divisions.slice(0, 20).map(division => <button type="button" role="option" aria-selected={false} key={division.properties.id} className="result-row" onClick={() => pick(() => props.onPickDivision(division))}>
        <Seal registry={registry} type={division.properties.level === 'polity' ? 'polity' : 'division'} size="sm" /><span>{division.properties.name}</span><small>{divisionType(division.properties)}{division.properties.parentName ? ` · ${division.properties.parentName}` : ''}</small>
      </button>)}
      {props.places.slice(0, 20).map(place => <button type="button" role="option" aria-selected={false} key={place.id} className="result-row" onClick={() => pick(() => props.onPickPlace(place))}>
        <Seal registry={registry} type="place" size="sm" /><span>{place.name}</span><small>{placeType(place)}{place.parentName ? ` · ${place.parentName}` : ''}</small>
      </button>)}
    </div>}
  </div>;
}
