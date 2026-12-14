import test from 'node:test';
import assert from 'node:assert/strict';
import { reactionPoints, comboMultiplier, flickHitPoints, trackPoints, rankFor, RANKS, MAX_REFLEX_POINTS, MAX_TRACK_POINTS } from '../src/core/scoring.js';
import { REFLEX, FLICK, TRACK } from '../src/core/config.js';

test('reaction points: bounds, monotonic, invalid input', () => {
  assert.equal(reactionPoints(REFLEX.best), REFLEX.maxPoints);
  assert.equal(reactionPoints(100), REFLEX.maxPoints);
  assert.equal(reactionPoints(REFLEX.worst), 0);
  assert.equal(reactionPoints(5000), 0);
  assert.equal(reactionPoints(null), 0);
  assert.equal(reactionPoints(NaN), 0);
  let prev = Infinity;
  for (let rt = 150; rt <= 650; rt += 10) { const p = reactionPoints(rt); assert.ok(p <= prev); prev = p; }
  assert.equal(reactionPoints(400), 300);
  assert.equal(MAX_REFLEX_POINTS, 3000);
});

test('combo multiplier steps every 5 hits and caps', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.equal(comboMultiplier(4), 1);
  assert.equal(comboMultiplier(5), 1.5);
  assert.equal(comboMultiplier(10), 2);
  assert.equal(comboMultiplier(100), FLICK.maxMultiplier);
  assert.equal(FLICK.maxMultiplier, 2);
  assert.equal(comboMultiplier(-3), 1);
});

test('flick points reward speed and precision and clamp odd input', () => {
  const perfect = flickHitPoints({ age: 0, life: 1000, dist: 0, radius: 40, streak: 0 });
  const slowEdge = flickHitPoints({ age: 999, life: 1000, dist: 40, radius: 40, streak: 0 });
  assert.equal(perfect, 250);
  assert.ok(slowEdge >= 100 && slowEdge < 102);
  // event timestamp slightly before spawn frame must not exceed max
  assert.equal(flickHitPoints({ age: -20, life: 1000, dist: 0, radius: 40, streak: 0 }), 250);
  assert.equal(flickHitPoints({ age: 0, life: 1000, dist: 0, radius: 40, streak: 10 }), 500);
});

test('track points cap at the stage length', () => {
  assert.equal(trackPoints(0), 0);
  assert.equal(trackPoints(1000), TRACK.pointsPerSecond);
  assert.equal(trackPoints(10 ** 9), MAX_TRACK_POINTS);
  assert.equal(trackPoints(-50), 0);
});

test('rank titles ascend with score', () => {
  assert.equal(rankFor(0), RANKS[0].title);
  assert.equal(rankFor(RANKS[2].min), RANKS[2].title);
  assert.equal(rankFor(10 ** 6), RANKS[RANKS.length - 1].title);
});
