#!/usr/bin/env node
/**
 * IndexNow ping (Yandex, Bing, Seznam, Naver…): tells search engines which URLs changed.
 * Runs in CI after each Pages deploy. Submits sitemap URLs whose <lastmod> is within the last
 * DAYS days, plus the home/list pages; pass --all to submit every URL (e.g. after a redesign).
 * The key is public by design — it is served at https://investsema.com/<key>.txt.
 */
const HOST = 'investsema.com';
const KEY = '6b8cb9e89d0882053d95ee6ae7d50af0';
const DAYS = 3;
const all = process.argv.includes('--all');

const xml = await (await fetch(`https://${HOST}/sitemap-0.xml?${Date.now()}`)).text();
const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, u]) => ({
  loc: u.match(/<loc>([^<]+)<\/loc>/)?.[1],
  lastmod: u.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1],
}));
const cutoff = Date.now() - DAYS * 864e5;
const always = new Set(['/', '/longreads/', '/setups/', '/socials/'].flatMap((p) => [`https://${HOST}${p}`, `https://${HOST}/ru${p}`]));
const urlList = entries
  .filter((e) => e.loc && (all || always.has(e.loc) || (e.lastmod && Date.parse(e.lastmod) >= cutoff)))
  .map((e) => e.loc);

if (!urlList.length) { console.log('IndexNow: nothing to submit.'); process.exit(0); }
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: submitted ${urlList.length} URL(s) → HTTP ${res.status}`);
if (res.status >= 400 && res.status !== 429) process.exitCode = 1;
