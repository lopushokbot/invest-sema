import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

// Post dates for sitemap <lastmod> (read from frontmatter, keyed by URL path).
const postDates = {};
for (const coll of ['longreads', 'setups']) {
  for (const f of readdirSync(`./src/content/${coll}`)) {
    if (!/\.mdx?$/.test(f)) continue;
    const m = readFileSync(`./src/content/${coll}/${f}`, 'utf8').match(/^date:\s*['"]?([0-9-]{10})/m);
    if (m) postDates[`/${coll}/${f.replace(/\.mdx?$/, '')}/`] = m[1];
  }
}
const newest = (prefix) =>
  Object.entries(postDates).filter(([p]) => !prefix || p.startsWith(prefix)).map(([, d]) => d).sort().pop();

// Markdown images: lazy-load + async decode (first paint stays fast on image-heavy posts).
function rehypeLazyImages() {
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'img') {
      node.properties = { loading: 'lazy', decoding: 'async', ...node.properties };
    }
    (node.children || []).forEach(walk);
  };
  return (tree) => walk(tree);
}

export default defineConfig({
  site: 'https://investsema.com',
  trailingSlash: 'always',
  redirects: { '/telegram/': '/socials/' },
  markdown: { rehypePlugins: [rehypeLazyImages] },
  integrations: [
    mdx(),
    sitemap({
      i18n: { defaultLocale: 'en', locales: { en: 'en', ru: 'ru' } },
      filter: (page) => !/\/(telegram|404)\/?$/.test(new URL(page).pathname),
      serialize(item) {
        const path = new URL(item.url).pathname.replace(/^\/ru(?=\/)/, ''); // both languages share the post's date
        const d =
          postDates[path] ||
          (path === '/longreads/' && newest('/longreads/')) ||
          (path === '/setups/' && newest('/setups/')) ||
          (path === '/' && newest());
        if (d) item.lastmod = new Date(`${d}T12:00:00Z`).toISOString();
        return item;
      },
    }),
  ],
  build: {
    assets: 'assets',
  },
});
