#!/usr/bin/env bash
# Ubuntu server: pulls the mde repo and, when origin has new commits, rebuilds the tools and
# restarts the read-only Workbench under PM2 (config/pm2.readonly.config.cjs). Run it from cron:
#
#   crontab -e
#   */5 * * * * bash /path/to/mde/tools/scripts/server-update.sh
#
# Nothing new on origin: it exits without building. A failed pull or build leaves the running
# Workbench as it is (the build type-checks before it replaces dist/) and is logged.
#
# Log: tools/logs/server-update.log. Run it by hand with --force to build and restart even
# when nothing changed. MDE_BRANCH picks the branch (default main); MDE_PM2_APP the PM2 app.
set -euo pipefail

tools="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
repo="$(cd "$tools/.." && pwd)"
branch="${MDE_BRANCH:-main}"
app="${MDE_PM2_APP:-mde-workbench-readonly}"
force="${1:-}"

# cron runs without the login shell's PATH: load nvm's Node 24 if it is installed that way.
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ -s "$NVM_DIR/nvm.sh" ]; then . "$NVM_DIR/nvm.sh" >/dev/null; nvm use --silent default >/dev/null || true; fi

mkdir -p "$tools/logs"
exec >>"$tools/logs/server-update.log" 2>&1

# One run at a time: a build can take longer than the cron interval.
exec 9>"$tools/logs/server-update.lock"
flock -n 9 || exit 0

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

cd "$repo"
git fetch --quiet origin "$branch"
local_head="$(git rev-parse HEAD)"
remote_head="$(git rev-parse "origin/$branch")"
if [ "$local_head" = "$remote_head" ] && [ "$force" != "--force" ]; then exit 0; fi

log "updating ${local_head:0:7} -> ${remote_head:0:7}"
if ! git pull --ff-only --quiet origin "$branch"; then
  log "pull failed (local changes or a diverged branch on the server); nothing rebuilt"
  exit 1
fi

cd "$tools"
# npm ci runs the build itself (the prepare script); otherwise build alone.
if [ "$force" = "--force" ] || ! git diff --quiet "$local_head" HEAD -- package-lock.json; then
  log "npm ci"
  npm ci || { log "npm ci failed; Workbench not restarted"; exit 1; }
else
  log "npm run build"
  npm run build || { log "build failed; Workbench not restarted"; exit 1; }
fi

if pm2 describe "$app" >/dev/null 2>&1; then
  pm2 restart "$app" --update-env
else
  pm2 start config/pm2.readonly.config.cjs && pm2 save
fi
log "running $(node -p "require('./package.json').version") at $(git rev-parse --short HEAD)"
