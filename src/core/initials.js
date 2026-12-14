import { WORLD } from './config.js';

// Arcade-style initials pad that works with a mouse or touchscreen only
// (booths often have no keyboard). Pure layout so it is unit-testable.
const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 'DEL', 'OK'];
const COLS = 10;
const W = 96;
const H = 76;
const GAP = 12;
const X0 = (WORLD.w - (COLS * W + (COLS - 1) * GAP)) / 2;
const Y0 = 430;

export const KEY_LAYOUT = Object.freeze(
  KEYS.map((key, i) => Object.freeze({
    key,
    x: X0 + (i % COLS) * (W + GAP),
    y: Y0 + Math.floor(i / COLS) * (H + GAP),
    w: W,
    h: H
  }))
);

export function hitKey(x, y) {
  for (const k of KEY_LAYOUT) {
    if (x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) return k.key;
  }
  return null;
}
