#!/usr/bin/env python3
"""Check that June and Felix each keep one voice through a stitched scene.

    ~/.venvs/iabied-align/bin/python tools/seedance/voices.py 04 out/seedance/04/going-hard-test.mp4

Seedance makes up the voices anew in every clip. So a line cut in from another take can come out
in a different voice. In book-04 test cut 1, Felix's "...In a sense." came from his single (w02-b)
and sounded like neither June nor Felix, between two of June's lines from w02-a.

This hears the cut (Whisper word times, as in hear.py) and finds each script line in it, in order.
The lines are the `lines` of show/seedance/NN/shots.json, one shot per window. Then it compares
each line's voice with the same character's other lines and with the other character's lines,
using timbre (MFCC mean and spread over voiced frames) and pitch. A line is flagged when it sounds
more like the other character, or like neither of them.

A flag means: listen to that line before the cut goes out. The measure is rough (there is no
speaker model): it can miss a small change, and it can flag a whisper, a laugh or a very short
line. What it does catch is the kind of jump the user heard. It writes <cut>.voices.json next to
the cut and prints one row per line.

The fix for a flagged line: take its sound from a take whose voice matches the character's other
lines (`audio_file`, `audio_in_frame` in edit.json), lined up with the speaker's mouth. Or cut to a
take that has the right voice.
"""
import difflib, json, os, sys
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")
import numpy as np  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hear import MODEL, SR, audio16, tokens  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
HOP = 160            # 10 ms frames
OWN_FLOOR = -0.10    # a line less like its own character than this is flagged, even when it is no closer to the other
MARGIN = 0.05        # a line must be this much more like the other character to be flagged as sounding like them
SHORT_S = 1.2        # lines with less speech than this are marked: the measure is weak on them
PITCH_WEIGHT = 4     # pitch counts as much as this many timbre dimensions


def script_lines(scene):
    """Every spoken line of the scene in order: one shot per window (all shots of a window share lines)."""
    shots = json.loads((ROOT / f"show/seedance/{scene}/shots.json").read_text())["shots"]
    by_window = {}
    for s in shots:
        if s.get("lines") and s.get("window") and s["window"] not in by_window:
            by_window[s["window"]] = s["lines"]
    out = []
    for window in sorted(by_window):
        for line in by_window[window]:
            who, sep, text = line.partition(":")
            if sep and who.strip().isupper():
                out.append({"window": window, "who": who.strip(), "text": text.strip()})
    return out


def hear(y):
    import torch
    from transformers import pipeline
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    asr = pipeline("automatic-speech-recognition", model=MODEL, device=device,
                   dtype=torch.float16 if device == "mps" else torch.float32)
    got = asr({"raw": y, "sampling_rate": SR}, return_timestamps="word",
              generate_kwargs={"language": "en", "task": "transcribe"})
    return [{"text": c["text"].strip(), "start": c["timestamp"][0], "end": c["timestamp"][1]}
            for c in got.get("chunks", []) if c["text"].strip() and c["timestamp"][1] is not None]


def place(lines, words):
    """Each line's span in the cut, from the heard words that match its words."""
    want, owner = [], []
    for i, line in enumerate(lines):
        for t in tokens(line["text"]):
            want.append(t)
            owner.append(i)
    heard, word_of = [], []
    for j, w in enumerate(words):
        for t in tokens(w["text"]):
            heard.append(t)
            word_of.append(j)
    spans = {}
    for block in difflib.SequenceMatcher(None, want, heard, autojunk=False).get_matching_blocks():
        for k in range(block.size):
            i, w = owner[block.a + k], words[word_of[block.b + k]]
            a, b = spans.get(i, (w["start"], w["end"]))
            spans[i] = (min(a, w["start"]), max(b, w["end"]))
    return spans


def features(seg):
    import librosa
    f0, voiced, _ = librosa.pyin(seg, fmin=70, fmax=400, sr=SR, frame_length=1024, hop_length=HOP)
    mfcc = librosa.feature.mfcc(y=seg, sr=SR, n_mfcc=20, n_fft=512, hop_length=HOP)[1:]
    n = min(mfcc.shape[1], len(voiced))
    keep = voiced[:n]
    if keep.sum() < 10:  # too few voiced frames: use the loudest third instead
        rms = librosa.feature.rms(y=seg, frame_length=512, hop_length=HOP)[0][:n]
        keep = rms >= np.percentile(rms, 66)
    m = mfcc[:, :n][:, keep]
    pitch = float(np.median(f0[:n][voiced[:n]])) if voiced[:n].any() else float("nan")
    return np.r_[m.mean(1), m.std(1)], pitch


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    scene, cut = args[0], Path(args[1])
    lines = script_lines(scene)
    y = audio16(cut)
    words = hear(y)
    spans = place(lines, words)

    rows, vecs = [], []
    for i, line in enumerate(lines):
        row = {**line, "start": None, "end": None, "pitch_hz": None, "flag": "not heard"}
        if i in spans:
            a, b = spans[i]
            seg = y[int(a * SR):int(max(b, a + 0.3) * SR)]
            vec, pitch = features(seg)
            row.update(start=round(a, 2), end=round(b, 2), pitch_hz=None if np.isnan(pitch) else round(pitch),
                       flag=None)
            vecs.append((i, vec, pitch))
            if b - a < SHORT_S:
                row["short"] = True
        rows.append(row)

    if len(vecs) >= 4:
        X = np.array([v for _, v, _ in vecs])
        p = np.array([np.log(q) if q == q else np.nan for _, _, q in vecs])
        p = np.where(np.isnan(p), np.nanmean(p), p)
        X = (X - X.mean(0)) / (X.std(0) + 1e-9)
        P = ((p - p.mean()) / (p.std() + 1e-9))[:, None].repeat(PITCH_WEIGHT, 1)
        X = np.c_[X, P]
        X /= np.linalg.norm(X, axis=1, keepdims=True)
        who = [lines[i]["who"] for i, _, _ in vecs]
        for k, (i, _, _) in enumerate(vecs):
            same = [X[k] @ X[j] for j in range(len(vecs)) if j != k and who[j] == who[k]]
            other = [X[k] @ X[j] for j in range(len(vecs)) if who[j] != who[k]]
            if not same or not other:
                continue
            own, oth = float(np.mean(same)), float(np.mean(other))
            rows[i].update(like_own=round(own, 2), like_other=round(oth, 2))
            if oth > own + MARGIN:
                rows[i]["flag"] = "sounds like the other character"
            elif own < OWN_FLOOR:
                rows[i]["flag"] = "sounds like neither"

    dst = cut.with_name(cut.name + ".voices.json")
    dst.write_text(json.dumps({"cut": str(cut), "scene": scene, "lines": rows}, indent=1, ensure_ascii=False))
    flagged = 0
    for r in rows:
        mark = "  <-- " + r["flag"] + (" (short line: weak measure)" if r.get("short") else "") if r["flag"] else ""
        flagged += bool(r["flag"])
        when = f"{r['start']:6.2f}" if r["start"] is not None else "     -"
        print(f"{when}  {r['who']:5s} {str(r.get('pitch_hz') or '-'):>4s} Hz  own {r.get('like_own', 0):+.2f} "
              f"other {r.get('like_other', 0):+.2f}  {r['text'][:58]}{mark}")
    print(f"{flagged} of {len(rows)} lines to listen to. Written: {dst.relative_to(ROOT) if dst.is_relative_to(ROOT) else dst}")


if __name__ == "__main__":
    main()
