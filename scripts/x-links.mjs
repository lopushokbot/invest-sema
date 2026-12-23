#!/usr/bin/env node
/**
 * English versions link to Sema's own English post on X (@_s1mooon_); posts that aren't on X keep
 * the Telegram link. Map: src/data/x-posts.json  { "<telegram id>": "<x post id>" }.
 *
 *   node scripts/x-links.mjs [--root <dir>] [--cache <file>]           look on X for recent posts, then apply
 *   node scripts/x-links.mjs --apply [--root <dir>]                    only apply the map to the translations
 *
 * X shows the ~5 latest posts without a login, but only to a real browser, so the installed Chrome
 * reads the public profile in its own empty profile. A match = published within a few days and mostly
 * the same numbers. X unreachable or nothing found: the Telegram link simply stays.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FOOTER } from './lib/lang.mjs';
import { ROOT, numbers, originals, footerText, translationPath } from './lib/translations.mjs';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const root = arg('--root') || ROOT;
const cacheFile = arg('--cache');
const USER = '_s1mooon_';
const MAP = join(root, 'src/data/x-posts.json');
const DAY = 864e5;
const LOOK_BACK = 7; // days a new post is looked for on X
const map = JSON.parse(readFileSync(MAP, 'utf8'));
const tgId = (p) => p.link.match(/\/(\d+)$/)?.[1];
const xDate = (id) => Number(BigInt(id) >> 22n) + 1288834974657; // the time is part of an X post id

function page(path) {
  const dir = mkdtempSync(join(tmpdir(), 'x-links-'));
  try {
    const r = spawnSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
      '--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${dir}`, '--lang=en-US', '--virtual-time-budget=20000',
      '--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      '--dump-dom', `https://x.com/${path}`], { encoding: 'utf8', timeout: 90e3, maxBuffer: 32 * 1024 * 1024 });
    return r.stdout || '';
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
}

function find() {
  const now = Date.now();
  const used = new Set(Object.values(map));
  const waiting = originals(root).filter((p) => tgId(p) && !map[tgId(p)] && now - Date.parse(p.date) < LOOK_BACK * DAY);
  if (!waiting.length) return;
  const cache = cacheFile && existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
  const ids = [...new Set([...page(USER).matchAll(new RegExp(`${USER}/status/(\\d+)`, 'g'))].map((m) => m[1]))];
  if (!ids.length) { console.log('X: profile not readable now'); return; }
  for (const id of ids) {
    if (used.has(id) || now - xDate(id) > (LOOK_BACK + 5) * DAY) continue;
    if (!cache[id]) {
      const title = page(`${USER}/status/${id}`).match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] || '';
      if (/ on X: /.test(title)) cache[id] = title;
      else continue; // photo-only post, or not loaded
    }
    const nx = new Set(numbers(cache[id]));
    let best = null;
    for (const p of waiting) {
      const gap = (xDate(id) - Date.parse(p.date)) / DAY;
      const np = new Set(numbers(p.body));
      const same = [...np].filter((n) => nx.has(n)).length;
      const share = same / Math.max(1, Math.min(nx.size, np.size));
      if (gap > -2 && gap < 5 && same >= 3 && share >= 0.7 && (!best || share > best.share)) best = { p, share };
    }
    if (best && !map[tgId(best.p)]) { map[tgId(best.p)] = id; console.log(`X: #${tgId(best.p)} = x.com/${USER}/status/${id}`); }
  }
  if (cacheFile) writeFileSync(cacheFile, JSON.stringify(cache));
  writeFileSync(MAP, JSON.stringify(map, null, 2) + '\n');
}

function apply() {
  for (const p of originals(root)) {
    const f = translationPath(p.coll, p.id, 'en', root);
    if (!p.link || !existsSync(f)) continue;
    const old = readFileSync(f, 'utf8');
    const x = map[tgId(p)];
    const next = old.replace(FOOTER, '').trimEnd() + footerText('en', x ? `https://x.com/${USER}/status/${x}` : p.link, p.lang);
    if (next !== old) writeFileSync(f, next);
  }
}

if (!process.argv.includes('--apply')) find();
apply();
