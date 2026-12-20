import test from 'node:test';
import assert from 'node:assert/strict';
import { canRefund, exportEntry, refundBalance, refundCents } from '../src/lib/refunds.ts';
import { getTripSpending } from '../src/lib/trips.ts';
import { toCsv, toExcelHtml } from '../src/lib/csv.ts';
import type { LedgerEntry } from '../src/types/database.ts';

const expense = {
  id: 'original', user_id: 'user', occurred_on: '2025-01-30', amount: 100.01,
  category: 'Books', type: 'expense', tags: [], refunds: [], trip_id: 'trip',
  home_currency_amount: 100.01,
} as unknown as LedgerEntry;

test('only positive, exact cents within the purchase column precision', () => {
  for (const input of ['0', '-1', '1.001', '1e2', 'Infinity', '1,000', '1000000000000', '']) {
    assert.equal(refundCents(input), null);
  }
  assert.equal(refundCents('0.01'), 1);
  assert.equal(refundCents('12.3'), 1230);
  assert.equal(refundCents('999999999999.99'), 99999999999999);
});

test('eligibility requires history support and a real purchase', () => {
  assert.ok(canRefund(expense));
  for (const change of [{ refunds: undefined }, { refund_of: 'parent' }, { type: 'income' as const },
    { type: 'transfer' as const }, { category: ' Credit Card Repayment ' }, { category: 'Income' }]) {
    assert.equal(canRefund({ ...expense, ...change }), false);
  }
});

test('multiple credits leave an exact final cent and a full refund leaves zero', () => {
  const entry = (amounts: number[]) => ({ ...expense, refunds: amounts.map(amount => ({
    id: String(amount), amount, refunded_on: '2025-02-02', note: null,
  })) });
  assert.deepEqual(refundBalance(entry([0.1, 0.2, 99.7])), { refunded: 10000, remaining: 1 });
  assert.deepEqual(refundBalance(entry([0.1, 0.2, 99.7, 0.01])), { refunded: 10001, remaining: 0 });
});

test('trip, CSV and spreadsheet use signed home amounts and preserve original amount and linkage', () => {
  const credit = { ...expense, id: 'credit', amount: -30.01, home_currency_amount: -30.01,
    refund_of: expense.id, occurred_on: '2025-02-02', notes: '=test,"tag" <x>' };
  assert.equal(getTripSpending([expense, credit]), 70);
  const rows = [expense, credit].map(exportEntry);
  const csv = toCsv(rows);
  assert.match(csv, /2025-01-30,expense,100.01,Books/);
  assert.match(csv, /2025-02-02,refund,-30.01,Books/);
  assert.ok(csv.includes(`"'=test,""tag"" <x>"`));
  assert.ok(csv.endsWith('credit,original'));
  const html = toExcelHtml(rows);
  assert.ok(html.includes('<td>refund</td><td>-30.01</td>'));
  assert.ok(html.includes('&lt;x&gt;'));
  assert.ok(html.includes('<td>credit</td><td>original</td>'));
});
