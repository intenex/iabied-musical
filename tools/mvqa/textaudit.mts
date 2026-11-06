// TEXT AUDIT: every word on screen in a Cinema film, the whole film, both aspects. Finds what the eye keeps finding and
// the other tools miss: words over words, words across borders and map lines, things off centre, words nobody can read,
// words cut by an object or the frame, labels with nothing on them. The user's sweep 8 notes; docs/progress/mv/sweep8/probe.md.
//
//   npx tsx tools/mvqa/textaudit.mts --base http://127.0.0.1:<port> --video try-3d [--aspect landscape,portrait]
//       [--from s --to s] [--step 0.5] [--no-render] [--samples 3] [--crops 30] [--workers 2]
//       [--out <dir>] [--record] [--json]
//   npx tsx tools/mvqa/textaudit.mts --report try-3d        (rewrites the record from saved findings and marks; no browser)
//   npx tsx tools/mvqa/textaudit.mts --recrop 13 --record   (crops for the top groups of saved findings that have none yet)
//
//   --video      ids (try-3d), numbers (13), comma separated, or all
//   --no-render  hooks only (fast; no legibility, no crops): the first look after an edit
//   --from/--to  a range (a builder's check of one shot)
//   --record     the probe's run: docs/progress/mv/sweep8/text/NN.md + out/review/mv8/text/NN/ (crops and findings)
//   default out  out/text-audit/<video>/ under the main checkout; prints the ranked list. Exit 1 if any HIGH remains.
//
// Needs a DEV server (tools/dev/filmtree.sh): it patches Cinema.prototype.frame through /src/cinema/cinema.ts.
//
// What it does. tools/mvqa/textaudit-page.ts is injected before the page's code and hooks every 2D canvas (fillText,
// strokeText, rects, paths incl. Path2D, arcs, clips, drawImage between canvases). Each sample poses the film WITHOUT GL
// (update once + the HUD, ~10-60 ms) and gathers the words: HUD and glow canvases; troika text (world bounds through the
// camera); canvas textures on visible meshes (canvas px -> UV -> triangle -> screen, with raycast occlusion). Samples
// every --step s, then halves the gaps where the words on screen changed (down to 1/8 s). Then real low-sample renders,
// as few as stab every word held over 1 s, measure the contrast from the final pixels.
//
// The findings (kind, what it means, how it's filtered):
//   overlap        two different strings' ink on one canvas (real glyph masks, so a descender's box over the next row
//                  isn't one; a pass of the same word, or a highlight over its own line, isn't), or across surfaces on
//                  screen (a lyric across a label, 3D type across 3D type: per-glyph boxes). `covered` = an opaque HUD
//                  plate sits over the lower words (a label half hidden, not unreadable words)
//   pile           one call site's strings over each other, 4+ at once (a heap of letters): one finding
//   overflow       ink past the ground that holds its centre: rects, rounded rects, arcs, filled or stroked paths
//   line           a stroked line through the middle of the words (the map's border through a nation's name). Rules
//                  parallel to the baseline and hatching (40+ strokes in one style) don't count
//   offcentre      a centred string's optical centre vs its ground (>1.5% of its width, or 4% of the height for a snug
//                  caps word), or vs the frame's axis when it has no ground and sits near it
//   rows           rows of a stack not centred on each other (left-set or right-set stacks don't count)
//   clip-frame     words cut by the frame; clip-region: by a clip; cut-by-object: partly behind something solid in 3D;
//   covered        partly under an opaque shape drawn later on the same canvas (a card or plate over the wording)
//   contrast       WCAG ratio, ink pixels vs the pixels round them (HUD/glow: real masks; 3D/prop: the spread in its box),
//                  under 3:1 (2.2:1 at 72 px+) on words held over 1 s, and the median of up to 3 renders
//   invisible      3D or prop text the hooks say is on screen but with no visible ink (hidden, unlit, or blank)
//   small          under 14 design px (short side 1080) held over 1 s; on props it's one line per film (mostly fine print)
//   buried         words printed on something but a hair under another surface (a stamp under the sheet it lands on)
//   blank          a framed label texture with no text, or an empty string drawn on one
// What it can't see: text inside shaders, images of text (a baked PNG), text whose canvas went through pixel work into a
// new canvas with no getImageData link, a mesh bent by a custom vertex shader (the box is approximate), a texture bound
// through onBeforeCompile uniforms, and instanced props with per-instance UVs. Glyph masks on 3D text are per-glyph boxes.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = fileURLToPath(new URL('../..', import.meta.url));
const { launch } = await import(R + 'render/browser.ts');

const argv = process.argv.slice(2);
const has = (k: string) => argv.includes(`--${k}`);
const opt = (k: string, d = '') => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};

function mainCheckout() {
  try {
    return dirname(execFileSync('git', ['-C', R, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim());
  } catch {
    return R;
  }
}
const MAIN = mainCheckout();

const FILMS: [string, string, string][] = execFileSync('python3', [join(R, 'tools/mvqa/films.py'), '--tsv'], { encoding: 'utf8' })
  .trim()
  .split('\n')
  .map((l) => l.split('\t') as [string, string, string]);
const nnOf = (v: string) => FILMS.find((f) => f[2] === v)?.[0] ?? '00';

const base = opt('base', 'http://127.0.0.1:5421');
const STEP = Number(opt('step', '0.5'));
const SAMPLES = Number(opt('samples', '3'));
const MAXCROPS = Number(opt('crops', '30'));
const WORKERS = Number(opt('workers', '2'));
const NO_RENDER = has('no-render');
const RECORD = has('record') || !!opt('report');

type Box = [number, number, number, number];
interface RawF {
  k: string;
  s: string;
  s2?: string;
  box: Box;
  box2?: Box;
  m: Record<string, any>;
  src?: string;
  src2?: string;
  ly?: boolean;
}
interface Item {
  blur?: number;
  s: string;
  surf: string;
  cid: number;
  box: Box;
  a: number;
  em: number;
  src: string;
  ly: boolean;
  occ?: number;
  off?: number;
  col?: number[] | null;
  align?: string;
}
interface Sample {
  also?: string[];
  t: number;
  items: Item[];
  findings: RawF[];
  sec: string;
  ms: number;
}
export interface Finding {
  id: string;
  video: string;
  aspect: string;
  k: string;
  s: string;
  s2?: string;
  t0: number;
  t1: number;
  dur: number;
  tw: number;
  box: Box;
  box2?: Box;
  m: Record<string, any>;
  src?: string;
  src2?: string;
  ly?: boolean;
  sec?: string;
  score: number;
  sev: 'HIGH' | 'MED' | 'LOW';
  crop?: string;
  /** every time range of this finding (grouped by id and aspect) */
  ranges?: [number, number][];
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const short = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 6);

// ---------------------------------------------------------------- ignore rules
function ignoreRules(video: string) {
  const f = join(R, 'tools/mvqa/textaudit-ignore.json');
  if (!existsSync(f)) return [];
  const j = JSON.parse(readFileSync(f, 'utf8')) as Record<string, string[]>;
  return [...(j['*'] ?? []), ...(j[video] ?? [])].map((r) => new RegExp(r, 'i'));
}

// ---------------------------------------------------------------- scoring
function scoreOf(f: Finding): number {
  // words out of focus aren't being read: half weight (they get their own note in the measure)
  const blur = Number(f.m.blur ?? 0);
  return scoreRaw(f) * (blur > 0.35 ? 0.5 : 1);
}
function scoreRaw(f: Finding): number {
  const m = f.m;
  const durF = clamp(f.dur / 1.0, 0.25, 1);
  const em = Number(m.em ?? m.emPx ?? 30);
  const sizeF = 0.55 + 0.45 * clamp(em / 26, 0, 1);
  switch (f.k) {
    case 'overlap': {
      const a = Math.min(Number(m.a1 ?? 1), Number(m.a2 ?? 1));
      let base = 58 + 28 * clamp(Number(m.ink ?? 0) / 0.25, 0, 1);
      if (m.covered) base = 30;
      if (f.ly && m.surf2 && (m.surf === 'prop' || m.surf2 === 'prop')) base -= 8;
      return base * durF * clamp(a / 0.7, 0.3, 1) * sizeF;
    }
    case 'pile':
      return (52 + Math.min(18, Number(m.strings ?? 0))) * durF * clamp(Number(m.ink ?? 1) / 0.1, 0.4, 1);
    case 'overflow': {
      const over = Number(m.overEm ?? 0);
      const screenPx = Number(m.emPx ?? em) * over;
      return (46 + clamp(screenPx * 2.2, 0, 34)) * durF * sizeF;
    }
    case 'line':
      return m.over ? 20 : (54 + clamp(Number(m.lw ?? 0), 0, 12)) * durF * sizeF;
    case 'offcentre':
      return (m.axis === 'y' ? 30 + clamp(Number(m.offPct ?? 0) * 2.5, 0, 42) : 42 + clamp(Number(m.offPct ?? 0) * 6, 0, 34)) * durF * sizeF;
    case 'rows':
      return (48 + clamp(Number(m.offPct ?? 0) * 7, 0, 30)) * durF * sizeF;
    case 'clip-frame':
      // (a prop or a placard the camera crops is framing; a title or a caption cut by the frame is a mistake)
      return (m.surf === 'prop' || m.surf === '3d' ? 22 + 24 * clamp(Number(m.off ?? 0) * 2, 0, 1) : 38 + 40 * clamp(Number(m.off ?? 0) * 2, 0, 1)) * durF * sizeF;
    case 'clip-region':
      return 28 * durF;
    case 'covered':
      return (24 + 20 * Number(m.hid ?? 0)) * durF * sizeF;
    case 'buried':
      return 50 * durF * sizeF;
    case 'cut-by-object':
      return (30 + 24 * Number(m.hid ?? 0)) * durF * sizeF;
    case 'contrast': {
      const thr = Number(m.thr ?? 3);
      const c = Number(m.c ?? 3);
      const onProp = m.surf === 'prop' || m.surf === '3d';
      // (next to nothing there on a prop: it's far more often hidden, turned away or unlit than washed out)
      if (onProp && c < 1.22) return 34 * sizeF;
      return ((onProp ? 36 : 46) + (thr - c) * 22 + (f.ly ? 8 : 0)) * sizeF;
    }
    case 'invisible':
      return 34 * sizeF;
    case 'small':
      return em < 10 ? 44 : 30;
    case 'small-prop':
      return 14;
    case 'blank':
      return 56 * durF;
    default:
      return 20;
  }
}
const sevOf = (s: number): Finding['sev'] => (s >= 65 ? 'HIGH' : s >= 42 ? 'MED' : 'LOW');

/** one row per finding and aspect, with all its time ranges; the worst instance speaks for it */
function groupById(fs: Finding[]): Finding[] {
  const by = new Map<string, Finding[]>();
  for (const f of fs) by.set(`${f.id}|${f.aspect}`, [...(by.get(`${f.id}|${f.aspect}`) ?? []), f]);
  const out: Finding[] = [];
  for (const list of by.values()) {
    const top = list.reduce((a, b) => (b.score > a.score ? b : a));
    const ranges = list.map((f) => [f.t0, f.t1] as [number, number]).sort((a, b) => a[0] - b[0]);
    const dur = list.reduce((a, f) => a + f.dur, 0);
    out.push({ ...top, ranges, dur, t0: ranges[0][0], t1: ranges[ranges.length - 1][1] });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** after the fact: a big square patch is a paper texture, not a label's ground; words far past a shape only cross it */
function keepFinding(f: Finding) {
  if (f.k === 'overflow') {
    const m = /^fill rect (\d+)x(\d+)$/.exec(f.s2 ?? '');
    if (m && Math.abs(Number(m[1]) - Number(m[2])) <= Number(m[1]) * 0.03) return false;
    if (Number(f.m.overEm ?? 0) > 1.5) return false;
  }
  return true;
}

/** a merged finding's worst instance */
function worseness(k: string, m: Record<string, any>) {
  switch (k) {
    case 'overlap':
      return Number(m.ink ?? 0) * Math.min(Number(m.a1 ?? 1), Number(m.a2 ?? 1));
    case 'overflow':
      return Number(m.overPx ?? 0);
    case 'offcentre':
    case 'rows':
      return Number(m.offPct ?? 0);
    case 'clip-frame':
      return Number(m.off ?? 0);
    case 'cut-by-object':
      return Number(m.hid ?? 0);
    case 'pile':
      return Number(m.pairs ?? 0);
    default:
      return Number(m.a ?? 1);
  }
}

// ---------------------------------------------------------------- merging
function mergeFindings(video: string, aspect: string, samples: Sample[], ignores: RegExp[]): Finding[] {
  const sorted = samples.slice().sort((a, b) => a.t - b.t);
  const dts = sorted.map((s, i) => {
    const prev = sorted[i - 1]?.t ?? s.t;
    const next = sorted[i + 1]?.t ?? s.t;
    return Math.max(0.03, (next - prev) / 2);
  });
  const openBy = new Map<string, { f: Finding; lastI: number; best: number; ties: number }>();
  const done: Finding[] = [];
  const close = (e: { f: Finding }) => {
    e.f.score = scoreOf(e.f);
    e.f.sev = sevOf(e.f.score);
    done.push(e.f);
  };
  const seen = new Set<string>();
  sorted.forEach((s, i) => {
    seen.clear();
    for (const r of s.findings) {
      const sp = [norm(r.s), norm(r.s2 ?? '')];
      // (a pair is the same pair whichever way round)
      if (r.k === 'overlap') sp.sort();
      // (overflow and line: the ground's size can change; keep one finding per string)
      const key = `${r.k}|${r.m.surf ?? ''}|${sp[0]}|${r.k === 'overflow' || r.k === 'line' || r.k === 'offcentre' ? '' : sp[1]}`;
      if (seen.has(key)) {
        const e = openBy.get(key);
        if (e && worseness(r.k, r.m) > e.best) {
          e.best = worseness(r.k, r.m);
          Object.assign(e.f, { m: r.m, box: r.box, box2: r.box2, tw: s.t, s2: r.s2 });
          e.f.m = r.m;
        }
        continue;
      }
      seen.add(key);
      const e = openBy.get(key);
      const w = worseness(r.k, r.m);
      if (e && i - e.lastI <= 2 && s.t - sorted[e.lastI].t < Math.max(0.9, STEP * 1.8)) {
        e.lastI = i;
        e.f.t1 = s.t;
        e.f.dur += dts[i];
        // (the worst moment; on a tie the middle of the range, not the first frame of a shot that may still be opening)
        if (w > e.best + 1e-6 || (w >= e.best - 1e-6 && s.t <= (e.f.t0 + s.t) / 2 + 1e-6) || (w >= e.best * 0.98 && e.ties++ % 2 === 1)) {
          e.best = Math.max(w, e.best);
          e.f.m = r.m;
          e.f.box = r.box;
          e.f.box2 = r.box2;
          e.f.tw = s.t;
          e.f.s2 = r.s2;
        }
      } else {
        if (e) close(e);
        const f: Finding = { id: short(`${video}|${key}`), video, aspect, k: r.k, s: r.s, s2: r.s2, t0: s.t, t1: s.t, dur: dts[i], tw: s.t, box: r.box, box2: r.box2, m: r.m, src: r.src, src2: r.src2, ly: r.ly, sec: s.sec, score: 0, sev: 'LOW' };
        openBy.set(key, { f, lastI: i, best: w, ties: 0 });
      }
    }
  });
  for (const e of openBy.values()) close(e);
  const kept = done.filter((f) => {
    const line = `${f.k}|${f.s}|${f.s2 ?? ''}`;
    if (ignores.some((r) => r.test(line))) return false;
    // a word moving past a ground as it arrives: not a resting state
    if (f.ly && (f.k === 'overflow' || f.k === 'line') && f.dur < 0.6) return false;
    if ((f.k === 'clip-frame' || f.k === 'overflow' || f.k === 'line' || f.k === 'offcentre') && f.dur < 0.12) return false;
    return true;
  });
  return kept.sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------- word tracks (for legibility)
interface Track {
  key: string;
  s: string;
  surf: string;
  ly: boolean;
  src: string;
  times: number[];
  alphas: number[];
  ems: number[];
  boxes: Box[];
  amax: number;
  t0: number;
  t1: number;
  dur: number;
  c?: number;
  cw?: number;
  measures?: number[];
  log?: number[][];
  blurs?: number[];
}
function buildTracks(samples: Sample[]): Track[] {
  const sorted = samples.slice().sort((a, b) => a.t - b.t);
  const open = new Map<string, Track[]>();
  const all: Track[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const dt = Math.max(0.03, ((sorted[i + 1]?.t ?? s.t) - (sorted[i - 1]?.t ?? s.t)) / 2);
    for (const it of s.items) {
      const n = norm(it.s);
      if (!n) continue;
      const key = `${it.surf}|${n}`;
      const list = open.get(key) ?? [];
      const cx = (it.box[0] + it.box[2]) / 2;
      const cy = (it.box[1] + it.box[3]) / 2;
      let tr = list.find((k) => {
        const lb = k.boxes[k.boxes.length - 1];
        const lastT = k.times[k.times.length - 1];
        return s.t - lastT < Math.max(1, STEP * 2) && lastT < s.t && Math.hypot((lb[0] + lb[2]) / 2 - cx, (lb[1] + lb[3]) / 2 - cy) < 220;
      });
      if (!tr) {
        tr = { key, s: it.s, surf: it.surf, ly: it.ly, src: it.src, times: [], alphas: [], ems: [], boxes: [], amax: 0, t0: s.t, t1: s.t, dur: 0 };
        list.push(tr);
        open.set(key, list);
        all.push(tr);
      }
      tr.times.push(s.t);
      tr.alphas.push(it.a);
      tr.ems.push(it.em);
      (tr.blurs ??= []).push(it.blur ?? 0);
      tr.boxes.push(it.box);
      tr.amax = Math.max(tr.amax, it.a);
      tr.t1 = s.t;
      tr.dur += dt;
    }
  }
  return all;
}
const median = (v: number[]) => {
  const s = v.slice().sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** as few times as hit every long-held track, each at a moment it's at full strength */
function stabTimes(tracks: Track[]): number[] {
  const iv = tracks.map((tr) => {
    const good = tr.times.filter((_, i) => tr.alphas[i] >= tr.amax * 0.8);
    const g = good.length ? good : tr.times;
    const a = g[Math.floor(g.length * 0.2)];
    const b = g[Math.min(g.length - 1, Math.ceil(g.length * 0.8))];
    return { a, b, tr };
  });
  iv.sort((x, y) => x.b - y.b);
  const out: number[] = [];
  let last = -Infinity;
  for (const k of iv) {
    if (k.a <= last && last <= k.b) continue;
    out.push(k.b);
    last = k.b;
  }
  return out;
}

// ---------------------------------------------------------------- a film in one aspect
const esbuild = await import('esbuild');
const built = await esbuild.build({ entryPoints: [join(R, 'tools/mvqa/textaudit-page.ts')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
const CODE = built.outputFiles[0].text;

async function openPage(browser: any, video: string, w: number, h: number) {
  const page = await browser.newPage({ viewport: { width: Math.ceil(w / 2), height: Math.ceil(h / 2) }, deviceScaleFactor: 2 });
  page.on('pageerror', (e: Error) => console.error(`[pageerror ${video}]`, e.message.slice(0, 200)));
  await page.addInitScript({ content: CODE });
  await page.goto(`${base}/studio/?mode=render&video=${video}&w=${w}&h=${h}`);
  const { duration, errors } = (await page.evaluate(() => (window as any).__ready)) as { duration: number; errors?: string[] };
  if (errors?.length) console.error(`[sections failed ${video}]`, errors.join(' | ').slice(0, 400));
  await page.evaluate(() => (window as any).__ta.boot());
  return { page, duration };
}

async function sampleBatch(page: any, ts: number[]): Promise<Sample[]> {
  return page.evaluate(async (ts: number[]) => {
    const out = [];
    for (const t of ts) out.push(await (window as any).__ta.sample(t));
    return out;
  }, ts);
}

const sigOf = (s: Sample) => new Set(s.items.filter((i) => i.a >= 0.25).map((i) => `${i.surf}|${norm(i.s)}`));
const sigDiff = (a: Set<string>, b: Set<string>) => {
  let d = 0;
  for (const k of a) if (!b.has(k)) d++;
  for (const k of b) if (!a.has(k)) d++;
  return d;
};

interface JobResult {
  /** every string seen on screen (normalised), for the copy check */
  seen?: string[];
  findings: Finding[];
  nSamples: number;
  nRenders: number;
  secs: number;
  words: number;
}

async function job(browser: any, video: string, aspect: string, log: (s: string) => void): Promise<JobResult> {
  const [w, h] = aspect === 'portrait' ? [1080, 1920] : [1920, 1080];
  const T0 = performance.now();
  let { page, duration } = await openPage(browser, video, w, h);
  const from = Number(opt('from', '0'));
  const to = Math.min(Number(opt('to', String(duration))), duration - 0.02);
  const q = (t: number) => Math.round(t * 1000) / 1000;
  const base0: number[] = [];
  for (let t = from; t <= to; t += STEP) base0.push(q(t));
  const samples: Sample[] = [];
  const run = async (ts: number[]) => {
    for (let i = 0; i < ts.length; i += 12) {
      const part = ts.slice(i, i + 12);
      for (let attempt = 0; ; attempt++) {
        try {
          samples.push(...(await sampleBatch(page, part)));
          break;
        } catch (e) {
          if (attempt >= 2) throw e;
          log(`reopening after ${String(e).split('\n')[0].slice(0, 120)}`);
          await page.close().catch(() => {});
          await new Promise((r) => setTimeout(r, 3000));
          ({ page, duration } = await openPage(browser, video, w, h));
        }
      }
    }
  };
  await run(base0);
  log(`${base0.length} samples, ${((performance.now() - T0) / 1000).toFixed(0)} s`);
  // finer where the words on screen changed
  for (let depth = 0; depth < 2; depth++) {
    samples.sort((a, b) => a.t - b.t);
    const sigs = samples.map(sigOf);
    const mids: number[] = [];
    const gap = STEP / 2 ** depth;
    for (let i = 0; i + 1 < samples.length; i++) {
      if (samples[i + 1].t - samples[i].t > gap * 0.75 && sigDiff(sigs[i], sigs[i + 1]) > 0) mids.push(q((samples[i].t + samples[i + 1].t) / 2));
    }
    await run(mids.slice(0, Math.ceil(base0.length * 0.8)));
  }
  samples.sort((a, b) => a.t - b.t);
  log(`${samples.length} samples after refining, ${((performance.now() - T0) / 1000).toFixed(0)} s`);
  const tracks = buildTracks(samples);
  const held = tracks.filter((k) => k.dur >= 1 && k.amax >= 0.2 && Math.max(...k.ems) >= 6);
  const extra: Finding[] = [];
  const addExtra = (k: string, tr: Track, m: Record<string, any>) => {
    const f: Finding = {
      id: short(`${video}|${k}|${tr.surf}|${norm(tr.s)}`),
      video,
      aspect,
      k,
      s: tr.s,
      t0: tr.t0,
      t1: tr.t1,
      dur: tr.dur,
      tw: tr.times[Math.floor(tr.times.length / 2)],
      box: tr.boxes[Math.floor(tr.boxes.length / 2)],
      m: { surf: tr.surf, ...m },
      src: tr.src,
      ly: tr.ly,
      score: 0,
      sev: 'LOW',
    };
    f.score = scoreOf(f);
    f.sev = sevOf(f.score);
    extra.push(f);
  };
  // ---- small
  const propSmall: Track[] = [];
  for (const tr of held) {
    const em = median(tr.ems);
    if (em >= 14) continue;
    if (tr.surf === 'prop') {
      propSmall.push(tr);
      continue;
    }
    addExtra('small', tr, { em, a: tr.amax });
  }
  if (propSmall.length) {
    const tr = propSmall.reduce((a, b) => (b.dur > a.dur ? b : a));
    const f: Finding = { id: short(`${video}|small-prop`), video, aspect, k: 'small-prop', s: `${propSmall.length} strings under 14 px on props, e.g. "${tr.s.slice(0, 40)}"`, t0: tr.t0, t1: tr.t1, dur: tr.dur, tw: tr.times[Math.floor(tr.times.length / 2)], box: tr.boxes[Math.floor(tr.boxes.length / 2)], m: { surf: 'prop', em: median(tr.ems), n: propSmall.length, list: [...new Set(propSmall.map((p) => p.s.slice(0, 30)))].slice(0, 12).join(' | ') }, src: tr.src, score: 14, sev: 'LOW' };
    extra.push(f);
  }
  // ---- legibility
  let nRenders = 0;
  if (!NO_RENDER) {
    const stabs = stabTimes(held);
    log(`${held.length} words held over 1 s; ${stabs.length} renders to measure them`);
    const measureAt = async (t: number) => {
      const r = (await page.evaluate(async ([tt, n]: [number, number]) => (window as any).__ta.measure(tt, n), [t, SAMPLES])) as { measured: (Item & { c: number; cw: number })[] };
      nRenders++;
      return r.measured;
    };
    const byKey = new Map<string, Track[]>();
    for (const tr of held) byKey.set(tr.key, [...(byKey.get(tr.key) ?? []), tr]);
    const take = (t: number, measured: (Item & { c: number; cw: number })[]) => {
      for (const it of measured) {
        const list = byKey.get(`${it.surf}|${norm(it.s)}`);
        if (!list) continue;
        const tr = list.find((k) => t >= k.t0 - 0.01 && t <= k.t1 + 0.01);
        if (!tr) continue;
        // (a blackout or a fade: nothing on screen is readable, and nothing is meant to be)
        if (Math.max((it as any).lInk, (it as any).lBg) < 0.012) continue;
        (tr.measures ??= []).push(it.c);
        (tr.log ??= []).push([t, it.c, (it as any).lInk, (it as any).lBg]);
        tr.cw = Math.min(tr.cw ?? Infinity, it.cw);
      }
    };
    for (let i = 0; i < stabs.length; i++) {
      try {
        take(stabs[i], await measureAt(stabs[i]));
      } catch (e) {
        log(`measure ${stabs[i]}: ${String(e).split('\n')[0].slice(0, 120)}`);
        await page.close().catch(() => {});
        ({ page, duration } = await openPage(browser, video, w, h));
      }
      if (i % 40 === 39) log(`measured ${i + 1}/${stabs.length}, ${((performance.now() - T0) / 1000).toFixed(0)} s`);
    }
    // second opinions for the low ones
    const thrOf = (tr: Track) => (median(tr.ems) >= 72 ? 2.2 : 3);
    // (the words people must read first, largest first; a low reading may be a flash or a cut at that instant)
    const rank = (tr: Track) => (tr.surf === 'hud' || tr.surf === 'glow' ? 0 : 1e4) - median(tr.ems);
    const lows = held.filter((tr) => tr.measures?.length && median(tr.measures) < thrOf(tr)).sort((a, b) => rank(a) - rank(b));
    const again = new Set<number>();
    for (const tr of lows) {
      if (again.size >= 90) break;
      const good = tr.times.filter((_, i) => tr.alphas[i] >= tr.amax * 0.8);
      const g = good.length ? good : tr.times;
      again.add(g[Math.floor(g.length * 0.35)]);
      again.add(g[Math.floor(g.length * 0.6)]);
    }
    const list = [...again].sort((a, b) => a - b);
    for (const t of list) {
      try {
        take(t, await measureAt(t));
      } catch (e) {
        log(`measure ${t}: ${String(e).split('\n')[0].slice(0, 120)}`);
      }
    }
    for (const tr of held) {
      if (!tr.measures?.length) continue;
      // (the read-along's glow pass: its crisp copy on the HUD is what's read)
      if (tr.surf === 'glow' && tr.ly) continue;
      // (fine print on a prop is listed once, in small-prop)
      if (tr.surf === 'prop' && median(tr.ems) < 14) continue;
      const c = median(tr.measures);
      tr.c = c;
      const thr = thrOf(tr);
      // next to nothing there: hidden, unlit, or a label that came out blank
      if (c < 1.12 && (tr.surf === 'prop' || tr.surf === '3d')) addExtra('invisible', tr, { c, thr, em: median(tr.ems), n: tr.measures.length, a: tr.amax, log: tr.log?.slice(0, 4) });
      else if (c < thr) addExtra('contrast', tr, { c, cw: tr.cw, thr, em: median(tr.ems), n: tr.measures.length, a: tr.amax, log: tr.log?.slice(0, 4), blur: median(tr.blurs ?? [0]) });
    }
    log(`${nRenders} renders, ${((performance.now() - T0) / 1000).toFixed(0)} s`);
  }
  const ignores = ignoreRules(video);
  const findings = groupById([...mergeFindings(video, aspect, samples, ignores), ...extra.filter((f) => !ignores.some((r) => r.test(`${f.k}|${f.s}|`)))]).filter(keepFinding);
  // ---- crops
  if (!NO_RENDER && MAXCROPS > 0) {
    const dir = cropDir(video);
    mkdirSync(dir, { recursive: true });
    const pick = pickForCrops(findings, MAXCROPS);
    // in time order: consecutive crops on one frame re-render once
    for (const f of pick.slice().sort((a, b) => a.tw - b.tw)) {
      const label = `${video} ${aspect} ${f.tw.toFixed(2)}s ${f.k} ${f.s.slice(0, 40)}`;
      try {
        const b64 = (await page.evaluate(async ([t, box, box2, label]: [number, Box, Box | null, string]) => (window as any).__ta.crop(t, box, box2, 6, label), [f.tw, f.box, f.box2 ?? null, label])) as string;
        const file = join(dir, `${f.id}-${aspect[0]}-${f.tw.toFixed(2)}.jpg`);
        writeFileSync(file, Buffer.from(b64, 'base64'));
        f.crop = file;
      } catch (e) {
        log(`crop ${f.id}: ${String(e).split('\n')[0].slice(0, 120)}`);
      }
    }
  }
  await page.close().catch(() => {});
  return { findings, nSamples: samples.length, nRenders, secs: (performance.now() - T0) / 1000, words: tracks.length, seen: [...new Set([...tracks.map((k) => norm(k.s)), ...samples.flatMap((x) => (x.also ?? []).map(norm))])] };
}

/** which findings get a crop: one per kind and call site first (a dozen words from one drawing are one thing to look at), best first */
const groupKey = (f: Finding) => {
  if (f.k === 'overlap') return `overlap|${f.src ?? ''}|${f.src2 ?? norm(f.s2 ?? '').slice(0, 10)}`;
  if (f.src) return `${f.k}|${f.src}`;
  return `${f.k}|${f.m.surf ?? ''}`;
};
function pickForCrops(findings: Finding[], max: number) {
  const seen = new Set<string>();
  const first: Finding[] = [];
  const rest: Finding[] = [];
  for (const f of findings) {
    if (f.k === 'small-prop') continue;
    const key = groupKey(f);
    if (seen.has(key)) rest.push(f);
    else {
      seen.add(key);
      first.push(f);
    }
  }
  return [...first, ...rest].slice(0, max);
}

/** crops for findings already saved (--recrop NN[,NN]): the top groups that have none yet */
async function recrop(video: string, browser: any) {
  const dir = cropDir(video);
  for (const aspect of ['landscape', 'portrait']) {
    const p = join(dir, `findings-${aspect}.json`);
    if (!existsSync(p)) continue;
    const j = JSON.parse(readFileSync(p, 'utf8')) as JobResult;
    const have = new Set(j.findings.filter((f) => f.crop && existsSync(f.crop)).map(groupKey));
    const pick = pickForCrops(j.findings, 400).filter((f) => !have.has(groupKey(f)) && !have.has(`#${f.id}`));
    const seen = new Set<string>();
    const list = pick.filter((f) => !seen.has(groupKey(f)) && (seen.add(groupKey(f)), true)).slice(0, MAXCROPS);
    if (!list.length) continue;
    const [w, h] = aspect === 'portrait' ? [1080, 1920] : [1920, 1080];
    const { page } = await openPage(browser, video, w, h);
    for (const f of list.slice().sort((a, b) => a.tw - b.tw)) {
      const label = `${video} ${aspect} ${f.tw.toFixed(2)}s ${f.k} ${f.s.slice(0, 40)}`;
      try {
        const b64 = (await page.evaluate(async ([t, box, box2, label]: [number, Box, Box | null, string]) => (window as any).__ta.crop(t, box, box2, 6, label), [f.tw, f.box, f.box2 ?? null, label])) as string;
        const file = join(dir, `${f.id}-${aspect[0]}-${f.tw.toFixed(2)}.jpg`);
        writeFileSync(file, Buffer.from(b64, 'base64'));
        f.crop = file;
      } catch (e) {
        console.error(`crop ${f.id}: ${String(e).split('\n')[0].slice(0, 120)}`);
      }
    }
    writeFileSync(p, JSON.stringify(j));
    await page.close().catch(() => {});
    console.log(`${video} ${aspect}: ${list.length} more crops`);
  }
}

// ---------------------------------------------------------------- output
const outRoot = () => (RECORD ? join(MAIN, 'out/review/mv8/text') : opt('out', join(MAIN, 'out/text-audit')));
const cropDir = (video: string) => join(outRoot(), RECORD ? nnOf(video) : video);
const recordDoc = (video: string) => join(R, 'docs/progress/mv/sweep8/text', `${nnOf(video)}.md`);
const marksFile = () => join(R, 'docs/progress/mv/sweep8/text/marks.json');
const loadMarks = (): Record<string, string> => (existsSync(marksFile()) ? JSON.parse(readFileSync(marksFile(), 'utf8')) : {});

const rangesOf = (f: Finding) => {
  const r = f.ranges ?? [[f.t0, f.t1]];
  const txt = r.slice(0, 5).map(([a, b]) => (b - a < 0.01 ? a.toFixed(2) : `${a.toFixed(2)}-${b.toFixed(2)}`));
  return txt.join(', ') + (r.length > 5 ? ` +${r.length - 5} more` : '');
};
function metricLine(f: Finding) {
  const m = f.m;
  const bits: string[] = [];
  if (m.surf) bits.push(m.surf2 ? `${m.surf}/${m.surf2}` : String(m.surf));
  switch (f.k) {
    case 'overlap':
      bits.push(`ink ${Math.round(Number(m.ink) * 100)}%`, `alpha ${m.a1}/${m.a2}`);
      if (m.covered) bits.push('under a plate');
      break;
    case 'pile':
      bits.push(`${m.strings} strings, ${m.pairs} pairs`);
      break;
    case 'overflow':
      bits.push(`${m.overPx} px over (${Math.round(Number(m.overEm) * 100)}% of its size)`);
      break;
    case 'line':
      bits.push(`lw ${m.lw}`);
      break;
    case 'offcentre':
      bits.push(`${m.axis} off ${m.off} px = ${m.offPct}%`, `align ${m.align}`);
      break;
    case 'rows':
      bits.push(`off ${m.off} px = ${m.offPct}% of the block, ${m.rows} rows`);
      break;
    case 'clip-frame':
      bits.push(`${Math.round(Number(m.off) * 100)}% outside`);
      break;
    case 'clip-region':
      bits.push(`${Math.round(Number(m.vis) * 100)}% visible`);
      break;
    case 'cut-by-object':
    case 'covered':
      bits.push(`${Math.round(Number(m.hid) * 100)}% hidden`);
      break;
    case 'buried':
      bits.push(`under a surface ${Number(m.gap * 100).toFixed(2)}% of the distance in front of it`);
      break;
    case 'contrast':
      bits.push(`${Number(m.c).toFixed(2)}:1 (worst ${Number(m.cw).toFixed(2)})`, `${m.n} renders`);
      break;
    case 'invisible':
      bits.push(`${Number(m.c).toFixed(2)}:1, next to nothing there`);
      break;
    case 'small-prop':
      bits.push(String(m.list ?? '').slice(0, 120));
      break;
    default:
      break;
  }
  if (m.em != null && f.k !== 'small-prop') bits.push(`${m.em} px`);
  if (Number(m.blur ?? 0) > 0.35) bits.push('out of focus');
  return bits.join(', ');
}

/** copy.ts strings no sample ever saw on screen: a stamp with nothing on it, a word that never shows (or text in a
 * shader or a texture the hooks can't reach, or a string for another shot's aspect) */
function unseenCopy(video: string, seen: string[]) {
  const short = video.replace(/-3d$/, '');
  const f = join(R, 'src/cinema/songs', short, 'copy.ts');
  if (!existsSync(f) || !seen.length) return [];
  const blob = seen.join(' ');
  const src = readFileSync(f, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !/^\s*(import|\/\/)/.test(l))
    .map((l) => l.replace(/\s\/\/ .*$/, ''))
    .join('\n');
  const out = new Set<string>();
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)+)'|"((?:[^"\\\n]|\\.)+)"|`((?:[^`\\$]|\\.)+)`/g)) {
    const lit = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\\n/g, ' ').replace(/\\(.)/g, '$1');
    if (/^[a-z][a-zA-Z0-9]*$/.test(lit)) continue; // a key or an id
    const words = lit.split(/[\s·:,/—–-]+/).map(norm).filter((w) => w.length >= 2);
    if (!words.length || norm(lit).length < 3) continue;
    const hits = words.filter((w) => blob.includes(w)).length;
    if (hits / words.length < 0.6) out.add(lit);
  }
  return [...out];
}

function writeRecord(video: string) {
  const dir = cropDir(video);
  const nn = nnOf(video);
  const title = FILMS.find((x) => x[2] === video)?.[1] ?? video;
  const all: Finding[] = [];
  const meta: string[] = [];
  const seen: string[] = [];
  for (const aspect of ['landscape', 'portrait']) {
    const p = join(dir, `findings-${aspect}.json`);
    if (!existsSync(p)) continue;
    const j = JSON.parse(readFileSync(p, 'utf8')) as JobResult & { sha?: string };
    // (scored afresh: a record rewritten after tuning the ranks needs no re-run)
    for (const f of j.findings) {
      f.score = scoreOf(f);
      f.sev = sevOf(f.score);
    }
    all.push(...j.findings.filter(keepFinding));
    seen.push(...(j.seen ?? []));
    meta.push(`${aspect}: ${j.nSamples} samples, ${j.nRenders} renders, ${Math.round(j.secs)} s, ${j.words} word tracks${j.sha ? `, at ${j.sha}` : ''}`);
  }
  const marks = loadMarks();
  const markOf = (f: Finding) => marks[`${f.id}`] ?? '';
  const rows = all.slice().sort((a, b) => {
    const ra = /^REAL/.test(markOf(a)) ? 0 : /^MAYBE/.test(markOf(a)) ? 1 : /^NOISE/.test(markOf(a)) ? 3 : 2;
    const rb = /^REAL/.test(markOf(b)) ? 0 : /^MAYBE/.test(markOf(b)) ? 1 : /^NOISE/.test(markOf(b)) ? 3 : 2;
    return ra - rb || b.score - a.score;
  });
  const count = (re: RegExp) => new Set(all.filter((f) => re.test(markOf(f))).map((f) => f.id)).size;
  const sevCount = (s: string) => all.filter((f) => f.sev === s).length;
  const lines = [
    `# No. ${nn} ${title} (${video}): text audit`,
    '',
    `Made by \`tools/mvqa/textaudit.mts --record\`; ${meta.join('; ')}.`,
    `Marks (looked at by eye, in \`marks.json\`): **REAL ${count(/^REAL/)}**, MAYBE ${count(/^MAYBE/)}, NOISE ${count(/^NOISE/)}, not looked at ${new Set(all.filter((f) => !markOf(f)).map((f) => f.id)).size}. By the tool's rank: HIGH ${sevCount('HIGH')}, MED ${sevCount('MED')}, LOW ${sevCount('LOW')} (both aspects).`,
    '',
    `| id | mark | sev | aspect | time (s) | kind | words | hits | measure | where | crop |`,
    `|---|---|---|---|---|---|---|---|---|---|---|`,
  ];
  const esc = (s: string) => s.replace(/\|/g, '/').replace(/\n/g, ' ');
  let lows = 0;
  for (const f of rows) {
    if (f.sev === 'LOW' && !markOf(f)) {
      lows++;
      if (lows > 40) continue;
    }
    const crop = f.crop ? f.crop.replace(MAIN + '/', '').replace(MAIN, '') : '';
    lines.push(`| ${f.id} | ${esc(markOf(f))} | ${f.sev} | ${f.aspect[0].toUpperCase()} | ${rangesOf(f)} | ${f.k} | ${esc(f.s).slice(0, 60)} | ${esc(f.s2 ?? '').slice(0, 50)} | ${esc(metricLine(f))} | ${esc(f.src ?? '')} | ${crop} |`);
  }
  if (lows > 40) lines.push('', `(${lows - 40} more LOW rows left out; all of them are in ${dir.replace(MAIN + '/', '')}/findings-*.json)`);
  const unseen = unseenCopy(video, seen);
  if (unseen.length) lines.push('', `**copy.ts strings never seen on screen by the hooks (${unseen.length}):** a word that never shows, a blank stamp or label, or text the hooks can't reach (a shader, a baked image), or fallback copy no shot uses. Check these by eye.`, '', ...unseen.slice(0, 60).map((u) => `- ${esc(u).slice(0, 120)}`));
  lines.push('');
  mkdirSync(dirname(recordDoc(video)), { recursive: true });
  writeFileSync(recordDoc(video), lines.join('\n'));
  return { real: count(/^REAL/), maybe: count(/^MAYBE/), noise: count(/^NOISE/), rows: all.length };
}

function printTop(findings: Finding[], n = 25) {
  for (const f of findings.slice(0, n)) {
    console.log(`${f.sev.padEnd(4)} ${String(Math.round(f.score)).padStart(3)} ${f.id} ${f.aspect[0]} ${rangesOf(f)} ${f.k.padEnd(13)} "${f.s.slice(0, 44)}"${f.s2 ? ` x "${f.s2.slice(0, 34)}"` : ''}  ${metricLine(f)}  ${f.src ?? ''}${f.crop ? `  ${f.crop.replace(MAIN + '/', '')}` : ''}`);
  }
}

// ---------------------------------------------------------------- main
async function main() {
  if (opt('report')) {
    const list = opt('report') === 'all' ? FILMS.map((f) => f[2]) : opt('report').split(',').map(resolveVideo);
    for (const v of list) console.log(v, writeRecord(v));
    return 0;
  }
  if (opt('recrop')) {
    const list = opt('recrop') === 'all' ? FILMS.map((f) => f[2]) : opt('recrop').split(',').map(resolveVideo);
    const queue = list.slice();
    await Promise.all(
      Array.from({ length: Math.max(1, WORKERS) }, async () => {
        const browser = await launch();
        for (;;) {
          const v = queue.shift();
          if (!v) break;
          await recrop(v, browser).catch((e) => console.error(`recrop ${v}: ${String(e).split('\n')[0]}`));
        }
        await browser.close().catch(() => {});
      }),
    );
    return 0;
  }
  if (opt('dump')) {
    // debugging: the display lists at a time (--dump <t> [--grep regex])
    const v = resolveVideo(opt('video'));
    const aspect = opt('aspect', 'landscape');
    const [w, h] = aspect === 'portrait' ? [1080, 1920] : [1920, 1080];
    const browser = await launch();
    const { page } = await openPage(browser, v, w, h);
    const r = await page.evaluate(async ([t, g]: [number, string]) => (window as any).__ta.dump(t, g), [Number(opt('dump')), opt('grep', '')]);
    console.log('=====DUMP');
    console.log(JSON.stringify(r, null, 1));
    console.log('=====END');
    if (has('measure')) {
      for (const tt of (opt('measure') || opt('dump')).split(',').map(Number)) {
        const q = (await page.evaluate(async ([t, n]: [number, number]) => (window as any).__ta.measure(t, n), [tt, SAMPLES])) as { measured: any[] };
        for (const m of q.measured) console.log(tt, m.surf, JSON.stringify(m.s), 'c', m.c, 'cw', m.cw, 'ink', m.lInk, 'bg', m.lBg, m.kind, 'box', m.box.join(','), 'em', m.em, 'a', m.a);
      }
    }
    await browser.close();
    return 0;
  }
  const videos = opt('video', '') === 'all' ? FILMS.map((f) => f[2]) : opt('video', '').split(',').filter(Boolean).map(resolveVideo);
  if (!videos.length) {
    console.error('usage: npx tsx tools/mvqa/textaudit.mts --base http://127.0.0.1:<port> --video <id|NN|all> [--aspect landscape,portrait] [--from s --to s] [--step 0.5] [--no-render] [--record]');
    return 2;
  }
  const aspects = opt('aspect', 'landscape,portrait').split(',');
  const jobs: [string, string][] = [];
  for (const v of videos) for (const a of aspects) jobs.push([v, a]);
  let high = 0;
  const pool = async (wi: number) => {
    let browser = await launch();
    for (;;) {
      const next = jobs.shift();
      if (!next) break;
      const [video, aspect] = next;
      const log = (s: string) => console.error(`[${wi} ${video} ${aspect}] ${s}`);
      try {
        if (!browser.isConnected()) browser = await launch();
        const r = await job(browser, video, aspect, log);
        const dir = cropDir(video);
        mkdirSync(dir, { recursive: true });
        let sha = '';
        try {
          sha = execFileSync('git', ['-C', R, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
        } catch {}
        writeFileSync(join(dir, `findings-${aspect}.json`), JSON.stringify({ ...r, sha }));
        high += r.findings.filter((f) => f.sev === 'HIGH').length;
        if (!RECORD) {
          const un = unseenCopy(video, r.seen ?? []);
          if (un.length && !opt('from')) console.log(`copy.ts strings never seen on screen in this aspect (${un.length}): ${un.slice(0, 25).map((u) => `"${u.slice(0, 40)}"`).join(', ')}`);
        }
        if (RECORD) {
          const s = writeRecord(video);
          console.log(`${video} ${aspect}: ${r.findings.length} findings (HIGH ${r.findings.filter((f) => f.sev === 'HIGH').length}), ${r.nSamples} samples, ${r.nRenders} renders, ${Math.round(r.secs)} s; rows ${s.rows}`);
        } else {
          console.log(`\n== ${video} ${aspect}: ${r.findings.length} findings, ${r.nSamples} samples, ${r.nRenders} renders, ${Math.round(r.secs)} s -> ${dir}`);
          printTop(r.findings, Number(opt('top', '30')));
        }
      } catch (e) {
        console.error(`[${wi} ${video} ${aspect}] FAILED: ${String(e).split('\n').slice(0, 3).join(' ').slice(0, 300)}`);
        high++;
        try {
          await browser.close();
        } catch {}
        browser = await launch();
      }
    }
    await browser.close().catch(() => {});
  };
  await Promise.all(Array.from({ length: Math.max(1, WORKERS) }, (_, i) => pool(i)));
  return high ? 1 : 0;
}
function resolveVideo(v: string) {
  const f = FILMS.find((x) => x[2] === v || x[0] === v || x[0] === v.padStart(2, '0') || x[1] === v);
  if (!f) throw new Error(`unknown film ${v}`);
  return f[2];
}
void readdirSync;
void rmSync;
const code = await main();
process.exit(code);
