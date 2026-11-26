#!/usr/bin/env python3
"""Find the red section-error line a failed section draws (src/cinema/song.ts: '#FF3B2F', 500 22px Martian Mono, at 60,80 on
the HUD) in a master. The fault scan (faultscan.py) looks for flicks, black frames and holds, not for this line, and the
drift check of a patch job only compares samples outside its ranges against the old master: a full render's own error, or one
inside a newly rendered range, reaches the release unseen (No. 17's ja master of 2026-11-22: 'section hook2: Array buffer
allocation failed' at 100, 120 and 160 s).
  python3 tools/mvqa/errscan.py <master.mp4> [--step 2] [--pad 0.5]   prints 'start-end' ranges (padded) where the line shows
  python3 tools/mvqa/errscan.py <master.mp4> --rows        the same as faultscan.py TSV rows (type 'error', verdict 'sure'),
                                                           unpadded; tools/mvqa/faultfix.sh appends them to each scan
  python3 tools/mvqa/errscan.py <master.mp4> --at 100                  prints the red count of one frame (for tuning)
Samples one frame every --step s (crop before anything else, so the decode is the only cost); --step 0 reads the keyframes
only (one every 1-5 s in a master, no full decode: about 30 times cheaper), which still lands in any failed section. Exit 0 always."""
import subprocess, sys

X0, Y0, BW, BH = 40, 56, 960, 36      # the line's band (the text's baseline is y 80, cap height about 16 px)
UNDER = 40                            # a band of the same size right below: red there too means a red picture, not the line
MAX_FILL = 0.35                       # red pixels over their box: the line's text about 0.25, a filled label 0.7 and up
LEFT = 300                            # px of the band (from x 40) the fill is measured on
MIN_RED = 120                         # red text pixels in the band, counted on every other row and column; the 2026-11-22 line has about 700

def red_mask_counts(buf, w, h):
    band = under = left = 0; x0 = y0 = 10 ** 6; x1 = y1 = -1
    for y in range(0, h, 2):  # every other row and pixel: a 22 px line still has hundreds
        row = buf[y * w * 3:(y + 1) * w * 3]
        n = 0
        for i in range(0, len(row), 6):
            r, g, b = row[i], row[i + 1], row[i + 2]
            if r > 180 and g < 120 and b < 110 and r - g > 110:
                n += 1
                if y < BH and i < LEFT * 3: x0, x1, y0, y1 = min(x0, i), max(x1, i), min(y0, y), max(y1, y); left += 1
        if y < BH: band += n
        else: under += n
    # text on the picture fills little of its box; a designed red label (No. 03's 'AN ACTUAL CHATBOT MESSAGE') fills most of it
    # the fill is measured on the band's left part only (the line's first words), so red elsewhere in the picture can't dilute it
    fill = left / max(1, ((x1 - x0) // 6 + 1) * ((y1 - y0) // 2 + 1)) if left else 1.0
    # the line starts at x 60 (20 into the band); red that starts further right is the picture's (No. 09's ON AIR sign)
    if band and x1 >= 0 and x0 // 3 > 60: fill = 1.0
    return band, under, fill

def keytimes(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', path],
                       capture_output=True, text=True).stdout.split()
    return sorted(float(x.split(',')[0]) for x in r if ',K' in x and x.split(',')[0] not in ('', 'N/A'))

def frames(path, step, at=None):
    w = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width', '-of', 'csv=p=0', path],
                           capture_output=True, text=True).stdout.strip().split(',')[0] or 0)
    bw = min(BW, w - X0 - 20); h = BH + UNDER
    crop = f'crop={bw}:{h}:{X0}:{Y0}'
    if at is not None:
        cmd = ['ffmpeg', '-v', 'error', '-ss', str(at), '-i', path, '-frames:v', '1', '-vf', crop, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    elif step <= 0:  # keyframes only (no full decode): the master's GOP puts one every 1-5 s; times from the packets
        times = keytimes(path)
        cmd = ['ffmpeg', '-v', 'error', '-skip_frame', 'nokey', '-i', path, '-vf', crop, '-fps_mode', 'passthrough',
               '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    else:
        sel = f"select='not(mod(n\\,{max(1, round(step * 30))}))'"
        cmd = ['ffmpeg', '-v', 'error', '-threads', '2', '-i', path, '-vf', f'{sel},{crop}', '-fps_mode', 'passthrough',
               '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    size = bw * h * 3; k = 0
    while True:
        buf = p.stdout.read(size)
        if len(buf) < size: break
        t = at if at is not None else (times[k] if step <= 0 and k < len(times) else k * step)
        yield t, red_mask_counts(buf, bw, h)
        k += 1
    p.wait()

def main():
    a = sys.argv[1:]
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    path = a[0]
    if '--at' in a:
        for t, (band, under, fill) in frames(path, 0, float(opt('--at'))): print(f'{t}: band {band}, under {under}, fill {fill:.2f}')
        return
    step, pad = float(opt('--step', '2')), float(opt('--pad', '0.5'))
    samples = list(frames(path, step))
    hits = [t for t, (band, under, fill) in samples if band >= MIN_RED and under < band * 0.2 and fill < MAX_FILL]
    ts = [t for t, _ in samples]
    def span(t):  # a hit marks the frames back to the sample before it and on to the sample after it
        i = ts.index(t)
        return (ts[i - 1] if i > 0 else max(0.0, t - step)), (ts[i + 1] if i + 1 < len(ts) else t + max(step, 2.0))
    if '--rows' in a:  # start end frames type verdict detail, one row per run of hit samples (the step either side)
        runs = []
        for t in hits:
            lo, hi = span(t)
            if runs and lo <= runs[-1][1]: runs[-1][1] = hi
            else: runs.append([lo, hi])
        for lo, hi in runs:
            print(f'{lo:.3f}\t{hi:.3f}\t{round(lo * 30)}-{round(hi * 30)}\terror\tsure\tthe red section-error line (errscan.py)')
        return
    out = []
    for t in hits:  # a sample marks the step either side of it (the line may start or end anywhere between samples)
        lo, hi = span(t); lo, hi = max(0.0, lo - pad), hi + pad
        if out and lo <= out[-1][1]: out[-1][1] = hi
        else: out.append([lo, hi])
    for lo, hi in out: print(f'{lo:.2f}-{hi:.2f}')

if __name__ == '__main__':
    main()
