export const SITE = {
  name: 'Invest Sema',
  tagline: 'Notes on markets, investing & the life around it',
  description:
    'Invest Sema — an investing blog by Sema: monthly long reads and weekly setups on US equities, crypto, DeFi and the Russian stock market.',
  author: 'Sema',
  telegram: 'investsema',
  telegramUrl: 'https://t.me/investsema',
  x: '_s1mooon_',
  xUrl: 'https://x.com/_s1mooon_',
  threads: '_s1mooon_',
  threadsUrl: 'https://www.threads.com/@_s1mooon_',
  url: 'https://investsema.com/',
  projects: {
    defiCourse: 'https://lopushokbot.github.io/defi-course/',
    apyDashboard: 'https://lopushokbot.github.io/portfolio-dashboard/apy_dashboard.html',
    ruDashboard: 'https://lopushokbot.github.io/ru-portfolio-dashboard/',
    usDashboard: 'https://lopushokbot.github.io/us-portfolio-dashboard/',
    depositsDashboard: 'https://lopushokbot.github.io/ru-deposits-dashboard/',
    cnyBondsDashboard: 'https://lopushokbot.github.io/cny-bonds/',
  },
};

/** Join a site-internal path with the deploy base (/). */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (path === '' || path === '/') return base + '/';
  return base + '/' + path.replace(/^\//, '');
}

/** The three markets Sema writes about. `id` is stored in frontmatter. */
export const MARKETS = [
  { id: 'US', label: 'US market' },
  { id: 'Crypto', label: 'Crypto market' },
  { id: 'Russia', label: 'Russian market' },
] as const;

export type MarketId = (typeof MARKETS)[number]['id'];

/** Resolve a content-provided asset path: absolute/URL as-is, else add the base. */
export function assetUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//.test(path) || path.startsWith('/')) return path;
  return url(path);
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonth(d: Date): string {
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** ~220 wpm reading time from raw markdown body. */
export function readingTime(body: string | undefined): number {
  if (!body) return 1;
  const words = body.replace(/[#*_>`\[\]()!-]/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
