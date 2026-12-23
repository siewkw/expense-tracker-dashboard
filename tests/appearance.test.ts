import assert from 'node:assert/strict';
import test from 'node:test';
import { appearanceKey, displayName, greeting, netSaved, parseAppearance, peakSpending, scenery } from '../src/lib/appearance.ts';

test('only an explicit classic preference changes the default for that account', () => {
  const store = new Map([[appearanceKey('a'), JSON.stringify({ theme: 'classic', nickname: ' Jay ' })]]);
  assert.deepEqual(parseAppearance(store.get(appearanceKey('a'))!), {
    theme: 'classic', nickname: 'Jay', scene: 'auto', paused: false,
  });
  for (const raw of [store.get(appearanceKey('b')) ?? null, 'invalid', '{"theme":false}', 'null']) {
    assert.deepEqual(parseAppearance(raw), { theme: 'living', scene: 'auto', paused: false, nickname: '' });
  }
  const custom = { theme: 'living', scene: 'night', paused: true, nickname: '阿明' };
  assert.deepEqual(parseAppearance(JSON.stringify(custom)), custom);
});

test('names reject invisible input and email addresses without inferring a nickname', () => {
  for (const value of [null, undefined, 3, {}, '', ' \t', '\u200b\u200d', 'me@fixture.invalid']) {
    assert.equal(displayName(value), '');
  }
  assert.equal(displayName('  J. Lim '), 'J. Lim');
  assert.equal(displayName('娜娜'), '娜娜');
});

test('greetings and automatic scenery use local hour boundaries independently', () => {
  assert.equal(greeting(0), 'Good evening');
  assert.equal(greeting(5), 'Good morning');
  assert.equal(greeting(11), 'Good morning');
  assert.equal(greeting(12), 'Good afternoon');
  assert.equal(greeting(18), 'Good evening');
  assert.equal(scenery('auto', 5), 'night');
  assert.equal(scenery('auto', 6), 'dusk');
  assert.equal(scenery('auto', 18), 'dusk');
  assert.equal(scenery('auto', 19), 'night');
  assert.equal(scenery('dusk', 22), 'dusk');
  assert.equal(scenery('night', 12), 'night');
});

test('saved uses net expenses once and retains deficits, zero and credit periods', () => {
  assert.equal(netSaved(2600, 1730.70), 869.30);
  assert.equal(netSaved(0.3, 0.1 + 0.2), 0);
  assert.equal(netSaved(0, 0), 0);
  assert.equal(netSaved(10, 10.01), -0.01);
  assert.equal(netSaved(0, -25.25), 25.25);
});

test('peak uses signed daily spending, including credit-only and empty charts', () => {
  assert.equal(peakSpending([]), null);
  assert.equal(peakSpending([{ spending: 0 }]), 0);
  assert.equal(peakSpending([{ spending: -34 }, { spending: -0.6 }]), -0.6);
  assert.equal(peakSpending([{ spending: -54 }, { spending: 3.01 }, { spending: 3 }]), 3.01);
});
