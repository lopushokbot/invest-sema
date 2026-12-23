// Reads Sema's public X profile (@_s1mooon_). X shows the ~5 latest posts without a login, but only to
// a real browser, so the installed Chrome opens the pages in an empty temporary profile. Read only.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, originals } from './translations.mjs';

export const USER = '_s1mooon_';
export const tgId = (p) => p.link.match(/\/(\d+)$/)?.[1];
export const xDate = (id) => Number(BigInt(id) >> 22n) + 1288834974657; // the time is part of an X post id

function page(path) {
  const dir = mkdtempSync(join(tmpdir(), 'x-links-'));
  return new Promise((resolve) => {
    const p = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
      '--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${dir}`, '--lang=en-US', '--virtual-time-budget=20000',
      '--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
      '--dump-dom', `https://x.com/${path}`], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 60e3 });
    const out = [];
    p.stdout.on('data', (d) => out.push(d));
    const end = () => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {} resolve(Buffer.concat(out).toString('utf8')); };
    p.on('error', end);
    p.on('close', end);
  });
}

const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#(?:x27|39);/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/** Ids of the latest posts, newest first; [] when X didn't load. */
export async function latestIds() {
  const html = await page(USER);
  return [...new Set([...html.matchAll(new RegExp(`${USER}/status/(\\d+)`, 'g'))].map((m) => m[1]))];
}

/** One post: { text, photos }. text is '' for photo-only posts or when X didn't load.
 *  (A hidden heading carries the full text; the page title is cut short.) */
export async function readPost(id) {
  const html = await page(`${USER}/status/${id}`);
  const head = html.match(/<h1[^>]*>([^<]* on X: [\s\S]*?)<\/h1>/)?.[1] || '';
  const text = unescape(head).match(/ on X: "([\s\S]*)"(?: \/ X)?\s*$/)?.[1].trim() || '';
  const photos = [...new Set([...html.matchAll(/<img[^>]+src="https:\/\/pbs\.twimg\.com\/media\/([\w-]+)\?/g)].map((m) => m[1]))];
  return { text, photos: photos.map((k) => `https://pbs.twimg.com/media/${k}?format=jpg&name=large`) };
}

/** X text → markdown: real addresses instead of t.co, line breaks kept, lists kept apart from text. */
export async function toMarkdown(text, root = ROOT) {
  const site = new Map(originals(root).filter(tgId).map((p) => [tgId(p), `/${p.coll}/${p.id}/`]));
  for (const short of new Set(text.match(/https:\/\/t\.co\/\w+/g) || [])) {
    let to = short;
    try { to = (await fetch(short, { redirect: 'manual', signal: AbortSignal.timeout(20e3) })).headers.get('location') || short; } catch {}
    const tg = to.match(/t\.me\/(?:investsema|investsyoma)\/(\d+)/)?.[1]; // his Telegram post → the same post on the site
    if (tg && site.has(tg)) to = `https://investsema.com${site.get(tg)}`;
    text = text.replaceAll(short, new RegExp(`/${USER}/status/\\d+/(photo|video)/`).test(to) ? '' : `[${to.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}](${to})`);
  }
  const lines = text.trim().split('\n').map((l) => l.trimEnd());
  const item = (l) => /^[-•] /.test(l || '');
  return lines
    .map((l, i) => {
      const next = lines[i + 1];
      if (!l || !next) return l;
      if (item(l) !== item(next)) return `${l}\n`;
      return item(l) ? l : `${l}  `;
    })
    .join('\n')
    .replace(/^• /gm, '- ')
    .replace(/\n{3,}/g, '\n\n');
}
