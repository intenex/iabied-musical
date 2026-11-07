#!/usr/bin/env bash
# The show's release helpers (docs/progress/show.md › Resume here › Steps):
#   bash render/show-release.sh worktree [commit] [dist]   a clean worktree at the commit (default HEAD) in out/wtshow, built to <dist>
#                                                   (default out/wtshow/dist, served by the "show-release" preview on :5182; or the folder an
#                                                   existing `vite preview` already serves, e.g. the one on :5181), then
#                                                   `bash render/scene.sh book-NN r1 http://127.0.0.1:<port> 3`
#   bash render/show-release.sh site                deploy the site to Vercel from a clean worktree at HEAD (out/wtsite), so no uncommitted builder edit ships
# Never pass --force to wrangler; never remove a live release folder from out/films-site.
set -euo pipefail
cd "$(dirname "$0")/.."
NODE22=${NODE_BIN:-$(ls -d "$HOME"/.nvm/versions/node/v22.*/bin 2>/dev/null | sort -V | tail -1)}  # Node 22: NODE_BIN, else the newest nvm 22.x
[ -n "$NODE22" ] && export PATH=$NODE22:$PATH
cmd=${1:-}
case "$cmd" in
  worktree)
    commit=${2:-HEAD}
    dist=${3:-$PWD/out/wtshow/dist}
    if [ -d out/wtshow ]; then
      rm -f out/wtshow/node_modules
      git worktree remove --force out/wtshow
    fi
    git worktree prune
    git worktree add --detach out/wtshow "$commit"
    bash tools/dev/cft.sh out/wtshow  # render with Chrome for Testing, never the user's Chrome
    ln -s "$PWD/node_modules" out/wtshow/node_modules
    (cd out/wtshow && git log --oneline -1 && npx vite build --outDir "$dist" --emptyOutDir 2>&1 | tail -3)
    echo "WORKTREE READY: $dist at $(cd out/wtshow && git rev-parse --short HEAD). Serve that folder (vite preview), then render against it."
    ;;
  site)
    if [ -d out/wtsite ]; then
      rm -f out/wtsite/node_modules
      git worktree remove --force out/wtsite
    fi
    git worktree prune
    git worktree add --detach out/wtsite HEAD
    ln -s "$PWD/node_modules" out/wtsite/node_modules
    mkdir -p out/wtsite/public/films out/wtsite/.vercel
    if ls public/films/*.mp4 >/dev/null 2>&1; then cp public/films/*.mp4 out/wtsite/public/films/; fi
    cp .vercel/project.json out/wtsite/.vercel/project.json
    (cd out/wtsite && bash scripts/build-vercel.sh 2>&1 | tail -2 && (npx vercel deploy --prebuilt --prod --yes 2>&1 || npx vercel deploy --prebuilt --prod --yes --archive=tgz 2>&1) | tail -5)  # the free plan allows 5000 file uploads a day; the archive is one upload
    rm -f out/wtsite/node_modules
    git worktree remove --force out/wtsite
    git worktree prune
    echo "SITE DEPLOYED from $(git rev-parse --short HEAD)"
    ;;
  *) echo "usage: bash render/show-release.sh worktree [commit] | site"; exit 1;;
esac
