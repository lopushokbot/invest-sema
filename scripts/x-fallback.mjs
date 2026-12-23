#!/usr/bin/env node
/**
 * Some Telegram posts (rich formatting) have no readable text on Telegram's public page. Sema posts
 * the same thing in English on X, so for those posts take the text and pictures from X
 * (Sema, 2026-12-23: nothing to set up on his side). Runs between ingest.mjs and autopublish.mjs and
 * fills in scripts/.cache/pending.json; autopublish then judges the post like any other.
 *
 * Pair = the X post closest in time, from 6 h before to 48 h after the Telegram one, that isn't
 * already the twin of another post. No pair: the post stays held and is looked for again next run.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, numbers, originals } from './lib/translations.mjs';
import { latestIds, readPost, toMarkdown, xDate } from './lib/x.mjs';

const PENDING = join(ROOT, 'scripts/.cache/pending.json');
const HOUR = 36e5;
const pending = existsSync(PENDING) ? JSON.parse(readFileSync(PENDING, 'utf8')) : [];
const hidden = pending.filter((p) => p.unreadable && p.time);
if (!hidden.length) process.exit(0);

const map = JSON.parse(readFileSync(join(ROOT, 'src/data/x-posts.json'), 'utf8'));
const taken = new Set(Object.values(map));
const near = (p, id) => { const h = (xDate(id) - Date.parse(p.time)) / HOUR; return h >= -6 && h <= 48; };
const ids = (await latestIds()).filter((id) => !taken.has(id) && hidden.some((p) => near(p, id)));
const posts = (await Promise.all(ids.map(async (id) => ({ id, ...(await readPost(id)) })))).filter((x) => x.text.split(/\s+/).length >= 25);

// An X post with the same numbers as a readable Telegram post belongs to that one.
const readable = [...pending.filter((p) => !p.unreadable && p.text).map((p) => p.text), ...originals().slice(-400).filter((p) => Date.now() - Date.parse(p.date) < 12 * 24 * HOUR).map((p) => p.body)];
const free = posts.filter((x) => {
  const nx = new Set(numbers(x.text));
  return !readable.some((t) => { const n = new Set(numbers(t)); const same = [...n].filter((v) => nx.has(v)).length; return same >= 3 && same >= 0.7 * Math.min(n.size, nx.size); });
});

const pairs = hidden
  .flatMap((p) => free.filter((x) => near(p, x.id)).map((x) => ({ p, x, gap: Math.abs(xDate(x.id) - Date.parse(p.time)) })))
  .sort((a, b) => a.gap - b.gap);
const done = new Set();
for (const { p, x } of pairs) {
  if (done.has(p.id) || done.has(x.id)) continue;
  done.add(p.id).add(x.id);
  const photos = [];
  for (const [i, src] of x.photos.entries()) {
    const name = `${p.id}${i ? `-${i + 1}` : ''}.jpg`;
    try {
      const res = await fetch(src, { signal: AbortSignal.timeout(60e3) });
      if (!res.ok || !/^image\//.test(res.headers.get('content-type') || '')) throw new Error(`HTTP ${res.status}`);
      writeFileSync(join(ROOT, 'public/images/tg', name), Buffer.from(await res.arrayBuffer()));
      photos.push(`/images/tg/${name}`);
    } catch (e) { console.log(`  picture ${i + 1} of #${p.id} not loaded: ${e.message}`); }
  }
  const md = await toMarkdown(x.text);
  Object.assign(p, { unreadable: false, x: x.id, xText: md, text: md, plain: x.text, words: x.text.split(/\s+/).length, photos });
  console.log(`#${p.id}: text from x.com post ${x.id}, ${photos.length} picture(s)`);
}
writeFileSync(PENDING, JSON.stringify(pending, null, 2));
