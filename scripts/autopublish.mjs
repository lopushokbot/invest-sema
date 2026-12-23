#!/usr/bin/env node
/**
 * Invest Sema — deterministic auto-publisher (runs in GitHub Actions).
 *
 * Reads scripts/.cache/pending.json (produced by `ingest.mjs pull`) and, for each
 * new Telegram post, decides SKIP vs PUBLISH, and for PUBLISH writes a content file
 * VERBATIM (Sema's rule — his text is never altered; only frontmatter is authored).
 * Then marks every pending id as handled in seen.json.
 *
 * No LLM, no external calls — pure rules, so it's fully reproducible and runs free in CI.
 * Ambiguous/borderline posts are SKIPPED on purpose; Sema can hand-publish those via /admin.
 *
 * Usage: node scripts/autopublish.mjs   (after: node scripts/ingest.mjs pull)
 */
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { originals, writeTranslation } from './lib/translations.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PENDING = join(ROOT, 'scripts', '.cache', 'pending.json');
const SEEN = join(ROOT, 'scripts', 'seen.json');
const CH = 'investsema';
const LONGREAD_MIN_WORDS = 150;
const PUBLISH_MIN_WORDS = 25;
// Posts Telegram's public preview can't render are re-checked for this many days: Sema may still
// post them on X (x-fallback.mjs) or edit them into readable text.
const RETRY_DAYS = 14;

// ---- lexicons (lowercase substring match on the post text) -------------------
const FIN = [
  'рынок','рынк','рынке','акци','дивиденд','облигац','ставк','инфляц','доллар','рубл',
  'евро','нефть','brent','золот','крипт','биткоин','btc','эфир','eth','монет','s&p',
  'nasdaq','индекс','фрс','ецб','цб ','отчёт','отчет','прибыл','выручк','тезис','актив',
  'инвест','трейд','спекул','купил','покупа','продаю','продал','шорт','лонг','бумаг',
  'компан','экономик','ввп','санкц','ключев','доходност','купон','фьючерс','опцион',
  'макро','капитал','мосбирж','ликвидност','баланс','позици','портфел','убыт','рост рынк',
];
const MARKET_KW = {
  US: ['s&p','nasdaq','фрс','сша','америк','nvidia','meta','apple','amazon','big tech','трамп','wall street','казначейств','treasur','us big tech'],
  Crypto: ['крипт','биткоин','btc','эфир','eth','монет','дефай','defi','альткоин','ончейн','стейбл','stable'],
  Russia: ['рф','россий','росси','рубл','мосбирж','цб рф','санкц','минфин'],
};
const TAG_KW = {
  Macro: ['ставк','инфляц','фрс','ецб','макро','ввп','нефть','доллар','санкц','золот','облигац'],
  Crypto: ['крипт','биткоин','монет','дефай','defi','эфир'],
  Equities: ['акци','s&p','отчёт','отчет','прибыл','выручк','nvidia','компан','бумаг','дивиденд'],
  Strategy: ['портфел','тезис','продаю','купил','покупа','спекул','шорт','лонг','позици'],
};
// Explicit skip patterns — service lines, promos, personal/weather chatter.
const SKIP_RE = [
  /\bpinned\b/i,
  /закину сюда свой курс/i,
  /курс по дефай/i,
  /подпиш/i, /переходи по ссылк/i, /реклам/i,
  /feels like/i, /холод/i, /погод/i,
];

// The same for posts taken from X in English: whole words, at least two different ones.
const FIN_EN = /\b(markets?|stocks?|shares|equit(?:y|ies)|bitcoin|btc|ethereum|crypto|s&p|nasdaq|bonds?|yields?|inflation|gold|oil|portfolio|earnings|valuations?|invest(?:ing|ments?|ors?)|etf|fed|rate (?:cuts?|hikes?))\b/gi;
const MARKET_EN = {
  US: /\b(s&p|nasdaq|fed|nvidia|nvda|google|goog|amazon|amzn|apple|meta|microsoft|us (?:stocks|equities|market))\b/i,
  Crypto: /\b(bitcoin|btc|ethereum|crypto|defi|stablecoins?|altcoins?)\b/i,
  Russia: /\b(russian?|rubles?|moex|ofz)\b/i,
};
const TAG_EN = {
  Macro: /\b(inflation|fed|ecb|oil|rate (?:cuts?|hikes?)|bond yields?|gdp|gold)\b/i,
  Crypto: /\b(bitcoin|btc|ethereum|crypto|defi)\b/i,
  Equities: /\b(stocks?|shares|equit(?:y|ies)|s&p|earnings|nvidia)\b/i,
  Strategy: /\b(portfolio|positions?|thesis|buy order|dca)\b/i,
};
const pickEn = (text, map) => Object.entries(map).filter(([, re]) => re.test(text)).map(([k]) => k);

const has = (t, arr) => arr.some((k) => t.includes(k));

// "Всем привет!" makes a poor headline — use the sentence after a bare greeting.
const GREETING = /^(всем\s+)?(привет|здравствуйте|добр(ый|ое|ого)\s+\S+)|^(hi|hello|hey)\b/i;
function titleFrom(text, cap) {
  const first = firstSentence(text, cap);
  if (!GREETING.test(first) || first.split(/\s+/).length > 4) return first;
  const idx = text.indexOf(first);
  const rest = text.slice(idx + first.length).replace(/^[.!?…\s]+/u, '');
  return (rest && firstSentence(rest, cap)) || first;
}

function firstSentence(text, cap) {
  const line = text.split('\n').map((s) => s.trim()).find(Boolean) || text.trim();
  const m = line.match(/^(.{10,}?[.!?…])(\s|$)/u);
  let s = (m ? m[1] : line).trim();
  if (s.length > cap) s = s.slice(0, cap).replace(/\s+\S*$/, '').trim();
  return s.replace(/[.…]+$/, '').trim();
}
function description(text, cap) {
  const flat = text.replace(/\s+/g, ' ').trim();
  let sentences = flat.match(/[^.!?…]+[.!?…]+/gu) || [flat];
  // Drop a bare opening greeting ("Всем привет!") — cards already show who's talking.
  if (sentences.length > 1 && GREETING.test(sentences[0].trim()) && sentences[0].trim().split(/\s+/).length <= 4) {
    sentences = sentences.slice(1);
  }
  let out = '';
  for (const s of sentences.slice(0, 3)) {
    if ((out + s).length > cap) break;
    out += s;
  }
  out = (out || flat).trim();
  if (out.length > cap) out = out.slice(0, cap).replace(/\s+\S*$/, '').trim();
  return out;
}
/** English posts from X: whole sentences after the headline, without the greeting and the number list. */
function descriptionEn(text, title) {
  const flat = text.split('\n').filter((l) => !/^[-•]/.test(l.trim())).join(' ').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  const rest = flat.startsWith(title) ? flat.slice(title.length).replace(/^[\s.!?…]+/, '') : flat;
  let out = '';
  for (const s of rest.split(/(?<=[.!?…])\s+/)) {
    if (!out && GREETING.test(s) && s.split(/\s+/).length <= 4) continue;
    if ((out + s).length > 170) break;
    out += `${s} `;
  }
  return out.trim() || rest.slice(0, 170).replace(/\s+\S*$/, '');
}
const yaml = (s) => s.replace(/"/g, "'").replace(/\s+/g, ' ').trim();

function pickList(text, map) {
  return Object.entries(map).filter(([, kws]) => has(text, kws)).map(([k]) => k);
}
function setupType(t) {
  if (/продаю|продал|купил|покупа|шорт|лонг|сделк|спекул|фиксирую|закрыл|открыл позиц/.test(t)) return 'Trade idea';
  if (/монет|список|подборк|watchlist|интересн|слежу|обрат(ил|ите) вниман/.test(t)) return 'Watchlist';
  return 'Quick take';
}

function decide(post) {
  const text = post.plain ?? post.text; // rich posts: judge the words, not the markdown
  const t = text.toLowerCase();
  const words = post.words ?? (text ? text.split(/\s+/).filter(Boolean).length : 0);
  if (post.unreadable) return { publish: false, reason: 'unreadable media', retry: true };
  if (!text || words < 1) return { publish: false, reason: 'empty / media-only' };
  if (SKIP_RE.some((re) => re.test(text))) return { publish: false, reason: 'service/promo/personal' };
  if (words < PUBLISH_MIN_WORDS) return { publish: false, reason: `too short (${words}w)` };
  const signal = post.x ? new Set((text.match(FIN_EN) || []).map((w) => w.toLowerCase())).size >= 2 : has(t, FIN);
  if (!signal) return { publish: false, reason: 'no investing signal' };
  return { publish: true, longread: words >= LONGREAD_MIN_WORDS };
}

function render(post, kind) {
  const t = post.plain ?? post.text; // metadata from plain words; body below stays verbatim
  const title = titleFrom(t, 100) || `Пост #${post.id}`;
  const desc = post.x ? descriptionEn(post.plain, title) : description(t, 170);
  let markets = post.x ? pickEn(t, MARKET_EN) : pickList(t.toLowerCase(), MARKET_KW);
  let tags = post.x ? pickEn(t, TAG_EN) : pickList(t.toLowerCase(), TAG_KW);
  if (!tags.length) tags = markets.includes('Crypto') ? ['Crypto'] : ['Macro'];
  const fm = ['---', `title: "${yaml(title)}"`, `description: "${yaml(desc)}"`, `date: ${post.date}`];
  if (kind === 'setup') fm.push(`type: "${setupType(t.toLowerCase())}"`);
  fm.push(`tags: [${tags.join(', ')}]`);
  fm.push(`markets: [${markets.join(', ')}]`);
  fm.push('---', '');
  // Blank line first so photos form their own paragraph (styled as a grid when 2+).
  const photos = (post.photos || []).length
    ? '\n\n' + post.photos.map((p) => `![${yaml(firstSentence(t, 60)) || 'Иллюстрация'}](${p})`).join('\n')
    : '';
  const videos = (post.videos || [])
    .map((v) => `\n\n<video src="${v.src}"${v.poster ? ` poster="${v.poster}"` : ''} controls playsinline preload="metadata"></video>`)
    .join('');
  const footer = `\n\n---\n\n*[Оригинал поста в Telegram →](${post.link || `https://t.me/${CH}/${post.id}`})*\n`;
  return fm.join('\n') + post.text.trim() + photos + videos + footer;
}

/** The post's text came from X in English: record the pair, so the English version shows his words with
 *  the X link. The Russian version is then made from it by translate.mjs. */
async function publishFromX(post, coll, id) {
  const file = (n) => join(ROOT, 'src', 'data', n);
  for (const [name, value] of [['x-posts.json', post.x], ['x-texts.json', post.xText]]) {
    const all = JSON.parse(await readFile(file(name), 'utf-8'));
    all[post.id] = value;
    await writeFile(file(name), JSON.stringify(all, null, 2) + '\n');
  }
  const o = originals(ROOT).find((p) => p.coll === coll && p.id === id);
  writeTranslation(o, 'en', o, ROOT);
}

async function main() {
  if (!existsSync(PENDING)) {
    console.log('No pending.json — run `node scripts/ingest.mjs pull` first.');
    return;
  }
  const pending = JSON.parse(await readFile(PENDING, 'utf-8'));
  if (!pending.length) {
    console.log('No new posts.');
    return;
  }
  const published = [], skipped = [], retry = [];
  for (const post of pending) {
    const d = decide(post);
    if (!d.publish) {
      (d.retry ? retry : skipped).push({ id: post.id, reason: d.reason, link: post.link, date: post.date });
      continue;
    }
    const kind = d.longread ? 'longread' : 'setup';
    const dir = join(ROOT, 'src', 'content', d.longread ? 'longreads' : 'setups');
    await mkdir(dir, { recursive: true });
    const ym = (post.date || '2026-01-01').slice(0, 7);
    const file = join(dir, `${ym}-tg${post.id}.md`);
    await writeFile(file, render(post, kind));
    if (post.x) await publishFromX(post, d.longread ? 'longreads' : 'setups', `${ym}-tg${post.id}`);
    published.push({ id: post.id, kind, file: file.replace(ROOT + '/', ''), x: !!post.x });
  }

  // Mark handled (published AND skipped) so none resurface. Posts Telegram's preview
  // can't render are held back for RETRY_DAYS so they re-surface every run — if the
  // post is later edited into readable text it publishes itself; after that it's dropped.
  const seen = existsSync(SEEN) ? JSON.parse(await readFile(SEEN, 'utf-8')) : { processed: [] };
  const blocked = { ...(seen.blocked || {}) };
  const holding = new Set();
  for (const r of retry) {
    const { since, reason, link } = blocked[r.id] || { since: r.date || null, reason: r.reason, link: r.link };
    const rec = { since, reason, link };
    if (!since || Date.now() - Date.parse(since) < RETRY_DAYS * 864e5) {
      blocked[r.id] = rec;
      holding.add(r.id);
    } else {
      delete blocked[r.id];
    }
  }
  for (const p of published) delete blocked[p.id];
  for (const s of skipped) delete blocked[s.id];
  const set = new Set([...(seen.processed || []), ...pending.map((p) => p.id).filter((id) => !holding.has(id))]);
  seen.processed = [...set].sort((a, b) => a - b);
  if (Object.keys(blocked).length) seen.blocked = blocked;
  else delete seen.blocked;
  const next = JSON.stringify(seen, null, 2) + '\n';
  await writeFile(SEEN, next);

  console.log(`Published ${published.length}, skipped ${skipped.length}, needs attention ${retry.length}.`);
  for (const p of published) console.log(`  + #${p.id} → ${p.kind}  ${p.file}${p.x ? '  (text from X)' : ''}`);
  for (const s of skipped) console.log(`  - #${s.id} skipped (${s.reason})`);
  for (const r of retry) {
    console.log(`  ! #${r.id} NEEDS ATTENTION — ${r.reason}: Telegram's web preview returns`);
    console.log(`      "Please open Telegram to view this post" and exposes no text, so there is`);
    console.log(`      nothing to publish. Open ${r.link} in the app and hand-publish via /admin.`);
  }
}

main().catch((e) => {
  console.error('autopublish failed:', e.message);
  process.exit(1);
});
