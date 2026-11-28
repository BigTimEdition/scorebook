const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

const numberFormat = new Intl.NumberFormat();

export function formatDate(timestamp: number): string {
  return dateFormat.format(timestamp);
}

export function formatTime(timestamp: number): string {
  return timeFormat.format(timestamp);
}

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** "1 round", "3 rounds". Pass `pluralWord` for irregular plurals. */
export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${formatNumber(count)} ${count === 1 ? word : pluralWord}`;
}

/** "today", "yesterday", "5 days ago", "3 weeks ago", "4 months ago" (by calendar day). */
export function timeAgo(timestamp: number, now = Date.now()): string {
  const day = (t: number) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  };
  const days = Math.max(0, Math.round(day(now) - day(timestamp)));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365 * 2) return `${Math.round(days / 30.4)} months ago`;
  return `${Math.round(days / 365.25)} years ago`;
}
