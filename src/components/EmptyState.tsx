import { SearchX, RotateCcw, Terminal } from 'lucide-react';
import type { FilterCategory } from '../types/radar';

interface EmptyStateProps {
  totalStoredCount: number;
  selectedCategory: FilterCategory;
  searchQuery: string;
  onResetFilters: () => void;
}

export function EmptyState({
  totalStoredCount,
  selectedCategory,
  searchQuery,
  onResetFilters,
}: EmptyStateProps) {
  const hasActiveFilters = selectedCategory !== 'All' || searchQuery.trim().length > 0;

  if (totalStoredCount === 0 && !hasActiveFilters) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-indigo-500">
          <Terminal className="h-5 w-5" />
        </div>
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Nog geen updates gesynchroniseerd
        </h3>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Draai{' '}
          <code className="rounded bg-zinc-200/70 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-xs">
            npm run sync
          </code>{' '}
          of start de GitHub Action om de officiële Microsoft RSS- en Learn-updates op te halen.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 p-10 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400">
        <SearchX className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
        Geen updates gevonden
      </h3>
      <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
        Geen resultaten binnen{' '}
        {selectedCategory !== 'All' ? (
          <span className="font-medium text-zinc-900 dark:text-zinc-200">{selectedCategory}</span>
        ) : (
          'alle categorieën'
        )}
        {searchQuery.trim() ? (
          <>
            {' '}
            voor <span className="font-mono text-xs">"{searchQuery.trim()}"</span>
          </>
        ) : null}
        .
      </p>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:opacity-90 transition cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Filters wissen
        </button>
      )}
    </div>
  );
}
