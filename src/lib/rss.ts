import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from './config';
import { T, lurl, tag, type Lang } from './i18n';
import { getPosts } from './posts';

export const feed = (lang: Lang) => async (context: APIContext) => {
  const t = T[lang];
  const posts = [...(await getPosts('longreads', lang)), ...(await getPosts('setups', lang))];
  return rss({
    title: SITE.name,
    description: t.description,
    site: context.site!,
    customData: `<language>${lang}</language>`,
    items: posts
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .map((p) => ({
        title: p.title,
        description: p.description,
        pubDate: p.date,
        link: lurl(lang, `${p.coll}/${p.id}/`),
        categories: [p.type ? t.types[p.type] : t.article.longread, ...p.tags.map((x) => tag(lang, x))],
      })),
  });
};
