#!/usr/bin/env python3
"""Patch a film master: re-render only the frames that changed and splice them into the old master by stream copy.

Rendering is a pure function of the frame's time and the film's code, so a one-shot fix doesn't need a full render.
Everything outside the patched ranges keeps the old master's exact H.264 packets (no generation loss).

  python3 tools/mvqa/patchfilm.py --video easy-3d --master out/release/mv/9b67c96d/01-easy-call-1920x1080.mp4 \
      --w 1920 --h 1080 --base http://127.0.0.1:5424 --ranges 41.2-46.0,88.0-91.5 \
      --audio public/audio/easy-call.m4a --out out/patch/01-easy-call-1920x1080.mp4

Ranges come from --ranges and/or --ranges-file. Other options:
  --q '&lang=ja'    extra page params, the same as render.ts's (use the ones the master was rendered with)
  --drift           after planning, sample the new code against the old master (tools/mvqa/drift.mts) and report
                    any frames outside the ranges that differ beyond encoder noise; fails if there are any
  --auto            the same check, and grow the ranges to cover what it finds (no --ranges needed)
  --plan            print the keyframe-rounded plan and stop (with --drift/--auto, after the check)
  --workers 2       render.ts workers per range;  --merge-gap 1.5  merge ranges closer than this many seconds
  --release-workers 4   how many workers rendered the master: the patch replays the history its worker had
  --work DIR        resumable work folder (default <out>.work); a finished range's render is reused on a rerun
  --fresh           wipe the work folder first;  --keep  keep it after success;  --max-frames N  refuse a bigger plan
  --full            decode the whole film, old and new, and compare every frame outside the ranges (minutes under load).
                    By default it decodes 2 s either side of each splice: every other packet is proven byte-identical,
                    with the same parameter sets and closed GOPs, so its picture can't differ.

Steps: (1) round each range outward to the old master's keyframes (every keyframe in these masters is a closed-GOP IDR)
and merge near ones; (2) render exactly those frames with render.ts at the release settings (--crf 20 --maxrate 16M);
(3) split the old master at those keyframes and concat old and new pieces with -c copy, and copy the old master's audio
(if --audio turns out to be a different song, encode that instead, as render.ts does: aac 256k); (4) verify: same frame count and
duration, uniform timestamps, the same parameter sets, packets outside the ranges byte-identical, decoded frames next to
every splice pixel-identical with a clean decode (--full: all of them), then the first and last changed frames per range (with
before/after crops in <out>.patch/), flagging a range where nothing changed. Writes <out>.patch.json. Exit 0 = proven.

The out file appears only after the checks pass.
"""
import argparse, array, json, math, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.environ['PATH'] = os.path.expanduser('~/.nvm/versions/node/v22.23.0/bin') + ':' + os.environ['PATH']
NO_AUDIO = '/nonexistent/patchfilm-no-audio'


def say(*a):
    print(time.strftime('%H:%M:%S', time.gmtime()), *a, flush=True)


def die(msg):
    say('FAIL', msg)
    sys.exit(1)


def sh(cmd, **kw):
    return subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, text=True, **kw)


def probe(path):
    """The video stream's shape, in decode order. Every master is 30 fps, 512 ticks a frame at timescale 15360."""
    j = json.loads(sh(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]).stdout)
    v = next(s for s in j['streams'] if s['codec_type'] == 'video')
    a = next((s for s in j['streams'] if s['codec_type'] == 'audio'), None)
    lines = sh(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts,dts,flags', '-of', 'csv=p=0', path]).stdout.split()
    pk = [(int(x[0]), int(x[1]), x[2]) for x in (l.split(',') for l in lines)]
    tb = Fraction(v['time_base'])
    fps = Fraction(v['r_frame_rate'])
    tick = int(1 / (tb * fps))
    keys = [i for i, p in enumerate(pk) if 'K' in p[2]]
    return dict(frames=len(pk), packets=pk, pts=sorted(p[0] for p in pk), keys=keys, tb=tb, fps=fps, tick=tick, w=v['width'], h=v['height'],
                vdur=float(v['duration']), fdur=float(j['format']['duration']), adur=float(a['duration']) if a else None,
                acodec=a['codec_name'] if a else None)


# A few masters have a small step at a worker's seam (No. 02: 502 ticks instead of 512, under a millisecond): kept as it is.
JITTER = 16


def span_seconds(m, a, b):
    """How long frames [a, b) last on the master's own timeline."""
    end = m['pts'][b] if b < m['frames'] else m['pts'][-1] + m['tick']
    return (end - m['pts'][a]) * float(m['tb'])


def extradata(path):
    """The stream's SPS/PPS (the avcC), which only the first file's copy survives a concat, so every piece must match."""
    with tempfile.TemporaryDirectory() as d:
        out = os.path.join(d, 'x.h264')
        sh(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-map', '0:v:0', '-c', 'copy', '-frames:v', '1', '-bsf:v', 'h264_mp4toannexb', '-f', 'h264', out])
        b = open(out, 'rb').read(4096)
    # Annex B: keep the NALs up to the first non-parameter-set one
    out, i, n = [], 0, len(b)
    starts = [m.start() for m in re.finditer(b'\x00\x00\x01', b)] + [n]
    for s, e in zip(starts, starts[1:]):
        t = b[s + 3] & 31
        if t in (7, 8):
            out.append(b[s + 3:e].rstrip(b'\x00'))
        elif t in (1, 5):
            break
    return b''.join(out)


def parse_ranges(text):
    res = []
    for part in re.split(r'[,\n]+', re.sub(r'#.*', '', text or '')):
        part = part.strip()
        if not part:
            continue
        m = re.fullmatch(r'([0-9.]+)\s*-\s*([0-9.]+)', part)
        if not m:
            die(f'bad range {part!r}: want seconds as from-to, e.g. 41.2-46.0')
        a, b = float(m[1]), float(m[2])
        if b <= a:
            die(f'bad range {part!r}: the end is not after the start')
        res.append((a, b))
    return res


def plan(ranges, m, gap_s):
    """Round outward to keyframes (frames [a, b)), then merge ranges that touch or nearly touch."""
    fps, keys, n = m['fps'], m['keys'], m['frames']
    out = []
    for a, b in sorted(ranges):
        fa = int(Fraction(a) * fps)
        fb = min(n, -int(-Fraction(b) * fps // 1))
        ka = max((k for k in keys if k <= fa), default=0)
        kb = min((k for k in keys if k >= fb), default=n)
        if ka >= n:
            die(f'range {a}-{b} is past the end of the film ({n / float(fps):.2f} s)')
        out.append([ka, kb])
    out.sort()
    merged = []
    for r in out:
        if merged and r[0] - merged[-1][1] < gap_s * float(fps):
            merged[-1][1] = max(merged[-1][1], r[1])
        else:
            merged.append(r)
    return merged


def uniform_timestamps(f, m):
    """render.ts joins its workers' segments with a plain concat, which leaves a step of a few ticks at each seam (502 or
    492 instead of 512). Inside a piece those steps add up (20 ticks over two seams), and where the piece meets the old
    master again the jump fails the splice's timestamp check (jobs 444 and 448, 2026-12-08). Rewrite the piece's
    timestamps to the master's uniform tick, keeping each packet's display offset; the packets' bytes are untouched."""
    pk = probe(f)['packets']
    if all(pk[i][1] - pk[i - 1][1] == m['tick'] for i in range(1, len(pk))):
        return
    steps = [i for i in range(1, len(pk)) if pk[i][1] - pk[i - 1][1] != m['tick']]
    tmp = f + '.uniform.mp4'
    t = m['tick']
    sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', f, '-map', '0:v:0', '-c', 'copy',
        '-bsf:v', f'setts=dts=STARTDTS+N*{t}:pts=PTS+STARTDTS+N*{t}-DTS', tmp])
    q = probe(tmp)['packets']
    if len(q) != len(pk) or any(q[i][1] - q[i - 1][1] != t for i in range(1, len(q))):
        die(f'could not make {f}\'s timestamps uniform (steps at {steps[:5]})')
    os.replace(tmp, f)
    say(f'ok made the piece\'s timestamps uniform (render.ts seam steps at packets {steps[:5]})')


def render_range(a, b, args, m, work, step=30):
    """Render frames [a, b) at the release settings, video only. A finished one is reused (rerun = resume)."""
    f = os.path.join(work, f'new_{a:06d}_{b:06d}.mp4')
    if step == 1 and os.path.exists(f):
        os.remove(f)  # a re-render with a straight replay
    if os.path.exists(f):
        got = probe(f)['frames']
        if got == b - a:
            say(f'ok have render {a}..{b}')
            uniform_timestamps(f, m)
            return f
        os.remove(f)
    fps = float(m['fps'])
    tmp = f + '.tmp.mp4'
    log = os.path.join(work, f'render_{a:06d}.log')
    # Replay the history the master's worker had (4 workers, render.ts's split): one frame a second from where that worker
    # started, or (step 1) a straight run. A section can depend on state left by ones long before it, or by one exact frame
    # (docs/progress/mv/sweep8/release-tool.md).
    lane = -(-m['frames'] // args.release_workers)
    cmd = ['npx', 'tsx', 'render/render.ts', '--video', args.video, '--w', str(args.w), '--h', str(args.h), '--workers', str(args.workers),
           '--base', args.base, '--crf', args.crf, '--maxrate', args.maxrate, '--from', f'{a / fps:.6f}', '--to', f'{b / fps:.6f}',
           '--warm-from', str(a // lane * lane), '--warm-step', str(step), '--tmp', os.path.join(work, f'seg_{a:06d}'), '--audio', NO_AUDIO, '--out', tmp]
    if args.q:
        cmd += ['--q', args.q]
    t0 = time.time()
    say(f'render frames {a}..{b} ({(b - a) / fps:.1f} s of film, {b - a} frames)')
    for attempt in (1, 2, 3):
        with open(log, 'a') as lf:
            r = subprocess.run(cmd, cwd=ROOT, stdout=lf, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
        if r.returncode == 0:
            break
        say(f'render {a}..{b} failed (try {attempt} of 3; log {log})')
    if r.returncode != 0:
        die(f'render {a}..{b} failed three times (log {log})')
    got = probe(tmp)
    if got['frames'] != b - a:
        die(f'render {a}..{b} gave {got["frames"]} frames, expected {b - a} (log {log})')
    if (got['w'], got['h']) != (m['w'], m['h']):
        die(f'render is {got["w"]}x{got["h"]}, the master is {m["w"]}x{m["h"]}')
    os.replace(tmp, f)
    uniform_timestamps(f, m)
    say(f'ok rendered {b - a} frames in {time.time() - t0:.0f} s ({(b - a) / (time.time() - t0):.2f} fps)')
    return f


def hashes(path, stream, decode=False):
    """Per-packet md5 (fast, -c copy) or per-frame crc of the decoded picture. Lines: (dts, pts, dur, size, hash).
    The decode runs with -v error, so its stderr holds every decoder complaint."""
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-map', stream]
    cmd += ['-f', 'framecrc', '-'] if decode else ['-c', 'copy', '-f', 'framemd5', '-']
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, stdin=subprocess.DEVNULL)
    rows = [tuple(x.strip() for x in l.split(',')[1:]) for l in r.stdout.splitlines() if l and not l.startswith('#')]
    return rows, r.returncode, r.stderr.strip()


def run_drift(args, m, ranges, work):
    """Sample the new code against the old master (tools/mvqa/drift.mts): the frames a builder didn't report."""
    out = os.path.join(work, 'drift.json')
    cmd = ['npx', 'tsx', 'tools/mvqa/drift.mts', 'check', '--video', args.video, '--master', os.path.abspath(args.master),
           '--w', str(args.w), '--h', str(args.h), '--base', args.base, '--workers', str(args.workers), '--json', out, '--step', str(args.step)]
    if args.q:
        cmd += ['--q', args.q]
    if ranges:
        cmd += ['--ranges', ','.join(f'{a:.3f}-{b:.3f}' for a, b in ranges)]
    say('drift check: sampling the new code against the old master')
    r = subprocess.run(cmd, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    open(os.path.join(work, 'drift.log'), 'w').write(r.stdout)
    if r.returncode != 0:
        die(f'drift check failed (log {work}/drift.log): {r.stdout[-400:]}')
    return json.load(open(out))


# Encoder noise puts the master's AAC about 38 dB under the song (measured on No. 01); a new mix is far louder than that.
AUDIO_SAME_DB = -25.0


def audio_difference(master, song):
    """The difference between the master's audio and the song, in dB relative to the song (lower = more alike)."""
    def pcm(path):
        r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        a = array.array('h')
        a.frombytes(r.stdout[:len(r.stdout) // 2 * 2])
        return a
    a, b = pcm(master), pcm(song)
    n = min(len(a), len(b))
    sig = sum(x * x for x in b[:n]) or 1
    dif = sum((a[i] - b[i]) ** 2 for i in range(n)) or 1
    return 10 * math.log10(dif / sig)


def margin_changes(args, m, a, b, piece, declared):
    """Frames of a fresh render that differ from the master though no range asked for them: rounding out to keyframes
    renders frames the fix didn't touch, so a change there is the render's history, or code nobody reported."""
    r = sh(['npx', 'tsx', 'tools/mvqa/drift.mts', 'compare', '--a', args.master, '--b', piece, '--from', str(a), '--to', str(b), '--b-start', str(a)], cwd=ROOT)
    hits = json.loads(r.stdout.strip().splitlines()[-1])['hits']
    return [h for h in hits if not any(x <= h / float(m['fps']) < y for x, y in declared)]


def compare_ranges(old, new, plan_ranges, m):
    """Per range: the frames that differ beyond encoder noise (drift.mts compare)."""
    res = []
    fps = float(m['fps'])
    for a, b in plan_ranges:
        r = sh(['npx', 'tsx', 'tools/mvqa/drift.mts', 'compare', '--a', old, '--b', new, '--from', str(a), '--to', str(b)], cwd=ROOT)
        j = json.loads(r.stdout.strip().splitlines()[-1])
        res.append(dict(frames=[a, b], seconds=[round(a / fps, 3), round(b / fps, 3)], **j))
    return res


def shots(old, new, n, out_png):
    """A before | after crop of one frame (960x270 for 16:9, 540x480 for 9:16), small enough to read."""
    fps = 30
    t = f'{max(0, n - 0.4) / fps:.6f}'
    sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-ss', t, '-i', old, '-ss', t, '-i', new, '-frames:v', '1', '-filter_complex',
        '[0:v]scale=480:-2[a];[1:v]scale=480:-2[b];[a][b]hstack', '-q:v', '4', out_png])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--video', required=True)
    ap.add_argument('--master', required=True)
    ap.add_argument('--w', type=int, required=True)
    ap.add_argument('--h', type=int, required=True)
    ap.add_argument('--base', required=True)
    ap.add_argument('--q', default='')
    ap.add_argument('--ranges', default='')
    ap.add_argument('--ranges-file')
    ap.add_argument('--auto', action='store_true')
    ap.add_argument('--drift', action='store_true')
    ap.add_argument('--step', type=float, default=4.0)
    ap.add_argument('--plan', action='store_true')
    ap.add_argument('--audio')
    ap.add_argument('--out', required=True)
    ap.add_argument('--workers', type=int, default=2)
    ap.add_argument('--release-workers', type=int, default=4, help='the workers the master was rendered with')
    ap.add_argument('--crf', default='20')
    ap.add_argument('--maxrate', default='16M')
    ap.add_argument('--merge-gap', type=float, default=1.5)
    ap.add_argument('--max-frames', type=int, default=0, help='refuse a plan above this many frames (0 = no limit)')
    ap.add_argument('--work')
    ap.add_argument('--fresh', action='store_true')
    ap.add_argument('--keep', action='store_true')
    ap.add_argument('--full', action='store_true', help='decode the whole film, not just around the splices')
    args = ap.parse_args()

    t_start = time.time()
    args.out = os.path.abspath(args.out)
    args.master = os.path.abspath(args.master)
    if args.audio:
        args.audio = os.path.abspath(args.audio)
        if not os.path.exists(args.audio):
            die(f'no audio at {args.audio}')
    work = os.path.abspath(args.work or args.out + '.work')
    if args.fresh:
        shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)

    m = probe(args.master)
    fps = float(m['fps'])
    if (m['w'], m['h']) != (args.w, args.h):
        die(f'the master is {m["w"]}x{m["h"]}, asked for {args.w}x{args.h}')
    # the splice relies on the masters' shape: uniform timestamps, a keyframe's decode index = its display index (closed GOP)
    bad_dts = [i for i in range(1, m['frames']) if abs(m['packets'][i][1] - m['packets'][i - 1][1] - m['tick']) > JITTER]
    if bad_dts:
        die(f'the master has a timestamp step at frame {bad_dts[0]}: it is not a clean render.ts master')
    bad_key = [k for k in m['keys'] if m['packets'][k][0] != m['pts'][k]]
    if bad_key:
        die(f'keyframe at decode index {bad_key[0]} has pts {m["packets"][bad_key[0]][0]}: open GOP? can not cut there')

    # 1. ranges
    ranges = parse_ranges(args.ranges)
    if args.ranges_file:
        ranges += parse_ranges(open(args.ranges_file).read())
    if not ranges and not args.auto:
        die('no ranges: pass --ranges, --ranges-file or --auto')
    drift = None
    if args.auto or args.drift:
        drift = run_drift(args, m, ranges, work)
        found = [tuple(r) for r in drift['ranges']]
        for a, b in found:
            say(f'drift: {a:.2f}-{b:.2f} s differs beyond noise and is not in the ranges')
        if not found:
            say(f'ok drift check: {len(drift["samples"])} samples, nothing outside the ranges differs beyond noise')
        if args.auto:
            ranges += found
        elif found and not args.plan:
            die(f'{len(found)} ranges differ outside --ranges (see above): add them, or pass --auto to grow')
    if not ranges:
        say('nothing to patch: the new code matches the master at every sample')
        return
    pl = plan(ranges, m, args.merge_gap)
    total = sum(b - a for a, b in pl)
    say(f'{args.video} {args.w}x{args.h}: {m["frames"]} frames, {len(m["keys"])} keyframes; '
        f'patching {total} frames ({100 * total / m["frames"]:.1f}%) in {len(pl)} ranges')
    for a, b in pl:
        say(f'  {a / fps:.3f}-{b / fps:.3f} s  frames {a}..{b}  ({b - a})')
    if args.plan:
        print(json.dumps(dict(plan=pl, frames=total, ranges=ranges)))
        return
    if args.max_frames and total > args.max_frames:
        die(f'{total} frames is over --max-frames {args.max_frames}')

    # 2. renders
    rendered, t_render = {}, time.time()
    outside = {}
    for a, b in pl:
        rendered[(a, b)] = render_range(a, b, args, m, work)
        out = margin_changes(args, m, a, b, rendered[(a, b)], ranges)
        if out:
            # the shot may depend on one exact frame before it: render again after a straight run of its worker's history
            say(f'note {len(out)} frames changed outside the asked ranges in {a}..{b} (first {out[0]}); rendering again after a straight replay')
            rendered[(a, b)] = render_range(a, b, args, m, work, step=1)
            out = margin_changes(args, m, a, b, rendered[(a, b)], ranges)
            if out:
                say(f'CHECK {len(out)} frames still changed outside the asked ranges in {a}..{b} ({out[0] / fps:.2f}-{out[-1] / fps:.2f} s): the code changed them')
                outside[f'{a}..{b}'] = [out[0], out[-1], len(out)]
            else:
                say(f'ok a straight replay cleared them: this shot depends on its history')
    t_render = time.time() - t_render
    ex_old = extradata(args.master)
    for k, f in rendered.items():
        ex = extradata(f)
        if ex != ex_old:
            die(f'the new render {k}\'s parameter sets differ from the master\'s (x264 or settings changed?): '
                f'{ex.hex()[:60]} vs {ex_old.hex()[:60]}. Spliced, the decoder would use the wrong ones.')

    # 3. split and splice
    t_splice = time.time()
    pieces = os.path.join(work, 'pieces')
    shutil.rmtree(pieces, ignore_errors=True)
    os.makedirs(pieces)
    cuts = sorted({k for r in pl for k in r if 0 < k < m['frames']})
    if cuts:
        sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', args.master, '-map', '0:v:0', '-c', 'copy', '-f', 'segment',
            '-segment_frames', ','.join(map(str, cuts)), '-reset_timestamps', '1', '-segment_format', 'mp4', os.path.join(pieces, 'old%03d.mp4')])
    edges = [0] + cuts + [m['frames']]
    entries = []
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        # each piece lasts what it lasted on the master's timeline, so everything after it lands on its old timestamps
        if (a, b) in rendered:
            entries.append((rendered[(a, b)], span_seconds(m, a, b)))
        else:
            f = os.path.join(pieces, f'old{i:03d}.mp4') if cuts else args.master
            if probe(f)['frames'] != b - a:
                die(f'piece {i} of the old master has the wrong frame count (expected {b - a})')
            entries.append((f, span_seconds(m, a, b)))
    if not entries:
        die('nothing to splice')
    lst = os.path.join(work, 'list.txt')
    with open(lst, 'w') as fh:
        fh.write('ffconcat version 1.0\n')
        for f, sec in entries:
            fh.write(f"file '{f}'\nduration {sec:.6f}\n")
    tmp = args.out + '.tmp.mp4'
    # (-auto_convert 0: left on, ffmpeg 9's concat adds the parameter sets to some files' keyframes, so the packets aren't the old ones)
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-auto_convert', '0', '-safe', '0', '-i', lst]
    dur = m['frames'] / fps
    # The song hasn't changed unless the source says so: copy the master's AAC, so the audio is untouched to the bit. If
    # --audio is a different song (a new mix), encode it as render.ts does, one generation from the source.
    db = audio_difference(args.master, args.audio) if args.audio else None
    audio_new = db is not None and db > AUDIO_SAME_DB
    if db is not None:
        say(f'audio against --audio: {db:.1f} dB ({"a different song: re-encoding from --audio" if audio_new else "the same song: copying the master AAC"})')
    if audio_new:
        cmd += ['-ss', '0', '-t', f'{dur:.6f}', '-i', args.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k']
    else:
        cmd += ['-i', args.master, '-map', '0:v', '-map', '1:a', '-c:a', 'copy']
    cmd += ['-c:v', 'copy', '-movflags', '+faststart', tmp]
    sh(cmd)
    t_splice = time.time() - t_splice
    say(f'ok spliced {len(entries)} pieces in {t_splice:.1f} s')

    # 4. checks
    t_verify = time.time()
    fail = []
    n = probe(tmp)
    if n['frames'] != m['frames']:
        fail.append(f'frame count {n["frames"]} vs the master\'s {m["frames"]}')
    if abs(n['vdur'] - m['vdur']) > 0.001:  # (a master's last frame can be a few ticks short)
        fail.append(f'video duration {n["vdur"]} vs {m["vdur"]}')
    if m['adur'] is not None and n['adur'] is not None and abs(n['adur'] - m['adur']) > 0.05:
        fail.append(f'audio duration {n["adur"]} vs {m["adur"]}')
    if extradata(tmp) != ex_old:
        fail.append('the spliced file\'s parameter sets differ from the master\'s')
    inside = [False] * m['frames']
    for a, b in pl:
        for i in range(a, b):
            inside[i] = True
    # packets (decode order): uniform timestamps everywhere, the old bytes outside
    po, _, _ = hashes(args.master, '0:v')
    pn, _, _ = hashes(tmp, '0:v')
    if len(po) != len(pn):
        fail.append(f'packet count {len(pn)} vs {len(po)}')
    dts_bad = [i for i in range(1, len(pn)) if abs(int(pn[i][0]) - int(pn[i - 1][0]) - m['tick']) > JITTER]
    if dts_bad:
        fail.append(f'timestamp discontinuity at packet {dts_bad[0]}')
    pts_sorted = sorted(int(r[1]) for r in pn)
    pts_bad = [i for i in range(1, len(pts_sorted)) if abs(pts_sorted[i] - pts_sorted[i - 1] - m['tick']) > JITTER]
    if pts_bad or (pts_sorted and pts_sorted[0] != int(po and min(int(r[1]) for r in po))):
        fail.append(f'presentation timestamps not uniform at sorted frame {pts_bad[0] if pts_bad else 0}')
    same_pk = sum(1 for i in range(min(len(po), len(pn))) if not inside[i] and po[i] == pn[i])
    out_pk = sum(1 for x in inside if not x)
    if same_pk != out_pk:
        first = next(i for i in range(min(len(po), len(pn))) if not inside[i] and po[i] != pn[i])
        fail.append(f'{out_pk - same_pk} packets outside the ranges differ from the master (first at {first})')
    # (inside a range only the decode times must match: a new encode has its own B-frame pattern, so its packets' display
    # order differs; the sorted display times above are what must stay uniform)
    time_bad = sum(1 for i in range(min(len(po), len(pn))) if inside[i] and abs(int(po[i][0]) - int(pn[i][0])) > 2 * JITTER)
    if time_bad:
        fail.append(f'{time_bad} patched packets have different decode times from the master\'s')
    # audio: identical to the master's unless the song itself changed
    ao, _, _ = hashes(args.master, '0:a')
    an, _, _ = hashes(tmp, '0:a')
    audio_same = ao == an
    # decode: pictures, timestamps, and every decoder complaint
    decoded = decode_full(args.master, tmp, inside, m, fail) if args.full else decode_around(args.master, tmp, pl, m, fail)
    t_verify = time.time() - t_verify

    # first and last changed frames per range, and a range where nothing changed
    changes = compare_ranges(args.master, tmp, pl, m)
    outdir = args.out + '.patch'
    shutil.rmtree(outdir, ignore_errors=True)
    os.makedirs(outdir)
    flags = []
    for c in changes:
        a, b = c['frames']
        if c['first'] is None:
            flags.append(f'{a / fps:.2f}-{b / fps:.2f} s')
            say(f'FLAG range {a / fps:.3f}-{b / fps:.3f} s: nothing changed beyond encoder noise (max {c["maxScore"]})')
        else:
            say(f'ok range {a / fps:.3f}-{b / fps:.3f} s: {c["changed"]} of {b - a} frames changed, first {c["first"]} ({c["first"] / fps:.3f} s), last {c["last"]} ({c["last"] / fps:.3f} s), max {c["maxScore"]}')
            for tag, f in (('first', c['first']), ('last', c['last'])):
                shots(args.master, tmp, f, os.path.join(outdir, f'{f:06d}-{tag}.jpg'))
    rep = dict(video=args.video, size=[args.w, args.h], master=args.master, out=args.out, q=args.q, frames=m['frames'], duration=m['vdur'],
               plan=[dict(frames=[a, b], seconds=[round(a / fps, 3), round(b / fps, 3)]) for a, b in pl], patched_frames=total,
               packets_identical_outside=f'{same_pk}/{out_pk}', audio_identical_to_master=audio_same, decode=decoded, changes=changes,
               unchanged_ranges=flags, changed_outside_ranges=outside, drift=drift and dict(ranges=drift['ranges'], samples=len(drift['samples'])), checks_failed=fail,
               seconds=dict(render=round(t_render), splice=round(t_splice), verify=round(t_verify), total=round(time.time() - t_start)),
               audio_db_against_song=db, audio_reencoded=audio_new, size_bytes=os.path.getsize(tmp), size_bytes_master=os.path.getsize(args.master))
    if fail:
        json.dump(rep, open(args.out + '.patch.json', 'w'), indent=1)
        for f in fail:
            say('FAIL', f)
        die(f'{args.out} NOT written ({tmp} kept for a look)')
    os.replace(tmp, args.out)
    json.dump(rep, open(args.out + '.patch.json', 'w'), indent=1)
    say(f'ok packets outside the ranges byte-identical {same_pk}/{out_pk}; decoded {decoded}; audio identical to the master: {audio_same}')
    say(f'ok {m["frames"]} frames, {n["vdur"]:.3f} s, same as the master; size {os.path.getsize(args.out) / 2 ** 20:.0f} MB vs {os.path.getsize(args.master) / 2 ** 20:.0f} MB')
    say(f'done {args.out} in {time.time() - t_start:.0f} s (render {t_render:.0f}, splice {t_splice:.1f}, verify {t_verify:.0f})')
    if not args.keep:
        shutil.rmtree(work, ignore_errors=True)


def decode_full(old, new, inside, m, fail):
    with ThreadPoolExecutor(2) as ex:
        fo, fn = ex.submit(hashes, old, '0:v', True), ex.submit(hashes, new, '0:v', True)
        do, rc1, e1 = fo.result()
        dn, rc2, e2 = fn.result()
    if rc2 != 0 or e2:
        fail.append(f'decoder complaints on the spliced file: {e2[:300]}')
    if len(dn) != m['frames']:
        fail.append(f'decoded {len(dn)} frames, expected {m["frames"]}')
    # framecrc lines come in presentation order: (dts=pts, pts, dur, size, crc), in the raw encoder's 1/30 s ticks
    same = sum(1 for i in range(min(len(do), len(dn))) if not inside[i] and do[i] == dn[i])
    out = sum(1 for x in inside if not x)
    if same != out:
        first = next(i for i in range(min(len(do), len(dn))) if not inside[i] and do[i] != dn[i])
        fail.append(f'{out - same} decoded frames outside the ranges differ from the master (first at {first})')
    return f'all {len(dn)} frames, pixel-identical outside {same}/{out}'


def decode_around(old, new, pl, m, fail):
    """Decode 2 s either side of every splice, from the keyframe before, and compare the frames outside the ranges."""
    fps = float(m['fps'])
    n, same, total = 0, 0, 0
    for a, b in pl:
        for cut in (a, b):
            if cut in (0, m['frames']):
                continue
            s, e = max(0, cut - 60), min(m['frames'], cut + 60)
            # start from the keyframe at or before the window, so the old side's references exist
            ka = max(k for k in m['keys'] if k <= s)
            rows = []
            for f in (old, new):
                r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-ss', f'{max(0, ka - 0.4) / fps:.6f}', '-i', f, '-map', '0:v', '-frames:v', str(e - ka), '-f', 'framecrc', '-'],
                                   stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                if f is new and r.stderr.strip():
                    fail.append(f'decoder complaints around frame {cut}: {r.stderr.strip()[:300]}')
                rows.append([l.split(',')[1:] for l in r.stdout.splitlines() if l and not l.startswith('#')])
            for i, (ro, rn) in enumerate(zip(*rows)):
                f = ka + i
                if not any(x <= f < y for x, y in pl):
                    total += 1
                    same += ro == rn
            n += len(rows[1])
    if same != total:
        fail.append(f'{total - same} decoded frames next to a splice differ from the master')
    return f'{n} frames around the splices, pixel-identical outside {same}/{total}'


if __name__ == '__main__':
    main()
