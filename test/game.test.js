import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, runUntil } from './helpers.js';
import { TIMING, REFLEX, FLICK, TRACK, WORLD } from '../src/core/config.js';
import { KEY_LAYOUT, hitKey } from '../src/core/initials.js';

const center = (k) => [k.x + k.w / 2, k.y + k.h / 2];

test('attract -> reflex brief on first click; brief ignores clicks', () => {
  const { game } = makeGame();
  assert.equal(game.state, 'attract');
  game.pointerDown(10, 10, 100);
  assert.equal(game.state, 'brief');
  assert.equal(game.run.stage, 'reflex');
  game.pointerDown(10, 10, 200);
  assert.equal(game.state, 'brief');
  runUntil(game, 200, (g) => g.state === 'reflex');
});

test('reflex: early click, anticipation guard, timeout and valid reaction', () => {
  const { game, events } = makeGame();
  game.pointerDown(0, 0, 0);
  let t = runUntil(game, 0, (g) => g.state === 'reflex');
  const r = game.run.reflex;
  // 1) early click while waiting
  game.pointerDown(0, 0, t + 1);
  assert.equal(r.trials[0].result, 'early');
  assert.equal(r.trials[0].points, 0);
  // 2) anticipation: click 50 ms after go
  t = runUntil(game, t + 1, (g) => g.run.reflex.phase === 'go');
  game.pointerDown(0, 0, r.goAt + 50);
  assert.equal(r.trials[1].result, 'early');
  // 3) timeout
  t = runUntil(game, r.goAt + 50, (g) => g.run.reflex.phase === 'go');
  t = runUntil(game, t, (g) => g.run.reflex.trials.length === 3);
  assert.equal(r.trials[2].result, 'timeout');
  // 4) valid 250 ms reaction
  t = runUntil(game, t, (g) => g.run.reflex.phase === 'go');
  game.pointerDown(0, 0, r.goAt + 250);
  assert.deepEqual([r.trials[3].result, r.trials[3].rt, r.trials[3].points], ['ok', 250, 480]);
  assert.ok(events.some((e) => e.type === 'react' && e.data === 250));
  // 5) Space bar works as a click
  t = runUntil(game, r.goAt + 250, (g) => g.run.reflex.phase === 'go');
  game.keyDown(' ', r.goAt + 300);
  assert.equal(r.trials[4].rt, 300);
  runUntil(game, r.goAt + 300, (g) => g.state === 'brief' && g.run.stage === 'flick');
  assert.equal(r.trials.length, REFLEX.trials);
});

function toFlick() {
  const ctx = makeGame();
  const { game } = ctx;
  game.pointerDown(0, 0, 0);
  let t = runUntil(game, 0, (g) => g.state === 'reflex');
  while (game.state !== 'flick') {
    if (game.state === 'reflex' && game.run.reflex.phase === 'go') game.pointerDown(0, 0, t);
    t += 16; game.update(t);
  }
  return { ...ctx, t };
}

test('flick: hits score, combos build, misses and expiries break streak, orbs ramp difficulty', () => {
  const { game, t: t0 } = toFlick();
  const f = game.run.flick;
  let t = t0;
  for (let i = 0; i < 6; i++) {
    t += 100; game.update(t);
    const g = f.target;
    game.pointerDown(g.x, g.y, t);
  }
  assert.equal(f.hits, 6);
  assert.equal(f.streak, 6);
  assert.ok(f.target.r < FLICK.startRadius && f.target.life < FLICK.startLife);
  const before = f.points;
  game.pointerDown(f.target.x + 500, f.target.y, t + 10); // way off
  assert.equal(f.streak, 0);
  assert.equal(f.misses, 1);
  assert.equal(f.points, before - FLICK.missPenalty);
  assert.equal(f.clicks, 7);
  const id = f.target.id;
  t = runUntil(game, t + 10, (g) => g.run.flick.target && g.run.flick.target.id !== id);
  assert.equal(f.expired, 1);
  for (const target of [f.target]) {
    assert.ok(target.x >= FLICK.margin && target.x <= WORLD.w - FLICK.margin);
    assert.ok(target.y >= FLICK.top && target.y <= WORLD.h - FLICK.margin);
  }
  runUntil(game, t, (g) => g.state === 'brief' && g.run.stage === 'track', FLICK.duration + 1000);
  assert.equal(f.target, null);
});

test('flick points never go negative', () => {
  const { game, t } = toFlick();
  for (let i = 0; i < 5; i++) game.pointerDown(-500, -500, t + i);
  assert.equal(game.run.flick.points, 0);
});

test('same daily seed = identical orb sequence for every player (fair leaderboard)', () => {
  const a = toFlick(); const b = toFlick();
  const seqA = []; const seqB = [];
  for (const [ctx, seq] of [[a, seqA], [b, seqB]]) {
    let t = ctx.t;
    for (let i = 0; i < 10; i++) { const g = ctx.game.run.flick.target; seq.push([g.x, g.y]); t += 37 * (seq === seqA ? 1 : 3); ctx.game.pointerDown(g.x, g.y, t); }
  }
  assert.deepEqual(seqA, seqB);
  const other = makeGame({ getDay: () => ({ key: 'x', seed: 999 }) }).game;
  other.pointerDown(0, 0, 0); other.beginStage(10); // jump straight in
  other.run.stage = 'flick'; other.beginStage(20);
  assert.notDeepEqual([other.run.flick.target.x, other.run.flick.target.y], seqA[0]);
});

test('track: time on target accrues only while on target and dt is clamped', () => {
  const { game, t: t0 } = toFlick();
  let t = runUntil(game, t0, (g) => g.state === 'track', FLICK.duration + 5000);
  const k = game.run.track;
  for (let i = 0; i < 60; i++) { t += 16; const p = game.trackPos(t); game.pointerMove(p.x, p.y, t); game.update(t); }
  assert.ok(Math.abs(k.msOn - 60 * 16) <= 16, 'on-target ms ' + k.msOn);
  const on = k.msOn;
  for (let i = 0; i < 30; i++) { t += 16; game.pointerMove(-999, -999, t); game.update(t); }
  assert.equal(k.msOn, on);
  const p = game.trackPos(t + 5000); game.pointerMove(p.x, p.y, t + 5000); game.update(t + 5000); // stalled tab
  assert.ok(k.msOn - on <= TIMING.maxDt);
  for (let s = 0; s < TRACK.duration; s += 500) { const q = game.trackPos(t + s); assert.ok(q.x > 150 && q.x < WORLD.w - 150 && q.y > 200 && q.y < WORLD.h - 50); }
  runUntil(game, t + 5000, (g) => g.state === 'results', TRACK.duration + 1000);
  const st = game.run.stats;
  assert.equal(game.run.score, st.reflexPoints + st.flickPoints + st.trackPoints);
  assert.ok(st.trackingPct > 0 && st.trackingPct <= 1);
  assert.ok(typeof game.run.rank === 'string');
});

function toResults() {
  const ctx = toFlick();
  const t = runUntil(ctx.game, ctx.t, (g) => g.state === 'results', 60000);
  return { ...ctx, t };
}

test('initials pad: mouse-only entry, delete, cap at 3, save and rank', () => {
  const { game, leaderboard, t: t0 } = toResults();
  let t = t0;
  game.pointerDown(0, 0, t + 100); // results lock: ignored
  assert.equal(game.state, 'results');
  t += TIMING.resultsLockMs + 10;
  game.pointerDown(0, 0, t);
  assert.equal(game.state, 'initials');
  const k = Object.fromEntries(KEY_LAYOUT.map((x) => [x.key, x]));
  for (const key of ['C', '9', 'X', 'DEL', 'G', 'Z']) game.pointerDown(...center(k[key]), (t += 50));
  assert.equal(game.run.initials, 'C9G');
  assert.equal(hitKey(0, 0), null);
  game.pointerDown(...center(k.OK), (t += 50));
  assert.equal(game.state, 'saved');
  assert.equal(game.saved.rankToday, 1);
  assert.equal(leaderboard.top(1)[0].initials, 'C9G');
  assert.equal(leaderboard.top(1)[0].score, game.run.score);
});

test('OK with no initials does nothing; keyboard entry works', () => {
  const { game, t: t0 } = toResults();
  let t = t0 + TIMING.resultsLockMs + 1;
  game.keyDown('Enter', t);
  assert.equal(game.state, 'initials');
  game.keyDown('Enter', (t += 10));
  assert.equal(game.state, 'initials');
  for (const ch of ['a', 'b', 'Backspace', 'c', 'd', 'e']) game.keyDown(ch, (t += 10));
  assert.equal(game.run.initials, 'ACD');
});

test('walk-away: idle player is auto-saved as ??? and booth resets to attract', () => {
  const { game, leaderboard, t: t0 } = toResults();
  let t = runUntil(game, t0, (g) => g.state === 'saved', TIMING.idleMs + 1000);
  assert.equal(leaderboard.top(1)[0].initials, '???');
  t = runUntil(game, t, (g) => g.state === 'attract', TIMING.savedMs + 1000);
  assert.equal(game.run, null);
  assert.equal(game.fx.length, 0);
});

test('a hook that throws cannot break the game', () => {
  const { game } = makeGame();
  game.onEvent = () => { throw new Error('audio blew up'); };
  game.pointerDown(0, 0, 0);
  assert.equal(game.state, 'brief');
});
