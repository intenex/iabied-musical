#!/usr/bin/env python3
"""Hear what a downloaded Seedance clip says, and which window of the script it is.

    ~/.venvs/iabied-align/bin/python tools/seedance/hear.py 01 <clip> [<clip> ...]

For each clip: transcribes the audio with Whisper (word times, the aligner's cached
openai/whisper-large-v3-turbo), matches the words against every shot's `lines` in
show/seedance/NN/shots.json and writes <clip>.hear.json next to the clip:
words with times, the first and last spoken word, and the shots ranked by match.
Shots of one window share lines, so the match names the window; which setup it is
(wide, single, insert) still gets decided by looking at the clip's sheet from qa.py.
Prints one summary line per clip.
"""
import difflib, json, os, re, subprocess, sys
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")
import numpy as np  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MODEL = "openai/whisper-large-v3-turbo"
SR = 16000


def tokens(text):
    return re.findall(r"[a-z0-9']+", text.lower().replace("’", "'"))


def audio16(clip):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(clip), "-vn", "-ac", "1",
                          "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def rank(words, shots):
    heard = [t for w in words for t in tokens(w["text"])]
    scored = []
    for s in shots:
        want = [t for line in s.get("lines", []) for t in tokens(line.split(":", 1)[-1])]
        if not want:
            continue
        m = difflib.SequenceMatcher(None, want, heard, autojunk=False)
        hit = sum(b.size for b in m.get_matching_blocks())
        scored.append({"shot": s["id"], "window": s.get("window"), "recall": round(hit / len(want), 3),
                       "precision": round(hit / max(len(heard), 1), 3)})
    return sorted(scored, key=lambda x: (x["recall"] + x["precision"], x["recall"]), reverse=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        sys.exit(__doc__)
    scene, clips = args[0], [Path(a) for a in args[1:]]
    shots = json.loads((ROOT / f"show/seedance/{scene}/shots.json").read_text())["shots"]

    import torch
    from transformers import pipeline
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    asr = pipeline("automatic-speech-recognition", model=MODEL, device=device,
                   dtype=torch.float16 if device == "mps" else torch.float32)
    for clip in clips:
        y = audio16(clip)
        if not len(y) or float(np.abs(y).max()) < 1e-4:
            words = []
        else:
            out = asr({"raw": y, "sampling_rate": SR}, return_timestamps="word",
                      generate_kwargs={"language": "en", "task": "transcribe"})
            words = [{"text": c["text"].strip(), "start": c["timestamp"][0], "end": c["timestamp"][1]}
                     for c in out.get("chunks", []) if c["text"].strip()]
        ranked = rank(words, shots)
        result = {"clip": clip.name, "duration": round(len(y) / SR, 3),
                  "text": " ".join(w["text"] for w in words), "words": words,
                  "first_word": words[0]["start"] if words else None,
                  "last_word": words[-1]["end"] if words else None, "shots": ranked[:6]}
        dst = clip.with_name(clip.name + ".hear.json")
        dst.write_text(json.dumps(result, indent=1, ensure_ascii=False))
        best = ranked[0] if ranked else {}
        print(f"{clip.name}: window {best.get('window')} (best {best.get('shot')}, recall {best.get('recall')}, "
              f"precision {best.get('precision')}) speech {result['first_word']}-{result['last_word']} s | {result['text']}",
              flush=True)


if __name__ == "__main__":
    main()
