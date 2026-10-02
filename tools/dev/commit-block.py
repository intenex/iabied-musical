#!/usr/bin/env python3
"""
Commit only YOUR block of a shared file (copy.ts, EDIT.md) plus your own files,
through a private git index, so parallel builders never commit each other's
half-finished edits. Pushes nothing; run `git push origin main` after.

usage: python3 tools/dev/commit-block.py "<message>" <shared-file> "<start marker>" "<end regex>" [owned paths ...]

  The block runs from the line containing <start marker> to the first match of
  <end regex> after it (e.g. the next "// =====" banner, or "\n## " in Markdown).
  HEAD's copy of the block is replaced with the working copy's; if HEAD has no
  such block, it's appended. Owned paths are added (or removed) as they are.

example:
  python3 tools/dev/commit-block.py "No. 07 v2: the ledger" src/cinema/songs/hopes/copy.ts \
    "// ==== V2 (builder B)" "\n// =====" src/cinema/songs/hopes/sections/v2.ts src/cinema/heroes/hc-theatre.ts
"""
import os, re, subprocess, sys, tempfile

msg, path, start, end = sys.argv[1:5]
extra = sys.argv[5:]
repo = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
os.chdir(repo)


def block(text):
    i = text.find(start)
    if i < 0:
        return None
    i = text.rfind('\n', 0, i) + 1
    m = re.compile(end, re.S).search(text, i + len(start))
    return i, (m.start() if m else len(text))


work = open(path).read()
wb = block(work)
if not wb:
    sys.exit(f'no block starting with {start!r} in the working copy of {path}')
mine = work[wb[0]:wb[1]]
head = subprocess.run(['git', 'show', f'HEAD:{path}'], capture_output=True, text=True).stdout
hb = block(head)
new = head[:hb[0]] + mine + head[hb[1]:] if hb else head.rstrip('\n') + '\n\n' + mine.rstrip('\n') + '\n'
fd, tmp = tempfile.mkstemp(suffix='.block')
os.write(fd, new.encode())
os.close(fd)
idx = tempfile.mktemp(suffix='.idx')
env = dict(os.environ, GIT_INDEX_FILE=idx)
run = lambda *a: subprocess.run(list(a), check=True, env=env, capture_output=True, text=True).stdout
run('git', 'read-tree', 'HEAD')
blob = run('git', 'hash-object', '-w', tmp).strip()
run('git', 'update-index', '--cacheinfo', f'100644,{blob},{path}')
for p in extra:
    run('git', 'update-index', '--add', '--remove', p)
print(run('git', 'diff', '--cached', '--stat'))
run('git', 'commit', '-q', '-m', msg)
os.unlink(tmp)
os.unlink(idx)
# the real index still holds the old HEAD's entries for these paths: refresh them
subprocess.run(['git', 'reset', '-q', '--', path, *extra], check=True)
print(subprocess.run(['git', 'log', '--oneline', '-1'], capture_output=True, text=True).stdout)
