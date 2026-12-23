#!/usr/bin/env node
/**
 * When Sema wrote the post in English on X (@_s1mooon_), the English version uses his own text and
 * links there (Sema, 2026-12-23); posts that aren't on X keep the translation and the Telegram link.
 * Map: src/data/x-posts.json { "<telegram id>": "<x post id>" }; his texts: src/data/x-texts.json.
 * A file that already carries his text is marked `from: x` and its body is never overwritten again.
 *
 *   node scripts/x-links.mjs [--root <dir>] [--cache <file>]           look on X for recent posts, then apply
 *   node scripts/x-links.mjs --apply [--root <dir>]                    only apply the map to the translations
 *
 * Reading X: lib/x.mjs. A match = published within a few days and mostly
 * the same numbers. X unreachable or nothing found: the Telegram link simply stays.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FOOTER } from './lib/lang.mjs';
import { USER, latestIds, readPost, tgId, toMarkdown, xDate } from './lib/x.mjs';
import { ROOT, numbers, originals, footerText, parsePost, translationPath } from './lib/translations.mjs';

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const root = arg('--root') || ROOT;
const cacheFile = arg('--cache');
const MAP = join(root, 'src/data/x-posts.json');
const TEXTS = join(root, 'src/data/x-texts.json');
const DAY = 864e5;
const LOOK_BACK = 7; // days a new post is looked for on X
const map = JSON.parse(readFileSync(MAP, 'utf8'));
const texts = existsSync(TEXTS) ? JSON.parse(readFileSync(TEXTS, 'utf8')) : {};

async function saveTexts() {
  for (const [tg, id] of Object.entries(map)) {
    if (texts[tg]) continue;
    const t = (await readPost(id)).text;
    if (t) { texts[tg] = await toMarkdown(t, root); console.log(`X: text of #${tg} saved`); }
  }
  writeFileSync(TEXTS, JSON.stringify(texts, null, 2) + '\n');
}

async function find() {
  const now = Date.now();
  const used = new Set(Object.values(map));
  const waiting = originals(root).filter((p) => tgId(p) && !map[tgId(p)] && now - Date.parse(p.date) < LOOK_BACK * DAY);
  if (!waiting.length) return;
  const cache = cacheFile && existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
  const ids = await latestIds();
  if (!ids.length) { console.log('X: profile not readable now'); return; }
  const open = ids.filter((id) => !used.has(id) && now - xDate(id) <= (LOOK_BACK + 5) * DAY);
  await Promise.all(open.filter((id) => !cache[id]).map(async (id) => { const { text } = await readPost(id); if (text) cache[id] = text; }));
  for (const id of open) {
    if (!cache[id]) continue; // photo-only post, or not loaded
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
    let body = old.replace(FOOTER, '').trimEnd();
    const mine = texts[tgId(p)];
    // A short teaser on X is only linked; the full translation stays.
    if (x && mine && !/^from: /m.test(body.split('\n---\n')[0]) && mine.length > parsePost(old).body.length * 0.6) {
      const pictures = parsePost(old).body.match(/!\[[^\]]*\]\([^)]*\)|<video[\s\S]*?<\/video>/g) || [];
      const head = body.match(/^---\n[\s\S]*?\n---\n/)[0].replace(/\n---\n$/, '\nfrom: x\n---\n');
      body = `${head}\n${[mine, ...pictures].join('\n\n')}`;
    }
    const next = body + footerText('en', x ? `https://x.com/${USER}/status/${x}` : p.link, p.lang);
    if (next !== old) writeFileSync(f, next);
  }
}

if (!process.argv.includes('--apply')) { await find(); await saveTexts(); }
apply();
