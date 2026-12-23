// Translations of posts: file format, language detection and the safety checks.
// Originals:    src/content/<longreads|setups>/<id>.md            (Sema's words, never edited here)
// Translations: src/content/translations/<coll>/<id>.<en|ru>.md   (same body, other language)
// `source` in a translation = hash of the original it was made from; when the original's text
// changes, the hash no longer matches and the post is translated again.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOOTER, postLang, words } from './lang.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const COLLECTIONS = ['longreads', 'setups'];

/** The link under a post, in the language of the version it stands in. */
export function footerText(lang, link, originalLang = 'ru') {
  const text = lang === 'ru' ? 'Оригинал поста в Telegram →' : link.includes('//x.com/') ? 'Original post on X →' : originalLang === 'en' ? 'Original post on Telegram →' : 'Original post on Telegram (in Russian) →';
  return `\n\n---\n\n*[${text}](${link})*\n`;
}

function scalar(fm, key) {
  const m = fm.match(new RegExp(`^${key}:[ \\t]*(.*)$`, 'm'));
  if (!m) return '';
  const v = m[1].trim();
  if (v.startsWith('"')) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  if (v.startsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

export function parsePost(raw) {
  const m = raw.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('no frontmatter');
  const footer = m[2].match(FOOTER);
  return {
    title: scalar(m[1], 'title'),
    description: scalar(m[1], 'description'),
    date: scalar(m[1], 'date').slice(0, 10),
    draft: scalar(m[1], 'draft') === 'true',
    lang: scalar(m[1], 'lang'),
    source: scalar(m[1], 'source'),
    link: footer?.[1] || '',
    body: m[2].replace(FOOTER, '').trim(),
  };
}

export const hash = (p) => createHash('sha256').update([p.title, p.description, p.body].join('\n\0\n')).digest('hex').slice(0, 12);

export function originals(root = ROOT) {
  const out = [];
  for (const coll of COLLECTIONS) {
    const dir = join(root, 'src/content', coll);
    for (const f of readdirSync(dir).sort()) {
      if (!/\.mdx?$/.test(f)) continue;
      const p = parsePost(readFileSync(join(dir, f), 'utf8'));
      out.push({ coll, id: f.replace(/\.mdx?$/, ''), ...p, lang: postLang(p.body), hash: hash(p) });
    }
  }
  return out;
}

export const translationPath = (coll, id, lang, root = ROOT) => join(root, 'src/content/translations', coll, `${id}.${lang}.md`);

export function readTranslation(coll, id, lang, root = ROOT) {
  const f = translationPath(coll, id, lang, root);
  return existsSync(f) ? parsePost(readFileSync(f, 'utf8')) : null;
}

export function writeTranslation(post, lang, t, root = ROOT) {
  const f = translationPath(post.coll, post.id, lang, root);
  mkdirSync(dirname(f), { recursive: true });
  const footer = post.link ? footerText(lang, post.link, post.lang) : '\n';
  // Links to his other posts stay inside the same language version.
  const text = lang === 'ru' ? t.body.replace(/investsema\.com\/(?=(?:longreads|setups)\/)/g, 'investsema.com/ru/') : t.body;
  const one = (s) => JSON.stringify(s.replace(/\s+/g, ' ').trim());
  writeFileSync(f, `---\ntitle: ${one(t.title)}\ndescription: ${one(t.description)}\nlang: ${lang}\nsource: "${post.hash}"\n---\n\n${text.trim()}${footer}`);
  return f;
}

// ---- checks ------------------------------------------------------------------
const urls = (s) => (s.match(/https?:\/\/[^\s)\]"<>]+/g) || []).sort();
const media = (s) => [...s.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)|(?:src|poster)="([^"]+)"/g)].map((m) => m[1] || m[2]).sort();
/** Every number as bare digits: "7 541", "7,541" and "7541" are the same; so are 5,3 and 5.3. */
export function numbers(s) {
  const t = s
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\]\([^)]*\)/g, '] ')
    .replace(/(?:src|poster)="[^"]*"/g, ' ')
    .replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)[.,](?=\d)/g, '$1');
  return (t.match(/\d+/g) || []).map((n) => (/^20[2-3]\d$/.test(n) ? n.slice(2) : n)).sort(); // "26 год" = 2026
}
function diff(a, b) {
  const rest = [...b];
  const missing = a.filter((x) => { const i = rest.indexOf(x); if (i < 0) return true; rest.splice(i, 1); return false; });
  return { missing, extra: rest };
}

/** Problems with a translation; an empty list means it is safe to publish. */
export function problems(post, lang, t) {
  const out = [];
  if (!t.title?.trim() || !t.description?.trim() || !t.body?.trim()) return ['empty title, description or text'];
  const cmp = (name, a, b) => {
    const d = diff(a, b);
    if (d.missing.length || d.extra.length) out.push(`${name}: missing [${d.missing.join(', ')}], extra [${d.extra.join(', ')}]`);
  };
  cmp('numbers', numbers(post.body), numbers(t.body));
  cmp('numbers in title', numbers(post.title), numbers(t.title));
  cmp('links', urls(post.body), urls(t.body));
  cmp('pictures', media(post.body), media(t.body));
  const all = words(`${t.title} ${t.description} ${t.body} ${(t.body.match(/!\[[^\]]*\]/g) || []).join(' ')}`);
  if (lang === 'en' && /[А-Яа-яЁё]/.test(all)) out.push(`Russian left in the English text: ${all.match(/\S*[А-Яа-яЁё]+\S*/g).slice(0, 5).join(' ')}`);
  if (lang === 'ru' && postLang(t.body) !== 'ru') out.push('the Russian text is not in Russian');
  const ratio = words(t.body).length / Math.max(1, words(post.body).length);
  if (words(post.body).length > 120 && (ratio < 0.6 || ratio > 1.7)) out.push(`length looks wrong (×${ratio.toFixed(2)})`);
  return out;
}
