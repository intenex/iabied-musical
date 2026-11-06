#!/usr/bin/env bash
# A production build of the site's main page for the playback lab, served on a port. Run it from a worktree.
#   bash tools/site/lab-serve.sh <port> [build-dir]
# Builds to out/lab-dist unless given a directory, links public/ into it, and leaves `vite preview` running (nohup).
set -euo pipefail
P=${1:?port}; D=${2:-out/lab-dist}
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx vite build --config tools/site/lab.vite.config.ts --outDir "$D" --logLevel warn
for f in public/*; do ln -sfn "$PWD/$f" "$D/$(basename "$f")"; done
lsof -ti tcp:"$P" | xargs kill 2>/dev/null || true
nohup npx vite preview --config tools/site/lab.vite.config.ts --outDir "$D" --port "$P" > "$D.log" 2>&1 &
disown
sleep 3; curl -s -o /dev/null -w "lab build on $P: %{http_code}\n" "http://127.0.0.1:$P/show"
