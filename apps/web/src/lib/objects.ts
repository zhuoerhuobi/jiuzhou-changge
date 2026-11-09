import type { HistoricalPlace } from '../atlas';
import { placeType, safeSourceUrl } from '../atlas';
import type { Division } from '../divisions';
import { divisionType } from '../divisions';
import type { Territory } from '../territories';
import type { TerritoryEntityDetail } from './catalog';
import type { ObjectTypeRegistry } from './catalog';
import {
  careerSteps, covers, eventPlaces, eventSides, lineageSteps, nameAt, nearestRecordedYear, placeEvents, pointNear, propertyFacts, timeBounds,
  type CareerStep, type Dossier, type PropertyFact, type RelatedObjects, type Side,
} from './knowledge';
import { spanLabel, compactYear } from './time';

/**
 * 卷宗渲染的通用对象视图。地图上的政权、区划、地点都先转成它，
 * 以后人物、事件、制度等类型接入时只需新增适配，不改卷宗组件。
 */
export interface ObjectRef { type: string; id: string }
export interface ObjectFact { label: string; value: string; note?: string; missing?: boolean }
export interface ObjectNote { label: string; text: string; refs?: SourceLink[] }
/** dataset：图层数据集本身的链接；知识库卷宗可用时，证据卡已给出同一出处，不再重复列出。 */
export interface SourceLink { title: string; url?: string; detail?: string; dataset?: boolean }
export interface ObjectVersions { label: string; start: number; end: number; current?: number; items: { start: number; end: number }[] }
export interface ObjectView {
  ref: ObjectRef;
  type: string;
  title: string;
  subtitle?: string;
  pigment?: string;
  span?: { label: string; start: number; end: number; original?: string; hasEvidence?: boolean };
  facts: ObjectFact[];
  /** 概述：说明这是什么，整理自所引主张。 */
  description?: string;
  /** 带属性的主张，同一属性的不同说法并列。 */
  properties?: PropertyFact[];
  /** 事件的参与者，按阵营分列。 */
  sides?: Side[];
  /** 人物、政权等参与过的事件。 */
  career?: CareerStep[];
  /** 政权的世系。 */
  lineage?: CareerStep[];
  /** 地点上发生的事件。 */
  here?: CareerStep[];
  versions?: ObjectVersions;
  notes: ObjectNote[];
  sources: SourceLink[];
  focus?: { bounds: [number, number, number, number]; maxZoom: number } | { point: [number, number]; zoom: number };
  /** 本年没有记录时，最近一个有记录的年份。 */
  nearestYear?: number;
}

/* 地图图层记录 → 统一对象 ID。接口已返回 objectId；缺失时按 SCHEMA.md 的身份规则回退。 */
export const territoryObjectId = (territory: Territory) => territory.properties.objectId || territory.properties.entityId;
export const divisionObjectId = (division: Division) => division.properties.objectId || division.properties.entityId || division.properties.id;
export const placeObjectId = (place: HistoricalPlace) => place.objectId || `chgis-tgaz-${place.id}`;

/* 矿彩按对象稳定分配：同一政权跨年份同色；同一年邻接的政权在地图层再错开。 */
export const pigments = ['#345896', '#c47034', '#d6a62c', '#b64a6e', '#3a78aa', '#8260a0', '#aa5c4a', '#749c46', '#3c9278', '#6e7a88'];
/**
 * 年表收录的政权取在纸面上立得住的颜色：胭脂、檀、汁绿、石绿、青莲按对象取色；
 * 靛大面积淡铺会发灰，只在相邻几家把这些色系占满时后备。赭、藤黄太近纸色，黛与石青发灰，留给周边政权。
 */
export const corePrimary = [3, 6, 7, 8, 5];
export const corePigments = [...corePrimary, 0];
export const allPigments = pigments.map((_, index) => index);
/** 色系：胭脂与檀、靛与石青、汁绿与石绿相邻时难分，错开时按同色处理。 */
export const pigmentFamily = [0, 1, 2, 3, 0, 5, 3, 7, 7, 9];
function hashKey(key: string) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) { hash ^= key.charCodeAt(index); hash = Math.imul(hash, 16777619); }
  return Math.abs(hash);
}
export function pigmentIndex(key: string, palette: number[] = allPigments) {
  return palette[hashKey(key) % palette.length];
}
/** 周边政权：矿彩向纸色退一半，填色与边线都淡一档。 */
export function faded(hex: string, amount = 0.5) {
  const paper = [0xee, 0xe4, 0xcd];
  const rgb = [1, 3, 5].map((start, index) => Math.round(parseInt(hex.slice(start, start + 2), 16) * (1 - amount) + paper[index] * amount));
  return `#${rgb.map(value => value.toString(16).padStart(2, '0')).join('')}`;
}

export function territoryView(territory: Territory, year: number, pigment: string, detail: TerritoryEntityDetail | null): ObjectView {
  const item = territory.properties;
  const period = detail?.periods.find(entry => entry.startYear <= year && year <= entry.endYear)
    || (item.period ? { ...item.period, note: item.calibrationNote, sources: item.calibrationSources || [] } : undefined);
  const source = safeSourceUrl(item.sourceUrl);
  const wiki = safeSourceUrl(item.wikipediaUrl || undefined);
  const refs = (period?.sources || item.calibrationSources || []).map(ref => ({ title: ref.title, url: safeSourceUrl(ref.url || undefined) }));
  const notes: ObjectNote[] = [];
  const note = period?.note || item.calibrationNote;
  if (note) notes.push({ label: '勘正', text: note, refs });
  if (item.kind === 'relation') notes.push({ label: '性质', text: '势力范围：影响或羁縻所及，不等同于直接管辖的疆域。' });
  return {
    ref: { type: 'polity', id: territoryObjectId(territory) },
    type: 'polity',
    title: item.name,
    subtitle: item.nativeName && item.nativeName !== item.name ? item.nativeName : undefined,
    pigment,
    span: period ? { label: '勘正分期', start: period.startYear, end: period.endYear, hasEvidence: period.sources.length > 0 } : undefined,
    facts: [
      { label: '本年所示疆域', value: spanLabel(item.startYear, item.endYear) },
      { label: '边界性质', value: item.kind === 'relation' ? '势力范围概图' : '来源概图' },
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
      ...(source ? [{ title: 'Cliopatria v0.2.1 · 区域子集', url: source, detail: 'CC BY 4.0', dataset: true }] : []),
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
    ref: { type: item.level === 'polity' ? 'polity' : 'division', id: divisionObjectId(division) },
    type: item.level === 'polity' ? 'polity' : 'division',
    title: item.name,
    subtitle: item.romanizedName || undefined,
    facts: [
      { label: item.snapshotYear ? '区划截面' : '记录年代', value: item.snapshotYear ? `${compactYear(item.snapshotYear)} 年` : spanLabel(item.startYear, item.endYear) },
      { label: '类型', value: divisionType(item) },
      ...(item.parentName ? [{ label: '上级', value: item.parentName }] : []),
      ...(item.provinceName && item.provinceName !== item.parentName ? [{ label: '所属', value: item.provinceName }] : []),
    ],
    notes: [],
    sources: source ? [{ title: item.sourceLabel, url: source, detail: 'CHGIS', dataset: true }] : [{ title: item.sourceLabel, dataset: true }],
    focus: { bounds: item.bbox, maxZoom: item.level === 'county' ? 8 : item.level === 'prefecture' ? 7 : 6 },
  };
}

export function placeView(place: HistoricalPlace): ObjectView {
  const source = safeSourceUrl(place.sourceUrl);
  return {
    ref: { type: 'place', id: placeObjectId(place) },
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
    sources: source ? [{ title: 'CHGIS 历史地名', url: source, detail: '原始记录', dataset: true }] : [],
    focus: { point: [place.longitude, place.latitude], zoom: 6 },
  };
}

const mapTypes = new Set(['polity', 'place', 'division']);
const titleProperties = ['imperialTitle', 'nobleTitle', 'title'];

/** 卷宗里来自知识库的部分：概述、属性、世系、经历、此地发生。地图图层的对象也用它补全概要。 */
function knowledgeParts(dossier: Dossier, year: number, registry: ObjectTypeRegistry | null, related: RelatedObjects | null) {
  const object = dossier.object;
  /* 属性值指向的对象（如都城）与关系里的相邻对象，都按本年名称显示 */
  const names = new Map([...(dossier.references || []), ...(related?.objects || [])].map(item => [item.id, nameAt(item, year)]));
  return {
    description: dossier.description?.text,
    properties: propertyFacts(dossier, registry, year, names),
    career: object.type !== 'event' && related ? careerSteps(object.id, related, year) : undefined,
    lineage: object.type === 'polity' && related ? lineageSteps(object.id, related, year) : undefined,
    here: (object.type === 'place' || object.type === 'division') && related ? placeEvents(object.id, related, year) : undefined,
  };
}

/** 地图图层视图并入同一对象的知识库卷宗。 */
export function withKnowledge(view: ObjectView, dossier: Dossier | null, year: number, registry: ObjectTypeRegistry | null, related: RelatedObjects | null): ObjectView {
  if (!dossier || dossier.object.id !== view.ref.id) return view;
  return { ...view, ...knowledgeParts(dossier, year, registry, related) };
}

/** 人物的生卒：取生年、卒年属性的第一条记载。 */
function lifeSpan(dossier: Dossier): ObjectView['span'] {
  const year = (property: string) => {
    const claim = dossier.claims.find(item => item.property === property && item.value?.time);
    return claim ? timeBounds(claim.value!.time)?.start ?? null : null;
  };
  const birth = year('birth');
  const death = year('death');
  if (birth !== null && death !== null) return { label: '生卒', start: birth, end: death, hasEvidence: true };
  if (death !== null) return { label: '卒', start: death, end: death, hasEvidence: true };
  if (birth !== null) return { label: '生', start: birth, end: birth, hasEvidence: true };
  return undefined;
}

/**
 * 知识库里的对象（人物、事件、制度，以及本年地图上没有记录的政权、地点）只用卷宗说话。
 */
export function knowledgeView(dossier: Dossier, year: number, registry: ObjectTypeRegistry | null, related: RelatedObjects | null): ObjectView {
  const object = dossier.object;
  const times = [object.validTime, ...dossier.claims.map(claim => claim.validTime), ...object.footprints.map(item => item.validTime)];
  const bounds = times.map(timeBounds).filter((item): item is { start: number; end: number } => Boolean(item && item.start !== null && item.end !== null));
  const nearestYear = nearestRecordedYear(times, year);
  const here = nearestYear === null && bounds.length > 0;
  const point = pointNear(object, year);
  const strictPoint = pointNear(object, year, true);
  const first = bounds.length ? Math.min(...bounds.map(item => item.start)) : null;
  const last = bounds.length ? Math.max(...bounds.map(item => item.end)) : null;
  const parts = knowledgeParts(dossier, year, registry, related);
  const properties = parts.properties;
  const title = nameAt(object, here ? year : nearestYear ?? year);
  const isMapType = mapTypes.has(object.type);

  /* 副标题：人物用庙号、年号与当年的称号、爵位或帝号；其他对象用当年的别名 */
  const valuesOf = (id: string, currentOnly: boolean) => properties.filter(item => item.id === id)
    .flatMap(item => item.values.filter(value => !currentOnly || value.current).map(value => value.text));
  const titles = [...valuesOf('templeName', false), ...valuesOf('eraName', false),
    ...titleProperties.flatMap(id => valuesOf(id, true))];
  const otherNames = [...new Set(object.names.filter(name => covers(name.validTime, year) || !name.validTime).map(name => name.name))].filter(name => name !== title);
  const facts: ObjectFact[] = [];
  /* 有概述的对象由概述说明它是什么，不再列“本年有无记录”这类提示 */
  if (isMapType && !dossier.description) {
    facts.push({ label: '本年', value: here ? '有收录记录' : '本年无收录记录', missing: !here });
    if (first !== null && last !== null) facts.push({ label: '记录覆盖', value: spanLabel(first, last), note: !here && first <= year && year <= last ? '其间有缺年' : undefined });
    if (object.type === 'polity' && !object.footprints.some(item => item.form === 'region')) facts.push({ label: '疆域', value: '本库无疆域记录', missing: true });
  }
  if (object.type === 'event' && related) {
    const places = eventPlaces(object.id, related);
    const precision = object.footprints.find(item => item.form === 'point')?.precision;
    facts.push({ label: '地点', value: places.map(item => item.name).join('、') || '未收录', missing: !places.length, note: places.length && precision === 'approximate' ? '近似点位' : undefined });
  }
  if (point && object.type !== 'event') facts.push({ label: '位置', value: `${point[0].toFixed(2)}° E · ${point[1].toFixed(2)}° N` });

  const ranges = [...new Map(bounds.map(item => [`${item.start}:${item.end}`, item])).values()].sort((a, b) => a.start - b.start);
  const eventTime = object.type === 'event' ? timeBounds(object.validTime) : null;
  return {
    ref: { type: object.type, id: object.id },
    type: object.type,
    title,
    subtitle: [...new Set(titles)].join(' · ') || otherNames.join(' · ') || undefined,
    span: eventTime && eventTime.start !== null ? {
      label: '时间', start: eventTime.start, end: eventTime.end ?? eventTime.start,
      original: object.validTime?.originalText, hasEvidence: dossier.claims.length > 0,
    } : object.type === 'person' ? lifeSpan(dossier) : undefined,
    facts,
    ...parts,
    sides: object.type === 'event' && related ? eventSides(object.id, related) : undefined,
    versions: isMapType && ranges.length > 1 && first !== null && last !== null ? {
      label: `收录记录 · ${ranges.length} 段`, start: first, end: last, current: year, items: ranges,
    } : undefined,
    notes: [],
    sources: [],
    focus: strictPoint ? { point: strictPoint, zoom: 6 } : undefined,
    nearestYear: nearestYear ?? undefined,
  };
}
