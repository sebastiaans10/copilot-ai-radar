export type UpdateCategory = 'M365 Copilot' | 'Copilot Studio' | 'Power Platform AI';

export type UpdateBadgeType =
  | 'New on Roadmap'
  | 'Rolling out'
  | 'Launched'
  | 'Official Blog';

export type FilterCategory = 'All' | UpdateCategory;
export type FilterBadgeType = 'All Statuses' | UpdateBadgeType;

export const FILTER_CATEGORIES: readonly FilterCategory[] = [
  'All',
  'M365 Copilot',
  'Copilot Studio',
  'Power Platform AI',
] as const;

export const FILTER_BADGE_TYPES: readonly FilterBadgeType[] = [
  'All Statuses',
  'New on Roadmap',
  'Rolling out',
  'Launched',
  'Official Blog',
] as const;

export interface RadarUpdate {
  id: string;
  roadmapId?: string;
  title: string;
  url: string;
  moreInfoUrl?: string;
  source: string;
  badgeType: UpdateBadgeType;
  roadmapStatus?: string;
  availability?: string;
  category: UpdateCategory;
  publishedAt: Date;
  summary: string[];
}

export interface SyncStatusMetadata {
  lastRefreshedAt: Date | null;
  windowStartAt: Date | null;
  windowEndAt: Date | null;
  lookbackDays: number;
  itemsSynced: number | null;
}
