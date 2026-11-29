const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const FULL_TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Formats the Header "Last Refreshed" date (e.g., "Nov 29, 2026, 08:00 AM").
 */
export function formatLastRefreshed(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) {
    return 'Awaiting initial sync';
  }
  return FULL_TIMESTAMP_FORMATTER.format(date);
}

/**
 * Formats an update card's published timestamp with both relative & calendar context
 * (e.g., "2d ago · Nov 27, 2026").
 */
export function formatUpdateDate(date: Date): {
  relative: string;
  formatted: string;
  full: string;
} {
  if (Number.isNaN(date.getTime())) {
    return { relative: 'Recent', formatted: '', full: '' };
  }

  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);

  let relative: string;
  if (diffHours < 1) {
    relative = 'Just now';
  } else if (diffHours < 24) {
    relative = `${diffHours}h ago`;
  } else if (diffDays === 1) {
    relative = 'Yesterday';
  } else if (diffDays < 14) {
    relative = `${diffDays}d ago`;
  } else {
    const weeks = Math.max(2, Math.floor(diffDays / 7));
    relative = `${weeks}w ago`;
  }

  return {
    relative,
    formatted: SHORT_DATE_FORMATTER.format(date),
    full: FULL_TIMESTAMP_FORMATTER.format(date),
  };
}

