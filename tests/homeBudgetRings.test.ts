import assert from 'node:assert/strict';
import test from 'node:test';
import { automaticRing, parseRingPreference, ringOptions, ringPreferenceKey, selectedRings } from '../src/lib/homeBudgetRings.ts';

const categories = ['Food', 'Gym', 'Transit', 'Music', 'Clothes', 'Travel', 'Books'].map((name) => ({
  id: name.toLowerCase(),
  name,
  is_archived: name === 'Music',
  exclude_from_dashboard: name === 'Travel',
}));
const budgets = [
  { category: 'Clothes', amount: 0, usedPercent: 0 },
  { category: 'Gym', amount: 120, usedPercent: 0.2 },
  { category: 'Food', amount: 500, usedPercent: 1.25 },
  { category: 'Transit', amount: 200, usedPercent: 0.7 },
  { category: 'Music', amount: 30, usedPercent: 0.4 },
  { category: 'Travel', amount: 80, usedPercent: 1 },
  { category: 'Removed', amount: 35, usedPercent: 1 },
];
const options = ringOptions(categories, budgets);

test('automatic uses the first positive budget in source order and skips missing limits', () => {
  assert.equal(automaticRing(budgets), budgets[1]);
  assert.equal(automaticRing(budgets.slice(0, 1)), undefined);
});

test('automatic and explicit monthly-only preferences are distinct and scoped per account', () => {
  assert.notEqual(ringPreferenceKey('account-a'), ringPreferenceKey('account-b'));
  assert.equal(parseRingPreference(null), null);
  assert.deepEqual(parseRingPreference('[]'), []);
  assert.deepEqual(selectedRings(options, []), []);
  assert.equal(parseRingPreference('malformed'), null);
  assert.equal(parseRingPreference('[123]'), null);
  assert.equal(parseRingPreference('[""]'), null);
});

test('the picker lists only active, included categories with positive effective budgets', () => {
  assert.deepEqual(options.map(({ id }) => id), ['food', 'gym', 'transit']);
  assert.deepEqual(ringOptions(categories, []), []);
});

test('at most two distinct categories display in selection order with unchanged usage', () => {
  assert.deepEqual(parseRingPreference('["transit","transit","food","gym"]'), ['transit', 'food']);
  const rings = selectedRings(options, ['transit', 'transit', 'food', 'gym']);
  assert.deepEqual(rings.map(({ budget }) => budget), [budgets[3], budgets[2]]);
  assert.equal(rings[1].budget.usedPercent, 1.25);
  assert.equal(automaticRing(budgets), budgets[1]);
});

test('stale choices are skipped without backfilling or silently reverting to automatic', () => {
  assert.deepEqual(selectedRings(options, ['music', 'food']).map(({ id }) => id), ['food']);
  assert.deepEqual(selectedRings(options, ['travel', 'removed']), []);
  assert.deepEqual(selectedRings(options, ['clothes', 'books']), []);
});

test('a new monthly budget row for the same category retains its selection', () => {
  const next = { category: 'Food', amount: 750, usedPercent: 0.45 };
  assert.equal(selectedRings(ringOptions(categories, [next]), ['food'])[0].budget, next);
});
