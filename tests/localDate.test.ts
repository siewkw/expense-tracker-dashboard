import assert from 'node:assert/strict';
import test from 'node:test';
import { localDateKey } from '../src/lib/localDate.ts';

test('Quick Add uses the calendar date in the device time zone', () => {
  const previousZone = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Kuala_Lumpur';
    assert.equal(localDateKey(new Date('2026-12-03T15:59:59Z')), '2026-12-03');
    assert.equal(localDateKey(new Date('2026-12-03T16:00:00Z')), '2026-12-04');
    assert.equal(localDateKey(new Date('2026-12-03T23:00:00Z')), '2026-12-04');
    assert.equal(localDateKey(new Date('2026-12-31T16:00:00Z')), '2027-01-01');
    process.env.TZ = 'America/Los_Angeles';
    assert.equal(localDateKey(new Date('2026-12-04T02:00:00Z')), '2026-12-03');
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});
