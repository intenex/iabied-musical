#!/usr/bin/env python3
"""Wait for the user's download of the pending Seedance take, then file it.

    python3 tools/seedance/watch.py 01 [--timeout 10800]

Reads out/seedance/NN/pending.json (written by card.py). Polls ~/Downloads (top level)
and out/seedance/NN/inbox/ for a new video (.mp4 .mov .webm) made after the card was
issued and no longer growing. Copies it (the download stays where it is) to
out/seedance/NN/takes/<shot>-tNN.<ext>, appends the take to show/seedance/NN/takes.jsonl
with verdict "pending", keeps its prompt as show/seedance/NN/prompts/<sha>.txt, clears pending.json and prints the take's path.
Exit 0 when a take was filed, 2 on timeout, 1 when no card is pending.
"""
import json, shutil, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTS = {".mp4", ".mov", ".webm"}


def made_at(p):
    st = p.stat()
    return max(st.st_mtime, getattr(st, "st_birthtime", 0))


def candidates(dirs, since):
    for d in dirs:
        if not d.is_dir():
            continue
        for p in d.iterdir():
            if p.is_file() and p.suffix.lower() in EXTS and made_at(p) > since:
                yield p


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    scene = args[0] if args else "01"
    timeout = 10800
    if "--timeout" in sys.argv:
        timeout = float(sys.argv[sys.argv.index("--timeout") + 1])
    out = ROOT / f"out/seedance/{scene}"
    pend_path = out / "pending.json"
    if not pend_path.exists():
        print("no pending card"); sys.exit(1)
    pend = json.loads(pend_path.read_text())
    dirs = [Path.home() / "Downloads", out / "inbox"]
    seen_sizes = {}
    t_end = time.time() + timeout
    while time.time() < t_end:
        for p in candidates(dirs, pend["issued_at"]):
            size = p.stat().st_size
            if size > 0 and seen_sizes.get(p) == size:
                dst_dir = out / "takes"; dst_dir.mkdir(parents=True, exist_ok=True)
                dst = dst_dir / f"{pend['shot']}-t{pend['take']:02d}{p.suffix.lower()}"
                shutil.copy2(p, dst)
                entry = {k: pend[k] for k in ("shot", "take", "settings", "refs", "prompt_sha")}
                entry.update(issued=time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(pend["issued_at"])),
                             filed=time.strftime("%Y-%m-%dT%H:%M:%S"), source=p.name,
                             file=str(dst.relative_to(ROOT)), verdict="pending")
                ledger = ROOT / f"show/seedance/{scene}/takes.jsonl"
                with ledger.open("a") as f:
                    f.write(json.dumps(entry, ensure_ascii=False) + "\n")
                prompts = ROOT / f"show/seedance/{scene}/prompts"; prompts.mkdir(exist_ok=True)
                (prompts / f"{pend['prompt_sha']}.txt").write_text(pend["prompt"] + "\n")
                pend_path.unlink()
                print(dst); sys.exit(0)
            seen_sizes[p] = size
        time.sleep(4)
    print("timeout"); sys.exit(2)


if __name__ == "__main__":
    main()
