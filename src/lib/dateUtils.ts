const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const SHORT_NO_YEAR_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

const FULL_TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatLastRefreshed(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) {
    return 'Awaiting initial sync';
  }
  return FULL_TIMESTAMP_FORMATTER.format(date);
}

export function formatWindowRange(start: Date | null, end: Date | null): string | null {
  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null;
  }
  const sameYear = start.getFullYear() === end.getFullYear();
  const startStr = sameYear
    ? SHORT_NO_YEAR_FORMATTER.format(start)
    : SHORT_DATE_FORMATTER.format(start);
  const endStr = SHORT_DATE_FORMATTER.format(end);
  return `${startStr} – ${endStr}`;
}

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
  } else {
    relative = `${Math.max(1, diffDays)}d ago`;
  }

  return {
    relative,
    formatted: SHORT_DATE_FORMATTER.format(date),
    full: FULL_TIMESTAMP_FORMATTER.format(date),
  };
}
