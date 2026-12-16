import { useEffect, useRef, useState } from 'react';
import type { ObjectTypeRegistry } from './catalog';
import { compactYear, spanLabel } from './time';
import { isRecord, useDataRevision, useJson } from './useJson';

/* 统一知识库的只读接口，类型与 SCHEMA.md 一致。知识库不可用时请求失败，调用方退回图层数据。 */

export interface HistoricalYear { era: 'BCE' | 'CE'; year: number }
export interface HistoricalTime {
  originalText?: string;
  start?: HistoricalYear | null;
  end?: HistoricalYear | null;
  precision: 'year' | 'range' | 'unknown';
  certainty?: string;
  conversionBasis?: string | null;
}
export interface ObjectName { name: string; validTime?: HistoricalTime | null; claimIds: string[] }
export interface Footprint {
  form: 'point' | 'region' | 'route';
  precision: 'exact' | 'approximate' | 'schematic';
  longitude?: number | null;
  latitude?: number | null;
  geometryRef?: string | null;
  validTime?: HistoricalTime | null;
  nature: string;
}
export interface KnowledgeObject {
  id: string;
  type: string;
  name: string;
  names: ObjectName[];
  externalIds?: Record<string, string>;
  validTime?: HistoricalTime | null;
  footprints: Footprint[];
  claimIds: string[];
}
export interface ClaimValue { valueType: string; text?: string | null; number?: number | null; unit?: string | null; time?: HistoricalTime | null; objectId?: string | null }
export interface Claim {
  id: string;
  statement: string;
  kind: 'fact' | 'source_record' | 'interpretation';
  subjectId: string;
  property?: string | null;
  value?: ClaimValue | null;
  relatedIds: string[];
  validTime?: HistoricalTime | null;
  qualifiers: string;
  evidenceIds: string[];
  certainty: 'certain' | 'approximate' | 'disputed' | 'unknown';
  reviewStatus: string;
}
export interface Evidence {
  id: string;
  claimId: string;
  editionId: string;
  locator: string;
  relation: 'supports' | 'refutes' | 'qualifies';
  excerpt?: string | null;
  interpretation: string;
  url?: string | null;
}
export interface Edition { id: string; sourceId: string; label: string; publisher?: string | null; publication?: string | null; url?: string | null }

/**
 * 版本标签给读者看的写法。资料里的标签记着固定修订号、采集时间与“待核”之类的工作备注，
 * 这些留在数据里供追溯，界面上不显示；出处链接仍指向固定版本。
 */
export function editionLabel(label: string) {
  return label
    .replace(/[（(][^（）()]*(?:待核|采集|读取|Object ID|ID\s*\d)[^（）()]*[）)]/g, '')
    .replace(/固定修订/g, '')
    .replace(/\s*[·,，]?\s*(?:oldid|revision)\s*[=:：]?\s*\d+/gi, '')
    .replace(/(?:\s*·\s*)+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
export interface Source { id: string; title: string; creators: string[]; sourceType: string; url?: string | null; coverage: string }
/** 对象概述：整理文字，只概括所引主张。 */
export interface Passage { editionId: string; locator: string }
export interface ObjectDescription { id: string; objectId: string; text: string; claimIds: string[]; passages?: Passage[] }
/** 对象在专题树中的位置：本身是节点（via 为空），或是某节点对象的例证。 */
export interface ExhibitionPlacement {
  exhibitionId: string; title: string; sceneId: string; heading: string;
  year?: number | null; yearLabel?: string | null; text: string;
}
export interface TopicPlacement { topicId: string; title: string; nodeId: string; nodeName: string; via?: string | null }
export interface ReadingRef { id: string; type: string; name: string }
export interface Backlink extends ReadingRef { excerpt: string; term: string }
export interface Mention extends Backlink { hits: { start: number; text: string; repeat: boolean }[]; lead: string }
export interface Peer extends ReadingRef { events: { id: string; name: string; claimIds: string[] }[] }
export interface Reading { mentions: Mention[]; mentionedBy: Backlink[]; peers: Peer[] }
export interface Dossier { object: KnowledgeObject; claims: Claim[]; evidence: Evidence[]; editions: Edition[]; sources: Source[]; references?: KnowledgeObject[]; description?: ObjectDescription | null; topics?: TopicPlacement[]; exhibitions?: ExhibitionPlacement[]; media?: Media[]; reading?: Reading }
export interface Participation { role: string; sideId?: string | null }
export interface Relation { id: string; summary?: string | null; relationType: string; fromId: string; toId: string; validTime?: HistoricalTime | null; claimIds: string[]; participation?: Participation | null }
/** 相邻对象的短属性（庙号、年号、称号），供世系等列表直接显示。 */
export interface ObjectLabel { subjectId: string; property: string; text: string; validTime?: HistoricalTime | null }
export interface RelatedObjects { items: Relation[]; total: number; objects: KnowledgeObject[]; labels?: ObjectLabel[] }

function isDossier(value: unknown): value is Dossier {
  return isRecord(value) && isRecord(value.object) && typeof value.object.id === 'string'
    && Array.isArray(value.claims) && Array.isArray(value.evidence) && Array.isArray(value.editions) && Array.isArray(value.sources);
}
function isRelated(value: unknown): value is RelatedObjects {
  return isRecord(value) && Array.isArray(value.items) && Array.isArray(value.objects) && typeof value.total === 'number';
}

export function useDossier(id: string) {
  return useJson(id ? `/api/v1/objects/${encodeURIComponent(id)}/dossier` : null, isDossier);
}
export function useRelations(id: string) {
  return useJson(id ? `/api/v1/objects/${encodeURIComponent(id)}/relations?limit=200` : null, isRelated);
}

/* ---------- 时间 ---------- */

export function signedYear(value: HistoricalYear) {
  return value.era === 'BCE' ? -value.year : value.year;
}

/** 规范化区间；未知时间返回 null，单侧开放的一端为 null。 */
export function timeBounds(time: HistoricalTime | null | undefined) {
  if (!time || time.precision === 'unknown') return null;
  const start = time.start ? signedYear(time.start) : null;
  const end = time.end ? signedYear(time.end) : time.precision === 'year' ? start : null;
  return { start, end };
}

export function covers(time: HistoricalTime | null | undefined, year: number) {
  const bounds = timeBounds(time);
  return Boolean(bounds) && (bounds!.start === null || bounds!.start <= year) && (bounds!.end === null || year <= bounds!.end);
}

export function timeLabel(time: HistoricalTime | null | undefined) {
  const bounds = timeBounds(time);
  if (!bounds) return '年代未详';
  if (bounds.start !== null && bounds.end !== null) return spanLabel(bounds.start, bounds.end);
  if (bounds.start !== null) return `${compactYear(bounds.start)} 起`;
  if (bounds.end !== null) return `至 ${compactYear(bounds.end)}`;
  return '年代未详';
}

/** 离 year 最近的、有记录的年份；本年已有记录时返回 null。 */
export function nearestRecordedYear(times: (HistoricalTime | null | undefined)[], year: number) {
  let best: number | null = null;
  for (const time of times) {
    const bounds = timeBounds(time);
    if (!bounds) continue;
    if ((bounds.start === null || bounds.start <= year) && (bounds.end === null || year <= bounds.end)) return null;
    const candidate = bounds.start !== null && year < bounds.start ? bounds.start : bounds.end;
    if (candidate !== null && (best === null || Math.abs(candidate - year) < Math.abs(best - year))) best = candidate;
  }
  return best;
}

const hanzi = /[㐀-鿿]/;
/** 当年的名称：优先取汉字名，没有当年名称时用对象主名。 */
export function nameAt(object: KnowledgeObject, year: number) {
  const current = object.names.filter(name => covers(name.validTime, year));
  return (current.find(name => hanzi.test(name.name)) || current[0])?.name || object.name;
}

/* ---------- 文案 ---------- */

export const claimKindLabel: Record<Claim['kind'], string> = { fact: '事实', source_record: '记载', interpretation: '解释' };
export const certaintyLabel: Record<Claim['certainty'], string> = { certain: '', approximate: '约', disputed: '有争议', unknown: '未定' };
export const evidenceRelationLabel: Record<Evidence['relation'], { char: string; label: string }> = {
  supports: { char: '证', label: '支持' },
  refutes: { char: '驳', label: '反驳' },
  qualifies: { char: '限', label: '限定' },
};

/* ---------- 关系 ---------- */

export interface RelationRow { relation: Relation; otherId: string; other?: KnowledgeObject; current: boolean; span: string; role?: string; side?: string }
export interface RelationGroup { label: string; rows: RelationRow[] }

/* 关系的重要程度：越靠前越先列出；未列出的排在最后。 */
const relationImportance = ['ruled', 'succeeded_by', 'kin', 'established', 'abolished', 'participated', 'followed', 'taught',
  'hostile', 'served', 'member_of', 'authored', 'occurred_at', 'part_of', 'located_in', 'records', 'recorded_under'];

/**
 * 按关系名分组；对象处在关系终点时用反向名称（如"下辖"）。分组按关系的重要程度排列。
 * 同组里同一个对象的多条关系并成一行，年代取并集；行按对方的重要程度（本库收录的记载多少）排列。
 */
export function relationGroups(focusId: string, related: RelatedObjects, registry: ObjectTypeRegistry | null, year: number): RelationGroup[] {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  const groups = new Map<string, { rank: number; rows: Map<string, RelationRow & { start: number | null; end: number | null }> }>();
  for (const relation of related.items) {
    const outgoing = relation.fromId === focusId;
    const definition = registry?.relationTypes.find(item => item.id === relation.relationType);
    const label = definition ? (outgoing ? definition.label : definition.inverseLabel) : relation.relationType;
    const otherId = outgoing ? relation.toId : relation.fromId;
    const rank = (relationImportance.indexOf(relation.relationType) + 1 || 99) * 2 + (outgoing ? 0 : 1);
    const group = groups.get(label) || { rank, rows: new Map() };
    const bounds = timeBounds(relation.validTime);
    const sideId = relation.participation?.sideId;
    const previous = group.rows.get(otherId);
    if (previous) {
      if (relation.summary && previous.relation.summary !== relation.summary) {
        previous.relation.summary = [previous.relation.summary, relation.summary].filter(Boolean).join('\n');
      }
      previous.relation.claimIds = [...new Set([...previous.relation.claimIds, ...relation.claimIds])];
      const starts = [previous.start, bounds?.start ?? null].filter((item): item is number => item !== null);
      const ends = [previous.end, bounds?.end ?? null].filter((item): item is number => item !== null);
      previous.start = starts.length ? Math.min(...starts) : null;
      previous.end = ends.length ? Math.max(...ends) : null;
      previous.current = previous.current || covers(relation.validTime, year);
      previous.span = previous.start !== null && previous.end !== null ? spanLabel(previous.start, previous.end) : previous.span;
    } else {
      group.rows.set(otherId, {
        relation: { ...relation }, otherId, other: objects.get(otherId), current: covers(relation.validTime, year), span: timeLabel(relation.validTime),
        role: relation.participation?.role, side: sideId ? `${objects.get(sideId)?.name || sideId}方` : undefined,
        start: bounds?.start ?? null, end: bounds?.end ?? null,
      });
    }
    groups.set(label, group);
  }
  return [...groups.entries()]
    .sort(([, a], [, b]) => a.rank - b.rank)
    .map(([label, group]) => ({
      label,
      rows: [...group.rows.values()].sort((a, b) => (b.other?.claimIds.length ?? 0) - (a.other?.claimIds.length ?? 0) || (a.start ?? Infinity) - (b.start ?? Infinity)),
    }));
}

/** 对象的点位。strict 时只取本年有效的一条（用于移动镜头：不飞到本年地图上没有标记的地方）。 */
export function pointNear(object: KnowledgeObject, year: number, strict = false): [number, number] | null {
  const points = object.footprints.filter(item => item.form === 'point' && item.longitude != null && item.latitude != null);
  const current = points.find(item => covers(item.validTime, year)) || (strict ? undefined : points[0]);
  return current ? [current.longitude!, current.latitude!] : null;
}

/* ---------- 属性与参与 ---------- */

export interface ClaimLookup { evidence: Map<string, Evidence>; editions: Map<string, Edition>; sources: Map<string, Source> }
export function claimLookup(dossier: Dossier): ClaimLookup {
  return {
    evidence: new Map(dossier.evidence.map(item => [item.id, item])),
    editions: new Map(dossier.editions.map(item => [item.id, item])),
    sources: new Map(dossier.sources.map(item => [item.id, item])),
  };
}

/** 主张首条证据的来源书名，如"明史"；用来标明一种说法出自哪里。 */
export function claimSource(claim: Claim, lookup: ClaimLookup) {
  for (const id of claim.evidenceIds) {
    const edition = lookup.editions.get(lookup.evidence.get(id)?.editionId || '');
    const source = edition ? lookup.sources.get(edition.sourceId) : undefined;
    if (source) return source.title;
  }
  return undefined;
}

function valueText(value: ClaimValue, names: Map<string, string>) {
  if (value.text) return value.text;
  if (value.number != null) return `${value.number.toLocaleString('zh-CN')} ${value.unit || ''}`.trim();
  if (value.time) {
    const bounds = timeBounds(value.time);
    const western = bounds ? timeLabel(value.time) : '';
    const original = value.time.originalText || '';
    return original && western && !original.includes(western.replace(' 年', '')) ? `${original} · ${western}` : original || western || '年代未详';
  }
  if (value.objectId) return names.get(value.objectId) || value.objectId;
  return '';
}

export interface PropertyValue { claimId: string; text: string; /** 适用年代；值本身就是时间时为空，免得重复。 */ span: string; source?: string; current: boolean; disputed: boolean }
export interface PropertyFact { id: string; label: string; values: PropertyValue[]; disputed: boolean }

/**
 * 带属性的主张按登记表的属性顺序汇总。同一属性的多条主张全部列出：
 * 年代先后不同的（如先后称号）按时间排；有争议的（disputed）标"异"并注明出处，不替读者裁定。
 */
export function propertyFacts(dossier: Dossier, registry: ObjectTypeRegistry | null, year: number, names: Map<string, string>): PropertyFact[] {
  const definition = registry?.types.find(item => item.id === dossier.object.type);
  const lookup = claimLookup(dossier);
  const groups = new Map<string, Claim[]>();
  for (const claim of dossier.claims) {
    if (!claim.property || !claim.value) continue;
    groups.set(claim.property, [...(groups.get(claim.property) || []), claim]);
  }
  const order = definition?.properties.map(item => item.id) || [];
  return [...groups.entries()]
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
    .map(([id, claims]) => {
      const values = claims
        .sort((a, b) => (timeBounds(a.validTime)?.start ?? 0) - (timeBounds(b.validTime)?.start ?? 0))
        .map(claim => {
          /* 没有年代的属性（如字、庙号）对任何年份都适用，也不写“年代未详” */
          const timeless = !timeBounds(claim.validTime);
          return {
            claimId: claim.id, text: valueText(claim.value!, names), span: claim.value!.time || timeless ? '' : timeLabel(claim.validTime),
            source: claimSource(claim, lookup), current: timeless || covers(claim.validTime, year), disputed: claim.certainty === 'disputed',
          };
        });
      return { id, label: definition?.properties.find(item => item.id === id)?.label || id, values, disputed: values.some(item => item.disputed) };
    });
}

export interface Participant { id: string; name: string; type?: string; role: string }
export interface Side { id: string | null; name: string; members: Participant[] }

/** 事件的参与者按阵营分组。阵营只对这一次事件成立，不表示长期结盟。 */
export function eventSides(eventId: string, related: RelatedObjects): Side[] {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  const sides = new Map<string, Side>();
  for (const relation of related.items) {
    if (relation.relationType !== 'participated' || relation.toId !== eventId) continue;
    const sideId = relation.participation?.sideId || null;
    const key = sideId || '';
    const side = sides.get(key) || { id: sideId, name: sideId ? `${objects.get(sideId)?.name || sideId}方` : '未分阵营', members: [] };
    const member = objects.get(relation.fromId);
    side.members.push({ id: relation.fromId, name: member?.name || relation.fromId, type: member?.type, role: relation.participation?.role || '参与' });
    sides.set(key, side);
  }
  /* 统帅排在前面；未分阵营的放最后 */
  const lead = (member: Participant) => (member.role.includes('统帅') ? 0 : 1);
  return [...sides.values()]
    .map(side => ({ ...side, members: side.members.sort((a, b) => lead(a) - lead(b)) }))
    .sort((a, b) => Number(a.id === null) - Number(b.id === null));
}

export interface CareerStep { id: string; key?: string; name: string; type: string; role?: string; side?: string; start: number | null; span: string; current: boolean }

/** 人物、政权、群体参与过的事件，按年代排成经历。同年的不暗示先后。 */
export function careerSteps(subjectId: string, related: RelatedObjects, year: number): CareerStep[] {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  return related.items
    .filter(relation => relation.relationType === 'participated' && relation.fromId === subjectId)
    .map(relation => {
      const event = objects.get(relation.toId);
      const time = event?.validTime || relation.validTime;
      const sideId = relation.participation?.sideId;
      return {
        id: relation.toId, key: relation.id, name: event?.name || relation.toId, type: event?.type || 'event', role: relation.participation?.role,
        side: sideId && sideId !== subjectId ? `${objects.get(sideId)?.name || sideId}方` : undefined,
        start: timeBounds(time)?.start ?? null, span: timeLabel(time), current: covers(time, year),
      };
    })
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
}

/** 政权的世系：统治者按即位先后排列，附庙号与年号；同一人两次在位分列两行。 */
export function lineageSteps(polityId: string, related: RelatedObjects, year: number): CareerStep[] {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  const labels = related.labels || [];
  const label = (id: string) => {
    const own = labels.filter(item => item.subjectId === id);
    const pick = (property: string) => own.filter(item => item.property === property)
      .sort((a, b) => (timeBounds(a.validTime)?.start ?? 0) - (timeBounds(b.validTime)?.start ?? 0)).map(item => item.text);
    return [...new Set([...pick('templeName'), ...pick('eraName')])].join(' · ') || undefined;
  };
  return related.items
    .filter(relation => relation.relationType === 'ruled' && relation.toId === polityId)
    .map(relation => {
      const ruler = objects.get(relation.fromId);
      return {
        id: relation.fromId, key: relation.id, name: ruler ? nameAt(ruler, year) : relation.fromId, type: ruler?.type || 'person', role: label(relation.fromId),
        start: timeBounds(relation.validTime)?.start ?? null, span: timeLabel(relation.validTime), current: covers(relation.validTime, year),
      };
    })
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
}

/** 地点上发生的事件（occurred_at 的反向）。 */
export function placeEvents(placeId: string, related: RelatedObjects, year: number): CareerStep[] {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  return related.items
    .filter(relation => relation.relationType === 'occurred_at' && relation.toId === placeId)
    .map(relation => {
      const event = objects.get(relation.fromId);
      const time = event?.validTime || relation.validTime;
      return {
        id: relation.fromId, key: relation.id, name: event?.name || relation.fromId, type: event?.type || 'event',
        start: timeBounds(time)?.start ?? null, span: timeLabel(time), current: covers(time, year),
      };
    })
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
}

/** 事件发生地（occurred_at）。 */
export function eventPlaces(eventId: string, related: RelatedObjects) {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  return related.items.filter(relation => relation.relationType === 'occurred_at' && relation.fromId === eventId)
    .map(relation => ({ id: relation.toId, name: objects.get(relation.toId)?.name || relation.toId }));
}

/* ---------- 点位与时间条目 ---------- */

export interface PointFeature {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: { objectId: string; type: string; name: string; precision: Footprint['precision']; nature: string; startYear: number | null; endYear: number | null };
}
export interface PointCollection { type: 'FeatureCollection'; features: PointFeature[] }
export interface TimelineEntry {
  object: { id: string; type: string; name: string };
  startYear: number | null;
  endYear: number | null;
  precision: 'year' | 'range';
  certainty: Claim['certainty'];
  originalText: string;
}
export interface TimelinePage { items: TimelineEntry[]; total: number }

function isPoints(value: unknown): value is PointCollection {
  return isRecord(value) && value.type === 'FeatureCollection' && Array.isArray(value.features);
}
function isTimeline(value: unknown): value is TimelinePage {
  return isRecord(value) && Array.isArray(value.items) && typeof value.total === 'number';
}

/** 本年有明确时间的事件点位；不沿用邻年位置。 */
export function useEventPoints(year: number) {
  return useJson(`/api/v1/footprints?year=${year}&types=event`, isPoints);
}

/** 本年有点位的文明对象：器物与遗址、思想与文化。 */
export function useCulturePoints(year: number) {
  return useJson(`/api/v1/footprints?year=${year}&types=artifact,culture`, isPoints);
}


/** startYear、endYear：人物为生年与卒年，其他对象为自身的起讫年；spanBasis 为 records 时只是本库记录覆盖的年份，不等于存续。 */
/** 事件索引的一条：全部有年份的事件一次取完，按起年排列，供此刻的本年事件与上一事、下一事使用。 */
export interface EventEntry { id: string; type: string; name: string; startYear: number; endYear: number | null; certainty: Claim['certainty']; originalText: string; described: boolean }
function isEventIndex(value: unknown): value is { items: EventEntry[] } {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(item => isRecord(item) && typeof item.id === 'string' && Number.isInteger(item.startYear));
}
export function useEventIndex() {
  return useJson('/api/v1/timeline/index?types=event', isEventIndex);
}

export interface ObjectSummary { id: string; type: string; name: string; birthYear?: number | null; startYear?: number | null; endYear?: number | null; spanBasis?: 'own' | 'records' | null }
function isObjectPage(value: unknown): value is { items: ObjectSummary[]; total: number } {
  return isRecord(value) && Array.isArray(value.items);
}
/** 按名称检索全部对象类型。 */
export function useObjectSearch(query: string) {
  const q = query.trim();
  return useJson(q ? `/api/v1/objects?q=${encodeURIComponent(q)}&limit=12` : null, isObjectPage);
}

/* ---------- 透镜 ---------- */

/** 区间内指定类型的时间条目（对象自身的 validTime）。 */
export function useTimelineOf(range: { start: number; end: number } | null, types: string) {
  return useJson(range ? `/api/v1/timeline?start=${range.start}&end=${range.end}&types=${types}&limit=100` : null, isTimeline);
}

export interface ClaimEntry { claim: Claim; subject: ObjectSummary; startYear: number | null; endYear: number | null }

export interface ClaimProvenance { claim: Claim; evidence: Evidence[]; editions: Edition[]; sources: Source[] }
function isProvenance(value: unknown): value is ClaimProvenance {
  return isRecord(value) && isRecord(value.claim) && Array.isArray(value.evidence) && Array.isArray(value.editions) && Array.isArray(value.sources);
}
export function useProvenance(id: string | null) {
  return useJson(id ? `/api/v1/claims/${encodeURIComponent(id)}/provenance` : null, isProvenance);
}

/** 每页 100 条，按 offset 续取并逐页显示；每页独立计时，完整结果按网址缓存。 */
function useAllPages<T>(url: string | null, isItem: (value: unknown) => value is T) {
  const generation = useDataRevision();
  const cacheGeneration = useRef(generation);
  const cache = useRef(new Map<string, { items: T[]; total: number }>());
  const [state, setState] = useState<{ url: string; generation: number; data: { items: T[]; total: number }; complete: boolean } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (cacheGeneration.current !== generation) { cache.current.clear(); cacheGeneration.current = generation; setState(null); }
    if (!url) return;
    const hit = cache.current.get(url);
    if (hit) { setState({ url, generation, data: hit, complete: true }); setFailed(null); return; }
    const controller = new AbortController();
    let active = true;
    setFailed(null);
    void (async () => {
      try {
        const items: T[] = [];
        let total = 0;
        do {
          const timer = window.setTimeout(() => controller.abort(), 20_000);
          try {
            const response = await fetch(`${url}&limit=100&offset=${items.length}`, { signal: controller.signal });
            if (!response.ok) throw new Error(`${response.status}`);
            const page: unknown = await response.json();
            if (!isRecord(page) || !Array.isArray(page.items) || typeof page.total !== 'number' || !page.items.every(isItem)) throw new Error('Unexpected response');
            if (!page.items.length && items.length < page.total) throw new Error('Incomplete response');
            if (!active) return;
            items.push(...page.items);
            total = page.total;
            setState({ url, generation, data: { items: [...items], total }, complete: items.length >= total });
          } finally {
            window.clearTimeout(timer);
          }
        } while (items.length < total);
        const data = { items, total };
        cache.current.set(url, data);
      } catch {
        if (active) setFailed(url);
      }
    })();
    return () => { active = false; controller.abort(); };
  }, [url, generation, attempt]);

  const current = url && state?.url === url && state.generation === generation ? state : null;
  const error = Boolean(url && failed === url);
  return {
    data: current?.data || null, error, loading: Boolean(url && !current?.complete && !error),
    retry: () => { if (url) cache.current.delete(url); setState(null); setFailed(null); setAttempt(value => value + 1); },
  };
}

function isObjectSummary(value: unknown): value is ObjectSummary {
  return isRecord(value) && typeof value.id === 'string' && typeof value.type === 'string' && typeof value.name === 'string';
}
/** 当前时期的全部人物，按生年排列，未知生年排在最后；startYear、endYear 是生年与卒年。 */
export function usePeople(range: { start: number; end: number } | null) {
  return useAllPages(range ? `/api/v1/objects?type=person&start=${range.start}&end=${range.end}&sort=birth` : null, isObjectSummary);
}
function isClaimEntry(value: unknown): value is ClaimEntry {
  return isRecord(value) && isRecord(value.claim) && isRecord(value.subject);
}
/** 按条件读完全部主张（年表一个时期的生卒可以有几百条）。 */
export function useAllClaims(query: string | null) {
  return useAllPages(query ? `/api/v1/claims?${query}` : null, isClaimEntry);
}

/** 异说：有不同记载的对象，同一属性的各说归成一组；出处随页返回。 */
export interface VariantSubject { subject: ObjectSummary; groups: { property: string | null; claims: Claim[] }[] }
export interface VariantPage { items: VariantSubject[]; total: number; evidence: Evidence[]; editions: Edition[]; sources: Source[] }
function isVariantPage(value: unknown): value is VariantPage {
  return isRecord(value) && Array.isArray(value.items) && typeof value.total === 'number' && Array.isArray(value.evidence) && Array.isArray(value.editions) && Array.isArray(value.sources);
}
export const VARIANT_PAGE = 24;
export function useVariants(range: { start: number; end: number } | null, offset: number) {
  return useJson(range ? `/api/v1/variants?start=${range.start}&end=${range.end}&limit=${VARIANT_PAGE}&offset=${offset}` : null, isVariantPage);
}


export interface SourceCitations { source: Source; editions: { edition: Edition; evidence: number; claims: number }[] }
function isCitations(value: unknown): value is SourceCitations[] {
  return Array.isArray(value) && value.every(item => isRecord(item) && isRecord(item.source) && Array.isArray(item.editions));
}
/** 本库引用到的每种来源及其版本（卷次），附引用条数。 */
export function useCitations(enabled: boolean) {
  return useJson(enabled ? '/api/v1/citations' : null, isCitations);
}

export interface CitedClaim { claim: Claim; subject: ObjectSummary; evidence: Evidence[] }
function isCitedPage(value: unknown): value is { items: CitedClaim[]; total: number } {
  return isRecord(value) && Array.isArray(value.items) && typeof value.total === 'number';
}
/** 某一版本（卷次）支持、反驳或限定的主张。 */
export function useEditionClaims(id: string | null) {
  return useJson(id ? `/api/v1/editions/${encodeURIComponent(id)}/claims?limit=100` : null, isCitedPage);
}

/* ---------- 专题与导览 ---------- */

export interface Authoring { method: string; aiAssisted: boolean; note: string }
export interface TopicSection { title: string; text: string; claimIds: string[] }
/** 专题树节点：对象节点带整理文字，问题节点是思辨的入口；year 只决定纵向位置。 */
export interface TopicNode {
  id: string; kind?: 'object' | 'question'; objectId?: string | null; title?: string; text: string;
  lane: number; main?: boolean; year?: number | null; attach?: string[]; figure?: string | null; plate?: string | null; claimIds: string[];
}
export interface Topic {
  id: string; title: string; researchQuestion: string; summary: string; scope: string; year?: number | null;
  order?: number | null; plate?: string | null; objectIds: string[]; sections: TopicSection[]; nodes: TopicNode[]; lanes?: string[]; authoring: Authoring;
}
export interface TopicListing extends Topic { nodeCount: number; startYear: number | null; endYear: number | null }
/** 对象图片：有 file 的存在站内，没有的是外部图文链接。 */
export interface Media {
  id: string; objectId: string; kind: string; file?: string | null; sourceUrl?: string | null; pageUrl: string;
  caption: string; creator: string; license: string; primary: boolean;
}
export interface Composition { objects: KnowledgeObject[]; claims: Claim[]; evidence: Evidence[]; editions: Edition[]; sources: Source[] }
export interface TopicCrossing { topicId: string; title: string; nodeId: string }
export interface TopicView extends Composition {
  topic: Topic; years: Record<string, number | null>; relations: Relation[]; media: Media[]; alsoIn: Record<string, TopicCrossing[]>;
}
function isTopics(value: unknown): value is TopicListing[] {
  return Array.isArray(value) && value.every(item => isRecord(item) && typeof item.id === 'string' && Array.isArray(item.sections) && Array.isArray(item.nodes));
}
function isTopicView(value: unknown): value is TopicView {
  return isRecord(value) && isRecord(value.topic) && Array.isArray(value.claims) && Array.isArray(value.objects)
    && Array.isArray(value.relations) && Array.isArray(value.media) && isRecord(value.years);
}
export function useTopics(enabled: boolean) {
  return useJson(enabled ? '/api/v1/topics' : null, isTopics);
}
export function useTopic(id: string | null) {
  return useJson(id ? `/api/v1/topics/${encodeURIComponent(id)}` : null, isTopicView);
}

/** 主张的出处行：书名、定位、摘录，取自同一份组合数据，不另请求。 */
export function citationsOf(claim: Claim, view: Pick<Composition, 'evidence' | 'editions' | 'sources'>) {
  const evidence = new Map(view.evidence.map(item => [item.id, item]));
  const editions = new Map(view.editions.map(item => [item.id, item]));
  const sources = new Map(view.sources.map(item => [item.id, item]));
  return claim.evidenceIds.flatMap(id => {
    const item = evidence.get(id);
    if (!item) return [];
    const edition = editions.get(item.editionId);
    return [{ evidence: item, edition, source: edition ? sources.get(edition.sourceId) : undefined }];
  });
}

export type ExhibitionGenre = 'turning_point' | 'figures' | 'inquiry' | 'comparison';
export interface DynastyTheme {
  eraKey: string; accent: string; accentSoft: string; paperTint?: string | null; sealText: string;
  motif: 'tang-scroll' | 'ming-woodcut' | 'qing-court' | 'ink-stele' | 'plain';
}
export interface AudioTrack {
  id: string; title: string; file: string; mood: string; loop: boolean; defaultVolume: number;
  attribution: string; license: string;
}
export interface SceneAudioCue { mode: 'inherit' | 'play' | 'silence'; trackId?: string | null; fadeMs: number }
export interface ReadingNote {
  objectId: string; aliases: string[]; text?: string | null; relationId?: string | null;
  relatedIds: string[]; claimIds: string[];
}
export interface SceneBase {
  nextDate?: { paragraph: number; year: number; label: string } | null;
  formerIds: string[]; notes: ReadingNote[]; cases: DeskCase[]; heroMedia?: string | null;
  id: string; act?: string | null; label?: string | null; title: string; year?: number | null; yearLabel?: string | null;
  lead?: string | null; text: string; focusId?: string | null; objectIds: string[]; claimIds: string[];
  audioCue?: SceneAudioCue | null; readingSeconds?: number | null;
}
export interface CoverScene extends SceneBase {
  kind: 'cover'; kicker: string; subtitle: string; question: string; sealChars: string[];
  castIds: string[]; readingMinutes: number; sourcesNote: string;
}
export interface MapCameraSpec { bounds?: [number, number, number, number] | null; center?: [number, number] | null; zoom?: number | null; maxZoom?: number | null }
export interface HighlightPolity { objectId: string; role: 'primary' | 'ally' | 'rival'; colorOverride?: string | null }
export interface MapRouteSpec {
  id: string; label: string; waypoints: string[]; curve: 'straight' | 'arc_left' | 'arc_right';
  approximate: boolean; startAt: number; endAt: number; style: 'advance' | 'retreat' | 'expedition' | 'envoy';
  colorRole: 'zhu' | 'ink' | 'ochre' | 'polity'; order: number; claimIds: string[];
}
export interface MapPinSpec {
  objectId: string; anchorId: string; style: 'portrait' | 'event' | 'city';
  label?: string | null; sublabel?: string | null; emphasis: 'primary' | 'secondary';
}
export interface MapScene extends SceneBase {
  startCamera?: MapCameraSpec | null; mobileCamera?: MapCameraSpec | null;
  kind: 'map'; year: number; camera: MapCameraSpec; highlightPolities: HighlightPolity[];
  dimOtherPolities: boolean; showDivisions: boolean; showPlaces: boolean;
  routes: MapRouteSpec[]; pins: MapPinSpec[]; captionPosition: 'left' | 'right' | 'bottom';
  transitionFromPrev: 'fly' | 'cut';
}
export interface StageQuote { text: string; claimId: string; sourceLabel: string }
export interface StageFigure {
  objectId: string; roleTag: string; side?: 'left' | 'right' | 'center' | null; lifeLabel?: string | null;
  stance: string; quote?: StageQuote | null; emphasis: boolean;
}
export interface FigureTension {
  fromId: string; toId: string; label: string;
  kind: 'alliance' | 'conflict' | 'kin' | 'hierarchy' | 'echo'; claimId: string;
}
export interface PortraitsScene extends SceneBase {
  kind: 'portraits'; arrangement: 'solo' | 'duel' | 'triad' | 'ensemble';
  figures: StageFigure[]; tensions: FigureTension[];
}
export interface DeskEntry {
  id: string; claimId: string; evidenceId?: string | null; stanceLabel: string;
  sourceMeta: string; highlightSpans: string[]; gloss: string;
}
export interface DeskCase { id: string; label: string; entries: DeskEntry[] }
export interface DeskScene extends SceneBase {
  kind: 'desk'; question: string; context?: string | null; cases: DeskCase[];
  witnessIds: string[]; afterthought?: string | null; verdictPolicy: 'parallel_only';
}
export interface JuxtaposeMetric { label: string; value: string; unit?: string | null; note?: string | null; claimId: string }
export interface JuxtaposeColumn {
  label: string; year?: number | null; yearLabel: string; tone: 'flourish' | 'rupture' | 'neutral';
  summary: string; metrics: JuxtaposeMetric[]; portraitIds: string[]; objectIds: string[]; showLocator: boolean;
}
export interface NextLink {
  kind: 'map' | 'object' | 'exhibition' | 'topic' | 'lens'; targetId?: string | null;
  lens?: 'map' | 'chronicle' | 'people' | 'culture' | 'variants' | 'exhibition' | null;
  year?: number | null; label: string; note?: string | null;
}
export interface JuxtaposeScene extends SceneBase {
  kind: 'juxtapose'; mode: 'split' | 'coda'; columns: JuxtaposeColumn[]; synthesis: string; nextLinks: NextLink[];
}
export interface PlateLine { text: string; label?: string | null; highlight?: string | null }
export interface PlateScene extends SceneBase {
  kind: 'plate'; mediaId?: string | null; lines: PlateLine[]; heading?: string | null; byline?: string | null;
  verse?: StageQuote | null;
}
export type ExhibitionScene = CoverScene | MapScene | PortraitsScene | DeskScene | JuxtaposeScene | PlateScene;
export interface Exhibition {
  continuous: boolean; revision: number;
  id: string; title: string; subtitle: string; genre: ExhibitionGenre; eraLabel: string;
  yearStart: number; yearEnd: number; researchQuestion: string; summary: string; order: number;
  coverImage?: string | null; featuredObjectIds: string[]; theme: DynastyTheme;
  audioTracks: AudioTrack[]; defaultTrackId?: string | null; topicId?: string | null;
  scenes: ExhibitionScene[]; reviewStatus: string; authoring: Authoring;
}
export interface ExhibitionListing {
  continuous: boolean;
  id: string; title: string; subtitle: string; genre: ExhibitionGenre; eraLabel: string;
  yearStart: number; yearEnd: number; researchQuestion: string; summary: string; order: number;
  coverImage?: string | null; theme: DynastyTheme; sceneCount: number; readingMinutes: number;
  hasAudio: boolean; acts: string[]; featuredObjectIds: string[];
  featuredObjects?: { id: string; name: string }[]; reviewStatus: string;
}
export interface ExhibitionView extends Composition { exhibition: Exhibition; media: Media[]; relations: Relation[] }
function isExhibitions(value: unknown): value is ExhibitionListing[] {
  return Array.isArray(value) && value.every(item => isRecord(item) && typeof item.id === 'string' && typeof item.sceneCount === 'number');
}
function isExhibitionView(value: unknown): value is ExhibitionView {
  return isRecord(value) && isRecord(value.exhibition) && Array.isArray(value.exhibition.scenes) && Array.isArray(value.claims) && Array.isArray(value.objects);
}
export function useExhibitions(includeDrafts = false) {
  return useJson(includeDrafts ? '/api/v1/exhibitions?include_drafts=true' : '/api/v1/exhibitions', isExhibitions);
}
export function useExhibition(id: string | null, includeDrafts = false) {
  const qs = includeDrafts ? '?include_drafts=true' : '';
  return useJson(id ? `/api/v1/exhibitions/${encodeURIComponent(id)}${qs}` : null, isExhibitionView);
}

