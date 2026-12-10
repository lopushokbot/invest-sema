// investsema.com → GitHub Pages origin (lopushokbot.github.io/invest-sema).
const ORIGIN = 'https://lopushokbot.github.io';
const PREFIX = '/invest-sema';
const APEX = 'investsema.com';
// Permanent moves (real 301s are better for SEO than the static meta-refresh pages).
const REDIRECTS = { '/telegram/': '/socials/', '/telegram': '/socials/' };

export default {
  async fetch(request) {
    const url = new URL(request.url);

    // www → apex, http → https
    if (url.hostname !== APEX || url.protocol !== 'https:') {
      url.hostname = APEX;
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    if (REDIRECTS[url.pathname]) {
      return Response.redirect(`https://${APEX}${REDIRECTS[url.pathname]}`, 301);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const upstream = new URL(PREFIX + url.pathname + url.search, ORIGIN);
    const res = await fetch(upstream.toString(), {
      method: request.method,
      headers: { 'Accept': request.headers.get('Accept') || '*/*',
                 'Accept-Encoding': request.headers.get('Accept-Encoding') || '' },
      redirect: 'manual',
      cf: { cacheTtl: 60, cacheEverything: true },
    });

    const headers = new Headers(res.headers);
    // Rewrite GitHub's redirects (e.g. /about → /about/) back onto the domain.
    const loc = headers.get('Location');
    if (loc) {
      const l = new URL(loc, upstream);
      if (l.hostname === 'lopushokbot.github.io' && l.pathname.startsWith(PREFIX)) {
        headers.set('Location', `https://${APEX}${l.pathname.slice(PREFIX.length) || '/'}${l.search}${l.hash}`);
      }
    }
    for (const h of ['x-github-request-id', 'x-served-by', 'x-cache', 'x-cache-hits', 'x-timer', 'x-fastly-request-id', 'via']) headers.delete(h);
    headers.set('Strict-Transport-Security', 'max-age=31536000');
    // Browser caching: pages must revalidate every visit (otherwise Cloudflare's 4h default
    // keeps showing visitors an old page after a deploy). Hashed build assets are immutable.
    const type = headers.get('Content-Type') || '';
    if (url.pathname.startsWith('/assets/')) {
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (type.includes('text/html') || type.includes('xml') || type.includes('json') || url.pathname.endsWith('/')) {
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    } else {
      headers.set('Cache-Control', 'public, max-age=3600');
    }
    if (url.pathname.startsWith('/admin')) headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  },
};
