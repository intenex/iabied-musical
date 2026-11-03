#!/usr/bin/env python3
# Director, 2026-11-03: a Cloudflare Pages deploy over a network that drops uploads mid-way (EPIPE every ~10-15 min,
# ~250 KB/s up). A failed `wrangler pages deploy` loses every file it uploaded, so one big deploy never lands.
# Here each stage is a full snapshot: everything in SRC except the new folders, plus the new folders' files staged so
# far (cumulative), hard-linked into out/stage-<project>. A stage that lands records its files on Cloudflare, so the
# next stage uploads only its own chunk; a failed stage loses only that chunk. The chunk halves after a failure and
# doubles after a success (8..MAX files). A half-staged new folder is served by no page until the catalog points at it.
# The last stage is SRC's full snapshot, so a plain deploy of SRC afterwards has nothing left to upload.
# usage: python3 tools/mvqa/deploy-staged.py SRC PROJECT LOG CHUNK new/folder [new/folder ...]   (exit 0 = all landed)
import os, sys, shutil, subprocess, time, pathlib
src, project, log, chunk = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3], int(sys.argv[4])
new = [pathlib.Path(p).parts for p in sys.argv[5:]]
MAX = max(chunk, 1600)
st = pathlib.Path(f'out/stage-{project}')
def say(m):
    with open(log, 'a') as f: f.write(time.strftime('%H:%M', time.gmtime()) + ' ' + m + '\n')
def link(rel):
    d = st / rel; d.parent.mkdir(parents=True, exist_ok=True)
    if not d.exists(): os.link(src / rel, d)
def deploy():
    r = subprocess.run(f'timeout 2700 npx wrangler pages deploy {st} --project-name {project} --branch main --commit-dirty=true',
                       shell=True, capture_output=True, text=True)
    out = r.stdout + r.stderr
    with open(log + '.wrangler', 'w') as f: f.write(out)
    return 'Deployment complete' in out
shutil.rmtree(st, ignore_errors=True)
pending = []
for root, dirs, files in os.walk(src):
    for f in files:
        rel = (pathlib.Path(root) / f).relative_to(src)
        if any(rel.parts[:len(n)] == n for n in new): pending.append(rel)
        else: link(rel)
pending.sort()
say(f'{project}: base {sum(len(f) for _, _, f in os.walk(st))} files, {len(pending)} new files from {len(new)} folders, chunk {chunk}')
fails = 0
while True:
    batch, pending = pending[:chunk], pending[chunk:]
    for rel in batch: link(rel)
    t0 = time.time()
    if deploy():
        fails = 0
        say(f'ok stage +{len(batch)} files ({len(pending)} left) in {int(time.time() - t0)} s')
        if not pending: break
        chunk = min(MAX, chunk * 2)
        continue
    fails += 1
    for rel in batch: (st / rel).unlink()
    pending = batch + pending
    chunk = max(8, chunk // 2)
    say(f'stage of {len(batch)} files failed after {int(time.time() - t0)} s (fail {fails}); chunk now {chunk}')
    if fails >= 12: say('STOP 12 failures in a row'); sys.exit(1)
    time.sleep(60)
shutil.rmtree(st, ignore_errors=True)
say(f'done {project}: SRC\'s full snapshot landed')
