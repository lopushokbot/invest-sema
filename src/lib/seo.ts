// SEO helpers: snippet-length text, language detection, structured data (schema.org JSON-LD).
import { SITE } from './config';

const ORIGIN = SITE.url.replace(/\/$/, '');
export const abs = (path: string) => new URL(path, SITE.url).toString();

/** Trim to a search-snippet length at a word boundary. */
export function clip(text: string, max = 158): string {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).replace(/[\s,;:—–-]+$/, '') + '…';
}

/** 'ru' when the text is mostly Cyrillic, else 'en'. */
export function detectLang(text = ''): 'ru' | 'en' {
  const cyr = (text.match(/[А-Яа-яЁё]/g) || []).length;
  const lat = (text.match(/[A-Za-z]/g) || []).length;
  return cyr > lat ? 'ru' : 'en';
}

/** First image referenced in a markdown body (for og:image when a post has no cover). */
export function firstImage(body = ''): string | undefined {
  const m = body.match(/!\[[^\]]*\]\(\s*([^)\s]+\.(?:jpe?g|png|webp|gif))/i) || body.match(/<img[^>]+src="([^"]+)"/i);
  return m?.[1];
}

export const PERSON_ID = `${ORIGIN}/#person`;
export const WEBSITE_ID = `${ORIGIN}/#website`;

/** Site-wide graph: the WebSite and its author (with social profiles). */
export function siteGraph() {
  return [
    {
      '@type': 'WebSite',
      '@id': WEBSITE_ID,
      url: SITE.url,
      name: SITE.name,
      description: SITE.description,
      inLanguage: ['en', 'ru'],
      publisher: { '@id': PERSON_ID },
    },
    {
      '@type': 'Person',
      '@id': PERSON_ID,
      name: SITE.author,
      url: abs('/about/'),
      image: abs('/images/avatar.jpg'),
      jobTitle: 'Investor',
      knowsAbout: ['Investing', 'Equities', 'Cryptocurrency', 'DeFi', 'Russian stock market', 'US stock market'],
      sameAs: [SITE.telegramUrl, SITE.threadsUrl, SITE.xUrl],
    },
  ];
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: abs(it.path),
    })),
  };
}
