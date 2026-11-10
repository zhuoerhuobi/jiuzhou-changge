import { useEffect, useRef, useState } from 'react';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { intervalForYear } from './territories';

export type DivisionLevel = 'polity' | 'province' | 'prefecture' | 'county';
export interface DivisionProperties {
  id: string;
  entityId?: string;
  objectId?: string;
  name: string;
  level: DivisionLevel;
  startYear: number;
  endYear: number;
  sourceUrl: string;
  sourceLabel: string;
  parentName?: string | null;
  provinceName?: string | null;
  typeName?: string | null;
  romanizedName?: string | null;
  labelPoint: [number, number];
  bbox: [number, number, number, number];
  snapshotYear?: number | null;
}

export type Division = Feature<Polygon | MultiPolygon, DivisionProperties> & { id: string };
interface DivisionFrame extends FeatureCollection<Polygon | MultiPolygon, DivisionProperties> {
  year: number;
  features: Division[];
}
export interface DivisionIndex {
  dataset: { id: string; title: string; sourceUrl: string; attribution: string };
  changeYears: number[];
  levels: { id: DivisionLevel; label: string; recordCount: number; minYear: number; maxYear: number }[];
  snapshots: number[];
  layers: unknown[];
}

const emptyDivisions: Division[] = [];
const levelNames: Record<DivisionLevel, string> = { polity: '政权', province: '州 / 路 / 省', prefecture: '府 / 州 / 郡', county: '县级区划' };

export function divisionType(division: DivisionProperties) {
  if (division.level === 'polity') return '政权';
  if (division.typeName?.includes('非政区')) return division.typeName;
  const name = division.name.trim();
  const explicitSuffix = ['布政使司', '行省', '都护府', '都督府', '直隶州', '直隶厅', '路', '道', '郡', '府', '县', '厅', '军', '省']
    .find(suffix => name.endsWith(suffix));
  if (explicitSuffix) return explicitSuffix;
  if (name.endsWith('州') && (division.level !== 'province' || division.typeName?.includes('州'))) return '州';
  return division.level === 'province' ? '上级区划' : division.level === 'prefecture' ? '府州郡级' : levelNames.county;
}

export function divisionLevelForZoom(zoom: number): DivisionLevel {
  return zoom >= 6.5 ? 'county' : zoom >= 5 ? 'prefecture' : 'province';
}

export function useDivisionIndex() {
  const [index, setIndex] = useState<DivisionIndex | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setError(false);
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    void (async () => {
      try {
        const response = await fetch('/api/v1/china-divisions/index', { signal: controller.signal });
        if (!response.ok) throw new Error('Division index unavailable');
        const result = await response.json() as DivisionIndex;
        if (!result.dataset || !Array.isArray(result.levels) || !Array.isArray(result.changeYears)) throw new Error('Invalid division index');
        if (active) setIndex(result);
      } catch {
        if (active) setError(true);
      } finally { window.clearTimeout(timeout); }
    })();
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [attempt]);
  return { index, error, retry: () => setAttempt(value => value + 1) };
}

export function useDivisions(year: number, index: DivisionIndex | null) {
  const cache = useRef(new Map<string, Division[]>());
  const requestedYear = useRef(year);
  requestedYear.current = year;
  const [resolved, setResolved] = useState<{ key: string; features: Division[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = index ? `${index.dataset.id}:${intervalForYear(year, index.changeYears)}` : null;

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
      timeout = window.setTimeout(() => controller.abort(), 30_000);
      void (async () => {
        try {
          const response = await fetch(`/api/v1/china-divisions?year=${requestedYear.current}`, { signal: controller.signal });
          if (!response.ok) throw new Error('Division frame unavailable');
          const frame = await response.json() as DivisionFrame;
          if (frame.type !== 'FeatureCollection' || !Array.isArray(frame.features)) throw new Error('Invalid division frame');
          if (!active) return;
          cache.current.set(key, frame.features);
          if (cache.current.size > 8) cache.current.delete(cache.current.keys().next().value!);
          setResolved({ key, features: frame.features });
        } catch {
          if (active) setFailedKey(key);
        } finally { window.clearTimeout(timeout); }
      })();
    }, 120);
    return () => { active = false; controller.abort(); window.clearTimeout(debounce); window.clearTimeout(timeout); };
  }, [key, attempt]);

  const features = key && resolved?.key === key ? resolved.features : emptyDivisions;
  const error = Boolean(key && failedKey === key);
  const loading = !index || Boolean(key && resolved?.key !== key && !error);
  return { features, loading, error, retry: () => setAttempt(value => value + 1) };
}
