import {
  ArrowUpRight,
  Sparkles,
  Bot,
  Cpu,
  PlusCircle,
  Rocket,
  CheckCircle2,
  Newspaper,
  CalendarClock,
  ExternalLink,
} from 'lucide-react';
import { formatUpdateDate } from '../lib/dateUtils';
import type { RadarUpdate, UpdateBadgeType, UpdateCategory } from '../types/radar';

interface UpdateCardProps {
  update: RadarUpdate;
}

const CATEGORY_THEME: Record<
  UpdateCategory,
  {
    badge: string;
    bulletDot: string;
    hoverBorder: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  'M365 Copilot': {
    badge: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    bulletDot: 'bg-indigo-500 dark:bg-indigo-400',
    hoverBorder: 'hover:border-indigo-500/40 dark:hover:border-indigo-500/40',
    Icon: Sparkles,
  },
  'Copilot Studio': {
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    bulletDot: 'bg-emerald-500 dark:bg-emerald-400',
    hoverBorder: 'hover:border-emerald-500/40 dark:hover:border-emerald-500/40',
    Icon: Bot,
  },
  'Power Platform AI': {
    badge: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    bulletDot: 'bg-sky-500 dark:bg-sky-400',
    hoverBorder: 'hover:border-sky-500/40 dark:hover:border-sky-500/40',
    Icon: Cpu,
  },
};

const BADGE_STATUS_STYLE: Record<
  UpdateBadgeType,
  {
    style: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  'New on Roadmap': {
    style: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    Icon: PlusCircle,
  },
  'Rolling out': {
    style: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Icon: Rocket,
  },
  Launched: {
    style: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  'Official Blog': {
    style: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    Icon: Newspaper,
  },
};

export function UpdateCard({ update }: UpdateCardProps) {
  const theme = CATEGORY_THEME[update.category];
  const statusInfo = BADGE_STATUS_STYLE[update.badgeType];
  const CategoryIcon = theme.Icon;
  const StatusIcon = statusInfo.Icon;
  const dateInfo = formatUpdateDate(update.publishedAt);

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white dark:bg-zinc-900/60 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:bg-zinc-900/90 ${theme.hoverBorder}`}
    >
      <div className="flex flex-1 flex-col p-5">
        {/* Top Metadata Row: Product Badge + Lifecycle Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${theme.badge}`}
            >
              <CategoryIcon className="h-3 w-3" />
              {update.category}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusInfo.style}`}
            >
              <StatusIcon className="h-3 w-3" />
              {update.badgeType}
            </span>
          </div>

          <time
            dateTime={update.publishedAt.toISOString()}
            title={dateInfo.full}
            className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0"
          >
            {dateInfo.relative}
            {dateInfo.formatted ? ` · ${dateInfo.formatted}` : ''}
          </time>
        </div>

        {/* Source + Roadmap Feature ID */}
        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span className="truncate">{update.source}</span>
          {update.roadmapId && (
            <span className="shrink-0 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-800/70 px-1.5 py-0.2 font-mono text-[10px] text-zinc-600 dark:text-zinc-300">
              ID #{update.roadmapId}
            </span>
          )}
        </div>

        {/* Clickable External Title Link */}
        <h2 className="text-base font-semibold leading-snug text-zinc-900 dark:text-zinc-100 mb-3">
          <a
            href={update.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
          >
            <span>{update.title}</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 mt-0.5 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
          </a>
        </h2>

        {/* Target Availability Timeline Bar (Preview / GA dates) */}
        {update.availability && (
          <div className="mb-3.5 inline-flex items-center gap-1.5 self-start rounded-md bg-zinc-100 dark:bg-zinc-800/80 px-2.5 py-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
            <CalendarClock className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span>{update.availability}</span>
          </div>
        )}

        {/* 2-Bullet Concise Summary List */}
        {update.summary.length > 0 && (
          <ul className="mt-auto space-y-2 border-t border-zinc-100 dark:border-zinc-800/80 pt-3.5 text-xs sm:text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
            {update.summary.slice(0, 2).map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${theme.bulletDot}`}
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Optional Secondary Official Learn / Announcement Link */}
        {update.moreInfoUrl && (
          <div className="mt-3 pt-2.5 border-t border-zinc-100/80 dark:border-zinc-800/50">
            <a
              href={update.moreInfoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Official release documentation</span>
            </a>
          </div>
        )}
      </div>
    </article>
  );
}
