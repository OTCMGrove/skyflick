import { Game } from '../src/core/game.js';
import { Leaderboard, MemoryStorage } from '../src/core/leaderboard.js';

export function makeGame(opts = {}) {
  const storage = opts.storage ?? new MemoryStorage();
  const leaderboard = new Leaderboard(storage);
  const events = [];
  let wall = 1_800_000_000_000;
  const game = new Game({
    getDay: opts.getDay ?? (() => ({ key: '2027-01-05', seed: 12345 })),
    leaderboard,
    onEvent: (type, data) => events.push({ type, data }),
    wallClock: () => (wall += 1000),
    now: 0
  });
  return { game, leaderboard, storage, events };
}

/** Advance the game in 16 ms frames until predicate(game) or the limit. Returns the time. */
export function runUntil(game, t, pred, limit = 120000, step = 16) {
  const end = t + limit;
  while (t < end) {
    if (pred(game)) return t;
    t += step;
    game.update(t);
  }
  throw new Error('runUntil timed out in state ' + game.state);
}
