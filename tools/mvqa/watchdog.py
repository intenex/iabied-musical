#!/usr/bin/env python3
"""Run a resumable step unattended: rerun it after a failure, and kill and rerun it if it stalls.
  python3 tools/mvqa/watchdog.py --watch <folder> [--stale-min 60] [--passes 6] [--sleep 60] [--log <file>] -- <command ...>
The command runs in its own process group, so a kill takes its children and nothing else. "Stalled" means nothing under
--watch has changed for --stale-min minutes (a render's progress log counts). Exit 0 as soon as a pass exits 0; otherwise the
last pass's code. Every outcome writes a line to --log: "note", then "done" or "STOP"."""
import argparse, os, signal, subprocess, sys, time

ap = argparse.ArgumentParser()
ap.add_argument('--watch', required=True)
ap.add_argument('--stale-min', type=float, default=60)
ap.add_argument('--passes', type=int, default=6)
ap.add_argument('--sleep', type=float, default=60)
ap.add_argument('--log')
ap.add_argument('cmd', nargs=argparse.REMAINDER)
a = ap.parse_args()
cmd = a.cmd[1:] if a.cmd[:1] == ['--'] else a.cmd


def say(m):
    line = time.strftime('%H:%M:%S ', time.gmtime()) + m
    print(line, flush=True)
    if a.log:
        with open(a.log, 'a') as f:
            f.write(line + '\n')


def newest(root):
    best = 0.0
    for d, dirs, files in os.walk(root):  # never follows symlinks
        for n in files + dirs:
            try:
                best = max(best, os.lstat(os.path.join(d, n)).st_mtime)
            except OSError:
                pass
    return best


code = 1
for p in range(1, a.passes + 1):
    proc = subprocess.Popen(cmd, start_new_session=True, stdin=subprocess.DEVNULL)
    stalled = False
    last_change = time.time()
    seen = newest(a.watch)
    while proc.poll() is None:
        time.sleep(30)
        n = newest(a.watch)
        if n > seen:
            seen, last_change = n, time.time()
        elif time.time() - last_change > a.stale_min * 60:
            stalled = True
            say(f'note pass {p}: nothing under {a.watch} changed for {a.stale_min:.0f} min; stopping the pass')
            try:
                os.killpg(proc.pid, signal.SIGTERM)
                time.sleep(20)
                os.killpg(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait()
            break
    code = proc.returncode
    if code == 0 and not stalled:
        sys.exit(0)
    if p < a.passes:
        say(f'note pass {p} of {a.passes} ended with code {code}; trying again in {a.sleep:.0f} s')
        time.sleep(a.sleep)
say(f'STOP {a.passes} passes failed (last code {code}): read the log above, fix the cause and rerun the same command')
sys.exit(code or 1)
