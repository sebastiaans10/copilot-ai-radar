export type UpdateCategory = 'M365 Copilot' | 'Copilot Studio' | 'Power Platform';

export type UpdateBadgeType =
  | 'New on Roadmap'
  | 'Rolling out'
  | 'Launched'
  | 'Official Blog';

export const UPDATE_CATEGORIES: readonly UpdateCategory[] = [
  'M365 Copilot',
  'Copilot Studio',
  'Power Platform',
] as const;

export const UPDATE_BADGE_TYPES: readonly UpdateBadgeType[] = [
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
