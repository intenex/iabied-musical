#!/usr/bin/env bash
# Release a book scene (docs/16-the-show.md): render both aspects with its voiced audio,
# package HLS into out/films-site/<id>/<rev>, then add `<id>: '<rev>'` to src/show/scene-films.ts.
#   bash render/scene.sh <id> <rev> [base] [workers]
# base: a `vite preview` of a clean worktree at the release commit (11-editing.md); default the dev server.
set -euo pipefail
ID=$1; REV=$2; BASE=${3:-http://127.0.0.1:5178}; WORKERS=${4:-2}
cd "$(dirname "$0")/.."
NODE22=${NODE_BIN:-$(ls -d "$HOME"/.nvm/versions/node/v22.*/bin 2>/dev/null | sort -V | tail -1)}  # Node 22: NODE_BIN, else the newest nvm 22.x
[ -n "$NODE22" ] && export PATH=$NODE22:$PATH
A=public/show/audio/$ID.m4a
[ -s "$A" ] || { echo "$ID isn't voiced: $A missing (tools/voice)"; exit 1; }
mkdir -p out/scenes
for asp in 1920x1080 1080x1920; do
  W=${asp%x*}; H=${asp#*x}
  npx tsx render/render.ts --video "$ID" --w "$W" --h "$H" --workers "$WORKERS" --base "$BASE" --crf 18 --maxrate 16M --audio "$A" --out "out/scenes/${ID}_${asp}.mp4"
done
bash render/hls.sh "out/scenes/${ID}_1920x1080.mp4" "out/scenes/${ID}_1080x1920.mp4" "out/films-site/$ID/$REV"
ls "out/films-site/$ID/$REV"
echo "$ID $REV PACKAGED: add  '$ID': '$REV'  to src/show/scene-films.ts, then deploy films and the site"
