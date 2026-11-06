#!/usr/bin/env python3
"""The newest master of a film and aspect, for the patch and repack tools.
  python3 tools/mvqa/masters.py <slug> <WxH> [--lang ja] [--not-in <folder>]
Prints its path, or exits 1. English: out/release/mv/*/NN-<slug>-<WxH>.mp4 (full releases and patches). A language:
out/i18n/masters/<lang>/<slug>-<WxH>.mp4 and out/release/mv/*-<lang>/<slug>-<WxH>.mp4. Newest by modification time,
never a .tmp file. --not-in skips a folder (a resumed patch run must not pick its own output as its base)."""
import glob, os, re, sys

ROOT = '/Users/intenex/code/iabied-musical'
args = sys.argv[1:]
opt = {}
while len(args) > 2:
    k = args.pop(2)
    opt[k] = args.pop(2)
slug, wh = args
lang = opt.get('--lang', '')
skip = os.path.abspath(opt['--not-in']) if '--not-in' in opt else None
if lang:
    found = glob.glob(f'{ROOT}/out/i18n/masters/{lang}/{slug}-{wh}.mp4') + glob.glob(f'{ROOT}/out/release/mv/*-{lang}/{slug}-{wh}.mp4')
else:
    found = [f for f in glob.glob(f'{ROOT}/out/release/mv/*/[0-9][0-9]-{slug}-{wh}.mp4')]
found = [f for f in found if '.tmp.' not in f and os.path.getsize(f) > 0 and not (skip and os.path.dirname(os.path.abspath(f)) == skip)
         and not os.path.basename(os.path.dirname(f)).startswith('dry-')]
if not found:
    sys.exit(f'no master for {slug} {wh}' + (f' in {lang}' if lang else ''))
print(max(found, key=os.path.getmtime))
