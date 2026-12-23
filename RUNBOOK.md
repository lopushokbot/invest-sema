# Invest Sema — Runbook

> This file contains step-by-step instructions for every recurring task in this project.
> Claude: read this file before doing ANY work on this project.

## Quick Reference
| Task | Command / Steps |
|------|----------------|
| Build | `cd /Users/iibot/hub/projects/invest-sema && npx astro build` |
| Preview locally | `npx astro preview --port 4322` → http://localhost:4322/ |
| **Admin panel (Sema self-serve)** | Double-click `Invest Sema Admin.command`, or live `/admin/` — see task below |
| Publish a long read | Admin → Long Reads → New, OR add file to `src/content/longreads/`, build, push |
| Publish a setup | Admin → Weekly Setups → New, OR add file to `src/content/setups/`, build, push |
| Domain / Worker | https://investsema.com = Cloudflare Worker `investsema` proxying GitHub Pages. Content deploys need nothing extra. Worker change: `cd cloudflare && npx wrangler deploy` |
| Refresh Telegram feed | Any rebuild/deploy does it (daily action also does it) |
| **Auto-publish new TG posts** | Automatic — GitHub Actions daily 23:00 Dubai (`ingest.mjs`+`autopublish.mjs`). See task below |

---

## Task: Auto-publish new Telegram posts — FULLY AUTOMATED (no action needed)

### What it does
Sema posts to @investsema as usual. **GitHub Actions** (`deploy.yml`, daily 19:00 UTC /
23:00 Dubai) runs `ingest.mjs pull` → `autopublish.mjs`, which categorizes new posts
(Long Read vs Setup vs skip), writes them **verbatim**, commits + pushes, and redeploys.
Nothing to run by hand. It's deterministic (no LLM) so it always behaves the same.

### How categorization works (`scripts/autopublish.mjs`)
- **SKIP** if: media-only, <25 words, matches a service/promo/weather pattern, or contains
  no finance keyword. Skipped ids are still recorded in `seen.json` so they don't resurface.
- **PUBLISH** (has finance signal + ≥25 words): title = his first sentence; description,
  tags, markets from keyword lexicons; **≥150 words → long read**, else **setup** (with a
  `type:`). Body is byte-for-byte his; photos + Telegram footer link appended.
- Borderline posts are skipped on purpose → Sema hand-publishes via `/admin` if he wants.
- **Lifestyle posts are skipped on purpose, even long ones** — Sema confirmed (2026-10-20) the
  NYC essay #336 does NOT belong on the site. Only market/economy posts become long reads.
- **Media**: photos → `public/images/tg/<id>[-n].jpg` (2+ photos render as a 2-column grid);
  short videos → `<id>-v<n>.mp4` + poster `.jpg`, embedded as `<video>` (clips >25 MB stay on
  Telegram). Post text is cut at the text div's own closing tag (`innerDiv`) so reaction
  counts and link-preview cards never leak into the article.
- Posts the web preview can't render at all (e.g. #335, Oct 16) are held in `seen.json →
  blocked` for 14 runs and listed as NEEDS ATTENTION in the CI log — hand-publish via /admin.

### To test / run on demand
`gh workflow run deploy.yml --repo lopushokbot/invest-sema` then
`gh run watch <id> --repo lopushokbot/invest-sema`. Locally you can dry-run the brain:
`npm run ingest` (writes `.cache/pending.json`) then `node scripts/autopublish.mjs`.

### Tuning
Edit the `FIN` / `MARKET_KW` / `TAG_KW` / `SKIP_RE` lexicons and `*_MIN_WORDS` at the top
of `scripts/autopublish.mjs`. Verify with the local dry-run before pushing.

### Retired
The claude.ai cloud routine `trig_01C24ejwKJ1Sa8QAPQXXsNa2` is **disabled** — it could not
push to the repo and its runs weren't observable. Do not re-enable; CI is the mechanism.

---

## Task: Rich posts (Telegram bot inbox)

### Setup status
Code + workflow live. **Needs the bot**: Sema creates it in @BotFather, adds it as an
admin of @investsema, sends the token → `gh secret set TG_INBOX_BOT_TOKEN --repo
lopushokbot/invest-sema` and put `TG_INBOX_BOT_TOKEN=…` in local `.env`. Verify:
`curl -s https://api.telegram.org/bot<token>/getMe`, then `gh workflow run tg-inbox.yml`.
Rights: the bot only needs to be an admin (receive posts) — untick everything else.

### How it works
`tg-inbox.yml` every 2h → `node scripts/tg-inbox.mjs fetch` (getUpdates, only
channel_post/edited_channel_post from @investsema that have `rich_message`) → writes
`scripts/inbox/<id>.json` + media → commit/push → `node scripts/tg-inbox.mjs ack`.
Daily deploy run publishes it via ingest → autopublish like any post. Edits made before
publishing overwrite the inbox copy. Telegram holds bot updates only ~24h — if the
workflow is broken for >1 day, posts from that window must be recovered by hand.

### Test without network
`node scripts/tg-inbox.mjs test <saved getUpdates.json>` prints the markdown it would write.

### Manual recovery (bot missed it)
Open `tg://resolve?domain=investsema&post=<id>` in the Mac app → right-click → Copy Text
→ `LANG=en_US.UTF-8 pbpaste`; photos: click → in-app viewer → `screencapture` + crop.
Don't do this while Sema is actively using the Mac — focus jumps break the clicks.

---

## Task: Translations (RU ↔ EN)

- **Automatic:** `com.lopushokbot.invest-sema-translate` runs `translate-run.sh` every hour; logs in `.translate/logs/`.
- **Fix wording:** admin → "Long Reads — translations" / "Weekly Setups — translations", or edit
  `src/content/translations/<coll>/<id>.en.md`. Leave `source` alone.
- **See what it would write:** `node scripts/translate.mjs --try setups/<id>` (saves nothing).
- **A post is held back** (`HELD` in the log: a number, link or picture differs): translate it by hand into the same
  file format, or fix the cause and run `FORCE_RUN=1 zsh translate-run.sh`.
- **Test without GitHub:** `REMOTE=file://<bare repo> BRANCH=<branch> WORK=<temp dir> zsh translate-run.sh`.
- **Preview for Sema:** `node scripts/preview.mjs && zsh ../private-dashboards/run.sh` → `/preview-invest-sema/` on the private site.

### Going live with the two versions (after Sema's OK)
1. Merge `bilingual` into main (fetch first: new posts may have arrived), run `node scripts/translate.mjs`, build, push.
2. Check the live site: `/`, `/ru/`, a post in both languages, phone width.
3. Install the schedule: copy the plist to `~/Library/LaunchAgents`, `launchctl bootstrap gui/$(id -u) <plist>`; add it to
   `ops/SCHEDULES.md`, `ops/health.mjs` and the hub tables.
4. `node scripts/indexnow.mjs --all`. Delete the preview (`~/hub/ops/preview/invest-sema`).

---

## Admin panel (Sveltia CMS) — how Sema posts himself

The panel lives at `public/admin/` (config in `public/admin/config.yml`). Two sections:
**Long Reads** → `src/content/longreads/`, **Weekly Setups** → `src/content/setups/`.
Fields match the content schemas exactly; images upload to `public/images/uploads/`
(path set via `public_folder`). `assetUrl()` in
`src/lib/config.ts` resolves cover paths whether relative or already base-absolute.

Two ways to use it:

- **Locally (works today, no deploy, no login):** double-click `Invest Sema Admin.command`
  in the project folder → browser opens the panel → click **"Work with Local Repository"**
  → pick the `invest-sema` folder → write → **Save**. Writes straight to the content files
  on disk (needs Chrome/Edge — File System Access API). Then someone runs a deploy to push.
- **Hosted, from anywhere incl. phone (after first deploy):** go to
  `https://investsema.com/admin/` → **"Sign In Using Access Token"** →
  paste a GitHub fine-grained PAT (repo `lopushokbot/invest-sema`, Contents: Read+Write) →
  write → **Publish**. That commits to `main`; the deploy Action rebuilds the live site in
  ~1–2 min. No OAuth app / Cloudflare worker required. The token is stored in the browser.

If Sema wants the one-click **"Sign In with GitHub"** button instead of a token, that needs
an OAuth proxy (Cloudflare Worker `sveltia-cms-auth` + a GitHub OAuth App) and
`backend.base_url` set in config.yml — optional, skip unless asked.

---

## Task: Publish a new long read (monthly)

### When to run
Sema sends text (any format — voice note transcript, doc, rough notes) and says publish.

### Steps
1. Create `src/content/longreads/<slug>.md` (or `.mdx` if it needs charts):
   ```
   ---
   title: "Title Here"
   description: "1–2 sentence summary shown on cards and in SEO."
   date: 2026-08-01
   cover: covers/<slug>.svg        # optional
   tags: [Macro, Crypto]           # from: Macro, Crypto, Equities, Strategy (free-form ok)
   ---

   Body in markdown…
   ```
2. **Images**: drop files into `public/images/<slug>/`, reference as
   `![Alt text](/images/<slug>/photo.jpg)` — absolute path incl. base.
   Add `*Caption text*` on the next line for a styled caption.
3. **Charts** (needs `.mdx`): after frontmatter add
   `import Chart from '../../components/Chart.astro';` then
   ```
   <Chart title="…" type="line|area|bar" labels={[…]}
     series={[{ name: '…', values: [-…] }]} prefix="$" suffix="B" note="source note" />
   ```
   Max 4 series. Photo grids: `import Gallery from '../../components/Gallery.astro';`
4. **Cover**: create an elegant abstract SVG in `public/covers/<slug>.svg` (match the
   existing two — soft gradients, thin line-chart motif, no text).
5. Build and eyeball the article page locally (preview server).
6. Commit + push to main — the action deploys automatically.

### Validation
- [ ] Article renders at /longreads/<slug>/, appears on home ("The Long Read") and index
- [ ] Reading time, tags, cover all show; dark mode looks right

---

## Task: Publish a new weekly setup

Same as long read but in `src/content/setups/`, no cover, extra frontmatter field
`type: "Trade idea" | "Watchlist" | "Quick take"`. Keep them short (1–3 min read),
always include a "what proves it wrong" line — that's the house style.

---

## Task: First deploy (pending Sema's OK)

### Prerequisites
Sema has reviewed the local site and said deploy.

### Steps
1. `cd /Users/iibot/hub/projects/invest-sema`
2. `git init -b main && git add -A && git commit -m "Invest Sema v1"`
3. `gh repo create lopushokbot/invest-sema --public --source . --push`
4. Enable Pages with Actions source:
   `gh api -X POST repos/lopushokbot/invest-sema/pages -f build_type=workflow`
5. `gh workflow run deploy.yml` (or push triggers it) — wait for green:
   `gh run watch`
6. Verify https://investsema.com/ (pages, fonts, Telegram feed, OG tags).
7. Update CLAUDE.md here + root CLAUDE.md Known Projects + memory to "deployed".

---

## Task: Change Telegram channel / branding

- Channel: edit `telegram` + `telegramUrl` in `src/lib/config.ts` (one place), rebuild.
- OG image: regenerate via scratchpad `og-card.html` + Playwright screenshot →
  `public/og-default.png` (1200×630).

---

## If something goes wrong
| Symptom | Cause | Fix |
|---------|-------|-----|
| Build error mentioning bare vite path | Ran npx outside project dir | `cd` into project first |
| Telegram sections show subscribe card only | t.me fetch failed/blocked at build time | Rebuild; if persistent, check `curl -A "Mozilla/5.0" https://t.me/s/investsema` |
| New piece not appearing | `draft: true` or future quirks in frontmatter | Check frontmatter; date can be future — it still shows (sorted desc) |
| Fonts fallback to serif/system | Base path changed without updating @font-face URLs | Fix `src/styles/global.css` |

---

## Changelog
- 2026-12-23 — **Two language versions LIVE (approved by Sema).** English at /, Russian at /ru/, all 38 posts in both, switch, first-visit language, hourly automatic translation. Own X texts used for #344, #347, #363. Stray Telegram text (link preview, reply quote) removed from the Russian #328 and #319. English version links to X where the post is there (#344, #347, #363). Buffett post (#362) relabelled Quick take (Sema).

- 2026-12-22 — **Design v2 LIVE** (Sema approved the private preview): Open Runde, dark pill nav, rounded cards, text tabs, page transitions, new share image. Colours, posts and pipeline unchanged. Deployed as 296fc23. **Back to the classic design:** `git checkout main && git pull && git checkout v1-classic -- src/components src/layouts src/lib src/pages src/styles public/fonts public/og-default.png && git rm -f src/components/Icon.astro src/components/FilterTabs.astro src/lib/tabs.ts`, build, commit, push (posts stay). Full old copy: `~/hub/archive/invest-sema-v1-classic-2026-12-22/`.

- 2026-12-10 (later 8): Stale-page bug (old "Telegram" nav after the rename) = browser cache from Cloudflare's 4h default. Worker now sends `Cache-Control: max-age=0, must-revalidate` for pages, immutable for `/assets/`, edge TTL 60s. Redeployed with `npx wrangler deploy`.

- 2026-12-10 (later 7): Home hero eyebrow "Markets · Crypto · Life" → "Markets · Life" (Sema).

- 2026-12-10 (later 6): Home — tighter gap between hero buttons and "The Long Read" (~150px → 80px): hero bottom padding 72→32px (mobile 48→24px), first section `.section-first` top padding 48px.

- 2026-12-10 (later 5): Removed the white band above the footer on pages ending in a tinted `.section.alt` (home): `main:has(> .section.alt:last-child) + .site-footer { margin-top: 0 }` in global.css.

- 2026-12-10 (later 4): **SEO pass** — JSON-LD (WebSite/Person/BlogPosting/Breadcrumb/CollectionPage/ProfilePage), per-article `lang` (ru) + og:locale, post images as og:image, article:* meta, snippet-length descriptions, robots meta, sitemap lastmod, robots.txt disallow /admin/, 404 noindex, lazy images, IndexNow job in deploy.yml, Worker 301 for /telegram/. See CLAUDE.md "SEO".

- 2026-12-10 (later 3): Telegram channel renamed → **@investsema** (t.me/investsema): config, ingest/autopublish/tg-inbox constants, all content footer links + seen.json rewritten (IDs unchanged; `OLD_CHANNELS` dedup fallback). Feed cards lost the small avatar. Removed the "feed refreshes" note on /socials/. About CTA row trimmed to My Socials + long read.

- 2026-12-10 (later 2): My Socials cards — descriptions removed; official Telegram / Threads / X logos (Wikimedia Commons) in `public/logos/`.

- 2026-12-10 (later): Threads added (config, About text + button, footer, Socials card). "Telegram" nav/page → **My Socials** at `/socials/` (old `/telegram/` redirects). "Follow on Telegram" CTAs (home, About, article footer) → "My Socials". RSS removed from footer. About: new intro copy + photo beside the title. Long Reads eyebrow → "Markets & Life".

- 2026-12-10: **Moved to custom domain https://investsema.com.** Built with base `/` (all `/invest-sema/` paths → root, incl. content images, fonts, ingest/tg-inbox scripts, admin `public_folder`, RSS, robots). Cloudflare Worker `investsema` (`cloudflare/`) deployed via wrangler with custom domains investsema.com + www (auto DNS + certs), proxying the GitHub Pages origin. Old github.io URLs redirect via inline script in Base.astro. Verified: all pages/fonts/images/RSS/sitemap 200, /about → /about/ 301 on-domain, www + http → apex 301, 404 page, old URL redirect.

- 2026-11-26 (later): **Position Memos removed from the public site** (Sema). Deleted `/memos/` pages, MemoCard, the memos collection + content (BTC, ETH, S&P 500) and logos, the home strip, footer link, About card, RSS items and the admin section. Old memos are recoverable from git history (before this commit). Don't re-add without Sema asking.
- 2026-11-26: About projects split into two tabs (Sema): **DeFi Course** (DeFi Course + Position Memos) and **Financial Dashboards** (Stablecoin APY, Russian Portfolio, US Portfolio Valuation + new CNY Bonds → https://lopushokbot.github.io/cny-bonds/ (public market-only page from `~/cny-bonds-dashboard`, weekly on Wednesdays) and Deposits & Savings Rates → https://lopushokbot.github.io/ru-deposits-dashboard/). `SITE.projects.cnyBondsDashboard` / `depositsDashboard`. `about/#dashboards` deep-links the second tab.
- 2026-10-26: About avatar photo removed (Sema). Standardized post cards: every card fills its grid cell (equal heights per row), same divider-footer on setup/long-read/memo/Telegram cards, clamped titles/descriptions, Telegram previews collapse blank lines + show bare URLs as domain (fixes overflow), 8-line clamp (3 with photo). Retitled 3 "Всем привет!" posts (#318, #319, #334); autopublish `description()` now drops a bare opening greeting.
- 2026-10-20: Oct long read = #335 (rich post, recovered from the app); NYC #336 skipped per Sema (lifestyle). Bot inbox for rich posts (tg-inbox.yml + scripts/lib/rich.mjs). Video embeds, 2-col photo grid, reaction/link-preview leak fix (innerDiv). Memos out of header nav; X link on About/Telegram/footer.

- **2026-09-07 (later)** — Real logos on memo cards per Sema ("you have generated purple things there"). New optional `logo` frontmatter field (schema + admin image widget + `MemoCard` renders it in place of the ticker tile). Added `public/logos/memos/{btc,eth,spx}.svg`: BTC = official Wikimedia `Bitcoin.svg` (viewBox added); ETH = official `Ethereum_logo_2014.svg` polygons on the brand's light rounded square; SPX = the S, &, P paths from Commons `S&P_Global_logo.svg` in white on S&P red with the signature bar (no square S&P 500 mark exists on Commons; Google Images results were the Brandfetch tile, which this reproduces from the official vector). Verified light + dark.
- **2026-09-07** — **Position Memos section (Sema's request).** New `memos` content collection + `MemoCard` + `/memos/` page divided into 5 fixed market sections (US, UAE, Russia, Crypto, Commodities — `MEMO_MARKETS` in config.ts) with jump pills, per-section counts and dashed empty states; `/memos/<slug>/` articles via the Article layout (eyebrow "Position Memo · <market>", status pill). Imported the 3 memos from `~/Downloads/Telegram Desktop/BTC memo.docx` verbatim (markdown structure added): BTC → Crypto, S&P 500 → US, ETH → Crypto, all `status: Holding`, dated 2026-09-07. Wired in: header nav "Memos" + footer "Position Memos", home strip "Position Memos" (latest 3, Telegram section moved to the alt background), RSS items, third Sveltia CMS section in `public/admin/config.yml`. About page: the DeFi Alpha Chat card was **replaced** by a Position Memos card (internal link, inline doc icon); `SITE.projects.defiAlphaChat` removed.
- **2026-08-27** — About page: added a 5th project card, "US Portfolio Valuation" → https://lopushokbot.github.io/us-portfolio-dashboard/ (`SITE.projects.usDashboard` in `src/lib/config.ts`, card in `src/pages/about.astro`, reuses `logos/dashboard.png`).
| Date | Change |
|------|--------|
| 2026-08-27 | **Published the 2nd August long read (#332, Aug 26) — "Немного о ситуации на рынках".** Why it never auto-published: Telegram's public preview renders that message as *"Please open Telegram to view this post"* and exposes **no text and no media URLs**, while the desktop app shows the full post. Trigger unconfirmed — the message contains a custom/premium Pepe emoji and is marked "edited"; neither is proven to be the cause. What IS measurable: a fresh scrape returns 0 characters of text for #332 while every other August post returns its text (#318 370, #319 263, #328 3651, #330 176, #331 55). `/s/`, `?embed=1`, the post page and its OG tags all return zero text, so ingest saw an empty post and autopublish skipped it as media-only. **Recovery procedure that worked (reuse it):** `open "tg://resolve?domain=investsema&post=<id>"` to jump the desktop app to the post, then `screencapture -x -o` (needs `dangerouslyDisableSandbox`) and read the crops. The Telegram window is small and the pinned-message bar overlays the top of the chat — jumping to a *neighbouring* post and burst-capturing 8–10 frames during the scroll animation gets the parts that don't fit on one screen. Text transcribed verbatim (his `-` separators escaped as `\-` so markdown doesn't turn them into bullets); the portfolio donut (BTC 77.4 / ETH 11.8 / HYPE 4.7 / AAVE 2.3 / BNB 1.5 / PEPE 1.1 / JUP 0.6 / PUMP 0.5) cropped from the capture to `public/images/tg/332.jpg` with his caption "Мой потфель на 26/08/26". The custom Pepe emoji has no Unicode equivalent and was dropped. August now has 2 long reads (#328, #332). **Pipeline hardened:** `ingest.mjs` sets `unreadable` on posts with the `message_media_not_supported` block and no text; `autopublish.mjs` holds those in `seen.blocked` for `RETRY_DAYS = 14` and logs `! #<id> NEEDS ATTENTION` instead of silently marking them handled. Also confirmed the rest of August is correct: #319 (Aug 3) is a setup, #330 a setup, #323/#329/#331 correctly skipped.
| 2026-07-23 | **Bloom-style restyle (LOCAL PREVIEW ONLY — uncommitted working-tree changes; live site still on the old blue theme until Sema approves).** Reskinned to the Framer "Bloom" aesthetic using the logo's green (#10d090) + indigo (#5030e0), no pink. Changes in global.css tokens + Base.astro header: soft green→lavender fixed gradient background (--page-bg), floating pill nav + round glass theme toggle, pill badge eyebrows, green tag pills, purple primary / lavender ghost buttons, 26px card radius, deeper indigo ink (#17163a), warm soft shadows. Dark mode = deep indigo-black (#0a0912) with green/purple. Structure/sections all unchanged. OG card regenerated to match. To ship once approved: `git add -A && git commit && git push` (auto-deploys). To discard: `git checkout .`. |
| 2026-07-23 | **DEPLOYED.** Created public repo lopushokbot/invest-sema, pushed, enabled Pages (Actions source), deploy workflow succeeded. Live at https://lopushokbot.github.io/invest-sema/ — all pages/assets/RSS/sitemap/fonts/logo 200, Telegram feed populated at build. Future changes: commit + push to main → auto-deploy. Sema can now post from the live /admin/ via a GitHub PAT ("Sign In Using Access Token"). |
| 2026-07-23 | Setups page now month-grouped (headers + counts), matching Long Reads. About page rewritten with Sema's own copy (title "(Hopefully) Useful thoughts about markets"; typos fixed; "The fine print" kept verbatim). Projects section renamed "My small investment-related projects" and Russian Portfolio Dashboard added (SITE.projects.ruDashboard → lopushokbot.github.io/ru-portfolio-dashboard/). |
| 2026-07-23 | Promoted 3 posts to long reads per Sema (he judges some image-heavy short posts as long reads — his call beats word count). #282 Feb 28 "no fuel" (US/Crypto). #266 Nov 3 crypto watchlist screenshot (BTC/ETH/SOL/HYPE/PUMP/AAVE). #274 Jan 21 Trump/Greenland tariffs screenshot. His "March 1/4" date refs were off — those dates are a crisis-characters meme (#284) + a Dubai joke (#285); matched instead by his descriptions (Trump picture → #274, crypto graph → #266). Confirmed no long reads exist before Oct 2025 (channel start Apr 2022 = short calls + lifestyle only). |
| 2026-07-23 | Display per Sema. Re-tiered 3 too-short "long reads" to setups (#265 53w, #206 26w, #272 31w) so long reads are uniformly substantial (that's why Oct looked overloaded). Long Reads: kept **month grouping** with a **big box per long read** (1/month → full-width, 2 → side by side) and each box shows its EXACT date. Home leads with "THE LONG READ · [month]" big box. Two card styles: big long-read box + compact setup card. |
| 2026-07-23 | Full-channel backfill. Scraped all 80 posts (2022→now). Rule changed: classify by SUBSTANCE (long read = ~150+ words analysis), multiple long reads/month allowed. April now has 2 long reads (#300 US w/ portfolio pic moved up from setups, #301 Russia). Added long reads #258/#260/#262 (Oct DeFi + market-week). Added setups #118/#119/#126 (Dec'24), #128/#184 (Apr'25), #253/#263/#264 (Oct'25), #271/#274 (Jan'26) — all verbatim, photos in public/images/tg/. Skipped lifestyle/travel/business-club/memes. seen.json marked through #310 so the daily agent only takes genuinely new posts. Playbook + CLAUDE.md rule updated. |
| 2026-07-22 | v1 built: Astro site, 5 sections, live TG feed (@investsema), chart/gallery components, fonts bundled, SEO+RSS+sitemap, deploy workflow ready. Local only — awaiting Sema's OK to deploy. |
| 2026-07-22 | v2 per Sema: long reads are now his REAL Telegram posts VERBATIM (10 posts, Oct 2025–Apr 2026, Russian, original photos in public/images/tg/, link to original at bottom). NEVER rewrite/translate his posts — he was explicit. Month-first design: index grouped by month, month eyebrows on cards/articles, home features the latest month's posts. Slimmed: nav = Long Reads/Setups/Telegram; About footer-only (Sema will rewrite it); subscribe strip removed. Covers/tag-filter removed from long reads. |
| 2026-07-22 | v3 per Sema: ONE long read per month, chosen by word count (winners: #265 Oct, #206 Nov, #272 Jan, #277 Feb, #301 Apr). All other posts rotated to Weekly Setups with their dates (#266, #278, #279, #282, #300, #306) — Claude's 3 sample setups deleted. About restored to nav (text still placeholder for Sema's rewrite). |
| 2026-07-22 | About page: added "My DeFi projects" cards — DeFi Course, Stablecoin APY Dashboard, DeFi Alpha Chat (t.me/defistable). Links live in SITE.projects (config.ts). |
| 2026-07-22 | v4: added self-serve admin (Sveltia CMS) at public/admin/ — two sections (Long Reads, Weekly Setups). Local mode via `Invest Sema Admin.command` (FS Access, no login); hosted mode via PAT after deploy. Added assetUrl() so CMS-uploaded covers resolve with the base path. No server infra needed. |
| 2026-07-23 | v5: market subsections. New `markets` frontmatter field (array of US / Crypto / Russia) on both collections; filter buttons (All + 3 markets) on Long Reads (hides empty months) and Setups. Added to admin as a multi-select. Tagged all 11 posts. A post can belong to multiple markets. Empty-state text when a market has no posts. |
| 2026-07-23 | v5: brand logo added (Sema's green-arrow/purple-candles mark). Background removed → transparent public/logo.png (+ logo-mark.png, favicon-32.png). Shown in header + footer next to wordmark, as favicon/apple-touch-icon, and in the OG share card. Old favicon.svg removed. Source: ~/Downloads/Telegram Desktop/photo_2026-07-23_15-36-46.jpg. |
| 2026-07-23 | Auto-publish pipeline: `scripts/ingest.mjs` (pull/mark/list) scrapes t.me/s/investsema (keys on data-post, ignores album-child ids 311–315, dedups vs footer links + `seen.json`, downloads photos), writes `.cache/pending.json`. `scripts/PUBLISH_PLAYBOOK.md` = the daily agent's procedure (verbatim, one long read/month by word count, skip chatter). Baseline seeded through #310. `npm run ingest` added. Tested live: correctly found the backlog + skipped album media. No bot/token. Activates fully at deploy (daily cloud routine). |
| 2026-07-23 | Added July long read #309 (oil/Iran + US Big Tech rotation, NVIDIA/Meta/SPCX), markets [US]. Its 6-photo album (#310) was lifestyle/nature, NOT investing — Sema said exclude, so photos dropped. Fixed telegram.ts decodeEntities to handle all numeric HTML entities (&#33; etc.) so the live feed shows "!" not "&#33;". Long-read market tags stand as: Oct US, Nov Crypto, Jan US, Feb Crypto, Apr Russia, Jul US (each post is single-topic; multi-tagging ready in schema+admin for future comprehensive reviews). |
