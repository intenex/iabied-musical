#!/usr/bin/env bash
# A production build of the site's main page for the playback lab, served on a port. Run it from a worktree.
#   bash tools/site/lab-serve.sh <port> [build-dir]
# Builds to out/lab-dist unless given a directory, links public/ into it, and leaves `vite preview` running (nohup).
set -euo pipefail
P=${1:?port}; D=${2:-out/lab-dist}
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
npx vite build --config tools/site/lab.vite.config.ts --outDir "$D" --logLevel warn
for f in public/*; do ln -sfn "$PWD/$f" "$D/$(basename "$f")"; done
# only this worktree's own server, and only a listener: the port may be another builder's now
for pid in $(lsof -ti tcp:"$P" -sTCP:LISTEN); do
  if lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | grep -qx "n$PWD"; then kill "$pid"; else echo "port $P is taken by another process ($pid)"; exit 1; fi
done
nohup npx vite preview --config tools/site/lab.vite.config.ts --outDir "$D" --port "$P" > "$D.log" 2>&1 &
disown
for i in $(seq 1 30); do
  c=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$P/show" || true)
  [ "$c" = 200 ] && break
  sleep 2
done
echo "lab build on $P: $c"
