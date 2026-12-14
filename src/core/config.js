// Central tuning for SkyFlick. All coordinates are in a fixed 1600x900 "world" that
// the renderer scales to any screen, so scores are comparable across booth displays.
export const WORLD = Object.freeze({ w: 1600, h: 900 });

export const TIMING = Object.freeze({
  briefMs: 1800, // instruction card before each stage
  feedbackMs: 650, // reflex result flash between trials
  idleMs: 20000, // walk-away timeout on results / initials screens (auto-save, reset)
  savedMs: 6000, // "you placed #N" screen before returning to attract mode
  resultsLockMs: 1200, // ignore accidental double clicks right after a screen appears
  maxDt: 100 // clamp frame delta so a stalled tab can't inflate tracking time
});

export const REFLEX = Object.freeze({
  trials: 5,
  minDelay: 900,
  maxDelay: 2600,
  anticipationMs: 100, // faster than human reaction = guess, counts as "too soon"
  best: 150, // at or under this = full points
  worst: 650, // at or over this = zero points
  maxPoints: 600,
  timeoutMs: 1200
});

export const FLICK = Object.freeze({
  duration: 25000,
  startLife: 1700,
  minLife: 650,
  lifeDecay: 35, // each hit makes the next orb live 35 ms shorter
  startRadius: 48,
  minRadius: 22,
  radiusDecay: 1, // ...and 1 px smaller
  hitBase: 100,
  speedBonus: 100,
  precisionBonus: 50,
  missPenalty: 25,
  comboStep: 5,
  maxMultiplier: 2,
  margin: 90,
  top: 150, // keep orbs below the HUD
  minSpawnGap: 220 // force a real flick between consecutive orbs
});

export const TRACK = Object.freeze({ duration: 15000, radius: 52, pointsPerSecond: 200 });

export const STAGES = Object.freeze(['reflex', 'flick', 'track']);
