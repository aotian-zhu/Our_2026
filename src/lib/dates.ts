function resolveIntlLocale(locale: string): string {
  if (locale.startsWith('zh')) return 'zh-CN';
  if (locale.startsWith('es')) return 'es-ES';
  return 'en-US';
}

export function formatEventDate(dateStr: string | null | undefined, locale: string): string | null {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(parsed);
  } catch {
    return dateStr;
  }
}

export function formatTimestamp(isoStr: string, locale: string): string {
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return parsed.toLocaleString();
  }
}

export const EVENT_DATE_MIN = '2026-01-01';
export const EVENT_DATE_MAX = '2026-12-31';

export function isValidEventDate(value: string): boolean {
  if (value === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < EVENT_DATE_MIN || value > EVENT_DATE_MAX) return false;

  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function getDefaultDateForMonth(month: number): string {
  const now = new Date();
  const paddedMonth = String(Math.min(12, Math.max(1, month))).padStart(2, '0');
  if (now.getFullYear() === 2026 && now.getMonth() + 1 === month) {
    const day = String(now.getDate()).padStart(2, '0');
    return `2026-${paddedMonth}-${day}`;
  }
  return `2026-${paddedMonth}-01`;
}
