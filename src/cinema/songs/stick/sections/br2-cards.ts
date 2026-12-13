import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { CodexCard, CODEX, rrect, circle, cr, type Pen, type P2 } from '../../../heroes/ps-codex.ts';
import { SegBuilder, LatticeLines } from '../../../heroes/ps-lattice.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { hasCJK, solidScript } from '../../../kit/i18n.ts';
import { PS } from '../palette.ts';
import { BR2 } from '../copy.ts';

/**
 * BRIDGE 2's cards (builder E): codex glyph cards painted with builder A's Pen
 * (heroes/ps-codex.ts), so their ink is the same hand as the figures and draws
 * itself on as the signal reaches it (card.set({ draw })). Authored in cm
 * (a card's drawing box), placed with card.set({ pos, yaw, scale, draw }).
 * Live numbers (the wallet, the follower count) are SDF type (kit/text3d.ts)
 * laid on the card's face; set them in prepare().
 */

const W1 = 1.25;
const W2 = 0.7;
const DISPLAY = '800 {S}px "Big Shoulders Display"';
const SANS = '700 {S}px "Inter Tight"';
const SANS_REG = '500 {S}px "Inter Tight"';
const MONO = '500 {S}px "Martian Mono"';
const SERIF_I = 'italic 500 {S}px "Fraunces"';

/** a codex card frame: a cotton field inside a coloured border band, inked */
function frame(pen: Pen, x0: number, y0: number, x1: number, y1: number, band: string, r = 2.4) {
  const outer = rrect(x0, y0, x1, y1, r);
  pen.fill(outer, band);
  pen.fill(rrect(x0 + 2.2, y0 + 2.2, x1 - 2.2, y1 - 2.2, r * 0.6), CODEX.white);
  pen.ink(outer, W1, true);
  pen.ink(rrect(x0 + 2.2, y0 + 2.2, x1 - 2.2, y1 - 2.2, r * 0.6), W2, true);
}

// ---------------------------------------------------------------- glyphs (Pen, cm)
export function penEnvelope(pen: Pen, cx: number, cy: number, s: number) {
  const w = s;
  const h = s * 0.64;
  const body: P2[] = [
    [cx - w / 2, cy - h / 2],
    [cx + w / 2, cy - h / 2],
    [cx + w / 2, cy + h / 2],
    [cx - w / 2, cy + h / 2],
  ];
  pen.fill(body, CODEX.white);
  pen.ink(body, W1, true);
  pen.ink([[cx - w / 2, cy + h / 2], [cx, cy - h * 0.06], [cx + w / 2, cy + h / 2]], W1);
  pen.ink([[cx - w / 2, cy - h / 2], [cx - w * 0.14, cy + h * 0.02]], W2);
  pen.ink([[cx + w / 2, cy - h / 2], [cx + w * 0.14, cy + h * 0.02]], W2);
  const seal = circle(cx, cy - h * 0.04, s * 0.09);
  pen.fill(seal, CODEX.red, W2);
}
function penHandset(pen: Pen, cx: number, cy: number, s: number) {
  const rot = 0.42;
  const R = (x: number, y: number): P2 => [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
  const grip = cr([R(-0.36 * s, 0.05 * s), R(0, 0.2 * s), R(0.36 * s, 0.05 * s), R(0.3 * s, -0.04 * s), R(0, 0.07 * s), R(-0.3 * s, -0.04 * s)]);
  pen.fill(grip, CODEX.obs, W2);
  for (const sx of [-1, 1]) {
    const [ex, ey] = R(sx * 0.38 * s, -0.07 * s);
    pen.fill(cr([[ex - 0.13 * s, ey + 0.04 * s], [ex + 0.13 * s, ey + 0.04 * s], [ex + 0.11 * s, ey - 0.07 * s], [ex - 0.11 * s, ey - 0.07 * s]]), CODEX.obs, W2);
  }
  // the coiled cord
  const coil: P2[] = [];
  for (let i = 0; i <= 50; i++) {
    const u = i / 50;
    coil.push([cx + 0.2 * s + u * 0.22 * s + Math.cos(u * 26) * 0.035 * s, cy - 0.2 * s - u * 0.2 * s + Math.sin(u * 26) * 0.035 * s]);
  }
  pen.ink(coil, W2 * 0.8);
}
function penOrder(pen: Pen, cx: number, cy: number, s: number) {
  const w = s * 0.66;
  const h = s * 0.88;
  const doc = rrect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 0.8);
  pen.fill(doc, CODEX.white, W1);
  for (let i = 0; i < 5; i++) {
    const y = cy + h * 0.32 - i * h * 0.13;
    pen.ink([[cx - w * 0.34, y], [cx + w * (i === 4 ? -0.02 : 0.34), y]], W2 * 0.8);
  }
  pen.fill(circle(cx + w * 0.18, cy - h * 0.3, s * 0.1), CODEX.red, W2);
}
function penLaunch(pen: Pen, cx: number, cy: number, s: number) {
  // a missile standing in its launch frame: sober, nothing fired
  pen.ink([[cx - s * 0.34, cy - s * 0.44], [cx + s * 0.34, cy - s * 0.44]], W1);
  pen.ink([[cx - s * 0.22, cy - s * 0.44], [cx - s * 0.12, cy + s * 0.18]], W2);
  pen.ink([[cx + s * 0.22, cy - s * 0.44], [cx + s * 0.12, cy + s * 0.18]], W2);
  const body = cr([
    [cx, cy + s * 0.48, 1],
    [cx + s * 0.075, cy + s * 0.3],
    [cx + s * 0.075, cy - s * 0.26, 1],
    [cx + s * 0.15, cy - s * 0.38, 1],
    [cx - s * 0.15, cy - s * 0.38, 1],
    [cx - s * 0.075, cy - s * 0.26, 1],
    [cx - s * 0.075, cy + s * 0.3],
  ]);
  pen.fill(body, CODEX.white, W1);
  pen.fill(rrect(cx - s * 0.075, cy + s * 0.1, cx + s * 0.075, cy + s * 0.17, 0.2), CODEX.red);
}
export function penCoin(pen: Pen, cx: number, cy: number, r: number) {
  pen.fill(circle(cx, cy, r), CODEX.yellow, W1 * 0.8);
  pen.ink(circle(cx, cy, r * 0.62), W2 * 0.7, true);
}

// ---------------------------------------------------------------- the cards
/** the envelope: the email (an envelope glyph and its word) */
export function envelopeCard(cin: Cinema) {
  return new CodexCard(cin, {
    box: [-22, 0, 22, 34],
    res: 14,
    seed: 201,
    paint(pen) {
      frame(pen, -20, 1, 20, 32, CODEX.turquoise);
      penEnvelope(pen, 0, 19, 24);
      pen.text(BR2.email, 0, 4.6, 6.2, { font: DISPLAY });
    },
  });
}

/** the chain of consequences: CALL → ORDER → LAUNCH (k = 0, 1, 2) */
export function chainCard(cin: Cinema, k: number) {
  const band = [CODEX.yellow, CODEX.turquoise, CODEX.red][k];
  return new CodexCard(cin, {
    box: [-20, 0, 20, 46],
    res: 14,
    seed: 210 + k,
    paint(pen) {
      frame(pen, -18, 1, 18, 44, band);
      const g = [penHandset, penOrder, penLaunch][k];
      g(pen, 0, 26, 24);
      pen.text(BR2.chain[k], 0, 5.6, 7, { font: DISPLAY });
    },
  });
}

/** the AI's post (no platform, no logo): a bot avatar ring (the lattice brain floats in it), a name, the words */
export const POST = { box: [-34, 0, 34, 50] as [number, number, number, number], avatar: [-22, 37] as P2, avatarR: 7.6 };
export function postCard(cin: Cinema) {
  return new CodexCard(cin, {
    box: POST.box,
    res: 12,
    seed: 220,
    paint(pen) {
      const outer = rrect(-32, 1, 32, 48, 3.4);
      pen.fill(outer, CODEX.white);
      pen.ink(outer, W1, true);
      // the avatar ring (dark, the lattice brain floats in front of it)
      pen.fill(circle(POST.avatar[0], POST.avatar[1], POST.avatarR), '#0E1426', W1);
      pen.text(BR2.post.name, -12.5, 38.6, 4.6, { font: SANS, align: 'left' });
      // a small badge
      const badge = rrect(-12.5, 31.6, -3.6, 35.4, 0.8);
      pen.fill(badge, '#0E1426');
      pen.text(BR2.post.badge, -8.05, 32.55, 2.6, { font: MONO, col: PS.lattice });
      // the words, two lines
      const words = BR2.post.text.split(' ');
      const half = Math.ceil(words.length / 2);
      pen.text(words.slice(0, half).join(' '), -27, 21.5, 5.4, { font: SANS_REG, align: 'left' });
      pen.text(words.slice(half).join(' '), -27, 14.4, 5.4, { font: SANS_REG, align: 'left' });
      // a hairline and three generic actions (reply, share, like): no logo
      pen.ink([[-28, 9], [28, 9]], W2 * 0.6);
      pen.ink(cr([[-24, 5.6], [-19.6, 5.6], [-19.6, 2.8], [-22, 2.8], [-23.6, 1.8]], false), W2 * 0.7);
      pen.ink([[-6, 3], [-2.4, 5.8], [1.2, 3]], W2 * 0.7);
      pen.ink(cr([[16, 2.4], [13.4, 4.8], [14.6, 6.4], [16, 5.4], [17.4, 6.4], [18.6, 4.8]]), W2 * 0.7);
    },
  });
}

/** a small lattice brain (the mind as an avatar), ruled light: B's line primitive */
export function botBrain(cin: Cinema, r: number) {
  const b = new SegBuilder();
  const rings = 4;
  for (let k = 1; k <= rings; k++) {
    const rr = r * 0.82 * (k / rings);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * 0.1 + (i / 16) * Math.PI * 1.8;
      const w = 1 + 0.12 * Math.sin(i * 2.7 + k * 1.3);
      pts.push(new THREE.Vector3(Math.cos(a) * rr * w * 1.12, -r * 0.08 + Math.sin(a) * rr * w * 0.8, 0));
    }
    b.poly(pts, { kind: 1 });
  }
  b.poly([new THREE.Vector3(0, r * 0.62, 0), new THREE.Vector3(0, -r * 0.3, 0), new THREE.Vector3(r * 0.14, -r * 0.62, 0)], { kind: 2 });
  const ring: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) ring.push(new THREE.Vector3(Math.cos((i / 40) * Math.PI * 2) * r, Math.sin((i / 40) * Math.PI * 2) * r, 0));
  b.poly(ring, { kind: 0 });
  b.window(0, 0, 0.3).window(1, 0.2, 0.9).window(2, 0.6, 1);
  return new LatticeLines(cin, b, { width: 1.5 });
}

/** the gold coin behind the rich man (he is black paper: on the dark sand he needs something to stand against). Drawn
 *  1 m across at scale 1; its foot stands on its origin. No words on it. */
export function richCoinCard(cin: Cinema) {
  return new CodexCard(cin, {
    box: [-52, 0, 52, 104],
    res: 7,
    seed: 233,
    paint(pen) {
      const R = 50;
      const c: P2 = [0, 52];
      pen.fill(circle(c[0], c[1], R), CODEX.yellow, W1 * 1.6);
      pen.ink(circle(c[0], c[1], R * 0.86), W1, true);
      pen.ink(circle(c[0], c[1], R * 0.8), W2, true);
      // the milled rim: short ruled ticks round the edge, the hand of the other cards
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        pen.ink([[c[0] + Math.cos(a) * R * 0.88, c[1] + Math.sin(a) * R * 0.88], [c[0] + Math.cos(a) * R * 0.97, c[1] + Math.sin(a) * R * 0.97]], W2 * 0.8);
      }
    },
  });
}

/** the wallet: its header; the amount is live type (text3d) on its face */
export function walletCard(cin: Cinema) {
  const card = new CodexCard(cin, {
    box: [-26, 0, 26, 30],
    res: 12,
    seed: 230,
    paint(pen) {
      frame(pen, -24, 1, 24, 28, CODEX.yellow);
      pen.text(BR2.wallet.head, 0, 21.4, 3.8, { font: MONO });
      pen.text(BR2.wallet.sub, 0, 4.6, 3.6, { font: SERIF_I });
      penCoin(pen, -17.5, 22.6, 2.6);
      penCoin(pen, 17.5, 22.6, 2.6);
    },
  });
  const amount = text3d(BR2.wallet.amount('0'), { font: 'display', size: 0.115, color: PS.ink, anchorX: 'center', anchorY: 'middle' }) as Text3D;
  amount.position.set(0, 0.125, 0.004);
  card.piece.parts.card.add(amount);
  return { card, amount };
}

/** the document: DOCUMENTED · 2024, two ruled source lines, the handle (once, small); a clean field below for the stamp */
export const DOC = { box: [-24, 0, 24, 44] as [number, number, number, number], stamp: [0, 14] as P2 };
export function docCard(cin: Cinema) {
  return new CodexCard(cin, {
    box: DOC.box,
    res: 12,
    seed: 240,
    paint(pen) {
      const outer = rrect(-22, 1, 22, 42, 1.2);
      pen.fill(outer, CODEX.white, W1);
      pen.text(BR2.doc.head, 0, 35.4, 4.8, { font: DISPLAY });
      pen.ink([[-18, 33], [18, 33]], W2 * 0.7);
      pen.ink([[-18, 30.4], [16, 30.4]], W2 * 0.45);
      pen.ink([[-18, 28], [9, 28]], W2 * 0.45);
      pen.text(BR2.doc.handle, -18, 24, 2.9, { font: MONO, align: 'left' });
      pen.text(BR2.doc.foot, 18, 2.8, 2.2, { font: SERIF_I, align: 'right' });
    },
  });
}

/** a tag's width in Latin characters of `em` em each: its length, with each CJK character (a full em) counted as 1 / em
 *  and each break-mark space of a solid-script language (not drawn) as 0. English: exactly `s.length`. */
function tagLen(s: string, em: number) {
  if (!solidScript() || !hasCJK(s)) return s.length;
  return [...s].reduce((n, ch) => n + (ch === ' ' ? 0 : hasCJK(ch) ? 1 / em : 1), 0);
}

/** a word on a small codex tag (scene labels) */
export function tagCard(cin: Cinema, word: string, o: { band?: string; size?: number; seed?: number; sub?: string; text?: string } = {}) {
  const size = o.size ?? 5;
  // wide enough for the word and its sub-line (counted in Latin characters: 0.52 em each for the word, 0.46 em for the
  // sub; a ja or zh-Hans character is a full em, so it counts as 1 / that share, and a break-mark space, which is not
  // drawn, as none: tagLen. English counts its length, as before)
  const w = Math.max(10, tagLen(word, 0.52) * size * 0.52 + 6, tagLen(o.sub ?? '', 0.46) * size * 0.5 * 0.46 + 5);
  const h = size * (o.sub ? 2.55 : 1.7);
  return new CodexCard(cin, {
    box: [-w / 2 - 1, 0, w / 2 + 1, h + 1],
    res: 16,
    seed: o.seed ?? 250,
    paint(pen) {
      const outer = rrect(-w / 2, 0.5, w / 2, h + 0.5, 1);
      pen.fill(outer, o.band ?? CODEX.white, W2);
      pen.text(word, 0, o.sub ? h * 0.46 : h * 0.26 + 0.5, size, { font: DISPLAY, col: o.text });
      if (o.sub) pen.text(o.sub, 0, h * 0.13, size * 0.5, { font: SERIF_I, col: o.text });
    },
  });
}

/** where the follower count starts (cm on the post's drawing): to the right of the BOT badge on its row (sweep 8: it lay
 *  under the badge, "119,000 FOLLOWERS" half covered) */
export const FOLLOWERS_AT: P2 = [-1.8, 33.5];
/** the follower count (live type) */
export function followerType() {
  return text3d(BR2.post.followers('0'), { font: 'monoMed', size: 0.024, color: '#0E1426', anchorX: 'left', anchorY: 'middle' }) as Text3D;
}
