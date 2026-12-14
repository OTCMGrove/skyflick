import { REFLEX, FLICK, TRACK } from './config.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Points for one reflex trial. null (early / timeout) scores 0. */
export function reactionPoints(rt) {
  if (rt == null || !Number.isFinite(rt)) return 0;
  if (rt <= REFLEX.best) return REFLEX.maxPoints;
  if (rt >= REFLEX.worst) return 0;
  return Math.round((REFLEX.maxPoints * (REFLEX.worst - rt)) / (REFLEX.worst - REFLEX.best));
}

/** x1, x1.5, x2 ... capped, stepping up every comboStep consecutive hits. */
export function comboMultiplier(streak) {
  return Math.min(FLICK.maxMultiplier, 1 + Math.floor(Math.max(0, streak) / FLICK.comboStep) * 0.5);
}

/** A flick hit rewards speed (how early in the orb's life) and precision (distance to center). */
export function flickHitPoints({ age, life, dist, radius, streak }) {
  const speed = clamp01(1 - age / life);
  const precision = clamp01(1 - dist / radius);
  const base = FLICK.hitBase + FLICK.speedBonus * speed + FLICK.precisionBonus * precision;
  return Math.round(base * comboMultiplier(streak));
}

export function trackPoints(msOnTarget) {
  const ms = Math.min(TRACK.duration, Math.max(0, msOnTarget));
  return Math.round((ms / 1000) * TRACK.pointsPerSecond);
}

export const MAX_REFLEX_POINTS = REFLEX.trials * REFLEX.maxPoints;
export const MAX_TRACK_POINTS = trackPoints(TRACK.duration);

export const RANKS = Object.freeze([
  { min: 0, title: 'Cloud Hopper' },
  { min: 5000, title: 'Storm Chaser' },
  { min: 9000, title: 'Sky Sniper' },
  { min: 13000, title: 'Jet Stream' },
  { min: 17000, title: "Sky's The Limit" }
]);

export function rankFor(score) {
  let title = RANKS[0].title;
  for (const r of RANKS) if (score >= r.min) title = r.title;
  return title;
}
