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
