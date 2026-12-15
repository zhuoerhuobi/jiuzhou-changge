import { useEffect } from 'react';
import { useObjectTypes, useTerritoryEntity } from '@/lib/catalog';
import { useDossier, useRelations } from '@/lib/knowledge';
import { divisionObjectId, divisionView, knowledgeView, placeObjectId, placeView, territoryObjectId, territoryView, withKnowledge, type ObjectView } from '@/lib/objects';
import type { AtlasState } from './state';
import type { MapLayers } from './useMapLayers';

/**
 * 焦点是对象而不是某一年的图层记录：换年份时卷宗保留，改由当年的图层记录或知识库卷宗呈现。
 * 旧链接里的 territory/division/place 参数在图层载入后换算为对象 ID。
 */
export function useFocus(state: AtlasState, layers: MapLayers, update: (patch: Partial<AtlasState>, replace?: boolean) => void) {
  const registry = useObjectTypes();
  const focusId = state.focus;
  const { territories, divisionFrame, places, placeData, frame, index, divisionIndex, pigmentOf } = layers;
  const territory = focusId ? territories.filter(item => territoryObjectId(item) === focusId)
    .sort((a, b) => Number(b.properties.kind === 'polity') - Number(a.properties.kind === 'polity'))[0] : undefined;
  const division = focusId ? divisionFrame.features.find(item => divisionObjectId(item) === focusId) : undefined;
  const place = focusId ? places.find(item => placeObjectId(item) === focusId) : undefined;
  const { data: entityDetail } = useTerritoryEntity(territory?.properties.entityId || null);
  const { data: dossier, error: dossierError, retry: retryDossier } = useDossier(focusId);
  const { data: related, error: relationsError, retry: retryRelations } = useRelations(focusId);
  const mapView: ObjectView | null = territory ? territoryView(territory, state.year, pigmentOf(territory), entityDetail)
    : division ? divisionView(division)
      : place ? placeView(place) : null;
  const view: ObjectView | null = mapView ? withKnowledge(mapView, dossier, state.year, registry, related)
    : dossier ? knowledgeView(dossier, state.year, registry, related) : null;

  useEffect(() => {
    const legacy = state.legacy;
    if (!legacy) return;
    const ready = legacy.layer === 'territory' ? !frame.loading && Boolean(index) : legacy.layer === 'division' ? !divisionFrame.loading && Boolean(divisionIndex) : Boolean(placeData);
    if (!ready) return;
    let id = '';
    if (legacy.layer === 'territory') { const record = frame.features.find(item => item.properties.id === legacy.id); if (record) id = territoryObjectId(record); }
    else if (legacy.layer === 'division') { const record = divisionFrame.features.find(item => item.properties.id === legacy.id); if (record) id = divisionObjectId(record); }
    else { const record = placeData?.places.find(item => item.id === legacy.id); if (record) id = placeObjectId(record); }
    update({ focus: id, legacy: undefined }, true);
  }, [state.legacy, frame.loading, frame.features, divisionFrame.loading, divisionFrame.features, placeData, index, divisionIndex, update]);

  return {
    registry, focusId, territory, division, place, dossier, related, view, retryDossier,
    relationsError, retryRelations,
    dossierState: (dossier ? 'ready' : dossierError ? 'unavailable' : 'loading') as 'ready' | 'unavailable' | 'loading',
  };
}
