#!/usr/bin/env python3
"""File a downloaded clip as a take of a shot.

    python3 tools/seedance/take.py 01 out/seedance/01/incoming/<file>.mp4 w03-a [--prompt-file P]

Copies the clip to out/seedance/NN/takes/<shot>-tNN.<ext> (NN = the shot's next take number),
keeps the prompt it was made from as show/seedance/NN/prompts/<sha>.txt and appends the take
to show/seedance/NN/takes.jsonl with verdict "pending". The prompt is, in order: --prompt-file,
the shot's prompt.txt in the scene's batch folder (tools/seedance/batch.py), or the prompt shots.json builds now.
Prints the take's path.
"""
import hashlib, json, shutil, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from card import ROOT, build_prompt, load, take_number  # noqa: E402
from batch import batch_dir  # noqa: E402


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 3:
        sys.exit(__doc__)
    scene, src, shot_id = args[0], Path(args[1]), args[2]
    bible, shots = load(scene)
    shot = next(s for s in shots["shots"] if s["id"] == shot_id)
    if "--prompt-file" in sys.argv:
        prompt = Path(sys.argv[sys.argv.index("--prompt-file") + 1]).read_text().strip()
    else:
        bd = batch_dir(scene)
        batch = [p for p in bd.glob(f"*-{shot_id}/prompt.txt")] if bd.exists() else []
        prompt = batch[0].read_text().strip() if batch else build_prompt(bible, shot)
    sha = hashlib.sha1(prompt.encode()).hexdigest()[:10]
    take = take_number(scene, shot_id)
    out = ROOT / f"out/seedance/{scene}/takes"; out.mkdir(parents=True, exist_ok=True)
    dst = out / f"{shot_id}-t{take:02d}{src.suffix.lower()}"
    shutil.copy2(src, dst)
    prompts = ROOT / f"show/seedance/{scene}/prompts"; prompts.mkdir(exist_ok=True)
    (prompts / f"{sha}.txt").write_text(prompt + "\n")
    entry = {"shot": shot_id, "take": take, "settings": {**shots["test"], **shot.get("settings", {})},
             "refs": shot.get("refs", []), "prompt_sha": sha, "filed": time.strftime("%Y-%m-%dT%H:%M:%S"),
             "source": src.name, "file": str(dst.relative_to(ROOT)), "verdict": "pending"}
    with (ROOT / f"show/seedance/{scene}/takes.jsonl").open("a") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    print(dst)


if __name__ == "__main__":
    main()
