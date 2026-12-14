import { WORLD, TIMING, REFLEX, FLICK, TRACK } from '../core/config.js';
import { BRIEFS } from '../core/game.js';
import { KEY_LAYOUT } from '../core/initials.js';
import { comboMultiplier, RANKS } from '../core/scoring.js';

// All art is procedural (gradients, circles, text): no third-party assets.
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const C = { ice: '#e8f6ff', accent: '#3fb6ff', gold: '#ffd166', warn: '#ff6b6b', good: '#5ef0a0', ink: '#06182c' };

function makeClouds(n) {
  const out = [];
  let s = 1234567;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) out.push({ x: r() * WORLD.w, y: 120 + r() * 700, k: 0.5 + r() * 1.3, v: 0.004 + r() * 0.012, a: 0.06 + r() * 0.12 });
  return out;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const clouds = makeClouds(16);
  const view = { scale: 1, ox: 0, oy: 0, dpr: 1 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    view.dpr = dpr;
    view.scale = Math.min(canvas.width / WORLD.w, canvas.height / WORLD.h);
    view.ox = (canvas.width - WORLD.w * view.scale) / 2;
    view.oy = (canvas.height - WORLD.h * view.scale) / 2;
  }

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * view.dpr;
    const py = (clientY - rect.top) * view.dpr;
    return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
  }

  const text = (str, x, y, size, color = C.ice, align = 'center', weight = 700) => {
    ctx.font = weight + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  };
  const box = (x, y, w, h, r, fill, stroke) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
  };
  const circle = (x, y, r, fill, stroke, lw = 3) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };

  function sky(top, bottom, t, cloudAlpha = 1) {
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    for (const c of clouds) {
      const x = ((c.x + t * c.v * c.k * 4) % (WORLD.w + 400)) - 200;
      ctx.globalAlpha = c.a * cloudAlpha;
      circle(x, c.y, 50 * c.k, '#ffffff');
      circle(x + 55 * c.k, c.y - 18 * c.k, 62 * c.k, '#ffffff');
      circle(x + 115 * c.k, c.y, 48 * c.k, '#ffffff');
      box(x, c.y, 115 * c.k, 46 * c.k, 23 * c.k, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  function orb(x, y, r, color, lifeFrac) {
    const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2);
    glow.addColorStop(0, color + 'aa');
    glow.addColorStop(1, color + '00');
    circle(x, y, r * 2.2, glow);
    circle(x, y, r, 'rgba(255,255,255,0.12)', color, 4);
    circle(x, y, r * 0.55, null, color, 3);
    circle(x, y, Math.max(3, r * 0.16), color);
    if (lifeFrac != null) {
      ctx.beginPath();
      ctx.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeFrac);
      ctx.strokeStyle = lifeFrac < 0.3 ? C.warn : C.gold;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  function hud(game, t, label, frac) {
    box(0, 0, WORLD.w, 96, 0, 'rgba(3,14,28,0.55)');
    text('SCORE', 40, 30, 22, C.accent, 'left');
    text(String(game.liveScore), 40, 64, 40, C.ice, 'left', 800);
    text(label, WORLD.w / 2, 32, 26, C.ice, 'center', 800);
    if (frac != null) {
      box(WORLD.w / 2 - 260, 58, 520, 16, 8, 'rgba(255,255,255,0.15)');
      box(WORLD.w / 2 - 260, 58, Math.max(16, 520 * frac), 16, 8, frac < 0.2 ? C.warn : C.accent);
    }
  }

  function trialDots(trials) {
    for (let i = 0; i < REFLEX.trials; i++) {
      const tr = trials[i];
      const col = !tr ? 'rgba(255,255,255,0.2)' : tr.result === 'ok' ? C.good : C.warn;
      circle(WORLD.w / 2 - 120 + i * 60, 820, 16, col);
    }
  }

  function list(entries, x, y, w, highlightId, max) {
    entries.slice(0, max).forEach((e, i) => {
      const yy = y + i * 54;
      box(x, yy, w, 46, 12, e.id === highlightId ? 'rgba(255,209,102,0.35)' : 'rgba(255,255,255,0.07)');
      text(String(i + 1), x + 34, yy + 23, 24, i === 0 ? C.gold : C.accent, 'center', 800);
      text(e.initials, x + 80, yy + 23, 26, C.ice, 'left', 800);
      text(String(e.score), x + w - 22, yy + 23, 26, C.ice, 'right', 700);
    });
  }

  function statCard(x, y, title, big, small) {
    box(x, y, 300, 170, 18, 'rgba(255,255,255,0.08)', 'rgba(63,182,255,0.5)');
    text(title, x + 150, y + 32, 22, C.accent);
    text(big, x + 150, y + 88, 46, C.ice, 'center', 800);
    text(small, x + 150, y + 138, 20, 'rgba(232,246,255,0.75)', 'center', 500);
  }

  function draw(game, t, extra) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#020a14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD.w, WORLD.h);
    ctx.clip();
    const run = game.run;
    const pulse = 0.6 + 0.4 * Math.sin(t / 260);

    switch (game.state) {
      case 'attract': {
        sky('#12477a', '#3fb6ff', t);
        text('SKYFLICK', 560, 250, 150, C.ice, 'center', 900);
        text('3 gamer skills. 60 seconds. One daily board.', 560, 345, 34, C.ice, 'center', 500);
        ['1  REFLEX', '2  FLICK', '3  TRACK'].forEach((s, i) => { box(170 + i * 270, 410, 240, 70, 35, 'rgba(3,14,28,0.35)', C.accent); text(s, 290 + i * 270, 445, 28); });
        ctx.globalAlpha = pulse;
        text('CLICK OR TAP ANYWHERE TO PLAY', 560, 600, 44, C.gold, 'center', 900);
        ctx.globalAlpha = 1;
        text("Today's pattern is the same for everyone: " + (extra.dayKey || ''), 560, 680, 24, C.ice, 'center', 500);
        box(1040, 150, 480, 600, 24, 'rgba(3,14,28,0.45)');
        text("TODAY'S TOP 5", 1280, 200, 32, C.gold, 'center', 900);
        if (extra.top5.length) list(extra.top5, 1070, 240, 420, null, 5);
        else text('Be the first on the board!', 1280, 320, 26);
        text(extra.players + ' players today', 1280, 700, 22, C.ice, 'center', 500);
        break;
      }
      case 'brief': {
        const b = BRIEFS[run.stage];
        sky('#0b2a4a', '#1d6fb8', t);
        text('STAGE ' + b.n + ' / 3', WORLD.w / 2, 300, 34, C.accent, 'center', 800);
        text(b.title, WORLD.w / 2, 400, 130, C.ice, 'center', 900);
        text(b.text, WORLD.w / 2, 510, 34, C.ice, 'center', 500);
        const frac = Math.min(1, (t - game.stateAt) / TIMING.briefMs);
        box(WORLD.w / 2 - 300, 600, 600, 18, 9, 'rgba(255,255,255,0.15)');
        box(WORLD.w / 2 - 300, 600, Math.max(18, 600 * frac), 18, 9, C.gold);
        text('Score so far: ' + game.liveScore, WORLD.w / 2, 700, 28, C.ice, 'center', 600);
        break;
      }
      case 'reflex': {
        const r = run.reflex;
        if (r.phase === 'go') {
          sky('#ffffff', '#bfe9ff', t, 0.4);
          text('CLICK!', WORLD.w / 2, WORLD.h / 2, 220, C.ink, 'center', 900);
        } else {
          sky('#030f1d', '#0b2a4a', t, 0.5);
          if (r.phase === 'feedback' && r.last) {
            const L = r.last;
            if (L.result === 'ok') {
              text(L.rt + ' ms', WORLD.w / 2, WORLD.h / 2 - 30, 150, C.good, 'center', 900);
              text('+' + L.points, WORLD.w / 2, WORLD.h / 2 + 80, 50, C.gold, 'center', 800);
            } else {
              text(L.result === 'early' ? 'TOO SOON!' : 'TOO SLOW!', WORLD.w / 2, WORLD.h / 2, 130, C.warn, 'center', 900);
            }
          } else {
            text('Wait for the flash…', WORLD.w / 2, WORLD.h / 2, 70, 'rgba(232,246,255,0.8)', 'center', 700);
          }
        }
        hud(game, t, 'REFLEX  ' + Math.min(r.trials.length + 1, REFLEX.trials) + ' / ' + REFLEX.trials, null);
        trialDots(r.trials);
        break;
      }
      case 'flick': {
        const f = run.flick;
        sky('#12477a', '#3fb6ff', t);
        for (const e of game.fx) {
          const k = (t - e.t) / 700;
          ctx.globalAlpha = Math.max(0, 1 - k);
          if (e.type === 'hit') { circle(e.x, e.y, 30 + k * 60, null, C.gold, 4); text('+' + e.pts, e.x, e.y - 40 - k * 50, 34, C.gold, 'center', 900); }
          if (e.type === 'miss') { ctx.strokeStyle = C.warn; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(e.x - 14, e.y - 14); ctx.lineTo(e.x + 14, e.y + 14); ctx.moveTo(e.x + 14, e.y - 14); ctx.lineTo(e.x - 14, e.y + 14); ctx.stroke(); }
          if (e.type === 'expire') circle(e.x, e.y, 40 - k * 30, null, 'rgba(255,255,255,0.6)', 3);
        }
        ctx.globalAlpha = 1;
        if (f.target) orb(f.target.x, f.target.y, f.target.r, '#ffffff', Math.max(0, 1 - (t - f.target.born) / f.target.life));
        hud(game, t, 'FLICK', Math.max(0, (f.endsAt - t) / FLICK.duration));
        const mult = comboMultiplier(f.streak);
        text('x' + mult.toFixed(1), WORLD.w - 40, 36, 36, mult > 1 ? C.gold : C.ice, 'right', 900);
        text(f.streak + ' streak · ' + (f.clicks ? Math.round((100 * f.hits) / f.clicks) : 100) + '% acc', WORLD.w - 40, 72, 22, C.ice, 'right', 500);
        break;
      }
      case 'track': {
        const k = run.track;
        sky('#0b2a4a', '#3fb6ff', t);
        const p = game.trackPos(t);
        orb(p.x, p.y, TRACK.radius, k.on ? '#5ef0a0' : '#ffffff', null);
        if (k.on) circle(p.x, p.y, TRACK.radius + 16 + 6 * pulse, null, C.good, 3);
        hud(game, t, 'TRACK', Math.max(0, (k.endsAt - t) / TRACK.duration));
        text('ON TARGET ' + Math.round((100 * k.msOn) / TRACK.duration) + '%', WORLD.w - 40, 48, 30, k.on ? C.good : C.ice, 'right', 800);
        break;
      }
      case 'results': {
        const s = run.stats;
        sky('#12477a', '#3fb6ff', t);
        text('RUN COMPLETE', WORLD.w / 2, 110, 40, C.accent, 'center', 800);
        text(String(run.score), WORLD.w / 2, 215, 140, C.ice, 'center', 900);
        text(run.rank, WORLD.w / 2, 315, 52, C.gold, 'center', 900);
        const next = RANKS.find((x) => x.min > run.score);
        text(next ? (next.min - run.score) + ' points to ' + next.title : 'Top rank reached!', WORLD.w / 2, 370, 24, C.ice, 'center', 500);
        statCard(150, 430, 'REACTION', s.avgReactionMs != null ? s.avgReactionMs + ' ms' : '—', s.bestReactionMs != null ? 'best ' + s.bestReactionMs + ' ms' : 'no clean reactions');
        statCard(490, 430, 'FLICK', s.hits + ' hits', Math.round(s.accuracy * 100) + '% accuracy · best streak ' + s.bestStreak);
        statCard(830, 430, 'TRACK', Math.round(s.trackingPct * 100) + '%', 'time on target');
        statCard(1170, 430, 'TODAY', run.percentile == null ? 'FIRST!' : 'Top ' + Math.max(1, 100 - run.percentile) + '%', run.percentile == null ? 'first player today' : 'beat ' + run.percentile + '% of players');
        if (t - game.stateAt >= TIMING.resultsLockMs) { ctx.globalAlpha = pulse; text('CLICK TO PUT YOUR INITIALS ON THE BOARD', WORLD.w / 2, 720, 38, C.gold, 'center', 900); ctx.globalAlpha = 1; }
        text('Auto-saves if you walk away', WORLD.w / 2, 790, 20, C.ice, 'center', 500);
        break;
      }
      case 'initials': {
        sky('#0b2a4a', '#1d6fb8', t);
        text('ENTER YOUR INITIALS', WORLD.w / 2, 110, 48, C.ice, 'center', 900);
        text(run.score + ' pts · ' + run.rank, WORLD.w / 2, 170, 28, C.gold, 'center', 700);
        for (let i = 0; i < 3; i++) {
          const ch = run.initials[i] || '';
          const active = i === run.initials.length;
          box(WORLD.w / 2 - 190 + i * 130, 220, 110, 150, 18, 'rgba(255,255,255,0.1)', active ? C.gold : C.accent);
          text(ch || (active && pulse > 0.8 ? '_' : ''), WORLD.w / 2 - 135 + i * 130, 297, 96, C.ice, 'center', 900);
        }
        for (const k of KEY_LAYOUT) {
          const special = k.key === 'OK' || k.key === 'DEL';
          box(k.x, k.y, k.w, k.h, 14, k.key === 'OK' ? 'rgba(94,240,160,0.3)' : 'rgba(255,255,255,0.1)', special ? C.gold : 'rgba(63,182,255,0.6)');
          text(k.key, k.x + k.w / 2, k.y + k.h / 2, special ? 28 : 36, C.ice, 'center', 800);
        }
        break;
      }
      case 'saved': {
        const sv = game.saved;
        sky('#12477a', '#3fb6ff', t);
        text(sv.rankToday ? '#' + sv.rankToday : 'SAVED', 420, 300, 200, C.gold, 'center', 900);
        text(sv.rankToday ? 'of ' + sv.totalToday + ' players today' : 'Thanks for playing!', 420, 430, 36, C.ice, 'center', 600);
        text(sv.entry.initials + ' · ' + sv.entry.score, 420, 500, 44, C.ice, 'center', 800);
        ctx.globalAlpha = pulse;
        text('NEXT PLAYER: CLICK TO START', 420, 640, 34, C.gold, 'center', 900);
        ctx.globalAlpha = 1;
        box(860, 90, 660, 720, 24, 'rgba(3,14,28,0.45)');
        text("TODAY'S TOP 10", 1190, 140, 32, C.gold, 'center', 900);
        list(extra.top10, 890, 180, 600, sv.entry.id, 10);
        break;
      }
      default: break;
    }
    if (extra.overlay) {
      box(20, WORLD.h - 70, 760, 50, 12, 'rgba(255,107,107,0.85)');
      text(extra.overlay, 40, WORLD.h - 45, 22, '#fff', 'left', 700);
    }
    ctx.restore();
  }

  resize();
  return { resize, toWorld, draw, view };
}
