import { localDateKey } from './localDate.ts';

export const formatCurrency = (value: number, currency = 'MYR') =>
  new Intl.NumberFormat('en-MY', {
    style: 'currency',
    currency,
  }).format(value || 0);

export const formatPercent = (value: number) =>
  new Intl.NumberFormat('en-MY', {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(Number.isFinite(value) ? value : 0);

export const monthKey = (date = new Date()) => localDateKey(date).slice(0, 7);

export const currentMonthDate = () => `${monthKey()}-01`;

const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatChartDay(value: unknown): string {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) return '';
    // UTC midnight represents a stored day. Other instants follow the device calendar.
    return value.getTime() % 86_400_000 === 0
      ? `${value.getUTCDate()} ${shortMonths[value.getUTCMonth()]}`
      : `${value.getDate()} ${shortMonths[value.getMonth()]}`;
  }

  const text = String(value ?? '');
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}|$)/.exec(text);
  if (!match) return text;

  const [, year, month, day] = match.map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1]) return text;
  return `${day} ${shortMonths[month - 1]}`;
}
