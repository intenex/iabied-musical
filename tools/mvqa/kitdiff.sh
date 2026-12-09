#!/usr/bin/env bash
# Which frames does a lyric-kit CODE change alter in a film? Dumps the kit's own per-frame record (tools/mvqa/lyricswaps.mts
# --dump full: every panel's outline and strength, every line's strength, place and ink box; no GL) for each film, language
# and aspect into a folder; run it once on the old kit and once on the new, then compare the two folders.
#   bash tools/mvqa/kitdiff.sh dump <port> <out-dir> <video-id>...   (LANGS="en ja zh-Hans" by default; about 1 min a dump)
#   bash tools/mvqa/kitdiff.sh diff <old-dir> <new-dir>              prints, per film/language/aspect, the ranges that differ
# From the worktree whose dev server is on <port>. It renders nothing, so it can run beside a render. FROM=s TO=s walk a part.
set -euo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.0/bin:$PATH
M=${1:?dump or diff}; shift
if [ "$M" = dump ]; then
  P=${1:?port}; O=${2:?out dir}; shift 2; mkdir -p "$O"
  for V in "$@"; do
    for L in ${LANGS:-en ja zh-Hans}; do
      for A in "1920 1080" "1080 1920"; do
        W=${A% *}; H=${A#* }
        npx tsx tools/mvqa/lyricswaps.mts --base http://127.0.0.1:$P --video $V --w $W --h $H --dump full --q "&lang=$L${Q:-}" ${FROM:+--from $FROM} ${TO:+--to $TO} 2>/dev/null | grep -E "^[0-9]+\.[0-9]{3} " > "$O/$V.$L.${W}x$H.txt" || true
        echo "$V $L ${W}x$H: $(wc -l < "$O/$V.$L.${W}x$H.txt" | tr -d ' ') frames"
      done
    done
  done
else
  python3 - "$1" "$2" <<'PY'
import os, sys
A, B = sys.argv[1], sys.argv[2]
for n in sorted(set(os.listdir(A)) | set(os.listdir(B))):
    if not n.endswith('.txt'): continue
    if not (os.path.exists(f"{A}/{n}") and os.path.exists(f"{B}/{n}")):
        print(n[:-4] + ': only in one folder'); continue
    a = dict(l.rstrip('\n').split(' ', 1) for l in open(f"{A}/{n}"))
    b = dict(l.rstrip('\n').split(' ', 1) for l in open(f"{B}/{n}"))
    d = sorted(float(k) for k in set(a) | set(b) if a.get(k) != b.get(k))
    r = []
    for t in d:
        if r and t - r[-1][1] < 0.05: r[-1][1] = t
        else: r.append([t, t])
    print(n[:-4] + f": {len(a)}/{len(b)} frames, {len(d)} differ:", ' '.join(f"{x:.2f}-{y:.2f}" for x, y in r) or 'none')
PY
fi
