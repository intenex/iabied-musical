#!/usr/bin/env bash
# Retire the stale Dropbox copy: move what ~/code/iabied-musical still borrows from it, keep (clone) what exists only
# there, then say whether ~/Dropbox/code/iabied-musical can be deleted. It never deletes the Dropbox copy itself.
# Audit and reasoning: docs/progress/retire-dropbox.md.
#   bash tools/dev/retire-dropbox.sh        dry run: checks, prints every step, changes nothing, exit 0
#   bash tools/dev/retire-dropbox.sh --go   does it (refuses unless the release queue and its helpers are idle)
# Idempotent: a second run after a partial one finishes the job (a plan file records each link before it is replaced).
# Steps: 0 idle + same-volume checks, main checkout fast-forward; 1 links into OLD -> rm link + mv the real thing;
# 2 worktree links into OLD -> re-point at NEW; 3 Claude memory notes; 4 clone OLD-only files to NEW; 5 verify.
set -u
R=${IABIED_ROOT:-/Users/intenex/code/iabied-musical}
OLD=${IABIED_OLD:-/Users/intenex/Dropbox/code/iabied-musical}
KEEP=$R/out/dropbox-leftovers           # OLD-only files with no natural home in NEW (APFS clones: no extra space)
PLAN=$R/out/retire-dropbox.plan          # "<link path>\t<OLD target>" for every link step 1 replaces
MEM_FROM=$HOME/.claude/projects/-Users-intenex-Dropbox-code-iabied-musical/memory/
MEM_TO=$HOME/.claude/projects/-Users-intenex-code-iabied-musical/memory/
GO=; [ "${1:-}" = --go ] && GO=1
cd "$R" || exit 1
say() { echo "$*"; }
do_() { if [ -n "$GO" ]; then "$@" || { echo "FAILED: $*"; exit 1; }; else echo "  would: $*"; fi; }
alive() { [ -f "$1" ] && kill -0 "$(cat "$1" 2>/dev/null)" 2>/dev/null; }
nfiles() { find "$1" -type f 2>/dev/null | wc -l | tr -d ' '; }

# ---- 0. refuse unless idle ---------------------------------------------------------------------------------------
say "== 0. checks"
BLOCK=
blk() { BLOCK="$BLOCK
  - $*"; }
Q=$R/out/queue; ST=$Q/rolling.state
for p in "$ST"/*.pid; do [ -f "$p" ] && alive "$p" && blk "release job running: $(basename "${p%.pid}") ($(cat "${p%.pid}.film" 2>/dev/null)), pid $(cat "$p")"; done
alive "$Q/rolling.pid" && blk "release daemon alive, pid $(cat "$Q/rolling.pid") (stop it when the queue is done: touch $Q/rolling.stop)"
if [ -f "$Q/rolling.txt" ]; then
  n=0
  while read -r nn sha rest; do
    n=$((n + 1)); case "$nn" in ''|\#*) continue;; esac
    for lang in ${rest:-en}; do
      [ -f "$ST/$n-$lang.done" ] || [ -f "$ST/$n-$lang.failed" ] || blk "queue line $n ($nn $lang) has no .done/.failed yet"
    done
  done < "$Q/rolling.txt"
fi
alive "$R/out/locks/queue16-after/pid" && blk "after-queue script alive, pid $(cat "$R/out/locks/queue16-after/pid")"
for p in "$R"/out/locks/*/pid "$R"/out/locks/*.pid "$R"/out/locks/*/*.pid; do
  [ -f "$p" ] && [ "$p" != "$R/out/locks/queue16-after/pid" ] && alive "$p" && blk "lock held by a live pid: $p ($(cat "$p"))"
done
# (the Dropbox app keeps the files it is syncing open for reading: a move leaves those reads intact, so it is a note, not a blocker)
OPEN=$(lsof -nP -Fpcn 2>/dev/null | awk -v o="$OLD/" '/^p/{p=substr($0,2)} /^c/{c=substr($0,2)} /^n/{if (index(substr($0,2), o) == 1) print p" "c}' | sort -u)
SYNC=$(echo "$OPEN" | awk '$2 ~ /^Dropbox/' | head -3)
OPEN=$(echo "$OPEN" | awk 'NF && $2 !~ /^Dropbox/' | head -5)
[ -n "$SYNC" ] && say "note: the Dropbox app has files open under OLD (it is syncing them): $(echo $SYNC)"
[ -n "$OPEN" ] && blk "processes with files open under OLD: $(echo $OPEN)"
[ "$(df -P "$R" | awk 'NR==2{print $1}')" = "$(df -P "$OLD" | awk 'NR==2{print $1}')" ] || blk "NEW and OLD are on different volumes: a move would copy"
# the main checkout's own tools must not name OLD any more (a filmroom.py from before the fix would recreate OLD/out)
STALE=$(git grep -l "Dropbox/code/iabied-musical" -- tools scripts src ':(exclude)tools/dev/retire-dropbox.sh' 2>/dev/null | tr '\n' ' ')
if [ -n "$STALE" ]; then
  git fetch -q origin 2>/dev/null
  if [ -z "$(git status --porcelain --untracked-files=no)" ] && git merge-base --is-ancestor HEAD origin/main && \
     [ -z "$(git grep -l "Dropbox/code/iabied-musical" origin/main -- tools scripts src ':(exclude)tools/dev/retire-dropbox.sh' 2>/dev/null)" ]; then
    say "main checkout's tools still name OLD ($STALE): fast-forward to origin/main"
    [ -z "$BLOCK" ] && do_ git merge -q --ff-only origin/main
  else
    blk "main checkout's tools name OLD ($STALE) and it can't be fast-forwarded cleanly to a fixed origin/main"
  fi
fi
if [ -n "$BLOCK" ]; then
  say "BLOCKED:$BLOCK"
  [ -n "$GO" ] && exit 1
  say "(dry run: showing the plan anyway)"
else
  say "idle: no release job, daemon, after-queue script, live lock or open file under OLD; same volume"
fi

# ---- 1. links in NEW's main tree that point into OLD: replace each with the real thing -------------------------
say "== 1. move what NEW borrows from OLD"
LIST=$(mktemp -t retire-dropbox); [ -f "$PLAN" ] && cat "$PLAN" > "$LIST"
find "$R" -maxdepth 4 -path "$R/node_modules" -prune -o -path "$R/out/wt*" -prune -o -type l -print 2>/dev/null | while IFS= read -r l; do
  t=$(readlink "$l"); case "$t" in "$OLD"/*) grep -qF "$l	" "$LIST" || printf '%s\t%s\n' "$l" "$t" >> "$LIST";; esac
done
[ -n "$GO" ] && { cp "$LIST" "$PLAN" || exit 1; }
COUNTS=$R/out/retire-dropbox.counts
while IFS="$(printf '\t')" read -r l t; do
  if [ -L "$l" ] || [ ! -e "$l" ]; then
    [ -e "$t" ] || { say "MISSING: $t (for $l) is gone and $l is not real: check by hand"; continue; }
    before=$(nfiles "$t")
    say "$l <- $t ($before files)"
    grep -qF "$l	" "$COUNTS" 2>/dev/null || { [ -n "$GO" ] && printf '%s\t%s\n' "$l" "$before" >> "$COUNTS"; }
    [ -L "$l" ] && do_ rm "$l"
    do_ mkdir -p "$(dirname "$l")"
    do_ mv "$t" "$l"
    case "$l" in */.env.local) do_ chmod 600 "$l";; esac
  else
    say "done already: $l is real"
  fi
done < "$LIST"
rm -f "$LIST"

# ---- 2. worktree links that point straight into OLD: point them at the same path under NEW -----------------------
say "== 2. re-point worktree links"
find "$R"/out/wt* -maxdepth 4 -type l 2>/dev/null | while IFS= read -r l; do
  t=$(readlink "$l"); case "$t" in "$OLD"/*) say "$l: $t -> $R/${t#"$OLD"/}"; do_ ln -sfn "$R/${t#"$OLD"/}" "$l";; esac
done

# ---- 3. Claude's memory notes for this project -------------------------------------------------------------------
say "== 3. memory notes"
if [ -d "$MEM_FROM" ]; then do_ mkdir -p "$MEM_TO"; do_ rsync -a --update "$MEM_FROM" "$MEM_TO"; else say "no $MEM_FROM"; fi

# ---- 4. files that exist only in OLD: clone them (cp -c, no extra space on APFS) ---------------------------------
# keep <rel dir or file under OLD> <dest root>: every file missing at the same path in NEW is cloned to <dest root>/<rel>;
# a "conflicted copy" byte-identical to the file beside it is skipped. Never overwrites.
say "== 4. keep what only OLD has"
KN=0; KB=0
keep() {
  local src=$OLD/$1 dst=$2 f rel orig sz
  [ -e "$src" ] || return 0
  while IFS= read -r f; do
    rel=${f#"$OLD"/}
    [ -e "$R/$rel" ] && continue
    [ -e "$dst/$rel" ] && continue
    case "$rel" in *"conflicted copy"*)
      orig=$(printf '%s' "$f" | sed -E 's/ \([^()]*conflicted copy[^()]*\)//')
      [ -f "$orig" ] && cmp -s "$f" "$orig" && continue;;
    esac
    sz=$(stat -f %z "$f"); KN=$((KN + 1)); KB=$((KB + sz))
    if [ -n "$GO" ]; then mkdir -p "$(dirname "$dst/$rel")" && cp -cp "$f" "$dst/$rel.part" && mv "$dst/$rel.part" "$dst/$rel" || { echo "FAILED: copy $rel"; exit 1; }; fi
  done < <(find "$src" \( -path "$OLD/out/films-archive" -o -path "$OLD/out/lang-archive" -o -path "$OLD/out/clean-archive" \
      -o -path "$OLD/out/films-site" -o -path "$OLD/out/observatory-qa" -o -path "$OLD/songs/*/work/stems" \
      -o -path "$OLD/ref/book" -o -path "$OLD/ref/styles" -o -path "$OLD/assets/models" -o -name .DS_Store -o -name '*.mbtree' \
      -o -name __pycache__ -o \( -path "$OLD/out/*" -type d -exec test -f '{}/.git' \; \) \) -prune -o -type f -print 2>/dev/null)
  say "  $1 -> ${dst#"$R"/}: $KN files, $((KB / 1048576)) MB"
  KN=0; KB=0
}
keep songs "$R"                          # take1.wav decodes and work/ (align output); natural place, gitignored
keep ref "$R"                            # downloaded style clips, study frames, PDoomVideo; gitignored
keep .env.observatory.local "$R"         # the observatory's local keys (gitignored)
[ -n "$GO" ] && [ -f "$R/.env.observatory.local" ] && chmod 600 "$R/.env.observatory.local"
keep out "$KEEP"                         # r1 masters, phone cuts, show scenes, voice mixes and takes, held, logs
keep public "$KEEP"                      # grown-not-crafted.scratch.wav, conflicted 720p films that differ
keep dir "$KEEP"; keep render/.scratch "$KEEP"
[ -e "$KEEP/.claude/launch.json" ] || { say "  .claude/launch.json -> out/dropbox-leftovers (differs from NEW's)"; [ -n "$GO" ] && mkdir -p "$KEEP/.claude" && cp -cp "$OLD/.claude/launch.json" "$KEEP/.claude/"; }

# ---- 5. verify -------------------------------------------------------------------------------------------------
say "== 5. verify"
BAD=
LEFT=$(find "$R" -maxdepth 4 -type l 2>/dev/null | while IFS= read -r l; do case "$(realpath "$l" 2>/dev/null)" in ("$OLD"/*) echo "$l";; esac; done)
[ -n "$LEFT" ] && { say "links still resolving into OLD:"; echo "$LEFT" | sed 's/^/  /'; BAD=1; }
G=$(git grep -n "Dropbox/code/iabied-musical" -- tools scripts src ':(exclude)tools/dev/retire-dropbox.sh' 2>/dev/null)
[ -n "$G" ] && { say "tracked tools still naming OLD:"; echo "$G" | sed 's/^/  /'; BAD=1; }
[ -f "$COUNTS" ] && while IFS="$(printf '\t')" read -r l n; do
  now=$(nfiles "$l"); say "  $l: $n files before, $now now"; [ "$now" -ge "$n" ] || BAD=1
done < "$COUNTS"
OWT=$(git --no-optional-locks -C "$OLD" worktree list --porcelain 2>/dev/null | awk '/^worktree /{print $2}' | grep -v "^$OLD")
[ -n "$OWT" ] && say "note: worktrees outside OLD that use OLD's .git (they stop working when OLD goes; their changes are all in NEW's history, docs/progress/retire-dropbox.md):" && echo "$OWT" | sed 's/^/  /'
if [ -z "$GO" ]; then say "dry run: nothing changed"; exit 0; fi
if [ -z "$BAD" ]; then say "READY: ~/Dropbox/code/iabied-musical can be deleted"; else say "NOT READY: see above"; exit 1; fi
