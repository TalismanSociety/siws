#!/usr/bin/env bash
# Read-only checks from inside the container. Exit 0 only when every one passes.
failed=0
check() {
  if eval "$2"; then echo "OK   $1"; else
    echo "FAIL $1. $3"
    failed=1
  fi
}
serves() { curl -sf --max-time 10 "http://localhost:5173$1" | grep -q "$2"; }

check "last build succeeded" '[[ -f /verify/built ]]' "Read $EVIDENCE/logs/build.log, fix the source, then run sync"
check "build matches the checkout" \
  '[[ -z "$(rsync -rlEcin --delete --filter=":- .gitignore" --exclude=/.git --exclude=/.claude /src/ /app/)" ]]' \
  "Run sync"
check "demo serves /" 'serves / "SIWS — Sign-In with Substrate"' "Read $EVIDENCE/logs/server.log"
check "demo serves /docs/" 'serves /docs/ "SIWS"' "Read $EVIDENCE/logs/build.log"
check "browser is on the demo with the test wallet" \
  '[[ "$(agent-browser eval "location.origin + typeof siwsVerifyWallet" 2>/dev/null)" == *"http://localhost:5173object"* ]]' \
  "Run open /"
exit $failed
