import assert from 'node:assert/strict';
import test from 'node:test';
import { monthRange, nextMonthStart } from '../src/lib/month.ts';

test('month ranges include the first and last calendar days', () => {
  for (const [month, last] of Object.entries({
    '2026-01': 31, '2026-04': 30, '2026-07': 31, '2026-11': 30, '2026-12': 31,
    '2026-02': 28, '2024-02': 29, '1900-02': 28, '2000-02': 29,
  })) {
    assert.deepEqual(monthRange(month), { start: `${month}-01`, end: `${month}-${last}` });
  }
});

test('empty, partial and invalid month edits produce no dates', () => {
  for (const value of ['', '0000-11', '0020-11', '0206-11', '20-11', '2026-1', '2026-00', '2026-13', '10000-01']) {
    assert.equal(monthRange(value), null);
    assert.equal(nextMonthStart(value), null);
  }
});

test('recurring months roll over within the four-digit year range', () => {
  assert.equal(nextMonthStart('2026-01'), '2026-02-01');
  assert.equal(nextMonthStart('2026-12'), '2027-01-01');
  assert.equal(nextMonthStart('9999-12'), null);
});
