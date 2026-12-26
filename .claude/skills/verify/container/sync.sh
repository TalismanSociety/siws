#!/usr/bin/env bash
# Copies the checkout into /app, then rebuilds and restarts the demo if a file changed since the last good build.
set -euo pipefail

exec 9>/verify/sync.lock
flock 9

# --delete-after: rsync spares ignored files such as node_modules only once /app has the .gitignore files
changed=$(rsync -rlEci --delete-after --filter=':- .gitignore' --exclude=/.git --exclude=/.claude /src/ /app/)
[[ -z "$changed" ]] || rm -f /verify/built

server_pid=$(cat /verify/server.pid 2>/dev/null || true)
if [[ -f /verify/built ]] && kill -0 "$server_pid" 2>/dev/null; then
  exit
fi

cd /app
[[ -f apps/demo/.dev.vars ]] || echo "JWT_SECRET=$(head -c 32 /dev/urandom | base64)" >apps/demo/.dev.vars

fail() {
  tail -40 "$2" >&2
  echo "FAIL $1, full log in $2" >&2
  exit 1
}

# tsc does not delete the output of removed files
rm -rf packages/siws/dist
pnpm --filter siws-demo build >"$EVIDENCE/logs/build.log" 2>&1 || fail "build failed" "$EVIDENCE/logs/build.log"

if [[ -n "$server_pid" ]] && kill "$server_pid" 2>/dev/null; then
  while kill -0 "$server_pid" 2>/dev/null; do sleep 0.1; done
fi
cd apps/demo
node node_modules/vite/bin/vite.js preview --port 5173 --strictPort >>"$EVIDENCE/logs/server.log" 2>&1 9>&- &
echo $! >/verify/server.pid
curl -sf -o /dev/null --retry 60 --retry-delay 1 --retry-all-errors --max-time 60 http://localhost:5173/ 2>/dev/null ||
  fail "demo not answering on :5173" "$EVIDENCE/logs/server.log"

touch /verify/built
echo "rebuilt the app from the current source"
