import { useEffect, useState } from 'react';

const countKeys = ['events', 'people', 'places', 'claims', 'sources'] as const;
type CountKey = (typeof countKeys)[number];

export interface Overview {
  project: string;
  stage: string;
  datasetVersion: string;
  counts: Record<CountKey, number>;
}

type OverviewState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: Overview };

function isOverview(value: unknown): value is Overview {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<Overview>;
  return (
    typeof data.project === 'string' &&
    typeof data.stage === 'string' &&
    typeof data.datasetVersion === 'string' &&
    Boolean(data.counts) &&
    countKeys.every((key) => {
      const count = data.counts?.[key];
      return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0;
    })
  );
}

export function useOverview() {
  const [state, setState] = useState<OverviewState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    setState({ status: 'loading' });

    async function load() {
      try {
        const response = await fetch('/api/v1/overview', { signal: controller.signal });
        if (!response.ok) throw new Error('Overview unavailable');
        const data: unknown = await response.json();
        if (!isOverview(data)) throw new Error('Invalid overview');
        if (active) setState({ status: 'ready', data });
      } catch {
        if (active) setState({ status: 'error' });
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [attempt]);

  return { state, retry: () => setAttempt((value) => value + 1) };
}
