import { CardSection, INK, CLEAR, cardsEye, type Region, type Picture, type Ink } from '../../../heroes/sd-cards.ts';
import { SEATS, SECTIONS, BOWL, AISLES, bowlPoint } from '../../../heroes/sd-stadium.ts';
import { SHARED, D_BRIDGE } from '../copy.ts';
import { seatLine, seatLineFit, SEAT_LINE, typeScript } from './a-font.ts';
import { markSplits } from './a-font.ts';
import { layoutOf as aLayoutOf } from './a-pics.ts';
import { chantLine, layoutOf as bLayoutOf, standLine } from './b-pics.ts';
import type { StuntSpacing } from './a-pics.ts';

/**
 * THE BRIDGE'S AND THE QUARTER'S CARD PICTURES (builder D), painted with B's stunt helpers (heroes/sd-cards.ts).
 * Every word comes from copy.ts (SHARED.disagree, SHARED.chant): split here only into lines that each sit inside
 * one band of the stand (a line of text never crosses the promenade or the balcony).
 *
 *   THE FAR STAND for the bridge is the WEST stand's straight (u 0.654–0.846), read from the east stand's camera
 *   platform (cardsEye(0.75)); seen from there its south end (lower u) is on the left.
 *   jobs      LEFT half orange: AI TAKES / OUR JOBS + a worker frowning at a robot; RIGHT half violet: AI MAKES /
 *             US RICHER + a worker smiling at a robot. Equal halves; neither wins.
 *   robots    the split turns: the UPPER tier violet NO KILLER ROBOTS, the LOWER tier orange ROBOTS, NOT PEOPLE, /
 *             ON THE FRONT LINE. Only the two quadrants whose side changes flip: the lines of disagreement cross.
 *   anything  every pair of sections round the bowl a harmless dispute, both sides side by side (CATS | DOGS,
 *             PINEAPPLE ON PIZZA: YES | NO, TEA | COFFEE, EARLY BIRD | NIGHT OWL), each its own colours.
 *   live      every stand: WE'D RATHER (upper tier) / LIVE (lower back), white on the chant's red.
 *   chant     the quarter's SHUT IT DOWN! on the west stand (white on red), as B's chorus pictures.
 */

/** the band-0 aisle nearest the west stand's middle: the seam between the jobs halves runs down it (B2's close) */
export const SEAM_AISLE = AISLES.filter((a) => a.band === 0).reduce((b, a) => (Math.abs(a.u - 0.75) < Math.abs(b.u - 0.75) ? a : b));
/** the far stand of the bridge and the quarter (the west straight) and its halves and tiers */
export const WEST_U = { u0: 0.664, mid: SEAM_AISLE.u, u1: 0.836 };
/**
 * In 9:16 the lens sees only a slice of the far stand at a legible size, so every word must sit inside that slice
 * (the director's rule: every word on the stands whole in frame, in both aspects). The portrait programs paint
 * everything into PORTRAIT_U: the disputes, the chant, WE'D RATHER LIVE, and (sweep 2026-10-30 #10) the jobs halves
 * (the slice's halves either side of the seam aisle) and the robot tiers, which used to keep the whole straight under
 * a lens widened to hold it: their words came out tiny, cut at both edges.
 */
export const PORTRAIT_U = { u0: 0.692, u1: 0.808 };
/** 9:16's jobs halves and robot tiers: a slice either side of the seam aisle (u ≈ 0.740, where the halves meet), each
 *  side wide enough that every word of the split pictures falls between two aisles (OUR · JOBS, US · RICHER, ON THE ·
 *  FRONT · LINE; narrower, a word or two always had an aisle through it: JOB·S, RI·CHER, FRO·NT) */
const SPLIT_SIDE = { left: 0.07, right: 0.075 };
export const SPLIT_P = { u0: SEAM_AISLE.u - SPLIT_SIDE.left, u1: SEAM_AISLE.u + SPLIT_SIDE.right };
export interface WestRegions {
  portrait: boolean;
  /** the u span the pictures use (the straight in 16:9, the slice in 9:16) */
  u0: number;
  u1: number;
  WEST: Region;
  WEST_L: Region;
  WEST_R: Region;
  WEST_TOP: Region;
  WEST_BOT: Region;
}
export function westRegions(portrait: boolean): WestRegions {
  const f = cardsEye(0.75);
  const sx = portrait ? '-p' : '';
  const [u0, u1] = portrait ? [PORTRAIT_U.u0, PORTRAIT_U.u1] : [WEST_U.u0, WEST_U.u1];
  // the split pictures (jobs, robots): 9:16 on SPLIT_P
  const [s0, s1] = portrait ? [SPLIT_P.u0, SPLIT_P.u1] : [WEST_U.u0, WEST_U.u1];
  return {
    portrait,
    u0,
    u1,
    WEST: { u0, u1, from: f, name: `d-west${sx}` },
    WEST_L: { u0: s0, u1: WEST_U.mid, from: f, name: `d-west-l${sx}` },
    WEST_R: { u0: WEST_U.mid, u1: s1, from: f, name: `d-west-r${sx}` },
    WEST_TOP: { u0: s0, u1: s1, tiers: [1], from: f, name: `d-west-top${sx}` },
    WEST_BOT: { u0: s0, u1: s1, tiers: [0], from: f, name: `d-west-bot${sx}` },
  };
}
/** the 16:9 regions (kept for callers that don't vary by aspect) */
export const { WEST, WEST_L, WEST_R, WEST_TOP, WEST_BOT } = westRegions(false);

/**
 * PORTRAIT reading: a 9:16 frame can't hold the whole far stand at a legible size, so in portrait the wides aim
 * at the part being read and sweep along it (left to right, as it's read). westAim(u, v) is the point on the west
 * stand at (u, v) where the cards are held; sweepU(t, t0, t1, uA, uB) eases u from uA to uB over [t0, t1].
 */
export const westAim = (u: number, v = 0.46) => bowlPoint(u, v, 0.8);
export function sweepU(t: number, t0: number, t1: number, uA: number, uB: number) {
  const x = Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0)));
  const e = x * x * (3 - 2 * x);
  return uA + (uB - uA) * e;
}
/** the halves' centres (u) for portrait */
export const HALF_U = { l: (0.664 + 0.75) / 2, r: (0.75 + 0.836) / 2 };

/** the colours of the two sides (the bridge's disagreements; neither is red: nobody is told to stop) */
export const SIDE = { a: INK.orange, b: INK.violet };
/** the words and arrows on each side's stock (sweep 8: white on orange was the film's hardest read, under one warm bank) */
export const SIDE_WORD = { a: INK.black, b: INK.white };
/** how much the bridge's lines favour bigger letters over one more aisle at a syllable (b-pics › standLine; the distance and the dark need size) */
const BRIDGE_LETTER = { size: 7, width: 4 };
/** the robot war's lines (sweep 10 round 3): the chorus stunts' gaps (b-pics › STAND_LINE) are cells of the north end's
 *  fine pictures; on this stand a cell is about a seat, and a three-cell letter gap and a ten-cell word gap cost a
 *  line its letters' size. These lines take their own, so SEND ROBOTS, / NOT PEOPLE fill their bands */
const ROBOT_LINE: Partial<StuntSpacing> = { gap: 2, word: 5, wordGaps: 2.2 };
/** `&sdbridge=0`: the robot war's cards as before sweep 10 round 3 (the violet upper tier, the chorus gaps; the copy's new second line stays) */
const BRIDGE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('sdbridge') !== '0';
/**
 * THE ROBOT WAR'S SIDES (sweep 10 round 3): the upper tier was violet with NO KILLER ROBOTS in white, sixteen letters
 * in the stand's shallowest band: thin white threads on violet, the half of the pair that explains "robot war", and
 * the critic could not read it. Thin DARK strokes hold up (the cards' gaps close them), thin bright ones break into
 * dots. So the upper tier is the orange side with black words, and the violet side, whose words are white, takes the
 * lower tier's two deep bands (and a shorter line, copy.ts › SHARED.disagree.robots, so they are big). It also
 * matches "jobs": orange worries, violet expects good of it. [upper, lower]: the stock and the words' ink
 */
const ROBOT_SIDES = BRIDGE_ON
  ? { top: [SIDE.a, SIDE_WORD.a] as [Ink, Ink], bot: [SIDE.b, SIDE_WORD.b] as [Ink, Ink] }
  : { top: [SIDE.b, SIDE_WORD.b] as [Ink, Ink], bot: [SIDE.a, SIDE_WORD.a] as [Ink, Ink] };
/** 16:9's split pictures, one line of a band: the stunt designer's line (a-pics › bandWords, letters): every letter's box
 *  on cards only, the aisles in the word gaps (sweep 8: words stretched over a run of sections let aisles through them) */
function lettered(p: Picture, cards: CardSection, R: Region, band: number, str: string, ink: Ink, id: string, sp: Partial<StuntSpacing> = {}, clear: [number, number] = [0, 0]) {
  const L = aLayoutOf(cards, R);
  const y0 = L.band[band][0] / L.aspect + 1;
  const y1 = L.band[band][1] / L.aspect - 1;
  let x0 = L.bx[band][0] + 2;
  let x1 = L.bx[band][1] - 2;
  let M = bLayoutOf(cards.regionMap(R), false);
  // (`clear`: whole sections of the band kept free of letters at its left and right ends, the robot halves' seam:
  // the line is set on the sections left, as if the band ended there)
  const secs = M.secs?.[band as 0 | 1 | 2]?.filter(([a, b]) => b - a >= 4);
  if ((clear[0] || clear[1]) && M.secs && secs && secs.length > clear[0] + clear[1]) {
    const kept = secs.slice(clear[0], secs.length - clear[1]);
    M = { ...M, secs: { ...M.secs, [band]: kept } };
    x0 = Math.max(x0, kept[0][0]);
    x1 = Math.min(x1, kept[kept.length - 1][1] + 1);
  }
  if (!standLine(p, M, band as 0 | 1 | 2, markSplits(str, D_BRIDGE.splits), { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ink, BRIDGE_LETTER.size, BRIDGE_LETTER.width, sp)) bandWords(p, cards, R, band, str, ink, id);
}

/** a picture's rows (cells, y down) holding a band's seats */
export function bandRows(cards: CardSection, R: Region, band: number): [number, number] {
  const b = bandBox(cards, R, band);
  return [b.y0, b.y1];
}
/**
 * the cells of a picture that hold a band's seats: rows y0..y1 and, inside them, the columns x0..x1 where that
 * band's seats actually are (a farther band projects narrower from the viewpoint, so its text must sit in its own
 * columns or it runs off the seats at both ends)
 */
export function bandBox(cards: CardSection, R: Region, band: number) {
  const m = cards.regionMap(R);
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (let k = 0; k < m.idx.length; k++) {
    if (SEATS.band[m.idx[k]] !== band) continue;
    x0 = Math.min(x0, m.px[k]);
    x1 = Math.max(x1, m.px[k]);
    y0 = Math.min(y0, m.py[k]);
    y1 = Math.max(y1, m.py[k]);
  }
  if (y0 > y1) return { x0: 0, x1: 0, y0: 0, y1: 0 };
  return { x0: Math.ceil(x0 * m.w), x1: Math.floor(x1 * m.w), y0: Math.floor(y0 * m.h), y1: Math.ceil(y1 * m.h) };
}

/** split a phrase into two lines at the word gap nearest its middle */
export function halves(s: string): [string, string] {
  const w = s.split(' ');
  let best = 1;
  let bd = 1e9;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

/** text inside a band's seats (its rows, and the columns its seats project to), with margins (cells) */
function bandText(p: Picture, box: { x0: number; x1: number; y0: number; y1: number }, str: string, ink: Ink, id: string, o: { maxLines?: number; margin?: number } = {}) {
  const mx = o.margin ?? 3;
  const pad = 1;
  p.text(str, { x: box.x0 + mx, y: box.y0 + pad, w: box.x1 - box.x0 - mx * 2, h: box.y1 - box.y0 - pad * 2 }, ink, { id, maxLines: o.maxLines ?? 1 });
}

export interface CellBox {
  sec: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/**
 * the sections of a band that lie in a region (at least MIN_SEATS of their seats in it), left to right as read,
 * each with the cells its seats cover. Card stunts are designed round the aisles: a word sits in a section (or a
 * run of sections), never with an aisle through its middle by accident.
 */
const MIN_SEATS = 380;
export function sectionBoxes(cards: CardSection, R: Region, band: number): CellBox[] {
  const m = cards.regionMap(R);
  const by = new Map<number, { n: number; x0: number; x1: number; y0: number; y1: number; sx: number }>();
  for (let k = 0; k < m.idx.length; k++) {
    const i = m.idx[k];
    if (SEATS.band[i] !== band) continue;
    const sec = SEATS.sec[i];
    const b = by.get(sec) ?? { n: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, sx: 0 };
    b.n++;
    b.sx += m.px[k];
    b.x0 = Math.min(b.x0, m.px[k]);
    b.x1 = Math.max(b.x1, m.px[k]);
    b.y0 = Math.min(b.y0, m.py[k]);
    b.y1 = Math.max(b.y1, m.py[k]);
    by.set(sec, b);
  }
  return [...by.entries()]
    .filter(([, b]) => b.n >= MIN_SEATS)
    .sort((a, b) => a[1].sx / a[1].n - b[1].sx / b[1].n)
    .map(([sec, b]) => ({ sec, x0: Math.ceil(b.x0 * m.w), x1: Math.floor(b.x1 * m.w), y0: Math.floor(b.y0 * m.h), y1: Math.ceil(b.y1 * m.h) }));
}
/**
 * a line of words laid into a band's sections: each word gets its own run of sections (as many as divide evenly),
 * the runs centred; more words than sections share them. Falls back to the whole band when it has no full section.
 */
function bandWords(p: Picture, cards: CardSection, R: Region, band: number, str: string, ink: Ink, id: string) {
  const S = sectionBoxes(cards, R, band);
  let words = str.split(' ');
  if (!S.length) return bandText(p, bandBox(cards, R, band), str, ink, id);
  // more words than sections: join the shortest neighbours until they fit
  while (words.length > S.length) {
    let best = 0;
    let bl = 1e9;
    for (let i = 0; i < words.length - 1; i++) {
      const l = words[i].length + words[i + 1].length;
      if (l < bl) {
        bl = l;
        best = i;
      }
    }
    words = [...words.slice(0, best), words[best] + ' ' + words[best + 1], ...words.slice(best + 2)];
  }
  // each word a run of sections in proportion to its length (at least one), all the band's sections used
  const N = S.length;
  const want = words.map((w) => w.length + 1);
  const tot = want.reduce((a, b) => a + b, 0);
  const spans = want.map((l) => Math.max(1, Math.floor((l / tot) * N)));
  while (spans.reduce((a, b) => a + b, 0) < N) {
    // give the spare sections to the words that are shortest of their share
    let k = 0;
    let worst = -1e9;
    for (let i = 0; i < spans.length; i++) {
      const d = (want[i] / tot) * N - spans[i];
      if (d > worst) {
        worst = d;
        k = i;
      }
    }
    spans[k]++;
  }
  while (spans.reduce((a, b) => a + b, 0) > N) spans[spans.indexOf(Math.max(...spans))]--;
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
  let at = 0;
  for (const sp of spans) {
    const a = S[at];
    const b = S[Math.min(N - 1, at + sp - 1)];
    boxes.push({ x0: a.x0, x1: b.x1, y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) });
    at += sp;
  }
  // one letter size for the whole line: the smallest any word fits at
  const mx = 2;
  const pad = 1;
  const fitBox = (b: (typeof boxes)[number]) => ({ x: b.x0 + mx, y: b.y0 + pad, w: b.x1 - b.x0 - mx * 2, h: b.y1 - b.y0 - pad * 2 });
  let size = 1e9;
  words.forEach((w, k) => (size = Math.min(size, p.clone().text(w, fitBox(boxes[k]), ink, { id: `${id}-probe${k}` }).size)));
  const maxRows = size / (6 * p.aspect * 1.35);
  words.forEach((w, k) => p.text(w, fitBox(boxes[k]), ink, { id: `${id}-${k}`, maxRows }));
}

/**
 * the worker and the robot, face to face, each in its own section (apparent space, boxes of cells): the worker in a
 * hard hat, frowning (mood −1) or smiling (+1); the robot with a square head, an antenna, round eyes and a grille
 */
function workerAndRobot(p: Picture, wb: { x: number; y: number; w: number; h: number }, rb: { x: number; y: number; w: number; h: number }, mood: number, face: Ink, hat: Ink, ink: Ink) {
  // fn draws in a unit s with the figure's centre at x = cx·s (the worker 0.55, the robot 1.89)
  const draw = (box: typeof wb, cx: number, fn: (c: CanvasRenderingContext2D, s: number, ox: number, oy: number) => void, k: Ink) =>
    p.shape((c, _W, _H, kx, ky) => {
      const bw = box.w * kx;
      const bh = box.h * ky;
      const s = Math.min(bh * 0.95, bw * 0.95);
      fn(c, s, box.x * kx + bw / 2 - cx * s, box.y * ky + (bh - s) / 2);
    }, k);
  // the worker's face (a round head) and his hard hat
  draw(wb, 0.55, (c, s, ox, oy) => {
    c.beginPath();
    c.ellipse(ox + 0.55 * s, oy + 0.58 * s, 0.33 * s, 0.38 * s, 0, 0, Math.PI * 2);
    c.fill();
  }, face);
  draw(wb, 0.55, (c, s, ox, oy) => {
    c.beginPath();
    c.ellipse(ox + 0.55 * s, oy + 0.36 * s, 0.36 * s, 0.24 * s, 0, Math.PI, 0);
    c.fill();
    c.fillRect(ox + 0.12 * s, oy + 0.33 * s, 0.86 * s, 0.07 * s);
  }, hat);
  draw(wb, 0.55, (c, s, ox, oy) => {
    c.lineWidth = 0.075 * s;
    c.lineCap = 'round';
    for (const ex of [0.44, 0.68]) {
      c.beginPath();
      c.arc(ox + ex * s, oy + 0.56 * s, 0.055 * s, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    if (mood < 0) c.arc(ox + 0.56 * s, oy + 0.9 * s, 0.16 * s, Math.PI * 1.2, Math.PI * 1.8);
    else c.arc(ox + 0.56 * s, oy + 0.66 * s, 0.17 * s, Math.PI * 0.2, Math.PI * 0.8);
    c.stroke();
  }, ink);
  // the robot's head: a square with an antenna and ear bolts; two big round eyes and a grille mouth of three bars
  draw(rb, 1.89, (c, s, ox, oy) => {
    c.fillRect(ox + 1.55 * s, oy + 0.24 * s, 0.68 * s, 0.68 * s);
    c.fillRect(ox + 1.87 * s, oy + 0.04 * s, 0.05 * s, 0.22 * s);
    c.beginPath();
    c.arc(ox + 1.895 * s, oy + 0.05 * s, 0.07 * s, 0, Math.PI * 2);
    c.fill();
    c.fillRect(ox + 1.47 * s, oy + 0.5 * s, 0.1 * s, 0.16 * s);
    c.fillRect(ox + 2.21 * s, oy + 0.5 * s, 0.1 * s, 0.16 * s);
  }, face);
  draw(rb, 1.89, (c, s, ox, oy) => {
    for (const ex of [1.72, 2.06]) {
      c.beginPath();
      c.arc(ox + ex * s, oy + 0.46 * s, 0.1 * s, 0, Math.PI * 2);
      c.fill();
    }
    c.fillRect(ox + 1.66 * s, oy + 0.68 * s, 0.46 * s, 0.07 * s);
    c.fillRect(ox + 1.66 * s, oy + 0.81 * s, 0.46 * s, 0.07 * s);
    for (const gx of [1.66, 1.85, 2.04]) c.fillRect(ox + gx * s, oy + 0.68 * s, 0.08 * s, 0.2 * s);
  }, ink);
}

/** cells between the worker and the robot when they share one section (9:16) */
const JOBS_SHARE_GAP = 2;
/** the jobs pictures: [left, right] (9:16: the slice's halves, V's WEST_L / WEST_R, without their words: jobsInks) */
export function jobsPictures(cards: CardSection, V: WestRegions = westRegions(false)): [Picture, Picture] {
  const [aL, bL] = SHARED.disagree.jobs;
  const out: Picture[] = [];
  for (const [R, str, ground, mood] of [
    [V.WEST_L, aL, SIDE.a, -1],
    [V.WEST_R, bL, SIDE.b, 1],
  ] as const) {
    const p = cards.picture(R).fill(ground);
    if (!V.portrait) {
      const [l1, l2] = halves(str);
      const ink = ground === SIDE.a ? SIDE_WORD.a : SIDE_WORD.b;
      lettered(p, cards, R, 2, l1, ink, `bridge/jobs-${mood}-1`);
      lettered(p, cards, R, 1, l2, ink, `bridge/jobs-${mood}-2`);
    }
    // the worker and the robot, each in a section of the front band (the worker on the left, facing the robot); a
    // half with one whole section of it (9:16's slice) shares that section between them
    const S0 = sectionBoxes(cards, R, 0);
    const k0 = Math.max(0, Math.floor((S0.length - 2) / 2));
    const cell = (b: CellBox | undefined) => (b ? { x: b.x0 + 2, y: b.y0 + 1, w: b.x1 - b.x0 - 4, h: b.y1 - b.y0 - 2 } : { x: 0, y: 0, w: 1, h: 1 });
    if (S0.length >= 2 || !S0.length) workerAndRobot(p, cell(S0[k0]), cell(S0[k0 + 1] ?? S0[k0]), mood, INK.white, INK.gold, INK.black);
    else {
      const c = cell(S0[0]);
      const half = (c.w - JOBS_SHARE_GAP) / 2;
      workerAndRobot(p, { ...c, w: half }, { ...c, x: c.x + half + JOBS_SHARE_GAP, w: half }, mood, INK.white, INK.gold, INK.black);
    }
    out.push(p);
  }
  return [out[0], out[1]];
}

/**
 * THE BICKER (sweep 8, the beat after "jobs"): each half calls the other wrong across the seam, a fat arrow in the front
 * band aimed over the aisle at the other half. It replaced a close of two people pointing across the aisle, which showed
 * the near figures' faces and hands too big to hold up. [left, right]; 9:16 lettered on its seats (bickerInks)
 */
export function bickerPictures(cards: CardSection, V: WestRegions = westRegions(false)): [Picture, Picture] {
  const sides = [
    [V.WEST_L, SHARED.disagree.bicker[0], SIDE.a, 1],
    [V.WEST_R, SHARED.disagree.bicker[1], SIDE.b, -1],
  ] as const;
  return sides.map(([R, words, ground, dir], k) => {
    const p = cards.picture(R).fill(ground);
    if (!V.portrait) {
      lettered(p, cards, R, 2, words[0], ground === SIDE.a ? SIDE_WORD.a : SIDE_WORD.b, `bridge/bicker-${k}-1`);
      lettered(p, cards, R, 1, words[1], ground === SIDE.a ? SIDE_WORD.a : SIDE_WORD.b, `bridge/bicker-${k}-2`);
    }
    // the arrow across the front band, its head at the seam
    const b = bandBox(cards, R, 0);
    p.shape((c, _W, _H, kx, ky) => {
      const y0 = (b.y0 + 2) * ky;
      const y1 = (b.y1 - 2) * ky;
      const ym = (y0 + y1) / 2;
      const h = y1 - y0;
      const xTip = (dir > 0 ? b.x1 - 3 : b.x0 + 3) * kx;
      const xTail = (dir > 0 ? b.x0 + 4 : b.x1 - 4) * kx;
      const neck = xTip - dir * h * 0.75;
      c.beginPath();
      c.moveTo(xTip, ym);
      c.lineTo(neck, y0);
      c.lineTo(neck, ym - h * 0.2);
      c.lineTo(xTail, ym - h * 0.2);
      c.lineTo(xTail, ym + h * 0.2);
      c.lineTo(neck, ym + h * 0.2);
      c.lineTo(neck, y1);
      c.closePath();
      c.fill();
    }, ground === SIDE.a ? SIDE_WORD.a : SIDE_WORD.b);
    return p;
  }) as [Picture, Picture];
}
/** 9:16's bicker: [left, right] seat inks */
export function bickerInks(cards: CardSection, V: WestRegions): [Uint8Array, Uint8Array] {
  const pics = bickerPictures(cards, V);
  const [l, r] = SHARED.disagree.bicker;
  return [seatPicture(cards, V.WEST_L, pics[0], [[2, l[0]], [1, l[1]]], SIDE_WORD.a), seatPicture(cards, V.WEST_R, pics[1], [[2, r[0]], [1, r[1]]], SIDE_WORD.b)];
}

/**
 * 9:16's split pictures as every seat's ink (sweep 2026-10-30 #10): the slice's halves and tiers are a section and a
 * half wide, where a typeface's letters break up on the grid (and d-pics' bandWords lets an aisle through a word
 * that spans two sections), so the words are lettered in SEAT space in the stunt's block capitals, a card per stroke
 * (a-font › seatLine, spaced round the aisles, as 9:16's thesis), over the pictures' grounds and figures. The trailing
 * commas are dropped (the lyric carries them).
 */
/** 9:16's seat lines that don't fit at the film's spacing try these before the letters are run together (round 4: NO
 *  KILLER ROBOTS, 14 letters on a tier three sections wide, read NOKILLERROBOTS): tighter gaps, then the narrow cut
 *  of the capitals too. A word gap stays at least `word` seats */
const SEAT_TIGHT = [{ ...SEAT_LINE, gap: 1, word: 4 }, { ...SEAT_LINE, gap: 1, word: 3 }];
function seatPicture(cards: CardSection, R: Region, p: Picture, lines: [number, string, ('u' | 'l')?][], ink: Ink = INK.white, tight = false): Uint8Array {
  const inks = new Uint8Array(SEATS.count).fill(CLEAR);
  const m = cards.regionMap(R);
  for (let q = 0; q < m.idx.length; q++) inks[m.idx[q]] = p.at(m.px[q], m.py[q]);
  for (const [band, str, part] of lines) {
    const acc = { rowOf: (x: number) => Math.round(SEATS.v[x] * 84), uOf: (x: number) => SEATS.u[x], secOf: (x: number) => SEATS.sec[x] };
    let seats = Array.from(m.idx).filter((x) => SEATS.band[x] === band);
    // a deep band holds two lines: `u` the upper half of its rows, `l` the lower
    if (part) {
      const rows = [...new Set(seats.map(acc.rowOf))].sort((a, b) => a - b);
      const mid = rows[Math.floor(rows.length / 2)];
      seats = seats.filter((x) => (part === 'u' ? acc.rowOf(x) >= mid : acc.rowOf(x) < mid));
    }
    const t = str.replace(/[,.]$/, '');
    let w = tight ? seatLineFit(seats, t, ink, acc) : seatLine(seats, t, ink, acc);
    if (!w) for (const sp of SEAT_TIGHT) if ((w = seatLineFit(seats, t, ink, acc, sp) ?? seatLineFit(seats, t, ink, acc, sp, { narrow: true }))) break;
    w ??= seatLine(seats, t, ink, acc);
    for (const [seat, k] of w) inks[seat] = k;
  }
  return inks;
}
/** 9:16's jobs halves: [left, right] seat inks (V's WEST_L / WEST_R) */
export function jobsInks(cards: CardSection, V: WestRegions): [Uint8Array, Uint8Array] {
  const pics = jobsPictures(cards, V);
  const [l, r] = SHARED.disagree.jobs.map((s) => halves(s));
  return [seatPicture(cards, V.WEST_L, pics[0], [[2, l[0]], [1, l[1]]], SIDE_WORD.a), seatPicture(cards, V.WEST_R, pics[1], [[2, r[0]], [1, r[1]]], SIDE_WORD.b)];
}
/** the robot war's lower line split at the comma that ends its first clause: "ROBOTS, NOT PEOPLE," / "ON THE FRONT LINE" */
function robotLines(): [string, string, string] {
  const [a, b] = SHARED.disagree.robots;
  const k = b.indexOf(', ON ');
  const [b1, b2] = k > 0 ? [b.slice(0, k + 1), b.slice(k + 2)] : halves(b);
  return [a, b1, b2];
}
/** 9:16's robot tiers: [upper, lower] seat inks (V's WEST_TOP / WEST_BOT) */
export function robotsInks(cards: CardSection, V: WestRegions): [Uint8Array, Uint8Array] {
  const [a, b1, b2] = robotLines();
  return [seatPicture(cards, V.WEST_TOP, cards.picture(V.WEST_TOP).fill(ROBOT_SIDES.top[0]), [[2, a]], ROBOT_SIDES.top[1], BRIDGE_ON), seatPicture(cards, V.WEST_BOT, cards.picture(V.WEST_BOT).fill(ROBOT_SIDES.bot[0]), [[1, b1], [0, b2]], ROBOT_SIDES.bot[1])];
}

/**
 * 9:16's ROBOT WAR, ONE HALF AT A TIME (sweep 10 round 6; `&sdrobot=0` shows the before: both messages across the
 * slice whole, a band a fifth of the frame high over a black pitch, NOKILLERROBOTS run together). As 9:16's jobs
 * shot (bridge.ts › HALVES_P): the orange side's message stands on the LEFT half, a word a tier (NO / KILLER /
 * ROBOTS), the violet side's on the RIGHT half (SEND / ROBOTS / NOT / PEOPLE: the deep lower tier holds two lines),
 * the same sides as "jobs". The lens holds the left half from the second "You", as it flips (`at` s after "You"),
 * and cuts to the right half `cut` s after "robot", as that half's flip lands. Only for lines of three or four
 * words in the stunt's capitals: a Japanese or Chinese line keeps the slice whole (robotsHalfInks answers null).
 */
export const ROBOT_HALVES_P = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdrobot') !== '0', at: 0.02, cut: 0.5 };
/** a message a word a tier: three words on the balcony, the middle tier and the lower tier; of four, the last two
 *  share the lower tier (its upper rows and its lower rows) */
function tierWords(s: string): [number, string, ('u' | 'l')?][] | null {
  const w = s.split(' ').filter(Boolean);
  if (typeScript(s) || w.length < 3 || w.length > 4) return null;
  return w[3] ? [[2, w[0]], [1, w[1]], [0, w[2], 'u'], [0, w[3], 'l']] : [[2, w[0]], [1, w[1]], [0, w[2]]];
}
/** 9:16's robot halves: [left, right] seat inks (V's WEST_L / WEST_R), or null when the words don't split a word a tier */
export function robotsHalfInks(cards: CardSection, V: WestRegions): [Uint8Array, Uint8Array] | null {
  if (!ROBOT_HALVES_P.on) return null;
  const [a, b] = SHARED.disagree.robots.map(tierWords);
  if (!a || !b) return null;
  return [seatPicture(cards, V.WEST_L, cards.picture(V.WEST_L).fill(SIDE.a), a, SIDE_WORD.a), seatPicture(cards, V.WEST_R, cards.picture(V.WEST_R).fill(SIDE.b), b, SIDE_WORD.b)];
}

/**
 * 16:9's ROBOT WAR ON THE HALVES (sweep 10, round 8; `&sdrobotw=0` shows the before). The upper tier held NO KILLER
 * ROBOTS, fourteen letters in one-card strokes along the balcony, beside SEND ROBOTS, / NOT PEOPLE in bold on the
 * lower tier's two bands: the first message of the pair was the one a viewer could not read. And both tiers span
 * both halves, so the cards had to go back to the jobs words at the cut before the tiers could flip over them: a
 * second of AI TAKES OUR JOBS while "robot war" was sung. 16:9 now does what 9:16 does: the orange side's message
 * on the LEFT half and the violet side's on the RIGHT, the same sides as "jobs", a word a band from the balcony
 * down (`halfLines`). The left half wipes down over YOU'RE WRONG `at` s after the second "You" (the cut), the right
 * half over the reply under "robot": no step back, and the camera holds (bridge.ts › ROBOT_PUSH_W). English only: a
 * Japanese or Chinese message has no three or four words to stack and keeps the tiers (its lines need the width).
 * The words are copy.ts › SHARED.disagree.robots, split at their spaces; ROBOT_LINE their spacing. `threshold`: how
 * much of a card a stroke must cover to turn it, by side and band from the pitch up (0.5 is the stunt's; lower
 * fattens a line that came out in one-card strokes: KILLER across its aisle, and NOT PEOPLE, ten places on a half).
 */
export const ROBOT_HALVES = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdrobotw') !== '0',
  at: 0.02,
  threshold: { a: [0.5, 0.4, 0.5], b: [0.36, 0.5, 0.5] },
  /** round 9 (`&sdrobotno=0` shows the before): NO stood hard against SEND on the balcony, the same height, no gap:
   *  read across, the stand said NO SEND. `clear` is how many whole sections each side keeps free of letters at the
   *  seam, by side and band from the pitch up: the orange side's NO moves a section away, over the KIL of KILLER,
   *  and a plain orange section parts the two messages */
  seam: { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdrobotno') !== '0', clear: { a: [0, 0, 1], b: [0, 0, 0] } },
  /** round 9, second run (`&sdrobotsplit=0` shows the before): the violet side's last two words shared the lower
   *  band, so the joke's end (NOT PEOPLE in English) came out one card a stroke beside the bold ROBOTS. With `tail`
   *  a four-word message on that side stacks its first two words on the balcony and its last two a band each */
  split: { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdrobotsplit') !== '0', tail: { a: false, b: true } },
};
/** a message's lines on a 16:9 half, [band, text]: three or four words in the stunt's capitals, a word a band from
 *  the balcony down (the last two of four share the lower band, the widest); anything else has no such lines */
function halfLines(s: string): [number, string][] | null {
  const w = s.split(' ').filter(Boolean);
  if (typeScript(s) || w.length < 3 || w.length > 4) return null;
  return [[2, w[0]], [1, w[1]], [0, w.slice(2).join(' ')]];
}
/** a four-word message with its last two words a band each (ROBOT_HALVES.split): [balcony: the first two, middle:
 *  the third, lower: the fourth]; anything else as halfLines */
function halfLinesTail(s: string): [number, string][] | null {
  const w = s.split(' ').filter(Boolean);
  if (typeScript(s) || w.length !== 4) return halfLines(s);
  return [[2, w.slice(0, 2).join(' ')], [1, w[2]], [0, w[3]]];
}
/** 16:9's robot halves: [left, right] pictures (WEST_L the orange side, WEST_R the violet), or null (ROBOT_HALVES
 *  off, or a message that does not stack: the tiers, as before) */
export function robotsHalfPictures(cards: CardSection): [Picture, Picture] | null {
  if (!ROBOT_HALVES.on) return null;
  const V = westRegions(false);
  const SP = ROBOT_HALVES.split;
  const [a, b] = SHARED.disagree.robots.map((m, k) => (SP.on && (k ? SP.tail.b : SP.tail.a) ? halfLinesTail(m) : halfLines(m)));
  if (!a || !b) return null;
  const S = ROBOT_HALVES.seam;
  const paint = (R: Region, ground: Ink, ink: Ink, lines: [number, string][], thr: number[], clear: number[], right: boolean, id: string) => {
    const p = cards.picture(R).fill(ground);
    for (const [band, str] of lines) {
      const c = S.on ? clear[band] : 0;
      lettered(p, cards, R, band, str, ink, `${id}-${band}`, { ...ROBOT_LINE, threshold: thr[band] }, right ? [c, 0] : [0, c]);
    }
    return p;
  };
  return [paint(V.WEST_L, SIDE.a, SIDE_WORD.a, a, ROBOT_HALVES.threshold.a, S.clear.a, false, 'bridge/robots-l'), paint(V.WEST_R, SIDE.b, SIDE_WORD.b, b, ROBOT_HALVES.threshold.b, S.clear.b, true, 'bridge/robots-r')];
}

/** the robot-war pictures (16:9, before round 8 and `&sdrobotw=0`): [upper tier, lower tier] */
export function robotsPictures(cards: CardSection): [Picture, Picture] {
  const { WEST_TOP, WEST_BOT } = westRegions(false);
  const [a, b1, b2] = robotLines();
  const top = cards.picture(WEST_TOP).fill(ROBOT_SIDES.top[0]);
  const sp = BRIDGE_ON ? ROBOT_LINE : {};
  lettered(top, cards, WEST_TOP, 2, a, ROBOT_SIDES.top[1], 'bridge/robots-top', sp);
  const bot = cards.picture(WEST_BOT).fill(ROBOT_SIDES.bot[0]);
  lettered(bot, cards, WEST_BOT, 1, b1, ROBOT_SIDES.bot[1], 'bridge/robots-bot-1', sp);
  lettered(bot, cards, WEST_BOT, 0, b2, ROBOT_SIDES.bot[1], 'bridge/robots-bot-2', sp);
  return [top, bot];
}

/**
 * THE PATCHWORK ("anything"). SHARED.disagree.anything comes in pairs, each a harmless dispute's two sides:
 * 0 CATS | 1 DOGS · 2 PINEAPPLE ON PIZZA: YES | 3 …: NO · 4 TEA | 5 COFFEE · 6 EARLY BIRD | 7 NIGHT OWL.
 *   - the WEST stand (the money shot) carries CATS | DOGS in its upper tier (ANY_WEST) and, below it, PINEAPPLE ON
 *     PIZZA? with YES | NO under it (PIZZA), the seams on different aisles (the lines of disagreement cross);
 *   - every other section round the bowl carries one side of a short dispute, its other side in the section beside it.
 */
const ANY_LOOK: Record<number, [Ink, Ink]> = {
  0: [INK.gold, INK.black],
  1: [INK.violet, INK.white],
  2: [INK.orange, INK.white],
  3: [INK.white, INK.orange],
  4: [INK.white, INK.green],
  5: [INK.green, INK.white],
  6: [INK.gold, INK.black],
  7: [INK.violet, INK.gold],
};
/** the west stand's disputes: band, the u its seam aisle is nearest, [left subject, right subject] */
export const ANY_WEST: { band: number; seamU: number; seamP: number; pair: [number, number] }[] = [{ band: 2, seamU: 0.79, seamP: 0.75, pair: [0, 1] }];
/**
 * the pineapple dispute (copy.ts › D_BRIDGE.pizza): the question across band 1, YES | NO in band 0 split at an
 * aisle (that seam doesn't line up with CATS | DOGS's above), the answers on the two sides' colours
 */
export const PIZZA = { qBand: 1, aBand: 0, seamU: 0.755, seamP: 0.75, q: [INK.gold, INK.black] as [Ink, Ink] };
/**
 * 16:9's PINEAPPLE QUESTION ON WHOLE SECTIONS (sweep 10, round 6, second run; `&sdpine=0` shows the before). The
 * question's band ran from the west stand's u0 to its u1, and both fall inside a section of the middle tier: the
 * section's other part kept its neighbour's dispute, so the question's first and last letters stood on a slanted
 * edge of violet stripes and PINEAPPLE read INEAPPLE (the critic's row 6). Its band now runs out to the next aisle
 * at each end, so the gold ground and the letters stand on whole sections.
 */
export const PIZZA_WHOLE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdpine') !== '0' };
/**
 * 9:16's MIDDLE TIER OF THE DISPUTES (sweep 10, round 6, second run; `&sdtea=0` shows the before). The pineapple
 * question runs across the whole slice, nineteen characters: in a phone frame its letters were about 12 px tall and
 * could not be read at all (the critic's rows 5 and 6), between CATS | DOGS and YES | NO, which read. 9:16's slice
 * now carries a third plain dispute there instead, one side a half as the tiers above and below it: `pair` of
 * SHARED.disagree.anything (4 TEA | 5 COFFEE, the pair the rest of the bowl already holds), split at the aisle
 * nearest `seamP`. The pineapple question stays 16:9's.
 */
export const ANY_MID_P = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdtea') !== '0', pair: [4, 5] as [number, number], seamP: 0.742 };
/** the short disputes round the rest of the bowl (pairs of SHARED.disagree.anything) */
const ANY_ROUND = [0, 4, 6];

/** a band's v range (B's regions select by v) */
function bandV(b: number) {
  const B = BOWL.bands[b];
  return { v0: (B.vrow - 0.5) / BOWL.vrowMax, v1: (B.vrow + BOWL.rows - 0.5) / BOWL.vrowMax };
}
/** the aisle of a band nearest u */
function aisleNear(band: number, u: number) {
  return AISLES.filter((a) => a.band === band).reduce((b, a) => (Math.abs(a.u - u) < Math.abs(b.u - u) ? a : b));
}
/** a dispute's lines: "PINEAPPLE ON PIZZA: YES" → "PINEAPPLE ON PIZZA:" / "YES" */
const anyLines = (s: string) => (s.includes(': ') ? s.replace(': ', ':\n') : s.replace(' ', '\n'));

/** every seat's ink for the patchwork (built once) */
export function anythingInks(cards: CardSection, V: WestRegions = westRegions(false)): Uint8Array {
  const inks = new Uint8Array(SEATS.count).fill(CLEAR);
  const subj = SHARED.disagree.anything;
  const put = (R: Region, k: number, maxLines: number, band = -1) => {
    const [ground, ink] = ANY_LOOK[k];
    const p = cards.picture(R).fill(ground);
    const str = subj[k];
    // a one-word side fills its band's sections (between the aisles); a long one takes two lines over them
    if (band >= 0 && !str.includes(' ')) bandWords(p, cards, R, band, str, ink, `bridge/any-${R.name}`);
    else {
      const S = band >= 0 ? sectionBoxes(cards, R, band) : [];
      const b = S.length ? { x0: S[0].x0, x1: S[S.length - 1].x1, y0: Math.min(...S.map((q) => q.y0)), y1: Math.max(...S.map((q) => q.y1)) } : band >= 0 ? bandBox(cards, R, band) : { x0: 0, x1: p.w, y0: 0, y1: p.h };
      p.text(maxLines > 1 ? anyLines(str) : str, { x: b.x0 + 1, y: b.y0 + 1, w: b.x1 - b.x0 - 2, h: b.y1 - b.y0 - 2 }, ink, { id: `bridge/any-${R.name}`, maxLines });
    }
    const m = cards.regionMap(R);
    for (let q = 0; q < m.idx.length; q++) inks[m.idx[q]] = p.at(m.px[q], m.py[q]);
  };
  // round the bowl: each section one side, its neighbour the other
  for (let band = 0; band < BOWL.bands.length; band++) {
    const B = BOWL.bands[band];
    for (let s = 0; s < B.sections; s++) {
      const sec = B.first + s;
      const pair = ANY_ROUND[(Math.floor(s / 2) + band) % ANY_ROUND.length];
      const k = pair + (s % 2);
      put({ secs: [sec], name: `d-any-${sec}` }, k, subj[k].includes(' ') ? 2 : 1);
    }
  }
  // the west stand's three big disputes (over the patchwork there)
  const sx = V.portrait ? '-p' : '';
  const midP = V.portrait && ANY_MID_P.on;
  for (const D of midP ? [...ANY_WEST, { band: PIZZA.qBand, seamU: ANY_MID_P.seamP, seamP: ANY_MID_P.seamP, pair: ANY_MID_P.pair }] : ANY_WEST) {
    const seam = aisleNear(D.band, V.portrait ? D.seamP : D.seamU).u;
    const v = bandV(D.band);
    const from = cardsEye(0.75);
    put({ u0: V.u0, u1: seam, ...v, from, name: `d-anyw-${D.band}-l${sx}` }, D.pair[0], 2, D.band);
    put({ u0: seam, u1: V.u1, ...v, from, name: `d-anyw-${D.band}-r${sx}` }, D.pair[1], 2, D.band);
  }
  // the pineapple question over its two answers
  const from = cardsEye(0.75);
  const word = (R: Region, band: number, str: string, ground: Ink, ink: Ink) => {
    const p = cards.picture(R).fill(ground);
    bandWords(p, cards, R, band, str, ink, `bridge/pizza-${R.name}`);
    const m = cards.regionMap(R);
    for (let q = 0; q < m.idx.length; q++) inks[m.idx[q]] = p.at(m.px[q], m.py[q]);
  };
  // (16:9: out to the next aisle of its band at each end, PIZZA_WHOLE)
  const outTo = (u: number, dir: -1 | 1) => {
    const A = AISLES.filter((a) => a.band === PIZZA.qBand && (dir < 0 ? a.u <= u + 1e-4 : a.u >= u - 1e-4));
    return A.length ? A.reduce((b, a) => (Math.abs(a.u - u) < Math.abs(b.u - u) ? a : b)).u : u;
  };
  const [q0, q1] = !V.portrait && PIZZA_WHOLE.on ? [outTo(V.u0, -1), outTo(V.u1, 1)] : [V.u0, V.u1];
  if (!midP) word({ u0: q0, u1: q1, ...bandV(PIZZA.qBand), from, name: `d-pizza-q${sx}${q0 !== V.u0 || q1 !== V.u1 ? '-w' : ''}` }, PIZZA.qBand, D_BRIDGE.pizza.q, PIZZA.q[0], PIZZA.q[1]);
  const pseam = aisleNear(PIZZA.aBand, V.portrait ? PIZZA.seamP : PIZZA.seamU).u;
  word({ u0: V.u0, u1: pseam, ...bandV(PIZZA.aBand), from, name: `d-pizza-y${sx}` }, PIZZA.aBand, D_BRIDGE.pizza.yes, SIDE.a, INK.white);
  word({ u0: pseam, u1: V.u1, ...bandV(PIZZA.aBand), from, name: `d-pizza-n${sx}` }, PIZZA.aBand, D_BRIDGE.pizza.no, SIDE.b, INK.white);
  return inks;
}

/** the four stands (regions) for a bowl-wide picture, each read from its opposite stand */
export const STANDS: Region[] = [
  { u0: 0.846, u1: 0.154, from: cardsEye(0.0), name: 'd-stand-n' },
  { u0: 0.154, u1: 0.346, from: cardsEye(0.25), name: 'd-stand-e' },
  { u0: 0.346, u1: 0.654, from: cardsEye(0.5), name: 'd-stand-s' },
  { u0: 0.654, u1: 0.846, from: cardsEye(0.75), name: 'd-stand-w' },
];

/** WE'D RATHER LIVE on every stand: the seats' inks (built once) */
export function liveInks(cards: CardSection, portrait = false): Uint8Array {
  const inks = new Uint8Array(SEATS.count).fill(INK.red);
  const [l1, l2] = SHARED.disagree.agree.split(' ').length >= 3 ? [SHARED.disagree.agree.split(' ').slice(0, -1).join(' '), SHARED.disagree.agree.split(' ').slice(-1)[0]] : halves(SHARED.disagree.agree);
  const mids = [0, 0.25, 0.5, 0.75];
  const half = (PORTRAIT_U.u1 - PORTRAIT_U.u0) / 2;
  STANDS.forEach((R0, i) => {
    const R: Region = portrait ? { u0: (mids[i] - half + 1) % 1, u1: (mids[i] + half) % 1, from: R0.from, name: `${R0.name}-p` } : R0;
    const p = cards.picture(R).fill(INK.red);
    // 16:9 lettered round the aisles (sweep 8: stretched over sections, a card per stroke, it thinned out at 139 and 150)
    const line = portrait ? bandWords : lettered;
    line(p, cards, R, 2, l1, INK.white, `bridge/live-${i}-1`);
    line(p, cards, R, 1, l2, INK.white, `bridge/live-${i}-2`);
    const m = cards.regionMap(R);
    for (let q = 0; q < m.idx.length; q++) inks[m.idx[q]] = p.at(m.px[q], m.py[q]);
  });
  return inks;
}

/**
 * THE REVEAL'S WORDS IN THE CHANT'S LETTERS (sweep 10, round 10; 16:9 only; `&sdrevtype=0` on the page's address shows
 * the before). The quarter's SHUT IT / DOWN! was set by `lettered` (the bridge's line setter: weight 700, the bridge's
 * letter gap and size score). At this stand's 10-11 rows a letter, its S came out with both bowls closed by cards (the
 * top tier read "8HUT IT") and the score pressed DOWN into one section, with no room for its "!" before the aisle, so
 * the "!" was dropped (it never fit). Now each line is set as the choruses set their chant words (b-pics › chantLine:
 * chorus 3's SHUT, round 9): every letter on cards only, the "!" kept with its word, a cheap aisle between letters,
 * and the letters in `counter` (the closed-counter set plus S) allowed a little more width so their bowls stay open.
 * The words and where they are cut are unchanged (l1 / l2 below); a Japanese or Chinese line is drawn as before.
 */
const REVEAL_TYPE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdrevtype') !== '0', counter: 'DOQ0S' };
/** the quarter's chant on the west stand: SHUT IT DOWN! white on red, two lines in the two big bands */
export function chantPicture(cards: CardSection, V: WestRegions = westRegions(false)): Picture {
  const { WEST } = V;
  const p = cards.picture(WEST).fill(INK.red);
  const words = SHARED.chant.split(' ');
  const l1 = words.slice(0, 2).join(' ');
  const l2 = words.slice(2).join(' ');
  // (REVEAL_TYPE: an English chant only; a Japanese or Chinese chant, cut however its table cuts it, is drawn as before)
  const line = V.portrait ? bandWords : REVEAL_TYPE.on && !typeScript(SHARED.chant) ? chantLettered : lettered;
  line(p, cards, WEST, 2, l1, INK.white, 'quarter/chant-1');
  line(p, cards, WEST, 1, l2, INK.white, 'quarter/chant-2');
  return p;
}
/** REVEAL_TYPE: a line in the chant's letters on the band's measured cells (lettered's box), else as lettered sets it */
function chantLettered(p: Picture, cards: CardSection, R: Region, band: number, str: string, ink: Ink, id: string) {
  const L = aLayoutOf(cards, R);
  const box = { x: L.bx[band][0] + 2, y: L.band[band][0] / L.aspect + 1, w: L.bx[band][1] - 2 - (L.bx[band][0] + 2), h: L.band[band][1] / L.aspect - 1 - (L.band[band][0] / L.aspect + 1) };
  if (!chantLine(p, bLayoutOf(cards.regionMap(R), false), str, box, ink, REVEAL_TYPE.counter)) lettered(p, cards, R, band, str, ink, id);
}

/** the seat column (1–40) of a section nearest a u (for close shots at the seam) */
export function colNearU(sec: number, u: number) {
  const S = SECTIONS[sec];
  const span = (((S.u1 - S.u0) % 1) + 1) % 1;
  const f = ((((u - S.u0) % 1) + 1) % 1) / span;
  return Math.max(1, Math.min(BOWL.cols, Math.round(f * BOWL.cols + 0.5)));
}
