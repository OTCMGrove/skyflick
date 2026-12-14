// Autoplayer used by the in-browser soak test (?soak=1) and by the CI soak test.
// It plays like a decent human: ~170-420 ms reactions, imperfect aim, laggy tracking.
export class Bot {
  constructor(rng, skill = 0.8) {
    this.rng = rng;
    this.skill = skill;
    this.plan = null;
  }

  act(game, t) {
    const s = game.state;
    const cx = 800;
    const cy = 450;
    if (s === 'attract') { if (t - game.stateAt > 400) game.pointerDown(cx, cy, t); return; }
    if (s === 'reflex') {
      const r = game.run.reflex;
      if (r.phase !== 'go') return;
      if (!this.plan || this.plan.kind !== 'react' || this.plan.goAt !== r.goAt) {
        this.plan = { kind: 'react', goAt: r.goAt, at: r.goAt + 170 + this.rng() * 250 };
      }
      if (t >= this.plan.at) game.pointerDown(cx, cy, t);
      return;
    }
    if (s === 'flick') {
      const g = game.run.flick.target;
      if (!g) return;
      if (!this.plan || this.plan.kind !== 'flick' || this.plan.id !== g.id) {
        const err = (1 - this.skill) * g.r * 3.5 * this.rng();
        const ang = this.rng() * Math.PI * 2;
        this.plan = { kind: 'flick', id: g.id, at: g.born + 330 + this.rng() * 650, x: g.x + Math.cos(ang) * err, y: g.y + Math.sin(ang) * err };
      }
      if (t >= this.plan.at) {
        game.pointerDown(this.plan.x, this.plan.y, t);
        this.plan = { kind: 'flick', id: g.id, at: Infinity };
      }
      return;
    }
    if (s === 'track') {
      const p = game.trackPos(t);
      const lag = (1 - this.skill) * 320;
      game.pointerMove(p.x + lag * Math.sin(t / 300), p.y + lag * Math.cos(t / 370), t);
      return;
    }
    if (s === 'results') { if (t - game.stateAt > 1500) game.pointerDown(cx, cy, t); return; }
    if (s === 'initials') {
      const n = game.run.initials.length;
      if (t - game.lastInput > 250) game.typeKey(n < 3 ? 'BOT'[n] : 'OK', t);
      return;
    }
    if (s === 'saved' && t - game.stateAt > 1500) game.pointerDown(cx, cy, t);
  }
}
