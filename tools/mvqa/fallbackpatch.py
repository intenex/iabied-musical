#!/usr/bin/env python3
"""Patch a 720p fallback MP4 instead of re-encoding the whole film (two passes of a whole film at -preset slow).
  python3 tools/mvqa/fallbackpatch.py --old public/films/<id>-720p.mp4 --master <patched master> --scale 1280:720 --out <new.mp4>
The patched master's .patch.json says which frames changed. Those frames, rounded out to the old fallback's keyframes, are
encoded with the same two-pass settings as releasesome.sh (at the bitrate the old file spent on those seconds) and spliced in
with -c copy; the audio is copied. Same proofs as patchfilm.py: frame count, duration, uniform timestamps, the same parameter
sets, packets outside byte-identical, a clean decode across every splice. Exit 3 = do a full encode instead. A fallback
encoded before this tool has its own pic_init_qp (two-pass x264 picks one per file), so its first patch is a full encode; repack.sh
now encodes them stitchable, so later ones splice."""
import argparse, json, os, shutil, subprocess, sys, tempfile, time

sys.path.insert(0, os.path.dirname(__file__))
import patchfilm as pf  # probe, extradata, plan, hashes, decode_around


def fallback(msg):
    print(time.strftime('%H:%M:%S', time.gmtime()), 'FALLBACK', msg, flush=True)
    sys.exit(3)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--old', required=True)
    ap.add_argument('--master', required=True)
    ap.add_argument('--scale', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    args.old, args.master, args.out = map(os.path.abspath, (args.old, args.master, args.out))
    t0 = time.time()
    plan_j = json.load(open(args.master + '.patch.json'))
    m = pf.probe(args.old)
    fps = float(m['fps'])
    if m['frames'] != plan_j['frames']:
        fallback(f'the old fallback has {m["frames"]} frames, the master {plan_j["frames"]}')
    if any(m['packets'][i][1] - m['packets'][i - 1][1] != m['tick'] for i in range(1, m['frames'])):
        fallback('the old fallback has a timestamp step')
    if any(m['packets'][k][0] != m['packets'][0][0] + k * m['tick'] for k in m['keys']):
        fallback('a keyframe of the old fallback is not at its decode position')
    secs = [tuple(p['seconds']) for p in plan_j['plan']]
    pl = pf.plan(secs, m, 1.0)
    if sum(b - a for a, b in pl) > 0.6 * m['frames']:
        fallback('over 60% of the film touched')
    work = tempfile.mkdtemp(prefix='fbpatch', dir=os.path.dirname(os.path.abspath(args.out)))
    try:
        ex_old = pf.extradata(args.old)
        sizes = [int(l) for l in pf.sh(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=size', '-of', 'csv=p=0', args.old]).stdout.split()]
        rendered = {}
        for a, b in pl:
            f = os.path.join(work, f'new_{a}.mp4')
            kbit = max(100, int(sum(sizes[a:b]) * 8 / 1000 / ((b - a) / fps)))
            common = ['-ss', f'{a / fps:.6f}', '-i', args.master, '-frames:v', str(b - a), '-map', '0:v:0', '-vf', f'scale={args.scale}', '-sws_flags', 'lanczos',
                      '-c:v', 'libx264', '-preset', 'slow', '-x264-params', 'stitchable=1', '-b:v', f'{kbit}k', '-passlogfile', os.path.join(work, f'pass{a}'), '-an']
            pf.sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', *common, '-pass', '1', '-f', 'mp4', '/dev/null'], cwd=work)
            pf.sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', *common, '-maxrate', '2500k', '-bufsize', '5000k', '-pass', '2', f], cwd=work)
            if pf.probe(f)['frames'] != b - a:
                fallback(f'the span {a}..{b} came out with the wrong frame count')
            if pf.extradata(f) != ex_old:
                fallback('the parameter sets differ from the old fallback\'s')
            rendered[(a, b)] = f
        pieces = os.path.join(work, 'pieces')
        os.makedirs(pieces)
        cuts = sorted({k for r in pl for k in r if 0 < k < m['frames']})
        if cuts:
            pf.sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', args.old, '-map', '0:v:0', '-c', 'copy', '-f', 'segment', '-segment_frames', ','.join(map(str, cuts)),
                   '-reset_timestamps', '1', '-segment_format', 'mp4', os.path.join(pieces, 'old%03d.mp4')])
        edges = [0] + cuts + [m['frames']]
        lst = os.path.join(work, 'list.txt')
        with open(lst, 'w') as fh:
            fh.write('ffconcat version 1.0\n')
            for i, (a, b) in enumerate(zip(edges, edges[1:])):
                f = rendered.get((a, b)) or (os.path.join(pieces, f'old{i:03d}.mp4') if cuts else args.old)
                fh.write(f"file '{f}'\nduration {pf.span_seconds(m, a, b):.6f}\n")
        tmp = args.out + '.tmp.mp4'
        pf.sh(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-auto_convert', '0', '-safe', '0', '-i', lst, '-i', args.old, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', tmp])
        fail = []
        n = pf.probe(tmp)
        if n['frames'] != m['frames'] or abs(n['vdur'] - m['vdur']) > 1e-6:
            fail.append(f'{n["frames"]} frames {n["vdur"]} s vs {m["frames"]} {m["vdur"]}')
        if pf.extradata(tmp) != ex_old:
            fail.append('parameter sets')
        inside = [any(a <= i < b for a, b in pl) for i in range(m['frames'])]
        po, _, _ = pf.hashes(args.old, '0:v')
        pn, _, _ = pf.hashes(tmp, '0:v')
        if len(po) != len(pn) or any(not inside[i] and po[i] != pn[i] for i in range(len(po))):
            fail.append('packets outside the patch differ')
        if any(int(pn[i][0]) - int(pn[i - 1][0]) != m['tick'] for i in range(1, len(pn))):
            fail.append('a decode-time step')
        ao, _, _ = pf.hashes(args.old, '0:a')
        an, _, _ = pf.hashes(tmp, '0:a')
        if ao != an:
            fail.append('the audio changed')
        decoded = pf.decode_around(args.old, tmp, pl, m, fail)
        if fail:
            fallback('; '.join(fail))
        os.replace(tmp, args.out)
        print(time.strftime('%H:%M:%S', time.gmtime()), f'ok {os.path.basename(args.out)}: {sum(b - a for a, b in pl)} of {m["frames"]} frames re-encoded in {time.time() - t0:.0f} s; {decoded}', flush=True)
    except subprocess.CalledProcessError as e:
        fallback(str(e.stderr)[-300:])
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == '__main__':
    main()
