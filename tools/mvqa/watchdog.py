#!/usr/bin/env python3
"""Run a resumable step unattended: rerun it after a failure, and kill and rerun it if it stalls.
  python3 tools/mvqa/watchdog.py --watch <folder> [--watch <folder>] [--stale-min 90] [--passes 6] [--sleep 60] [--log <file>] -- <command ...>
The command runs in its own process group, so a kill takes its children and nothing else. "Stalled" means nothing under
any --watch has changed for --stale-min minutes. Exit 0 as soon as a pass exits 0; otherwise the last pass's code. A failed
pass writes a "note" line to --log, and the last one "STOP". Killing the watchdog stops the pass too."""
import argparse, os, signal, subprocess, sys, time

ap = argparse.ArgumentParser()
ap.add_argument('--watch', action='append', required=True)
ap.add_argument('--stale-min', type=float, default=90)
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


def newest(roots):
    best = 0.0
    for root in roots:
        # (a site root is a symlink into Dropbox: walk what it points at, but no symlinks below it)
        for d, dirs, files in os.walk(os.path.realpath(root)):
            for n in files + dirs:
                try:
                    best = max(best, os.lstat(os.path.join(d, n)).st_mtime)
                except OSError:
                    pass
    return best


proc = None


def stop(signum, frame):
    if proc is not None and proc.poll() is None:
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            pass
    say('STOP killed by hand')
    sys.exit(143)


signal.signal(signal.SIGTERM, stop)
signal.signal(signal.SIGINT, stop)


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
            say(f'note pass {p}: nothing changed for {a.stale_min:.0f} min; stopping the pass')
            # (macOS answers EPERM, not ESRCH, when the group is gone but its leader isn't reaped yet: the 17 ja job of
            # 2026-11-21 died on that traceback instead of starting its next pass)
            for sig, wait in ((signal.SIGTERM, 20), (signal.SIGKILL, 0)):
                try:
                    os.killpg(proc.pid, sig)
                except (ProcessLookupError, PermissionError):
                    break
                time.sleep(wait)
            if proc.poll() is None:
                proc.kill()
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
