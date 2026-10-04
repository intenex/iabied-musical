import type { Clock } from '../../motion/video.ts';
import type { TimedLine } from '../../score/timemap.ts';
import type { Voice } from '../../score/types.ts';
import type { Cinema } from '../cinema.ts';
import { withoutTextAudit } from './fit.ts';

/**
 * READ-ALONG LYRICS: every sung line on screen, word-synced, for every video.
 *
 * A line appears just before its first word with every word dimly visible
 * (so the viewer can read ahead), then each word lights exactly as it is
 * sung: a karaoke fill that sweeps through the word over its sung duration,
 * a pop, a chromatic split that converges, sparks at the fill edge, and real
 * bloom (the lit part is also drawn into cin.glow, the HDR overlay). A
 * Cherenkov cursor glides under the word being sung. Lines leave with a
 * rise and blur.
 *
 * The song runtime draws this after each section's HUD. Sections steer it
 * with `lyrics(ctx, t)`, returning a LyricLook (placement, theme, font,
 * size, emphasis) so the words sit inside the composition of each shot.
 * Every sung line is always shown; `mode: 'quiet'` only makes it smaller and
 * calmer when the shot's own hero type already carries the same words.
 */

/**
 * 'fire' = warm firelight (No. 08's skeptic, who trusts only the fire's circle);
 * 'gold' = showbiz gold (No. 09's hostess, the bulbs and every YES)
 */
export type LyricTheme =
  | 'night' | 'paper' | 'red' | 'blue' | 'fire' | 'gold' | 'film' | 'ledger' | 'orb' | 'printout' | 'washi' | 'washiNight'
  | 'bandRed' | 'bandInk' | 'bandGold' | 'bandBlue' | 'print';
export type LyricFont = 'serif' | 'display' | 'mono' | 'sans' | 'roman';

export interface LyricLook {
  /** vertical anchor: 'low' (default), 'high', 'mid', or a 0..1 fraction of the frame height */
  place?: 'low' | 'high' | 'mid' | number;
  /** horizontal anchor 0..1 (default 0.5) */
  x?: number;
  align?: 'center' | 'left' | 'right';
  theme?: LyricTheme;
  /** overrides the voice/section default font */
  font?: LyricFont;
  /** font for backing-vocal echoes (default: the small serif echo), e.g. 'mono' when the machine voice echoes itself */
  backFont?: LyricFont;
  /** size multiplier */
  scale?: number;
  /** 'quiet' when the shot's hero type already shows these words */
  mode?: 'full' | 'quiet';
  /** max line width as a fraction of the frame width */
  width?: number;
  /** kick pulse 0..1 for the active word's glow */
  pulse?: number;
  /**
   * per-voice overrides of font, theme and scale (e.g. No. 07: the male chorus in
   * letterpress caps, the soloist in serif), so two voices never look alike.
   * Placement stays the shot's.
   */
  voices?: Partial<Record<Voice, Pick<LyricLook, 'font' | 'theme' | 'scale'>>>;
  /**
   * a line that arrives while an older one is still on screen waits CLEAR_FIRST
   * seconds before it draws, so the older line has risen out of its way first
   * (it still starts rising when the new window opens). For a short line sung
   * right before the next (No. 14's "Safe." / "Gone."), where the two would
   * otherwise cross. Opt-in; off by default.
   */
  clearFirst?: boolean;
}

/** how long a `clearFirst` line waits for the older line to rise clear (the 0.3 s easeOut rise is ~96 % done) */
export const CLEAR_FIRST = 0.2;

interface Palette {
  /** fill at the sweep edge */
  hot: string;
  /** extrusion / depth colour */
  deep: string;
  lit: string;
  dim: string;
  accent: string;
  glow: string;
  scrim: string;
  fringeA: string;
  fringeB: string;
}

const PAL: Record<LyricTheme, Palette> = {
  night: { hot: '#D9E6FF', deep: '#0A1330', lit: '#F2EDE2', dim: 'rgba(236,230,216,0.30)', accent: '#6FA0FF', glow: '#5B8FFF', scrim: 'rgba(3,5,10,0.62)', fringeA: '#FF4A3D', fringeB: '#3D7BFF' },
  blue: { hot: '#FFFFFF', deep: '#081542', lit: '#EAF1FF', dim: 'rgba(170,196,255,0.34)', accent: '#8FB6FF', glow: '#3D7BFF', scrim: 'rgba(2,6,18,0.62)', fringeA: '#FF4A3D', fringeB: '#7FDBFF' },
  red: { hot: '#FFFFFF', deep: '#3A0706', lit: '#FFE3DF', dim: 'rgba(255,120,105,0.42)', accent: '#FF3B2F', glow: '#FF3B2F', scrim: 'rgba(10,1,1,0.78)', fringeA: '#FFB35C', fringeB: '#FF2A6D' },
  paper: { hot: '#1F3F99', deep: 'rgba(21,17,13,0.18)', lit: '#15110D', dim: 'rgba(21,17,13,0.28)', accent: '#1F3F99', glow: '#3D7BFF', scrim: 'rgba(236,230,216,0.72)', fringeA: '#C23A2B', fringeB: '#1F3F99' },
  fire: { hot: '#FFF3DC', deep: '#3A1405', lit: '#FFE9C9', dim: 'rgba(255,206,150,0.32)', accent: '#FF8A2A', glow: '#FF7A1F', scrim: 'rgba(12,5,2,0.66)', fringeA: '#FFC24A', fringeB: '#FF3D1F' },
  gold: { hot: '#FFF8E2', deep: '#3A2604', lit: '#FFE7B0', dim: 'rgba(255,214,140,0.34)', accent: '#F2B630', glow: '#FFB21F', scrim: 'rgba(10,6,1,0.66)', fringeA: '#FF4A3D', fringeB: '#FFD36B' },
  // light written into a long exposure: a white-hot core, a Cherenkov-blue glow, a red halation fringe (No. 10's Sable)
  film: { hot: '#FFFFFF', deep: '#0A1640', lit: '#EEF3FF', dim: 'rgba(200,215,255,0.50)', accent: '#7FA8FF', glow: '#3D7BFF', scrim: 'rgba(2,4,12,0.60)', fringeA: '#FF4A2A', fringeB: '#8E7BFF' },
  // ribbon ink on a strip of green-bar printout (No. 10's run log)
  // a friendly assistant's glass orb: pearl core, lilac glow, coral and Cherenkov-blue fringes (No. 11's Sable-mini: the blue core shows at the edges)
  orb: { hot: '#FFFFFF', deep: '#2A1640', lit: '#FFF3F7', dim: 'rgba(255,236,246,0.48)', accent: '#C7A6FF', glow: '#C7A6FF', scrim: 'rgba(7,6,11,0.62)', fringeA: '#FF8FA3', fringeB: '#3D7BFF' },
  ledger: { hot: '#0E6B32', deep: 'rgba(16,24,18,0.16)', lit: '#151A16', dim: 'rgba(21,26,22,0.30)', accent: '#1E7A3E', glow: '#3DFF7A', scrim: 'rgba(226,238,222,0.86)', fringeA: '#C23A2B', fringeB: '#1E7A3E' },
  // the ledger's ink on its own torn-off strip of green-bar paper, for a dot-matrix voice over a dark scene (No. 11's THE LOG)
  printout: { hot: '#0E6B32', deep: 'rgba(16,24,18,0.16)', lit: '#151A16', dim: 'rgba(21,26,22,0.34)', accent: '#1E7A3E', glow: '#3DFF7A', scrim: 'rgba(233,238,224,1)', fringeA: '#C23A2B', fringeB: '#1E7A3E' },
  // sumi ink on a printed poem slip (tanzaku) set into a woodblock print, karaoke fill in vermilion (No. 12)
  washi: { hot: '#B5442C', deep: 'rgba(26,23,20,0.14)', lit: '#1A1714', dim: 'rgba(26,23,20,0.30)', accent: '#B5442C', glow: '#E07A4F', scrim: 'rgba(243,230,191,1)', fringeA: '#B5442C', fringeB: '#1F3A68' },
  // the same slip printed in dark ink for the night prints, pale text, pale keyline
  washiNight: { hot: '#FFD58A', deep: 'rgba(0,0,0,0.30)', lit: '#EFE6D2', dim: 'rgba(239,230,210,0.34)', accent: '#E07A4F', glow: '#E07A4F', scrim: 'rgba(42,38,34,1)', fringeA: '#B5442C', fringeB: '#6C8CC4' },
  // ink on a parchment banderole (a speech scroll), the period's own way to show who speaks (No. 15):
  // vermilion ink for one voice, black for the other, gold ink when they sing together
  bandRed: { hot: '#E0583A', deep: 'rgba(60,20,10,0.14)', lit: '#A62A16', dim: 'rgba(150,50,30,0.32)', accent: '#A62A16', glow: '#E8643C', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#1E1A16' },
  bandInk: { hot: '#A62A16', deep: 'rgba(30,26,22,0.14)', lit: '#1E1A16', dim: 'rgba(30,26,22,0.30)', accent: '#1E1A16', glow: '#6B5A44', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#1E1A16' },
  // azurite ink: No. 15's second chapter, the AI makers' slogans
  bandBlue: { hot: '#6E9BE0', deep: 'rgba(20,30,60,0.14)', lit: '#2E5C9E', dim: 'rgba(46,92,158,0.32)', accent: '#2E5C9E', glow: '#6E9BE0', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#2E5C9E' },
  bandGold: { hot: '#E2BC52', deep: 'rgba(60,40,10,0.16)', lit: '#7E5A10', dim: 'rgba(126,90,16,0.34)', accent: '#B8901E', glow: '#E2BC52', scrim: 'rgba(241,227,190,1)', fringeA: '#A62A16', fringeB: '#7E5A10' },
  // the book's own letterpress on a pasted slip of laid paper (No. 15's storyteller), rubric red at the sweep
  print: { hot: '#A62A16', deep: 'rgba(30,26,22,0.12)', lit: '#1E1A16', dim: 'rgba(30,26,22,0.30)', accent: '#A62A16', glow: '#6B5A44', scrim: 'rgba(239,228,200,1)', fringeA: '#A62A16', fringeB: '#1E1A16' },
};

const FONTS: Record<LyricFont, { family: string; weight: number; italic: boolean; upper: boolean; track: number }> = {
  serif: { family: 'Fraunces', weight: 460, italic: true, upper: false, track: 0 },
  display: { family: 'Big Shoulders Display', weight: 800, italic: false, upper: true, track: 0.02 },
  mono: { family: 'Martian Mono', weight: 500, italic: false, upper: true, track: 0.04 },
  sans: { family: 'Inter Tight', weight: 700, italic: false, upper: false, track: -0.01 },
  // an upright old-style roman for a printed book's text (No. 15)
  roman: { family: 'Fraunces', weight: 520, italic: false, upper: false, track: 0 },
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * when a line is on screen. `next` is the next line of the same kind (leads
 * among leads, backing among backing); `songLast` marks the last line of the
 * whole song, which holds a little longer (it's the last thing said). A
 * backing line with no later backing line is not the song's last line unless
 * nothing at all follows it.
 */
function windowOf(line: TimedLine, next: TimedLine | undefined, songLast = !next) {
  const first = line.words[0]?.t0 ?? line.t0;
  const last = line.words[line.words.length - 1];
  const end = Math.max(last?.t1 ?? line.t1, (last?.t0 ?? line.t0) + 0.25);
  const appear = first - 0.4;
  let vanish = end + (next || !songLast ? 0.7 : 2.2);
  if (next) vanish = Math.min(vanish, (next.words[0]?.t0 ?? next.t0) - 0.3);
  // never leave before the last word is done (the exit starts at `end` at the earliest)
  return { appear, vanish: Math.max(vanish, end + 0.25), first, end };
}

function isBacking(l: TimedLine) {
  return l.voice === 'backing';
}

function displayText(w: string, upper: boolean) {
  const s = w.replace(/^\(|\)$/g, '').replace(/[()]/g, '');
  return upper ? s.toUpperCase() : s;
}

function defaultFont(clock: Clock, l: TimedLine): LyricFont {
  if (l.voice === 'whisper' || l.voice === 'robot') return 'mono';
  const kind = clock.score.sections.find((s) => s.id === l.section)?.kind;
  if (kind === 'chorus' || kind === 'drop') return 'display';
  return 'serif';
}

function defaultTheme(l: TimedLine): LyricTheme {
  if (l.voice === 'whisper') return 'red';
  return 'night';
}

interface Laid {
  line: TimedLine;
  rows: { words: { i: number; text: string; x: number; w: number }[]; y: number; width: number }[];
  size: number;
  font: (typeof FONTS)[LyricFont];
  pal: Palette;
  quiet: boolean;
}

function setFont(c: CanvasRenderingContext2D, f: (typeof FONTS)[LyricFont], size: number) {
  c.font = `${f.italic ? 'italic ' : ''}${f.weight} ${size}px "${f.family}"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${f.track * size}px`;
}

function layout(cin: Cinema, clock: Clock, line: TimedLine, look: LyricLook, secondary: boolean): Laid {
  const c = cin.hud;
  const v = look.voices?.[line.voice ?? 'lead'];
  if (v) look = { ...look, ...v };
  const fontKey = look.font ?? defaultFont(clock, line);
  const f = FONTS[fontKey];
  const quiet = look.mode === 'quiet';
  const base = cin.portrait ? 50 : 56;
  const k = (fontKey === 'display' ? 1.28 : fontKey === 'mono' ? 0.72 : 1) * (look.scale ?? 1) * (quiet ? 0.72 : 1) * (secondary ? 0.66 : 1);
  const size = base * k;
  const maxW = cin.W * (look.width ?? (cin.portrait ? 0.86 : 0.72));
  setFont(c, f, size);
  const space = c.measureText(' ').width + f.track * size;
  const rows: Laid['rows'] = [];
  let cur: Laid['rows'][number] = { words: [], y: 0, width: 0 };
  line.words.forEach((w, i) => {
    const text = displayText(w.text, f.upper);
    const ww = c.measureText(text).width;
    const add = cur.words.length ? space + ww : ww;
    if (cur.words.length && cur.width + add > maxW) {
      rows.push(cur);
      cur = { words: [], y: 0, width: 0 };
    }
    const x = cur.words.length ? cur.width + space : 0;
    cur.words.push({ i, text, x, w: ww });
    cur.width = x + ww;
  });
  if (cur.words.length) rows.push(cur);
  const lh = size * (fontKey === 'display' ? 1.02 : 1.18);
  rows.forEach((r, j) => (r.y = j * lh));
  const theme = look.theme ?? defaultTheme(line);
  return { line, rows, size, font: f, pal: PAL[theme], quiet };
}

/** draw all lines active at t */
/**
 * `only` limits drawing to some lines (the song runtime styles each line with
 * the look of the section that owns it, so a line pre-rolling into the next
 * shot already wears that shot's look). Windows are still timed against the
 * full line list.
 */
export function drawLyrics(cin: Cinema, clock: Clock, t: number, look: LyricLook = {}, only?: (l: TimedLine) => boolean) {
  // the read-along's words rise past the frame edge as they leave, on purpose: keep them out of the text audit (kit/fit.ts)
  return withoutTextAudit(() => drawLyricsNow(cin, clock, t, look, only));
}

function drawLyricsNow(cin: Cinema, clock: Clock, t: number, look: LyricLook = {}, only?: (l: TimedLine) => boolean) {
  const all = clock.lines.filter((l) => l.detected !== false && l.words.length);
  const leads = all.filter((l) => !isBacking(l));
  const backs = all.filter(isBacking);
  const startOf = (l: TimedLine) => l.words[0]?.t0 ?? l.t0;
  const lastStart = Math.max(...all.map(startOf));
  const win = (arr: TimedLine[], i: number) => windowOf(arr[i], arr[i + 1], startOf(arr[i]) >= lastStart);
  // the next line of any voice (a backing echo hands over to it across a section change)
  const nextAny = (l: TimedLine) => all.find((m) => startOf(m) > startOf(l));
  // across a section change the neighbours are drawn by different calls (and
  // may sit in the same place), so they hand over instead of stacking: the
  // outgoing line leaves right after its last word, the incoming one arrives
  // as it goes
  const handed = (arr: TimedLine[], i: number) => {
    const w = win(arr, i);
    // a backing echo hands over to whatever is sung next (any voice) when another section owns it
    const n = arr === backs ? nextAny(arr[i]) : arr[i + 1];
    if (only && n && only(arr[i]) !== only(n)) w.vanish = Math.max(w.end + 0.25, Math.min(w.vanish, (n.words[0]?.t0 ?? n.t0) - 0.2));
    return w;
  };
  // a backing echo ("(Said the scorpion-god)") that overlaps the start of the
  // NEXT lead line leaves right after its last word, so it doesn't sit under
  // the new line naming the wrong speaker (No. 02 pre-chorus; docs/progress/02-and-yet-r2.md item 11)
  const BACK_YIELD = 0.2;
  const yieldBack = (l: TimedLine, w: ReturnType<typeof windowOf>) => {
    const nextLead = leads.find((m) => startOf(m) > startOf(l));
    if (nextLead && startOf(nextLead) < w.vanish) w.vanish = Math.min(w.vanish, Math.max(w.end + BACK_YIELD, startOf(nextLead)));
    return w;
  };
  const active = (arr: TimedLine[], mine: boolean) =>
    arr
      .map((l, i) => {
        const w0 = only ? handed(arr, i) : win(arr, i);
        const w = arr === backs ? yieldBack(l, w0) : w0;
        const p = arr[i - 1];
        if (only && p && only(p) !== only(l)) w.appear = Math.max(w.appear, Math.min(w.first - 0.12, handed(arr, i - 1).vanish - 0.15));
        return { l, w };
      })
      .filter(({ l, w }) => t >= w.appear && t <= w.vanish && (!mine || !only || only(l)));
  // every lead on screen (whoever draws it), so a line can make room for its successor
  const leadAll = active(leads, false);
  const back = active(backs, true);
  if (!leadAll.some(({ l }) => !only || only(l)) && !back.length) return;
  const H = cin.H;
  const anchorY =
    typeof look.place === 'number' ? look.place * H : look.place === 'high' ? H * 0.17 : look.place === 'mid' ? H * 0.5 : H * (cin.portrait ? 0.83 : 0.86);
  const anchorX = (look.x ?? 0.5) * cin.W;
  const align = look.align ?? 'center';
  const blockH = (lay: Laid) => lay.rows[lay.rows.length - 1].y + lay.size;
  // when the singer runs one line into the next, the newest line takes the
  // anchor and the older one rises out of its way as it arrives (it's leaving
  // anyway), so read-order stays top-to-bottom and nothing jumps. This holds
  // across a section change too: the outgoing section's line rises for the
  // incoming section's line even though another call draws it.
  const all2 = leadAll.map(({ l, w }) => ({ l, w, lay: layout(cin, clock, l, look, false), off: 0 }));
  let push = 0;
  for (let j = all2.length - 1; j >= 0; j--) {
    all2[j].off = push;
    push += (blockH(all2[j].lay) + 12) * easeOut(seg(t, all2[j].w.appear, all2[j].w.appear + 0.3));
  }
  // clearFirst: the older line started rising at the newer one's window (above);
  // the newer one draws only once that rise is nearly done, so they never cross
  if (look.clearFirst) for (let j = 1; j < all2.length; j++) all2[j].w = { ...all2[j].w, appear: all2[j].w.appear + CLEAR_FIRST };
  const drawn = all2.filter(({ l }) => !only || only(l));
  // bottom-anchored: the block's last row sits on the anchor; 'high' hangs from it
  const place = (d: (typeof all2)[number]) => (look.place === 'high' ? anchorY - d.off : anchorY - d.off - blockH(d.lay) + d.lay.size);
  const backLays = back.map(({ l, w }) => ({ lay: layout(cin, clock, l, { ...look, font: look.backFont ?? 'serif' }, true), w }));
  // scrim behind everything, sized to the text
  let maxWidth = 0;
  let span = 0;
  let rise = 0;
  // a line on its way out (its successor already in) gives up its room on the
  // scrim as it fades, so the scrim eases back to one line instead of snapping
  // (No. 12's chorus hand-offs: the poem slip jumped from two lines to one)
  const newest = drawn[drawn.length - 1];
  const keep = (d: (typeof all2)[number]) => {
    if (d === newest) return 1;
    // (a hand-off can cut the window short of the line's end: keep the fade inside it)
    const x = seg(t, Math.min(Math.max(d.w.vanish - 0.25, d.w.end), d.w.vanish - 0.12), d.w.vanish);
    return 1 - x * x * x; // late, so the paper stays under the words while they're still visible
  };
  for (const d of [...drawn].reverse()) {
    const k = keep(d);
    maxWidth += Math.max(0, Math.max(...d.lay.rows.map((r) => r.width)) - maxWidth) * k;
    span += Math.max(0, d.off + blockH(d.lay) - span) * k;
    rise += Math.max(0, d.off - rise) * k;
  }
  let backH = 0;
  for (const b of backLays) {
    maxWidth = Math.max(maxWidth, ...b.lay.rows.map((r) => r.width));
    backH += blockH(b.lay) + 10;
  }
  const vis = Math.max(
    ...drawn.map((d) => seg(t, d.w.appear, d.w.appear + 0.25) * (1 - seg(t, Math.max(d.w.vanish - 0.25, d.w.end), d.w.vanish))),
    ...backLays.map((d) => seg(t, d.w.appear, d.w.appear + 0.25) * (1 - seg(t, d.w.vanish - 0.25, d.w.vanish))),
  );
  const pal0 = (drawn[0] ?? backLays[0]).lay.pal;
  if (vis > 0) {
    const totalH = (look.place === 'high' ? (newest ? blockH(newest.lay) : 0) + rise : span) + backH;
    const cy = look.place === 'high' ? anchorY - rise + totalH / 2 - 20 : anchorY - totalH / 2 + 10;
    if (pal0 === PAL.printout) printoutSlip(cin, anchorX, align, cy, maxWidth, totalH, vis);
    else if (pal0 === PAL.washi || pal0 === PAL.washiNight) poemSlip(cin, anchorX, align, cy, maxWidth, totalH, vis, pal0 === PAL.washiNight);
    else if (pal0 === PAL.bandRed || pal0 === PAL.bandInk || pal0 === PAL.bandGold || pal0 === PAL.bandBlue) banderole(cin, anchorX, align, cy, maxWidth, totalH, vis);
    else if (pal0 === PAL.print) printSlip(cin, anchorX, align, cy, maxWidth, totalH, vis);
    else scrim(cin, anchorX, align, cy, maxWidth, totalH, pal0, vis * (drawn[0]?.lay.quiet ? 0.6 : 1));
  }
  for (const d of drawn) drawLine(cin, t, d.lay, d.w, anchorX, place(d), align, look.pulse ?? 0);
  const y = look.place === 'high' ? anchorY + (newest ? blockH(newest.lay) + 12 : 0) : anchorY;
  // backing vocals: an echo under (or over) the lead
  let by = look.place === 'high' ? y + 6 : anchorY + (drawn.length ? 12 : 0) + (drawn.length ? backLays[0]?.lay.size ?? 0 : 0);
  if (!drawn.length) by = anchorY;
  for (const b of backLays) {
    drawLine(cin, t, b.lay, b.w, anchorX, by, align, 0);
    by += blockH(b.lay) + 6;
  }
}

/** dark ink on a light ground: no additive fringes, no black drop shadow */
/** a printed book's grounds (No. 15): ink on a banderole or a pasted slip */
const bookInk = (p: Palette) => p === PAL.bandRed || p === PAL.bandInk || p === PAL.bandGold || p === PAL.bandBlue || p === PAL.print;

const inky = (p: Palette) =>
  p === PAL.paper || p === PAL.printout || p === PAL.washi || p === PAL.bandRed || p === PAL.bandInk || p === PAL.bandGold || p === PAL.bandBlue || p === PAL.print;

/**
 * The printout theme's ground: a torn-off strip of continuous green-bar paper
 * behind the words (cream stock, pale green bands, tractor-feed holes in both
 * margins, perforated top and bottom edges, a soft shadow on the scene).
 */
function printoutSlip(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number) {
  const c = cin.hud;
  const k = Math.min(c.canvas.width, c.canvas.height) / 1080;
  const margin = 34 * k;
  const pw = textW + 2 * margin + 56 * k;
  const ph = h + 30 * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const tooth = 7 * k;
  c.save();
  c.globalAlpha = a;
  c.beginPath();
  c.moveTo(x0, y0);
  for (let px = x0; px < x0 + pw; px += tooth) c.lineTo(Math.min(px + tooth / 2, x0 + pw), y0 + (Math.floor((px - x0) / tooth) % 2 ? 0 : 2.2 * k));
  c.lineTo(x0 + pw, y0);
  c.lineTo(x0 + pw, y0 + ph);
  for (let px = x0 + pw; px > x0; px -= tooth) c.lineTo(Math.max(px - tooth / 2, x0), y0 + ph - (Math.floor((x0 + pw - px) / tooth) % 2 ? 0 : 2.2 * k));
  c.lineTo(x0, y0 + ph);
  c.closePath();
  c.shadowColor = 'rgba(0,0,0,0.6)';
  c.shadowBlur = 26 * k;
  c.shadowOffsetY = 9 * k;
  const paper = c.createLinearGradient(0, y0, 0, y0 + ph);
  paper.addColorStop(0, '#EEF2E6');
  paper.addColorStop(1, '#DDE4D2');
  c.fillStyle = paper;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.clip();
  // green bars, one band per printed line pitch
  const band = 24 * k;
  c.fillStyle = 'rgba(150,196,140,0.32)';
  for (let by = y0 + band * 0.4; by < y0 + ph; by += band * 2) c.fillRect(x0 + margin, by, pw - 2 * margin, band);
  // margin perforations and tractor-feed holes
  c.strokeStyle = 'rgba(90,110,84,0.35)';
  c.lineWidth = Math.max(1, k);
  c.setLineDash([3 * k, 3 * k]);
  for (const mx of [x0 + margin, x0 + pw - margin]) {
    c.beginPath();
    c.moveTo(mx, y0);
    c.lineTo(mx, y0 + ph);
    c.stroke();
  }
  c.setLineDash([]);
  c.fillStyle = 'rgba(12,12,14,0.92)';
  const pitch = 22 * k;
  for (const hx of [x0 + margin / 2, x0 + pw - margin / 2])
    for (let hy = y0 + pitch / 2; hy < y0 + ph; hy += pitch) {
      c.beginPath();
      c.arc(hx, hy, 4.2 * k, 0, Math.PI * 2);
      c.fill();
    }
  c.restore();
}

/**
 * The washi themes' ground: a poem slip printed into the woodblock print (no
 * shadow: it's part of the print): flat title-slip yellow (or dark ink at
 * night) with seeded paper fibres, a double sumi keyline, and a Prussian
 * bokashi wiped along the top edge as on ukiyo-e poem slips.
 */
/**
 * The banderole themes' ground: a parchment speech scroll behind the words, as
 * engraved in a 16th–17th-century book. The ribbon waves a little, each end
 * turns back behind itself into a swallowtail, the turned-back ends are a
 * shade darker and hatched like an engraving, an ink keyline runs round it,
 * and it casts a soft shadow on the page. Pure in its size (no time), so it
 * holds still while the words sweep.
 */
function banderole(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number) {
  const c = cin.hud;
  const k = Math.min(c.canvas.width, c.canvas.height) / 1080;
  const bw = textW + 76 * k;
  const bh = h + 30 * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const xL = cx - bw / 2;
  const xR = cx + bw / 2;
  const y0 = cy - bh / 2;
  const amp = Math.min(7 * k, bh * 0.08);
  const wave = (px: number) => amp * Math.sin(((px - xL) / bw) * Math.PI * 2 + 0.6);
  const ink = 'rgba(42,33,26,0.92)';
  const tailW = Math.min(60 * k, bh * 0.9);
  const drop = bh * 0.34;
  const seed = Math.round(bw * 7 + bh * 13);
  c.save();
  c.globalAlpha = a;
  c.lineJoin = 'round';
  // the turned-back tails, behind the body
  for (const side of [-1, 1]) {
    const ex = side < 0 ? xL : xR;
    const ty = y0 + drop + wave(ex);
    const inner = ex - side * 14 * k;
    const outer = ex + side * tailW;
    const notch = ex + side * tailW * 0.62;
    const tail = new Path2D();
    tail.moveTo(inner, ty);
    tail.lineTo(outer, ty + 2 * k);
    tail.lineTo(notch, ty + bh * 0.5);
    tail.lineTo(outer, ty + bh - 2 * k);
    tail.lineTo(inner, ty + bh);
    tail.closePath();
    c.shadowColor = 'rgba(0,0,0,0.30)';
    c.shadowBlur = 14 * k;
    c.shadowOffsetY = 4 * k;
    c.fillStyle = '#D8C495';
    c.fill(tail);
    c.shadowColor = 'rgba(0,0,0,0)';
    c.save();
    c.clip(tail);
    // engraved hatching on the shaded underside
    c.strokeStyle = 'rgba(42,33,26,0.55)';
    c.lineWidth = Math.max(0.7, 0.9 * k);
    for (let hy = ty - bh; hy < ty + 2 * bh; hy += 4.2 * k) {
      c.beginPath();
      c.moveTo(Math.min(inner, outer) - 4 * k, hy);
      c.lineTo(Math.max(inner, outer) + 4 * k, hy + side * 0.45 * tailW);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = ink;
    c.lineWidth = 1.5 * k;
    c.stroke(tail);
    // the fold where the ribbon turns under
    c.beginPath();
    c.moveTo(ex, y0 + bh + wave(ex));
    c.lineTo(inner, ty + bh);
    c.lineTo(ex, ty + bh - 6 * k);
    c.closePath();
    c.fillStyle = '#A8925F';
    c.fill();
    c.stroke();
  }
  // the body
  const N = 48;
  c.beginPath();
  for (let i = 0; i <= N; i++) {
    const px = xL + (bw * i) / N;
    if (i === 0) c.moveTo(px, y0 + wave(px));
    else c.lineTo(px, y0 + wave(px));
  }
  for (let i = N; i >= 0; i--) {
    const px = xL + (bw * i) / N;
    c.lineTo(px, y0 + bh + wave(px));
  }
  c.closePath();
  c.shadowColor = 'rgba(0,0,0,0.32)';
  c.shadowBlur = 18 * k;
  c.shadowOffsetY = 5 * k;
  const g = c.createLinearGradient(0, y0, 0, y0 + bh);
  g.addColorStop(0, '#F4E8C6');
  g.addColorStop(0.7, '#EEDDB3');
  g.addColorStop(1, '#E2CC98');
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // parchment fibre and the engraver's shading along the lower edge (it curves away from the light)
  c.strokeStyle = 'rgba(120,92,50,0.10)';
  c.lineWidth = Math.max(0.6, 0.8 * k);
  const nf = Math.round((bw * bh) / (1100 * k * k));
  for (let i = 0; i < nf; i++) {
    const fx = xL + hash(seed + i * 3) * bw;
    const fy = y0 + hash(seed + i * 3 + 1) * bh;
    const len = (5 + 14 * hash(seed + i * 3 + 2)) * k;
    c.beginPath();
    c.moveTo(fx, fy);
    c.lineTo(fx + len, fy + (hash(seed + i * 7) - 0.5) * 3 * k);
    c.stroke();
  }
  // short engraved strokes standing on the lower edge, longer where the ribbon dips away from the light
  c.strokeStyle = 'rgba(42,33,26,0.30)';
  c.lineWidth = Math.max(0.6, 0.8 * k);
  c.beginPath();
  for (let px = xL + 3 * k; px < xR - 3 * k; px += 3.4 * k) {
    const dip = 0.5 - 0.5 * Math.sin(((px - xL) / bw) * Math.PI * 2 + 0.6);
    const len = (2.5 + 6 * dip + 2 * hash(seed + Math.round(px))) * k;
    const yb = y0 + bh + wave(px) - 1.5 * k;
    c.moveTo(px, yb);
    c.lineTo(px + 0.8 * k, yb - len);
  }
  c.stroke();
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 1.7 * k;
  c.stroke();
  c.restore();
}

/**
 * The print theme's ground: a slip of laid paper pasted onto the scene, its
 * edges cut by hand (not quite square), chain lines showing through, a
 * printer's rule above and below the text block, and a soft shadow.
 */
function printSlip(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number) {
  const c = cin.hud;
  const k = Math.min(c.canvas.width, c.canvas.height) / 1080;
  const pw = textW + 64 * k;
  const ph = h + 46 * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const seed = Math.round(pw * 5 + ph * 11);
  const j = (i: number) => (hash(seed + i) - 0.5) * 3 * k;
  c.save();
  c.globalAlpha = a;
  c.beginPath();
  c.moveTo(x0 + j(1), y0 + j(2));
  c.lineTo(x0 + pw + j(3), y0 + j(4));
  c.lineTo(x0 + pw + j(5), y0 + ph + j(6));
  c.lineTo(x0 + j(7), y0 + ph + j(8));
  c.closePath();
  c.shadowColor = 'rgba(0,0,0,0.34)';
  c.shadowBlur = 16 * k;
  c.shadowOffsetY = 4 * k;
  c.fillStyle = '#EFE4C8';
  c.fill();
  c.shadowColor = 'rgba(0,0,0,0)';
  c.save();
  c.clip();
  // chain lines (about 25 mm apart on the sheet) and a little foxing
  c.strokeStyle = 'rgba(150,125,85,0.10)';
  c.lineWidth = 1.2 * k;
  for (let px = x0 + 18 * k; px < x0 + pw; px += 38 * k) {
    c.beginPath();
    c.moveTo(px, y0);
    c.lineTo(px + 1.5 * k, y0 + ph);
    c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    c.fillStyle = `rgba(190,150,90,${0.06 + 0.08 * hash(seed + 40 + i)})`;
    c.beginPath();
    c.arc(x0 + hash(seed + 50 + i) * pw, y0 + hash(seed + 60 + i) * ph, (1.5 + 4 * hash(seed + 70 + i)) * k, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  // the printer's rules
  c.fillStyle = 'rgba(30,26,22,0.85)';
  c.fillRect(x0 + 18 * k, y0 + 11 * k, pw - 36 * k, 1.6 * k);
  c.fillRect(x0 + 18 * k, y0 + ph - 13 * k, pw - 36 * k, 1.6 * k);
  c.restore();
}

function poemSlip(cin: Cinema, x: number, align: string, cy: number, textW: number, h: number, a: number, night: boolean) {
  const c = cin.hud;
  const k = Math.min(c.canvas.width, c.canvas.height) / 1080;
  const pw = textW + 68 * k;
  const ph = h + 40 * k;
  const cx = align === 'center' ? x : align === 'left' ? x + textW / 2 : x - textW / 2;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;
  const ink = night ? '#CFC4AE' : '#1A1714';
  c.save();
  c.globalAlpha = a;
  c.fillStyle = night ? '#2A2622' : '#F3E6BF';
  c.fillRect(x0, y0, pw, ph);
  c.save();
  c.beginPath();
  c.rect(x0, y0, pw, ph);
  c.clip();
  // the bokashi: Prussian blue wiped along the top, fading out over ~18% of the slip
  const bk = c.createLinearGradient(0, y0, 0, y0 + ph * 0.18);
  bk.addColorStop(0, night ? 'rgba(80,110,170,0.45)' : 'rgba(31,58,104,0.55)');
  bk.addColorStop(1, 'rgba(31,58,104,0)');
  c.fillStyle = bk;
  c.fillRect(x0, y0, pw, ph * 0.18);
  // kozo fibres, seeded by the slip's size so they hold still
  c.strokeStyle = night ? 'rgba(240,230,210,0.07)' : 'rgba(120,96,60,0.10)';
  c.lineWidth = Math.max(0.6, 0.8 * k);
  const n = Math.round((pw * ph) / (900 * k * k));
  const seed = Math.round(pw * 7 + ph * 13);
  for (let i = 0; i < n; i++) {
    const fx = x0 + hash(seed + i * 3) * pw;
    const fy = y0 + hash(seed + i * 3 + 1) * ph;
    const ang = (hash(seed + i * 3 + 2) - 0.5) * 2.2;
    const len = (6 + 18 * hash(seed + i * 5)) * k;
    c.beginPath();
    c.moveTo(fx, fy);
    c.quadraticCurveTo(fx + Math.cos(ang) * len * 0.5, fy + Math.sin(ang) * len * 0.5 + 2 * k, fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    c.stroke();
  }
  c.restore();
  // the double keyline
  c.strokeStyle = ink;
  c.lineWidth = 2.6 * k;
  c.strokeRect(x0 + 1.3 * k, y0 + 1.3 * k, pw - 2.6 * k, ph - 2.6 * k);
  c.lineWidth = 1 * k;
  c.strokeRect(x0 + 7 * k, y0 + 7 * k, pw - 14 * k, ph - 14 * k);
  c.restore();
}

function scrim(cin: Cinema, x: number, align: string, cy: number, w: number, h: number, pal: Palette, a: number) {
  const c = cin.hud;
  const cx = align === 'center' ? x : align === 'left' ? x + w / 2 : x - w / 2;
  const rx = w * 0.62 + 120;
  const ry = h * 0.9 + 70;
  c.save();
  c.globalAlpha = a;
  c.translate(cx, cy);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, pal.scrim);
  g.addColorStop(0.55, pal.scrim.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.55})`));
  // fade to the scrim's own colour at zero alpha (fading to transparent black rings grey on paper)
  g.addColorStop(1, pal.scrim.replace(/[\d.]+\)$/, '0)'));
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

function drawLine(cin: Cinema, t: number, lay: Laid, win: ReturnType<typeof windowOf>, ax: number, ay: number, align: string, pulse: number) {
  const c = cin.hud;
  const g = cin.glow;
  const { line, rows, size, font, pal, quiet } = lay;
  const inP = easeOut(seg(t, win.appear, win.appear + 0.32));
  const outP = seg(t, Math.max(win.vanish - 0.28, win.end), win.vanish);
  if (inP <= 0 || outP >= 1) return;
  const words = line.words;
  // which word is being sung (the last one that has started)
  let cur = -1;
  for (let i = 0; i < words.length; i++) if (t >= words[i].t0 - 0.03) cur = i;
  setFont(c, font, size);
  setFont(g, font, size);
  c.textBaseline = 'alphabetic';
  g.textBaseline = 'alphabetic';
  const rise = (1 - inP) * size * 0.45 - outP * size * 0.5;
  // entrance: a thin light line sweeps across the line as it arrives
  const sw = seg(t, win.appear, win.appear + 0.42);
  if (sw > 0 && sw < 1 && !quiet) {
    const r0 = rows[rows.length - 1];
    const rx0 = align === 'center' ? ax - r0.width / 2 : align === 'left' ? ax : ax - r0.width;
    const wmax = Math.max(...rows.map((r) => r.width));
    const lx = rx0 - 30 + (wmax + 60) * easeOut(sw);
    const ly = ay + r0.y + size * 0.26;
    for (const ctx of [c, g]) {
      ctx.save();
      ctx.globalAlpha = Math.sin(sw * Math.PI) * (ctx === g ? 0.8 : 0.9);
      const lg = ctx.createLinearGradient(lx - 260, 0, lx, 0);
      lg.addColorStop(0, 'rgba(0,0,0,0)');
      lg.addColorStop(1, pal.accent);
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 260, ly, 260, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(lx - 3, ly - 1, 6, 4);
      ctx.restore();
    }
  }
  let cursor: { x: number; y: number; w: number; a: number } | null = null;
  rows.forEach((row) => {
    const rx = align === 'center' ? ax - row.width / 2 : align === 'left' ? ax : ax - row.width;
    const ry = ay + row.y + rise;
    row.words.forEach((rw, k) => {
      const w = words[rw.i];
      const x = rx + rw.x;
      const stagger = seg(t, win.appear + k * 0.022, win.appear + k * 0.022 + 0.3);
      const alphaIn = easeOut(stagger) * (1 - outP);
      if (alphaIn <= 0) return;
      const started = t >= w.t0 - 0.03;
      const dur = Math.max(0.12, Math.min(1.6, (w.t1 ?? w.t0 + 0.3) - w.t0));
      const fill = started ? clamp01((t - (w.t0 - 0.03)) / dur) : 0;
      const age = t - w.t0;
      const pop = started ? Math.exp(-Math.max(0, age) / 0.09) : 0;
      const isCur = rw.i === cur;
      // entrance blur, per word; the exit blur stays light (outP²) so a line reads until it goes
      const blur = (1 - stagger) * 6 + outP * outP * 3;
      c.save();
      c.globalAlpha = alphaIn;
      if (blur > 0.3) c.filter = `blur(${blur.toFixed(1)}px)`;
      const sc = 1 + pop * (quiet ? 0.06 : 0.14);
      const cx0 = x + rw.w / 2;
      c.translate(cx0, ry);
      c.scale(sc, sc);
      c.translate(-cx0, -ry);
      // chromatic split converging on the onset
      if (pop > 0.05 && !quiet) {
        const d = pop * size * 0.09;
        c.globalCompositeOperation = cin.portrait || inky(pal) ? 'source-over' : 'lighter';
        c.globalAlpha = alphaIn * pop * 0.8;
        c.fillStyle = pal.fringeA;
        c.fillText(rw.text, x - d, ry);
        c.fillStyle = pal.fringeB;
        c.fillText(rw.text, x + d, ry);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = alphaIn;
      }
      // depth: display type is extruded (a stack of offset copies), serif gets a soft drop
      const deep = font.family === 'Big Shoulders Display' && !quiet;
      if (deep) {
        const layers = 6;
        const dx = size * 0.011;
        const dy = size * 0.016;
        c.fillStyle = pal.deep;
        for (let L = layers; L >= 1; L--) c.fillText(rw.text, x + dx * L, ry + dy * L);
      }
      // unsung: dim ghost (read ahead)
      c.fillStyle = pal.dim;
      c.fillText(rw.text, x, ry);
      // sung part: karaoke fill sweeping through the word, hot at the leading edge
      if (fill > 0) {
        const fw = (rw.w + size * 0.1) * fill;
        c.save();
        c.beginPath();
        c.rect(x - size, ry - size * 1.3, fw + size, size * 1.9);
        c.clip();
        if (!deep) {
          c.shadowColor = inky(pal) ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.6)';
          c.shadowBlur = size * 0.22;
          c.shadowOffsetY = size * 0.04;
        }
        const edge = x + fw;
        const gr = c.createLinearGradient(edge - size * 1.6, 0, edge, 0);
        gr.addColorStop(0, pal.lit);
        gr.addColorStop(1, fill < 1 ? pal.hot : pal.lit);
        c.fillStyle = gr;
        c.fillText(rw.text, x, ry);
        c.restore();
        // the light blade at the sweep edge
        if (fill < 1 && !quiet) {
          c.save();
          const bx = x + fw;
          const bg = c.createLinearGradient(0, ry - size * 0.95, 0, ry + size * 0.2);
          bg.addColorStop(0, 'rgba(255,255,255,0)');
          bg.addColorStop(0.5, inky(pal) ? pal.accent : '#FFFFFF');
          bg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = bg;
          c.globalAlpha = alphaIn * 0.9;
          c.fillRect(bx - 1.2, ry - size * 0.95, 2.4, size * 1.15);
          c.restore();
        }
      }
      c.restore();
      // bloom: the word being sung glows in the HDR overlay
      if (fill > 0 && (isCur || pop > 0.02)) {
        const glowA = (isCur ? 0.32 + 0.3 * pulse : 0) + pop * 0.7;
        g.save();
        g.globalAlpha = Math.min(1, glowA) * alphaIn * (quiet ? 0.5 : 1);
        // the bloom leaves with the line (blurred and faded alike), never as a lone crisp word
        if (outP > 0) g.filter = `blur(${(outP * outP * 3).toFixed(1)}px)`;
        g.beginPath();
        g.rect(x - size, ry - size * 1.3, (rw.w + size * 0.1) * fill + size, size * 1.9);
        g.clip();
        g.translate(cx0, ry);
        g.scale(sc, sc);
        g.translate(-cx0, -ry);
        g.fillStyle = pal.glow;
        g.fillText(rw.text, x, ry);
        g.restore();
        // on a printed book's scroll or slip (No. 15) the fill edge sheds a quill's ink specks,
        // kept on the paper (stroked sparks read as scratches across the page)
        if (isCur && fill < 1 && !quiet && bookInk(pal)) {
          const ex = x + rw.w * fill;
          g.save();
          g.fillStyle = pal.lit;
          for (let s = 0; s < 4; s++) {
            const seed = rw.i * 31 + s * 7 + Math.floor(t * 12);
            g.globalAlpha = alphaIn * (0.35 + 0.35 * hash(seed + 3));
            g.beginPath();
            g.arc(ex + (hash(seed) - 0.3) * size * 0.22, ry - size * (0.12 + 0.42 * hash(seed + 2)), size * (0.018 + 0.03 * hash(seed + 1)), 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
        } else if (isCur && fill < 1 && !quiet) {
          const ex = x + rw.w * fill;
          g.save();
          g.globalAlpha = alphaIn;
          g.strokeStyle = pal.accent;
          g.lineWidth = 1.6;
          for (let s = 0; s < 7; s++) {
            const seed = rw.i * 31 + s * 7 + Math.floor(t * 24);
            const a = (hash(seed) - 0.5) * 2.4 - 1.57;
            const len = size * (0.12 + 0.3 * hash(seed + 1));
            const oy = ry - size * (0.1 + 0.6 * hash(seed + 2));
            g.beginPath();
            g.moveTo(ex, oy);
            g.lineTo(ex + Math.cos(a) * len, oy + Math.sin(a) * len);
            g.stroke();
          }
          g.restore();
        }
      }
      if (isCur) cursor = { x, y: ry, w: rw.w, a: alphaIn };
    });
  });
  // the singing cursor: a light bar gliding under the current word
  if (cursor && !quiet) {
    const cr = cursor as { x: number; y: number; w: number; a: number };
    const w = words[cur];
    const into = seg(t, w.t0 - 0.03, w.t0 + 0.09);
    const prev = cur > 0 ? findWord(rows, cur - 1, ax, ay + rise, align) : null;
    let bx = cr.x;
    let bw = cr.w;
    if (prev && prev.y === cr.y) {
      bx = prev.x + (cr.x - prev.x) * easeOut(into);
      bw = prev.w + (cr.w - prev.w) * easeOut(into);
    }
    const by = cr.y + size * 0.2;
    c.save();
    c.globalAlpha = cr.a * 0.95;
    c.fillStyle = pal.accent;
    c.fillRect(bx, by, bw, Math.max(2, size * 0.05));
    c.restore();
    g.save();
    g.globalAlpha = cr.a * 0.55;
    g.fillStyle = pal.glow;
    g.fillRect(bx, by, bw, Math.max(3, size * 0.06));
    g.restore();
  }
}

function findWord(rows: Laid['rows'], i: number, ax: number, ay: number, align: string) {
  for (const row of rows) {
    const rx = align === 'center' ? ax - row.width / 2 : align === 'left' ? ax : ax - row.width;
    for (const rw of row.words) if (rw.i === i) return { x: rx + rw.x, y: ay + row.y, w: rw.w };
  }
  return null;
}
