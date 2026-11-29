/**
 * Zero-Key Biweekly Microsoft AI & Documentation Sync (`scripts/sync-updates.ts`)
 * ----------------------------------------------------------------------------
 * 100% Free, Zero Service Accounts, Zero API Keys required!
 *
 * Aggregates official Microsoft updates published/updated in the last 14 days
 * (with automatic 30-day fallback if a holiday period has fewer posts) across:
 *   1. M365 Copilot:
 *      - Microsoft 365 Copilot Blog (Tech Community RSS)
 *      - Microsoft 365 Official Roadmap RSS (filtered for Copilot)
 *   2. Copilot Studio:
 *      - Microsoft Learn Official RSS & Release Notes for Copilot Studio
 *      - Power Platform / Tech Community posts focused on Copilot Studio
 *   3. Power Platform AI:
 *      - Microsoft Power Platform Blog RSS
 *      - Microsoft Power Automate Blog RSS
 *      - Microsoft Power Apps Blog RSS
 *      (Strictly filtered for AI keywords: Copilot, AI Builder, Generative AI, Agent, Prompt, GPT)
 *   4. Microsoft Learn Docs:
 *      - Official Microsoft Learn Documentation RSS feeds (`learn.microsoft.com/api/search/rss`)
 *        tracking newly updated official docs & "What's New" pages for M365 Copilot,
 *        Copilot Studio, Power Automate Copilot, and AI Builder.
 *
 * Output: Writes `public/data/radar-data.json` consumed directly by the static React app.
 */

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Parser from 'rss-parser';

export type UpdateCategory =
  | 'M365 Copilot'
  | 'Copilot Studio'
  | 'Power Platform AI'
  | 'Microsoft Learn Docs';

export interface StoredRadarItem {
  id: string;
  title: string;
  url: string;
  source: string;
  sourceType: 'Official Blog' | 'Roadmap' | 'Microsoft Learn';
  category: UpdateCategory;
  publishedAt: string; // ISO-8601 timestamp
  summary: string[]; // 2 concise bullet points
}

export interface RadarDataPayload {
  lastRefreshedAt: string;
  lookbackDays: number;
  itemsSynced: number;
  updates: StoredRadarItem[];
}

interface FeedSourceConfig {
  name: string;
  url: string;
  sourceType: 'Official Blog' | 'Roadmap' | 'Microsoft Learn';
  defaultCategory: UpdateCategory;
  keywordsFilter?: readonly string[];
  /** Optional dynamic re-categorizer (e.g. routing Copilot Studio posts to 'Copilot Studio') */
  detectCopilotStudio?: boolean;
  maxItemsPerFeed?: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUTPUT_JSON_PATH = resolve(__dirname, '../public/data/radar-data.json');

const PRIMARY_LOOKBACK_DAYS = 14;
const FALLBACK_LOOKBACK_DAYS = 30;

const AI_KEYWORDS = [
  'Copilot',
  'Copilot Studio',
  'AI Builder',
  'Generative AI',
  'Agent',
  'Agents',
  'Autonomous',
  'Prompt',
  'GPT',
  'MCP',
] as const;

const COPILOT_STUDIO_KEYWORDS = [
  'Copilot Studio',
  'Autonomous Agent',
  'Custom Engine Agent',
  'Declarative Agent',
  'Agent Flow',
] as const;

/**
 * 100% Public, Key-Free Official Microsoft RSS & Documentation Feeds
 */
const OFFICIAL_MICROSOFT_FEEDS: FeedSourceConfig[] = [
  // --- A. Official Microsoft Blogs & Roadmap ---
  {
    name: 'Microsoft 365 Copilot Official Blog',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/Category?category.id=Microsoft365Copilot&interaction.style=blog',
    sourceType: 'Official Blog',
    defaultCategory: 'M365 Copilot',
    detectCopilotStudio: true,
    maxItemsPerFeed: 25,
  },
  {
    name: 'Microsoft Tech Community AI & Copilot Blogs',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/Community?interaction.style=blog',
    sourceType: 'Official Blog',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: ['Microsoft 365 Copilot', 'Copilot Studio', 'Power Platform', 'Agent'],
    detectCopilotStudio: true,
    maxItemsPerFeed: 25,
  },
  {
    name: 'Microsoft 365 Roadmap (Copilot)',
    url: 'https://www.microsoft.com/microsoft-365/RoadmapFeatureRSS',
    sourceType: 'Roadmap',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: ['Copilot', 'Copilot Studio', 'Agent'],
    detectCopilotStudio: true,
    maxItemsPerFeed: 20,
  },
  {
    name: 'Microsoft Power Platform Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxItemsPerFeed: 25,
  },
  {
    name: 'Microsoft Power Automate Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-automate/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxItemsPerFeed: 20,
  },
  {
    name: 'Microsoft Power Apps Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-apps/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxItemsPerFeed: 20,
  },
  {
    name: 'Power Automate Product Blog',
    url: 'https://powerautomate.microsoft.com/en-us/blog/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxItemsPerFeed: 20,
  },
  {
    name: 'Power Apps Product Blog',
    url: 'https://powerapps.microsoft.com/en-us/blog/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxItemsPerFeed: 20,
  },

  // --- B. Official Microsoft Learn Documentation & "What's New" RSS ---
  {
    name: 'Microsoft Learn · Copilot Studio Docs',
    url: 'https://learn.microsoft.com/api/search/rss?search=%22Copilot+Studio%22+%22what%27s+new%22+OR+agent&locale=en-us&$filter=category+eq+%27Documentation%27',
    sourceType: 'Microsoft Learn',
    defaultCategory: 'Copilot Studio',
    maxItemsPerFeed: 15,
  },
  {
    name: 'Microsoft Learn · M365 Copilot Docs',
    url: 'https://learn.microsoft.com/api/search/rss?search=%22Microsoft+365+Copilot%22+release+notes+OR+%22what%27s+new%22&locale=en-us&$filter=category+eq+%27Documentation%27',
    sourceType: 'Microsoft Learn',
    defaultCategory: 'Microsoft Learn Docs',
    maxItemsPerFeed: 15,
  },
  {
    name: 'Microsoft Learn · Power Platform & AI Builder Docs',
    url: 'https://learn.microsoft.com/api/search/rss?search=%22AI+Builder%22+OR+%22Power+Automate%22+Copilot+agent&locale=en-us&$filter=category+eq+%27Documentation%27',
    sourceType: 'Microsoft Learn',
    defaultCategory: 'Microsoft Learn Docs',
    keywordsFilter: AI_KEYWORDS,
    maxItemsPerFeed: 15,
  },
];

// ============================================================================
// HELPERS
// ============================================================================

function sha256Short(input: string): string {
  return createHash('sha256').update(input.trim().toLowerCase()).digest('hex').slice(0, 16);
}

function normalizeUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    u.hash = '';
    for (const param of ['WT.mc_id', 'utm_source', 'utm_medium', 'utm_campaign']) {
      u.searchParams.delete(param);
    }
    return u.toString();
  } catch {
    return rawUrl.trim();
  }
}

function stripHtmlAndClean(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#8217;|&#8216;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/gi, '–')
    .replace(/&hellip;|&#8230;/gi, '…')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\bSummarize this article for me\b/gi, ' ')
    .replace(/\bIn this article\b/gi, ' ')
    .replace(/\bThe post .* appeared first on .*\./gi, ' ')
    .replace(/([.!?])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesKeywords(text: string, keywords: readonly string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}(?:s|es|-\\w+)?\\b`, 'i').test(lower);
  });
}

/**
 * Extracts 2 crisp, clean, executive bullet points directly from the official
 * Microsoft RSS excerpt or Microsoft Learn article summary (100% key-free!).
 */
function buildCleanTwoBulletSummary(
  title: string,
  rawText: string,
  source: string,
  sourceType: FeedSourceConfig['sourceType']
): string[] {
  let cleaned = stripHtmlAndClean(rawText);
  // Strip repeated leading article title from Microsoft Learn RSS snippets
  const shortTitle = title.split(' - ')[0]?.trim() ?? '';
  if (shortTitle.length > 8 && cleaned.toLowerCase().startsWith(shortTitle.toLowerCase())) {
    cleaned = cleaned.slice(shortTitle.length).replace(/^[\s:–-]+/, '').trim();
  }

  const clampSentence = (input: string, maxLen = 185): string => {
    const s = input.replace(/^[•\-*]\s*/, '').trim();
    if (!s) return '';
    if (s.length <= maxLen) {
      return /[.!?…]$/.test(s) ? s : `${s}.`;
    }
    return `${s.slice(0, maxLen - 1).replace(/\s+\S*$/, '').trim()}…`;
  };

  if (!cleaned) {
    return [
      `Official ${sourceType.toLowerCase()} update published on ${source}: "${title}".`,
      'Open the official Microsoft article for full feature specifications, rollout timelines, and admin configuration steps.',
    ];
  }

  // Split into meaningful sentences
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length >= 25 &&
        s.toLowerCase() !== title.toLowerCase() &&
        !/^(read more|learn more|click here|in this article)/i.test(s)
    );

  if (sentences.length >= 2) {
    return [clampSentence(sentences[0]), clampSentence(sentences[1])];
  }

  if (sentences.length === 1) {
    const secondBullet =
      sourceType === 'Microsoft Learn'
        ? 'Official Microsoft Learn documentation covering implementation guidance, prerequisites, and governance.'
        : sourceType === 'Roadmap'
          ? 'Tracked on the official Microsoft 365 Roadmap with rollout phase and tenant availability details.'
          : `Published on ${source} with architectural guidance and rollout details.`;
    return [clampSentence(sentences[0]), secondBullet];
  }

  // Fallback for single-clause descriptions without punctuation
  if (cleaned.length > 160) {
    const cut = cleaned.indexOf(' ', 130);
    const splitAt = cut > 0 ? cut : 140;
    return [
      clampSentence(cleaned.slice(0, splitAt)),
      clampSentence(cleaned.slice(splitAt)),
    ];
  }

  return [
    clampSentence(cleaned),
    sourceType === 'Microsoft Learn'
      ? 'Updated in official Microsoft Learn documentation with configuration and admin details.'
      : `Official Microsoft announcement via ${source}.`,
  ];
}

// ============================================================================
// MAIN INGESTION PIPELINE
// ============================================================================

interface RawParsedCandidate {
  id: string;
  title: string;
  url: string;
  source: string;
  sourceType: FeedSourceConfig['sourceType'];
  category: UpdateCategory;
  publishedDate: Date;
  summary: string[];
}

async function fetchAllMicrosoftSources(): Promise<RawParsedCandidate[]> {
  const parser = new Parser({
    timeout: 15000,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
    },
  });

  const allParsed: RawParsedCandidate[] = [];

  for (const feedConfig of OFFICIAL_MICROSOFT_FEEDS) {
    try {
      console.log(`📡 Fetching: ${feedConfig.name}`);
      const feed = await parser.parseURL(feedConfig.url);
      const items = (feed.items ?? []).slice(0, feedConfig.maxItemsPerFeed ?? 25);
      let count = 0;

      for (const item of items) {
        const rawUrl = item.link?.trim();
        const rawTitle = item.title?.trim();
        if (!rawUrl || !rawTitle) continue;

        const cleanUrl = normalizeUrl(rawUrl);
        const cleanTitle = stripHtmlAndClean(rawTitle);

        const dateStr =
          item.isoDate ??
          item.pubDate ??
          ((item as Record<string, unknown>).updated as string | undefined);
        const publishedDate = dateStr ? new Date(dateStr) : null;
        if (!publishedDate || Number.isNaN(publishedDate.getTime())) continue;

        const rawBody = [
          item.contentSnippet ?? '',
          item.content ?? '',
          ((item as Record<string, unknown>).summary as string | undefined) ?? '',
          ((item as Record<string, unknown>).description as string | undefined) ?? '',
        ].join(' ');

        const combinedText = `${cleanTitle} ${stripHtmlAndClean(rawBody)}`;

        if (feedConfig.keywordsFilter && !matchesKeywords(combinedText, feedConfig.keywordsFilter)) {
          continue;
        }

        // Smart routing: if a blog/roadmap post specifically focuses on Copilot Studio, tag as 'Copilot Studio'
        let category: UpdateCategory = feedConfig.defaultCategory;
        if (
          feedConfig.detectCopilotStudio &&
          matchesKeywords(combinedText, COPILOT_STUDIO_KEYWORDS)
        ) {
          category = 'Copilot Studio';
        }

        allParsed.push({
          id: `ms_${sha256Short(cleanUrl)}`,
          title: cleanTitle,
          url: cleanUrl,
          source: feedConfig.name,
          sourceType: feedConfig.sourceType,
          category,
          publishedDate,
          summary: buildCleanTwoBulletSummary(
            cleanTitle,
            rawBody,
            feedConfig.name,
            feedConfig.sourceType
          ),
        });
        count++;
      }

      console.log(`   ↳ Parsed ${count} candidate item(s)`);
    } catch (error) {
      console.warn(
        `⚠️  Skipped "${feedConfig.name}":`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return allParsed;
}

async function main(): Promise<void> {
  const now = new Date();
  console.log('======================================================================');
  console.log('🚀 Copilot & Power Platform AI Radar — Official Microsoft Sync (Zero-Key)');
  console.log(`🕒 Timestamp: ${now.toISOString()}`);
  console.log('======================================================================');

  const rawCandidates = await fetchAllMicrosoftSources();

  // Deduplicate by canonical URL ID (and normalized lowercase title)
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const uniqueItems: RawParsedCandidate[] = [];

  // Sort newest first before deduplicating
  rawCandidates.sort((a, b) => b.publishedDate.getTime() - a.publishedDate.getTime());

  for (const item of rawCandidates) {
    const titleKey = item.title.toLowerCase();
    if (seenIds.has(item.id) || seenTitles.has(titleKey)) continue;
    seenIds.add(item.id);
    seenTitles.add(titleKey);
    uniqueItems.push(item);
  }

  // Filter strictly to last 14 days; if sparse (e.g., quiet holiday week < 6 items), widen cleanly to 30 days
  const cutoff14d = new Date(now.getTime() - PRIMARY_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  let selected = uniqueItems.filter((item) => item.publishedDate >= cutoff14d);
  let activeLookbackDays = PRIMARY_LOOKBACK_DAYS;

  if (selected.length < 6) {
    const cutoff30d = new Date(now.getTime() - FALLBACK_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
    selected = uniqueItems.filter((item) => item.publishedDate >= cutoff30d);
    activeLookbackDays = FALLBACK_LOOKBACK_DAYS;
  }

  const payload: RadarDataPayload = {
    lastRefreshedAt: now.toISOString(),
    lookbackDays: activeLookbackDays,
    itemsSynced: selected.length,
    updates: selected.map((item) => ({
      id: item.id,
      title: item.title,
      url: item.url,
      source: item.source,
      sourceType: item.sourceType,
      category: item.category,
      publishedAt: item.publishedDate.toISOString(),
      summary: item.summary,
    })),
  };

  await mkdir(dirname(OUTPUT_JSON_PATH), { recursive: true });
  await writeFile(OUTPUT_JSON_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8');

  console.log(`\n✅ Wrote ${payload.itemsSynced} official Microsoft update(s) (last ${activeLookbackDays} days) to:`);
  console.log(`   ${OUTPUT_JSON_PATH}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('❌ Sync failed:', error);
  process.exit(1);
});
