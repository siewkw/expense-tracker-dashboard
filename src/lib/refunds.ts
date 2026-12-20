import type { LedgerEntry } from '../types/database';

export function refundCents(value: string) {
  const parts = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!parts) return null;
  const cents = Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0'));
  return cents > 0 ? cents : null;
}

export function refundBalance(entry: LedgerEntry) {
  const paid = Math.round(entry.amount * 100);
  const refunded = (entry.refunds ?? []).reduce((sum, refund) => sum + Math.round(refund.amount * 100), 0);
  return { refunded, remaining: paid - refunded };
}

export function canRefund(entry: LedgerEntry) {
  return Array.isArray(entry.refunds) && !entry.refund_of && entry.type === 'expense'
    && !['credit card repayment', 'income'].includes(entry.category.trim().toLowerCase());
}

export function refundToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
}

export function exportEntry(entry: LedgerEntry) {
  const text = (value: string | null) => /^\s*[=+@-]/.test(value ?? '') ? "'" + value : value ?? '';
  return {
    date: entry.occurred_on,
    type: entry.refund_of ? 'refund' : entry.type,
    amount: String(entry.amount),
    category: text(entry.category),
    merchant: text(entry.merchant),
    payment_method: text(entry.payment_method),
    notes: text(entry.notes),
    tags: text(entry.tags.join('|')),
    transaction_id: entry.id,
    refund_of: entry.refund_of ?? '',
  };
}
