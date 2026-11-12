import { useEffect, useState } from 'react';
import { usePeriods, type Chronology, type Period } from '@/lib/catalog';
import { useTopics, type Tour } from '@/lib/knowledge';
import { compactYear, spanLabel } from '@/lib/time';
import { RedSeal } from '@/ui/marks';

type Era = Chronology['eras'][number];

const counted: [string, string][] = [['person', '人'], ['event', '事']];

function eraCounts(period: Period | undefined) {
  const types = period?.coverage?.objectTypes || {};
  return counted.filter(([id]) => types[id]).map(([id, label]) => ({ label, count: types[id] }));
}

/** 小注只排两行。每个名字整个排、不折行，样式把第三行起裁掉；这里只按字数先收一道，免得排进去又看不见。 */
function fit(names: string[], room = 23) {
  const kept: string[] = [];
  let used = 0;
  for (const name of names) {
    const size = [...name].length + 1;
    if (used + size > room + 1) break;
    kept.push(name);
    used += size;
  }
  return kept;
}

/**
 * 扉页：网址不带参数时的第一屏。书名竖排在左，朝代按先后排成一列列书页，点哪一段就从哪一段翻开；
 * 下面是文明专题与导览两个入口。朝代下的数字是本库收录的人物与事件数。
 */
export function Cover({ chronology, tours, onEra, onTopic, onCulture, onTour, onEnter }: {
  chronology: Chronology | null; tours: Tour[];
  onEra: (era: Era) => void; onTopic: (id: string) => void; onCulture: () => void; onTour: (id: string) => void; onEnter: () => void;
}) {
  const { data: catalog } = usePeriods(true);
  const { data: topics } = useTopics(true);
  const [hovered, setHovered] = useState('');
  const periods = new Map((catalog?.periods || []).map(period => [period.era, period]));
  const shown = chronology?.eras.find(era => era.name === hovered);
  const summary = shown ? periods.get(shown.name)?.note?.summary || periods.get(shown.name)?.note?.scope || '' : '';
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) onEnter(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnter]);

  return <section className="cover" aria-label="九州长歌">
    <div className="cover-book">
      <header className="cover-title">
        <p>史前至一九一二<i aria-hidden="true" />中国及周边</p>
        <h1>九州长歌</h1>
        <RedSeal chars={['长', '九', '歌', '州']} />
      </header>
      <ol className="cover-eras" aria-label="从哪一段开始" onMouseLeave={() => setHovered('')}>
        {(chronology?.eras || []).map((era, index) => {
          const counts = eraCounts(periods.get(era.name));
          /* 大字是时期，小字是这一段里年表上的政权，仿刻本的双行小注 */
          const regimes = [...new Set((chronology?.entries || []).filter(entry => entry.kind === 'regime' && entry.startYear < era.endYear && entry.endYear > era.startYear)
            .sort((a, b) => a.startYear - b.startYear).map(entry => entry.name))].filter(name => name !== era.name);
          const note = fit(regimes);
          return <li key={era.name} style={{ animationDelay: `${index * 28}ms` }}>
            <button type="button" className={counts.length ? '' : 'is-empty'} onClick={() => onEra(era)}
              onMouseEnter={() => setHovered(era.name)} onFocus={() => setHovered(era.name)} aria-label={`${era.name}，${spanLabel(era.startYear, era.endYear)}`}>
              <b>{era.name}</b>
              {note.length > 0 && <span className="cover-era-note">{note.map(name => <i key={name}>{name}</i>)}</span>}
              <span className="cover-era-foot">
                {counts.map(item => <small key={item.label}>{item.label}<em>{item.count}</em></small>)}
                <time>{compactYear(era.startYear)}</time>
              </span>
            </button>
          </li>;
        })}
      </ol>
    </div>
    <p className={`cover-caption ${shown ? 'is-era' : ''}`} aria-live="polite">
      {shown ? <><b>{shown.name}</b><time>{spanLabel(shown.startYear, shown.endYear)}</time>{summary}</> : '沿时间、山河、人物与文明，漫游中国历史。'}
    </p>
    <footer className="cover-doors">
      {topics && topics.length > 0 && <div className="cover-door">
        <button type="button" className="cover-door-name" onClick={onCulture}>文明</button>
        <ul>
          {topics.map(topic => <li key={topic.id}>
            <button type="button" className="cover-plate" onClick={() => onTopic(topic.id)}>
              {topic.plate && <img src={`/${topic.plate}`} alt="" loading="lazy" />}
              <span>{topic.title.split('：').pop()}</span>
            </button>
          </li>)}
        </ul>
      </div>}
      {tours.length > 0 && <div className="cover-door">
        <span className="cover-door-name">导览</span>
        <ul>
          {tours.map(tour => <li key={tour.id}>
            <button type="button" className="cover-tour" onClick={() => onTour(tour.id)}>
              <span>{tour.title}</span><small>{tour.steps.length} 步</small>
            </button>
          </li>)}
        </ul>
      </div>}
      <button type="button" className="cover-enter" onClick={onEnter}>展卷<span aria-hidden="true">→</span></button>
    </footer>
  </section>;
}
