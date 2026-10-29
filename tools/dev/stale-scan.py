"""Find frozen frames in rendered videos: a frame identical to the one before while the picture around it moves (film
grain makes real frames differ). One JSON line per video: {"file", "n", "stale": [frame indices]}. A flag can be the
film's own hold: check it with tools/dev/stale-verify.mts (re-renders the frame and the one before).
    ~/.venvs/iabied-align/bin/python tools/dev/stale-scan.py video.mp4 [...]"""
import json, subprocess, sys
import numpy as np
for v in sys.argv[1:]:
    w, h = 128, 72
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f'scale={w}:{h}:flags=area,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
    d = np.abs(np.diff(F, axis=0)).mean((1, 2))
    st = [k + 1 for k in range(len(d)) if d[k] < 0.02 and np.median(np.concatenate([d[max(0, k - 4):k], d[k + 1:k + 5]])) > 0.25]
    print(json.dumps({'file': v.split('/')[-1], 'n': len(F), 'stale': st}), flush=True)
