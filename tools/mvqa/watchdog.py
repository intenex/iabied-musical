#!/usr/bin/env python3
"""Run a resumable step unattended: rerun it after a failure, and kill and rerun it if it stalls.
  python3 tools/mvqa/watchdog.py --watch <folder> [--watch <folder>] [--stale-min 90] [--passes 6] [--sleep 60] [--log <file>] -- <command ...>
The command runs in its own process group, so a kill takes its children and nothing else. "Stalled" means nothing under
any --watch has changed for --stale-min minutes, and the load gate (render/load.ts) isn't what holds the pass back: a pass
that waits for a render slot, or stands paused between frames while other work has the machine, is the gate working, for as
long as it lasts. Exit 0 as soon as a pass exits 0; otherwise the last pass's code. A failed pass writes a "note" line to
--log, and the last one "STOP". Killing the watchdog stops the pass too."""
import argparse, json, os, signal, subprocess, sys, time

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


LOAD_DIR = os.environ.get('IABIED_LOAD_DIR', '/tmp/iabied-load')


def gated(session):
    """Why the load gate holds this pass back, or ''. Its processes are the ones in the session the pass was started in.
    A process waiting for a slot rewrites its ticket (queue/<time>-<pid>-<n>) every few seconds; one paused between frames
    keeps its slot (slots/<time>-<pid>-<n>) and reads the gate's state, which state.json then shows fresh."""
    def ours(folder, fresh_s):
        try:
            names = os.listdir(os.path.join(LOAD_DIR, folder))
        except OSError:
            return False
        for n in names:
            try:
                if fresh_s and time.time() - os.lstat(os.path.join(LOAD_DIR, folder, n)).st_mtime > fresh_s:
                    continue
                if os.getsid(int(n.split('-')[1])) == session:
                    return True
            except (OSError, ValueError, IndexError):
                pass
        return False
    if ours('queue', 180):
        return 'waiting for a render slot'
    try:
        st = json.load(open(os.path.join(LOAD_DIR, 'state.json')))
        if time.time() - st['t'] / 1000 < 180 and st.get('mode') in ('yield', 'hold') and ours('slots', 0):
            return f"the gate is in {st['mode']} mode ({st.get('why', '')})"
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return ''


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
    told = 0.0
    while proc.poll() is None:
        time.sleep(30)
        n = newest(a.watch)
        if n > seen:
            seen, last_change = n, time.time()
        elif time.time() - last_change > 600 and gated(proc.pid):
            # (held by the gate: not a stall. The clock starts again when the gate lets go; said once every 3 hours)
            if time.time() - told > 3 * 3600:
                told = time.time()
                say(f'note pass {p}: quiet, and not a stall: {gated(proc.pid) or "the gate just let go"}. It carries on by itself')
            last_change = time.time() - 600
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
