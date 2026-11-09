import { useEffect, useRef, useState } from 'react';
import type { Feature, FeatureCollection, MultiLineString, MultiPolygon, Polygon } from 'geojson';

export interface TerritoryProperties {
  id: string;
  entityId: string;
  /** 统一知识库中的对象 ID，跨年份不变。 */
  objectId?: string;
  name: string;
  nativeName: string;
  kind: 'polity' | 'relation';
  startYear: number;
  endYear: number;
  color: string;
  /** 本库年表收录的政权（前端按年表标记）：浓色、名号全尺寸；其余为周边，减一档。 */
  core?: boolean;
  labelPoint: [number, number];
  bbox: [number, number, number, number];
  sourceUrl: string;
  wikipediaUrl?: string | null;
  wikidataId?: string | null;
  borderGeometry?: MultiLineString;
  calibrationNote?: string;
  calibrationSources?: { title: string; url: string }[];
  /** 勘正分期（由 API 依勘正表附上）：名称适用的年代区间，不等于政权完整存续年表。 */
  period?: { name: string; startYear: number; endYear: number };
}

export type Territory = Feature<Polygon | MultiPolygon, TerritoryProperties> & { id: string };
export interface TerritoryFrame extends FeatureCollection<Polygon | MultiPolygon, TerritoryProperties> {
  year: number;
  features: Territory[];
}

export interface TerritoryIndex {
  regionBounds?: [number, number, number, number];
  dataset: {
    id: string;
    title: string;
    sourceUrl: string;
    attribution: string;
    license: string;
    minYear: number;
    maxYear: number;
    recordCount: number;
    entityCount: number;
  };
  changeYears: number[];
  periods: { year: number; label: string }[];
  coverageGaps?: { name: string; startYear: number; endYear: number }[];
  coverageNote?: string;
}

export const emptyTerritories: Territory[] = [];

export function useTerritoryIndex() {
  const [index, setIndex] = useState<TerritoryIndex | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setError(false);
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    void (async () => {
      try {
        const response = await fetch('/api/v1/territories/index', { signal: controller.signal });
        if (!response.ok) throw new Error('Territory index unavailable');
        const result = await response.json() as TerritoryIndex;
        if (!result.dataset || !Array.isArray(result.changeYears) || !Array.isArray(result.periods)) {
          throw new Error('Invalid territory index');
        }
        if (active) setIndex(result);
      } catch {
        if (active) setError(true);
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [attempt]);

  return { index, error, retry: () => setAttempt(value => value + 1) };
}

export function intervalForYear(year: number, changeYears: number[]) {
  let low = 0;
  let high = changeYears.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (changeYears[middle] <= year) low = middle + 1;
    else high = middle;
  }
  return low === 0 ? year : changeYears[low - 1];
}

function bboxArea(feature: Territory) {
  const [west, south, east, north] = feature.properties.bbox;
  return Math.abs((east - west) * (north - south));
}

export function useTerritories(year: number, index: TerritoryIndex | null) {
  const cache = useRef(new Map<string, Territory[]>());
  const requestedYear = useRef(year);
  requestedYear.current = year;
  const [resolved, setResolved] = useState<{ key: string; features: Territory[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const inRange = index && year >= index.dataset.minYear && year <= index.dataset.maxYear;
  const key = index && inRange ? `${index.dataset.id}:${intervalForYear(year, index.changeYears)}` : null;

  useEffect(() => {
    if (!key) return;
    const hit = cache.current.get(key);
    if (hit) {
      cache.current.delete(key);
      cache.current.set(key, hit);
      setResolved({ key, features: hit });
      setFailedKey(null);
      return;
    }
    const controller = new AbortController();
    let active = true;
    let timeout: number | undefined;
    setFailedKey(null);
    const debounce = window.setTimeout(() => {
      timeout = window.setTimeout(() => controller.abort(), 25_000);
      void (async () => {
        try {
          const response = await fetch(`/api/v1/territories?year=${requestedYear.current}`, { signal: controller.signal });
          if (!response.ok) throw new Error('Territory frame unavailable');
          const frame = await response.json() as TerritoryFrame;
          if (frame.type !== 'FeatureCollection' || !Array.isArray(frame.features)) throw new Error('Invalid territory frame');
          const features = frame.features.sort((a, b) => bboxArea(b) - bboxArea(a));
          if (!active) return;
          cache.current.set(key, features);
          if (cache.current.size > 32) cache.current.delete(cache.current.keys().next().value!);
          setResolved({ key, features });
        } catch {
          if (active) setFailedKey(key);
        } finally {
          window.clearTimeout(timeout);
        }
      })();
    }, 120);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(debounce);
      window.clearTimeout(timeout);
    };
  }, [key, attempt]);

  const features = key && resolved?.key === key ? resolved.features : emptyTerritories;
  const error = Boolean(key && failedKey === key);
  const loading = !index || Boolean(key && resolved?.key !== key && !error);
  return { features, loading, error, retry: () => setAttempt(value => value + 1) };
}
