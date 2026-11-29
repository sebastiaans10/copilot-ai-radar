export function SkeletonGrid() {
  return (
    <div
      aria-busy="true"
      aria-label="Officiële Microsoft-updates laden…"
      className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col overflow-hidden rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/50 p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-28 rounded-md bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
            <div className="h-3.5 w-24 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
          <div className="h-3 w-36 rounded bg-zinc-200/80 dark:bg-zinc-800/80 animate-pulse" />
          <div className="space-y-2">
            <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2.5">
            <div className="h-3 w-full rounded bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
            <div className="h-3 w-11/12 rounded bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
            <div className="h-3 w-4/5 rounded bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
