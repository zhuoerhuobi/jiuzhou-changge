import { useEffect, useState } from 'react';
import { activeEntries, type Chronology, type ObjectTypeRegistry } from '../lib/catalog';
import type { TimelineEntry } from '../lib/knowledge';
import { compactYear, ganzhi } from '../lib/time';
import type { Territory } from '../territories';
import type { Division } from '../divisions';
import { divisionType } from '../divisions';
import { CrossIcon, Seal } from './marks';

export interface PolityRow { territory: Territory; pigment: string; period?: { startYear: number; endYear: number } }
/** 年表中本年存续的政权。territory 为本年疆域记录；没有时如实标"本库无疆域记录"。 */
export interface RegimeChip { id: string; name: string; objectId?: string | null; territory?: Territory; pigment?: string; selected: boolean }

type Tab = 'events' | 'polities' | 'divisions';

interface Props {
  year: number;
  chronology: Chronology | null;
  registry: ObjectTypeRegistry | null;
  regimes: RegimeChip[];
  events: TimelineEntry[];
  eventState: 'loading' | 'ready' | 'unavailable';
  focusId: string;
  onOpenObject: (id: string) => void;
  polities: PolityRow[];
  polityState: 'loading' | 'error' | 'ready';
  onRetry: () => void;
  selectedEntity: string;
  onSelectPolity: (territory: Territory) => void;
  divisions: Division[];
  divisionLabel: string;
  divisionState: 'loading' | 'error' | 'ready' | 'off';
  selectedDivision: string;
  onSelectDivision: (division: Division) => void;
  coverageGaps: string[];
  open: boolean;
  onClose: () => void;
}

/**
 * 此刻签：回答"此刻这里有什么、缺什么"。默认只是一张小签（干支、并立政权、本年摘要），
 * 点开后才展开为事件、政权、区划三栏的索引，把画幅留给地图。
 */
export function NowPanel(props: Props) {
  const { year, chronology, registry, regimes, events, polities, divisions } = props;
  const [tab, setTab] = useState<Tab | null>(null);
  const [limit, setLimit] = useState(12);
  const [divisionLimit, setDivisionLimit] = useState(12);
  /* 窄屏由顶栏"此刻"按钮打开，直接展开事件栏 */
  useEffect(() => { if (props.open) setTab(current => current || 'events'); }, [props.open]);
  const period = activeEntries(chronology, year).find(entry => entry.kind === 'period');
  const era = chronology?.eras.find(item => item.startYear <= year && year <= item.endYear)?.name;
  const absent = regimes.filter(chip => chip.objectId && !chip.territory);
  const toggle = (next: Tab) => setTab(current => (current === next ? null : next));
  const pickRegime = (chip: RegimeChip) => {
    if (chip.territory) props.onSelectPolity(chip.territory);
    else if (chip.objectId) props.onOpenObject(chip.objectId);
  };

  return <aside className={`now paper ${tab ? 'is-expanded' : ''} ${props.open ? 'is-open' : ''}`} aria-label="此刻：这一年、这片视野">
    <div className="now-card">
      <div className="now-line">
        <span className="now-ganzhi">{ganzhi(year)}</span>
        <span className="now-era">{period?.name || (era && !regimes.some(chip => chip.name === era) ? era : '')}</span>
        <button className="icon-button now-close" type="button" onClick={props.onClose} aria-label="收起此刻"><CrossIcon /></button>
      </div>
      {regimes.length > 0 && <ul className="regime-chips" aria-label="本年存续的政权">
        {regimes.map(chip => {
          const clickable = Boolean(chip.territory || chip.objectId);
          const title = chip.territory ? `${chip.name}：本年有疆域记录` : chip.objectId ? `${chip.name}：本库无疆域记录，点开看卷宗` : chip.name;
          return <li key={chip.id}>
            <button type="button" disabled={!clickable} title={title} onClick={() => pickRegime(chip)}
              className={`regime-chip ${chip.objectId && !chip.territory ? 'is-absent' : ''} ${chip.selected ? 'is-selected' : ''}`}>
              <i className="dab" style={chip.pigment ? { background: chip.pigment, borderColor: chip.pigment } : undefined} />{chip.name}
            </button>
          </li>;
        })}
      </ul>}
      <div className="now-summary" role="tablist" aria-label="此刻索引">
        <button type="button" role="tab" aria-selected={tab === 'events'} onClick={() => toggle('events')}>事件 <b>{props.eventState === 'ready' ? events.length : '—'}</b></button>
        <button type="button" role="tab" aria-selected={tab === 'polities'} onClick={() => toggle('polities')}>
          政权 <b>{props.polityState === 'ready' ? polities.length : '—'}</b>
          {(props.coverageGaps.length > 0 || absent.length > 0) && <span className="now-flag" title="有缺图或无疆域记录的政权">缺</span>}
        </button>
        {props.divisionState !== 'off' && <button type="button" role="tab" aria-selected={tab === 'divisions'} onClick={() => toggle('divisions')}>区划 <b>{props.divisionState === 'ready' ? divisions.length : '—'}</b></button>}
      </div>
    </div>

    {tab && <div className="now-drawer">
      {tab === 'events' && <section aria-label="本年事件">
        {props.eventState === 'loading' ? <p className="now-message" role="status"><span className="loading-dot" />正在查找 {compactYear(year)} 年的事件</p>
          : props.eventState === 'unavailable' ? <p className="now-message">知识库暂不可用，无法列出事件。</p>
            : events.length === 0 ? <p className="now-message">本库尚未收录 {compactYear(year)} 年的事件。没有收录不表示这一年无事。</p>
              : <>
                <ul className="event-list">
                  {events.map(entry => <li key={entry.object.id}>
                    <button type="button" className={`event-row ${entry.object.id === props.focusId ? 'is-selected' : ''}`} onClick={() => props.onOpenObject(entry.object.id)}>
                      <Seal registry={registry} type="event" size="sm" />
                      <span className="event-name">{entry.object.name}</span>
                      <span className="event-time">{entry.originalText}{entry.certainty !== 'certain' ? ' · 约' : ''}</span>
                    </button>
                  </li>)}
                </ul>
                {events.length > 1 && <p className="now-hint">同年事件的排列不表示先后。</p>}
              </>}
      </section>}

      {tab === 'polities' && <section aria-label="视野内的政权与势力">
        {absent.length > 0 && <p className="gap-note">本年存续而本库无疆域记录：{absent.map(chip => chip.name).join('、')}。地图上不补画。</p>}
        {props.coverageGaps.length > 0 && <p className="gap-note">本年缺图：{props.coverageGaps.slice(0, 4).join('、')}{props.coverageGaps.length > 4 ? '等' : ''}。没有用前后年份补画。</p>}
        {props.polityState === 'error' ? <p className="now-message">疆域资料加载失败。<button type="button" className="text-button" onClick={props.onRetry}>重新加载</button></p>
          : props.polityState === 'loading' ? <p className="now-message" role="status"><span className="loading-dot" />正在展开 {compactYear(year)} 年</p>
            : polities.length === 0 ? <p className="now-message">这片视野内没有疆域记录。空白不表示无人管辖。</p>
              : <ul className="polity-list">
                {polities.slice(0, limit).map(row => {
                  const item = row.territory.properties;
                  const selected = item.entityId === props.selectedEntity;
                  return <li key={`${item.kind}:${item.entityId}`}>
                    <button type="button" className={`polity-row ${selected ? 'is-selected' : ''}`} onClick={() => props.onSelectPolity(row.territory)} aria-pressed={selected}>
                      <i className={`dab ${item.kind === 'relation' ? 'is-relation' : ''}`} style={{ background: row.pigment, borderColor: row.pigment }} />
                      <span className="polity-name">{item.name}</span>
                      <span className={`polity-span ${row.period ? '' : 'is-missing'}`}>{row.period ? `至 ${compactYear(row.period.endYear)}` : item.kind === 'relation' ? '势力范围' : '分期待补'}</span>
                    </button>
                  </li>;
                })}
              </ul>}
        {limit < polities.length && <button type="button" className="more-button" onClick={() => setLimit(limit + 20)}>另有 {polities.length - limit} 个 ↓</button>}
      </section>}

      {tab === 'divisions' && <section aria-label="内部区划">
        {props.divisionLabel && <p className="now-hint">当前层级：{props.divisionLabel}</p>}
        {props.divisionState === 'error' ? <p className="now-message">本地区划资料未载入。运行区划导入脚本后可用。</p>
          : props.divisionState === 'loading' ? <p className="now-message" role="status"><span className="loading-dot" />正在载入区划</p>
            : divisions.length === 0 ? <p className="now-message">这一视野与年份暂无区划记录；放大地图可看到更细一级。</p>
              : <ul className="division-list">
                {divisions.slice(0, divisionLimit).map(division => {
                  const item = division.properties;
                  return <li key={item.id}><button type="button" className={`division-row ${props.selectedDivision === item.id ? 'is-selected' : ''}`} onClick={() => props.onSelectDivision(division)}>
                    <Seal registry={registry} type={item.level === 'polity' ? 'polity' : 'division'} size="sm" />
                    <span className="division-name">{item.name}</span>
                    <span className="division-kind">{divisionType(item)}</span>
                  </button></li>;
                })}
              </ul>}
        {divisionLimit < divisions.length && <button type="button" className="more-button" onClick={() => setDivisionLimit(divisionLimit + 30)}>另有 {divisions.length - divisionLimit} 个 ↓</button>}
      </section>}
    </div>}
  </aside>;
}
