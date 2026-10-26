#!/usr/bin/env python3
"""mv-kit2: frame times for a film's check windows. usage: kit2-times.py <video> <L|P> [--core]
prints comma-separated times (exact 30 fps frames). L pads each window by PAD s (for the clip pair); P and --core don't."""
import json, sys, os
PAD = 1.0
W = json.load(open(os.path.join(os.path.dirname(__file__), 'kit2-windows.json')))
v, asp = sys.argv[1], sys.argv[2]
core = '--core' in sys.argv or asp == 'P'
fr = set()
for a, b, _ in W[v]:
    p = 0 if core else PAD
    for f in range(round((a - p) * 30), round((b + p) * 30) + 1):
        fr.add(f)
print(','.join(f'{f/30:.4f}' for f in sorted(fr)))
