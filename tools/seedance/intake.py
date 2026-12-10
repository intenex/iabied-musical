#!/usr/bin/env python3
"""Bring in every new book-NN clip from the download folders, by content, and file what it can.

    python3 tools/seedance/intake.py 01

Looks at the scene's download folders, skipping any clip still growing:
  * book-01: videos at the top of ~/Downloads/seedance/videos/;
  * other scenes: ~/Downloads/seedance/videos/book-NN/ (batch clips, NN-<order>-<shot>.mp4);
  * every scene: ~/Downloads/seedance/videos/retakes-book-NN/ (rt-NN-<shot>.mp4);
  * and, at the top of ~/Downloads, only videos made after the scene's marker out/seedance/NN/.since
    (so the user's own older videos are never read; with no marker, none of them). A clip counts as new when its bytes (sha1) match no take already filed for the scene and
no clip set aside before (out/seedance/NN/.seen.json), so a reused file name never hides a new clip
and a re-download never files twice. Each new clip is copied to out/seedance/NN/incoming/ and heard
with hear.py (Whisper). Then:
  * lines that don't match this scene's script (recall under 0.5): set aside as another scene's;
  * the name says the shot (NN-<shot>.mp4 from the batch folder, rt-NN-<shot>.mp4 from a retake
    set) and Whisper agrees on the window: filed with take.py, with the prompt it was made from,
    and given QA sheets with qa.py;
  * otherwise: left in incoming/ for a person to name the shot by eye.
Prints one JSON line per new clip. Choosing takes, the edit and the render stay a person's call.
"""
import hashlib, json, re, shutil, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EXTS = {".mp4", ".mov", ".webm"}
VENV_PY = Path.home() / ".venvs/iabied-align/bin/python"


def sha1(p):
    h = hashlib.sha1()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    scene = sys.argv[1] if len(sys.argv) > 1 else "01"
    out = ROOT / f"out/seedance/{scene}"
    seen_file = out / ".seen.json"
    seen = json.loads(seen_file.read_text()) if seen_file.exists() else {}
    known = {sha1(p) for p in (out / "takes").glob("*") if p.suffix.lower() in EXTS} | set(seen)
    out.mkdir(parents=True, exist_ok=True)
    marker = out / ".since"  # watch.py's marker: when intake for this scene began
    since = float(marker.read_text()) if marker.exists() else time.time()
    vids = lambda d: [p for p in d.iterdir() if p.is_file() and p.suffix.lower() in EXTS] if d.is_dir() else []
    dl = Path.home() / "Downloads/seedance/videos"
    cands = (vids(dl) if scene == "01" else vids(dl / f"book-{scene}")) + vids(dl / f"retakes-book-{scene}") + [
        p for p in vids(Path.home() / "Downloads") if max(p.stat().st_mtime, p.stat().st_birthtime) > since]
    sizes = {p: p.stat().st_size for p in cands}
    time.sleep(10)
    new = []
    for p in cands:
        if not p.exists() or p.stat().st_size != sizes[p] or sizes[p] == 0:
            continue  # still downloading
        h = sha1(p)
        if h not in known:
            known.add(h); new.append((p, h))
    if not new:
        print(json.dumps({"new": 0})); return
    inc = out / "incoming"; inc.mkdir(parents=True, exist_ok=True)
    copies = []
    for p, h in new:
        dst = inc / p.name
        if dst.exists() and sha1(dst) != h:
            dst = inc / f"{time.strftime('%Y%m%d-%H%M%S', time.localtime(p.stat().st_mtime))}-{p.name}"
        shutil.copy2(p, dst); copies.append((p, h, dst))
    subprocess.run([str(VENV_PY), str(ROOT / "tools/seedance/hear.py"), scene, *[str(c[2]) for c in copies]],
                   check=True, capture_output=True)
    shots = {s["id"]: s for s in json.loads((ROOT / f"show/seedance/{scene}/shots.json").read_text())["shots"]}
    for src, h, dst in copies:
        heard = json.loads(dst.with_name(dst.name + ".hear.json").read_text())
        best = heard["shots"][0] if heard["shots"] else {"recall": 0}
        row = {"clip": str(src), "copy": str(dst), "heard": heard["text"][:160], "window": best.get("window"),
               "recall": best.get("recall")}
        if best.get("recall", 0) < 0.5:
            seen[h] = {"file": src.name, "why": "lines are not this scene's", "at": time.strftime("%Y-%m-%dT%H:%M:%S")}
            row["result"] = "set aside: another scene"
        else:
            m = re.match(r"(rt-)?(?:\d+[a-z]?-){1,2}(w\d+-[a-z])\b", src.stem)
            shot = m and m.group(2)
            if shot in shots and shots[shot]["window"] == best.get("window"):
                if m.group(1):
                    pf = Path.home() / f"Downloads/seedance/retakes/book-{scene}/{src.stem}/prompt.txt"
                else:
                    pf = next((Path.home() / "Downloads/seedance").glob(f"batch/{src.stem}/prompt.txt"), None) \
                        if scene == "01" else next((Path.home() / f"Downloads/seedance/book-{scene}").glob(f"{src.stem}/prompt.txt"), None)
                cmd = [sys.executable, str(ROOT / "tools/seedance/take.py"), scene, str(dst), shot]
                if pf and pf.exists():
                    cmd += ["--prompt-file", str(pf)]
                take = subprocess.run(cmd, check=True, capture_output=True, text=True).stdout.strip()
                subprocess.run([sys.executable, str(ROOT / "tools/seedance/qa.py"), take], check=True, capture_output=True)
                row.update(result="filed", shot=shot, take=take, prompt=str(pf) if pf and pf.exists() else "built from shots.json now")
            else:
                row["result"] = "needs a look: name the shot by eye, then take.py"
                seen[h] = {"file": src.name, "why": "needs a look", "at": time.strftime("%Y-%m-%dT%H:%M:%S")}
        print(json.dumps(row, ensure_ascii=False))
    seen_file.write_text(json.dumps(seen, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
