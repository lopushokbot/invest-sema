#!/bin/zsh
# Translates new site posts and publishes the translations (Sema, 2026-12-23: automatic, no approval needed).
# GitHub publishes new Telegram posts at night (often hours late), so launchd starts this every hour;
# with nothing new it only does a git fetch. At most 4 failed attempts a day.
# It works in its own clone (.translate/repo), never in the working folder.
#   REMOTE / BRANCH  override the repository, for tests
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
  if [ ! -d "$REPO/.git" ]; then git clone -q --depth 20 -b "$BRANCH" "$REMOTE" "$REPO" 2>&1 || { echo "=== Network down or GitHub unavailable $(date)"; exit 1; }; fi
  cd "$REPO"
  git fetch -q origin "$BRANCH" 2>&1 || { echo "=== Network down or GitHub unavailable $(date)"; exit 1; }
  git reset -q --hard "origin/$BRANCH" && git clean -qfd src/content/translations src/data
  OUT=$("$NODE" scripts/translate.mjs 2>&1); RC=$?
  XOUT=$("$NODE" scripts/x-links.mjs --cache "$WORK/x-cache.json" 2>&1 | grep -v "not readable")
  if [ "$OUT" = "Nothing to translate." ] && [ -z "$(git status --porcelain src)" ]; then echo "$(TZ=Asia/Dubai date +%H:%M) nothing new"; exit 0; fi
  echo "=== Run $(date) ==="; echo "$OUT"; [ -n "$XOUT" ] && echo "$XOUT"
  if [ -n "$(git status --porcelain src/content/translations src/data)" ]; then
    git add src/content/translations src/data
    git -c user.name=invest-sema-bot -c user.email=actions@users.noreply.github.com commit -q -m "Translate new posts ($(date +%F))" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
    OK=0
    for i in 1 2 3; do git -c user.name=invest-sema-bot -c user.email=actions@users.noreply.github.com pull -q --rebase origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && { OK=1; break; }; sleep 10; done
    [ $OK = 1 ] || { echo "=== Failed $(date): push"; exit 1; }
    echo "pushed"
  fi
  [ $RC = 0 ] || { echo "=== Failed $(date): a post was held back, see above"; exit 1; }
  echo "=== Done $(date)"
} >> "$LOG" 2>&1
RC=$?
find "$WORK/logs" -name 'run-*.log' -mtime +90 -delete 2>/dev/null
exit $RC
