// Second-monitor live leaderboard. Same browser, same origin, no network needed:
// updates instantly via BroadcastChannel and the storage event.
import { Leaderboard, MemoryStorage } from '../core/leaderboard.js';
import { localDayKey } from '../core/rng.js';

let storage;
try { storage = window.localStorage; } catch { storage = new MemoryStorage(); }
const board = new Leaderboard(storage);
const $ = (id) => document.getElementById(id);
let freshId = null;
let freshUntil = 0;

function li(e, showScoreClass) {
  const el = document.createElement('li');
  const a = document.createElement('span'); a.className = 'initials'; a.textContent = e.initials;
  const b = document.createElement('span'); b.className = 'score'; b.textContent = String(e.score);
  if (showScoreClass) el.append(document.createElement('span'));
  el.append(a, b);
  return el;
}

function render() {
  const day = localDayKey(new Date());
  $('day').textContent = 'Daily pattern ' + day + ' · everyone faces the same orbs today';
  const top = board.top(10, { day });
  const ol = $('today');
  ol.replaceChildren(...top.map((e) => {
    const el = li(e, false);
    if (e.id === freshId && Date.now() < freshUntil) el.classList.add('fresh');
    return el;
  }));
  $('empty').hidden = top.length > 0;
  const h = board.dayHighlights(day);
  $('players').textContent = String(h.players);
  $('fastest').textContent = h.fastestReaction ? h.fastestReaction.v + ' ms · ' + h.fastestReaction.initials : '–';
  $('accuracy').textContent = h.bestAccuracy ? Math.round(h.bestAccuracy.v * 100) + '% · ' + h.bestAccuracy.initials : '–';
  $('streak').textContent = h.bestStreak ? h.bestStreak.v + ' · ' + h.bestStreak.initials : '–';
  $('alltime').replaceChildren(...board.top(5).map((e) => {
    const el = document.createElement('li');
    el.textContent = e.initials + ' — ' + e.score + ' (' + e.day + ')';
    return el;
  }));
}

if ('BroadcastChannel' in window) {
  new BroadcastChannel('skyflick').onmessage = (m) => {
    if (m.data && m.data.type === 'saved') { freshId = m.data.id; freshUntil = Date.now() + 8000; }
    render();
  };
}
window.addEventListener('storage', render);
setInterval(render, 15000); // picks up midnight rollover
$('fs').addEventListener('click', () => document.documentElement.requestFullscreen?.());
render();
