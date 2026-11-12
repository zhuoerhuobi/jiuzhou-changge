import { useEffect } from 'react';
import type { AtlasData } from '@/lib/atlas';
import { safeSourceUrl } from '@/lib/atlas';
import type { Chronology } from '@/lib/catalog';
import type { TerritoryIndex } from '@/lib/territories';
import type { DivisionIndex } from '@/lib/divisions';
import { compactYear } from '@/lib/time';
import type { LensId } from '@/app/state';
import { CrossIcon, Eyebrow } from '@/ui/marks';

interface Props {
  onClose: () => void;
  territoryIndex: TerritoryIndex | null;
  divisionIndex: DivisionIndex | null;
  places: AtlasData | null;
  chronology: Chronology | null;
  onLens: (id: LensId) => void;
}

/** 收录说明：这里有什么、缺什么、来自哪里，以及尚未开始的板块。 */
export function About({ onClose, territoryIndex, divisionIndex, places, chronology, onLens }: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="about-backdrop" onClick={onClose}>
    <section className="about" role="dialog" aria-modal="true" aria-label="数据说明" onClick={event => event.stopPropagation()}>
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
          <p>人物、事件与史料按时期逐段收录。</p>
          <p className="about-links">
            <button type="button" className="text-button" onClick={() => onLens('periods')}>时期目录</button>
            <button type="button" className="text-button" onClick={() => onLens('sources')}>史料</button>
            <button type="button" className="text-button" onClick={() => onLens('variants')}>异说</button>
          </p>
        </article>
      </div>
    </section>
  </div>;
}
