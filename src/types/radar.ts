export type UpdateCategory =
  | 'M365 Copilot'
  | 'Copilot Studio'
  | 'Power Platform AI'
  | 'Microsoft Learn Docs';

export type SourceType = 'Official Blog' | 'Roadmap' | 'Microsoft Learn';

export type FilterCategory = 'All' | UpdateCategory;

export const FILTER_CATEGORIES: readonly FilterCategory[] = [
  'All',
  'M365 Copilot',
  'Copilot Studio',
  'Power Platform AI',
  'Microsoft Learn Docs',
] as const;

export interface RadarUpdate {
  id: string;
  title: string;
  url: string;
  source: string;
  sourceType: SourceType;
  category: UpdateCategory;
  publishedAt: Date;
  summary: string[];
}

export interface SyncStatusMetadata {
  lastRefreshedAt: Date | null;
  lookbackDays: number;
  itemsSynced: number | null;
}
