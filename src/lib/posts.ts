// Posts of one language version. A post is listed in a language when it was written in it or has
// a translation; a fresh post waiting for its translation simply isn't there yet.
import { getCollection, type CollectionEntry } from 'astro:content';
import { FOOTER, postLang } from '../../scripts/lib/lang.mjs';
import { formatMonth, other, type Lang } from './i18n';

export type Coll = 'longreads' | 'setups';
export interface Post {
  coll: Coll;
  id: string;
  title: string;
  description: string;
  body: string;
  date: Date;
  tags: string[];
  markets: string[];
  type?: string;
  cover?: string;
  /** What to render: the original or its translation. */
  entry: CollectionEntry<Coll> | CollectionEntry<'translations'>;
  /** Telegram id of the original post. */
  tgId?: string;
  /** The same post exists in the other language. */
  hasAlt: boolean;
}

export async function getPosts(coll: Coll, lang: Lang): Promise<Post[]> {
  const translations = new Map((await getCollection('translations')).map((t) => [t.id, t]));
  const originals = (await getCollection(coll, ({ data }) => !data.draft)) as CollectionEntry<Coll>[];
  const pick = (o: CollectionEntry<Coll>, l: Lang) =>
    translations.get(`${coll}/${o.id}.${l}`) ?? (postLang(o.body ?? '') === l ? o : undefined);
  const posts: Post[] = [];
  for (const o of originals) {
    const entry = pick(o, lang);
    if (!entry) continue;
    posts.push({
      coll,
      id: o.id,
      title: entry.data.title,
      description: entry.data.description,
      body: entry.body ?? '',
      date: o.data.date,
      tags: o.data.tags,
      markets: o.data.markets,
      type: 'type' in o.data ? o.data.type : undefined,
      cover: 'cover' in o.data ? o.data.cover : undefined,
      entry,
      tgId: o.body?.match(FOOTER)?.[1].match(/\/(\d+)$/)?.[1],
      hasAlt: !!pick(o, other(lang)),
    });
  }
  return posts.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function byMonth(posts: Post[], lang: Lang) {
  const groups: { month: string; posts: Post[] }[] = [];
  for (const post of posts) {
    const month = formatMonth(post.date, lang);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.posts.push(post);
    else groups.push({ month, posts: [post] });
  }
  return groups;
}

/** Telegram post id → English text, for the feed cards. Posts that aren't on the site
 *  (lifestyle) have no translation and stay as Sema wrote them. */
export async function feedTexts(lang: Lang): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (lang === 'ru') return map; // the feed is already in Russian
  for (const p of [...(await getPosts('longreads', lang)), ...(await getPosts('setups', lang))]) {
    if (!p.tgId) continue;
    map.set(
      p.tgId,
      p.body
        .replace(FOOTER, '')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\\([-*_#>])/g, '$1')
        .trim()
    );
  }
  return map;
}
