import { useEffect, useRef } from 'react';
import type { ObjectTypeRegistry } from '@/lib/catalog';
import { compactYear, spanLabel } from '@/lib/time';
import type { Territory } from '@/lib/territories';
import type { Division } from '@/lib/divisions';
import { divisionType } from '@/lib/divisions';
import type { HistoricalPlace } from '@/lib/atlas';
import { placeType } from '@/lib/atlas';
import type { ObjectSummary } from '@/lib/knowledge';
import { CrossIcon, SearchIcon, Seal } from '@/ui/marks';

interface Props {
  year: number;
  query: string;
  onQuery: (query: string) => void;
  registry: ObjectTypeRegistry | null;
  territories: Territory[];
  divisions: Division[];
  places: HistoricalPlace[];
  /** 知识库对象（不限年份）：人物、事件、制度等，以及本年地图上没有的对象。 */
  objects: ObjectSummary[];
  onPickTerritory: (territory: Territory) => void;
  onPickDivision: (division: Division) => void;
  onPickPlace: (place: HistoricalPlace) => void;
  onPickObject: (id: string) => void;
  onClose: () => void;
}

/** 搜索：⌘K 或书口的放大镜打开，浮在页面上方。上下键选择，回车打开，Esc 关闭。 */
export function CommandPalette(props: Props) {
  const { query, registry } = props;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props.onClose]);
  const total = props.territories.length + props.divisions.length + props.places.length + props.objects.length;
  const typed = query.trim().length > 0;
  /** 上下键在结果之间移动；从输入框向下进入第一条。 */
  const move = (delta: number) => {
    const rows = [...(list.current?.querySelectorAll<HTMLButtonElement>('.result-row') || [])];
    if (!rows.length) return;
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    rows[Math.max(0, Math.min(rows.length - 1, at + delta))].focus();
  };
  return <div className="palette-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) props.onClose(); }}>
    <section className="palette" role="dialog" aria-modal="true" aria-label="搜索"
      onKeyDown={event => {
        if (event.key === 'ArrowDown') { event.preventDefault(); move(1); }
        if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); }
      }}>
      <label className="palette-field">
        <SearchIcon />
        <input type="search" value={query} autoFocus placeholder="政权、人物、事件、地名" aria-label="搜索政权、人物、事件、区划与地名"
          onChange={event => props.onQuery(event.target.value.slice(0, 60))}
          onKeyDown={event => { if (event.key === 'Enter') list.current?.querySelector<HTMLButtonElement>('.result-row')?.click(); }} />
        <button type="button" className="icon-button" onClick={props.onClose} aria-label="关闭搜索"><CrossIcon /></button>
      </label>
      {typed && <div className="palette-results" role="listbox" ref={list}>
        {total === 0 && <p className="palette-empty">没有匹配。</p>}
        {props.objects.length > 0 && <p className="palette-scope">不限年份</p>}
        {props.objects.map(item => <button type="button" role="option" aria-selected={false} key={item.id} className="result-row" onClick={() => props.onPickObject(item.id)}>
          <Seal registry={registry} type={item.type} size="sm" /><span>{item.name}</span><small>{registry?.types.find(type => type.id === item.type)?.label || ''}</small>
        </button>)}
        {total > props.objects.length && <p className="palette-scope">{compactYear(props.year)} 年的地图</p>}
        {props.territories.slice(0, 12).map(territory => <button type="button" role="option" aria-selected={false} key={territory.properties.id} className="result-row" onClick={() => props.onPickTerritory(territory)}>
          <Seal registry={registry} type="polity" size="sm" /><span>{territory.properties.name}</span><small>{territory.properties.kind === 'relation' ? '势力范围' : spanLabel(territory.properties.startYear, territory.properties.endYear)}</small>
        </button>)}
        {props.divisions.slice(0, 20).map(division => <button type="button" role="option" aria-selected={false} key={division.properties.id} className="result-row" onClick={() => props.onPickDivision(division)}>
          <Seal registry={registry} type={division.properties.level === 'polity' ? 'polity' : 'division'} size="sm" /><span>{division.properties.name}</span><small>{divisionType(division.properties)}{division.properties.parentName ? ` · ${division.properties.parentName}` : ''}</small>
        </button>)}
        {props.places.slice(0, 20).map(place => <button type="button" role="option" aria-selected={false} key={place.id} className="result-row" onClick={() => props.onPickPlace(place)}>
          <Seal registry={registry} type="place" size="sm" /><span>{place.name}</span><small>{placeType(place)}{place.parentName ? ` · ${place.parentName}` : ''}</small>
        </button>)}
      </div>}
    </section>
  </div>;
}
