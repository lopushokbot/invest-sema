#!/bin/zsh
# The site check, 4 times a day (Sema, 2026-12-23): 11:00, 15:00, 19:00, 23:00 Dubai, and at login.
# New Telegram posts -> site; posts Telegram hides from the web -> text from Sema's own X post;
# then the other language, X links, push -> deploy. Automatic, no approval needed (Sema).
# GitHub's own nightly run stays as a backup.
# It works in its own clone (.translate/repo), never in the working folder.
#   REMOTE / BRANCH / WORK  override the repository, for tests
set -u
cd "$(dirname "$0")"
REMOTE=${REMOTE:-https://github.com/lopushokbot/invest-sema.git}
BRANCH=${BRANCH:-main}
WORK=${WORK:-$PWD/.translate}
NODE=/opt/homebrew/bin/node
mkdir -p "$WORK/logs"
LOG="$WORK/logs/run-$(TZ=Asia/Dubai date +%Y-%m-%d).log"
FAILS=$(grep -c "^=== Failed" "$LOG" 2>/dev/null) || true
if [ "${FORCE_RUN:-0}" != 1 ] && [ "${FAILS:-0}" -ge 4 ]; then exit 0; fi
exec 9>"$WORK/.lock"
/usr/bin/lockf -t 0 9 || exit 0   # previous run still working

{
  REPO="$WORK/repo"
  for i in {1..20}; do curl -s -m 10 -o /dev/null https://github.com && curl -s -m 10 -o /dev/null https://t.me && break; sleep 30; done   # after a wake-up or outage
  if [ ! -d "$REPO/.git" ]; then git clone -q --depth 20 -b "$BRANCH" "$REMOTE" "$REPO" 2>&1 || { echo "=== Network down or GitHub unavailable $(date)"; exit 1; }; fi
  cd "$REPO"
  git fetch -q origin "$BRANCH" 2>&1 || { echo "=== Network down or GitHub unavailable $(date)"; exit 1; }
  git reset -q --hard "origin/$BRANCH" && git clean -qfd src public scripts
  rm -f scripts/.cache/pending.json
  NEW=$("$NODE" scripts/ingest.mjs pull 2>&1) && FB=$("$NODE" scripts/x-fallback.mjs 2>&1) && PUB=$("$NODE" scripts/autopublish.mjs 2>&1); PRC=$?
  OUT=$("$NODE" scripts/translate.mjs 2>&1); RC=$?
  XOUT=$("$NODE" scripts/x-links.mjs --cache "$WORK/x-cache.json" 2>&1 | grep -v "not readable")
  if [ "$OUT" = "Nothing to translate." ] && [ -z "$(git status --porcelain)" ] && [ $PRC = 0 ]; then echo "$(TZ=Asia/Dubai date +%H:%M) nothing new"; exit 0; fi
  echo "=== Run $(date) ==="; [ $PRC = 0 ] || echo "$NEW"; [ -n "${FB:-}" ] && echo "$FB"; echo "${PUB:-}"; echo "$OUT"; [ -n "$XOUT" ] && echo "$XOUT"
  if [ -n "$(git status --porcelain)" ]; then
    git add src public/images/tg scripts/seen.json
    git -c user.name=invest-sema-bot -c user.email=actions@users.noreply.github.com commit -q -m "Publish new posts ($(date +%F))" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
    OK=0
    for i in 1 2 3; do git -c user.name=invest-sema-bot -c user.email=actions@users.noreply.github.com pull -q --rebase origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && { OK=1; break; }; sleep 10; done
    [ $OK = 1 ] || { echo "=== Failed $(date): push"; exit 1; }
    echo "pushed"
  fi
  [ $PRC = 0 ] || { echo "=== Failed $(date): reading Telegram or publishing, see above"; exit 1; }
  [ $RC = 0 ] || { echo "=== Failed $(date): a post was held back, see above"; exit 1; }
  echo "=== Done $(date)"
} >> "$LOG" 2>&1
RC=$?
find "$WORK/logs" -name 'run-*.log' -mtime +90 -delete 2>/dev/null
exit $RC
