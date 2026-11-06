import { useEffect, useRef, useState } from 'react';
import { periodOf, usePeriods, type ObjectTypeRegistry, type Period } from '../lib/catalog';
import { spanLabel } from '../lib/time';
import { LensSheet } from './Lenses';
import { AuthoringTag } from './Topics';

function Counts({ period, registry }: { period: Period; registry: ObjectTypeRegistry | null }) {
  const coverage = period.coverage;
  if (!coverage) return <span className="period-counts">—</span>;
  if (!coverage.claims) return <span className="period-counts is-empty">尚未收录</span>;
  const order = registry?.types.map(item => item.id) || Object.keys(coverage.objectTypes);
  const parts = order.filter(id => coverage.objectTypes[id]).map(id => {
    const label = registry?.types.find(item => item.id === id)?.label || id;
    return `${label} ${coverage.objectTypes[id]}`;
  });
  return <span className="period-counts">{[...parts, `记载 ${coverage.claims}`].join(' · ')}</span>;
}

/** 目录：按时间脊的分段列出每个时期收了什么、没收什么。条数只表示收录量。 */
export function PeriodsLens({ year, registry, onGo, onClose }: {
  year: number; registry: ObjectTypeRegistry | null; onGo: (start: number, end: number, hasRecords: boolean) => void; onClose: () => void;
}) {
  const { data, error } = usePeriods(true);
  const current = data ? periodOf(data.periods, year) : null;
  const [open, setOpen] = useState('');
  const [opened, setOpened] = useState(false);
  const currentRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!current || opened) return;
    setOpened(true);
    setOpen(current.era);
  }, [current, opened]);
  useEffect(() => { if (opened) currentRow.current?.scrollIntoView({ block: 'start' }); }, [opened]);

  return <LensSheet title="目录" note="每个时期本库收了什么、没收什么；条数只表示收录量，不表示历史的多少或轻重" onClose={onClose}>
    {error && <p className="lens-muted">目录暂不可读。地图仍可使用。</p>}
    {data && !data.knowledgeReady && <p className="lens-muted">知识库暂不可用，下面只列各时期的说明，没有收录条数。</p>}
    <ol className="periods">
      {(data?.periods || []).map(period => {
        const expanded = open === period.era;
        const hasRecords = Boolean(period.coverage?.claims);
        return <li key={period.era} ref={period === current ? currentRow : undefined} className={`${period === current ? 'is-current' : ''} ${hasRecords ? '' : 'is-empty'}`}>
          <button type="button" className="period-head" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : period.era)}>
            <b>{period.era}</b><small>{spanLabel(period.startYear, period.endYear)}</small>
            <Counts period={period} registry={registry} />
          </button>
          {expanded && <div className="period-body">
            {period.note?.summary && <p className="period-summary">{period.note.summary}<AuthoringTag authoring={data!.authoring} /></p>}
            {period.note
              ? <p className="folio-note"><b>收录范围</b>{period.note.scope}</p>
              : <p className="lens-muted">{hasRecords ? '这个时期的收录范围说明尚未撰写。' : '本库还没有收录这个时期的人物、事件与记载。地图与时间脊仍可浏览。'}</p>}
            {period.coverage && period.coverage.works.length > 0 && <div className="period-works">
              <h4>所据材料</h4>
              <ul>
                {period.coverage.works.map(work => <li key={work.source.id}>
                  <span>《{work.source.title}》</span><small>{work.claims} 条</small>
                </li>)}
              </ul>
              {period.coverage.disputedClaims > 0 && <p className="lens-muted">其中 {period.coverage.disputedClaims} 条有不同记载，各说并列，见“史料”透镜的异说栏。</p>}
            </div>}
            {period.note && period.note.gaps.length > 0 && <div className="period-gaps">
              <h4>已知缺口</h4>
              <ul>{period.note.gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>
            </div>}
            <button type="button" className="text-button" onClick={() => onGo(period.startYear, period.endYear, hasRecords)}>
              {hasRecords ? '在年表中查看' : '转到地图'}
            </button>
          </div>}
        </li>;
      })}
    </ol>
    {data && <p className="lens-foot">条数统计本库已收录、有文字出处的人物、事件、政权等及其记载；一个对象跨两个时期时两边都计。说明文字的整理方式：{data.authoring.method}{data.authoring.note && ` ${data.authoring.note}`}</p>}
  </LensSheet>;
}
