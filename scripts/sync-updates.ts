/**
 * Strict 14-Day Microsoft Roadmap & Official Announcement Sync (`scripts/sync-updates.ts`)
 * ----------------------------------------------------------------------------
 * 100% Free, Zero Service Accounts, Zero API Keys required!
 *
 * Looks back STRICTLY 14 days from the exact moment the script runs (`[now - 14d, now]`):
 *   1. Official Unified Microsoft Roadmap API (`releasecommunications/api/v1/m365`)
 *      Covers M365 Copilot, Microsoft Agent 365, Microsoft Copilot Studio,
 *      Power Automate, Power Apps, Power Pages, Dataverse & Power Platform Governance:
 *        - "New on Roadmap": `created` strictly within `[now - 14d, now]`
 *        - "Rolling out" / "Launched": `modified` strictly within `[now - 14d, now]`
 *          AND `status` is `'Rolling out'` or `'Launched'` with a current/upcoming release month.
 *   2. Official Microsoft Blog RSS Feeds + Direct HTML Page Card Scanners
 *      Always scans ALL pre-configured Microsoft & Tech Community blog feeds and pages,
 *      including:
 *        - https://www.microsoft.com/en-us/power-platform/blog/it-professionals/
 *        - https://www.microsoft.com/en-us/copilot/blog/copilot-studio/
 *        - https://www.microsoft.com/en-us/copilot/blog/copilot-studio/search/?s=&sort-by=newest-oldest
 *        - https://techcommunity.microsoft.com/category/microsoft-copilot/blog/microsoft-copilot-blog
 *        - https://www.microsoft.com/en-us/copilot/blog/
 *      Strictly includes ONLY posts published within `[now - 14d, now]`.
 */

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Parser from 'rss-parser';

export type UpdateCategory = 'M365 Copilot' | 'Copilot Studio' | 'Power Platform';

export type UpdateBadgeType =
  | 'New on Roadmap'
  | 'Rolling out'
  | 'Launched'
  | 'Official Blog';

export interface StoredRadarItem {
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
  publishedAt: string; // ISO-8601 timestamp (strictly within [windowStart, windowEnd])
  summary: string[]; // 2 concise bullet points
}

export interface RadarDataPayload {
  lastRefreshedAt: string;
  windowStartAt: string;
  windowEndAt: string;
  lookbackDays: number;
  itemsSynced: number;
  updates: StoredRadarItem[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUTPUT_JSON_PATH = resolve(__dirname, '../public/data/radar-data.json');

// STRICT 14-day rolling window from exact run timestamp (no 30-day fallback)
const STRICT_LOOKBACK_DAYS = 14;

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const AI_AND_COPILOT_KEYWORDS = [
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
  'Customer conversation harness',
] as const;

// ============================================================================
// HELPERS
// ============================================================================

function sha256Short(input: string): string {
  return createHash('sha256').update(input.trim().toLowerCase()).digest('hex').slice(0, 16);
}

function parseUtcDate(raw: string | undefined | null): Date | null {
  if (!raw) return null;
  const trimmed = raw
    .trim()
    // Handle Tech Community human title format: "November 20, 2026 at 10:40 AM"
    .replace(/\s+at\s+/i, ' ');
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(trimmed)
    ? `${trimmed}Z`
    : trimmed;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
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

/**
 * Canonical deduplication key so Tech Community `/t5/.../ba-p/4574229` and
 * `/blog/.../4574229` resolve to the exact same post.
 */
function canonicalPostKey(urlStr: string): string {
  const normalized = normalizeUrl(urlStr).toLowerCase().replace(/\/+$/, '');
  if (normalized.includes('techcommunity.microsoft.com')) {
    const tcIdMatch = normalized.match(/\/(\d{6,})$/);
    if (tcIdMatch) {
      return `tc_${tcIdMatch[1]}`;
    }
  }
  return normalized;
}

function stripHtmlAndClean(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '. ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;|&#8217;|&#8216;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/gi, '–')
    .replace(/&hellip;|&#8230;/gi, '…')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\bCustomer benefit[\s.:–-]*/gi, 'Customer benefit: ')
    .replace(/\bThe post .* appeared first on .*\./gi, ' ')
    .replace(/\.\s*\./g, '.')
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

function clampSentence(input: string, maxLen = 195): string {
  const s = input.replace(/^[•\-*]\s*/, '').trim();
  if (!s) return '';
  if (s.length <= maxLen) {
    return /[.!?…]$/.test(s) ? s : `${s}.`;
  }
  return `${s.slice(0, maxLen - 1).replace(/\s+\S*$/, '').trim()}…`;
}

function extractTwoBullets(
  rawDescription: string,
  fallbackSecondBullet: string
): string[] {
  const cleaned = stripHtmlAndClean(rawDescription);
  if (!cleaned) {
    return ['Official Microsoft release update.', fallbackSecondBullet];
  }

  const benefitSplit = cleaned.split(/Customer benefit:\s*/i);
  if (
    benefitSplit.length >= 2 &&
    benefitSplit[0]!.trim().length >= 20 &&
    benefitSplit[1]!.trim().length >= 20
  ) {
    const firstSentence =
      benefitSplit[0]!.trim().split(/(?<=[.!?])\s+/)[0] ?? benefitSplit[0]!.trim();
    const benefitSentence =
      benefitSplit[1]!.trim().split(/(?<=[.!?])\s+/)[0] ?? benefitSplit[1]!.trim();
    return [clampSentence(firstSentence), clampSentence(`Impact: ${benefitSentence}`)];
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 22);

  if (sentences.length >= 2 && sentences[0] !== sentences[1]) {
    return [clampSentence(sentences[0]!), clampSentence(sentences[1]!)];
  }

  if (sentences.length === 1) {
    return [clampSentence(sentences[0]!), fallbackSecondBullet];
  }

  return [clampSentence(cleaned), fallbackSecondBullet];
}

// ============================================================================
// SOURCE 1: OFFICIAL UNIFIED MICROSOFT ROADMAP API (`v1/m365`)
// ============================================================================

interface RoadmapApiTag {
  tagName?: string;
}

interface RoadmapApiItem {
  id: number | string;
  title?: string;
  description?: string;
  moreInfoLink?: string | null;
  publicDisclosureAvailabilityDate?: string | null;
  publicPreviewDate?: string | null;
  created?: string;
  modified?: string;
  status?: string;
  tagsContainer?: {
    products?: RoadmapApiTag[];
    releasePhase?: RoadmapApiTag[];
  };
}

/**
 * Exact 6 Official Microsoft Roadmap Product Filters:
 * https://www.microsoft.com/en-us/microsoft-365/roadmap?filters=%5B%22Microsoft+Copilot+%28Microsoft+365%29%22%2C%22Microsoft+Copilot+Studio%22%2C%22Microsoft+Power+Platform+governance+and+administration%22%2C%22Power+Apps%22%2C%22Power+Automate%22%2C%22Power+Pages%22%5D
 */
const SELECTED_ROADMAP_PRODUCTS = [
  'Microsoft Copilot Studio',
  'Microsoft Power Platform governance and administration',
  'Power Apps',
  'Power Automate',
  'Power Pages',
  'Microsoft Copilot (Microsoft 365)',
] as const;

const SELECTED_ROADMAP_PRODUCT_SET = new Set<string>(SELECTED_ROADMAP_PRODUCTS);

const POWER_PLATFORM_ROADMAP_PRODUCTS = new Set<string>([
  'Microsoft Power Platform governance and administration',
  'Power Apps',
  'Power Automate',
  'Power Pages',
]);

function classifyRoadmapItem(
  productTags: string[]
): { category: UpdateCategory; matchedProduct: string } | null {
  const matchedProducts = SELECTED_ROADMAP_PRODUCTS.filter((p) => productTags.includes(p));
  if (matchedProducts.length === 0) {
    return null;
  }

  if (matchedProducts.includes('Microsoft Copilot Studio')) {
    return {
      category: 'Copilot Studio',
      matchedProduct: 'Microsoft Copilot Studio',
    };
  }

  const ppMatch = matchedProducts.find((p) => POWER_PLATFORM_ROADMAP_PRODUCTS.has(p));
  if (ppMatch) {
    return {
      category: 'Power Platform',
      matchedProduct: ppMatch,
    };
  }

  return {
    category: 'M365 Copilot',
    matchedProduct: 'Microsoft Copilot (Microsoft 365)',
  };
}

function isCurrentOrUpcomingReleaseMonth(
  availabilityStr: string | null | undefined,
  referenceDate: Date
): boolean {
  if (!availabilityStr) return true;
  const match = availabilityStr.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+CY(\d{4})\b/i
  );
  if (!match) return true;
  const monthNames = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  const monthIndex = monthNames.indexOf(match[1]!.toLowerCase());
  const year = Number(match[2]);
  if (monthIndex < 0 || Number.isNaN(year)) return true;

  const endOfReleaseMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59));
  const fortyFiveDaysAgo = new Date(referenceDate.getTime() - 45 * 24 * 60 * 60 * 1000);
  return endOfReleaseMonth >= fortyFiveDaysAgo;
}

function formatAvailability(
  previewDate?: string | null,
  gaDate?: string | null
): string | undefined {
  const parts: string[] = [];
  if (previewDate?.trim()) parts.push(`Preview: ${previewDate.trim()}`);
  if (gaDate?.trim()) parts.push(`GA: ${gaDate.trim()}`);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

async function fetchUnifiedRoadmapUpdates(
  windowStart: Date,
  windowEnd: Date
): Promise<StoredRadarItem[]> {
  const endpoint = 'https://www.microsoft.com/releasecommunications/api/v1/m365';
  console.log('📡 Fetching Official Unified Microsoft Roadmap API (`releasecommunications/api/v1/m365`)…');

  const response = await fetch(endpoint, {
    headers: {
      Accept: 'application/json',
      'User-Agent': BROWSER_USER_AGENT,
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} querying Microsoft Roadmap API`);
  }

  const allItems = (await response.json()) as RoadmapApiItem[];
  const collected: StoredRadarItem[] = [];
  let newCount = 0;
  let rolloutOrLaunchedCount = 0;

  for (const item of allItems) {
    const idStr = String(item.id ?? '').trim();
    const rawTitle = item.title?.trim() ?? '';
    const rawDesc = item.description ?? '';
    if (!idStr || !rawTitle) continue;

    const productTags = (item.tagsContainer?.products ?? [])
      .map((p) => p.tagName?.trim() ?? '')
      .filter((p) => SELECTED_ROADMAP_PRODUCT_SET.has(p));

    const classification = classifyRoadmapItem(productTags);
    if (!classification) continue;
    const { category, matchedProduct } = classification;

    const createdDate = parseUtcDate(item.created);
    const modifiedDate = parseUtcDate(item.modified);
    const status = (item.status ?? 'In development').trim();

    const isNewlyAddedInWindow =
      createdDate !== null && createdDate >= windowStart && createdDate <= windowEnd;

    const isNewlyRollingOutOrLaunchedInWindow =
      !isNewlyAddedInWindow &&
      modifiedDate !== null &&
      modifiedDate >= windowStart &&
      modifiedDate <= windowEnd &&
      (status === 'Rolling out' || status === 'Launched') &&
      isCurrentOrUpcomingReleaseMonth(
        item.publicDisclosureAvailabilityDate ?? item.publicPreviewDate,
        windowEnd
      );

    if (!isNewlyAddedInWindow && !isNewlyRollingOutOrLaunchedInWindow) {
      continue;
    }

    const effectiveDate = isNewlyAddedInWindow ? createdDate! : modifiedDate!;
    let badgeType: UpdateBadgeType;
    if (isNewlyAddedInWindow) {
      badgeType =
        status === 'Launched'
          ? 'Launched'
          : status === 'Rolling out'
            ? 'Rolling out'
            : 'New on Roadmap';
      newCount++;
    } else {
      badgeType = status === 'Launched' ? 'Launched' : 'Rolling out';
      rolloutOrLaunchedCount++;
    }

    const availability = formatAvailability(
      item.publicPreviewDate,
      item.publicDisclosureAvailabilityDate
    );

    const fallbackBullet = availability
      ? `Roadmap #${idStr} (${status}) — Target rollout: ${availability}.`
      : `Roadmap #${idStr} — Current Microsoft Roadmap status: ${status}.`;

    collected.push({
      id: `roadmap_${idStr}`,
      roadmapId: idStr,
      title: stripHtmlAndClean(rawTitle),
      url: `https://www.microsoft.com/en-us/microsoft-365/roadmap?id=${encodeURIComponent(idStr)}`,
      ...(item.moreInfoLink?.trim() ? { moreInfoUrl: normalizeUrl(item.moreInfoLink) } : {}),
      source: `Microsoft Roadmap · ${matchedProduct}`,
      badgeType,
      roadmapStatus: status,
      ...(availability ? { availability } : {}),
      category,
      publishedAt: effectiveDate.toISOString(),
      summary: extractTwoBullets(rawDesc, fallbackBullet),
    });
  }

  console.log(
    `   ↳ Matched ${collected.length} strict 14-day Roadmap item(s) (${newCount} newly added, ${rolloutOrLaunchedCount} newly rolling out/launched)`
  );
  return collected;
}

// ============================================================================
// SOURCE 2A: OFFICIAL MICROSOFT BLOG RSS FEEDS (STRICT 14 DAYS)
// ============================================================================

interface BlogRssConfig {
  name: string;
  url: string;
  defaultCategory: UpdateCategory;
  /** Omit to include ALL recent posts from dedicated Copilot / Copilot Studio feeds */
  keywordsFilter?: readonly string[];
}

const OFFICIAL_BLOG_RSS_FEEDS: BlogRssConfig[] = [
  // Dedicated Copilot & Copilot Studio RSS feeds (all posts relevant — no keyword filter needed!)
  {
    name: 'Microsoft Copilot Blog (Tech Community)',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/board?board.id=microsoft-copilot-blog',
    defaultCategory: 'M365 Copilot',
  },
  {
    name: 'Microsoft Copilot Studio Blog (Tech Community)',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/board?board.id=copilot-studio-blog',
    defaultCategory: 'Copilot Studio',
  },
  {
    name: 'Microsoft Copilot Official Blog',
    url: 'https://www.microsoft.com/en-us/copilot/blog/feed/',
    defaultCategory: 'M365 Copilot',
  },
  {
    name: 'Microsoft Copilot Studio Blog',
    url: 'https://www.microsoft.com/en-us/copilot/blog/copilot-studio/feed/',
    defaultCategory: 'Copilot Studio',
  },
  {
    name: 'Microsoft Copilot Studio Blog (Newest)',
    url: 'https://www.microsoft.com/en-us/copilot/blog/copilot-studio/search/feed/rss2/?sort-by=newest-oldest',
    defaultCategory: 'Copilot Studio',
  },
  {
    name: 'Microsoft 365 Copilot Blog (Tech Community)',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/Category?category.id=Microsoft365Copilot&interaction.style=blog',
    defaultCategory: 'M365 Copilot',
  },

  // Broader Microsoft product blogs (filtered for AI / Copilot / Agents / Governance)
  {
    name: 'Microsoft 365 Official Blog',
    url: 'https://www.microsoft.com/en-us/microsoft-365/blog/feed/',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Power Platform Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/feed/',
    defaultCategory: 'Power Platform',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Power Automate Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-automate/feed/',
    defaultCategory: 'Power Platform',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Power Apps Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-apps/feed/',
    defaultCategory: 'Power Platform',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Dynamics 365 & Power Platform Blog',
    url: 'https://www.microsoft.com/en-us/dynamics-365/blog/feed/',
    defaultCategory: 'Power Platform',
    keywordsFilter: ['Copilot Studio', 'Power Platform', 'Autonomous Agent', 'AI Builder'],
  },
];

async function fetchStrictRecentBlogRss(
  windowStart: Date,
  windowEnd: Date
): Promise<StoredRadarItem[]> {
  const parser = new Parser({
    timeout: 15000,
    headers: {
      'User-Agent': BROWSER_USER_AGENT,
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
    },
  });

  const collected: StoredRadarItem[] = [];

  for (const blog of OFFICIAL_BLOG_RSS_FEEDS) {
    try {
      console.log(`📡 Fetching Blog RSS: ${blog.name}`);
      const feed = await parser.parseURL(blog.url);
      let matched = 0;

      for (const item of feed.items ?? []) {
        const rawUrl = item.link?.trim();
        const rawTitle = item.title?.trim();
        if (!rawUrl || !rawTitle) continue;
        if (rawUrl.includes('/m-p/') || rawUrl.includes('/td-p/')) continue;

        const pubDate = parseUtcDate(item.isoDate ?? item.pubDate);
        if (!pubDate || pubDate < windowStart || pubDate > windowEnd) continue;

        const cleanTitle = stripHtmlAndClean(rawTitle);
        const rawBody = [
          item.contentSnippet ?? '',
          item.content ?? '',
          ((item as Record<string, unknown>).description as string | undefined) ?? '',
        ].join(' ');

        const combined = `${cleanTitle} ${stripHtmlAndClean(rawBody)}`;
        if (blog.keywordsFilter && !matchesKeywords(combined, blog.keywordsFilter)) {
          continue;
        }

        const category: UpdateCategory =
          blog.defaultCategory === 'Copilot Studio' ||
          matchesKeywords(combined, COPILOT_STUDIO_KEYWORDS)
            ? 'Copilot Studio'
            : blog.defaultCategory;

        const cleanUrl = normalizeUrl(rawUrl);

        collected.push({
          id: `blog_${sha256Short(canonicalPostKey(cleanUrl))}`,
          title: cleanTitle,
          url: cleanUrl,
          source: blog.name,
          badgeType: 'Official Blog',
          category,
          publishedAt: pubDate.toISOString(),
          summary: extractTwoBullets(
            rawBody,
            `Official announcement published on ${blog.name}.`
          ),
        });
        matched++;
      }

      console.log(`   ↳ Matched ${matched} RSS post(s) strictly within 14-day window`);
    } catch (error) {
      console.warn(
        `⚠️  Skipped RSS "${blog.name}":`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return collected;
}

// ============================================================================
// SOURCE 2B: DIRECT HTML PAGE CARD SCANNERS FOR USER-SPECIFIED BLOG URLS
// ============================================================================

interface DirectBlogPageConfig {
  name: string;
  url: string;
  defaultCategory: UpdateCategory;
  parserType: 'microsoft-card-block' | 'techcommunity-aurora';
}

/**
 * Explicitly scans all 5 user-requested blog hub URLs directly via HTML card parsing
 * so even featured, cross-posted, or category-filtered articles not yet mirrored in
 * standard `/feed/` endpoints are guaranteed to be captured within the 14-day window.
 */
const DIRECT_BLOG_PAGES: DirectBlogPageConfig[] = [
  {
    name: 'Power Platform IT Professionals Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/it-professionals/',
    defaultCategory: 'Power Platform',
    parserType: 'microsoft-card-block',
  },
  {
    name: 'Microsoft Copilot Studio Blog',
    url: 'https://www.microsoft.com/en-us/copilot/blog/copilot-studio/',
    defaultCategory: 'Copilot Studio',
    parserType: 'microsoft-card-block',
  },
  {
    name: 'Microsoft Copilot Studio Blog (Newest)',
    url: 'https://www.microsoft.com/en-us/copilot/blog/copilot-studio/search/?s=&sort-by=newest-oldest',
    defaultCategory: 'Copilot Studio',
    parserType: 'microsoft-card-block',
  },
  {
    name: 'Microsoft Copilot Blog (Tech Community)',
    url: 'https://techcommunity.microsoft.com/category/microsoft-copilot/blog/microsoft-copilot-blog',
    defaultCategory: 'M365 Copilot',
    parserType: 'techcommunity-aurora',
  },
  {
    name: 'Microsoft Copilot Official Blog',
    url: 'https://www.microsoft.com/en-us/copilot/blog/',
    defaultCategory: 'M365 Copilot',
    parserType: 'microsoft-card-block',
  },
];

function parseMicrosoftBlogInABoxCards(
  html: string,
  page: DirectBlogPageConfig,
  windowStart: Date,
  windowEnd: Date
): StoredRadarItem[] {
  const results: StoredRadarItem[] = [];
  const blocks = html.split(/<div\s+class=["'][^"']*card-block__content[^"']*["'][^>]*>/i).slice(1);

  for (const rawBlock of blocks) {
    const block = rawBlock.slice(0, 3500);
    const datetimeRaw = block.match(/<time[^>]+datetime=["']([^"']+)["']/i)?.[1];
    const pubDate = parseUtcDate(datetimeRaw);
    if (!pubDate || pubDate < windowStart || pubDate > windowEnd) continue;

    const titleAnchor = block.match(
      /<h[234][^>]*class=["'][^"']*card-block__title[^"']*["'][^>]*>[\s\S]*?<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i
    );
    if (!titleAnchor) continue;

    const cleanUrl = normalizeUrl(titleAnchor[1]!);
    const cleanTitle = stripHtmlAndClean(titleAnchor[2]!);
    if (!cleanUrl || !cleanTitle) continue;

    const excerptRaw =
      block.match(/<div[^>]*class=["'][^"']*card-block__excerpt[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] ??
      '';

    const combined = `${cleanTitle} ${stripHtmlAndClean(excerptRaw)}`;
    const category: UpdateCategory =
      page.defaultCategory === 'Copilot Studio' ||
      matchesKeywords(combined, COPILOT_STUDIO_KEYWORDS)
        ? 'Copilot Studio'
        : page.defaultCategory;

    results.push({
      id: `blog_${sha256Short(canonicalPostKey(cleanUrl))}`,
      title: cleanTitle,
      url: cleanUrl,
      source: page.name,
      badgeType: 'Official Blog',
      category,
      publishedAt: pubDate.toISOString(),
      summary: extractTwoBullets(
        excerptRaw,
        `Official Microsoft blog article published on ${page.name}.`
      ),
    });
  }

  return results;
}

function parseTechCommunityAuroraCards(
  html: string,
  page: DirectBlogPageConfig,
  windowStart: Date,
  windowEnd: Date
): StoredRadarItem[] {
  const results: StoredRadarItem[] = [];
  // Matches `<a ... data-testid="MessageLink" ... aria-label="<title>" href="/blog/...">...<span title="November 20, 2026 at 10:40 AM">`
  const cardRegex =
    /<a[^>]*data-testid=["']MessageLink["'][^>]*aria-label=["']([^"']+)["'][^>]*href=["']([^"']+)["'][^>]*>[\s\S]{0,400}?<span[^>]*title=["']([^"']+)["']/gi;

  for (const match of html.matchAll(cardRegex)) {
    const rawTitle = match[1];
    const rawHref = match[2];
    const rawDateTitle = match[3];
    if (!rawTitle || !rawHref || !rawDateTitle) continue;

    const pubDate = parseUtcDate(rawDateTitle);
    if (!pubDate || pubDate < windowStart || pubDate > windowEnd) continue;

    const fullUrl = rawHref.startsWith('http')
      ? rawHref
      : `https://techcommunity.microsoft.com${rawHref}`;
    const cleanUrl = normalizeUrl(fullUrl);
    const cleanTitle = stripHtmlAndClean(rawTitle);

    const category: UpdateCategory = matchesKeywords(cleanTitle, COPILOT_STUDIO_KEYWORDS)
      ? 'Copilot Studio'
      : page.defaultCategory;

    results.push({
      id: `blog_${sha256Short(canonicalPostKey(cleanUrl))}`,
      title: cleanTitle,
      url: cleanUrl,
      source: page.name,
      badgeType: 'Official Blog',
      category,
      publishedAt: pubDate.toISOString(),
      summary: [
        clampSentence(`Published on ${page.name}: "${cleanTitle}"`),
        'Open the official Microsoft Tech Community article for full release notes, demos, and rollout details.',
      ],
    });
  }

  return results;
}

async function fetchDirectBlogPages(
  windowStart: Date,
  windowEnd: Date
): Promise<StoredRadarItem[]> {
  const collected: StoredRadarItem[] = [];

  for (const page of DIRECT_BLOG_PAGES) {
    try {
      console.log(`🌐 Scanning Blog Page: ${page.name} (${page.url})`);
      const response = await fetch(page.url, {
        headers: {
          'User-Agent': BROWSER_USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        redirect: 'follow',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const html = await response.text();
      const matched =
        page.parserType === 'microsoft-card-block'
          ? parseMicrosoftBlogInABoxCards(html, page, windowStart, windowEnd)
          : parseTechCommunityAuroraCards(html, page, windowStart, windowEnd);

      console.log(`   ↳ Matched ${matched.length} page card(s) strictly within 14-day window`);
      collected.push(...matched);
    } catch (error) {
      console.warn(
        `⚠️  Skipped Blog Page "${page.name}":`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return collected;
}

// ============================================================================
// MAIN ORCHESTRATOR
// ============================================================================

async function main(): Promise<void> {
  const windowEnd = new Date();
  const windowStart = new Date(
    windowEnd.getTime() - STRICT_LOOKBACK_DAYS * 24 * 60 * 60 * 1000
  );

  console.log('======================================================================');
  console.log('🚀 Copilot & Power Platform AI Radar — Strict 14-Day Roadmap & Blog Sync');
  console.log(`📅 Exact 14-day window: ${windowStart.toISOString()} -> ${windowEnd.toISOString()}`);
  console.log('======================================================================');

  const [roadmapItems, rssBlogItems, pageBlogItems] = await Promise.all([
    fetchUnifiedRoadmapUpdates(windowStart, windowEnd),
    fetchStrictRecentBlogRss(windowStart, windowEnd),
    fetchDirectBlogPages(windowStart, windowEnd),
  ]);

  // Put RSS blog items before HTML page card items so richer RSS body excerpts win during deduplication,
  // then sort the final deduplicated array newest-first!
  const seenKeys = new Set<string>();
  const seenTitles = new Set<string>();
  const uniqueUpdates: StoredRadarItem[] = [];

  for (const item of [...roadmapItems, ...rssBlogItems, ...pageBlogItems]) {
    const urlKey = canonicalPostKey(item.url);
    const titleKey = item.title.toLowerCase();
    if (seenKeys.has(item.id) || seenKeys.has(urlKey) || seenTitles.has(titleKey)) {
      continue;
    }
    seenKeys.add(item.id);
    seenKeys.add(urlKey);
    seenTitles.add(titleKey);
    uniqueUpdates.push(item);
  }

  uniqueUpdates.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  const payload: RadarDataPayload = {
    lastRefreshedAt: windowEnd.toISOString(),
    windowStartAt: windowStart.toISOString(),
    windowEndAt: windowEnd.toISOString(),
    lookbackDays: STRICT_LOOKBACK_DAYS,
    itemsSynced: uniqueUpdates.length,
    updates: uniqueUpdates,
  };

  await mkdir(dirname(OUTPUT_JSON_PATH), { recursive: true });
  await writeFile(OUTPUT_JSON_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8');

  const byCategory: Record<UpdateCategory, number> = {
    'M365 Copilot': 0,
    'Copilot Studio': 0,
    'Power Platform': 0,
  };
  const byBadge: Record<UpdateBadgeType, number> = {
    'New on Roadmap': 0,
    'Rolling out': 0,
    Launched: 0,
    'Official Blog': 0,
  };

  for (const u of uniqueUpdates) {
    byCategory[u.category]++;
    byBadge[u.badgeType]++;
  }

  console.log('\n📊 Category Breakdown (Strict 14 Days):');
  for (const [k, v] of Object.entries(byCategory)) console.log(`   • ${k}: ${v}`);

  console.log('\n🏷️  Update Type Breakdown:');
  for (const [k, v] of Object.entries(byBadge)) console.log(`   • ${k}: ${v}`);

  console.log(`\n✅ Wrote ${payload.itemsSynced} strict 14-day update(s) to ${OUTPUT_JSON_PATH}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('❌ Sync failed:', error);
  process.exit(1);
});
