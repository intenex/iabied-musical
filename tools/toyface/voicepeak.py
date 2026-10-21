# python3.11 tools/toyface/voicepeak.py <worktree> <film> [n-lines]   (pixar-face, run 6; no browser)
# How precise the voice's character timing is, against the clean voice clips (show/voice/<key>.mp3 + .json, matched to each
# line by speaker and text; scene time = clip time + a constant offset per line): for every one-syllable word, the clean
# energy peak inside the word's span vs the aligner's vowel centre and lipsync's reweighed one (median, mean |error|, the
# share within one and two frames at 30 fps). Run 6: 01 mean 0.072 s (56% within 2 frames), 16 0.041 (92%), 19 0.047 (78%);
# the energy peak sits early in a vowel, so part of the ~0.02 s median is the measure's
import sys, os, json, glob, subprocess, re, numpy as np
R = sys.argv[1]; film = sys.argv[2]; NL = int(sys.argv[3]) if len(sys.argv) > 3 else 999
t = json.load(open(f'{R}/public/show/timing/{film}.json'))
clips = {}
for f in glob.glob(R + '/show/voice/*.json'):
  j = json.load(open(f))
  a = j.get('alignment')
  if a: clips.setdefault(j.get('speaker'), []).append((f, ''.join(a['characters']), a))
V = 'aeiouy'
errs_raw, errs_w = [], []
rows = []
for li, l in enumerate(t['lines'][:NL]):
  c = l.get('chars')
  if not c: continue
  cand = [(f, txt, a) for (f, txt, a) in clips.get(l['speaker'], []) if c['text'][:30] in txt]
  best = None
  for f, txt, a in cand:
    i = txt.find(c['text'][:30])
    off = c['t0'][0] - a['character_start_times_seconds'][i]
    # check a later char too
    k = min(len(c['text']) - 1, 40)
    if i + k < len(txt) and abs((c['t0'][k] - a['character_start_times_seconds'][i + k]) - off) < 0.002: best = (f, off); break
  if not best: continue
  f, off = best
  pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', f[:-5] + '.mp3', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
  x = np.frombuffer(pcm, dtype=np.int16).astype(float) / 32768
  sr = 16000; hop = 0.005; win = int(0.02 * sr)
  n = len(x) // int(hop * sr) - 4
  fr = np.lib.stride_tricks.sliding_window_view(x, win)[::int(hop * sr)][:n]
  db = 20 * np.log10(np.sqrt((fr ** 2).mean(axis=1)) + 1e-9)
  db = np.convolve(db, np.ones(3) / 3, mode='same')
  txt = c['text']; k = 0
  while k < len(txt):
    while k < len(txt) and not txt[k].isalpha(): k += 1
    s0 = k
    while k < len(txt) and (txt[k].isalpha() or txt[k] == "'"): k += 1
    wd = txt[s0:k].lower()
    if len(wd) < 2: continue
    groups = [m.span() for m in re.finditer('[aeiouy]+', wd)]
    if wd.endswith('e') and len(groups) > 1 and groups[-1] == (len(wd) - 1, len(wd)): groups = groups[:-1]
    if len(groups) != 1: continue
    g0, g1 = groups[0]
    ta, tb = c['t0'][s0] - off, c['t1'][k - 1] - off
    raw = (c['t0'][s0 + g0] + c['t1'][s0 + g1 - 1]) / 2 - off
    ww = [1.9 if ch in V else 1 for ch in wd]
    wc = ta + (tb - ta) * (sum(ww[:g0]) + sum(ww[g0:g1]) / 2) / sum(ww)
    lo, hi = max(0, int((ta + 0.0) / hop)), min(n, int((tb - 0.0) / hop))
    if hi - lo < 6: continue
    seg = db[lo:hi]
    if seg.max() < -35: continue
    pk = (lo + int(np.argmax(seg))) * hop + 0.01
    errs_raw.append(raw - pk); errs_w.append(wc - pk)
    rows.append((wd, round(raw - pk, 3), round(wc - pk, 3), round(ta + off, 2)))
for name, v in (('aligner', errs_raw), ('reweighed', errs_w)):
  v = np.array(v)
  if len(v): print(name, 'n', len(v), 'median %.3f' % np.median(v), 'mean|err| %.3f' % np.abs(v).mean(), '<1 frame %.2f' % (np.abs(v) < 1 / 30).mean(), '<2 frames %.2f' % (np.abs(v) < 2 / 30).mean())
for r in sorted(rows, key=lambda r: -abs(r[1]))[:12]: print(r)
