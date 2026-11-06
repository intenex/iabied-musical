#!/usr/bin/env python3
"""Package a patched master at a new rev by re-encoding only the HLS segments it touches.

A full pack (render/hls.sh) re-encodes the whole film at three rungs, and a new encode means every segment's bytes are
new, so Cloudflare re-uploads the whole film (about 800 MB a film, an hour on this Mac's ~250 KB/s up). But the ladder
has a fixed GOP of 4 s, so every segment is independent: the segments outside the patch stay byte-for-byte the old rev's
(same bytes = nothing to upload), and only the ones overlapping the patch are re-encoded.

  python3 tools/mvqa/hlspatch.py --old <site>/<id>/rN --new <site>/<id>/rM --l <landscape.mp4> --p <portrait.mp4> \
      [--hls render/hls.sh] [--work DIR] [--report FILE]

Each master's <master>.patch.json (written by patchfilm.py) says which frames changed. A master without one is the old
rev's master as it was, and that aspect is cloned whole. The old rev must have been packaged from the patch's base master;
the caller checks that (repack.sh reads packs.tsv).

For a touched segment: the new master's frames go through a copy of render/hls.sh itself (so the ladder, the colour path and
every encoder setting stay the one source of truth), with the rung's target bitrate set a little over what the old encode spent on those seconds so
the quality matches, and one extra segment in front so the rate control is warm by the first kept frame. The new video track
and the old segment's untouched audio track are then assembled into a segment with the old segment's timing.

Exit 0 = the new rev is proven: same parameter sets (else the ladder changed: exit 3, do a full pack), packets outside the
touched segments byte-identical, every audio packet byte-identical, uniform timestamps, a clean decode across every seam, and
quality in the touched segments within 1 dB of the old rev's. Any failure leaves no new rev and exits non-zero, so the
caller falls back to a full pack. --work and --report must be outside the site, or they'd be deployed: the defaults are in
out/.hlspatch next to the system's scratch, keyed by the process.
"""
import argparse, glob, json, os, re, shutil, struct, subprocess, sys, tempfile, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FPS = 30
QUALITY_DROP_DB = 1.0
BUMPS = (1.2, 1.7)  # tries at this many times the old encode's bitrate for those seconds


def say(*a):
    print(time.strftime('%H:%M:%S', time.gmtime()), *a, flush=True)


class Fallback(Exception):
    """A reason this rev needs a full pack instead."""


def sh(cmd, **kw):
    return subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, text=True, **kw)


# ---- fMP4 boxes
def boxes(b, o=0, e=None):
    e = len(b) if e is None else e
    while o < e:
        s, t = struct.unpack('>I4s', b[o:o + 8])
        h = 8
        if s == 1:
            s = struct.unpack('>Q', b[o + 8:o + 16])[0]
            h = 16
        if s < h:
            raise Fallback(f'bad box at {o}')
        yield t.decode('latin1'), o, h, s
        o += s


def box(b, name, o=0, e=None):
    for t, bo, h, s in boxes(b, o, e):
        if t == name:
            return bo, h, s
    raise Fallback(f'no {name} box')


class Seg:
    """A media segment: styp, two sidx, one moof with a video and an audio traf, one mdat."""

    def __init__(self, data):
        self.b = data
        tops = list(boxes(data))
        names = [t for t, *_ in tops]
        if names.count('moof') != 1 or names.count('mdat') != 1 or names.index('moof') > names.index('mdat'):
            raise Fallback(f'a segment with boxes {names}: not the shape this tool knows')
        self.tops = tops
        _, self.mo, mh, ms = next(x for x in tops if x[0] == 'moof')
        _, self.do, dh, ds = next(x for x in tops if x[0] == 'mdat')
        self.mfhd = None
        self.trafs = {}
        for t, bo, h, s in boxes(data, self.mo + mh, self.mo + ms):
            if t == 'mfhd':
                self.mfhd = data[bo:bo + s]
            elif t == 'traf':
                self.trafs[self._track(bo, h, s)] = (bo, h, s)
        if set(self.trafs) != {1, 2}:
            raise Fallback(f'tracks {set(self.trafs)}: expected video 1 and audio 2')

    def _track(self, bo, h, s):
        to, th, _ = box(self.b, 'tfhd', bo + h, bo + s)
        return struct.unpack('>I', self.b[to + th + 4:to + th + 8])[0]

    def trun(self, track):
        bo, h, s = self.trafs[track]
        to, th, ts = box(self.b, 'trun', bo + h, bo + s)
        ver_flags = struct.unpack('>I', self.b[to + th:to + th + 4])[0]
        flags = ver_flags & 0xffffff
        n = struct.unpack('>I', self.b[to + th + 4:to + th + 8])[0]
        p = to + th + 8
        data_offset = None
        if flags & 1:
            data_offset = struct.unpack('>i', self.b[p:p + 4])[0]
            p += 4
        if flags & 4:
            p += 4
        if not flags & 0x200:
            raise Fallback('a trun without sample sizes')
        step = 4 * (bool(flags & 0x100) + bool(flags & 0x200) + bool(flags & 0x400) + bool(flags & 0x800))
        size_at = 4 * bool(flags & 0x100)
        total = sum(struct.unpack('>I', self.b[q + size_at:q + size_at + 4])[0] for q in range(p, p + n * step, step))
        return dict(off=to, head=th, flags=flags, samples=n, data_offset=data_offset, bytes=total)

    def tfdt(self, track):
        bo, h, s = self.trafs[track]
        to, th, _ = box(self.b, 'tfdt', bo + h, bo + s)
        v = self.b[to + th]
        return struct.unpack('>Q', self.b[to + th + 4:to + th + 12])[0] if v == 1 else struct.unpack('>I', self.b[to + th + 4:to + th + 8])[0]

    def track_data(self, track):
        t = self.trun(track)
        if t['data_offset'] is None:
            raise Fallback('a trun without a data offset')
        start = self.mo + t['data_offset']
        return self.b[start:start + t['bytes']]

    def traf_bytes(self, track):
        bo, _, s = self.trafs[track]
        return bytearray(self.b[bo:bo + s]), bo


def set_tfdt(traf, value):
    """A traf (a bytearray with its own box header) with its tfdt set to value."""
    to, th, _ = box(bytes(traf), 'tfdt', 8)
    v = traf[to + th]
    if v == 1:
        traf[to + th + 4:to + th + 12] = struct.pack('>Q', value)
    else:
        if value >= 2 ** 32:
            raise Fallback('tfdt overflow')
        traf[to + th + 4:to + th + 8] = struct.pack('>I', value)


def set_data_offset(traf, value):
    to, th, _ = box(bytes(traf), 'trun', 8)
    flags = struct.unpack('>I', traf[to + th:to + th + 4])[0] & 0xffffff
    if not flags & 1:
        raise Fallback('a trun without a data offset')
    traf[to + th + 8:to + th + 12] = struct.pack('>i', value)


def assemble(old, new):
    """A new segment: the old one's styp, sidx, mfhd and audio track, the new one's video track at the old one's time."""
    tv, _ = new.traf_bytes(1)
    ta, _ = old.traf_bytes(2)
    set_tfdt(tv, old.tfdt(1))
    vd, ad = new.track_data(1), old.track_data(2)
    moof_size = 8 + len(old.mfhd) + len(tv) + len(ta)
    # default-base-is-moof: the data offsets count from the moof's first byte, and the mdat's 8-byte header follows the moof
    set_data_offset(tv, moof_size + 8)
    set_data_offset(ta, moof_size + 8 + len(vd))
    moof = struct.pack('>I4s', moof_size, b'moof') + old.mfhd + bytes(tv) + bytes(ta)
    mdat = struct.pack('>I4s', 8 + len(vd) + len(ad), b'mdat') + vd + ad
    head = bytearray()
    for t, bo, _, s in old.tops:
        if t in ('moof', 'mdat'):
            continue
        piece = bytearray(old.b[bo:bo + s])
        if t == 'sidx':
            # version 1: the one reference's size is at the end, 12 bytes before the box's end
            if piece[8] != 1 or struct.unpack('>H', piece[38:40])[0] != 1:
                raise Fallback('a sidx this tool does not know')
            piece[40:44] = struct.pack('>I', len(moof) + len(mdat))
        head += piece
    return bytes(head) + moof + mdat


# ---- the rev's shape
def rungs(aspect_dir):
    return re.findall(r'^(\S+)/index\.m3u8$', open(os.path.join(aspect_dir, 'master.m3u8')).read(), re.M)


def playlist(path):
    txt = open(path).read()
    durs = [float(x) for x in re.findall(r'#EXTINF:([0-9.]+),', txt)]
    names = re.findall(r'^(seg_\d+\.m4s)$', txt, re.M)
    if len(durs) != len(names) or not names:
        raise Fallback(f'cannot read {path}')
    return durs, names


def avcc_of(init):
    """The video track's avcC box: the SPS and PPS a decoder gets from the rung's init file, which must fit the new segments too."""
    b = open(init, 'rb').read()
    i = b.find(b'avcC')
    if i < 4:
        raise Fallback(f'no avcC in {init}')
    size = struct.unpack('>I', b[i - 4:i])[0]
    return b[i - 4:i - 4 + size]


def run_hls_copy(hls_src, rates, master, start, seconds, aspect, out_dir, work):
    """Run a copy of render/hls.sh on one aspect and a stretch of its master, with each rung's target bitrate set to
    rates[k] (kbit/s). Its ffmpeg reads the master itself, so the pixels take the same path as in a full pack."""
    s = open(hls_src).read()
    if s.count('-i "$src"') != 1:
        raise Fallback('render/hls.sh has no single -i "$src": its shape changed')
    # (just before the frame: a master's seam step puts a frame's time a hair before its nominal time)
    s = s.replace('-i "$src"', f'-ss {max(0, start - 0.4 / FPS):.6f} -t {seconds:.6f} -i "$src"')
    for k, r in enumerate(rates):
        s, n = re.subn(rf'(-b:v:{k}\s+)\d+k', rf'\g<1>{r}k', s)
        if n != 1:
            raise Fallback(f'render/hls.sh has no single -b:v:{k}: its shape changed')
    script = os.path.join(work, 'hls-copy.sh')
    open(script, 'w').write(s)
    args = [master, '-'] if aspect == 'landscape' else ['-', master]
    r = subprocess.run(['bash', script, *args, out_dir], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    if r.returncode != 0:
        raise Fallback(f'the hls.sh copy failed: {r.stderr[-300:]}')


def video_bytes(rung_dir, names):
    return sum(Seg(open(os.path.join(rung_dir, n), 'rb').read()).trun(1)['bytes'] for n in names)


def hash_rows(playlist_path, stream):
    r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-allowed_extensions', 'ALL', '-i', playlist_path, '-map', stream, '-c', 'copy', '-f', 'framemd5', '-'],
                       capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return [tuple(x.strip() for x in l.split(',')[1:6]) for l in r.stdout.splitlines() if l and not l.startswith('#')], r.stderr.strip()


def psnr(a, b_scaled, start, frames, wh):
    """Mean luma PSNR of a playlist's frames against a master, scaled as hls.sh scales it."""
    t = f'{max(0, start - 0.4) / FPS:.6f}'
    r = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-allowed_extensions', 'ALL', '-ss', t, '-i', a, '-ss', t, '-i', b_scaled, '-frames:v', str(frames),
                        '-lavfi', f'[1:v]scale={wh[0]}:{wh[1]}:flags=lanczos,format=yuv420p[m];[0:v]format=yuv420p[n];[n][m]psnr', '-f', 'null', '-'],
                       capture_output=True, text=True, stdin=subprocess.DEVNULL)
    m = re.search(r'PSNR y:([0-9.]+|inf)', r.stderr)
    return float(m[1]) if m and m[1] != 'inf' else (99.0 if m else 0.0)


def patch_aspect(old_dir, new_dir, master, aspect, hls_src, work, report):
    pj = master + '.patch.json'
    if not os.path.exists(pj):
        clone_tree(old_dir, new_dir)
        say(f'ok {aspect}: unchanged, cloned from the old rev')
        report[aspect] = dict(unchanged=True)
        return
    plan = json.load(open(pj))
    frames_total = plan['frames']
    names = rungs(old_dir)
    # the ladder in hls.sh against the old rev's, before any encoding
    ladder = ['v' + n for n in re.findall(r'name:(\d+)', open(hls_src).read())]
    if ladder and ladder != names:
        raise Fallback(f'the ladder changed: render/hls.sh has rungs {ladder}, the old rev {names}')
    durs, segs = playlist(os.path.join(old_dir, names[0], 'index.m3u8'))
    if any(abs(d - 4) > 1e-6 for d in durs[:-1]):
        raise Fallback(f'{aspect}: the old rev\'s segments are not all 4 s')
    G = 4 * FPS
    if len(segs) != -(-frames_total // G):
        raise Fallback(f'{aspect}: {len(segs)} segments for {frames_total} frames')
    touched = set()
    for p in plan['plan']:
        a, b = p['frames']
        touched.update(range(a // G, (b - 1) // G + 1))
    if len(touched) > 0.6 * len(segs):
        raise Fallback(f'{aspect}: {len(touched)} of {len(segs)} segments touched: a full pack is as cheap')
    spans = []
    for s in sorted(touched):
        if spans and s == spans[-1][1] + 1:
            spans[-1][1] = s
        else:
            spans.append([s, s])
    say(f'{aspect}: {len(touched)} of {len(segs)} segments to re-encode at {len(names)} rungs, in {len(spans)} spans')
    clone_tree(old_dir, new_dir)
    rep = dict(segments=len(segs), touched=sorted(touched), spans=spans, rungs={})
    plan_master = plan['master']
    quality = {name: [] for name in names}
    for sp in spans:
        s0, s1 = sp
        pre = 1 if s0 > 0 else 0  # one segment in front: the rate control warms up on it, and it is thrown away
        f0 = (s0 - pre) * G
        f1 = min(frames_total, (s1 + 1) * G)
        tag = f'{aspect}_{s0:03d}'
        spent = []
        for name in names:
            spent.append(video_bytes(os.path.join(old_dir, name), segs[s0 - pre:s1 + 1]) * 8 / 1000 / ((f1 - f0) / FPS))
        # A short one-pass encode spends less well than a whole film's: a little over what the old encode spent matches its
        # quality. (Bits here cost nothing: it's a few seconds of film.)
        for bump in BUMPS:
            rates = [max(100, int(x * bump)) for x in spent]
            out = os.path.join(work, 'x', tag)  # (hls.sh writes a _headers two levels above its folder: that lands in work/)
            shutil.rmtree(out, ignore_errors=True)
            t0 = time.time()
            run_hls_copy(hls_src, rates, master, f0 / FPS, (f1 - f0) / FPS, aspect, out, work)
            say(f'ok {aspect} span {s0}..{s1}: encoded {(f1 - f0)} frames at {rates} kbit/s in {time.time() - t0:.0f} s')
            made_dir = os.path.join(out, aspect)
            if rungs(made_dir) != names:
                raise Fallback(f'the ladder changed: a fresh pack has rungs {rungs(made_dir)}, the old rev {names}')
            for name in names:
                nd = os.path.join(made_dir, name)
                if not os.path.isdir(nd):
                    raise Fallback(f'the ladder changed: no rung {name} in a fresh pack')
                # each rung's init is its own (init_0.mp4, init_1.mp4, ...)
                init_new, init_old = (glob.glob(os.path.join(d, 'init_*.mp4')) for d in (nd, os.path.join(old_dir, name)))
                if len(init_new) != 1 or len(init_old) != 1 or avcc_of(init_new[0]) != avcc_of(init_old[0]):
                    raise Fallback(f'{aspect} {name}: the SPS/PPS differ from the old rev\'s (the ladder or the encoder changed)')
                _, made = playlist(os.path.join(nd, 'index.m3u8'))
                want = s1 - s0 + 1 + pre
                if len(made) != want:
                    raise Fallback(f'{aspect} {name}: a span of {want} segments came out as {len(made)}')
                for k in range(s0, s1 + 1):
                    old = Seg(open(os.path.join(old_dir, name, segs[k]), 'rb').read())
                    new = Seg(open(os.path.join(nd, made[k - s0 + pre]), 'rb').read())
                    if new.trun(1)['samples'] != old.trun(1)['samples']:
                        raise Fallback(f'{aspect} {name} seg {k}: {new.trun(1)["samples"]} video samples, the old one has {old.trun(1)["samples"]}')
                    # clones share blocks with the old rev: replace the file, never write through it
                    dst = os.path.join(new_dir, name, segs[k])
                    tmp = dst + '.tmp'
                    open(tmp, 'wb').write(assemble(old, new))
                    os.replace(tmp, dst)
            shutil.rmtree(out, ignore_errors=True)
            # the quality in the span, against the master, beside what the old rev had
            worst, rows = 0.0, {}
            for name in names:
                wh = [int(x) for x in re.search(r'RESOLUTION=(\d+)x(\d+)[^\n]*\n' + re.escape(name) + '/', open(os.path.join(old_dir, 'master.m3u8')).read()).groups()]
                g0, frames = s0 * G, min(frames_total, (s1 + 1) * G) - s0 * G
                p_new = psnr(os.path.join(new_dir, name, 'index.m3u8'), master, g0, frames, wh)
                p_old = psnr(os.path.join(old_dir, name, 'index.m3u8'), plan_master, g0, frames, wh) if os.path.exists(plan_master) else p_new
                rows[name] = dict(span=[s0, s1], psnr_new=p_new, psnr_old=p_old, bump=bump)
                worst = max(worst, p_old - p_new)
            if worst <= QUALITY_DROP_DB:
                break
            say(f'note {aspect} span {s0}..{s1}: {worst:.2f} dB under the old rev at {bump}x its bitrate')
        else:
            raise Fallback(f'{aspect} span {s0}..{s1}: still {worst:.2f} dB under the old rev at {BUMPS[-1]}x its bitrate')
        for name in names:
            quality[name].append(rows[name])
    # proofs, per rung
    for name in names:
        rep['rungs'][name] = verify_rung(old_dir, new_dir, name, segs, touched, spans, G, aspect, quality[name])
    report[aspect] = rep


def verify_rung(old_dir, new_dir, name, segs, touched, spans, G, aspect, quality):
    op, np_ = [os.path.join(d, name, 'index.m3u8') for d in (old_dir, new_dir)]
    ov, _ = hash_rows(op, '0:v')
    nv, e1 = hash_rows(np_, '0:v')
    oa, _ = hash_rows(op, '0:a')
    na, e2 = hash_rows(np_, '0:a')
    if e1 or e2:
        raise Fallback(f'{name}: demuxer complaints: {(e1 or e2)[:300]}')
    if len(ov) != len(nv):
        raise Fallback(f'{name}: {len(nv)} video packets, the old rev has {len(ov)}')
    if oa != na:
        raise Fallback(f'{name}: the audio packets changed')
    tick = int(ov[1][0]) - int(ov[0][0])
    # decode times uniform, display times uniform once sorted, and the old bytes outside the touched segments
    # (under a millisecond is allowed: a few masters have a small step at a worker's seam, and a rev keeps it)
    if any(abs(int(nv[i][0]) - int(nv[i - 1][0]) - tick) > 16 for i in range(1, len(nv))):
        raise Fallback(f'{name}: a decode-time step')
    pts = sorted(int(r[1]) for r in nv)
    if any(abs(pts[i] - pts[i - 1] - tick) > 16 for i in range(1, len(pts))) or pts[0] != min(int(r[1]) for r in ov):
        raise Fallback(f'{name}: a display-time step')
    same = sum(1 for i, (a, b) in enumerate(zip(ov, nv)) if i // G not in touched and a == b)
    out = sum(1 for i in range(len(ov)) if i // G not in touched)
    if same != out:
        raise Fallback(f'{name}: {out - same} packets outside the touched segments changed')
    # a clean decode through each span and its neighbours
    for s0, s1 in spans:
        start = max(0, (s0 - 1) * G)
        n = (s1 - s0 + 3) * G
        r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-allowed_extensions', 'ALL', '-ss', f'{max(0, start - 0.4) / FPS:.6f}', '-i', np_, '-map', '0:v', '-frames:v', str(n), '-f', 'null', '-'],
                           capture_output=True, text=True, stdin=subprocess.DEVNULL)
        if r.returncode or r.stderr.strip():
            raise Fallback(f'{name}: decoder complaints around segment {s0}: {r.stderr[:300]}')
    size = lambda d: sum(os.path.getsize(os.path.join(d, name, s)) for s in (segs[k] for k in touched))
    say(f'ok {aspect} {name}: packets outside {same}/{out} identical, audio {len(na)}/{len(oa)} identical, quality {[(round(q["psnr_old"], 2), round(q["psnr_new"], 2)) for q in quality]}')
    return dict(packets_identical_outside=f'{same}/{out}', audio_identical=f'{len(na)}/{len(oa)}', quality=quality, new_bytes=size(new_dir), old_bytes=size(old_dir))


def clone_tree(src, dst):
    """An APFS clone of a folder: instant, and the same blocks on disk."""
    os.makedirs(os.path.dirname(dst.rstrip('/')), exist_ok=True)
    r = subprocess.run(['cp', '-cR', src, dst], capture_output=True, text=True)
    if r.returncode:
        raise Fallback(f'clone failed: {r.stderr[:200]}')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--old', required=True)
    ap.add_argument('--new', required=True)
    ap.add_argument('--l', required=True, help='the landscape master (a .patch.json beside it says what changed)')
    ap.add_argument('--p', required=True, help='the portrait master')
    ap.add_argument('--hls', default=os.path.join(ROOT, 'render/hls.sh'))
    ap.add_argument('--work')
    ap.add_argument('--report')
    args = ap.parse_args()
    new = args.new.rstrip('/')
    tmp = new + '.tmp'
    t0 = time.time()
    scratch = os.path.join(ROOT, 'out', '.hlspatch')
    os.makedirs(scratch, exist_ok=True)
    work = args.work or tempfile.mkdtemp(prefix='w', dir=scratch)
    os.makedirs(work, exist_ok=True)
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    report = dict(old=args.old, new=new)
    try:
        for aspect, m in (('landscape', args.l), ('portrait', args.p)):
            if m == '-':  # an old rev without this aspect (a test)
                continue
            patch_aspect(os.path.join(args.old, aspect), os.path.join(tmp, aspect), os.path.abspath(m), aspect, args.hls, work, report)
    except (Fallback, subprocess.CalledProcessError) as e:
        msg = e.stderr[-300:] if isinstance(e, subprocess.CalledProcessError) else str(e)
        say(f'FALLBACK {msg}')
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.rmtree(work, ignore_errors=True)
        sys.exit(3)
    shutil.rmtree(new, ignore_errors=True)
    os.replace(tmp, new)
    shutil.rmtree(work, ignore_errors=True)
    report['seconds'] = round(time.time() - t0)
    new_bytes = sum(r.get('new_bytes', 0) for a in ('landscape', 'portrait') for r in report.get(a, {}).get('rungs', {}).values())
    report['to_upload_mb'] = round(new_bytes / 2 ** 20, 1)
    json.dump(report, open(args.report or os.path.join(scratch, os.path.basename(os.path.dirname(new)) + '-' + os.path.basename(new) + '.json'), 'w'), indent=1)
    say(f'done {new} in {report["seconds"]} s: about {report["to_upload_mb"]} MB to upload')


if __name__ == '__main__':
    main()
