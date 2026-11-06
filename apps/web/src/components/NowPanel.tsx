import { useState } from 'react';
import { activeEntries, eraHeading, type Chronology, type ObjectTypeRegistry } from '../lib/catalog';
import { compactYear, ganzhi } from '../lib/time';
import type { Territory } from '../territories';
import type { Division } from '../divisions';
import { divisionType } from '../divisions';
import { CrossIcon, Eyebrow, Seal } from './marks';

export interface PolityRow { territory: Territory; pigment: string; period?: { startYear: number; endYear: number } }

interface Props {
  year: number;
  chronology: Chronology | null;
  registry: ObjectTypeRegistry | null;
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

export function NowPanel(props: Props) {
  const { year, chronology, registry, polities, selectedEntity, divisions } = props;
  const [limit, setLimit] = useState(9);
  const [divisionLimit, setDivisionLimit] = useState(8);
  const heading = eraHeading(chronology, year);
  const regimes = activeEntries(chronology, year).filter(entry => entry.kind === 'regime');
  const vertical = heading.length > 0 && heading.length <= 4 && !heading.includes('·');
  return <aside className={`now paper ${props.open ? 'is-open' : ''}`} aria-label="此刻：这一年、这片视野">
    <div className="now-head">
      <Eyebrow aside={<button className="icon-button now-close" type="button" onClick={props.onClose} aria-label="收起此刻"><CrossIcon /></button>}>此 刻</Eyebrow>
      <div className="now-era">
        {vertical && <div className="now-era-vertical">{heading}</div>}
        <div className="now-era-text">
          <div className="now-year">{year < 0 && <small>前</small>}{Math.abs(year)}<small>年</small></div>
          <div className="now-ganzhi">{ganzhi(year)}{!vertical && heading ? ` · ${heading}` : ''}</div>
          {vertical && regimes.length > 0 && regimes.map(entry => entry.name).join(' · ') !== heading && <div className="now-regimes">{regimes.map(entry => entry.name).join(' · ')}</div>}
        </div>
      </div>
    </div>

    <div className="now-scroll">
      <section className="now-section" aria-label="视野内的政权与势力">
        <Eyebrow aside={<span className="count">{props.polityState === 'ready' ? polities.length : '—'}</span>}>政权与势力</Eyebrow>
        {props.polityState === 'error' ? <p className="now-message">疆域资料加载失败。<button type="button" className="text-button" onClick={props.onRetry}>重新加载</button></p>
          : props.polityState === 'loading' ? <p className="now-message" role="status"><span className="loading-dot" />正在展开 {compactYear(year)} 年</p>
            : polities.length === 0 ? <p className="now-message">这片视野内暂无疆域记录。拖动地图或换一个年份。</p>
              : <ul className="polity-list">
                {polities.slice(0, limit).map(row => {
                  const item = row.territory.properties;
                  const selected = item.entityId === selectedEntity;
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
        {props.coverageGaps.length > 0 && <p className="gap-note">本年缺图：{props.coverageGaps.slice(0, 4).join('、')}{props.coverageGaps.length > 4 ? '等' : ''}。没有用前后年份补画。</p>}
      </section>

      {props.divisionState !== 'off' && <section className="now-section" aria-label="内部区划">
        <Eyebrow aside={<span className="count">{props.divisionState === 'ready' ? divisions.length : '—'}</span>}>内部区划{props.divisionLabel ? ` · ${props.divisionLabel}` : ''}</Eyebrow>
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
    </div>

    <ul className="now-notes">
      <li>疆域为来源概图，未逐段复原</li>
      <li>河道与地势为现代地理</li>
      <li>空白不表示无人管辖</li>
    </ul>
  </aside>;
}
