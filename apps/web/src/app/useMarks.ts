import { useMemo } from 'react';
import type { MapMark } from '@/features/map/HistoryMap';
import { objectType, type ObjectTypeRegistry } from '@/lib/catalog';
import { covers, nearestRecordedYear, type Footprint, type KnowledgeObject, type PointCollection, type RelatedObjects, type TopicView } from '@/lib/knowledge';
import type { ObjectView } from '@/lib/objects';
import { compactYear } from '@/lib/time';

type PointFootprint = Footprint & { longitude: number; latitude: number };

/** 优先取本年有效的点；其余点按离本年最近的已知纪年排列，年代未详的点排在最后。 */
export function topicFootprint(objects: (KnowledgeObject | undefined)[], year: number) {
  const points = objects.flatMap(object => object?.footprints || []).filter(
    (item): item is PointFootprint => item.form === 'point' && item.longitude != null && item.latitude != null,
  );
  const current = points.find(item => covers(item.validTime, year));
  if (current) return current;
  return points.map(point => {
    const recorded = nearestRecordedYear([point.validTime], year);
    return { point, distance: recorded === null ? Infinity : Math.abs(recorded - year) };
  }).sort((a, b) => a.distance - b.distance)[0]?.point;
}

interface Input {
  year: number;
  focusId: string;
  placement?: MapMark;
  registry: ObjectTypeRegistry | null;
  /** 读专题时的专题树；有它时地图只亮本专题的落点。 */
  topic: TopicView | null;
  view: ObjectView | null;
  related: RelatedObjects | null;
  events: PointCollection | null;
  culture: PointCollection | null;
}

/**
 * 地图印记，三种情形取其一：读专题时是本专题节点与例证的落点；
 * 聚焦人物（或其他有经历的对象）时是其经历的编号点，不连线；否则是本年的事件与文明对象。
 */
export function useMarks({ placement, year, focusId, registry, topic, view, related, events, culture }: Input): MapMark[] {
  return useMemo(() => {
    const sealOf = (type: string) => objectType(registry, type)?.seal;
    if (topic) {
      const nodeIds = new Set(topic.topic.nodes.flatMap(node => (node.objectId ? [node.objectId] : [])));
      const shown = [...nodeIds, ...topic.relations.filter(item => item.relationType === 'exemplified_by' && nodeIds.has(item.fromId)).map(item => item.toId)];
      const objects = new Map(topic.objects.map(item => [item.id, item]));
      return [...new Set(shown)].flatMap(id => {
        const target = objects.get(id);
        const footprint = topicFootprint([target], year);
        if (!target || !footprint) return [];
        return [{
          key: `topic:${id}`, objectId: id, lngLat: [footprint.longitude, footprint.latitude] as [number, number], kind: 'culture' as const,
          label: target.name, seal: sealOf(target.type), faint: !covers(footprint.validTime, year),
          approximate: footprint.precision !== 'exact', selected: id === focusId,
        }];
      });
    }
    const career = view?.career && view.type !== 'event' ? view.career : null;
    if (career && career.length && related) {
      const objects = new Map(related.objects.map(item => [item.id, item]));
      return career.flatMap((step, index) => {
        const footprint = objects.get(step.id)?.footprints.find(item => item.form === 'point' && item.longitude != null && item.latitude != null);
        if (!footprint) return [];
        return [{
          key: `trace:${step.id}`, objectId: step.id, lngLat: [footprint.longitude!, footprint.latitude!] as [number, number], kind: 'trace' as const,
          label: step.name, note: step.start !== null ? compactYear(step.start) : undefined, order: index + 1,
          approximate: footprint.precision !== 'exact', selected: false,
        }];
      });
    }
    const seen = new Set<string>();
    const marksOf = (points: PointCollection | null, kind: 'event' | 'culture') => (points?.features || []).flatMap(feature => {
      const id = feature.properties.objectId;
      if (seen.has(id)) return [];
      seen.add(id);
      return [{
        key: feature.id, objectId: id, lngLat: feature.geometry.coordinates, kind, label: feature.properties.name,
        seal: kind === 'culture' ? sealOf(feature.properties.type) : undefined,
        approximate: feature.properties.precision !== 'exact', selected: id === focusId,
      }];
    });
    const marks = [...marksOf(events, 'event'), ...marksOf(culture, 'culture')];
    return placement ? [placement, ...marks.filter(m => m.objectId !== placement.objectId)] : marks;
  }, [view, related, events, culture, focusId, registry, year, topic, placement]);
}
