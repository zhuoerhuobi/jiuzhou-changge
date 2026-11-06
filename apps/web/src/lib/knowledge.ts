import type { ObjectTypeRegistry } from './catalog';
import { compactYear, spanLabel } from './time';
import { isRecord, useJson } from './useJson';

/* 统一知识库的只读接口，类型与 SCHEMA.md 一致。知识库不可用时请求失败，调用方退回图层数据。 */

export interface HistoricalYear { era: 'BCE' | 'CE'; year: number }
export interface HistoricalTime {
  originalText?: string;
  start?: HistoricalYear | null;
  end?: HistoricalYear | null;
  precision: 'year' | 'range' | 'unknown';
  certainty?: string;
  conversionBasis?: string;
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
export interface Claim {
  id: string;
  statement: string;
  kind: 'fact' | 'source_record' | 'interpretation';
  subjectId: string;
  property?: string | null;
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
export interface Source { id: string; title: string; creators: string[]; sourceType: string; url?: string | null; coverage: string }
export interface Dossier { object: KnowledgeObject; claims: Claim[]; evidence: Evidence[]; editions: Edition[]; sources: Source[] }
export interface Relation { id: string; relationType: string; fromId: string; toId: string; validTime?: HistoricalTime | null; claimIds: string[] }
export interface RelatedObjects { items: Relation[]; total: number; objects: KnowledgeObject[] }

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
  return useJson(id ? `/api/v1/objects/${encodeURIComponent(id)}/relations?limit=100` : null, isRelated);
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

export interface RelationRow { relation: Relation; otherId: string; other?: KnowledgeObject; current: boolean; span: string }
export interface RelationGroup { label: string; rows: RelationRow[] }

/** 按关系名分组；对象处在关系终点时用反向名称（如"下辖"）。本年有效的排在前面。 */
export function relationGroups(focusId: string, related: RelatedObjects, registry: ObjectTypeRegistry | null, year: number): RelationGroup[] {
  const objects = new Map(related.objects.map(item => [item.id, item]));
  const groups = new Map<string, RelationRow[]>();
  for (const relation of related.items) {
    const outgoing = relation.fromId === focusId;
    const definition = registry?.relationTypes.find(item => item.id === relation.relationType);
    const label = definition ? (outgoing ? definition.label : definition.inverseLabel) : relation.relationType;
    const otherId = outgoing ? relation.toId : relation.fromId;
    const rows = groups.get(label) || [];
    rows.push({ relation, otherId, other: objects.get(otherId), current: covers(relation.validTime, year), span: timeLabel(relation.validTime) });
    groups.set(label, rows);
  }
  return [...groups.entries()].map(([label, rows]) => ({
    label,
    rows: rows.sort((a, b) => Number(b.current) - Number(a.current) || (timeBounds(a.relation.validTime)?.start ?? 0) - (timeBounds(b.relation.validTime)?.start ?? 0)),
  }));
}

/** 对象的点位。strict 时只取本年有效的一条（用于移动镜头：不飞到本年地图上没有标记的地方）。 */
export function pointNear(object: KnowledgeObject, year: number, strict = false): [number, number] | null {
  const points = object.footprints.filter(item => item.form === 'point' && item.longitude != null && item.latitude != null);
  const current = points.find(item => covers(item.validTime, year)) || (strict ? undefined : points[0]);
  return current ? [current.longitude!, current.latitude!] : null;
}
