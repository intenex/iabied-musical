import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { seg } from '../../../kit/anim.ts';
import { minJerk, springStep } from '../../../kit/motion.ts';
import { FtPage, mkCanvas, h2, type PageArtOpts, type PageArtSpace } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { V2 } from '../copy.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { CARD, CARD_PX, drawSketches } from './v2-art.ts';
import { HINGE_GAP } from './v2-card.ts';
import { VIKING_DISH } from './v2-sketch.ts';
import { LineHome, dishCanvas } from './v2-cord.ts';
import { meterArt } from './v2-meter.ts';
import {
  ROWS, KEYS, EARTH, METER, TANGLE, DISH_TURN, DISH_REST, GROW_TAIL, lineSlack, updateRide,
  flipT, meterValue, v2Counters, v2PageMarks, cardBackParts,
} from './v2.ts';

/**
 * V2'S PAGE AS AN IMAGE (builder C), for the photocopier (ch2's scan; E's final): rebuilds the page as v2 leaves it
 * (the same calls the section makes, keyed to the same sung words) and returns page.art(t): a flat canvas of the
 * sheet with the four archive cards face down on the RIGHT (AFTER), each showing its typed failure report, the pen's
 * sketch, the price, UNDERSTOOD: 100% and LOST stamps; Viking's paper antenna turned away and the slack twine with
 * its LINE HOME tag; on the LEFT (BEFORE) Earth in pen, the UNDERSTOOD meter reading 0 and the red 0.000% stamp; the
 * grown tangle of blue light over the AFTER side; both TRIES counters.
 *
 *   import { v2PageArt } from './v2-pages.ts';
 *   const art = await v2PageArt(ctx);                         // in setup(): the page as v2 ends
 *   const art = await v2PageArt(ctx, { px: 48, tangle: 0 });  // no tangle
 *
 * o: page.art's options (px, holes, skip: ['counters' | 'cards' | 'line' | 'meter' | 'tangle']), t (song time;
 *    default the end of v2, so everything is on the page), tangle (its strength 0..1; default 1).
 * The canvas is the page's own shape, 30 × 38 (w × h), header at the top, THE GAP down the centre column.
 */

/** the cards through the photocopier: a contrast lift, and every stroke thickened by `bold` card cm (a second, multiplied
 *  pass offset by it), so the typed reports' thin typewriter strokes survive the toner's blur (ch2's scan showed the
 *  cards blank but for their stamps) */
const PHOTO_INK = { contrast: 1.3, bold: 0.03 };
export async function v2PageArt(ctx: SectionCtx, o: PageArtOpts & { t?: number; tangle?: number } = {}) {
  const T = v2Times(ctx);
  const page = await FtPage.create(ctx.cin, { lampBody: false, props: false });
  page.writeHeader(-20, -10);
  const gap = await FtGap.create(ctx.cin);
  gap.placeOn(page);
  v2Counters(ctx, gap, T);
  v2PageMarks(page, T);
  addTangle(page, T, o.tangle ?? 1);
  addCards(page, T);
  addLine(page, T);
  addMeter(page, T);
  return page.art(o.t ?? T.end, o);
}

// ---------------------------------------------------------------- the cards (face down on the right)
function addCards(page: FtPage, T: V2Times) {
  const fl = flipT(T);
  KEYS.forEach((k, i) => {
    const bp = cardBackParts(k, i, T);
    const [work, wc] = mkCanvas(bp.back.width, bp.back.height);
    const dish = i === 3 ? dishCanvas() : null;
    page.artLayer(
      (c, S, t) => {
        // the back as it stands at t: the typed report, the sketches drawn so far, the stamps that have landed
        wc.drawImage(bp.back, 0, 0);
        drawSketches(wc, bp.sketches, t);
        for (const st of bp.stamps) {
          if (t < st.t) continue;
          wc.save();
          wc.translate(st.x * CARD_PX, st.y * CARD_PX);
          wc.rotate(st.rot ?? 0);
          wc.globalAlpha = 0.95;
          wc.drawImage(st.cv, (-st.w / 2) * CARD_PX, (-st.h / 2) * CARD_PX, st.w * CARD_PX, st.h * CARD_PX);
          wc.restore();
        }
        // on the page: the hinge at the line, resting on the patch under it (a deeper shadow at the outer end)
        const x0 = S.x(HINGE_GAP), y0 = S.y(ROWS[i] + CARD.h / 2);
        c.save();
        // a touch more contrast, so the typed report survives the toner when the page is photocopied
        c.filter = `contrast(${PHOTO_INK.contrast})`;
        c.shadowColor = 'rgba(40,28,12,0.4)';
        c.shadowBlur = S.s(0.35);
        c.shadowOffsetX = S.s(0.22);
        c.shadowOffsetY = S.s(0.2);
        c.drawImage(work, x0, y0, S.s(CARD.w), S.s(CARD.h));
        // and bolder strokes: the card again, multiplied, a hair down and right (the paper stays paper-white to the copier)
        c.shadowColor = 'transparent';
        c.globalCompositeOperation = 'multiply';
        const b = S.s(PHOTO_INK.bold);
        c.drawImage(work, x0 + b, y0 + b * 0.6, S.s(CARD.w), S.s(CARD.h));
        c.restore();
        // the clear-tape hinge along the line
        c.fillStyle = 'rgba(235,240,245,0.32)';
        c.fillRect(S.x(-0.35), y0 + S.s(0.25), S.s(1.1), S.s(CARD.h - 0.5));
        // Viking: the paper antenna on its brass pin, turned away from Earth
        if (dish) drawDish(c, S, dish, t, T);
      },
      { t: fl[i] + 0.45, tag: 'cards' },
    );
  });
}

/** the antenna's pin on the page (cm) and its turn at t */
function dishPose(T: V2Times, t: number) {
  const pin = new THREE.Vector2(HINGE_GAP + VIKING_DISH.x, ROWS[3] + CARD.h / 2 - VIKING_DISH.y);
  return { pin, a: DISH_REST + DISH_TURN * springStep(t, T.turned, 2.4, 0.55) };
}

function drawDish(c: CanvasRenderingContext2D, S: PageArtSpace, d: ReturnType<typeof dishCanvas>, t: number, T: V2Times) {
  const { pin, a } = dishPose(T, t);
  c.save();
  c.translate(S.x(pin.x), S.y(pin.y));
  c.rotate(-a);
  c.shadowColor = 'rgba(30,20,10,0.35)';
  c.shadowBlur = S.s(0.1);
  c.shadowOffsetX = S.s(0.07);
  c.shadowOffsetY = S.s(0.09);
  c.drawImage(d.cv, S.s(-d.w / 2 - d.pivot[0]), S.s(-d.h / 2), S.s(d.w), S.s(d.h));
  c.restore();
  // the brass split pin
  const g = c.createRadialGradient(S.x(pin.x) - S.s(0.05), S.y(pin.y) - S.s(0.05), S.s(0.02), S.x(pin.x), S.y(pin.y), S.s(0.16));
  g.addColorStop(0, '#F4DC92');
  g.addColorStop(1, '#8C6A22');
  c.fillStyle = g;
  c.beginPath();
  c.arc(S.x(pin.x), S.y(pin.y), S.s(0.16), 0, 6.283);
  c.fill();
}

// ---------------------------------------------------------------- the line home (slack across the line)
function addLine(page: FtPage, T: V2Times) {
  const line = new LineHome({ pin: new THREE.Vector2(EARTH.x, EARTH.y), line: [V2.viking.line, V2.viking.lineSub], update: [V2.viking.update], idBase: 'try/v2/line' });
  const d = dishCanvas();
  page.artLayer(
    (c, S, t) => {
      // the same state v2's poseViking gives it at t (the card is over)
      const { pin, a } = dishPose(T, t);
      const slack = lineSlack(T, t);
      // once it slips, its end stays where the feed was before the turn (as in v2's poseViking)
      const f = new THREE.Vector2(d.feed[0] - d.pivot[0], d.feed[1]).rotateAround(new THREE.Vector2(), slack > 0 ? DISH_REST : a).add(pin);
      const update = t < T.battery ? -1 : t < T.turned ? updateRide(T, t) : 2;
      line.update(t, { feed: new THREE.Vector3(f.x, f.y, 0.3), out: 1, slack, update });
      line.drawArt(c, S);
    },
    { t: flipT(T)[3] + 0.5, tag: 'line' },
  );
}

// ---------------------------------------------------------------- the meter (standing on the left, seen from the front)
function addMeter(page: FtPage, T: V2Times) {
  const words = { ...V2.meter, id: 'try/v2/meter-art' };
  page.artLayer(
    (c, S, t) => {
      const m = meterArt(words, meterValue(T, t));
      // its foot just above the 0.000% stamp; the face leans back, so it reads a little short from above
      const h = m.h * 0.86;
      const x = S.x(METER.x - m.w / 2), y = S.y(METER.y - 2.6 + h);
      c.save();
      c.shadowColor = 'rgba(30,20,10,0.45)';
      c.shadowBlur = S.s(0.5);
      c.shadowOffsetX = S.s(0.35);
      c.shadowOffsetY = S.s(0.4);
      c.drawImage(m.cv, x, y, S.s(m.w), S.s(h));
      c.restore();
    },
    { t: T.l6, tag: 'meter' },
  );
}

// ---------------------------------------------------------------- the grown tangle (a flat trace of its light)
/** the flat tangle's size: how many branches at most, how deep they fork, the fork chance per step */
const TANGLE_ART = { max: 80, depth: 3, fork: 0.06 };

interface Branch {
  pts: [number, number][];
  w: number;
  s0: number;
}

/** a tangle grown by a seeded walk inside TANGLE's ellipse from the same three roots as v2-grown.ts (nobody drew it) */
function growBranches(): Branch[] {
  const cx = (TANGLE.x0 + TANGLE.x1) / 2, cy = (TANGLE.y0 + TANGLE.y1) / 2;
  const rx = (TANGLE.x1 - TANGLE.x0) / 2, ry = (TANGLE.y1 - TANGLE.y0) / 2;
  const inside = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const out: Branch[] = [];
  let n = 0;
  const walk = (x: number, y: number, a: number, w: number, s0: number, depth: number) => {
    const pts: [number, number][] = [[x, y]];
    const steps = 18 + Math.floor(h2(n, depth, 3) * 30);
    const seed = n++;
    for (let k = 0; k < steps && out.length < TANGLE_ART.max; k++) {
      a += (h2(seed, k, 5) - 0.5) * 0.9 + 0.08 * Math.sin(k * 0.7 + seed);
      x += Math.cos(a) * 0.28;
      y += Math.sin(a) * 0.28;
      if (!inside(x, y)) {
        a += Math.PI * 0.6;
        continue;
      }
      pts.push([x, y]);
      if (depth < TANGLE_ART.depth && h2(seed, k, 9) < TANGLE_ART.fork) walk(x, y, a + (h2(seed, k, 11) < 0.5 ? -1 : 1) * (0.5 + h2(seed, k, 12) * 0.7), w * 0.68, s0 + k * 0.28, depth + 1);
    }
    out.push({ pts, w, s0 });
  };
  const roots: [number, number, number][] = [
    [TANGLE.x0 + 1.2, cy - ry * 0.45, 0.3],
    [TANGLE.x0 + 0.8, cy + ry * 0.35, -0.2],
    [cx + rx * 0.3, TANGLE.y0 + 1.5, 1.7],
  ];
  for (const [x, y, a] of roots) for (let j = 0; j < 2; j++) walk(x, y, a + (j - 0.5) * 0.8, 0.2, 0, 0);
  return out;
}

function addTangle(page: FtPage, T: V2Times, k: number) {
  if (k <= 0) return;
  const br = growBranches();
  const maxS = br.reduce((m, b) => Math.max(m, b.s0 + b.pts.length * 0.28), 0);
  page.artLayer(
    (c, S, t) => {
      const grow = minJerk(seg(t, T.grown - 0.05, T.nobody + GROW_TAIL));
      const front = grow * maxS * 1.02;
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      // the blue light on the paper, then the branches (glow, core, hot line), then the tips
      for (const pass of [0, 1, 2]) {
        for (const b of br) {
          const n = Math.min(b.pts.length, Math.floor((front - b.s0) / 0.28) + 1);
          if (n < 2) continue;
          c.beginPath();
          for (let j = 0; j < n; j++) (j ? c.lineTo : c.moveTo).call(c, S.x(b.pts[j][0]), S.y(b.pts[j][1]));
          if (pass === 0) {
            c.strokeStyle = `rgba(61,123,255,${0.05 * k})`;
            c.lineWidth = S.s(b.w * 3 + 0.3);
          } else if (pass === 1) {
            c.strokeStyle = `rgba(40,92,235,${0.75 * k})`;
            c.lineWidth = S.s(b.w * 0.4 + 0.03);
          } else {
            c.strokeStyle = `rgba(214,228,255,${0.7 * k})`;
            c.lineWidth = S.s(b.w * 0.18 + 0.012);
          }
          c.stroke();
        }
      }
      c.fillStyle = `rgba(225,236,255,${0.9 * k})`;
      for (const b of br) {
        const n = Math.min(b.pts.length, Math.floor((front - b.s0) / 0.28) + 1);
        if (n < 2) continue;
        const [x, y] = b.pts[n - 1];
        c.beginPath();
        c.arc(S.x(x), S.y(y), S.s(0.07), 0, 6.283);
        c.fill();
      }
      c.restore();
    },
    { t: T.grown, tag: 'tangle' },
  );
}
