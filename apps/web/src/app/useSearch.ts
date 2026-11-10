import { useMemo } from 'react';
import { useObjectSearch } from '@/lib/knowledge';
import { divisionObjectId, placeObjectId, territoryObjectId } from '@/lib/objects';
import { uniqueEntities, type MapLayers } from './useMapLayers';

/** 搜索：本年地图上的政权、区划、地名，加上知识库里不限年份的对象（去掉地图上已列出的）。 */
export function useSearch(text: string, layers: MapLayers) {
  const query = text.trim().toLocaleLowerCase();
  const { places: activePlaces, territories: colored, divisionFrame } = layers;
  const places = useMemo(() => query ? activePlaces.filter(place => `${place.name} ${place.romanizedName || ''} ${place.parentName || ''}`.toLocaleLowerCase().includes(query)) : [], [activePlaces, query]);
  const territories = useMemo(() => query ? uniqueEntities(colored.filter(feature => `${feature.properties.name} ${feature.properties.nativeName}`.toLocaleLowerCase().includes(query))) : [], [query, colored]);
  const divisions = useMemo(() => query ? divisionFrame.features.filter(division => {
    const item = division.properties;
    return `${item.name} ${item.romanizedName || ''} ${item.parentName || ''} ${item.provinceName || ''}`.toLocaleLowerCase().includes(query);
  }) : [], [query, divisionFrame.features]);
  const { data: found } = useObjectSearch(text);
  const shown = new Set([...territories.map(territoryObjectId), ...divisions.map(divisionObjectId), ...places.map(placeObjectId)]);
  const objects = (found?.items || []).filter(item => !shown.has(item.id)).slice(0, 8);
  return { active: Boolean(query), places, territories, divisions, objects };
}
