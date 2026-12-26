#!/usr/bin/env bash
# Packs @talismn/siws like a release does, installs it in an empty npm project, and runs the script on stdin there.
set -euo pipefail

rm -rf /verify/pack /verify/consumer
mkdir -p /verify/consumer
rsync -a --exclude=node_modules /app/packages/siws/ /verify/pack/
cd /verify/pack
# the release sets the version, and npm refuses to pack without one
npm pkg set version=0.0.0-verify
npm pack --silent --ignore-scripts >/dev/null
tar -tzf talismn-siws-0.0.0-verify.tgz | sort >"$EVIDENCE/package-files.txt"

cd /verify/consumer
npm init --yes >/dev/null
npm install --silent --no-audit --no-fund /verify/pack/talismn-siws-0.0.0-verify.tgz
cat >script.mjs
[[ -s script.mjs ]] || { echo "FAIL no script on stdin" >&2 && exit 1; }
exec node script.mjs
