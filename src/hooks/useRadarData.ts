import { useEffect, useState } from 'react';
import type {
  RadarUpdate,
  SyncStatusMetadata,
  UpdateBadgeType,
  UpdateCategory,
} from '../types/radar';

interface RawRadarJson {
  lastRefreshedAt?: string;
  windowStartAt?: string;
  windowEndAt?: string;
  lookbackDays?: number;
  itemsSynced?: number;
  updates?: Array<{
    id: string;
    roadmapId?: string;
    title: string;
    url: string;
    moreInfoUrl?: string;
    source: string;
    badgeType?: UpdateBadgeType;
    roadmapStatus?: string;
    availability?: string;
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
]);

function parseValidDate(raw?: string): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function useRadarData(): UseRadarDataResult {
  const [updates, setUpdates] = useState<RadarUpdate[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusMetadata>({
    lastRefreshedAt: null,
    windowStartAt: null,
    windowEndAt: null,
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
          const parsedDate = parseValidDate(item.publishedAt);
          if (!parsedDate) continue;

          mapped.push({
            id: item.id,
            roadmapId: item.roadmapId,
            title: item.title,
            url: item.url,
            moreInfoUrl: item.moreInfoUrl,
            source: item.source,
            badgeType: item.badgeType ?? 'New on Roadmap',
            roadmapStatus: item.roadmapStatus,
            availability: item.availability,
            category: item.category,
            publishedAt: parsedDate,
            summary: Array.isArray(item.summary) ? item.summary.slice(0, 2) : [],
          });
        }

        mapped.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

        setUpdates(mapped);
        setSyncStatus({
          lastRefreshedAt: parseValidDate(payload.lastRefreshedAt),
          windowStartAt: parseValidDate(payload.windowStartAt),
          windowEndAt: parseValidDate(payload.windowEndAt),
          lookbackDays: payload.lookbackDays ?? 14,
          itemsSynced: payload.itemsSynced ?? mapped.length,
        });
        setError(null);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load radar-data.json:', err);
        setError('Kon de officiële Microsoft Roadmap-updates niet laden.');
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
