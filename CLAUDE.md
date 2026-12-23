# Invest Sema

## Overview
Sema's public investing publication: monthly long reads, weekly setups/ideas, and a live
feed from his Telegram channel (@investsema). Free for readers. Design v2 (2026-12-22, see
"Design v2" below): Open Runde, rounded cards, dark pill nav, light + navy dark mode. Built so paid tiers /
member login can be added later without a rewrite.

## Live URLs
| Environment | URL |
|-------------|-----|
| Live | https://investsema.com/ (custom domain since 2026-12-10; old lopushokbot.github.io/invest-sema/ redirects) |
| GitHub | https://github.com/lopushokbot/invest-sema (created at deploy time) |
| Local path | /Users/iibot/hub/projects/invest-sema/ |
| Local preview | `npx astro preview --port 4322` → http://localhost:4322/ |

## Tech Stack
- **Astro 5** (static output) + @astrojs/mdx, @astrojs/rss, @astrojs/sitemap
- No client framework — vanilla JS islands (theme toggle, scroll reveal, chart tooltips, filters)
- Fonts in `public/fonts/`: Open Runde 400/500/600/700, subset to Latin + Cyrillic (~38 KB each) + InterVariable for aligned digits only (`--font-num`)
- Chart palette from the dataviz skill's reference palette, validated on this site's surfaces (light #ffffff, dark #101012), capped at 4 series

## Architecture
```
invest-sema/
├── astro.config.mjs        — site config (site: https://investsema.com, base: / — custom domain, trailingSlash always)
├── src/
│   ├── lib/config.ts       — SITE constants (name, telegram channel), url() base helper
│   ├── lib/telegram.ts     — build-time scrape of t.me/s/investsema (fails soft → CTA card)
│   ├── content.config.ts   — collections: longreads, setups (zod schemas)
│   ├── content/longreads/  — monthly pieces (.md or .mdx)
│   ├── content/setups/     — weekly pieces (.md)
│   ├── layouts/Base.astro  — head/SEO/OG, header, footer, theme + reveal scripts
│   ├── layouts/Article.astro — article shell (hero, cover, prose, share footer)
│   ├── components/         — Chart, Gallery, LongReadCard, SetupCard, TelegramStrip
│   └── pages/              — index, longreads/, setups/, telegram, about, 404, rss.xml
├── scripts/
│   ├── ingest.mjs          — Telegram → site ingestion (pull|mark|list), no creds
│   ├── seen.json           — committed state: ids already handled (published or skipped)
│   ├── PUBLISH_PLAYBOOK.md  — exact procedure the daily publishing agent follows
│   └── .cache/             — transient pending.json (gitignored)
├── public/fonts|covers|images|og-default.png|robots.txt|favicon.svg
└── .github/workflows/deploy.yml — build + Pages deploy on push, daily 05:00 UTC, manual
```

## Design v2 (2026-12-22, Sema)
- References: context-con.com (big tight headlines, floating dark pill nav, white
  rounded cards) and blankstreet.com (calm page, tight 12px grid, text tabs with
  the active one underlined, column footer). **Colours unchanged from v1**.
- Icons (`components/Icon.astro`): arrows + sun/moon only. **No icons on post cards** and no stat chips on
  home (Sema, 2026-12-22: chips deleted, "use older icons"): long reads / setups cards are
  text-only as in v1; Telegram cards keep the blue Telegram logo next to @investsema (Sema asked for it back); About project cards keep the original pictures in `public/logos/`.
- Tabs: `components/FilterTabs.astro` + `lib/tabs.ts` (sliding underline, crossfade); About reuses them.
- Motion: cross-page view transitions, staggered `.reveal`, card/arrow hovers; all off for reduced motion.
  Without JS nothing is hidden (`.reveal` only hides under `html.js`).
- Long-read pictures are framed whole (never cropped), only in full-width boxes and on phones.
- Classic design: local git tag `v1-classic` + `~/hub/archive/invest-sema-v1-classic-2026-12-22/`.

## Two languages (Sema, 2026-12-23)
- **English at `/`, Russian at `/ru/`** — menu, buttons, filters, dates, About, posts, RSS. RU/EN switch in the nav opens the
  same page in the other language and is remembered (`localStorage.lang`). This replaced "interface English only".
- First visit: Russian for devices in Russian/Belarusian/Kazakh and for time zones of Russia, Belarus, Kazakhstan; English for
  everyone else. Inline script in `Base.astro`; only redirects from an English page, only for visitors arriving from outside.
- All interface text: `src/lib/i18n.ts`. Page bodies: `src/views/`; `src/pages/` and `src/pages/ru/` are thin routes.
- **Sema's originals are never edited.** Translations: `src/content/translations/<longreads|setups>/<id>.<en|ru>.md`;
  `source` = hash of the original (changed original → translated again; a hand-corrected translation stays until then).
  A post with no translation yet is listed only in its own language.
- Telegram feed on the English version: market posts that are on the site show the translation, **lifestyle posts stay in Russian** (Sema).
- **The site check runs 4 times a day on this Mac: 11:00, 15:00, 19:00, 23:00 Dubai** (Sema, 2026-12-23; also at login), no approval
  needed: `translate-run.sh` → `ingest.mjs` → `x-fallback.mjs` → `autopublish.mjs` → `translate.mjs` → `x-links.mjs` → push. GitHub's
  nightly run is only a backup (it often starts hours late).
- **Rich Telegram posts have no text on the public page, and the inbox bot was never set up — Sema doesn't want to set anything
  up, don't ask again.** `x-fallback.mjs` takes the text and pictures from his X post nearest in time (−6 h … +48 h); that English text
  becomes the original and the Russian is translated from it (first: #368). No X post: held 14 days, `/status` shows a warning.
- Translation: `scripts/translate.mjs` (`claude -p`, no tools, Sema's subscription) → checks numbers/links/pictures → commit + push → deploy.
- **X = English, Telegram = Russian (Sema, 2026-12-23).** On the English version a post that is also on X (@_s1mooon_) links there
  (post footer + feed card); posts not on X keep "Original post on Telegram (in Russian)". X leads on My Socials, About, footer.
  When he wrote the post on X himself, the English version uses **his own X text**, not a translation (Sema, 2026-12-23; `from: x`,
  texts in `src/data/x-texts.json`).
  Map: `src/data/x-posts.json` (Telegram id → X id); add a pair by hand, then `node scripts/x-links.mjs --apply`. New posts are
  matched by the site check (`scripts/x-links.mjs`: date + same numbers, for 7 days; X shows only the ~5 latest posts without login).
- Phones: the light/dark button is in the footer, the language button took its place in the nav.
- `scripts/preview.mjs` = private preview at `/preview-invest-sema/` on the private site.

## Data Sources
- **Telegram feed**: `https://t.me/s/investsema` scraped at build time (regex over the
  public preview page — no API key). Returns [] on any failure; UI falls back to a
  subscribe card. Feed freshness = last build; daily scheduled build keeps it ≤24h old.
- **Auto-publish (runs inside GitHub Actions, daily 19:00 UTC / 23:00 Dubai)**: two-step
  pipeline, no LLM, no bot, no token — Sema just posts to @investsema as usual.
  1. `scripts/ingest.mjs pull` — public-preview scrape; keys on `data-post` (ignores
     album-child media ids), dedups against every content file's footer link + `seen.json`,
     downloads photos to `public/images/tg/<id>.jpg`, writes `scripts/.cache/pending.json`.
  2. `scripts/autopublish.mjs` — deterministic categorizer: SKIP (media-only, <25 words,
     service/promo/weather patterns, or no finance keyword) vs PUBLISH; PUBLISH writes
     `src/content/<longreads|setups>/<YYYY-MM>-tg<id>.md` **verbatim** (title = his first
     sentence, description + tags + markets from keyword lexicons; ≥150 words → long read,
     else setup with a `type:`). Marks every pending id in `seen.json`. Borderline posts are
     skipped on purpose — Sema hand-publishes those via `/admin`. Rules doc:
     `scripts/PUBLISH_PLAYBOOK.md`. **Why CI, not a cloud routine:** the earlier
     claude.ai cloud routine (`trig_01C24ejwKJ1Sa8QAPQXXsNa2`, now DISABLED) never pushed —
     unobservable + no repo write. GitHub CI already reaches t.me (the live feed proves it)
     and pushes via `GITHUB_TOKEN` (`permissions: contents: write`). Verified end-to-end.

- **Rich posts via the channel bot (added 2026-10-20; NEVER ACTIVE: no bot or token exists, see "Two languages"):** posts written with Telegram's rich
  editor (inline photos between paragraphs, headings, tables — e.g. #335) are invisible to
  the t.me preview. A dedicated bot (NOT @chepuliabot — that one is polled by Claude Code's
  Telegram channel, a second poller would steal its updates) is an admin of @investsema
  and receives them as `message.rich_message.blocks` (Bot API 10.1+).
  `.github/workflows/tg-inbox.yml` (every 2h, at :17) runs `scripts/tg-inbox.mjs fetch` →
  `scripts/inbox/<id>.json` (verbatim markdown via `scripts/lib/rich.mjs`, photos/videos
  downloaded to `public/images/tg/` in their inline positions) → commit+push → `ack`
  (confirms with Telegram only after the push, so nothing is lost). `ingest.mjs pull`
  prefers the inbox copy over the unreadable preview; `autopublish.mjs` judges/titles it
  from the plain text and writes the markdown body. Token: GitHub secret
  `TG_INBOX_BOT_TOKEN` (+ local `.env`, gitignored). Without the secret the workflow
  logs "skipping" and everything else behaves as before.
- Titles skip a bare greeting ("Всем привет!" → next sentence) — `titleFrom()`.
- **Socials (2026-12-10):** Telegram `@investsema`, Threads `@_s1mooon_` (`SITE.threads`/
  `SITE.threadsUrl`), X `@_s1mooon_` (`SITE.x`/`SITE.xUrl`). Nav item **"My Socials"** →
  `/socials/` (`src/pages/socials.astro`: avatar hero, 3 social cards, Telegram feed);
  `/telegram/` is an Astro `redirects` entry → `/socials/`. Social cards = official logo
  + name + handle + CTA, **no descriptions** (Sema). Logos in `public/logos/`: `telegram.svg`
  (official, Wikimedia), `threads.png` (official app icon), `x.svg` (official X mark on a
  black rounded tile). Monochrome glyphs for buttons in `src/components/SocialIcon.astro`. Primary CTA on home / About / every article is
  **"My Socials"** (not "Follow on Telegram"). Footer: Long Reads, Weekly Setups, Telegram,
  Threads, X, About — **no RSS link** (Sema; the feed itself still exists at /rss.xml).
- About hero: Sema's photo (`public/images/avatar.jpg`, 112px circle) sits right of the
  title's first line (his marked spot); ≤1040px it stacks above the eyebrow. About intro
  copy is Sema's 2026-12-10 text (Telegram + Threads for lifestyle, X link).
- Long Reads page eyebrow = "Markets & Life".

## Deployment
- **Custom domain (2026-12-10): https://investsema.com** — domain registered at Cloudflare
  (account logged in in Sema's Chrome). A Cloudflare **Worker `investsema`**
  (`cloudflare/worker.js` + `wrangler.toml`) is bound as a Workers *custom domain* on
  `investsema.com` and `www.investsema.com` — Cloudflare created the DNS records + certs
  itself. The Worker proxies every request to the GitHub Pages origin
  `lopushokbot.github.io/invest-sema/<path>` (rewrites GitHub's trailing-slash redirects
  back onto the domain, www/http → https://investsema.com 301, 5-min edge cache).
  **GitHub Pages is still the build/deploy target** — CI, auto-publish and tg-inbox are
  unchanged; the Worker never needs redeploying for content. Site builds with base `/`
  (all asset paths root-absolute: `/images/tg/…`, `/fonts/…`); an inline script in
  `Base.astro` sends anyone on the old github.io URL to the same path on investsema.com.
  No `public/CNAME` and no Pages custom domain on purpose (the Worker fronts the origin).
  Redeploy the Worker only if `worker.js` changes: `cd cloudflare && npx wrangler deploy`
  (wrangler is OAuth-logged-in on this Mac; `npx wrangler login` if it expires).
- **Status: LIVE (deployed 2026-07-23; on investsema.com since 2026-12-10) → https://investsema.com/**
- Repo `lopushokbot/invest-sema` (public), Pages source = GitHub Actions.
  `.github/workflows/deploy.yml` builds + deploys on push to main, daily at 19:00 UTC
  (23:00 Dubai — also runs auto-publish; feed refreshes every build), and on manual
  dispatch (`gh workflow run deploy.yml`). Auto-publish steps are gated
  `if: github.event_name != 'push'` so they run on the cron/dispatch, not on our own
  content commits. To ship changes: commit + push to main → auto-deploys in ~1–2 min.
- **Posting from the live admin** (`https://investsema.com/admin/`): "Sign In Using Access Token"
  with a GitHub fine-grained PAT (repo `lopushokbot/invest-sema`, Contents: Read+Write).
  Publish commits to main → auto-deploy. Sema creates the PAT once; nothing else needed.

## SEO (2026-12-10)
- Language pairs: `hreflang` en/ru/x-default on every page + in the sitemap (2026-12-23).
- `src/lib/seo.ts`: `clip()` (meta descriptions ≤158 chars),
  `firstImage()` (post's first image → og:image when no cover), `siteGraph()` (WebSite + Person
  with sameAs Telegram/Threads/X), `breadcrumbs()`.
- `Base.astro` props: `lang`, `noindex`, `schema` (extra JSON-LD nodes), `ogImageAlt`; slot
  `head` for page-specific meta. Emits robots (max-image-preview:large), og:locale, twitter
  site/creator, theme-color, one JSON-LD `@graph` per page. Long titles (>48) drop the brand suffix.
- Articles (`Article.astro`): `<html lang>` = the version's language,
  BlogPosting + BreadcrumbList JSON-LD, `article:*` meta. List pages: CollectionPage + ItemList.
  About: ProfilePage. 404: noindex.
- Sitemap: `<lastmod>` from post frontmatter dates (astro.config `serialize`); /telegram/ + 404
  filtered out. robots.txt disallows /admin/ (Worker also sends `X-Robots-Tag: noindex` there).
  Markdown images get `loading=lazy decoding=async` (rehype plugin in astro.config).
- **IndexNow** (Yandex/Bing): key file `public/<key>.txt` + `scripts/indexnow.mjs`; `deploy.yml`
  job `indexnow` (after deploy) submits sitemap URLs changed in the last 3 days + home/list
  pages. `node scripts/indexnow.mjs --all` resubmits everything.
- Worker: real 301 `/telegram/` → `/socials/`.
- **Worker sets Cache-Control itself** (2026-12-10): HTML/XML/JSON `max-age=0, must-revalidate`,
  `/assets/*` (hashed) 1 year immutable, other files 1h; edge cache 60s. Without this Cloudflare's
  zone default (Browser Cache TTL 4h) made visitors see stale pages for hours after a deploy
  (Sema saw the old "Telegram" nav on Long Reads/Setups). Cache purge isn't possible with
  wrangler's OAuth scopes — rely on these headers.
- Not done (needs Sema's accounts): Google Search Console + Yandex Webmaster verification —
  add the site there, paste the verification meta code into `Base.astro`, submit the sitemap.

## Known Issues & Gotchas
- **Channel renamed @investsyoma → @investsema (2026-12-10).** Old username no longer resolves
  (t.me/s/investsyoma is empty). `SITE.telegram`, `ingest.mjs`, `autopublish.mjs`, `tg-inbox.mjs`
  all use `investsema`; post IDs are unchanged, so every content footer link was rewritten to
  t.me/investsema/<id>. `ingest.mjs` `OLD_CHANNELS` keeps old-name footer links counting as
  published (dedup). If the channel is ever renamed again: change the 4 constants + rewrite links.
- Telegram feed cards: no avatar, Telegram logo + `@investsema` (Sema, 2026-12-22). No "feed refreshes"
  note on /socials/. About CTA row = My Socials + Start with a long read only.
- `npx astro build` must run **from the project dir** — from elsewhere npx resolves a
  bare vite and errors with a confusing stack.
- Font CSS uses absolute `/fonts/...` URLs (global.css can't use the url()
  helper). If the base path ever changes, update `src/styles/global.css` @font-face too.
- `src/lib/telegram.ts` sanitizer uses control-char sentinels (0x01–0x05) — they are
  intentional, invisible in editors; don't "clean them up".
- Telegram post photos hotlink Telegram's CDN (`cdn*.telegram-org`) with
  `referrerpolicy="no-referrer"` — if they ever break, drop the photo block; text posts
  are unaffected.
- Charts require `.mdx` (import Chart component); plain `.md` handles text + images.
- **All content = Sema's real Telegram posts, VERBATIM (his explicit instruction —
  "don't write long reads, just post them as they are").** Russian text untouched (translations are separate files, see "Two languages");
  photos from the original posts live in `public/images/tg/<postid>.jpg`; each entry
  ends with a link to the original t.me post.
- **Content rule (Sema's, updated 2026-07-23): classify by SUBSTANCE, not a fixed
  count.** A **long read** = a substantial analysis / deep-dive / how-to (roughly
  150+ words). A **setup** = a shorter take, call, review, or news note (type: Trade
  idea / Watchlist / Quick take, by content). **A month can have several long reads
  (April has 2: #300 US + #301 Russia) or none** — don't force one-per-month. Only
  investing content is published; lifestyle / travel / business-club revenue / memes /
  pure-photo posts are skipped (but still marked in seen.json). Text stays verbatim.
- Long reads: Oct'25 #258 #260 #262, Nov'25 #266, Jan'26 #274, Feb'26 #277 #282,
  Apr'26 #300 #301, Jul'26 #309, Aug'26 #328 #332. Setups: Dec'24 #118 #119 #126,
  Apr'25 #128 #184, Oct'25 #253 #263 #264 #265, Nov'25 #206, Jan'26 #271 #272,
  Feb'26 #278 #279, Apr'26 #306, Jul'26 #318, Aug'26 #319 #330.
- **Sema's call overrides the word-count heuristic.** He can designate an image-heavy
  short post as a long read (e.g. #266 crypto-watchlist screenshot, #274 Trump/Greenland
  screenshot) — the picture carries the substance. When he names a post as a long read,
  move it to longreads/ verbatim regardless of length, keep its real date. His mid-July
  date references can be off — match by the described image/topic, not the stated date.
- **Some posts are invisible to the web scraper — read them in the Telegram app.**
  Telegram's public preview renders certain messages as "Please open Telegram to view
  this post" with **no text and no media URLs**, even though the app shows the full post.
  The trigger is unconfirmed (#332 has a custom Pepe emoji and was edited — either could
  matter). Nothing can be published from the web for those. Recovery procedure that works (used for #332, see RUNBOOK): open
  `tg://resolve?domain=investsema&post=<id>` and screen-capture the desktop app.
  `ingest.mjs` now flags these (`unreadable`) and `autopublish.mjs` holds them in
  `seen.blocked` for `RETRY_DAYS` (14) with a NEEDS ATTENTION log line instead of
  silently marking them handled.
- **Display (Sema's preferred):** Long Reads page is **grouped by month** (header +
  "N long read(s)" count). Each long read is a **big box** showing its EXACT date
  (formatDate): a month with 1 → full-width box, 2 → side by side, 3 → wrap
  (`.lr-grid` = `repeat(auto-fit,minmax(440px,1fr))`). Home leads with "THE LONG READ ·
  [latest month]" and that month's big box(es). Setups use the smaller card
  (`minmax(300px,1fr)`). Two card styles total: big long-read box + compact setup card.
  Long-read article eyebrow is just "Long Read" (byline carries the exact date).
- **Markets:** every post has a `markets` frontmatter array from {US, Crypto, Russia}
  (the 3 markets Sema covers). Both Long Reads and Setups have filter buttons
  (All + 3). Defined once in `MARKETS` (config.ts). Set markets in the admin's
  multi-select. A post can have several; none = shows only under "All".
- **Logo:** `public/logo.png` (transparent, Sema's arrow/candles mark) in header +
  footer + favicon + OG card. If replacing, drop a new mark and re-run the bg-removal
  (see RUNBOOK v5 changelog) to keep it transparent for dark mode.
- **Position Memos: REMOVED from the public site 2026-11-26 (Sema's request).** No `/memos/`,
  no collection, no admin section. Old memo files are in git history only. Don't re-add unless asked.
- About page: Sema's own copy (title "(Hopefully) Useful thoughts about markets", intro,
  "How I think", "The fine print"). "My small investment-related projects" section is split
  into **two tabs** (Sema, 2026-11-26): **DeFi Course** (DeFi Course card)
  and **Financial Dashboards** (Stablecoin APY, Russian Portfolio, US Portfolio Valuation,
  CNY Bonds, Deposits & Savings Rates). Text tabs styled like the long-read filters, ARIA
  tablist + arrow keys; `about/#dashboards` opens the second tab. URLs in `SITE.projects`.
  CNY Bonds links to the PUBLIC market-only page (github.com/lopushokbot/cny-bonds, pushed
  weekly from `~/cny-bonds-dashboard`); Sema's positions stay private (Telegram only).
  About is in the nav.
- Setups page is **month-grouped** (header + count), same as Long Reads.
- **Admin panel (Sema self-serve): Sveltia CMS at `public/admin/`** — two sections
  (Long Reads, Weekly Setups). Local editing via `Invest Sema Admin.command` ("Work with
  Local Repository", Chrome FS Access, no login); hosted editing via GitHub PAT after
  deploy ("Sign In Using Access Token"), publish = commit = auto-deploy. No OAuth
  worker. `assetUrl()` resolves CMS-uploaded image paths. See RUNBOOK "Admin panel".
