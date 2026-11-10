import { useEffect, useMemo, useRef, useState } from 'react';
import { eraAt, type Chronology } from '@/lib/catalog';
import { useTimeline } from '@/lib/knowledge';

export interface YearRange { start: number; end: number }

/**
 * 时间脊的视窗与本段事件。视窗为 null 是全史，否则是近景的年份范围。
 * 一次取数同时供事件轨、此刻与年表：近景取视窗，全史取当前朝代。
 */
export function useSpineWindow(chronology: Chronology | null, year: number, minYear: number, maxYear: number) {
  const [range, setRange] = useState<YearRange | null>(null);
  const opened = useRef(false);
  const era = eraAt(chronology?.eras, year);
  const eraRange = useMemo(() => (era ? { start: era.startYear, end: era.endYear } : null), [era]);
  const { data: timeline, error: timelineError } = useTimeline(range || eraRange);
  const eventsThisYear = useMemo(() => timeline?.items.filter(entry => (entry.startYear ?? Infinity) <= year && year <= (entry.endYear ?? entry.startYear ?? -Infinity)) || [], [timeline, year]);

  /* 建议的近景：当前朝代收录事件的分布范围，前后留白，至少四十年；没有事件时取整个朝代 */
  const suggested = useMemo(() => {
    const items = (!range && timeline?.items) || [];
    const starts = items.flatMap(entry => (entry.startYear === null ? [] : [entry.startYear]));
    const ends = items.flatMap(entry => (entry.endYear ?? entry.startYear ?? null) === null ? [] : [(entry.endYear ?? entry.startYear)!]);
    if (!starts.length) return null;
    const first = Math.min(...starts);
    const last = Math.max(...ends, ...starts);
    const pad = Math.max(6, Math.ceil((40 - (last - first)) / 2));
    const start = Math.max(minYear, first - pad);
    const end = Math.min(maxYear, last + pad);
    return { start: start === 0 ? -1 : start, end: end === 0 ? 1 : end };
  }, [timeline, range, minYear, maxYear]);

  /* 首次打开时，若当前朝代已有收录事件，直接进入近景，事件刻度才看得见 */
  useEffect(() => {
    if (opened.current || !timeline || !eraRange) return;
    opened.current = true;
    if (!range && timeline.total > 0 && suggested) setRange(suggested);
  }, [timeline, eraRange, range, suggested]);

  /* 年份走出近景视窗时，视窗跟随平移 */
  useEffect(() => {
    if (!range || (year >= range.start && year <= range.end)) return;
    const span = range.end - range.start;
    const start = Math.max(minYear, Math.min(maxYear - span, year - Math.round(span / 2)));
    setRange({ start: start === 0 ? 1 : start, end: start + span === 0 ? 1 : start + span });
  }, [year, range, minYear, maxYear]);

  return { range, setRange, era, eraRange, timeline, timelineError, eventsThisYear, suggested };
}
