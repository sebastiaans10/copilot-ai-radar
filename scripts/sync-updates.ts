/**
 * Zero-Key Biweekly Microsoft AI & Documentation Sync (`scripts/sync-updates.ts`)
 * ----------------------------------------------------------------------------
 * 100% Free, Zero Service Accounts, Zero API Keys required!
 *
 * Aggregates high-signal official Microsoft updates from the last 14 days across:
 *   1. M365 Copilot:
 *      - Official Microsoft 365 Blog RSS (`microsoft.com/en-us/microsoft-365/blog/feed/`)
 *      - Official Microsoft 365 Copilot Tech Community Blog RSS (`interaction.style=blog`)
 *      - Official Microsoft 365 Roadmap RSS (full-feed scan for Copilot & Agents)
 *   2. Copilot Studio:
 *      - Official Microsoft Power Platform & Copilot Studio Release Planner JSON API
 *      - Official Tech Community & Power Platform Blog announcements on Copilot Studio
 *      - Official Microsoft Learn Copilot Studio documentation & What's New updates
 *   3. Power Platform AI:
 *      - Official Microsoft Power Platform Blog RSS
 *      - Official Microsoft Power Automate Blog RSS
 *      - Official Microsoft Power Apps Blog RSS
 *      (Strictly filtered for AI keywords: Copilot, AI Builder, Generative AI, Agent, Prompt, GPT, MCP)
 *   4. Microsoft Learn Docs:
 *      - Official Microsoft Learn Documentation & Release Notes RSS (`learn.microsoft.com/api/search/rss`)
 *        strictly scoped to official M365 Copilot, Copilot Studio, Power Automate, Power Apps, and AI Builder docs.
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
  detectCopilotStudio?: boolean;
  /** Applied AFTER date + keyword filtering so large feeds (like Roadmap) are never truncated early */
  maxMatchedItems?: number;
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
  'Agentic',
  'Autonomous',
  'Prompt',
  'GPT',
  'MCP',
  'Work IQ',
] as const;

const COPILOT_STUDIO_KEYWORDS = [
  'Copilot Studio',
  'Autonomous Agent',
  'Custom Engine Agent',
  'Declarative Agent',
  'Agent Flow',
  'Microsoft Copilot harness',
] as const;

/**
 * Allowed Microsoft Learn URL path prefixes so generic hub homepages or unrelated
 * products (like Partner Center or bare /graph/) are excluded.
 */
const ALLOWED_LEARN_PATH_PREFIXES = [
  '/en-us/microsoft-copilot-studio/',
  '/en-us/microsoft-365-copilot/',
  '/en-us/microsoft-365/copilot/',
  '/en-us/copilot/',
  '/en-us/power-automate/',
  '/en-us/power-apps/',
  '/en-us/power-platform/',
  '/en-us/ai-builder/',
] as const;

/**
 * 100% Public, Key-Free Official Microsoft RSS & Documentation Feeds
 */
const OFFICIAL_MICROSOFT_FEEDS: FeedSourceConfig[] = [
  // --- 1. Flagship Official Microsoft Blogs ---
  {
    name: 'Microsoft 365 Official Blog',
    url: 'https://www.microsoft.com/en-us/microsoft-365/blog/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxMatchedItems: 15,
  },
  {
    name: 'Microsoft 365 Copilot Blog (Tech Community)',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/Category?category.id=Microsoft365Copilot&interaction.style=blog',
    sourceType: 'Official Blog',
    defaultCategory: 'M365 Copilot',
    detectCopilotStudio: true,
    maxMatchedItems: 15,
  },
  {
    name: 'Microsoft Tech Community Official Blogs',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/Community?interaction.style=blog',
    sourceType: 'Official Blog',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: [
      'Microsoft 365 Copilot',
      'Copilot Studio',
      'Power Platform',
      'Power Automate',
      'Power Apps',
      'AI Builder',
    ],
    detectCopilotStudio: true,
    maxMatchedItems: 15,
  },
  {
    name: 'Microsoft Power Platform Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxMatchedItems: 15,
  },
  {
    name: 'Microsoft Power Automate Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-automate/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxMatchedItems: 12,
  },
  {
    name: 'Microsoft Power Apps Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-apps/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    detectCopilotStudio: true,
    maxMatchedItems: 12,
  },

  {
    name: 'Microsoft Dynamics 365 & Agentic AI Blog',
    url: 'https://www.microsoft.com/en-us/dynamics-365/blog/feed/',
    sourceType: 'Official Blog',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: ['Copilot Studio', 'Power Platform', 'Autonomous Agent', 'AI Builder'],
    detectCopilotStudio: true,
    maxMatchedItems: 10,
  },

  // --- 2. Official Microsoft 365 & Copilot Roadmap RSS (Full Feed Scan!) ---
  {
    name: 'Microsoft 365 Official Roadmap',
    url: 'https://www.microsoft.com/microsoft-365/RoadmapFeatureRSS',
    sourceType: 'Roadmap',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: ['Copilot', 'Copilot Studio', 'Agent'],
    detectCopilotStudio: true,
    maxMatchedItems: 20,
  },

  // --- 3. Official Microsoft Learn Documentation & "What's New" RSS ---
  {
    name: 'Microsoft Learn · Copilot Studio',
    url: 'https://learn.microsoft.com/api/search/rss?search=%22Copilot+Studio%22+%22what%27s+new%22+OR+agent+OR+MCP&locale=en-us&$filter=category+eq+%27Documentation%27',
    sourceType: 'Microsoft Learn',
    defaultCategory: 'Copilot Studio',
    maxMatchedItems: 12,
  },
  {
    name: 'Microsoft Learn · M365 Copilot Release Notes & Docs',
    url: 'https://learn.microsoft.com/api/search/rss?search=%22Microsoft+365+Copilot%22+%22release+notes%22+OR+%22what%27s+new%22+OR+agent&locale=en-us&$filter=category+eq+%27Documentation%27',
    sourceType: 'Microsoft Learn',
    defaultCategory: 'Microsoft Learn Docs',
    maxMatchedItems: 12,
  },
  {
    name: 'Microsoft Learn · Power Platform AI & AI Builder',
    url: 'https://learn.microsoft.com/api/search/rss?search=%22AI+Builder%22+OR+%22Power+Automate%22+Copilot+OR+%22Power+Apps%22+Copilot&locale=en-us&$filter=category+eq+%27Documentation%27',
    sourceType: 'Microsoft Learn',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_KEYWORDS,
    maxMatchedItems: 12,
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

function isAllowedOfficialUrl(urlStr: string, sourceType: FeedSourceConfig['sourceType']): boolean {
  try {
    const u = new URL(urlStr);

    // Exclude Tech Community user discussion forum threads (/m-p/ or /td-p/); allow blog articles (/ba-p/)
    if (u.hostname.includes('techcommunity.microsoft.com')) {
      if (u.pathname.includes('/m-p/') || u.pathname.includes('/td-p/')) {
        return false;
      }
    }

    // For Microsoft Learn, require specific product documentation subpages (exclude bare root landing pages)
    if (sourceType === 'Microsoft Learn' && u.hostname === 'learn.microsoft.com') {
      const path = u.pathname.toLowerCase();
      const matchedPrefix = ALLOWED_LEARN_PATH_PREFIXES.find((prefix) => path.startsWith(prefix));
      if (!matchedPrefix) return false;

      // Exclude bare root hub index (e.g. "/en-us/power-platform/" with nothing after it)
      const remainder = path.slice(matchedPrefix.length).replace(/\/+$/, '');
      if (!remainder || remainder === 'index') return false;
    }

    return true;
  } catch {
    return false;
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
    // Strip standard Microsoft Learn boilerplate callout banners
    .replace(
      /\bNote\s+This article describes features used in agents or agent flows powered by the standard harness\.?/gi,
      ' '
    )
    .replace(/\b(?:Note|Important|Tip)\s+(?=[A-Z])/g, '')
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
 * Extracts 2 distinct, clean, executive bullet points from official Microsoft RSS/Learn text.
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

  const defaultSecondBullet =
    sourceType === 'Microsoft Learn'
      ? 'Official Microsoft Learn documentation with configuration steps, prerequisites, and governance details.'
      : sourceType === 'Roadmap'
        ? 'Tracked on the official Microsoft Roadmap with rollout phase, target availability, and tenant impact.'
        : `Official Microsoft announcement published via ${source}.`;

  if (!cleaned) {
    return [
      `Official ${sourceType.toLowerCase()} update on ${source}: "${title}".`,
      defaultSecondBullet,
    ];
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length >= 25 &&
        s.toLowerCase() !== title.toLowerCase() &&
        !/^(read more|learn more|click here|in this article)/i.test(s)
    );

  if (sentences.length >= 2 && sentences[0] !== sentences[1]) {
    return [clampSentence(sentences[0]), clampSentence(sentences[1])];
  }

  if (sentences.length >= 1) {
    return [clampSentence(sentences[0]), defaultSecondBullet];
  }

  return [clampSentence(cleaned), defaultSecondBullet];
}

// ============================================================================
// SOURCE 1: OFFICIAL RSS & LEARN FEEDS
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

async function fetchRssAndLearnSources(cutoffDate: Date): Promise<RawParsedCandidate[]> {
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
      const maxMatches = feedConfig.maxMatchedItems ?? 20;
      let matchedInFeed = 0;

      // Scan ALL items in the feed so high-volume feeds (like M365 Roadmap) never miss Copilot items
      for (const item of feed.items ?? []) {
        if (matchedInFeed >= maxMatches) break;

        const rawUrl = item.link?.trim();
        const rawTitle = item.title?.trim();
        if (!rawUrl || !rawTitle) continue;

        const cleanUrl = normalizeUrl(rawUrl);
        if (!isAllowedOfficialUrl(cleanUrl, feedConfig.sourceType)) continue;

        const dateStr =
          item.isoDate ??
          item.pubDate ??
          ((item as Record<string, unknown>).updated as string | undefined);
        const publishedDate = dateStr ? new Date(dateStr) : null;
        if (!publishedDate || Number.isNaN(publishedDate.getTime())) continue;
        if (publishedDate < cutoffDate) continue;

        const cleanTitle = stripHtmlAndClean(rawTitle);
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
        matchedInFeed++;
      }

      console.log(`   ↳ Matched ${matchedInFeed} recent item(s) within lookback window`);
    } catch (error) {
      console.warn(
        `⚠️  Skipped "${feedConfig.name}":`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return allParsed;
}

// ============================================================================
// MAIN ORCHESTRATOR
// ============================================================================

async function runForLookback(lookbackDays: number, now: Date): Promise<RawParsedCandidate[]> {
  const cutoffDate = new Date(now.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  const rssItems = await fetchRssAndLearnSources(cutoffDate);

  const combined = [...rssItems].sort(
    (a, b) => b.publishedDate.getTime() - a.publishedDate.getTime()
  );

  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: RawParsedCandidate[] = [];

  for (const item of combined) {
    const titleKey = item.title.toLowerCase();
    if (seenIds.has(item.id) || seenTitles.has(titleKey)) continue;
    seenIds.add(item.id);
    seenTitles.add(titleKey);
    unique.push(item);
  }

  return unique;
}

async function main(): Promise<void> {
  const now = new Date();
  console.log('======================================================================');
  console.log('🚀 Copilot & Power Platform AI Radar — Official Microsoft Sync (Zero-Key)');
  console.log(`🕒 Timestamp: ${now.toISOString()}`);
  console.log('======================================================================');

  let activeLookbackDays = PRIMARY_LOOKBACK_DAYS;
  let selected = await runForLookback(PRIMARY_LOOKBACK_DAYS, now);

  if (selected.length < 8) {
    console.log('\nℹ️  Fewer than 8 items in 14-day window; expanding lookback to 30 days…');
    activeLookbackDays = FALLBACK_LOOKBACK_DAYS;
    selected = await runForLookback(FALLBACK_LOOKBACK_DAYS, now);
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

  // Print category breakdown for quick verification
  const breakdown: Record<UpdateCategory, number> = {
    'M365 Copilot': 0,
    'Copilot Studio': 0,
    'Power Platform AI': 0,
    'Microsoft Learn Docs': 0,
  };
  for (const u of payload.updates) {
    breakdown[u.category]++;
  }

  console.log('\n📊 Category Breakdown:');
  for (const [cat, count] of Object.entries(breakdown)) {
    console.log(`   • ${cat}: ${count}`);
  }
  console.log(`\n✅ Wrote ${payload.itemsSynced} official Microsoft update(s) (last ${activeLookbackDays} days) to:`);
  console.log(`   ${OUTPUT_JSON_PATH}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('❌ Sync failed:', error);
  process.exit(1);
});
