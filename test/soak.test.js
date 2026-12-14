import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './helpers.js';
import { Bot } from '../src/core/bot.js';
import { mulberry32 } from '../src/core/rng.js';
import { RANKS } from '../src/core/scoring.js';

// "Booth-ready" proof: simulate a long event day of back-to-back players at 60 fps
// and check every session completes, resets cleanly and nothing grows unbounded.
test('soak: 150 consecutive bot sessions complete and reset cleanly', () => {
  const { game, leaderboard } = makeGame();
  const bot = new Bot(mulberry32(7), 0.8);
  let t = 0; let completed = 0; let maxFx = 0; let sawAttract = false;
  const scores = [];
  game.onEvent = (type, data) => { if (type === 'saved') { completed++; scores.push(data.entry.score); } };
  const frames = 150 * 80 * 60; // ~80 s per session budget
  for (let i = 0; i < frames && completed < 150; i++) {
    t += 1000 / 60;
    bot.act(game, t);
    game.update(t);
    maxFx = Math.max(maxFx, game.fx.length);
    if (game.state === 'attract') { sawAttract = true; assert.equal(game.run, null); }
  }
  assert.equal(completed, 150);
  assert.ok(sawAttract);
  assert.ok(maxFx < 20, 'fx bounded: ' + maxFx);
  assert.equal(leaderboard.top(Infinity, { day: '2027-01-05' }).length, 150);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  // decent-human bot should land in the middle ranks, not max or min
  assert.ok(avg > RANKS[1].min && avg < RANKS[4].min, 'avg score ' + avg);
  // each session lasts well under 3 minutes of play
  assert.ok(t / 150 < 90000, 'avg session ms ' + t / 150);
});
