#!/usr/bin/env python3
"""Review sheets for one Seedance take.

    python3 tools/seedance/qa.py out/seedance/01/takes/w01-a-t01.mp4

Writes next to the take, in <take>-qa/:
  probe.json   duration, size, fps, whether it has audio
  sheet.png    one frame per second, 5 across (identity, hands, props, warping)
  beats.png    full-size frames at each beat start of the shot (lip-sync, eye-lines)
  audio.wav    the clip's own audio, 16 kHz mono (for transcribing the spoken lines)
Prints the paths as JSON.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def run(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True).stdout


def main():
    take = Path(sys.argv[1]).resolve()
    qa = take.with_name(take.stem + "-qa"); qa.mkdir(exist_ok=True)
    info = json.loads(run("ffprobe", "-v", "error", "-show_entries",
                          "format=duration:stream=codec_type,width,height,r_frame_rate",
                          "-of", "json", str(take)))
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    probe = {"duration": float(info["format"]["duration"]), "width": v["width"], "height": v["height"],
             "fps": v["r_frame_rate"], "audio": any(s["codec_type"] == "audio" for s in info["streams"])}
    (qa / "probe.json").write_text(json.dumps(probe, indent=2))
    n = max(1, int(probe["duration"]))
    rows = (n + 4) // 5
    run("ffmpeg", "-v", "error", "-y", "-i", str(take), "-vf",
        f"fps=1,scale=384:-1,tile=5x{rows}", "-frames:v", "1", str(qa / "sheet.png"))
    # beat starts come from the shot's beats ("0-3 s: ...") in shots.json
    m = re.match(r"(.+)-t\d+$", take.stem)
    scene = take.parent.parent.name
    starts = [0.4]
    if m:
        shots = json.loads((ROOT / f"show/seedance/{scene}/shots.json").read_text())
        shot = next((s for s in shots["shots"] if s["id"] == m.group(1)), {})
        starts = [float(re.match(r"\s*(\d+(?:\.\d+)?)", b).group(1)) + 0.4 for b in shot.get("beats", [])] or starts
    inputs, labels = [], []
    for t in starts:
        inputs += ["-ss", f"{min(t, probe['duration'] - 0.1):.2f}", "-i", str(take)]
    k = len(starts)
    if k == 1:
        chain = "[0:v]scale=640:-1"
    else:
        chain = "".join(f"[{i}:v]scale=640:-1,trim=end_frame=1[v{i}];" for i in range(k))
        chain += "".join(f"[v{i}]" for i in range(k)) + f"hstack=inputs={k}"
    run("ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", chain, "-frames:v", "1", str(qa / "beats.png"))
    if probe["audio"]:
        run("ffmpeg", "-v", "error", "-y", "-i", str(take), "-vn", "-ac", "1", "-ar", "16000", str(qa / "audio.wav"))
    print(json.dumps({"probe": probe, "sheet": str(qa / "sheet.png"), "beats": str(qa / "beats.png"),
                      "beat_starts": starts, "audio": str(qa / "audio.wav") if probe["audio"] else None}))


if __name__ == "__main__":
    main()
