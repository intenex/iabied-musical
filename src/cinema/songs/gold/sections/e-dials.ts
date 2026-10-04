import * as THREE from 'three';
import { GdBook, INKC, contactShadow, type GdPage } from '../../../heroes/gd-book.ts';
import { burin, outline, rectPts, setType, ellipsePts, ruleOrn, fleuron, type P } from '../../../heroes/gd-print.ts';
import { GdDial } from '../../../heroes/gd-crucible.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { SHARED, E_DIALS, E_END } from '../copy.ts';
import { furniture } from './e-art.ts';
import type { ETimes } from './e-time.ts';

/**
 * THE TWO DIALS and THE END (builder E; the outro from "You were never close").
 *   e-dials  left: THE BROTHER'S DIAL, HOW GOLD IT LOOKS at SO CLOSE, beside it PROTONS 82; on "never" it is turned over
 *            and laid down: THIS DIAL MEASURES COLOUR, NOT GOLD, its thread tied to nothing (gd-crucible flip, rest).
 *            right: THE NEW ALCHEMISTS' DIAL, HOW SAFE IT LOOKS at SO CLOSE, beside it WHAT IT WANTS ?; on "neither" it
 *            too is turned over: THIS DIAL MEASURES MANNERS, NOT MINDS.
 *   e-end    left: the ERRATA page; on "they" the errata slip (SHARED.closing.errata) drops and is pasted in.
 *            right: the colophon: FINIS and the end card (SHARED.endCard), its `next` as the catchword at the foot.
 *
 *   const D = await buildDials(book, T)   (setup)   D.flipped → when the twin lies turned over (the book turns after it)
 *   D.schedule(turn, dur) (the turn to e-end; the slip lands after it)   D.update(t)   D.at(name) → world point
 *   look-at names: 'gold' | 'safe' | 'goldBack' | 'safeBack' | 'dials' | 'errata' | 'endcard' | 'end'
 * Words: copy.ts › E_DIALS, E_END, SHARED.dial, SHARED.protons, SHARED.closing, SHARED.endCard. Times: e-time.ts.
 */

// ---------------------------------------------------------------- tweakables (page cm; s)
/** the dials' pivots on their pages */
export const DIAL_AT = { x: 0, y: 3.4 };
/** turning over: starts this long before the word, takes this long (≥ 1.2 s with rest) */
export const FLIP = { lead: 0.25, dur: 1.45 };
/** the errata slip: where it is pasted (left page of e-end, page cm), its size; it drops from this high (cm) */
export const ERRATA = { x: 0, y: 2.6, w: 14.6, h: 3.2, drop: 9, dur: 0.55 };

export interface Dials {
  flipped: number;
  schedule(turn: number, dur: number): void;
  update(t: number): void;
  at(name: string): THREE.Vector3;
}

/** the printed box beside a dial: what it never measured */
function insideBox(page: GdPage, label: string, value: string, id: string) {
  page.draw((c, S) => {
    const b = rectPts(-3.4, -8.6, 3.4, -4.6);
    outline(c, S, b, 0.065, { closed: true });
    outline(c, S, rectPts(-3.2, -8.4, 3.2, -4.8), 0.022, { closed: true });
    setType(c, S, label, { x: -3.1, y: -4.9, w: 6.2, h: 0.95 }, { id: `${id}-label`, caps: true, size: 0.42, weight: 700, tracking: 0.18, lines: 1 });
    setType(c, S, value, { x: -3.1, y: -5.85, w: 6.2, h: 2.4 }, { id: `${id}-value`, size: 1.6, weight: 760, lines: 1 });
  });
}

function drawDialPage(page: GdPage, head: string, year: string, cap: string, folio: string, id: string) {
  furniture(page, 'THE TWO DIALS', folio, id);
  page.text(head, { x: -9, y: 13.7, w: 18, h: 1.3 }, { caps: true, size: 0.72, weight: 680, tracking: 0.16, lines: 1, id: `${id}-head` });
  page.text(year, { x: -9, y: 12.3, w: 18, h: 0.9 }, { italic: true, size: 0.5, lines: 1, id: `${id}-year` });
  page.text(cap, { x: -9, y: -10.0, w: 18, h: 1.2 }, { italic: true, size: 0.62, lines: 1, id: `${id}-cap` });
  page.draw((c, S) => ruleOrn(c, S, -5, 5, -11.6, 0.03));
}

export async function buildDials(book: GdBook, T: ETimes): Promise<Dials> {
  // ---------- the two dials
  const sp = book.spread('e-dials', { px: 84 });
  drawDialPage(sp.left, E_DIALS.headL, E_DIALS.yearL, E_DIALS.capL, '226', 'gold/dials/L');
  drawDialPage(sp.right, E_DIALS.headR, E_DIALS.yearR, E_DIALS.capR, '227', 'gold/dials/R');
  insideBox(sp.left, E_DIALS.insideL.label, E_DIALS.insideL.value, 'gold/dials/insideL');
  insideBox(sp.right, E_DIALS.insideR.label, E_DIALS.insideR.value, 'gold/dials/insideR');
  const gold = await GdDial.create({ book, page: sp.left, x: DIAL_AT.x, y: DIAL_AT.y, kind: 'gold' });
  const safe = await GdDial.create({ book, page: sp.right, x: DIAL_AT.x, y: DIAL_AT.y, kind: 'safe' });
  gold.set(-1e9, 4);
  safe.set(-1e9, 4);
  const goldFlip = T.never - FLIP.lead, safeFlip = T.neither - FLIP.lead;
  gold.flip(goldFlip, goldFlip + FLIP.dur, { rest: true });
  safe.flip(safeFlip, safeFlip + FLIP.dur, { rest: true });

  // ---------- the end
  const end = book.spread('e-end', { px: 84 });
  const L = end.left, R = end.right;
  furniture(L, 'THE GOLDEN VVORKE', '228', 'gold/end/L');
  L.text(E_END.errataHead, { x: -9, y: 12.8, w: 18, h: 1.8 }, { caps: true, size: 1.0, weight: 680, tracking: 0.22, lines: 1, id: 'gold/end/errata' });
  L.text(E_END.errataSub, { x: -8.5, y: 10.6, w: 17, h: 2.0 }, { italic: true, size: 0.55, lines: 2, id: 'gold/end/errataSub' });
  L.draw((c, S) => {
    ruleOrn(c, S, -5, 5, 7.6, 0.03);
    // the place the slip is pasted: a faint ruled frame (the paste shows a little round it)
    burin(c, S, [[-6, -12.6], [6, -12.6]], 0.02, { taper: 0.2 });
  });
  furniture(R, 'THE GOLDEN VVORKE', '229', 'gold/end/R');
  const E = SHARED.endCard;
  R.text(E_END.finis, { x: -9, y: 13.2, w: 18, h: 1.9 }, { caps: true, size: 1.1, weight: 700, tracking: 0.3, lines: 1, id: 'gold/end/finis' });
  R.draw((c, S) => {
    ruleOrn(c, S, -5, 5, 10.7, 0.035);
    for (const x of [-7.6, 7.6]) fleuron(c, S, x, 10.7, 0.6);
  });
  R.text(E.line1, { x: -8.8, y: 9.4, w: 17.6, h: 4.6 }, { caps: true, size: 0.82, weight: 640, tracking: 0.08, lines: 3, lineHeight: 1.3, id: 'gold/end/line1' });
  R.text(E.line2, { x: -8.8, y: 4.4, w: 17.6, h: 2.6 }, { caps: true, size: 0.86, weight: 700, tracking: 0.08, lines: 2, ink: 'red', lineHeight: 1.3, id: 'gold/end/line2' });
  R.draw((c, S) => {
    // a little printer's device between: the alchemist's crucible, cold, on its stand
    const cx = 0, cy = -0.6;
    const cup: P[] = [[cx - 1.0, cy + 0.9], [cx + 1.0, cy + 0.9], [cx + 0.6, cy - 0.7], [cx - 0.6, cy - 0.7]];
    outline(c, S, cup, 0.06);
    outline(c, S, ellipsePts(cx, cy + 0.9, 1.0, 0.22, 24), 0.04);
    for (const s of [-1, 1]) burin(c, S, [[cx + s * 0.5, cy - 0.7], [cx + s * 0.9, cy - 1.6]], 0.06, { taper: 0.1 });
    burin(c, S, [[cx - 1.2, cy - 1.6], [cx + 1.2, cy - 1.6]], 0.05, { taper: 0.1 });
    ruleOrn(c, S, -5, 5, -2.9, 0.03);
  });
  R.text(E.title, { x: -8.8, y: -3.6, w: 17.6, h: 1.4 }, { caps: true, size: 0.66, weight: 680, tracking: 0.18, lines: 1, id: 'gold/end/title' });
  R.text(E.sub, { x: -8.8, y: -5.2, w: 17.6, h: 1.6 }, { caps: true, size: 0.4, weight: 560, tracking: 0.16, lines: 2, id: 'gold/end/sub' });
  // the catchword at the foot: what follows (as a printer points to the next page)
  R.text(E.next, { x: -8.8, y: -12.6, w: 17.6, h: 1.3 }, { italic: true, size: 0.5, align: 'right', lines: 1, id: 'gold/end/next' });

  // the errata slip: a pasted piece that drops onto the left page on "they"
  const slip = book.piece(ERRATA.w, ERRATA.h, {
    px: 110,
    draw: (c, S) => {
      outline(c, S, rectPts(-ERRATA.w / 2 + 0.25, -ERRATA.h / 2 + 0.25, ERRATA.w / 2 - 0.25, ERRATA.h / 2 - 0.25), 0.03, { closed: true });
      setType(c, S, SHARED.closing.errata, { x: -ERRATA.w / 2 + 0.6, y: ERRATA.h / 2 - 0.45, w: ERRATA.w - 1.2, h: ERRATA.h - 0.9 }, { id: 'gold/end/errataSlip', italic: true, size: 0.78, lines: 2 });
    },
  });
  const slipMount = L.mount(ERRATA.x, ERRATA.y, 0.02);
  const slipG = new THREE.Group();
  {
    const geo = new THREE.PlaneGeometry(ERRATA.w, ERRATA.h, 8, 4);
    const f = new THREE.Mesh(geo, slip.front), b = new THREE.Mesh(geo, slip.back);
    for (const m of [f, b]) {
      m.castShadow = m.receiveShadow = true;
      slipG.add(m);
    }
  }
  slipMount.add(slipG);
  const slipShadow = contactShadow(ERRATA.w + 0.2, ERRATA.h + 0.2, false, 0.32, -0.015);
  slipMount.add(slipShadow);

  const flipped = safeFlip + FLIP.dur;
  let slipT = T.they;
  const P = {
    gold: sp.left.point(DIAL_AT.x, DIAL_AT.y, 0),
    safe: sp.right.point(DIAL_AT.x, DIAL_AT.y, 0),
    goldBack: sp.left.point(DIAL_AT.x, DIAL_AT.y - 0.6, 0),
    safeBack: sp.right.point(DIAL_AT.x, DIAL_AT.y - 0.6, 0),
    dials: sp.left.point(11, 0, 0).lerp(sp.right.point(-11, 0, 0), 0.5),
    errata: L.point(ERRATA.x, ERRATA.y, 0),
    endcard: R.point(0, 1.5, 0),
    end: L.point(11, 1, 0).lerp(R.point(-11, 1, 0), 0.5),
  };
  return {
    flipped,
    schedule(turn: number, dur: number) {
      slipT = Math.max(T.they, turn + dur + 0.05);
    },
    at(name: string) {
      return ((P as Record<string, THREE.Vector3>)[name] ?? P.dials).clone();
    },
    update(t: number) {
      gold.update(t);
      safe.update(t);
      // the slip: drops from above, rocking a little like a falling leaf, lands flat and is pressed down
      const u = clamp01((t - (slipT - ERRATA.dur)) / ERRATA.dur);
      const land = minJerk(u);
      slipG.visible = t > slipT - ERRATA.dur;
      slipG.position.set(0.6 * (1 - land) * Math.sin(u * 5), 0.4 * (1 - land), ERRATA.drop * (1 - land) * (1 - land));
      slipG.rotation.set(0.25 * (1 - land) * Math.sin(u * 7), 0.18 * (1 - land) * Math.cos(u * 6), 0.12 * (1 - land));
      (slipShadow.material as THREE.MeshBasicMaterial).opacity = 0.32 * minJerk(seg(t, slipT - 0.15, slipT + 0.05));
      slipShadow.visible = slipG.visible;
    },
  };
}

void INKC;
