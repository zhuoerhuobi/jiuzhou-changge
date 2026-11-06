import type { HistoricalPlace } from '../atlas';
import { placeType, safeSourceUrl } from '../atlas';
import type { Division } from '../divisions';
import { divisionType } from '../divisions';
import type { Territory } from '../territories';
import type { TerritoryEntityDetail } from './catalog';
import { spanLabel, compactYear } from './time';

/**
 * 卷宗渲染的通用对象视图。地图上的政权、区划、地点都先转成它，
 * 以后人物、事件、制度等类型接入时只需新增适配，不改卷宗组件。
 */
export interface ObjectRef { type: string; id: string }
export interface ObjectFact { label: string; value: string; note?: string; missing?: boolean }
export interface ObjectNote { label: string; text: string; refs?: SourceLink[] }
export interface SourceLink { title: string; url?: string; detail?: string }
export interface ObjectVersions { label: string; start: number; end: number; current?: number; items: { start: number; end: number }[] }
export interface ObjectView {
  ref: ObjectRef;
  type: string;
  title: string;
  subtitle?: string;
  pigment?: string;
  span?: { label: string; start: number; end: number; hasEvidence?: boolean };
  facts: ObjectFact[];
  versions?: ObjectVersions;
  notes: ObjectNote[];
  sources: SourceLink[];
  focus?: { bounds: [number, number, number, number]; maxZoom: number } | { point: [number, number]; zoom: number };
}

/* 矿彩按对象稳定分配：同一政权跨年份同色；同一年邻接的政权在地图层再错开。 */
export const pigments = ['#345896', '#c47034', '#d6a62c', '#b64a6e', '#3a78aa', '#8260a0', '#aa5c4a', '#749c46', '#3c9278', '#6e7a88'];
export function pigmentIndex(key: string) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) { hash ^= key.charCodeAt(index); hash = Math.imul(hash, 16777619); }
  return Math.abs(hash) % pigments.length;
}

export function territoryView(territory: Territory, year: number, pigment: string, detail: TerritoryEntityDetail | null): ObjectView {
  const item = territory.properties;
  const period = detail?.periods.find(entry => entry.startYear <= year && year <= entry.endYear) || detail?.periods[0]
    || (item.period ? { ...item.period, note: item.calibrationNote, sources: item.calibrationSources || [] } : undefined);
  const source = safeSourceUrl(item.sourceUrl);
  const wiki = safeSourceUrl(item.wikipediaUrl || undefined);
  const refs = (period?.sources || item.calibrationSources || []).map(ref => ({ title: ref.title, url: safeSourceUrl(ref.url || undefined) }));
  const notes: ObjectNote[] = [];
  const note = period?.note || item.calibrationNote;
  if (note) notes.push({ label: '勘正', text: note, refs });
  if (item.kind === 'relation') notes.push({ label: '性质', text: '势力范围：影响或羁縻所及，不等同于直接管辖的疆域。' });
  return {
    ref: { type: 'polity', id: item.id },
    type: 'polity',
    title: item.name,
    subtitle: item.nativeName && item.nativeName !== item.name ? item.nativeName : undefined,
    pigment,
    span: period ? { label: '勘正分期', start: period.startYear, end: period.endYear, hasEvidence: period.sources.length > 0 } : undefined,
    facts: [
      { label: '本年所示疆域', value: spanLabel(item.startYear, item.endYear), note: '源图记录' },
      { label: '边界性质', value: item.kind === 'relation' ? '势力范围概图' : '来源概图', note: '未逐段复原' },
      ...(period ? [] : [{ label: '分期', value: '分期待补', missing: true }]),
    ],
    versions: detail && detail.records.length > 1 ? {
      label: `疆域版本 · ${detail.records.length} 条源图记录`,
      start: detail.records[0].startYear,
      end: detail.records[detail.records.length - 1].endYear,
      current: year,
      items: detail.records.map(record => ({ start: record.startYear, end: record.endYear })),
    } : undefined,
    notes,
    sources: [
      ...(source ? [{ title: 'Cliopatria v0.2.1 · 区域子集', url: source, detail: 'CC BY 4.0' }] : []),
      ...refs.map(ref => ({ ...ref, detail: '分期依据' })),
      ...(wiki ? [{ title: '相关条目', url: wiki, detail: '外部百科，非本库考据' }] : []),
    ],
    focus: { bounds: item.bbox, maxZoom: 6 },
  };
}

export function divisionView(division: Division): ObjectView {
  const item = division.properties;
  const source = safeSourceUrl(item.sourceUrl);
  return {
    ref: { type: item.level === 'polity' ? 'polity' : 'division', id: item.id },
    type: item.level === 'polity' ? 'polity' : 'division',
    title: item.name,
    subtitle: item.romanizedName || undefined,
    facts: [
      { label: item.snapshotYear ? '区划截面' : '记录年代', value: item.snapshotYear ? `${compactYear(item.snapshotYear)} 年` : spanLabel(item.startYear, item.endYear) },
      { label: '类型', value: divisionType(item) },
      ...(item.parentName ? [{ label: '上级', value: item.parentName }] : []),
      ...(item.provinceName && item.provinceName !== item.parentName ? [{ label: '所属', value: item.provinceName }] : []),
    ],
    notes: !item.snapshotYear && item.level !== 'polity'
      ? [{ label: '覆盖', text: '连续时期的区划资料主要收录华南及东南地区，其他地区缺图不表示没有建置。' }]
      : [],
    sources: source ? [{ title: item.sourceLabel, url: source, detail: 'CHGIS' }] : [{ title: item.sourceLabel }],
    focus: { bounds: item.bbox, maxZoom: item.level === 'county' ? 8 : item.level === 'prefecture' ? 7 : 6 },
  };
}

export function placeView(place: HistoricalPlace): ObjectView {
  const source = safeSourceUrl(place.sourceUrl);
  return {
    ref: { type: 'place', id: place.id },
    type: 'place',
    title: place.name,
    subtitle: place.romanizedName || undefined,
    facts: [
      { label: '记录年代', value: spanLabel(place.startYear, place.endYear) },
      { label: '类型', value: placeType(place) },
      ...(place.parentName ? [{ label: '所属', value: place.parentName }] : []),
      { label: '位置', value: `${place.longitude.toFixed(2)}° E · ${place.latitude.toFixed(2)}° N` },
    ],
    notes: place.note ? [{ label: '说明', text: place.note }] : [],
    sources: source ? [{ title: 'CHGIS 历史地名', url: source, detail: '原始记录' }] : [],
    focus: { point: [place.longitude, place.latitude], zoom: 6 },
  };
}
