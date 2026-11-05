import { isModuleId, type ModuleId } from './modules';

export interface Exploration {
  view: ModuleId;
  from: string;
  to: string;
  query: string;
  invalidLink: boolean;
}

export function isHistoricalYear(value: string): boolean {
  return /^-?[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

export function validateRange(from: string, to: string): string | null {
  if ((from && !isHistoricalYear(from)) || (to && !isHistoricalYear(to))) {
    return '请输入非零整数年份。公元前年份请使用负数，例如 -221。';
  }
  if (from && to && Number(from) > Number(to)) {
    return '起始年份应早于或等于结束年份。';
  }
  return null;
}

export function readExploration(): Exploration {
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const invalidRange = Boolean(validateRange(from, to));
  return {
    view: isModuleId(rawView) ? rawView : 'map',
    from: invalidRange ? '' : from,
    to: invalidRange ? '' : to,
    query: (params.get('q') || '').trim().slice(0, 120),
    invalidLink: invalidRange || Boolean(rawView && !isModuleId(rawView)),
  };
}

export function explorationUrl(state: Exploration): string {
  const params = new URLSearchParams();
  params.set('view', state.view);
  if (state.from) params.set('from', state.from);
  if (state.to) params.set('to', state.to);
  if (state.query) params.set('q', state.query);
  return `${window.location.pathname}?${params.toString()}`;
}

export function formatYear(value: string): string {
  return Number(value) < 0 ? `公元前 ${Math.abs(Number(value))} 年` : `公元 ${value} 年`;
}
