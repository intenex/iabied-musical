#!/usr/bin/env python3
"""Check a packaged rev against its masters: every rung's playlist lists files that exist, its length matches the master's
within 0.1 s, and no file is over Cloudflare's 25 MiB. render/hls.sh's exit code alone can't vouch for a whole film.
  python3 tools/mvqa/checkpack.py <rev dir> <landscape master> <portrait master>
Prints "<files> files, <rungs> rungs" and exits 0, or names the first problem and exits 1."""
import os, re, subprocess, sys

rev, ml, mp = sys.argv[1:4]
MAX = 25 * 2 ** 20
rung_counts, files = set(), 0


def dur(m):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', m], capture_output=True, text=True)
    return float(r.stdout.split(',')[0].strip())


for aspect, m in (('landscape', ml), ('portrait', mp)):
    d = os.path.join(rev, aspect)
    mpath = os.path.join(d, 'master.m3u8')
    if not os.path.isfile(mpath):
        sys.exit(f'{rev}: no {aspect}/master.m3u8')
    names = re.findall(r'^(\S+)/index\.m3u8$', open(mpath).read(), re.M)
    if not names:
        sys.exit(f'{mpath}: no rungs')
    rung_counts.add(len(names))
    want = dur(m)
    for n in names:
        p = os.path.join(d, n, 'index.m3u8')
        if not os.path.isfile(p):
            sys.exit(f'{p}: missing')
        txt = open(p).read()
        if '#EXT-X-ENDLIST' not in txt:
            sys.exit(f'{p}: never finished')
        got = sum(float(x) for x in re.findall(r'#EXTINF:([0-9.]+),', txt))
        if abs(got - want) > 0.1:
            sys.exit(f'{p}: {got:.2f} s, the master is {want:.2f} s')
        listed = re.findall(r'^(seg_\d+\.m4s)$', txt, re.M) + re.findall(r'URI="([^"]+)"', txt)
        for f in listed:
            fp = os.path.join(d, n, f)
            if not os.path.isfile(fp) or os.path.getsize(fp) == 0:
                sys.exit(f'{fp}: missing or empty')
    for root, _, fs in os.walk(d):
        for f in fs:
            files += 1
            fp = os.path.join(root, f)
            if os.path.getsize(fp) >= MAX:
                sys.exit(f'{fp}: over 25 MiB, Cloudflare would refuse it')
if len(rung_counts) != 1:
    sys.exit(f'{rev}: the aspects have different rung counts {rung_counts}')
print(f'{files} files, {rung_counts.pop()} rungs')
