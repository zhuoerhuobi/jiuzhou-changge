import { isRecord, useJson } from './useJson';

/* ---------- 对象类型登记表 ---------- */

export interface ObjectTypeDefinition {
  id: string;
  label: string;
  seal: string;
  description: string;
  temporal: 'none' | 'instant' | 'span';
  spatial: ('point' | 'region' | 'route')[];
  properties: { id: string; label: string; valueType: string; objectTypes?: string[] }[];
}
export interface ObjectTypeRegistry {
  version: string;
  note: string;
  types: ObjectTypeDefinition[];
  relationTypes: { id: string; label: string; inverseLabel: string; fromTypes: string[]; toTypes: string[] }[];
}

function isRegistry(value: unknown): value is ObjectTypeRegistry {
  return isRecord(value) && Array.isArray(value.types)
    && value.types.every(item => isRecord(item) && typeof item.id === 'string' && typeof item.seal === 'string' && typeof item.label === 'string');
}

export function useObjectTypes() {
  const { data } = useJson('/api/v1/object-types', isRegistry);
  return data;
}

export function objectType(registry: ObjectTypeRegistry | null, id: string) {
  return registry?.types.find(item => item.id === id) || null;
}

/* ---------- 历代年表 ---------- */

export interface ChronologyEntry {
  id: string;
  name: string;
  startYear: number;
  endYear: number;
  kind: 'regime' | 'period';
  approxStart?: boolean;
  approxEnd?: boolean;
  sources: string[];
  note?: string | null;
  /** 关联的知识对象；不代表有疆域几何。 */
  objectId?: string | null;
}
export interface Chronology {
  id: string;
  title: string;
  note: string;
  sources: { id: string; title: string; url?: string | null; path?: string | null }[];
  eras: { name: string; startYear: number; endYear: number; weight: number }[];
  entries: ChronologyEntry[];
}

function isChronology(value: unknown): value is Chronology {
  return isRecord(value) && Array.isArray(value.eras) && value.eras.length > 0 && Array.isArray(value.entries)
    && value.entries.every(item => isRecord(item) && Number.isInteger(item.startYear) && Number.isInteger(item.endYear));
}

export function useChronology() {
  return useJson('/api/v1/chronology', isChronology);
}

/** 这一年并立的政权；有"春秋""战国"这类时期名时以时期为先。 */
export function activeEntries(chronology: Chronology | null, year: number) {
  return chronology?.entries.filter(entry => entry.startYear <= year && year <= entry.endYear) || [];
}

/** 年份所在的时代分段。分段共用边界年：边界年归后一段，最后一段含终年。与时期目录和 /api/v1/periods 一致。 */
export function eraAt<T extends { startYear: number; endYear: number }>(eras: T[] | undefined, year: number) {
  return eras?.find((era, index) => era.startYear <= year && (year < era.endYear || (index === eras.length - 1 && year === era.endYear))) || null;
}

export function eraHeading(chronology: Chronology | null, year: number) {
  const active = activeEntries(chronology, year);
  const period = active.find(entry => entry.kind === 'period');
  if (period) return period.name;
  if (active.length) return active.map(entry => entry.name).join(' · ');
  return eraAt(chronology?.eras, year)?.name || '';
}

/** lane/lanes：本段内的轨位与并立家数。按本段实际并立的家数分轨，轨位沿用全局先后，相对次序稳定。 */
export interface BandSegment { entry: ChronologyEntry; start: number; end: number; track: number; full: boolean; lane: number; lanes: number }

/** 并立政权分轨：只有一家存续的区间通栏显示，多家并立时按先后分轨。轨序不表示正统。 */
export function layoutBands(entries: ChronologyEntry[]) {
  const sorted = [...entries].sort((a, b) => a.startYear - b.startYear || b.endYear - a.endYear);
  const ends: number[] = [];
  const tracks = new Map<ChronologyEntry, number>();
  for (const entry of sorted) {
    let track = ends.findIndex(end => end <= entry.startYear);
    if (track < 0) { track = ends.length; ends.push(0); }
    ends[track] = entry.endYear;
    tracks.set(entry, track);
  }
  const points = [...new Set(sorted.flatMap(entry => [entry.startYear, entry.endYear]))].sort((a, b) => a - b);
  const segments: BandSegment[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const active = sorted.filter(entry => entry.startYear <= start && entry.endYear >= end);
    const order = [...active].sort((a, b) => (tracks.get(a) || 0) - (tracks.get(b) || 0));
    for (const entry of active) {
      const full = active.length === 1;
      const lane = order.indexOf(entry);
      const previous = [...segments].reverse().find(segment => segment.entry === entry);
      if (previous && previous.end === start && previous.lane === lane && previous.lanes === active.length) previous.end = end;
      else segments.push({ entry, start, end, track: tracks.get(entry) || 0, full, lane, lanes: active.length });
    }
  }
  return { segments, trackCount: Math.max(1, ends.length) };
}

/** 王朝导航比例：每段按权重分得宽度，段内按年份线性，不表示王朝独占天下。 */
export function eraScale(chronology: Chronology, x0: number, width: number) {
  const eras = chronology.eras;
  const total = eras.reduce((sum, era) => sum + era.weight, 0);
  const toX = (year: number) => {
    let offset = 0;
    for (let index = 0; index < eras.length; index += 1) {
      const era = eras[index];
      if (year <= era.endYear || index === eras.length - 1) {
        const ratio = Math.max(0, Math.min(1, (year - era.startYear) / (era.endYear - era.startYear)));
        return x0 + ((offset + ratio * era.weight) / total) * width;
      }
      offset += era.weight;
    }
    return x0 + width;
  };
  const toYear = (x: number) => {
    const position = Math.max(0, Math.min(1, (x - x0) / width)) * total;
    let offset = 0;
    for (const era of eras) {
      if (position <= offset + era.weight) {
        const year = Math.round(era.startYear + ((position - offset) / era.weight) * (era.endYear - era.startYear));
        return year === 0 ? 1 : year;
      }
      offset += era.weight;
    }
    return eras[eras.length - 1].endYear;
  };
  return { toX, toYear };
}

/* ---------- 政权疆域记录 ---------- */

export interface TerritoryEntityDetail {
  entityId: string;
  name: string;
  kind: 'polity' | 'relation';
  records: { id: string; startYear: number; endYear: number }[];
  periods: { name: string; startYear: number; endYear: number; note?: string | null; sources: { title: string; url?: string | null }[] }[];
}

function isEntity(value: unknown): value is TerritoryEntityDetail {
  return isRecord(value) && typeof value.entityId === 'string' && Array.isArray(value.records) && Array.isArray(value.periods);
}

export function useTerritoryEntity(entityId: string | null) {
  return useJson(entityId ? `/api/v1/territories/entities/${encodeURIComponent(entityId)}` : null, isEntity);
}

/* ---------- 时期目录 ---------- */

export interface PeriodNote { era: string; summary: string; scope: string; gaps: string[] }
export interface PeriodCoverage {
  objectTypes: Record<string, number>;
  claims: number;
  disputedClaims: number;
  works: { source: { id: string; title: string; creators: string[] }; claims: number }[];
}
export interface Period { era: string; startYear: number; endYear: number; note: PeriodNote | null; coverage: PeriodCoverage | null }
export interface PeriodCatalog {
  note: string;
  authoring: { method: string; aiAssisted: boolean; note: string };
  knowledgeReady: boolean;
  periods: Period[];
}

function isPeriodCatalog(value: unknown): value is PeriodCatalog {
  return isRecord(value) && typeof value.knowledgeReady === 'boolean' && isRecord(value.authoring) && Array.isArray(value.periods)
    && value.periods.every(item => isRecord(item) && typeof item.era === 'string' && Number.isInteger(item.startYear) && Number.isInteger(item.endYear));
}

export function usePeriods(enabled: boolean) {
  return useJson(enabled ? '/api/v1/periods' : null, isPeriodCatalog);
}

export function periodOf(periods: Period[], year: number) {
  return eraAt(periods, year);
}
