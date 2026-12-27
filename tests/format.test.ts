import assert from 'node:assert/strict';
import test from 'node:test';
import { formatChartDay, formatCurrency, monthKey } from '../src/lib/format.ts';

const normalize = (value: string) => value.replace(/\s/g, '');

test('MYR shows stored sen instead of rounding to whole ringgit', () => {
  assert.equal(normalize(formatCurrency(12.5)), 'RM12.50');
  assert.equal(normalize(formatCurrency(21.75)), 'RM21.75');
  assert.equal(normalize(formatCurrency(1234.05)), 'RM1,234.05');
});

test('MYR shows two decimal places for whole amounts, zero and negatives', () => {
  assert.equal(normalize(formatCurrency(100)), 'RM100.00');
  assert.equal(normalize(formatCurrency(0)), 'RM0.00');
  assert.equal(normalize(formatCurrency(-0.05)), '-RM0.05');
});

test('foreign currencies use their own standard fraction digits', () => {
  assert.match(formatCurrency(1234, 'JPY'), /1,234$/);
  assert.match(formatCurrency(12.5, 'USD'), /12\.50$/);
  assert.match(formatCurrency(1.234, 'KWD'), /1\.234$/);
});

test('reporting month follows the device date at year rollover', () => {
  const previousZone = process.env.TZ;
  try {
    const instant = new Date('2026-12-31T16:00:00Z');
    process.env.TZ = 'Asia/Kuala_Lumpur';
    assert.equal(monthKey(instant), '2027-01');
    process.env.TZ = 'America/Los_Angeles';
    assert.equal(monthKey(instant), '2026-12');
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});

test('chart labels preserve the calendar day written in dates and timestamps', () => {
  assert.equal(formatChartDay('2026-12-27'), '27 Dec');
  assert.equal(formatChartDay('2026-12-10T00:00:00.000Z'), '10 Dec');
  assert.equal(formatChartDay('2026-12-10T00:00:00+08:00'), '10 Dec');
  assert.equal(formatChartDay('2026-01-01T23:00:00-08:00'), '1 Jan');
  assert.equal(formatChartDay('unknown'), 'unknown');
  assert.equal(formatChartDay('2026-02-29'), '2026-02-29');
});

test('chart labels use UTC for midnight UTC and local dates for other instants', () => {
  assert.equal(formatChartDay(new Date('2026-12-10T00:00:00Z')), '10 Dec');
  assert.equal(formatChartDay(new Date(2026, 11, 27, 0)), '27 Dec');
  assert.equal(formatChartDay(new Date(NaN)), '');
});
