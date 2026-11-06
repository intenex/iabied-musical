import { INKC, h2, vnoise2, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, washPath, setType, stipple, bboxOf, type P } from '../../../heroes/gd-print.ts';
import { GD } from '../palette.ts';

/**
 * Builder A's engraving art (the town, the gate, the workshop): drawn in cm through a Scale with gd-print's
 * tools, so the same drawing prints on a page, on a pop-up fold or a flap at any resolution. Free for builder A's
 * files; other builders use the TownPlate (a-town.ts) or drawTownView() rather than these directly.
 *
 *   facade(c, S, o)          an engraved building front for a pop-up fold (house | cottage | church | gate | tower)
 *   facadeWash(c, S, o)      its hand-colour (roof vermilion or verdigris copper, walls ochre, timber umber)
 *   facadeCut(c, S, o)       its outline as alpha (the scissors' line)
 *   birdHouse(c, S, …)       a little house seen from above for the bird's-eye plate
 *   townWall, tree, field, river, hills, sky, banner, compass
 * The engraver's light comes from the upper left (as every plate in the book).
 */

export const PIG = {
  roof: '#B4452D',
  roofDark: '#8E3A26',
  copper: GD.verdigris,
  wall: '#E3C27A',
  timber: '#7A5A3A',
  green: GD.verdigris,
  greenLight: '#7FB09C',
  water: GD.azurite,
  sky: '#9DB6D8',
  ochre: GD.ochre,
  vermilion: GD.vermilion,
  stone: '#B8AE9A',
  flesh: '#EDB79A',
};

/** a spread drawn across both pages: X in spread cm (gutter at 0), the page's own Scale underneath */
export function spreadScale(S: Scale, side: -1 | 1, halfW = 11): Scale {
  const off = side < 0 ? halfW : -halfW;
  return { ...S, x: (X: number) => S.x(X + off) };
}

// ---------------------------------------------------------------- facades (for pop-up folds)
export type FacadeKind = 'house' | 'cottage' | 'church' | 'gate' | 'tower' | 'workshop';
export interface FacadeOpts {
  kind: FacadeKind;
  /** the piece's size (cm): the facade fills it, its base on the bottom edge */
  w: number;
  h: number;
  seed?: number;
  /** half-timbered walls (houses) */
  timber?: boolean;
  /** a smoking chimney (the brother's workshop) */
  smoke?: boolean;
  /** a sign hanging by the door (text drawn by the caller) */
  number?: string;
}

/** the facade's silhouette (cm, piece-local: origin at the piece centre, base at −h/2) */
export function facadeShape(o: FacadeOpts): { outline: P[]; wall: P[]; roof: P[]; extra: P[][] } {
  const { w, h } = o;
  const b = -h / 2, t = h / 2;
  const sd = o.seed ?? 0;
  switch (o.kind) {
    case 'church': {
      // a nave front with a tall west tower and spire
      const tw = w * 0.42;
      const wall: P[] = [[-w / 2, b], [w / 2, b], [w / 2, b + h * 0.38], [-w / 2, b + h * 0.38]];
      const roof: P[] = [[-w / 2 - 0.1, b + h * 0.38], [w / 2 + 0.1, b + h * 0.38], [0, b + h * 0.56]];
      const tower: P[] = [[-tw / 2, b], [tw / 2, b], [tw / 2, b + h * 0.62], [-tw / 2, b + h * 0.62]];
      const spire: P[] = [[-tw / 2 - 0.12, b + h * 0.62], [tw / 2 + 0.12, b + h * 0.62], [0, t - 0.25]];
      const cross: P[] = [[-0.04, t - 0.3], [0.04, t - 0.3], [0.04, t], [-0.04, t]];
      const outline: P[] = [[-w / 2 - 0.1, b], [w / 2 + 0.1, b], [w / 2 + 0.1, b + h * 0.38], [tw / 2, b + h * 0.47], [tw / 2 + 0.12, b + h * 0.62], [0.05, t - 0.25], [0.05, t], [-0.05, t], [-0.05, t - 0.25], [-tw / 2 - 0.12, b + h * 0.62], [-tw / 2, b + h * 0.47], [-w / 2 - 0.1, b + h * 0.38]];
      return { outline, wall, roof, extra: [tower, spire, cross] };
    }
    case 'gate': {
      // two round towers with conical roofs, a gatehouse between with an arch and a crenellated top
      const tr = w * 0.2;
      const gl = -w / 2 + tr * 2, gr = w / 2 - tr * 2;
      const wall: P[] = [[gl - 0.1, b], [gr + 0.1, b], [gr + 0.1, b + h * 0.62], [gl - 0.1, b + h * 0.62]];
      const tL: P[] = [[-w / 2, b], [-w / 2 + tr * 2, b], [-w / 2 + tr * 2, b + h * 0.72], [-w / 2, b + h * 0.72]];
      const tR: P[] = [[w / 2 - tr * 2, b], [w / 2, b], [w / 2, b + h * 0.72], [w / 2 - tr * 2, b + h * 0.72]];
      const cL: P[] = [[-w / 2 - 0.15, b + h * 0.72], [-w / 2 + tr * 2 + 0.15, b + h * 0.72], [-w / 2 + tr, t]];
      const cR: P[] = [[w / 2 - tr * 2 - 0.15, b + h * 0.72], [w / 2 + 0.15, b + h * 0.72], [w / 2 - tr, t]];
      const outline: P[] = [[-w / 2 - 0.15, b], [w / 2 + 0.15, b], [w / 2 + 0.15, b + h * 0.72], [w / 2 - tr, t], [w / 2 - tr * 2 - 0.15, b + h * 0.72], [gr + 0.1, b + h * 0.68], [gl - 0.1, b + h * 0.68], [-w / 2 + tr * 2 + 0.15, b + h * 0.72], [-w / 2 + tr, t], [-w / 2 - 0.15, b + h * 0.72]];
      return { outline, wall, roof: [], extra: [tL, tR, cL, cR] };
    }
    case 'tower': {
      const wall: P[] = [[-w / 2, b], [w / 2, b], [w / 2, b + h * 0.68], [-w / 2, b + h * 0.68]];
      const roof: P[] = [[-w / 2 - 0.15, b + h * 0.68], [w / 2 + 0.15, b + h * 0.68], [0, t]];
      return { outline: [[-w / 2 - 0.15, b], [w / 2 + 0.15, b], [w / 2 + 0.15, b + h * 0.68], [0, t], [-w / 2 - 0.15, b + h * 0.68]], wall, roof, extra: [] };
    }
    default: {
      // a gabled house or cottage (the gable faces the street), a chimney on one side
      const eave = b + h * (o.kind === 'cottage' ? 0.45 : 0.56);
      const ridge = t - (o.smoke || o.kind === 'workshop' ? h * 0.1 : 0);
      const over = 0.18;
      const wall: P[] = [[-w / 2 + over, b], [w / 2 - over, b], [w / 2 - over, eave], [-w / 2 + over, eave]];
      const roof: P[] = [[-w / 2, eave], [w / 2, eave], [0, ridge]];
      const cx = (h2(sd, 3) < 0.5 ? -1 : 1) * w * 0.24;
      const chimW = o.kind === 'workshop' ? w * 0.17 : w * 0.1;
      const chimTop = o.kind === 'workshop' ? t : ridge - (ridge - eave) * 0.15;
      // the chimney rises from the roof slope
      const slopeY = (x: number) => eave + (ridge - eave) * (1 - Math.abs(x) / (w / 2));
      const chim: P[] = [[cx - chimW / 2, slopeY(cx - chimW / 2) - 0.2], [cx + chimW / 2, slopeY(cx + chimW / 2) - 0.2], [cx + chimW / 2, chimTop], [cx - chimW / 2, chimTop]];
      // outline: roof triangle + chimney
      const outl: P[] = [[-w / 2 + over, b], [w / 2 - over, b], [w / 2 - over, eave], [w / 2, eave]];
      const right = cx > 0;
      if (right) outl.push([cx + chimW / 2, slopeY(cx + chimW / 2)], [cx + chimW / 2, chimTop], [cx - chimW / 2, chimTop], [cx - chimW / 2, slopeY(cx - chimW / 2)], [0, ridge]);
      else outl.push([0, ridge], [cx + chimW / 2, slopeY(cx + chimW / 2)], [cx + chimW / 2, chimTop], [cx - chimW / 2, chimTop], [cx - chimW / 2, slopeY(cx - chimW / 2)]);
      outl.push([-w / 2, eave], [-w / 2 + over, eave]);
      return { outline: outl, wall, roof, extra: [chim] };
    }
  }
}

/** an engraved facade into a piece's ink canvas (S: the piece's own Scale) */
export function facade(c: CanvasRenderingContext2D, S: Scale, o: FacadeOpts) {
  const sh = facadeShape(o);
  const { w, h } = o;
  const b = -h / 2;
  const sd = o.seed ?? 0;
  const L: P = [-0.7, 0.7];
  const box = (pts: P[]) => bboxOf(pts);
  // roof tiles: rows of scallops, shaded more toward the right (away from the light)
  const roofTiles = (roof: P[]) => {
    if (!roof.length) return;
    const bb = box(roof);
    c.save();
    c.clip(pathCm(S, roof));
    for (let y = bb.y0 + 0.12, row = 0; y < bb.y1; y += 0.22, row++) {
      burin(c, S, [[bb.x0, y], [bb.x1, y]], 0.022, { taper: 0 });
      for (let x = bb.x0 + (row % 2) * 0.13; x < bb.x1; x += 0.26) {
        const pts: P[] = [];
        for (let k = 0; k <= 6; k++) pts.push([x + (k / 6) * 0.26, y + 0.2 - Math.sin((k / 6) * Math.PI) * 0.09]);
        burin(c, S, pts, 0.014, { taper: 0.3 });
      }
    }
    // shade: hatch the right half denser
    hatch(c, S, pathCm(S, roof), { box: bb, gap: 0.07, angle: -0.9, tone: (x) => 0.06 + 0.32 * Math.max(0, x / (bb.x1 - bb.x0) + 0.1), cross: 0.6 });
    c.restore();
    outline(c, S, roof, 0.035, { light: L });
  };
  const walls = (wall: P[], timber: boolean) => {
    const bb = box(wall);
    const clip = pathCm(S, wall);
    // the wall's own tone: light plaster (sparse horizontal lines), darker low and on the right
    hatch(c, S, clip, { box: bb, gap: 0.085, angle: 0, tone: (x, y) => 0.04 + 0.12 * ((x - bb.x0) / (bb.x1 - bb.x0)) + 0.1 * Math.max(0, 1 - (y - bb.y0) / 0.8), cross: 2, third: 2 });
    // shadow under the eaves
    c.save();
    c.clip(clip);
    hatch(c, S, clip, { box: { x0: bb.x0, y0: bb.y1 - 0.35, x1: bb.x1, y1: bb.y1 }, gap: 0.06, angle: 0.3, tone: (x, y) => 0.55 * Math.max(0, (y - (bb.y1 - 0.35)) / 0.35), cross: 0.4 });
    c.restore();
    if (timber) {
      const ww = bb.x1 - bb.x0, hh = bb.y1 - bb.y0;
      const posts = 3 + Math.floor(h2(sd, 5) * 2);
      for (let i = 0; i <= posts; i++) {
        const x = bb.x0 + (i / posts) * ww;
        burin(c, S, [[x, bb.y0], [x, bb.y1]], 0.09, { taper: 0 });
      }
      for (const fy of [0.02, 0.5, 0.98]) burin(c, S, [[bb.x0, bb.y0 + fy * hh], [bb.x1, bb.y0 + fy * hh]], 0.08, { taper: 0 });
      // braces
      for (let i = 0; i < posts; i++) {
        if (h2(sd + i, 7) < 0.5) continue;
        const x0 = bb.x0 + (i / posts) * ww, x1 = bb.x0 + ((i + 1) / posts) * ww;
        burin(c, S, [[x0, bb.y0 + 0.5 * hh], [x1, bb.y1 - 0.02 * hh]], 0.06, { taper: 0 });
      }
    } else {
      // stone courses
      for (let y = bb.y0 + 0.25; y < bb.y1; y += 0.25) {
        burin(c, S, [[bb.x0, y], [bb.x1, y]], 0.012, { taper: 0, jitter: 0.01, seed: y });
        for (let x = bb.x0 + ((y * 4) % 2 < 1 ? 0.2 : 0.42); x < bb.x1; x += 0.44) burin(c, S, [[x, y - 0.25], [x, y]], 0.012, { taper: 0 });
      }
    }
    outline(c, S, wall, 0.04, { light: L });
  };
  const window = (x: number, y: number, ww: number, hh: number, arch = false) => {
    const pts: P[] = arch ? [...rectPts(x - ww / 2, y - hh / 2, x + ww / 2, y + hh / 2 - ww / 2), ...smooth([[x + ww / 2, y + hh / 2 - ww / 2], [x, y + hh / 2], [x - ww / 2, y + hh / 2 - ww / 2]], false, 4).slice(1, -1)] : rectPts(x - ww / 2, y - hh / 2, x + ww / 2, y + hh / 2);
    hatch(c, S, pathCm(S, pts), { box: box(pts), gap: 0.045, angle: 0.8, tone: () => 0.82, cross: 0.4 });
    outline(c, S, pts, 0.03, { light: L });
    // leaded panes: a mullion, a transom (white cut)
    c.save();
    c.globalCompositeOperation = 'source-over';
    burin(c, S, [[x, y - hh / 2], [x, y + hh / 2]], 0.035, { taper: 0, ink: '#000' });
    burin(c, S, [[x - ww / 2, y + hh * 0.1], [x + ww / 2, y + hh * 0.1]], 0.035, { taper: 0, ink: '#000' });
    c.restore();
    burin(c, S, [[x - ww / 2 - 0.05, y - hh / 2 - 0.04], [x + ww / 2 + 0.05, y - hh / 2 - 0.04]], 0.05, { taper: 0 });
  };
  const door = (x: number, ww: number, hh: number, arch = true) => {
    const pts: P[] = arch ? [[x - ww / 2, b], [x + ww / 2, b], [x + ww / 2, b + hh - ww / 2], ...smooth([[x + ww / 2, b + hh - ww / 2], [x, b + hh], [x - ww / 2, b + hh - ww / 2]], false, 5).slice(1, -1), [x - ww / 2, b + hh - ww / 2]] : rectPts(x - ww / 2, b, x + ww / 2, b + hh);
    hatch(c, S, pathCm(S, pts), { box: box(pts), gap: 0.06, angle: Math.PI / 2, tone: (xx) => 0.45 + 0.3 * ((xx - x) / ww + 0.5), cross: 0.7 });
    outline(c, S, pts, 0.04, { light: L });
  };

  switch (o.kind) {
    case 'church': {
      walls(sh.wall, false);
      roofTiles(sh.roof);
      const [tower, spire] = sh.extra;
      // the tower: stone, an arched door, a belfry opening
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(pathCm(S, tower));
      c.restore();
      walls(tower, false);
      const tb = box(tower);
      door(0, (tb.x1 - tb.x0) * 0.42, h * 0.16);
      window(0, b + h * 0.48, (tb.x1 - tb.x0) * 0.32, h * 0.08, true);
      window(-w * 0.34, b + h * 0.2, w * 0.1, h * 0.12, true);
      window(w * 0.34, b + h * 0.2, w * 0.1, h * 0.12, true);
      // the spire: copper, shingled, a ball and cross
      const sb = box(spire);
      c.save();
      c.clip(pathCm(S, spire));
      hatch(c, S, pathCm(S, spire), { box: sb, gap: 0.06, angle: Math.PI / 2, tone: (x) => 0.15 + 0.6 * Math.max(0, (x - (sb.x0 + sb.x1) / 2) / ((sb.x1 - sb.x0) / 2) + 0.3), cross: 0.55 });
      for (let y = sb.y0 + 0.2; y < sb.y1; y += 0.3) burin(c, S, [[sb.x0, y], [sb.x1, y]], 0.015, { taper: 0 });
      c.restore();
      outline(c, S, spire, 0.04, { light: L });
      burin(c, S, [[0, h / 2 - 0.3], [0, h / 2]], 0.04, { taper: 0 });
      burin(c, S, [[-0.12, h / 2 - 0.12], [0.12, h / 2 - 0.12]], 0.035, { taper: 0 });
      break;
    }
    case 'gate': {
      const [tL, tR, cL, cR] = sh.extra;
      walls(sh.wall, false);
      for (const tw of [tL, tR]) walls(tw, false);
      for (const cone of [cL, cR]) {
        const cb = box(cone);
        hatch(c, S, pathCm(S, cone), { box: cb, gap: 0.06, angle: Math.PI / 2, tone: (x) => 0.2 + 0.55 * Math.max(0, (x - (cb.x0 + cb.x1) / 2) / ((cb.x1 - cb.x0) / 2) + 0.25), cross: 0.55 });
        outline(c, S, cone, 0.04, { light: L });
      }
      // crenellations on the gatehouse
      const wb = box(sh.wall);
      for (let x = wb.x0; x < wb.x1 - 0.1; x += 0.36) {
        const m = rectPts(x, wb.y1, x + 0.2, wb.y1 + 0.22);
        hatch(c, S, pathCm(S, m), { box: box(m), gap: 0.06, angle: 0, tone: () => 0.3, cross: 2 });
        outline(c, S, m, 0.025);
      }
      // the arch: deep shadow, a portcullis
      const aw = (wb.x1 - wb.x0) * 0.56, ah = h * 0.48;
      const arch: P[] = [[-aw / 2, b], [aw / 2, b], [aw / 2, b + ah - aw / 2], ...smooth([[aw / 2, b + ah - aw / 2], [0, b + ah], [-aw / 2, b + ah - aw / 2]], false, 8).slice(1, -1), [-aw / 2, b + ah - aw / 2]];
      hatch(c, S, pathCm(S, arch), { box: box(arch), gap: 0.05, angle: 0.4, tone: () => 0.9, cross: 0.3 });
      c.save();
      c.clip(pathCm(S, arch));
      c.globalCompositeOperation = 'source-over';
      for (let x = -aw / 2 + 0.15; x < aw / 2; x += 0.22) burin(c, S, [[x, b + ah * 0.35], [x, b + ah]], 0.035, { taper: 0, ink: '#000' });
      for (let y = b + ah * 0.45; y < b + ah; y += 0.26) burin(c, S, [[-aw / 2, y], [aw / 2, y]], 0.035, { taper: 0, ink: '#000' });
      c.restore();
      outline(c, S, arch, 0.05, { light: L });
      // arrow slits in the towers
      for (const tw of [tL, tR]) {
        const tb = box(tw);
        const cx = (tb.x0 + tb.x1) / 2;
        for (const yy of [0.35, 0.6]) window(cx, b + h * yy, 0.09, 0.4);
      }
      break;
    }
    default: {
      const workshop = o.kind === 'workshop';
      walls(sh.wall, o.timber ?? o.kind !== 'cottage');
      roofTiles(sh.roof);
      const [chim] = sh.extra;
      const cb = box(chim);
      walls(chim, false);
      const wb = box(sh.wall);
      const ww = wb.x1 - wb.x0, hh = wb.y1 - wb.y0;
      if (o.kind === 'cottage') {
        door(-ww * 0.18, ww * 0.22, hh * 0.72, false);
        window(ww * 0.2, b + hh * 0.5, ww * 0.22, hh * 0.32);
      } else if (workshop) {
        door(-ww * 0.24, ww * 0.2, hh * 0.5);
        // the workshop's big window, glowing furnace light within (the wash adds it)
        window(ww * 0.16, b + hh * 0.38, ww * 0.36, hh * 0.3);
        window(0, b + hh * 0.8, ww * 0.18, hh * 0.18);
      } else {
        door(0, ww * 0.2, hh * 0.42);
        window(-ww * 0.28, b + hh * 0.35, ww * 0.16, hh * 0.2);
        window(ww * 0.28, b + hh * 0.35, ww * 0.16, hh * 0.2);
        window(-ww * 0.22, b + hh * 0.78, ww * 0.14, hh * 0.16);
        window(ww * 0.22, b + hh * 0.78, ww * 0.14, hh * 0.16);
      }
      // the gable's attic window
      const rb = box(sh.roof);
      window(0, rb.y0 + (rb.y1 - rb.y0) * 0.35, w * 0.1, (rb.y1 - rb.y0) * 0.22);
      break;
    }
  }
  // the ground line the fold stands on
  burin(c, S, [[-w / 2, b + 0.03], [w / 2, b + 0.03]], 0.05, { taper: 0.05 });
  if (o.number) setType(c, S, o.number, { x: -w / 2 + 0.12, y: b + Math.min(1.1, h * 0.25), w: 0.7, h: 0.7 }, { id: `gold/town/num-${o.number}`, weight: 700, size: 0.5 });
}

/** the facade's hand-colour */
export function facadeWash(c: CanvasRenderingContext2D, S: Scale, o: FacadeOpts) {
  const sh = facadeShape(o);
  const sd = o.seed ?? 0;
  washPath(c, S, sh.wall, PIG.wall, { alpha: 0.42, stray: 0.06, seed: sd });
  if (sh.roof.length) washPath(c, S, sh.roof, o.kind === 'church' ? PIG.stone : PIG.roof, { alpha: 0.75, stray: 0.07, seed: sd + 1 });
  if (o.kind === 'church') {
    washPath(c, S, sh.extra[0], PIG.stone, { alpha: 0.4, seed: sd + 2 });
    washPath(c, S, sh.extra[1], PIG.copper, { alpha: 0.8, seed: sd + 3 });
  } else if (o.kind === 'gate') {
    for (const p of sh.extra.slice(0, 2)) washPath(c, S, p, PIG.stone, { alpha: 0.45, seed: sd + 4 });
    for (const p of sh.extra.slice(2)) washPath(c, S, p, PIG.roof, { alpha: 0.75, seed: sd + 5 });
  } else {
    washPath(c, S, sh.extra[0], PIG.roofDark, { alpha: 0.4, seed: sd + 6 });
    if (o.kind === 'workshop') {
      // the furnace glow in the workshop window
      const wb = bboxOf(sh.wall);
      const ww = wb.x1 - wb.x0, hh = wb.y1 - wb.y0;
      washPath(c, S, rectPts(ww * 0.16 - ww * 0.18, -o.h / 2 + hh * 0.38 - hh * 0.15, ww * 0.16 + ww * 0.18, -o.h / 2 + hh * 0.38 + hh * 0.15), GD.ochre, { alpha: 0.85 });
    }
  }
}

/** the facade's cut (alpha), with the scissors' margin */
export function facadeCut(c: CanvasRenderingContext2D, S: Scale, o: FacadeOpts) {
  const sh = facadeShape(o);
  c.save();
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineWidth = S.s(0.14);
  c.lineJoin = 'round';
  const p = pathCm(S, sh.outline);
  c.fill(p);
  c.stroke(p);
  c.restore();
}

// ---------------------------------------------------------------- the bird's-eye plate
/** a little house seen from above and the south: two roof planes (lit, shaded) over a strip of front wall */
/**
 * the bird's-eye houses' print (sweep 8): the plate is the ground the pop-ups and the figures stand on. Their shaded roofs
 * at full ink and full vermilion, row on row, read as a heap of red and black bars with the rivals lost in it (47-52,
 * 34-45). `dark`, `lit`, `front`: the hatch's tone on the shaded roof, the lit roof, the front strip; `line`: the keyline
 * (cm); `roof`, `wall`: the wash's strength. Busier: toward 0.88, 0.34, 0.22, 0.042, 0.82, 0.55
 */
export const BIRD_HOUSE = { dark: 0.6, lit: 0.22, front: 0.16, line: 0.03, roof: 0.56, wall: 0.42 };
export function birdHouse(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, w: number, d: number, seed = 0, wash?: CanvasRenderingContext2D, SW?: Scale) {
  const wallH = d * 0.42;
  const front: P[] = rectPts(x - w / 2, y - d / 2 - wallH, x + w / 2, y - d / 2);
  // roofs: ridge along x (gable ends E/W) or along y
  const alongX = h2(seed, 1) < 0.6;
  let lit: P[], dark: P[];
  if (alongX) {
    lit = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]];
    dark = [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y], [x - w / 2, y]];
  } else {
    lit = [[x - w / 2, y - d / 2], [x, y - d / 2 + d * 0.12], [x, y + d / 2], [x - w / 2, y + d / 2]];
    dark = [[x, y - d / 2 + d * 0.12], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x, y + d / 2]];
  }
  const bb = bboxOf([...front, ...lit, ...dark]);
  {
    const shd: P[] = [[x + w / 2, y - d / 2 - wallH], [x + w / 2 + d * 0.55, y - d / 2 - wallH + d * 0.2], [x + w / 2 + d * 0.55, y + d / 2 + d * 0.2], [x + w / 2, y + d / 2]];
    hatch(c, S, pathCm(S, shd), { box: bboxOf(shd), gap: 0.04, angle: 0.5, tone: () => 0.75, cross: 0.5 });
  }
  // knock out what lies behind (the roofs overlap their neighbours up the slope)
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, [...front.slice(0, 2), ...dark.slice(1, 3), ...lit.slice(2)]));
  c.fill(pathCm(S, lit));
  c.fill(pathCm(S, dark));
  c.fill(pathCm(S, front));
  c.restore();
  hatch(c, S, pathCm(S, dark), { box: bb, gap: 0.04, angle: alongX ? 0 : Math.PI / 2, tone: () => BIRD_HOUSE.dark, cross: 0.45 });
  hatch(c, S, pathCm(S, lit), { box: bb, gap: 0.05, angle: alongX ? 0 : Math.PI / 2, tone: () => BIRD_HOUSE.lit, cross: 2 });
  hatch(c, S, pathCm(S, front), { box: bb, gap: 0.045, angle: 0, tone: () => BIRD_HOUSE.front, cross: 2, third: 2 });
  if (h2(seed, 5) < 0.5) {
    const cx = x + (h2(seed, 6) - 0.5) * w * 0.5, cy = y + d * 0.1;
    const ch = rectPts(cx - 0.06, cy, cx + 0.06, cy + 0.2);
    hatch(c, S, pathCm(S, ch), { box: bboxOf(ch), gap: 0.03, angle: 0, tone: () => 0.7, cross: 2 });
  }
  // a door and a window in the front strip
  const dx = x + (h2(seed, 2) - 0.5) * w * 0.5;
  burin(c, S, [[dx, y - d / 2 - wallH], [dx, y - d / 2 - wallH * 0.3]], Math.min(0.1, w * 0.12), { taper: 0 });
  for (const p of [front, lit, dark]) outline(c, S, p, BIRD_HOUSE.line);
  if (wash && SW) {
    const slate = h2(seed, 4) < 0.12;
    washPath(wash, SW, [...lit, ...dark], slate ? PIG.stone : h2(seed, 7) < 0.3 ? PIG.roofDark : PIG.roof, { alpha: BIRD_HOUSE.roof + 0.15 * h2(seed, 3), stray: 0.06, seed });
    washPath(wash, SW, front, PIG.wall, { alpha: BIRD_HOUSE.wall, stray: 0.05, seed: seed + 1 });
  }
}

/** a wall band with crenellations and round towers at intervals (pts: the wall's centre line, closed) */
export function townWall(c: CanvasRenderingContext2D, S: Scale, pts: P[], o: { thick?: number; towers?: number; gap?: number[]; wash?: CanvasRenderingContext2D; SW?: Scale } = {}) {
  const th = o.thick ?? 0.6;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    if (o.gap?.includes(i)) continue;
    // the wall seen from above-south: a lit top and a shaded outer face
    const nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const nl = Math.hypot(nx, ny) || 1;
    const face: P[] = [a, b, [b[0], b[1] - th], [a[0], a[1] - th]];
    const bb = bboxOf(face);
    hatch(c, S, pathCm(S, face), { box: bb, gap: 0.042, angle: 0, tone: () => (ny / nl < 0 ? 0.85 : 0.5), cross: 0.5 });
    outline(c, S, face, 0.045, { closed: true });
    // crenels along the top
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let k = 0.15; k < len - 0.1; k += 0.3) {
      const u = k / len;
      const px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * u;
      burin(c, S, [[px, py], [px, py + 0.12]], 0.09, { taper: 0 });
    }
    if (o.wash && o.SW) washPath(o.wash, o.SW, face, PIG.stone, { alpha: 0.6, seed: i });
  }
  const towers = o.towers ?? 6;
  for (let k = 0; k < towers; k++) {
    const i = Math.floor((k / towers) * n);
    if (o.gap?.includes(i) || o.gap?.includes((i + n - 1) % n)) continue;
    const [x, y] = pts[i];
    const body = rectPts(x - 0.5, y - 1.1, x + 0.5, y + 0.1);
    const cone: P[] = [[x - 0.62, y + 0.1], [x + 0.62, y + 0.1], [x, y + 1.1]];
    for (const q of [body, cone]) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(pathCm(S, q));
      c.restore();
    }
    hatch(c, S, pathCm(S, body), { box: bboxOf(body), gap: 0.05, angle: Math.PI / 2, tone: (xx) => 0.15 + 0.55 * Math.max(0, (xx - x) / 0.5 + 0.3), cross: 0.6 });
    hatch(c, S, pathCm(S, cone), { box: bboxOf(cone), gap: 0.05, angle: Math.PI / 2, tone: (xx) => 0.2 + 0.55 * Math.max(0, (xx - x) / 0.62 + 0.3), cross: 0.6 });
    burin(c, S, [[x - 0.12, y - 0.6], [x - 0.12, y - 0.25]], 0.07, { taper: 0 });
    outline(c, S, body, 0.03);
    outline(c, S, cone, 0.03);
    if (o.wash && o.SW) washPath(o.wash, o.SW, cone, PIG.roof, { alpha: 0.9, seed: k + 40 });
  }
}

/** a tree: a trunk and a crown of rounded clumps, each lit at its upper left and hatched dark at its lower right */
export function tree(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, seed = 0, wash?: CanvasRenderingContext2D, SW?: Scale) {
  // the trunk and its little cast shadow on the ground
  burin(c, S, [[x - r * 0.05, y - r * 1.25], [x, y - r * 0.3]], r * 0.2, { taper: 0.05 });
  burin(c, S, [[x + r * 0.1, y - r * 1.25], [x + r * 0.9, y - r * 1.1]], r * 0.18, { taper: 0.4 });
  const clumps: [number, number, number][] = [[0, 0.1, 0.62], [-0.45, -0.2, 0.48], [0.45, -0.18, 0.5], [-0.2, 0.5, 0.45], [0.28, 0.45, 0.42], [0.0, -0.45, 0.42]];
  const all: P[] = [];
  clumps.forEach(([dx, dy, rr], k) => {
    const cx = x + dx * r, cy = y + dy * r;
    const R = rr * r * (0.9 + 0.2 * h2(seed, k));
    const pts = ellipsePts(cx, cy, R, R * 0.9, 20);
    all.push(...pts);
    // knock out what's behind, then the clump: rings of short strokes, dense to the lower right
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pts));
    c.restore();
    hatch(c, S, pathCm(S, pts), { box: bboxOf(pts), gap: Math.max(0.03, r * 0.075), angle: -0.7, tone: (xx, yy) => Math.max(0, Math.min(1, 0.25 + 0.95 * (((xx - cx) - (yy - cy)) / (2 * R) + 0.35))), cross: 0.65, jitter: r * 0.02 });
    // its edge: a run of little scallops (leaves), heavier on the shadow side
    const arc: P[] = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const wob = 1 + 0.12 * Math.abs(Math.sin(a * 5 + k));
      arc.push([cx + Math.cos(a) * R * wob, cy + Math.sin(a) * R * 0.9 * wob]);
    }
    burin(c, S, arc, 0, { taper: 0, widthAt: (xx, yy) => Math.max(0.006, r * 0.06 * (0.4 + 0.8 * (((xx - cx) - (yy - cy)) / (2 * R) + 0.5))) });
  });
  if (wash && SW) {
    clumps.forEach(([dx, dy, rr], k) => washPath(wash, SW, ellipsePts(x + dx * r, y + dy * r, rr * r, rr * r * 0.9, 16), PIG.green, { alpha: 0.75, stray: r * 0.08, seed: seed + k }));
  }
}

/** a field of furrows (a parallelogram patch, ploughed at an angle) */
export function field(c: CanvasRenderingContext2D, S: Scale, pts: P[], angle: number, gap = 0.16, wash?: CanvasRenderingContext2D, SW?: Scale, color?: string) {
  hatch(c, S, pathCm(S, pts), { box: bboxOf(pts), gap: gap * 0.6, angle, tone: () => 0.5, cross: 2, third: 2, jitter: 0.015 });
  outline(c, S, pts, 0.035);
  if (wash && SW) washPath(wash, SW, pts, color ?? PIG.greenLight, { alpha: 0.62, seed: Math.round(angle * 100) });
}

/** a river band: long wavy lines, darker at its banks */
export function river(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, yAt: (x: number) => number, width: number, wash?: CanvasRenderingContext2D, SW?: Scale) {
  const lines = Math.round(width / 0.065);
  for (let k = 0; k <= lines; k++) {
    const off = (k / lines - 0.5) * width;
    const edge = Math.abs(k / lines - 0.5) * 2;
    const pts: P[] = [];
    for (let x = x0; x <= x1; x += 0.2) pts.push([x, yAt(x) + off + Math.sin(x * 1.7 + k) * 0.03]);
    burin(c, S, pts, 0.016 + 0.035 * edge * edge, { taper: 0.05, jitter: 0.01, seed: k, widthAt: (xx, yy, u) => (0.016 + 0.035 * edge * edge) * (0.55 + 0.9 * Math.max(0, Math.sin(xx * 2.3 + k * 1.7)) ) });
  }
  if (wash && SW) {
    const band: P[] = [];
    for (let x = x0; x <= x1; x += 0.5) band.push([x, yAt(x) + width / 2]);
    for (let x = x1; x >= x0; x -= 0.5) band.push([x, yAt(x) - width / 2]);
    washPath(wash, SW, band, PIG.water, { alpha: 0.8, stray: 0.12, seed: 77 });
  }
}

/** distant hills: a few contour ridges hatched below */
export function hills(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, y: number, amp: number, seed = 0) {
  for (let r = 0; r < 3; r++) {
    const ridge: P[] = [];
    for (let x = x0; x <= x1; x += 0.25) ridge.push([x, y + r * 0.6 + amp * (0.5 + 0.5 * Math.sin(x * 0.35 + r * 2 + seed)) * (1 - r * 0.25) + 0.3 * vnoise2(x * 0.5, r + seed)]);
    burin(c, S, ridge, 0.03 - r * 0.006, { taper: 0.05 });
    const area: P[] = [...ridge, [x1, y - 0.6 + r * 0.6], [x0, y - 0.6 + r * 0.6]];
    hatch(c, S, pathCm(S, area), { box: bboxOf(area), gap: 0.06 + r * 0.015, angle: 0.15, tone: () => 0.5 - r * 0.1, cross: 2, third: 2 });
  }
}

/** an engraved sky: fine horizontal lines, closer toward the top, with a few cloud banks left as paper */
export function sky(c: CanvasRenderingContext2D, S: Scale, box: { x0: number; y0: number; x1: number; y1: number }, seed = 0) {
  for (let y = box.y0; y < box.y1; y += 0.075) {
    const k = (y - box.y0) / (box.y1 - box.y0);
    const pts: P[] = [];
    for (let x = box.x0; x <= box.x1; x += 0.15) pts.push([x, y]);
    burin(c, S, pts, 0.0, {
      taper: 0.02,
      widthAt: (x) => {
        const cloud = vnoise2(x * 0.22 + seed, y * 0.9) * 0.7 + vnoise2(x * 0.6, y * 2.2 + seed) * 0.3;
        const clear = cloud > 0.58 ? 0 : 1;
        return clear * (0.01 + 0.028 * k);
      },
    });
  }
}

/** a banderole (a curling ribbon) with spaced capitals across it */
export function banner(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, w: number, h: number, text: string, id: string) {
  const body: P[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    body.push([x - w / 2 + u * w, y + h / 2 + Math.sin(u * Math.PI * 2) * h * 0.18]);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    body.push([x - w / 2 + u * w, y - h / 2 + Math.sin(u * Math.PI * 2) * h * 0.18]);
  }
  outline(c, S, body, 0.04);
  // the turned-back ends
  for (const s of [-1, 1]) {
    const ex = x + s * w / 2;
    const tail: P[] = [[ex, y + h / 2], [ex + s * h * 0.9, y + h * 0.35], [ex + s * h * 0.55, y], [ex + s * h * 0.9, y - h * 0.45], [ex, y - h / 2]];
    hatch(c, S, pathCm(S, tail), { box: bboxOf(tail), gap: 0.05, angle: 0.6, tone: () => 0.55, cross: 0.4 });
    outline(c, S, tail, 0.035);
  }
  setType(c, S, text, { x: x - w * 0.42, y: y + h * 0.42, w: w * 0.84, h: h * 0.84 }, { id, caps: true, weight: 640, size: h * 0.48, tracking: 0.22 });
}

/** a compass rose (north up) */
export function compass(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number) {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 2;
    const L = k % 2 ? r * 0.55 : r;
    const tip: P = [x + Math.cos(a) * L, y + Math.sin(a) * L];
    const l: P = [x + Math.cos(a + 0.35) * r * 0.16, y + Math.sin(a + 0.35) * r * 0.16];
    const rr: P = [x + Math.cos(a - 0.35) * r * 0.16, y + Math.sin(a - 0.35) * r * 0.16];
    const half: P[] = [[x, y], l, tip];
    hatch(c, S, pathCm(S, half), { box: bboxOf(half), gap: 0.04, angle: a, tone: () => 0.8, cross: 2 });
    outline(c, S, [[x, y], l, tip, rr], 0.02);
  }
  outline(c, S, ellipsePts(x, y, r * 0.75, r * 0.75, 48), 0.015);
  setType(c, S, 'N', { x: x - 0.3, y: y + r + 0.55, w: 0.6, h: 0.5 }, { id: 'gold/town/compass-N', weight: 700, size: 0.4 });
}

/** a soft stippled ground (a meadow or a square's cobbles) */
export function ground(c: CanvasRenderingContext2D, S: Scale, pts: P[], tone = 0.12, seed = 0) {
  stipple(c, S, pathCm(S, pts), { box: bboxOf(pts), gap: 0.075, r: 0.022, tone: (x, y) => Math.min(1, tone * 1.8 * (0.6 + 0.8 * vnoise2(x * 0.8, y * 0.8, seed))), seed });
}

/**
 * Ashlar masonry as an engraver cuts it: courses of dressed blocks of varying length, each hatched in its own tone
 * (horizontal strokes, closer in the darker stones), a light chamfer on its upper-left edges and a dark one on its
 * lower-right, the joints between as fine double lines. box in cm; o.course = course height.
 */
export function ashlar(c: CanvasRenderingContext2D, S: Scale, box: { x0: number; y0: number; x1: number; y1: number }, o: { course?: number; tone?: number; seed?: number; skip?: (x: number, y: number) => boolean } = {}) {
  const ch = o.course ?? 1.15;
  const t0 = o.tone ?? 0.32;
  let row = 0;
  for (let y = box.y0; y < box.y1 - 0.05; y += ch, row++) {
    const yt = Math.min(box.y1, y + ch);
    let x = box.x0 - (row % 2 ? 0.0 : 0.9);
    let k = 0;
    while (x < box.x1) {
      const L = 1.3 + 1.6 * h2(row * 31 + k, o.seed ?? 0);
      const xa = Math.max(box.x0, x), xb = Math.min(box.x1, x + L);
      x += L;
      k++;
      if (xb - xa < 0.15) continue;
      if (o.skip && o.skip((xa + xb) / 2, (y + yt) / 2)) continue;
      const g = 0.035;
      const blk = rectPts(xa + g, y + g, xb - g, yt - g);
      const tone = t0 * (0.7 + 0.6 * h2(row * 17 + k, (o.seed ?? 0) + 3));
      hatch(c, S, pathCm(S, blk), { box: bboxOf(blk), gap: 0.07, angle: 0, tone: (xx, yy) => Math.min(1, tone + 0.25 * Math.max(0, (xx - xb + 0.35) / 0.35) + 0.2 * Math.max(0, (y + 0.3 - yy) / 0.3)), cross: 0.62, jitter: 0.012 });
      // chamfers: dark lower-right edges, a fine light line upper-left (left as paper)
      burin(c, S, [[xa + g, y + g], [xb - g, y + g], [xb - g, yt - g]], 0.045, { taper: 0.04 });
      burin(c, S, [[xa + g, y + g], [xa + g, yt - g], [xb - g, yt - g]], 0.012, { taper: 0.1 });
      // a few chisel marks and pits
      for (let m = 0; m < 3; m++) {
        const px = xa + (xb - xa) * h2(row + m, k + 7), py = y + ch * h2(row + m, k + 9);
        burin(c, S, [[px, py], [px + 0.12, py + 0.02]], 0.02, { taper: 0.4 });
      }
    }
  }
}

export { INKC };
