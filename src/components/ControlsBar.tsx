import { useEffect, useRef } from 'react';
import {
  Search,
  X,
  Sparkles,
  Bot,
  Cpu,
  Layers,
  PlusCircle,
  Rocket,
  CheckCircle2,
  Newspaper,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  UPDATE_BADGE_TYPES,
  UPDATE_CATEGORIES,
  type UpdateBadgeType,
  type UpdateCategory,
} from '../types/radar';

interface ControlsBarProps {
  selectedCategories: UpdateCategory[];
  onToggleCategory: (category: UpdateCategory) => void;
  onClearCategories: () => void;
  selectedBadgeTypes: UpdateBadgeType[];
  onToggleBadgeType: (badgeType: UpdateBadgeType) => void;
  onClearBadgeTypes: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onResetAll: () => void;
  totalCategoryCount: number;
  categoryCounts: Record<UpdateCategory, number>;
  totalBadgeCount: number;
  badgeCounts: Record<UpdateBadgeType, number>;
}

const CATEGORY_ICONS: Record<UpdateCategory, React.ComponentType<{ className?: string }>> = {
  'M365 Copilot': Sparkles,
  'Copilot Studio': Bot,
  'Power Platform': Cpu,
};

const ACTIVE_PILL_STYLES: Record<UpdateCategory, string> = {
  'M365 Copilot':
    'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/60 shadow-2xs',
  'Copilot Studio':
    'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/60 shadow-2xs',
  'Power Platform':
    'bg-sky-600 text-white border-sky-600 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/60 shadow-2xs',
};

const BADGE_FILTER_ICONS: Record<UpdateBadgeType, React.ComponentType<{ className?: string }>> = {
  'New on Roadmap': PlusCircle,
  'Rolling out': Rocket,
  Launched: CheckCircle2,
  'Official Blog': Newspaper,
};

export function ControlsBar({
  selectedCategories,
  onToggleCategory,
  onClearCategories,
  selectedBadgeTypes,
  onToggleBadgeType,
  onClearBadgeTypes,
  searchQuery,
  onSearchChange,
  onResetAll,
  totalCategoryCount,
  categoryCounts,
  totalBadgeCount,
  badgeCounts,
}: ControlsBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isAllCategories = selectedCategories.length === 0;
  const isAllBadges = selectedBadgeTypes.length === 0;
  const hasAnyActiveFilter =
    !isAllCategories || !isAllBadges || searchQuery.trim().length > 0;

  return (
    <section
      aria-label="Filter and search updates"
      className="sticky top-0 z-20 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/90 dark:bg-zinc-950/90 backdrop-blur-xl"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 space-y-2.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Multi-Select Product Category Pills */}
          <div
            role="group"
            aria-label="Filter by one or more product categories"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar"
          >
            <button
              type="button"
              aria-pressed={isAllCategories}
              onClick={onClearCategories}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                isAllCategories
                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 shadow-xs'
                  : 'border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <Layers className="h-3.5 w-3.5 opacity-85" />
              <span>All</span>
              <span
                className={`ml-0.5 rounded-md px-1.5 py-0.2 font-mono text-[11px] ${
                  isAllCategories
                    ? 'bg-white/20 dark:bg-black/15 text-current'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {totalCategoryCount}
              </span>
            </button>

            {UPDATE_CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              const isSelected = selectedCategories.includes(category);
              const count = categoryCounts[category] ?? 0;

              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleCategory(category)}
                  title="Click to toggle (multi-select supported)"
                  className={`group inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    isSelected
                      ? ACTIVE_PILL_STYLES[category]
                      : 'border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  ) : (
                    <Icon className="h-3.5 w-3.5 opacity-85" />
                  )}
                  <span>{category}</span>
                  <span
                    className={`ml-0.5 rounded-md px-1.5 py-0.2 font-mono text-[11px] ${
                      isSelected
                        ? 'bg-black/15 dark:bg-white/15 text-current'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Real-time Keyword Search Bar */}
          <div className="relative w-full lg:w-80 xl:w-96">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search roadmap ID, feature, or keyword…"
              aria-label="Search updates by title, roadmap ID, source, or summary keywords"
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 pl-9 pr-14 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Multi-Select Lifecycle Status Filter Row + Clear All */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div
            role="group"
            aria-label="Filter by one or more lifecycle statuses"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mr-1 shrink-0">
              Lifecycle:
            </span>

            <button
              type="button"
              aria-pressed={isAllBadges}
              onClick={onClearBadgeTypes}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                isAllBadges
                  ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                  : 'border-transparent bg-zinc-200/60 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span>All Statuses</span>
              <span className="font-mono text-[10px] opacity-70">({totalBadgeCount})</span>
            </button>

            {UPDATE_BADGE_TYPES.map((badge) => {
              const Icon = BADGE_FILTER_ICONS[badge];
              const isSelected = selectedBadgeTypes.includes(badge);
              const count = badgeCounts[badge] ?? 0;

              return (
                <button
                  key={badge}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleBadgeType(badge)}
                  title="Click to toggle (multi-select supported)"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                    isSelected
                      ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                      : 'border-transparent bg-zinc-200/60 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {isSelected ? (
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  ) : (
                    <Icon className="h-3 w-3" />
                  )}
                  <span>{badge}</span>
                  <span className="font-mono text-[10px] opacity-70">({count})</span>
                </button>
              );
            })}
          </div>

          {hasAnyActiveFilter && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
