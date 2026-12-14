import test from 'node:test';
import assert from 'node:assert/strict';
import { Leaderboard, MemoryStorage, sanitizeInitials } from '../src/core/leaderboard.js';

test('initials are sanitized and filtered', () => {
  assert.equal(sanitizeInitials('abc'), 'ABC');
  assert.equal(sanitizeInitials('a-b c d'), 'ABC');
  assert.equal(sanitizeInitials(''), '???');
  assert.equal(sanitizeInitials(null), '???');
  assert.equal(sanitizeInitials('ass'), '***');
  assert.equal(sanitizeInitials('<script>'), 'SCR');
});

test('sorted by score, ties broken by earliest time; ranks reported', () => {
  const lb = new Leaderboard(new MemoryStorage());
  lb.add({ initials: 'AAA', score: 500, day: 'd1', at: 1 });
  lb.add({ initials: 'BBB', score: 900, day: 'd1', at: 2 });
  const r = lb.add({ initials: 'CCC', score: 500, day: 'd1', at: 3 });
  assert.deepEqual(lb.top(10).map((e) => e.initials), ['BBB', 'AAA', 'CCC']);
  assert.equal(r.rankToday, 3);
  assert.equal(r.totalToday, 3);
  assert.equal(r.persisted, true);
});

test('daily filter, percentile and highlights', () => {
  const lb = new Leaderboard(new MemoryStorage());
  lb.add({ initials: 'OLD', score: 99999, day: 'd0', at: 1 });
  lb.add({ initials: 'AAA', score: 100, day: 'd1', at: 2, stats: { bestReactionMs: 210, accuracy: 0.8, bestStreak: 7 } });
  lb.add({ initials: 'BBB', score: 300, day: 'd1', at: 3, stats: { bestReactionMs: 190, accuracy: 0.6, bestStreak: 12 } });
  assert.deepEqual(lb.top(5, { day: 'd1' }).map((e) => e.initials), ['BBB', 'AAA']);
  assert.equal(lb.percentile(200, 'd1'), 50);
  assert.equal(lb.percentile(200, 'nobody'), null);
  const h = lb.dayHighlights('d1');
  assert.equal(h.players, 2);
  assert.deepEqual(h.fastestReaction, { v: 190, initials: 'BBB' });
  assert.deepEqual(h.bestAccuracy, { v: 0.8, initials: 'AAA' });
  assert.deepEqual(h.bestStreak, { v: 12, initials: 'BBB' });
});

test('storage is bounded: all of today kept, older days trimmed', () => {
  const lb = new Leaderboard(new MemoryStorage(), { keepOtherDays: 3, maxToday: 50 });
  for (let i = 0; i < 10; i++) lb.add({ initials: 'OLD', score: i, day: 'd0', at: i });
  for (let i = 0; i < 60; i++) lb.add({ initials: 'NEW', score: i, day: 'd1', at: 100 + i });
  const all = lb.all();
  assert.equal(all.filter((e) => e.day === 'd1').length, 50);
  assert.equal(all.filter((e) => e.day === 'd0').length, 3);
});

test('corrupted or failing storage never throws', () => {
  const s = new MemoryStorage();
  s.setItem('skyflick.v1.scores', '{not json');
  const lb = new Leaderboard(s);
  assert.deepEqual(lb.all(), []);
  s.setItem('skyflick.v1.scores', JSON.stringify([{ bogus: true }, null, 5]));
  assert.deepEqual(lb.all(), []);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } };
  const lb2 = new Leaderboard(broken);
  assert.deepEqual(lb2.all(), []);
  assert.equal(lb2.add({ initials: 'X', score: 1, day: 'd' }).persisted, false);
});

test('clearDay / clearAll and CSV export', () => {
  const lb = new Leaderboard(new MemoryStorage());
  lb.add({ initials: 'AAA', score: 10, day: 'd1', at: 0, stats: { avgReactionMs: 250, accuracy: 0.5, trackingPct: 0.25, bestStreak: 4 } });
  lb.add({ initials: 'BBB', score: 20, day: 'd2', at: 0 });
  const csv = lb.toCSV().split('\n');
  assert.equal(csv[0], 'rank,initials,score,day,time_utc,avg_reaction_ms,accuracy_pct,tracking_pct,best_streak');
  assert.match(csv[2], /^2,AAA,10,d1,1970-01-01T00:00:00.000Z,250,50,25,4$/);
  lb.clearDay('d1');
  assert.deepEqual(lb.top(9).map((e) => e.initials), ['BBB']);
  lb.clearAll();
  assert.equal(lb.all().length, 0);
});
