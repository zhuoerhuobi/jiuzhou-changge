import { useEffect } from 'react';
import type { AtlasData } from '../atlas';
import { safeSourceUrl } from '../atlas';
import type { Chronology } from '../lib/catalog';
import type { TerritoryIndex } from '../territories';
import type { DivisionIndex } from '../divisions';
import { compactYear } from '../lib/time';
import { CrossIcon, Eyebrow } from './marks';

interface Props {
  onClose: () => void;
  territoryIndex: TerritoryIndex | null;
  divisionIndex: DivisionIndex | null;
  places: AtlasData | null;
  chronology: Chronology | null;
}

/** 收录说明：这里有什么、缺什么、来自哪里，以及尚未开始的板块。 */
export function AboutPanel({ onClose, territoryIndex, divisionIndex, places, chronology }: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="about-backdrop" onClick={onClose}>
    <section className="about paper" role="dialog" aria-modal="true" aria-label="数据说明" onClick={event => event.stopPropagation()}>
      <header className="about-head">
        <h2>数据说明</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="关闭数据说明"><CrossIcon /></button>
      </header>
            <div className="about-grid">
        <article>
          <Eyebrow>疆域</Eyebrow>
          {territoryIndex ? <>
            <p><b>{territoryIndex.dataset.entityCount.toLocaleString('zh-CN')}</b> 个政权与势力 · <b>{territoryIndex.dataset.recordCount.toLocaleString('zh-CN')}</b> 条带年代的疆域记录，{compactYear(territoryIndex.dataset.minYear)}—{compactYear(territoryIndex.dataset.maxYear)}。</p>
            <a href={safeSourceUrl(territoryIndex.dataset.sourceUrl)} target="_blank" rel="noreferrer">{territoryIndex.dataset.attribution} ↗</a>
          </> : <p>疆域索引未载入。</p>}
        </article>
        <article>
          <Eyebrow>内部区划</Eyebrow>
          {divisionIndex ? <>
            <p>{divisionIndex.levels.map(level => `${level.label} ${level.recordCount.toLocaleString('zh-CN')} 条`).join('；')}。</p>
            <p>截面年份 {divisionIndex.snapshots.join('、')}；较早时期的连续区划主要覆盖华南、东南部分地区。</p>
            <a href={safeSourceUrl(divisionIndex.dataset.sourceUrl)} target="_blank" rel="noreferrer">{divisionIndex.dataset.attribution} ↗</a>
          </> : <p>区划资料未载入。</p>}
        </article>
        <article>
          <Eyebrow>历史地名</Eyebrow>
          {places ? <>
            <p><b>{places.dataset.recordCount.toLocaleString('zh-CN')}</b> 条地名点位。{places.dataset.coverage}</p>
            <a href={safeSourceUrl(places.dataset.sourceUrl)} target="_blank" rel="noreferrer">{places.dataset.attribution} ↗</a>
          </> : <p>地名资料未载入。</p>}
        </article>
        <article>
          <Eyebrow>历代年表</Eyebrow>
          {chronology ? <>
            <p>时间脊的 {chronology.entries.length} 条政权与时期区间。</p>
            {chronology.sources.map(source => source.url
              ? <a key={source.id} href={safeSourceUrl(source.url)} target="_blank" rel="noreferrer">{source.title} ↗</a>
              : <span key={source.id} className="about-path">{source.title} · {source.path}</span>)}
          </> : <p>年表未载入。</p>}
        </article>
        <article>
          <Eyebrow>底图</Eyebrow>
          <p>陆地、河流、湖泊来自 Natural Earth，地势来自公开高程瓦片。</p>
          <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth ↗</a>
          <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles ↗</a>
        </article>
        <article>
          <Eyebrow>收录范围</Eyebrow>
          <p>人物、事件与史料按时期逐段收录，各时期的收录见顶栏“目录”。</p>
        </article>
      </div>
    </section>
  </div>;
}
