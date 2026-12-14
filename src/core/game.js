import { WORLD, TIMING, REFLEX, FLICK, TRACK } from './config.js';
import { mulberry32 } from './rng.js';
import { reactionPoints, flickHitPoints, trackPoints, rankFor } from './scoring.js';
import { hitKey } from './initials.js';
import { sanitizeInitials } from './leaderboard.js';

export const BRIEFS = Object.freeze({
  reflex: { n: 1, title: 'REFLEX', text: 'Click the instant the sky flashes. Jump early and you lose the round.' },
  flick: { n: 2, title: 'FLICK', text: 'Snap to each orb: fast and dead-center scores most. Misses break your combo.' },
  track: { n: 3, title: 'TRACK', text: 'Keep your cursor on the drifting orb as long as you can.' }
});

function makePath(seed) {
  const r = mulberry32(seed);
  return {
    ax: 420 + r() * 110, ay: 220 + r() * 50,
    fx1: 0.0005 + r() * 0.0002, fx2: 0.0012 + r() * 0.0003,
    fy1: 0.0006 + r() * 0.0002, fy2: 0.0015 + r() * 0.0003,
    px: r() * Math.PI * 2, py: r() * Math.PI * 2
  };
}

/**
 * SkyFlick game state machine. Pure logic: no DOM, no clock. The UI (or a test)
 * feeds it timestamps in milliseconds, so every rule is unit-testable and a full
 * booth session can be simulated thousands of times in CI.
 *
 * States: attract -> brief(reflex) -> reflex -> brief(flick) -> flick ->
 *         brief(track) -> track -> results -> initials -> saved -> attract
 */
export class Game {
  constructor({ getDay, leaderboard = null, onEvent = () => {}, wallClock = () => Date.now(), now = 0 } = {}) {
    this.getDay = getDay ?? (() => ({ key: 'local', seed: 1 }));
    this.leaderboard = leaderboard;
    this.onEvent = onEvent;
    this.wallClock = wallClock;
    this.pointer = null;
    this.fx = [];
    this.lastUpdate = now;
    this.sessions = 0;
    this.toAttract(now);
  }

  emit(type, data) {
    try { this.onEvent(type, data); } catch { /* audio / UI hooks must never break the game */ }
  }

  enter(state, t) { this.state = state; this.stateAt = t; }

  toAttract(t) {
    this.enter('attract', t);
    this.lastInput = t;
    this.run = null;
    this.saved = null;
    this.fx.length = 0;
    this.emit('attract');
  }

  start(t) {
    const day = this.getDay();
    this.sessions++;
    this.run = {
      day: day.key,
      seed: day.seed,
      startedAt: t,
      stage: null,
      reflex: { rng: mulberry32(day.seed ^ 0x51ed), trials: [], phase: 'idle', goAt: 0, until: 0, points: 0, last: null },
      flick: { rng: mulberry32(day.seed ^ 0xf11c), endsAt: 0, target: null, hits: 0, clicks: 0, misses: 0, expired: 0, streak: 0, bestStreak: 0, points: 0, spawned: 0 },
      track: { endsAt: 0, msOn: 0, points: 0, on: false, path: makePath(day.seed ^ 0x7ac6) },
      initials: '',
      score: 0,
      stats: null,
      rank: null,
      percentile: null
    };
    this.lastInput = t;
    this.fx.length = 0;
    this.emit('start');
    this.brief('reflex', t);
  }

  brief(stage, t) {
    this.run.stage = stage;
    this.enter('brief', t);
    this.emit('stage', stage);
  }

  beginStage(t) {
    const s = this.run.stage;
    this.enter(s, t);
    if (s === 'reflex') this.nextTrial(t);
    else if (s === 'flick') { this.run.flick.endsAt = t + FLICK.duration; this.spawn(t); }
    else if (s === 'track') this.run.track.endsAt = t + TRACK.duration;
  }

  /** Live running total shown in the HUD. */
  get liveScore() {
    if (!this.run) return 0;
    return this.run.reflex.points + this.run.flick.points + this.run.track.points;
  }

  // ---------- REFLEX ----------
  nextTrial(t) {
    const r = this.run.reflex;
    if (r.trials.length >= REFLEX.trials) { this.brief('flick', t); return; }
    r.phase = 'wait';
    r.goAt = t + REFLEX.minDelay + r.rng() * (REFLEX.maxDelay - REFLEX.minDelay);
  }

  recordTrial(t, trial) {
    const r = this.run.reflex;
    trial.points = reactionPoints(trial.rt);
    r.trials.push(trial);
    r.points += trial.points;
    r.last = trial;
    r.phase = 'feedback';
    r.until = t + TIMING.feedbackMs;
  }

  reflexInput(t) {
    const r = this.run.reflex;
    if (r.phase === 'wait') { this.recordTrial(t, { rt: null, result: 'early' }); this.emit('early'); return; }
    if (r.phase !== 'go') return;
    const rt = t - r.goAt;
    if (rt < REFLEX.anticipationMs) { this.recordTrial(t, { rt: null, result: 'early' }); this.emit('early'); return; }
    this.recordTrial(t, { rt: Math.round(rt), result: 'ok' });
    this.emit('react', Math.round(rt));
  }

  // ---------- FLICK ----------
  spawn(t) {
    const f = this.run.flick;
    const prev = f.target;
    let x; let y; let tries = 0;
    do {
      x = FLICK.margin + f.rng() * (WORLD.w - 2 * FLICK.margin);
      y = FLICK.top + f.rng() * (WORLD.h - FLICK.top - FLICK.margin);
      tries++;
    } while (prev && Math.hypot(x - prev.x, y - prev.y) < FLICK.minSpawnGap && tries < 8);
    const n = f.hits;
    f.spawned++;
    f.target = {
      id: f.spawned, x, y, born: t,
      r: Math.max(FLICK.minRadius, FLICK.startRadius - FLICK.radiusDecay * n),
      life: Math.max(FLICK.minLife, FLICK.startLife - FLICK.lifeDecay * n)
    };
  }

  flickInput(x, y, t) {
    const f = this.run.flick;
    const g = f.target;
    if (!g) return;
    f.clicks++;
    const d = Math.hypot(x - g.x, y - g.y);
    if (d <= g.r) {
      const pts = flickHitPoints({ age: t - g.born, life: g.life, dist: d, radius: g.r, streak: f.streak });
      f.points += pts;
      f.hits++;
      f.streak++;
      f.bestStreak = Math.max(f.bestStreak, f.streak);
      this.fx.push({ type: 'hit', x: g.x, y: g.y, t, pts });
      this.emit('hit', { pts, streak: f.streak });
      this.spawn(t);
    } else {
      f.misses++;
      f.streak = 0;
      f.points = Math.max(0, f.points - FLICK.missPenalty);
      this.fx.push({ type: 'miss', x, y, t });
      this.emit('miss');
    }
  }

  // ---------- TRACK ----------
  trackPos(t) {
    const k = this.run.track;
    const e = Math.min(TRACK.duration, Math.max(0, t - (k.endsAt - TRACK.duration)));
    const p = k.path;
    const s = e * (1 + (e / TRACK.duration) * 0.5); // speeds up over the stage
    return {
      x: WORLD.w / 2 + p.ax * (0.75 * Math.sin(p.fx1 * s + p.px) + 0.25 * Math.sin(p.fx2 * s)),
      y: 520 + p.ay * (0.7 * Math.sin(p.fy1 * s + p.py) + 0.3 * Math.sin(p.fy2 * s + 1))
    };
  }

  // ---------- END OF RUN ----------
  finish(t) {
    const run = this.run;
    const rts = run.reflex.trials.map((x) => x.rt).filter((x) => x != null);
    const f = run.flick;
    run.score = run.reflex.points + f.points + run.track.points;
    run.stats = {
      avgReactionMs: rts.length ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : null,
      bestReactionMs: rts.length ? Math.min(...rts) : null,
      accuracy: f.clicks ? f.hits / f.clicks : 0,
      hits: f.hits,
      bestStreak: f.bestStreak,
      trackingPct: Math.min(1, run.track.msOn / TRACK.duration),
      reflexPoints: run.reflex.points,
      flickPoints: f.points,
      trackPoints: run.track.points
    };
    run.rank = rankFor(run.score);
    run.percentile = this.leaderboard ? this.leaderboard.percentile(run.score, run.day) : null;
    this.enter('results', t);
    this.lastInput = t;
    this.emit('finish', run);
  }

  typeKey(key, t) {
    const run = this.run;
    if (!run || this.state !== 'initials') return;
    this.lastInput = t;
    if (key === 'DEL') run.initials = run.initials.slice(0, -1);
    else if (key === 'OK') { if (run.initials.length > 0) this.save(t); return; }
    else if (/^[A-Z0-9]$/.test(key) && run.initials.length < 3) run.initials += key;
    else return;
    this.emit('type', key);
  }

  save(t) {
    const run = this.run;
    if (!run || this.state === 'saved') return;
    const entry = { initials: run.initials, score: run.score, day: run.day, at: this.wallClock(), stats: run.stats };
    let result = null;
    if (this.leaderboard) {
      try { result = this.leaderboard.add(entry); } catch { result = null; }
    }
    this.saved = {
      entry: result ? result.entry : { ...entry, initials: sanitizeInitials(entry.initials) },
      rankToday: result ? result.rankToday : null,
      totalToday: result ? result.totalToday : null
    };
    this.enter('saved', t);
    this.lastInput = t;
    this.emit('saved', this.saved);
  }

  // ---------- MAIN LOOP ----------
  update(t) {
    const dt = Math.min(TIMING.maxDt, Math.max(0, t - this.lastUpdate));
    this.lastUpdate = t;
    if (this.fx.length) this.fx = this.fx.filter((e) => t - e.t < 700);
    switch (this.state) {
      case 'brief':
        if (t - this.stateAt >= TIMING.briefMs) this.beginStage(t);
        break;
      case 'reflex': {
        const r = this.run.reflex;
        if (r.phase === 'wait' && t >= r.goAt) { r.phase = 'go'; r.goAt = t; this.emit('go'); } // goAt = frame it is painted
        else if (r.phase === 'go' && t - r.goAt >= REFLEX.timeoutMs) { this.recordTrial(t, { rt: null, result: 'timeout' }); this.emit('timeout'); }
        else if (r.phase === 'feedback' && t >= r.until) this.nextTrial(t);
        break;
      }
      case 'flick': {
        const f = this.run.flick;
        if (t >= f.endsAt) { f.target = null; this.brief('track', t); break; }
        if (f.target && t - f.target.born >= f.target.life) {
          f.expired++;
          f.streak = 0;
          this.fx.push({ type: 'expire', x: f.target.x, y: f.target.y, t });
          this.emit('expire');
          this.spawn(t);
        }
        break;
      }
      case 'track': {
        const k = this.run.track;
        if (t >= k.endsAt) { k.on = false; this.finish(t); break; }
        const pos = this.trackPos(t);
        const p = this.pointer;
        k.on = !!p && Math.hypot(p.x - pos.x, p.y - pos.y) <= TRACK.radius;
        if (k.on) k.msOn = Math.min(TRACK.duration, k.msOn + dt);
        k.points = trackPoints(k.msOn);
        break;
      }
      case 'results':
      case 'initials':
        if (t - this.lastInput >= TIMING.idleMs) this.save(t); // player walked away: keep their score
        break;
      case 'saved':
        if (t - this.stateAt >= TIMING.savedMs) this.toAttract(t);
        break;
      default:
        break;
    }
  }

  // ---------- INPUT ----------
  pointerDown(x, y, t) {
    this.lastInput = t;
    this.pointer = { x, y };
    switch (this.state) {
      case 'attract': this.start(t); break;
      case 'reflex': this.reflexInput(t); break;
      case 'flick': this.flickInput(x, y, t); break;
      case 'results': if (t - this.stateAt >= TIMING.resultsLockMs) { this.enter('initials', t); this.emit('type'); } break;
      case 'initials': { const key = hitKey(x, y); if (key) this.typeKey(key, t); break; }
      case 'saved': if (t - this.stateAt >= TIMING.resultsLockMs) this.toAttract(t); break;
      default: break;
    }
  }

  pointerMove(x, y, t) {
    this.pointer = { x, y };
    if (this.state === 'results' || this.state === 'initials') this.lastInput = t;
  }

  pointerLeave() { this.pointer = null; }

  keyDown(key, t) {
    const k = key.length === 1 ? key.toUpperCase() : key;
    if (this.state === 'attract' && (k === ' ' || k === 'Enter')) { this.lastInput = t; this.start(t); return; }
    if (this.state === 'reflex' && (k === ' ' || k === 'Enter')) { this.lastInput = t; this.reflexInput(t); return; }
    if (this.state === 'results' && k === 'Enter') { this.pointerDown(-1, -1, t); return; }
    if (this.state === 'initials') {
      if (k === 'Backspace') this.typeKey('DEL', t);
      else if (k === 'Enter') this.typeKey('OK', t);
      else this.typeKey(k, t);
      return;
    }
    if (this.state === 'saved' && (k === ' ' || k === 'Enter')) this.pointerDown(-1, -1, t);
  }
}
