// Offline-first local leaderboard. Works with any Storage-like object
// (window.localStorage at the booth, MemoryStorage in tests / soak mode).

const BLOCKED = new Set([
  'ASS', 'FUK', 'FUC', 'FCK', 'FKU', 'FKN', 'SEX', 'DIK', 'DIC', 'KKK', 'NIG', 'NGR', 'FAG',
  'CUM', 'TIT', 'CNT', 'KYS', 'JIZ', 'PUS', 'SHT', 'WTF', 'XXX', 'HOE', 'POO', 'PEE'
]);

export function sanitizeInitials(raw) {
  const s = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  if (!s) return '???';
  if (BLOCKED.has(s)) return '***';
  return s;
}

export class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}

export function compareEntries(a, b) {
  return b.score - a.score || a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function isValid(e) {
  return !!e && typeof e === 'object' && typeof e.score === 'number' && Number.isFinite(e.score) &&
    typeof e.day === 'string' && typeof e.initials === 'string' && typeof e.id === 'string';
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
function pickStats(s) {
  const st = s || {};
  return {
    avgReactionMs: num(st.avgReactionMs),
    bestReactionMs: num(st.bestReactionMs),
    accuracy: num(st.accuracy),
    trackingPct: num(st.trackingPct),
    hits: num(st.hits),
    bestStreak: num(st.bestStreak)
  };
}

function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s; // spreadsheet formula injection guard
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export class Leaderboard {
  constructor(storage, { key = 'skyflick.v1.scores', keepOtherDays = 200, maxToday = 2000 } = {}) {
    this.storage = storage;
    this.key = key;
    this.keepOtherDays = keepOtherDays;
    this.maxToday = maxToday;
    this.seq = 0;
  }

  all() {
    let raw;
    try { raw = this.storage.getItem(this.key); } catch { return []; }
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(isValid) : [];
    } catch {
      return []; // corrupted storage never crashes the booth
    }
  }

  write(list) {
    try { this.storage.setItem(this.key, JSON.stringify(list)); return true; } catch { return false; }
  }

  add({ initials, score, day, at = Date.now(), stats = {} }) {
    const entry = {
      id: Number(at).toString(36) + '-' + (this.seq++).toString(36) + Math.floor(Math.random() * 1e6).toString(36),
      initials: sanitizeInitials(initials),
      score: Math.max(0, Math.round(Number(score) || 0)),
      day: String(day),
      at: Number(at),
      stats: pickStats(stats)
    };
    const list = [...this.all(), entry].sort(compareEntries);
    const today = list.filter((e) => e.day === entry.day).slice(0, this.maxToday);
    const others = list.filter((e) => e.day !== entry.day).slice(0, this.keepOtherDays);
    const kept = [...today, ...others].sort(compareEntries);
    const persisted = this.write(kept);
    const rankToday = today.findIndex((e) => e.id === entry.id) + 1;
    const rankAll = kept.findIndex((e) => e.id === entry.id) + 1;
    return { entry, rankToday: rankToday || null, totalToday: today.length, rankAll: rankAll || null, persisted };
  }

  top(n = 10, { day } = {}) {
    const list = this.all().sort(compareEntries);
    return (day ? list.filter((e) => e.day === day) : list).slice(0, n);
  }

  /** Share of today's saved scores strictly below score (0-100), or null if none yet. */
  percentile(score, day) {
    const scores = this.top(Infinity, { day }).map((e) => e.score);
    if (!scores.length) return null;
    return Math.round((100 * scores.filter((s) => s < score).length) / scores.length);
  }

  dayHighlights(day) {
    const list = this.top(Infinity, { day });
    const best = (pick, better) => list.reduce((acc, e) => {
      const v = pick(e);
      return v != null && (acc == null || better(v, acc.v)) ? { v, initials: e.initials } : acc;
    }, null);
    return {
      players: list.length,
      fastestReaction: best((e) => e.stats?.bestReactionMs ?? null, (a, b) => a < b),
      bestAccuracy: best((e) => e.stats?.accuracy ?? null, (a, b) => a > b),
      bestStreak: best((e) => e.stats?.bestStreak ?? null, (a, b) => a > b)
    };
  }

  clearDay(day) { return this.write(this.all().filter((e) => e.day !== day)); }
  clearAll() { return this.write([]); }

  toCSV() {
    const rows = [['rank', 'initials', 'score', 'day', 'time_utc', 'avg_reaction_ms', 'accuracy_pct', 'tracking_pct', 'best_streak']];
    this.all().sort(compareEntries).forEach((e, i) => {
      const st = e.stats || {};
      rows.push([
        i + 1, e.initials, e.score, e.day, new Date(e.at).toISOString(),
        st.avgReactionMs ?? '',
        st.accuracy != null ? Math.round(st.accuracy * 100) : '',
        st.trackingPct != null ? Math.round(st.trackingPct * 100) : '',
        st.bestStreak ?? ''
      ]);
    });
    return rows.map((r) => r.map(csvCell).join(',')).join('\n');
  }
}
