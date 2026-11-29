import { useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Header } from './components/Header';
import { ControlsBar } from './components/ControlsBar';
import { UpdateCard } from './components/UpdateCard';
import { SkeletonGrid } from './components/SkeletonGrid';
import { EmptyState } from './components/EmptyState';
import { useRadarData } from './hooks/useRadarData';
import { FILTER_CATEGORIES, type FilterCategory } from './types/radar';

export function App() {
  const { updates, syncStatus, isLoading, error } = useRadarData();
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDark, setIsDark] = useState<boolean>(true);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
  }, [isDark]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchMatchedUpdates = useMemo(() => {
    if (!normalizedQuery) return updates;

    return updates.filter((item) => {
      const haystack = [item.title, item.source, item.sourceType, ...item.summary]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [updates, normalizedQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      All: searchMatchedUpdates.length,
      'M365 Copilot': 0,
      'Copilot Studio': 0,
      'Power Platform AI': 0,
      'Microsoft Learn Docs': 0,
    };

    for (const item of searchMatchedUpdates) {
      if (FILTER_CATEGORIES.includes(item.category)) {
        counts[item.category] += 1;
      }
    }

    return counts;
  }, [searchMatchedUpdates]);

  const visibleUpdates = useMemo(() => {
    if (selectedCategory === 'All') return searchMatchedUpdates;
    return searchMatchedUpdates.filter((item) => item.category === selectedCategory);
  }, [searchMatchedUpdates, selectedCategory]);

  const handleResetFilters = () => {
    setSelectedCategory('All');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 bg-radar-grid transition-colors">
      <Header
        syncStatus={syncStatus}
        isLoading={isLoading}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      <ControlsBar
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        categoryCounts={categoryCounts}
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
            selectedCategory={selectedCategory}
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
            Copilot &amp; Power Platform AI Radar · 100% Official Microsoft Feeds &amp; Learn Docs (\$0.00)
          </span>
          <span className="font-mono">
            Auto-Sync: 0 8 */14 * * · Zero API Keys Required
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
