# Invest Sema

## Overview
Sema's public investing publication: monthly long reads, weekly setups/ideas, position
memos (one per holding, grouped by market), and a live
feed from his Telegram channel (@investsyoma). Free for readers. Apple-inspired design
(New York headings, Inter body, light + true-black dark mode). Built so paid tiers /
member login can be added later without a rewrite.

## Live URLs
| Environment | URL |
|-------------|-----|
| Live | https://lopushokbot.github.io/invest-sema/ (after first deploy) |
| GitHub | https://github.com/lopushokbot/invest-sema (created at deploy time) |
| Local path | /Users/iibot/Documents/ppppp/workspace/invest-sema/ |
| Local preview | `npx astro preview --port 4322` → http://localhost:4322/invest-sema/ |

## Tech Stack
- **Astro 5** (static output) + @astrojs/mdx, @astrojs/rss, @astrojs/sitemap
- No client framework — vanilla JS islands (theme toggle, scroll reveal, chart tooltips, filters)
- Fonts bundled in `public/fonts/`: New York (woff2, converted from ~/Library/Fonts via fontTools) + InterVariable
- Chart palette from the dataviz skill's reference palette, validated on this site's surfaces (light #ffffff, dark #101012), capped at 4 series

## Architecture
```
invest-sema/
├── astro.config.mjs        — site/base config (base: /invest-sema, trailingSlash always)
├── src/
│   ├── lib/config.ts       — SITE constants (name, telegram channel), url() base helper
│   ├── lib/telegram.ts     — build-time scrape of t.me/s/investsyoma (fails soft → CTA card)
│   ├── content.config.ts   — collections: longreads, setups, memos (zod schemas)
│   ├── content/longreads/  — monthly pieces (.md or .mdx)
│   ├── content/setups/     — weekly pieces (.md)
│   ├── content/memos/      — position memos (.md), one per holding, `market:` = section
│   ├── layouts/Base.astro  — head/SEO/OG, header, footer, theme + reveal scripts
│   ├── layouts/Article.astro — article shell (hero, cover, prose, share footer)
│   ├── components/         — Chart, Gallery, LongReadCard, SetupCard, MemoCard, TelegramStrip
│   └── pages/              — index, longreads/, setups/, memos/, telegram, about, 404, rss.xml
├── scripts/
│   ├── ingest.mjs          — Telegram → site ingestion (pull|mark|list), no creds
│   ├── seen.json           — committed state: ids already handled (published or skipped)
│   ├── PUBLISH_PLAYBOOK.md  — exact procedure the daily publishing agent follows
│   └── .cache/             — transient pending.json (gitignored)
├── public/fonts|covers|images|og-default.png|robots.txt|favicon.svg
└── .github/workflows/deploy.yml — build + Pages deploy on push, daily 05:00 UTC, manual
```

## Data Sources
- **Telegram feed**: `https://t.me/s/investsyoma` scraped at build time (regex over the
  public preview page — no API key). Returns [] on any failure; UI falls back to a
  subscribe card. Feed freshness = last build; daily scheduled build keeps it ≤24h old.
- **Auto-publish (runs inside GitHub Actions, daily 19:00 UTC / 23:00 Dubai)**: two-step
  pipeline, no LLM, no bot, no token — Sema just posts to @investsyoma as usual.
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

- **Rich posts via the channel bot (added 2026-10-20):** posts written with Telegram's rich
  editor (inline photos between paragraphs, headings, tables — e.g. #335) are invisible to
  the t.me preview. A dedicated bot (NOT @chepuliabot — that one is polled by Claude Code's
  Telegram channel, a second poller would steal its updates) is an admin of @investsyoma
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
- Social: X `@_s1mooon_` (`SITE.x`/`SITE.xUrl`) on About (text + button), Telegram page
  (button), footer.

## Deployment
- **Status: LIVE (deployed 2026-07-23) → https://lopushokbot.github.io/invest-sema/**
- Repo `lopushokbot/invest-sema` (public), Pages source = GitHub Actions.
  `.github/workflows/deploy.yml` builds + deploys on push to main, daily at 19:00 UTC
  (23:00 Dubai — also runs auto-publish; feed refreshes every build), and on manual
  dispatch (`gh workflow run deploy.yml`). Auto-publish steps are gated
  `if: github.event_name != 'push'` so they run on the cron/dispatch, not on our own
  content commits. To ship changes: commit + push to main → auto-deploys in ~1–2 min.
- **Posting from the live admin** (`/invest-sema/admin/`): "Sign In Using Access Token"
  with a GitHub fine-grained PAT (repo `lopushokbot/invest-sema`, Contents: Read+Write).
  Publish commits to main → auto-deploy. Sema creates the PAT once; nothing else needed.

## Known Issues & Gotchas
- `npx astro build` must run **from the project dir** — from elsewhere npx resolves a
  bare vite and errors with a confusing stack.
- Font CSS uses absolute `/invest-sema/fonts/...` URLs (global.css can't use the url()
  helper). If the base path ever changes, update `src/styles/global.css` @font-face too.
- `src/lib/telegram.ts` sanitizer uses control-char sentinels (0x01–0x05) — they are
  intentional, invisible in editors; don't "clean them up".
- Telegram post photos hotlink Telegram's CDN (`cdn*.telegram-org`) with
  `referrerpolicy="no-referrer"` — if they ever break, drop the photo block; text posts
  are unaffected.
- Charts require `.mdx` (import Chart component); plain `.md` handles text + images.
- **All content = Sema's real Telegram posts, VERBATIM (his explicit instruction —
  "don't write long reads, just post them as they are").** Russian text untouched;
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
  `tg://resolve?domain=investsyoma&post=<id>` and screen-capture the desktop app.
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
- **Position Memos (added 2026-09-07, Sema's request):** `/memos/` — one memo per
  holding explaining why he holds it (thesis, pluses, risks, sell triggers). The page is
  divided into **five fixed market sections in this order: US, UAE, Russia, Crypto,
  Commodities** (`MEMO_MARKETS` in config.ts — separate from the 3-market `MARKETS`
  filter used by long reads/setups). Empty sections stay visible with a dashed
  "Nothing here yet" box; the hero has jump pills with per-market counts. Frontmatter:
  `title` (asset name), `ticker` (card monogram), `description` (one-line thesis),
  `date`, `market` (single enum), `logo` (optional, e.g. `logos/memos/btc.svg`; card
  falls back to a ticker monogram without it), `status` (Holding | Watching | Closed),
  `tags`. **Sema wants real asset logos, not generated tiles** — every memo should ship
  with one in `public/logos/memos/<ticker>.svg` (64×64 square, rounded rx 19 if it has
  a background). Current: btc (official Wikimedia mark), eth (official diamond on the
  brand's light square), spx (official S&P letterforms from the S&P Global SVG, white on
  S&P red #d6002a). Source SVGs came from Wikimedia Commons.
  Article eyebrow = "Position Memo · <market>", back link jumps to that market's anchor.
  House body structure: `## Основная идея`/`## Почему покупаю` → `## Плюсы` →
  `## Минусы / риски` → `## Когда продам` → `## Итог`. Text is Sema's own (from his
  "BTC memo.docx"), kept verbatim apart from markdown structure. Current memos: BTC +
  ETH (Crypto), S&P 500 (US). Home has a "Position Memos" strip (latest 3); Memos is in
  the footer (removed from the header nav 2026-10-20 per Sema); memos are in the RSS feed and the admin (third CMS section).
- About page: Sema's own copy (title "(Hopefully) Useful thoughts about markets", intro,
  "How I think", "The fine print"). "My small investment-related projects" section is split
  into **two tabs** (Sema, 2026-11-26): **DeFi Course** (DeFi Course + Position Memos cards)
  and **Financial Dashboards** (Stablecoin APY, Russian Portfolio, US Portfolio Valuation,
  CNY Bonds, Deposits & Savings Rates). Pill tabs styled like the long-read filters, ARIA
  tablist + arrow keys; `about/#dashboards` opens the second tab. URLs in `SITE.projects`.
  CNY Bonds links to the PUBLIC market-only page (github.com/lopushokbot/cny-bonds, pushed
  weekly from `~/cny-bonds-dashboard`); Sema's positions stay private (Telegram only).
  About is in the nav.
- Setups page is **month-grouped** (header + count), same as Long Reads.
- **Admin panel (Sema self-serve): Sveltia CMS at `public/admin/`** — three sections
  (Long Reads, Weekly Setups, Position Memos). Local editing via `Invest Sema Admin.command` ("Work with
  Local Repository", Chrome FS Access, no login); hosted editing via GitHub PAT after
  deploy ("Sign In Using Access Token"), publish = commit = auto-deploy. No OAuth
  worker. `assetUrl()` resolves CMS-uploaded image paths. See RUNBOOK "Admin panel".
