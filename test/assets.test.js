import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('every file the offline service worker precaches exists', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  const list = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  assert.ok(list.length >= 10);
  for (const p of list) {
    const rel = p === './' ? 'index.html' : p.replace(/^\.\//, '');
    assert.ok(existsSync(join(root, rel)), 'missing ' + rel);
  }
});

test('html pages only reference local files that exist (works with no Wi-Fi)', () => {
  for (const page of ['index.html', 'leaderboard.html']) {
    const html = readFileSync(join(root, page), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="([^"#?]+)"/g)].map((m) => m[1]);
    for (const r of refs) {
      assert.ok(!/^https?:/.test(r), page + ' has external ref ' + r);
      assert.ok(existsSync(join(root, r.replace(/^\.\//, ''))), page + ' missing ' + r);
    }
  }
});

test('every <script> tag is properly closed (regression: an escaped closing tag once blanked the game)', () => {
  for (const page of ['index.html', 'leaderboard.html']) {
    const html = readFileSync(join(root, page), 'utf8');
    const opens = (html.match(/<script\b/g) || []).length;
    const closes = (html.match(/<\/script>/g) || []).length;
    assert.equal(opens, closes, page);
    assert.ok(!html.includes('<\\/'), page + ' contains an escaped closing tag');
  }
});

test('repo carries an OSI license at the root', () => {
  assert.match(readFileSync(join(root, 'LICENSE'), 'utf8'), /MIT License/);
});
