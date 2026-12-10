import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://investsema.com',
  trailingSlash: 'always',
  redirects: { '/telegram/': '/socials/' },
  integrations: [mdx(), sitemap()],
  build: {
    assets: 'assets',
  },
});
