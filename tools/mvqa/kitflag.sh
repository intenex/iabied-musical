#!/usr/bin/env bash
# Which frames does a lyric-kit QA flag change in a film? Walks the whole film twice per aspect with no GL
# (tools/mvqa/lyricswaps.mts --dump 1: every panel and line the kit draws, per frame), once as it is and once with
# &<flag>=1, and prints the time ranges whose lyric layer differs. Use it before a film turns a kit option on
# (docs/09-lyrics.md: holdToCut -> ?holdtocut=1, wholeByFirst -> ?wholebyfirst=1): the ranges are the film's `changed:`.
# Usage, from the worktree whose dev server is on <port>:
#   bash tools/mvqa/kitflag.sh <port> <flag> <video-id>...      e.g. bash tools/mvqa/kitflag.sh 5520 holdtocut ladder-3d
# It renders nothing, so it can run beside a render. About 4 minutes a film (both aspects); FROM=s TO=s walk a part.
set -euo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
P=${1:?port}; F=${2:?flag}; shift 2
O=$(mktemp -d)
for V in "$@"; do
  for A in "1920 1080" "1080 1920"; do
    W=${A% *}; H=${A#* }
    dump() { npx tsx tools/mvqa/lyricswaps.mts --base http://127.0.0.1:$P --video $V --w $W --h $H --dump 1 ${FROM:+--from $FROM} ${TO:+--to $TO} "$@" 2>/dev/null | grep -E "^[0-9]+\.[0-9]{3} " || true; }
    dump > $O/off.txt
    dump --q "&$F=1" > $O/on.txt
    python3 - $O/off.txt $O/on.txt "$V ${W}x$H $F" <<'PY'
import sys
a = dict(l.split(' ', 1) for l in open(sys.argv[1]))
b = dict(l.split(' ', 1) for l in open(sys.argv[2]))
d = sorted(float(k) for k in set(a) | set(b) if a.get(k) != b.get(k))
r = []
for t in d:
    if r and t - r[-1][1] < 0.05:
        r[-1][1] = t
    else:
        r.append([t, t])
print(sys.argv[3] + f": {len(a)} frames, {len(d)} differ:", ' '.join(f"{x:.2f}-{y:.2f}" for x, y in r) or 'none')
PY
  done
done
rm -rf $O
