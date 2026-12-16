import { useEffect, useMemo, useState } from 'react';
import { eraAt, usePeriods, type Chronology, type Period } from '@/lib/catalog';
import { timeBounds, useDossier, useTopics, type Dossier, type EventEntry, type ExhibitionListing, type TopicListing } from '@/lib/knowledge';
import { portraitIds } from '@/lib/portraits';
import { compactYear, spanLabel } from '@/lib/time';
import { Portrait, RedSeal } from '@/ui/marks';
import { plainFirstSentence } from '@/ui/Prose';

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

/** 按日期轮换：同一天看到的相同；salt 让三个入口各取各的。 */
function pick<T>(items: T[], salt: number): T | undefined {
  if (!items.length) return undefined;
  const now = new Date();
  let hash = Math.imul(now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate() + salt * 7919, 0x5bd1e995) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995) >>> 0;
  hash ^= hash >>> 15;
  return items[(hash >>> 0) % items.length];
}
const firstSentence = plainFirstSentence;

function lifeOf(dossier: Dossier) {
  const year = (property: string) => {
    const claim = dossier.claims.find(item => item.property === property && item.value?.time);
    return claim ? timeBounds(claim.value!.time)?.start ?? null : null;
  };
  return { birth: year('birth'), death: year('death') };
}

/**
 * 一人、一事、一问：从已收录的内容里各取一个作入口，按日期轮换。
 * 人取有画像的，事取有概述的，问取专题的核心问题与专题树上的问题节点；都不另写文字。
 */
function Picks({ topics, events, onPerson, onEvent, onQuestion }: {
  topics: TopicListing[] | null; events: EventEntry[] | null;
  onPerson: (id: string, year: number | null) => void; onEvent: (id: string, year: number) => void; onQuestion: (topicId: string, focusId: string) => void;
}) {
  const personId = useMemo(() => pick(portraitIds, 1) || '', []);
  const event = useMemo(() => pick((events || []).filter(item => item.described), 2), [events]);
  const question = useMemo(() => pick((topics || []).flatMap(topic => [
    { text: topic.researchQuestion, topic, focusId: '' },
    ...topic.nodes.filter(node => node.kind === 'question' && node.title).map(node => ({
      text: node.title!, topic, focusId: topic.nodes.find(item => node.attach?.includes(item.id) && item.objectId)?.objectId || '',
    })),
  ]).filter(item => item.text), 3), [topics]);
  const { data: person } = useDossier(personId);
  const { data: happened } = useDossier(event?.id || '');
  const life = person ? lifeOf(person) : null;
  /* 进画像墙时年份落在此人成年以后，墙才是他那一朝的 */
  const lifeYear = life ? (life.birth !== null && life.death !== null ? Math.round((Math.min(life.birth + 20, life.death) + life.death) / 2) : life.death ?? life.birth) : null;
  if (!person && !event && !question) return null;
  return <div className="cover-picks">
    {person && <button type="button" className="cover-pick" onClick={() => onPerson(person.object.id, lifeYear)}>
      <Portrait id={person.object.id} name={person.object.name} />
      <span className="cover-pick-text">
        <small>一人</small>
        <b>{person.object.name}</b>
        {life && (life.birth !== null || life.death !== null) && <time>{life.birth !== null && life.death !== null ? spanLabel(life.birth, life.death) : life.birth !== null ? `${compactYear(life.birth)} 生` : `卒 ${compactYear(life.death!)}`}</time>}
        <span>{firstSentence(person.description?.text)}</span>
      </span>
    </button>}
    {event && <button type="button" className="cover-pick" onClick={() => onEvent(event.id, event.startYear)}>
      <span className="cover-pick-text">
        <small>一事</small>
        <b>{event.name}</b>
        <time>{compactYear(event.startYear)} 年</time>
        <span>{firstSentence(happened?.description?.text)}</span>
      </span>
    </button>}
    {question && <button type="button" className="cover-pick is-question" onClick={() => onQuestion(question.topic.id, question.focusId)}>
      <span className="cover-pick-text">
        <small>一问</small>
        <b>{question.text}</b>
        <time>{question.topic.title.split('：').pop()}</time>
      </span>
    </button>}
  </div>;
}

/**
 * 扉页：网址不带参数时的第一屏。书名竖排在左，朝代按先后排成一列列书页，点哪一段就从哪一段翻开；
 * 下面是文明专题与导览两个入口。朝代下的数字是本库收录的人物与事件数。
 */
export function Cover({ chronology, exhibitions, events, onEra, onTopic, onCulture, onExhibition, onExhibitions, onEnter, onPerson, onEvent, onQuestion }: {
  chronology: Chronology | null; exhibitions: ExhibitionListing[]; events: EventEntry[] | null;
  onEra: (era: Era) => void; onTopic: (id: string) => void; onCulture: () => void; onExhibition: (id: string, autoPlay?: boolean) => void; onExhibitions: () => void; onEnter: () => void;
  onPerson: (id: string, year: number | null) => void; onEvent: (id: string, year: number) => void; onQuestion: (topicId: string, focusId: string) => void;
}) {
  const { data: catalog } = usePeriods(true);
  const { data: topics } = useTopics(true);
  /* 各时期的立像：专题树上带立像的节按年代归到时间脊的分段，主干上的优先；没有立像的时期不放图 */
  const figures = useMemo(() => {
    const result = new Map<string, { plate: string; main: boolean }>();
    for (const topic of topics || []) for (const node of topic.nodes) {
      const era = node.plate && node.year != null ? eraAt(chronology?.eras, node.year) : null;
      if (!era || (result.has(era.name) && (result.get(era.name)!.main || !node.main))) continue;
      result.set(era.name, { plate: node.plate!, main: Boolean(node.main) });
    }
    return result;
  }, [topics, chronology]);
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
        <button type="button" className="cover-enter cover-enter-mobile" onClick={onEnter}>展卷<span aria-hidden="true">→</span></button>
      </header>
      <ol className="cover-eras" aria-label="从哪一段开始" onMouseLeave={() => setHovered('')}>
        {(chronology?.eras || []).map((era, index) => {
          const counts = eraCounts(periods.get(era.name));
          /* 大字是时期，小字是这一段里年表上的政权，仿刻本的双行小注 */
          const regimes = [...new Set((chronology?.entries || []).filter(entry => entry.kind === 'regime' && entry.startYear < era.endYear && entry.endYear > era.startYear)
            .sort((a, b) => a.startYear - b.startYear).map(entry => entry.name))].filter(name => name !== era.name);
          const figure = figures.get(era.name);
          const note = fit(regimes, figure ? 15 : 23);
          return <li key={era.name} style={{ animationDelay: `${index * 28}ms` }}>
            <button type="button" className={counts.length ? '' : 'is-empty'} onClick={() => onEra(era)}
              onMouseEnter={() => setHovered(era.name)} onFocus={() => setHovered(era.name)} aria-label={`${era.name}，${spanLabel(era.startYear, era.endYear)}`}>
              <b>{era.name}</b>
              {note.length > 0 && <span className="cover-era-note">{note.map(name => <i key={name}>{name}</i>)}</span>}
              {figure && <img className="cover-era-figure" src={`/${figure.plate}`} alt="" loading="lazy" />}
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
    <Picks topics={topics} events={events} onPerson={onPerson} onEvent={onEvent} onQuestion={onQuestion} />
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
      {exhibitions.length > 0 && <div className="cover-door">
        <button type="button" className="cover-door-name" onClick={onExhibitions}>特展</button>
        <ul>
          {exhibitions.map(item => <li key={item.id}>
            <button type="button" className="cover-tour" onClick={() => onExhibition(item.id)}>
              <span>{item.title}</span><small>{item.continuous ? item.acts.length + ' 卷' : item.sceneCount + ' 幕'}</small>
            </button>
            <button type="button" className="ex-cover-play" aria-label={`自动播放《${item.title}》`} title="自动播放" onClick={() => onExhibition(item.id, true)}>▶</button>
          </li>)}
        </ul>
      </div>}
      <button type="button" className="cover-enter" onClick={onEnter}>展卷<span aria-hidden="true">→</span></button>
    </footer>
  </section>;
}
