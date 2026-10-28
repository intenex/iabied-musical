/**
 * Stills from a film at given times, for the analogy's rows (SongNote.analogy[].at). Nothing is rendered: the films
 * site (CORS open) streams each film as 4-second fMP4 segments, so a still costs one segment of the smallest cut
 * (about 650 KB at 854x480): fetch the variant playlist, the init segment and the one segment holding the moment,
 * play that from a blob, draw the frame, keep a JPEG. One <video> at a time; a still that can't be made in a few
 * seconds is simply left out (the row reads fine without it).
 */

type Variant = { base: string; init: string; segs: { uri: string; t0: number; t1: number }[] };

const variants = new Map<string, Promise<Variant | null>>();
const stills = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

const text = (u: string) => fetch(u).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${u}: ${r.status}`))));
const bytes = (u: string) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${u}: ${r.status}`))));

/** the smallest cut's playlist: its init segment and every segment's time span */
function variant(master: string): Promise<Variant | null> {
  let p = variants.get(master);
  if (!p) {
    p = (async () => {
      const m = await text(master);
      const opts = [...m.matchAll(/#EXT-X-STREAM-INF:[^\n]*BANDWIDTH=(\d+)[^\n]*\n([^\n#]+)/g)].map((x) => ({ bw: Number(x[1]), uri: x[2].trim() }));
      const pick = opts.sort((a, b) => a.bw - b.bw)[0];
      if (!pick) return null;
      const url = new URL(pick.uri, master).href;
      const pl = await text(url);
      const init = /#EXT-X-MAP:URI="([^"]+)"/.exec(pl)?.[1];
      if (!init) return null;
      const segs: Variant['segs'] = [];
      let t = 0;
      for (const x of pl.matchAll(/#EXTINF:([\d.]+)[^\n]*\n([^\n#]+)/g)) {
        const d = Number(x[1]);
        segs.push({ uri: x[2].trim(), t0: t, t1: t + d });
        t += d;
      }
      return { base: url, init, segs };
    })().catch(() => null);
    variants.set(master, p);
  }
  return p;
}

const once = (el: EventTarget, ev: string, ms: number) =>
  new Promise<void>((res, rej) => {
    const tm = setTimeout(() => rej(new Error(`${ev} timed out`)), ms);
    el.addEventListener(ev, () => { clearTimeout(tm); res(); }, { once: true });
  });

async function grab(master: string, t: number): Promise<string | null> {
  const v = await variant(master);
  const seg = v?.segs.find((s) => t >= s.t0 && t < s.t1) ?? v?.segs[v.segs.length - 1];
  if (!v || !seg) return null;
  const [init, media] = await Promise.all([bytes(new URL(v.init, v.base).href), bytes(new URL(seg.uri, v.base).href)]);
  const src = URL.createObjectURL(new Blob([init, media], { type: 'video/mp4' }));
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    video.src = src;
    await once(video, 'loadedmetadata', 6000);
    // the segment keeps the film's own timestamps in some browsers (its media starts mid-timeline, so there is no
    // frame at zero: seek before waiting for data), and starts at zero in others
    const local = Number.isFinite(video.duration) && video.duration < seg.t1 - seg.t0 + 0.75;
    const at = Math.max(local ? 0 : seg.t0, Math.min(local ? t - seg.t0 : t, video.duration - 0.05));
    const seeked = once(video, 'seeked', 6000);
    video.currentTime = at;
    await seeked;
    if (video.readyState < 2) await once(video, 'loadeddata', 3000);
    const w = 640, h = Math.round((640 * (video.videoHeight || 480)) / (video.videoWidth || 854));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(video, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.84));
    return blob ? URL.createObjectURL(blob) : null;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(src);
  }
}

/** a JPEG (object URL) of the film `master` (a landscape master.m3u8) at time t, or null; made one at a time */
export function filmStill(master: string, t: number): Promise<string | null> {
  const key = `${master}@${t.toFixed(2)}`;
  let p = stills.get(key);
  if (!p) {
    p = queue.then(() => grab(master, t)).catch(() => null);
    queue = p;
    stills.set(key, p);
  }
  return p;
}
