#!/usr/bin/env bash
# A builder's own worktree for a music-video polish pass, with the gitignored assets linked in and a dev server.
# Usage: bash tools/dev/filmtree.sh <name> <port>   e.g. bash tools/dev/filmtree.sh mv-13 5240
# Makes out/wt-<name> (detached at origin/main) unless it exists, links node_modules, public/.cache, assets/models,
# ref/book and ref/styles from the main checkout, and starts `vite` on <port> (log out/logs/wt-<name>-dev.log).
# Renders and probes then use --base http://127.0.0.1:<port>. Land work with: git fetch && git rebase origin/main && git push origin HEAD:main
set -euo pipefail
R=/Users/intenex/code/iabied-musical; N=${1:?name}; P=${2:?port}; W=$R/out/wt-$N
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
cd $R
if [ ! -d $W ]; then git fetch -q origin; git worktree add --detach $W origin/main >/dev/null; fi
[ -e $W/node_modules ] || ln -s $R/node_modules $W/node_modules
[ -e $W/public/.cache ] || ln -s $R/public/.cache $W/public/.cache
[ -e $W/assets/models ] || ln -s $R/assets/models $W/assets/models
mkdir -p $W/ref; [ -e $W/ref/book ] || ln -s $R/ref/book $W/ref/book; [ -e $W/ref/styles ] || ln -s $R/ref/styles $W/ref/styles
mkdir -p $R/out/logs
lsof -ti tcp:$P >/dev/null 2>&1 && echo "port $P already in use (a dev server is up?)" || (cd $W && nohup npx vite --port $P --strictPort --host 127.0.0.1 > $R/out/logs/wt-$N-dev.log 2>&1 &)
sleep 3; echo "worktree $W at $(git -C $W rev-parse --short HEAD); dev server http://127.0.0.1:$P"
