import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hashString, dailySeed, localDayKey } from '../src/core/rng.js';

test('mulberry32 is deterministic and in [0,1)', () => {
  const a = mulberry32(42); const b = mulberry32(42);
  for (let i = 0; i < 1000; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
  assert.notEqual(mulberry32(1)(), mulberry32(2)());
});

test('daily seed is stable per local day and changes across days', () => {
  const d1 = dailySeed(new Date(2027, 0, 5, 9, 0));
  const d2 = dailySeed(new Date(2027, 0, 5, 23, 59));
  const d3 = dailySeed(new Date(2027, 0, 6, 0, 1));
  assert.equal(d1.key, '2027-01-05');
  assert.equal(d1.seed, d2.seed);
  assert.notEqual(d1.seed, d3.seed);
  assert.equal(localDayKey(new Date(2027, 10, 9)), '2027-11-09');
  assert.equal(hashString('a'), hashString('a'));
});
