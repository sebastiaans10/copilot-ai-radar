/**
 * Strict 14-Day Microsoft Roadmap & Official Announcement Sync (`scripts/sync-updates.ts`)
 * ----------------------------------------------------------------------------
 * 100% Free, Zero Service Accounts, Zero API Keys required!
 *
 * Looks back STRICTLY 14 days from the exact moment the script runs (`[now - 14d, now]`):
 *   1. Official Unified Microsoft Roadmap API (`releasecommunications/api/v1/m365`)
 *      Covers Microsoft 365 Copilot, Microsoft Agent 365, Microsoft Copilot Studio,
 *      Power Automate, Power Apps, Power Pages, Dataverse & Power Platform Governance:
 *        - "New on Roadmap": `created` is strictly within `[now - 14d, now]`
 *        - "Rolling out" / "Launched": `modified` is strictly within `[now - 14d, now]`
 *          AND `status` is `'Rolling out'` or `'Launched'` (old `In development` items
 *          that merely had a target date delayed are strictly excluded!).
 *   2. Official Microsoft Announcement Blogs (RSS)
 *      Includes ONLY newly published official blog posts whose `pubDate` is strictly
 *      within `[now - 14d, now]` (generic Microsoft Learn reference manuals are excluded).
 */

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Parser from 'rss-parser';

export type UpdateCategory = 'M365 Copilot' | 'Copilot Studio' | 'Power Platform AI';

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
  roadmapStatus?: string; // e.g., "In development" | "Rolling out" | "Launched"
  availability?: string; // e.g., "Preview: Dec CY2026 · GA: Mar CY2027"
  category: UpdateCategory;
  publishedAt: string; // ISO-8601 timestamp (within strict [windowStart, windowEnd])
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

// STRICT 14-day rolling window from the exact run timestamp (no 30-day fallback!)
const STRICT_LOOKBACK_DAYS = 14;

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
] as const;

// ============================================================================
// HELPERS
// ============================================================================

function sha256Short(input: string): string {
  return createHash('sha256').update(input.trim().toLowerCase()).digest('hex').slice(0, 16);
}

function parseUtcDate(raw: string | undefined | null): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  // `v1/m365` returns timestamps like "2026-11-26T00:16:54" without trailing Z (UTC)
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
    .replace(/&#39;|&apos;|&#8217;|&#8216;/gi, "'")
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

  // Check if Roadmap description has an explicit "Customer benefit:" section
  const benefitSplit = cleaned.split(/Customer benefit:\s*/i);
  if (benefitSplit.length >= 2 && benefitSplit[0]!.trim().length >= 20 && benefitSplit[1]!.trim().length >= 20) {
    const firstSentence = benefitSplit[0]!.trim().split(/(?<=[.!?])\s+/)[0] ?? benefitSplit[0]!.trim();
    const benefitSentence = benefitSplit[1]!.trim().split(/(?<=[.!?])\s+/)[0] ?? benefitSplit[1]!.trim();
    return [
      clampSentence(firstSentence),
      clampSentence(`Impact: ${benefitSentence}`),
    ];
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
  status?: string; // "In development" | "Rolling out" | "Launched"
  tagsContainer?: {
    products?: RoadmapApiTag[];
    releasePhase?: RoadmapApiTag[];
  };
}

const M365_COPILOT_PRODUCTS = new Set([
  'Microsoft Copilot (Microsoft 365)',
  'Microsoft Agent 365',
]);

const POWER_PLATFORM_PRODUCTS = new Set([
  'Power Apps',
  'Power Automate',
  'Power Pages',
  'Microsoft Dataverse',
  'Microsoft Power Platform governance and administration',
]);

function classifyRoadmapCategory(
  productTags: string[],
  combinedText: string
): UpdateCategory | null {
  if (
    productTags.includes('Microsoft Copilot Studio') ||
    matchesKeywords(combinedText, COPILOT_STUDIO_KEYWORDS)
  ) {
    return 'Copilot Studio';
  }

  const isPowerPlatformProduct = productTags.some((p) => POWER_PLATFORM_PRODUCTS.has(p));
  if (isPowerPlatformProduct) {
    // Include Power Platform roadmap items if they relate to AI/Copilot/Agents/Governance,
    // OR all Power Platform governance/AI updates on the unified roadmap
    if (
      matchesKeywords(combinedText, AI_AND_COPILOT_KEYWORDS) ||
      productTags.includes('Microsoft Power Platform governance and administration')
    ) {
      return 'Power Platform AI';
    }
    // Also include major new Power Apps / Power Automate roadmap additions if they mention modern AI/Copilot/Data workflows
    return 'Power Platform AI';
  }

  if (productTags.some((p) => M365_COPILOT_PRODUCTS.has(p))) {
    return 'M365 Copilot';
  }

  // Catch Dynamics / M365 cross-product Copilot agents (e.g. Copilot Cowork / Sales Research Agent)
  if (/\bmicrosoft 365 copilot\b|\bcopilot cowork\b|\bwork iq\b/i.test(combinedText)) {
    return 'M365 Copilot';
  }

  return null;
}

function isCurrentOrUpcomingReleaseMonth(
  availabilityStr: string | null | undefined,
  referenceDate: Date
): boolean {
  if (!availabilityStr) return true;
  // Format from Microsoft Roadmap API: "November CY2026", "March CY2027"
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

  // End of that release month must be within ~45 days of referenceDate or in the future
  const endOfReleaseMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59));
  const fortyFiveDaysAgo = new Date(referenceDate.getTime() - 45 * 24 * 60 * 60 * 1000);
  return endOfReleaseMonth >= fortyFiveDaysAgo;
}

function formatAvailability(previewDate?: string | null, gaDate?: string | null): string | undefined {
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
      'User-Agent':
        'Mozilla/5.0 (compatible; CopilotPowerPlatformAIRadar/2.1)',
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
      .filter(Boolean);

    const combinedText = `${rawTitle} ${stripHtmlAndClean(rawDesc)}`;
    const category = classifyRoadmapCategory(productTags, combinedText);
    if (!category) continue;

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
      // Strictly skip anything outside the 14-day window AND skip old "In development" date-shifts!
      continue;
    }

    const effectiveDate = isNewlyAddedInWindow ? createdDate! : modifiedDate!;
    let badgeType: UpdateBadgeType;
    if (isNewlyAddedInWindow) {
      badgeType = status === 'Launched' ? 'Launched' : status === 'Rolling out' ? 'Rolling out' : 'New on Roadmap';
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

    const primaryProduct = productTags[0] ?? category;

    collected.push({
      id: `roadmap_${idStr}`,
      roadmapId: idStr,
      title: stripHtmlAndClean(rawTitle),
      url: `https://www.microsoft.com/en-us/microsoft-365/roadmap?id=${encodeURIComponent(idStr)}`,
      ...(item.moreInfoLink?.trim() ? { moreInfoUrl: normalizeUrl(item.moreInfoLink) } : {}),
      source: `Microsoft Roadmap · ${primaryProduct}`,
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
// SOURCE 2: OFFICIAL MICROSOFT PRODUCT ANNOUNCEMENT BLOGS (STRICT 14 DAYS)
// ============================================================================

interface BlogFeedConfig {
  name: string;
  url: string;
  defaultCategory: UpdateCategory;
  keywordsFilter: readonly string[];
}

const OFFICIAL_ANNOUNCEMENT_BLOGS: BlogFeedConfig[] = [
  {
    name: 'Microsoft 365 Official Blog',
    url: 'https://www.microsoft.com/en-us/microsoft-365/blog/feed/',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft 365 Copilot Blog',
    url: 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/Category?category.id=Microsoft365Copilot&interaction.style=blog',
    defaultCategory: 'M365 Copilot',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Power Platform Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/feed/',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Power Automate Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-automate/feed/',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Power Apps Blog',
    url: 'https://www.microsoft.com/en-us/power-platform/blog/power-apps/feed/',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: AI_AND_COPILOT_KEYWORDS,
  },
  {
    name: 'Microsoft Dynamics 365 & Power Platform Blog',
    url: 'https://www.microsoft.com/en-us/dynamics-365/blog/feed/',
    defaultCategory: 'Power Platform AI',
    keywordsFilter: ['Copilot Studio', 'Power Platform', 'Autonomous Agent', 'AI Builder'],
  },
];

async function fetchStrictRecentBlogPosts(
  windowStart: Date,
  windowEnd: Date
): Promise<StoredRadarItem[]> {
  const parser = new Parser({
    timeout: 15000,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
    },
  });

  const collected: StoredRadarItem[] = [];

  for (const blog of OFFICIAL_ANNOUNCEMENT_BLOGS) {
    try {
      console.log(`📡 Fetching Blog RSS: ${blog.name}`);
      const feed = await parser.parseURL(blog.url);
      let matched = 0;

      for (const item of feed.items ?? []) {
        const rawUrl = item.link?.trim();
        const rawTitle = item.title?.trim();
        if (!rawUrl || !rawTitle) continue;

        // Exclude Tech Community user forum discussions (/m-p/, /td-p/)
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
        if (!matchesKeywords(combined, blog.keywordsFilter)) continue;

        const category: UpdateCategory = matchesKeywords(combined, COPILOT_STUDIO_KEYWORDS)
          ? 'Copilot Studio'
          : blog.defaultCategory;

        const cleanUrl = normalizeUrl(rawUrl);

        collected.push({
          id: `blog_${sha256Short(cleanUrl)}`,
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

      console.log(`   ↳ Matched ${matched} blog post(s) strictly within 14-day window`);
    } catch (error) {
      console.warn(
        `⚠️  Skipped "${blog.name}":`,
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

  const [roadmapItems, blogItems] = await Promise.all([
    fetchUnifiedRoadmapUpdates(windowStart, windowEnd),
    fetchStrictRecentBlogPosts(windowStart, windowEnd),
  ]);

  const combined = [...roadmapItems, ...blogItems].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // Deduplicate by ID and normalized title
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const uniqueUpdates: StoredRadarItem[] = [];

  for (const item of combined) {
    const titleKey = item.title.toLowerCase();
    if (seenIds.has(item.id) || seenTitles.has(titleKey)) continue;
    seenIds.add(item.id);
    seenTitles.add(titleKey);
    uniqueUpdates.push(item);
  }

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
    'Power Platform AI': 0,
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
