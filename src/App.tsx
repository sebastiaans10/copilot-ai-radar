import { useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Header } from './components/Header';
import { ControlsBar } from './components/ControlsBar';
import { UpdateCard } from './components/UpdateCard';
import { SkeletonGrid } from './components/SkeletonGrid';
import { EmptyState } from './components/EmptyState';
import { useRadarData } from './hooks/useRadarData';
import {
  UPDATE_BADGE_TYPES,
  UPDATE_CATEGORIES,
  type UpdateBadgeType,
  type UpdateCategory,
} from './types/radar';

const THEME_STORAGE_KEY = 'copilot-ai-radar-theme';

export function App() {
  const { updates, syncStatus, isLoading, error } = useRadarData();
  const [selectedCategories, setSelectedCategories] = useState<UpdateCategory[]>([]);
  const [selectedBadgeTypes, setSelectedBadgeTypes] = useState<UpdateBadgeType[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // Ignore storage access errors in strict privacy modes
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.classList.remove('light');
      document.body.classList.remove('bg-zinc-50', 'text-zinc-900');
      document.body.classList.add('bg-zinc-950', 'text-zinc-100');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      document.body.classList.remove('bg-zinc-950', 'text-zinc-100');
      document.body.classList.add('bg-zinc-50', 'text-zinc-900');
    }

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors
    }
  }, [isDark]);

  const handleToggleCategory = (category: UpdateCategory) => {
    setSelectedCategories((prev) => {
      const next = prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category];
      // If every single category is manually selected, normalize cleanly back to "All" ([])
      return next.length === UPDATE_CATEGORIES.length ? [] : next;
    });
  };

  const handleToggleBadgeType = (badgeType: UpdateBadgeType) => {
    setSelectedBadgeTypes((prev) => {
      const next = prev.includes(badgeType)
        ? prev.filter((b) => b !== badgeType)
        : [...prev, badgeType];
      return next.length === UPDATE_BADGE_TYPES.length ? [] : next;
    });
  };

  const handleResetFilters = () => {
    setSelectedCategories([]);
    setSelectedBadgeTypes([]);
    setSearchQuery('');
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchMatchedUpdates = useMemo(() => {
    if (!normalizedQuery) return updates;

    return updates.filter((item) => {
      const haystack = [
        item.title,
        item.source,
        item.roadmapId ?? '',
        item.availability ?? '',
        item.badgeType,
        ...item.summary,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [updates, normalizedQuery]);

  const { totalCategoryCount, categoryCounts } = useMemo(() => {
    const base =
      selectedBadgeTypes.length === 0
        ? searchMatchedUpdates
        : searchMatchedUpdates.filter((u) => selectedBadgeTypes.includes(u.badgeType));

    const counts: Record<UpdateCategory, number> = {
      'M365 Copilot': 0,
      'Copilot Studio': 0,
      'Power Platform': 0,
    };

    for (const item of base) {
      if (UPDATE_CATEGORIES.includes(item.category)) {
        counts[item.category] += 1;
      }
    }

    return { totalCategoryCount: base.length, categoryCounts: counts };
  }, [searchMatchedUpdates, selectedBadgeTypes]);

  const { totalBadgeCount, badgeCounts } = useMemo(() => {
    const base =
      selectedCategories.length === 0
        ? searchMatchedUpdates
        : searchMatchedUpdates.filter((u) => selectedCategories.includes(u.category));

    const counts: Record<UpdateBadgeType, number> = {
      'New on Roadmap': 0,
      'Rolling out': 0,
      Launched: 0,
      'Official Blog': 0,
    };

    for (const item of base) {
      if (UPDATE_BADGE_TYPES.includes(item.badgeType)) {
        counts[item.badgeType] += 1;
      }
    }

    return { totalBadgeCount: base.length, badgeCounts: counts };
  }, [searchMatchedUpdates, selectedCategories]);

  const visibleUpdates = useMemo(() => {
    return searchMatchedUpdates.filter((item) => {
      const matchesCat =
        selectedCategories.length === 0 || selectedCategories.includes(item.category);
      const matchesBadge =
        selectedBadgeTypes.length === 0 || selectedBadgeTypes.includes(item.badgeType);
      return matchesCat && matchesBadge;
    });
  }, [searchMatchedUpdates, selectedCategories, selectedBadgeTypes]);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 bg-radar-grid transition-colors">
      <Header
        syncStatus={syncStatus}
        isLoading={isLoading}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      <ControlsBar
        selectedCategories={selectedCategories}
        onToggleCategory={handleToggleCategory}
        onClearCategories={() => setSelectedCategories([])}
        selectedBadgeTypes={selectedBadgeTypes}
        onToggleBadgeType={handleToggleBadgeType}
        onClearBadgeTypes={() => setSelectedBadgeTypes([])}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onResetAll={handleResetFilters}
        totalCategoryCount={totalCategoryCount}
        categoryCounts={categoryCounts}
        totalBadgeCount={totalBadgeCount}
        badgeCounts={badgeCounts}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
            <div>
              <p className="font-medium">Fout bij laden van updates</p>
              <p className="mt-0.5 text-xs opacity-90">{error}</p>
            </div>
          </div>
        )}

        {isLoading ? (
          <SkeletonGrid />
        ) : visibleUpdates.length === 0 ? (
          <EmptyState
            totalStoredCount={updates.length}
            selectedCategories={selectedCategories}
            selectedBadgeTypes={selectedBadgeTypes}
            searchQuery={searchQuery}
            onResetFilters={handleResetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleUpdates.map((item) => (
              <UpdateCard key={item.id} update={item} />
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white/60 dark:bg-zinc-950/60 py-5">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-500">
          <span>
            Copilot &amp; Power Platform AI Radar · Official Microsoft Roadmap &amp; Blogs (\$0.00)
          </span>
          <span className="font-mono">
            Strict 14-Day Rolling Sync (0 8 */14 * *) · Zero API Keys Required
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
