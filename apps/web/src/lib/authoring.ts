import type { Claim, Edition, Evidence, Footprint, HistoricalTime, KnowledgeObject, Media, ObjectDescription, Relation, Source } from './knowledge';

export type Stored<T> = T & { revision?: number; createdAt?: string; updatedAt?: string };
export type EditableObject = Stored<KnowledgeObject>;
export type EditableClaim = Stored<Claim>;
export type EditableDescription = Stored<ObjectDescription> & { authoring: { method: string; aiAssisted: boolean; note: string } };
export type EditableFootprint = Footprint & { claimIds: string[]; sourceId: string | null };
export interface EditingDraft {
  object: EditableObject;
  claims: EditableClaim[]; evidence: Stored<Evidence>[]; relations: Stored<Relation>[];
  descriptions: EditableDescription[]; sources: Stored<Source>[]; editions: Stored<Edition>[];
  media: (Stored<Media> & { sourceId?: string | null; rights?: Record<string, unknown> })[];
  references: KnowledgeObject[];
  referenceClaims: EditableClaim[];
}
export type Section = 'basic' | 'description' | 'claims' | 'relations' | 'media';
export const sectionLabels: Record<Section, string> = { basic: '基本资料', description: '概述', claims: '记载与出处', relations: '关系', media: '图像' };
export const newId = (kind: string) => `web-${kind}-${crypto.randomUUID()}`;
export const unknownTime = (): HistoricalTime => ({ originalText: '年代未详', precision: 'unknown', certainty: 'unknown', start: null, end: null, conversionBasis: null });

export function newDraft(): EditingDraft {
  return { object: { id: newId('object'), name: '', type: 'person', names: [], externalIds: {}, validTime: null, footprints: [], claimIds: [] }, claims: [], evidence: [], relations: [], descriptions: [], sources: [], editions: [], media: [], references: [], referenceClaims: [] };
}

type WritableKind = 'object' | 'claims' | 'evidence' | 'relations' | 'descriptions' | 'sources' | 'editions' | 'media';
const fields: Record<WritableKind, string[]> = {
  object: ['type', 'name', 'names', 'externalIds', 'validTime', 'footprints', 'claimIds'],
  claims: ['subjectId', 'statement', 'kind', 'property', 'value', 'relatedIds', 'validTime', 'qualifiers', 'evidenceIds', 'certainty'],
  evidence: ['claimId', 'editionId', 'locator', 'relation', 'excerpt', 'interpretation', 'url'],
  relations: ['relationType', 'fromId', 'toId', 'validTime', 'claimIds', 'participation', 'summary'],
  descriptions: ['objectId', 'text', 'claimIds', 'passages', 'authoring'],
  sources: ['title', 'creators', 'sourceType', 'url', 'coverage', 'objectId', 'rights'],
  editions: ['sourceId', 'label', 'publisher', 'publication', 'url', 'rights'],
  media: ['objectId', 'kind', 'file', 'sourceUrl', 'pageUrl', 'caption', 'creator', 'license', 'primary', 'sourceId', 'rights'],
};
function business(kind: WritableKind, record: object) {
  return Object.fromEntries(fields[kind].map(field => [field, (record as Record<string, unknown>)[field]]).filter(([, value]) => value !== undefined));
}
function change(kind: WritableKind, record: { id: string; revision?: number }) {
  return { id: record.id, expectedRevision: record.revision ?? null, data: business(kind, record) };
}
export function savePayload(draft: EditingDraft, original: EditingDraft, note: string) {
  const result: Record<string, unknown> = { object: change('object', draft.object), note };
  const removed: { kind: string; id: string; expectedRevision: number }[] = [];
  for (const kind of ['claims', 'evidence', 'relations', 'descriptions', 'sources', 'editions', 'media'] as const) {
    const previous = new Map<string, { id: string; revision?: number }>(original[kind].map(item => [item.id, item]));
    result[kind] = draft[kind].filter(item => {
      if (kind === 'sources' || kind === 'editions') return !item.revision;
      const old = previous.get(item.id);
      return !old || JSON.stringify(business(kind, old)) !== JSON.stringify(business(kind, item));
    }).map(item => change(kind, item));
    if (kind !== 'sources' && kind !== 'editions') for (const item of original[kind]) {
      if (!draft[kind].some(next => next.id === item.id)) removed.push({ kind, id: item.id, expectedRevision: item.revision! });
    }
  }
  return { ...result, removed };
}
export function hasChanges(draft: EditingDraft, original: EditingDraft) {
  return JSON.stringify(savePayload(draft, original, '')) !== JSON.stringify(savePayload(original, original, ''));
}
