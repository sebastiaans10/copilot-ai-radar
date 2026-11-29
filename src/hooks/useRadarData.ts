import { useEffect, useState } from 'react';
import type {
  RadarUpdate,
  SourceType,
  SyncStatusMetadata,
  UpdateCategory,
} from '../types/radar';

interface RawRadarJson {
  lastRefreshedAt?: string;
  lookbackDays?: number;
  itemsSynced?: number;
  updates?: Array<{
    id: string;
    title: string;
    url: string;
    source: string;
    sourceType?: SourceType;
    category: UpdateCategory;
    publishedAt: string;
    summary: string[];
  }>;
}

interface UseRadarDataResult {
  updates: RadarUpdate[];
  syncStatus: SyncStatusMetadata;
  isLoading: boolean;
  error: string | null;
}

const VALID_CATEGORIES = new Set<UpdateCategory>([
  'M365 Copilot',
  'Copilot Studio',
  'Power Platform AI',
  'Microsoft Learn Docs',
]);

export function useRadarData(): UseRadarDataResult {
  const [updates, setUpdates] = useState<RadarUpdate[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusMetadata>({
    lastRefreshedAt: null,
    lookbackDays: 14,
    itemsSynced: null,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadStaticRadarJson() {
      try {
        const dataUrl = `${import.meta.env.BASE_URL}data/radar-data.json`;
        const response = await fetch(dataUrl, { cache: 'no-cache' });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} fetching radar-data.json`);
        }

        const payload = (await response.json()) as RawRadarJson;
        if (cancelled) return;

        const mapped: RadarUpdate[] = [];
        for (const item of payload.updates ?? []) {
          if (!VALID_CATEGORIES.has(item.category)) continue;
          const parsedDate = new Date(item.publishedAt);
          if (Number.isNaN(parsedDate.getTime())) continue;

          mapped.push({
            id: item.id,
            title: item.title,
            url: item.url,
            source: item.source,
            sourceType: item.sourceType ?? 'Official Blog',
            category: item.category,
            publishedAt: parsedDate,
            summary: Array.isArray(item.summary) ? item.summary.slice(0, 2) : [],
          });
        }

        mapped.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

        const refreshedDate = payload.lastRefreshedAt
          ? new Date(payload.lastRefreshedAt)
          : null;

        setUpdates(mapped);
        setSyncStatus({
          lastRefreshedAt:
            refreshedDate && !Number.isNaN(refreshedDate.getTime()) ? refreshedDate : null,
          lookbackDays: payload.lookbackDays ?? 14,
          itemsSynced: payload.itemsSynced ?? mapped.length,
        });
        setError(null);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load radar-data.json:', err);
        setError('Kon de officiële Microsoft-updates niet laden. Draai `npm run sync` om de data te verversen.');
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadStaticRadarJson();
    return () => {
      cancelled = true;
    };
  }, []);

  return { updates, syncStatus, isLoading, error };
}
