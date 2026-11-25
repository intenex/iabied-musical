#!/usr/bin/env python3
# Director, 2026-11-03: a Cloudflare Pages deploy over a slow network (~250 KB/s up). wrangler uploads the missing
# files in ~40 MB buckets, three at a time, and each request times out at 300 s, so on a slow line every bucket
# fails and a failed deploy keeps none of what it sent. Here each stage is a full snapshot: everything in SRC except
# the new folders, plus the new folders' files staged so far (cumulative), hard-linked into out/stage-<project>.
# A stage that lands records its files on Cloudflare, so the next stage uploads only its own chunk. The chunk is
# counted in bytes (one bucket to start): after a success it is sized from the speed that stage measured (~240 s of
# upload, so no request nears the timeout), never past 0.8x the smallest chunk that failed; it halves after a failure. A half-staged new folder is served by no page until the catalog points at it.
# The last stage is SRC's full snapshot, so a plain deploy of SRC afterwards has nothing left to upload.
# usage: python3 tools/mvqa/deploy-staged.py SRC PROJECT LOG CHUNK_MB new/folder [new/folder ...]   (exit 0 = all landed)
import os, re, sys, shutil, subprocess, time, pathlib
src, project, log = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3]
MB = 2 ** 20
upload_s = None
budget, ceiling = float(sys.argv[4]) * MB, 110 * MB
new = [pathlib.Path(p).parts for p in sys.argv[5:]]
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
    # wrangler's own figure for the upload ("Uploaded 1 files (14134 already uploaded) (3.28 sec)"): the chunk is sized
    # from it, never from the whole deploy's time, which is mostly wrangler hashing 14,000 files and the Mac's load
    m = re.search(r'Uploaded \d+ files.*\(([\d.]+) sec\)', out)
    global upload_s
    upload_s = float(m.group(1)) if m else None
    return 'Deployment complete' in out
shutil.rmtree(st, ignore_errors=True)
pending = []
for root, dirs, files in os.walk(src):
    for f in files:
        rel = (pathlib.Path(root) / f).relative_to(src)
        if any(rel.parts[:len(n)] == n for n in new): pending.append((rel, (src / rel).stat().st_size))
        else: link(rel)
pending.sort()
say(f'{project}: base {sum(len(f) for _, _, f in os.walk(st))} files, {len(pending)} new files '
    f'({sum(s for _, s in pending) / MB:.0f} MB) from {len(new)} folders, chunk {budget / MB:.0f} MB')
fails = 0
while True:
    batch, size = [], 0
    while pending and (not batch or size + pending[0][1] <= budget):
        batch.append(pending.pop(0)); size += batch[-1][1]
    for rel, _ in batch: link(rel)
    t0 = time.time()
    if deploy():
        fails = 0
        say(f'ok stage +{len(batch)} files ({size / MB:.0f} MB) in {int(time.time() - t0)} s; {len(pending)} left')
        if not pending: break
        # 2026-11-10: the ceiling heals as stages land. One bad minute used to cap the chunk for the whole deploy
        # (an 8 MB stage that died in 33 s held No. 16 at 6 MB a stage: 490 files took hours).
        ceiling = min(110 * MB, ceiling * 1.25)
        # 2026-11-25: sized from the upload alone. With the Mac at load 300 a stage took 800 s, of which the upload was
        # 3 s, and the old measure (the whole stage's time) shrank the chunk to one file: 871 files would have taken days.
        took_up = upload_s if upload_s is not None else max(1, time.time() - t0 - 30)
        budget = max(4 * MB, min(ceiling, size / max(1, took_up) * 240))
        continue
    fails += 1
    took = time.time() - t0
    for rel, _ in batch: (st / rel).unlink()
    pending = batch + pending
    # only a slow failure (a request near the 300 s timeout) says the chunk was too big; a quick one is the line dropping
    if size > 4 * MB and took > 120: ceiling = min(ceiling, size * 0.8)
    budget = max(4 * MB, min(budget / 2, ceiling))
    say(f'stage of {len(batch)} files ({size / MB:.0f} MB) failed after {int(time.time() - t0)} s (fail {fails}); chunk now {budget / MB:.0f} MB')
    if fails >= 12: say('STOP 12 failures in a row'); sys.exit(1)
    time.sleep(60)
shutil.rmtree(st, ignore_errors=True)
say(f"done {project}: SRC's full snapshot landed")
