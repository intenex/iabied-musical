#!/usr/bin/env python3
"""Wait for the user's next downloaded Seedance clip and bring it in.

    python3 tools/seedance/watch.py 01 [--timeout 10800]
    python3 tools/seedance/watch.py 01 --all [--settle 300]   # a whole batch of downloads

Polls ~/Downloads (top level) and out/seedance/NN/inbox/ for a video (.mp4 .mov .webm) made
after the marker out/seedance/NN/.since (created on the first run, at that moment) and no
longer growing. Takes the oldest such file, copies it (the download stays where it is) to
out/seedance/NN/incoming/<time>-<name>, moves the marker to that file's time and prints the
copy's path. One file per run: run it again for the next. With --all it waits for a batch:
at least one new clip, then --settle seconds (default 300) with no new or growing clip and no
partial download (.crdownload .download .part), then brings in every new clip at once, oldest
first, one path per line. Which shot a clip is gets decided by looking at it, then
`tools/seedance/take.py` files it as a take.
Exit 0 when a clip came in, 2 on timeout.
"""
import shutil, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTS = {".mp4", ".mov", ".webm"}
PARTIAL = (".crdownload", ".download", ".part")


def made_at(p):
    st = p.stat()
    return max(st.st_mtime, getattr(st, "st_birthtime", 0))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    scene = args[0] if args else "01"
    timeout = float(sys.argv[sys.argv.index("--timeout") + 1]) if "--timeout" in sys.argv else 10800
    out = ROOT / f"out/seedance/{scene}"
    out.mkdir(parents=True, exist_ok=True)
    marker = out / ".since"
    if not marker.exists():
        marker.write_text(str(time.time()))
    since = float(marker.read_text())
    dirs = [Path.home() / "Downloads", out / "inbox"]
    sizes = {}
    t_end = time.time() + timeout
    new_clips = lambda: sorted((p for d in dirs if d.is_dir() for p in d.iterdir()
                                if p.is_file() and p.suffix.lower() in EXTS and made_at(p) > since), key=made_at)

    def bring_in(p):
        dst_dir = out / "incoming"; dst_dir.mkdir(exist_ok=True)
        dst = dst_dir / f"{time.strftime('%Y%m%d-%H%M%S', time.localtime(made_at(p)))}-{p.name}"
        shutil.copy2(p, dst)
        return dst

    if "--all" in sys.argv:
        settle = float(sys.argv[sys.argv.index("--settle") + 1]) if "--settle" in sys.argv else 300
        seen, changed = {}, time.time()
        while time.time() < t_end:
            snap = {p: p.stat().st_size for p in new_clips()}
            partial = any(p.name.endswith(PARTIAL) and made_at(p) > since for d in dirs if d.is_dir() for p in d.iterdir())
            if snap != seen or partial:
                seen, changed = snap, time.time()
            elif seen and time.time() - changed >= settle:
                clips = sorted(seen, key=made_at)
                for p in clips:
                    print(bring_in(p), flush=True)
                marker.write_text(str(made_at(clips[-1])))
                sys.exit(0)
            time.sleep(5)
        print("timeout"); sys.exit(2)

    while time.time() < t_end:
        for p in new_clips():
            size = p.stat().st_size
            if size > 0 and sizes.get(p) == size:
                dst = bring_in(p)
                marker.write_text(str(made_at(p)))
                print(dst); sys.exit(0)
            sizes[p] = size
            break  # oldest first: wait for it to settle before looking at newer ones
        time.sleep(4)
    print("timeout"); sys.exit(2)


if __name__ == "__main__":
    main()
