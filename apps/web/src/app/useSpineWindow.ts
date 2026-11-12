import { useEffect, useMemo, useState } from 'react';
import { eraAt, type Chronology } from '@/lib/catalog';

export interface YearRange { start: number; end: number }

/** 时间脊的视窗。视窗为 null 是全史，否则是近景的年份范围；年表的范围近景取视窗，全史取当前朝代。 */
export function useSpineWindow(chronology: Chronology | null, year: number, minYear: number, maxYear: number) {
  const [range, setRange] = useState<YearRange | null>(null);
  const era = eraAt(chronology?.eras, year);
  const eraRange = useMemo(() => (era ? { start: era.startYear, end: era.endYear } : null), [era]);

  /* 年份走出近景视窗时，视窗跟随平移 */
  useEffect(() => {
    if (!range || (year >= range.start && year <= range.end)) return;
    const span = range.end - range.start;
    const start = Math.max(minYear, Math.min(maxYear - span, year - Math.round(span / 2)));
    setRange({ start: start === 0 ? 1 : start, end: start + span === 0 ? 1 : start + span });
  }, [year, range, minYear, maxYear]);

  return { range, setRange, era, eraRange };
}
