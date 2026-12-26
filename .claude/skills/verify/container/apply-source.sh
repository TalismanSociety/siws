#!/usr/bin/env bash
# Makes /app match the source tar on stdin and prints the files that differ. Arguments go to rsync, such as -n.
set -euo pipefail

src=$(mktemp -d)
trap 'rm -rf "$src"' EXIT
tar -xf - -C "$src"
# --delete-after: rsync spares ignored files such as node_modules only once /app has the .gitignore files
rsync -rlEci "$@" --delete-after --filter=':- .gitignore' "$src/" /app/
