import { callout, mono, HUD, CALLOUT_SAFE } from '../../../hud.ts';

/**
 * No. 04's small HUD type, in one place: the slates (film + chapter, top left), and the sources, receipts, conditions
 * and readouts the heist's argument rests on. Sizes are design px (the frame's short side is 1080 in both aspects);
 * Martian Mono's capitals are ~0.75 of its size, so BODY 28 sets them ~14 px tall at 720p (720x1280 and 1280x720), the
 * phone floor. Review-c No. 04 item 7: the slates and sources were 10.5-15 px, ~6 px capitals at 720p.
 * Used by stage-hud.ts (intro, break, outro), v1-hud.ts (v1), v2.ts, v3.ts, bridge.ts, chorus.ts.
 */
export const HUD_TYPE = {
  /** sources, receipts, conditions, readouts: what the viewer must read */
  body: 28,
  /** the fine print under them (a citation's "src: …" line) and the slate's film + chapter lines */
  fine: 24,
  /** line pitch, as a multiple of the size */
  lead: 1.3,
  /** a HUD block wraps (at " · " first, then at spaces) to this fraction of the frame's width */
  wrap: { portrait: 0.86, landscape: 0.46 },
};

/**
 * The 3D-tracked callouts (the shared `callout()` in hud.ts: label 13 x k, sub-line 11 x k design px) are never set below
 * this k in No. 04: label ~29 px, sub-line ~24 px, so "whatever got it there gets strengthened" and the other plain-words
 * notes read on a phone (they were k 1.1-1.5: sub-lines ~8 px at 720p). v3.ts HK, chorus.ts and bridge.ts use it.
 */
export const CALLOUT_MIN_K = 2.2;

/**
 * Sweep 10 round 4: the read-along's ground in 9:16. A soft fall-off to near-black from `top` (a fraction of the frame's
 * height) to the frame's foot, drawn in the HUD under the lyric, for the shots whose foot is bright or busy on a phone
 * (pale steps, the cork board, white squares, paper, the pawn crowd): the lamp's pool ends above the line. `knee` is how
 * far down the fall-off it reaches `kneeA` of its strength (the lyric's first row stands about there). Each section names
 * its shots' strengths (0..1) in its own `GROUND_P` table; 16:9 has its own fixes and takes none of this.
 * `&ghground=0` on the URL shows the film without it. A clean plate (`?lyrics=0`: the trailer's and the hero loops'
 * shots) has no read-along, so it takes no ground either.
 */
export const GROUND = { top: 0.7, knee: 0.34, kneeA: 0.86, rgb: '3,3,5' };
export const GROUND_ON = !(typeof location !== 'undefined' && /[?&](ghground|lyrics)=0(&|$)/.test(location.search));
/** 16:9 (sweep 10 round 8): the same ground under the four 16:9 lines that still lay on bright or busy set where 9:16
 *  had a ground since round 4 (verse 1's shot C, verse 2's facade and note, verse 3's stack: each section's `GROUND_L`,
 *  strength `a` and `top`, the fraction of the frame's height where the fall-off starts). `&ghground16=0` shows the
 *  before; `&ghground=0` and a clean plate (`?lyrics=0`) take every ground away, as before */
export const GROUND_L_ON = !(typeof location !== 'undefined' && /[?&]ghground16=0(&|$)/.test(location.search));
/** draw the 9:16 lyric ground at strength `a` (0..1); `top` overrides GROUND.top for a line that stands higher or lower;
 *  `rgb` ('r,g,b') tints it (a warm wall falls into a warm shade, not a grey one) */
export function lyricGround(c: CanvasRenderingContext2D, W: number, H: number, a: number, top = GROUND.top, rgb = GROUND.rgb) {
  if (!GROUND_ON || a <= 0.01) return;
  const y0 = H * top;
  const g = c.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(GROUND.knee, `rgba(${rgb},${(GROUND.kneeA * Math.min(1, a)).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},${Math.min(1, a).toFixed(3)})`);
  c.save();
  c.fillStyle = g;
  c.fillRect(0, y0, W, H - y0);
  c.restore();
}

/** the soft dark card behind a HUD block over a bright set (the typewriter's paper, the clock face): its fill, how far it
 *  reaches past the type (design px), and its feathered edge */
export const HUD_BACKING = { fill: 'rgba(5,6,8,0.6)', pad: 16, feather: 26 };

/** draw HUD_BACKING behind a block whose rows span x0..x1 and y0..y1 (design px; y0 = the first row's top) */
export function hudBacking(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a = 1) {
  if (a <= 0.01 || x1 <= x0) return;
  const p = HUD_BACKING.pad;
  c.save();
  c.globalAlpha *= a;
  c.fillStyle = HUD_BACKING.fill;
  c.shadowColor = HUD_BACKING.fill;
  c.shadowBlur = HUD_BACKING.feather;
  c.beginPath();
  c.roundRect(x0 - p, y0 - p, x1 - x0 + 2 * p, y1 - y0 + 2 * p, 10);
  c.fill();
  c.restore();
}

/** a HUD block's wrap width for this frame (design px) */
export function hudWrap(W: number, portrait: boolean) {
  return W * (portrait ? HUD_TYPE.wrap.portrait : HUD_TYPE.wrap.landscape);
}

/**
 * Wrap HUD lines to maxW with the context's current font: a line too long breaks at its " · " separators first
 * (the parts packed greedily, each new row starting on a part), then at spaces. Short lines pass through unchanged.
 */
export function wrapHud(c: CanvasRenderingContext2D, lines: string[], maxW: number): string[] {
  const out: string[] = [];
  const fits = (s: string) => c.measureText(s).width <= maxW;
  // greedy word wrap at width mw
  const greedy = (s: string, mw: number) => {
    const rows: string[] = [];
    let row = '';
    for (const w of s.split(' ')) {
      const next = row ? `${row} ${w}` : w;
      if (row && c.measureText(next).width > mw) {
        rows.push(row);
        row = w;
      } else row = next;
    }
    if (row) rows.push(row);
    return rows;
  };
  // balanced: the narrowest width that keeps the greedy row count, so the last row is never a lone word
  const byWords = (s: string) => {
    const n = greedy(s, maxW).length;
    let lo = maxW * 0.4;
    let hi = maxW;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (greedy(s, mid).length > n) lo = mid;
      else hi = mid;
    }
    out.push(...greedy(s, hi));
  };
  for (const ln of lines) {
    if (fits(ln)) {
      out.push(ln);
      continue;
    }
    let row = '';
    for (const part of ln.split(' · ')) {
      const next = row ? `${row} · ${part}` : part;
      if (row && !fits(next)) {
        out.push(row);
        row = part;
      } else row = next;
      if (!fits(row)) {
        byWords(row);
        row = '';
      }
    }
    if (row) out.push(row);
  }
  return out;
}

/**
 * The shared callout() with its sub-line readable over a pale set (v3's map cards, the chessboard): the same layout,
 * with a HUD_BACKING card under the sub-line and the sub-line in bright bone. Arguments as callout(); k defaults to
 * CALLOUT_MIN_K. The backing's place repeats callout()'s own box placement (hud.ts), so keep the two in step.
 */
export function noteCallout(c: CanvasRenderingContext2D, x: number, y: number, r: number, lx: number, ly: number, label: string, sub: string, a: number, color: string, k = CALLOUT_MIN_K) {
  if (a <= 0.01) return;
  if (sub) {
    mono(c, Math.round(13 * k), 500);
    const tw = c.measureText(label).width;
    const pd = 8 * k;
    mono(c, Math.round(11 * k), 400);
    const vw = c.measureText(sub).width;
    const boxW = Math.max(tw, vw) + pd * 2;
    const tf = c.getTransform();
    const Wc = c.canvas.width / (Math.abs(tf.a) || 1);
    const Hc = c.canvas.height / (Math.abs(tf.d) || 1);
    const m = Math.round(Math.min(Wc, Hc) * CALLOUT_SAFE);
    let right = lx > x;
    const fits = (rt: boolean) => (rt ? lx + 28 + boxW <= Wc - m : lx - 28 - boxW >= m);
    if (!fits(right) && fits(!right)) right = !right;
    const ly2 = Math.min(Math.max(ly, m + 11 * k), Hc - m - 26 * k);
    let bx = right ? lx + 28 : lx - 28 - boxW;
    bx = Math.min(Math.max(bx, m), Wc - m - boxW);
    const sy = ly2 + 22 * k;
    hudBacking(c, bx + pd, sy - 11 * k * 0.8, bx + pd + vw, sy + 11 * k * 0.25, a);
  }
  callout(c, x, y, r, lx, ly, label, sub, a, color, k, HUD.bone);
}
