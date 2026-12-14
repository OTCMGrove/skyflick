import { Game } from '../core/game.js';
import { Leaderboard, MemoryStorage } from '../core/leaderboard.js';
import { dailySeed, mulberry32 } from '../core/rng.js';
import { Bot } from '../core/bot.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const soak = params.has('soak');

function safeLocalStorage() {
  try { const k = '__skyflick_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return new MemoryStorage(); }
}

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const audio = createAudio();
const storage = soak ? new MemoryStorage() : safeLocalStorage(); // soak runs never touch the real board
const board = new Leaderboard(storage);
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('skyflick') : null;
const today = () => dailySeed(new Date());

let soakSessions = 0;
const game = new Game({
  getDay: today,
  leaderboard: board,
  now: performance.now(),
  onEvent: (type, data) => {
    if (!soak) audio.play(type, data);
    if (type === 'saved') {
      soakSessions++;
      refreshBoard(true);
      if (!soak && channel) channel.postMessage({ type: 'saved', id: data.entry.id });
    }
  }
});
const bot = soak ? new Bot(mulberry32(Date.now() & 0xffffffff), 0.8) : null;

// Leaderboard cache: parse storage at most once a second, not every frame.
const extra = { top5: [], top10: [], players: 0, dayKey: today().key, overlay: '' };
let boardAt = -1e9;
function refreshBoard(force) {
  const now = performance.now();
  if (!force && now - boardAt < 1000) return;
  boardAt = now;
  const day = today().key;
  const list = board.top(Infinity, { day });
  extra.dayKey = day;
  extra.players = list.length;
  extra.top5 = list.slice(0, 5);
  extra.top10 = list.slice(0, 10);
}
window.addEventListener('storage', () => refreshBoard(true));

// FPS meter for soak mode.
let frames = 0; let fps = 0; let fpsAt = performance.now();
function loop(t) {
  if (bot) bot.act(game, t);
  game.update(t);
  refreshBoard(false);
  frames++;
  if (t - fpsAt >= 1000) { fps = Math.round((frames * 1000) / (t - fpsAt)); frames = 0; fpsAt = t; }
  if (soak) {
    const mem = performance.memory ? ' · heap ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '';
    extra.overlay = 'SOAK TEST · sessions ' + soakSessions + ' · ' + fps + ' fps' + mem + ' · scores not saved';
  }
  renderer.draw(game, t, extra);
  requestAnimationFrame(loop);
}

// ---------- input ----------
let wakeLock = null;
async function keepAwake() {
  try { if (!wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch { /* not supported */ }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  keepAwake();
  const p = renderer.toWorld(e.clientX, e.clientY);
  game.pointerDown(p.x, p.y, Math.max(e.timeStamp, game.lastUpdate - 16));
});
canvas.addEventListener('pointermove', (e) => {
  const p = renderer.toWorld(e.clientX, e.clientY);
  game.pointerMove(p.x, p.y, e.timeStamp);
});
canvas.addEventListener('pointerleave', () => game.pointerLeave());
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('resize', () => renderer.resize());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

const staff = document.getElementById('staff');
function staffStats() {
  const h = board.dayHighlights(today().key);
  document.getElementById('staff-stats').textContent = 'Today: ' + h.players + ' saved runs · sessions this page load: ' + game.sessions + (soak ? ' (soak mode)' : '');
  staff.querySelector('[data-act="sound"]').textContent = 'Sound: ' + (audio.muted ? 'off' : 'on');
}
function toggleStaff() { staff.hidden = !staff.hidden; if (!staff.hidden) staffStats(); }

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && (e.key === 'S' || e.key === 's')) { e.preventDefault(); toggleStaff(); return; }
  if (!staff.hidden) return;
  if (e.key === 'F11') return;
  if (e.key === ' ' || e.key === 'Backspace') e.preventDefault();
  audio.unlock();
  game.keyDown(e.key, e.timeStamp);
});

staff.addEventListener('click', (e) => {
  const act = e.target && e.target.dataset ? e.target.dataset.act : null;
  if (!act) return;
  if (act === 'board') window.open('leaderboard.html', 'skyflick-board', 'popup');
  if (act === 'fullscreen') document.documentElement.requestFullscreen?.();
  if (act === 'sound') audio.toggle();
  if (act === 'csv') {
    const blob = new Blob([board.toCSV()], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'skyflick-scores-' + today().key + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  if (act === 'clear-day' && confirm("Clear today's leaderboard?")) board.clearDay(today().key);
  if (act === 'clear-all' && confirm('Delete ALL saved scores on this machine?')) board.clearAll();
  if (act.startsWith('clear') && channel) channel.postMessage({ type: 'cleared' });
  if (act === 'close') staff.hidden = true;
  refreshBoard(true);
  staffStats();
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

requestAnimationFrame(loop);
