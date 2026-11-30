import { Radar, RefreshCw, Moon, Sun, ShieldCheck, CalendarRange, ArrowUpRight } from 'lucide-react';
import { formatLastRefreshed, formatWindowRange } from '../lib/dateUtils';
import type { SyncStatusMetadata } from '../types/radar';

const FILTERED_ROADMAP_URL =
  'https://www.microsoft.com/en-us/microsoft-365/roadmap?filters=%5B%22Microsoft+Copilot+%28Microsoft+365%29%22%2C%22Microsoft+Copilot+Studio%22%2C%22Microsoft+Power+Platform+governance+and+administration%22%2C%22Power+Apps%22%2C%22Power+Automate%22%2C%22Power+Pages%22%5D';

interface HeaderProps {
  syncStatus: SyncStatusMetadata;
  isLoading: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Header({
  syncStatus,
  isLoading,
  isDark,
  onToggleTheme,
}: HeaderProps) {
  const windowLabel = formatWindowRange(syncStatus.windowStartAt, syncStatus.windowEndAt);

  return (
    <header className="relative border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/75 dark:bg-zinc-950/75 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          {/* Brand & Title */}
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">
              <Radar className="h-3.5 w-3.5 animate-pulse" />
              <span>Official Microsoft Roadmap (6 Products) &amp; Blogs</span>
              <span className="opacity-40">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Strict 14-Day Window
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Copilot &amp; Power Platform AI Radar
            </h1>

            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Tracks strictly newly added roadmap features, newly rolling-out/launched releases, and official blog posts from the{' '}
              <span className="text-zinc-900 dark:text-zinc-200 font-medium">last 14 days</span> across{' '}
              <span className="text-zinc-900 dark:text-zinc-200 font-medium">M365 Copilot</span>,{' '}
              <span className="text-zinc-900 dark:text-zinc-200 font-medium">Copilot Studio</span>, and{' '}
              <span className="text-zinc-900 dark:text-zinc-200 font-medium">Power Platform</span> (Power Apps, Power Automate, Power Pages &amp; Governance).
            </p>
          </div>

          {/* 14-Day Window Badge + Filtered Roadmap Shortcut + Last Refreshed + Theme Switch */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-end">
            <a
              href={FILTERED_ROADMAP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-indigo-500/50 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
              title="Open Microsoft Roadmap pre-filtered to your 6 selected products"
            >
              <span>MS Roadmap</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
            </a>

            {windowLabel && !isLoading && (
              <div
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/25 bg-indigo-500/5 px-3 py-2 text-xs text-indigo-700 dark:text-indigo-300"
                title="Exact 14-day lookback period of this sync run"
              >
                <CalendarRange className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono font-medium">{windowLabel}</span>
              </div>
            )}

            <div
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/90 dark:bg-zinc-900/90 px-3 py-2 text-xs text-zinc-600 dark:text-zinc-300 shadow-2xs"
              title="Automatically updated every 14 days via GitHub Actions"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <RefreshCw className={`h-3.5 w-3.5 text-zinc-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="text-zinc-500 dark:text-zinc-400">Refreshed:</span>
              {isLoading ? (
                <span className="inline-block h-3.5 w-28 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
              ) : (
                <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                  {formatLastRefreshed(syncStatus.lastRefreshedAt)}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
