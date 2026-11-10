import { useCallback, useMemo, useRef, useState } from 'react';
import { useAtlas, type Camera } from '@/lib/atlas';
import { useTerritories, useTerritoryIndex, type Territory } from '@/lib/territories';
import { divisionLevelForZoom, useDivisionIndex, useDivisions, type DivisionLevel } from '@/lib/divisions';
import { pigmentIndex, pigments } from '@/lib/objects';

export function uniqueEntities(features: Territory[]) {
  const entities = new Map<string, Territory>();
  for (const feature of features) {
    const key = `${feature.properties.kind}:${feature.properties.entityId}`;
    if (!entities.has(key)) entities.set(key, feature);
  }
  return [...entities.values()];
}

function distanceFromCamera(territory: Territory, camera: Camera) {
  const [longitude, latitude] = territory.properties.labelPoint;
  const eastWest = (longitude - camera.lng) * Math.cos((latitude + camera.lat) * Math.PI / 360);
  return eastWest * eastWest + (latitude - camera.lat) ** 2;
}

function overlaps(a: [number, number, number, number], b: [number, number, number, number]) {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

/** 每个政权按名称稳定取一种矿彩；同一年范围相交的政权若撞色，依次错开。 */
function assignPigments(features: Territory[]) {
  const chosen = new Map<string, number>();
  const placed: { bbox: [number, number, number, number]; index: number }[] = [];
  const area = (t: Territory) => Math.abs((t.properties.bbox[2] - t.properties.bbox[0]) * (t.properties.bbox[3] - t.properties.bbox[1]));
  for (const feature of uniqueEntities(features).sort((a, b) => area(b) - area(a))) {
    let index = pigmentIndex(feature.properties.name);
    const near = placed.filter(item => overlaps(item.bbox, feature.properties.bbox)).map(item => item.index);
    for (let attempt = 0; attempt < pigments.length && near.includes(index); attempt += 1) index = (index + 1) % pigments.length;
    chosen.set(feature.properties.entityId, index);
    placed.push({ bbox: feature.properties.bbox, index });
  }
  return chosen;
}

const sameIds = (previous: string[], ids: string[]) => previous.length === ids.length && previous.every((id, i) => id === ids[i]);

/**
 * 地图图层：本年的疆域、区划与地名，图层开关，以及视野内有什么。
 * 疆域在这里上色；换年取数期间继续给出上一帧，取到后地图再“化”过去。
 */
export function useMapLayers(year: number, camera: Camera, initialPlaces: boolean) {
  const { data: placeData } = useAtlas();
  const { index, error: indexError, retry: retryIndex } = useTerritoryIndex();
  const { index: divisionIndex, error: divisionIndexError } = useDivisionIndex();
  const frame = useTerritories(year, index);
  const divisionFrame = useDivisions(year, divisionIndex);
  const [showPlaces, setShowPlaces] = useState(initialPlaces);
  const [showTerritories, setShowTerritories] = useState(true);
  const [showDivisions, setShowDivisions] = useState(true);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [visibleDivisionIds, setVisibleDivisionIds] = useState<string[]>([]);

  const pigmentMap = useMemo(() => assignPigments(frame.features), [frame.features]);
  const territories = useMemo(() => frame.features.map(feature => ({
    ...feature, properties: { ...feature.properties, color: pigments[pigmentMap.get(feature.properties.entityId) ?? 0] },
  })), [frame.features, pigmentMap]);
  const pigmentOf = useCallback((territory: Territory) => pigments[pigmentMap.get(territory.properties.entityId) ?? 0], [pigmentMap]);
  const shown = useRef(territories);
  if (!frame.loading) shown.current = territories;
  const drawnTerritories = frame.loading ? shown.current : territories;

  const places = useMemo(() => placeData?.places.filter(place => place.startYear <= year && place.endYear >= year) || [], [placeData, year]);

  const polityRows = useMemo(() => {
    const visible = new Set(visibleIds);
    return uniqueEntities(territories.filter(feature => visible.has(feature.properties.id)))
      .sort((a, b) => a.properties.kind !== b.properties.kind ? (a.properties.kind === 'polity' ? -1 : 1) : distanceFromCamera(a, camera) - distanceFromCamera(b, camera))
      .map(territory => ({ territory, pigment: pigmentOf(territory), period: territory.properties.period }));
  }, [territories, visibleIds, camera, pigmentOf]);

  const autoLevel = divisionLevelForZoom(camera.zoom);
  const divisionListing = useMemo(() => {
    const visible = new Set(visibleDivisionIds);
    const candidates = divisionFrame.features.filter(division => visible.has(division.properties.id));
    const preferred: DivisionLevel[] = autoLevel === 'county' ? ['county', 'prefecture', 'province'] : autoLevel === 'prefecture' ? ['prefecture', 'province'] : ['province'];
    const level = preferred.find(item => candidates.some(division => division.properties.level === item));
    return { level, items: candidates.filter(division => division.properties.level === level || division.properties.level === 'polity'), hasVisible: candidates.length > 0 };
  }, [divisionFrame.features, visibleDivisionIds, autoLevel]);
  const divisionLabel = divisionListing.level ? divisionIndex?.levels.find(level => level.id === divisionListing.level)?.label || '' : '';
  const coverageGaps = useMemo(() => [...new Set(index?.coverageGaps?.filter(gap => gap.startYear <= year && gap.endYear >= year).map(gap => gap.name) || [])], [index, year]);

  const onVisibleTerritories = useCallback((ids: string[]) => { ids.sort(); setVisibleIds(previous => sameIds(previous, ids) ? previous : ids); }, []);
  const onVisibleDivisions = useCallback((ids: string[]) => { ids.sort(); setVisibleDivisionIds(previous => sameIds(previous, ids) ? previous : ids); }, []);

  const loadError = indexError || frame.error;
  return {
    placeData, index, divisionIndex, frame, divisionFrame,
    territories, drawnTerritories, pigmentOf, places,
    showPlaces, setShowPlaces, showTerritories, setShowTerritories, showDivisions, setShowDivisions,
    polityRows, divisionListing, divisionLabel, coverageGaps,
    onVisibleTerritories, onVisibleDivisions,
    loading: !indexError && frame.loading, loadError,
    retry: () => { if (indexError) retryIndex(); else frame.retry(); },
    divisionState: (!showDivisions ? 'off' : divisionIndexError || divisionFrame.error ? 'error' : divisionFrame.loading ? 'loading' : 'ready') as 'off' | 'error' | 'loading' | 'ready',
  };
}

export type MapLayers = ReturnType<typeof useMapLayers>;
