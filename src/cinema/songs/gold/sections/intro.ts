import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { GdBook, INKC, bookGrade } from '../../../heroes/gd-book.ts';
import { GD } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { TownPlate } from './a-town.ts';
import { hatch, pathCm, ellipsePts, stipple, dropCap, fleuron, ruleOrn, manicule, outline, washPath, smooth } from '../../../heroes/gd-print.ts';

/** WORK IN PROGRESS (builder A): the book's look-dev harness; the intro's shots replace it. */
let book: GdBook;
let town: TownPlate;
const section: CinemaSection = {
  async setup(ctx) {
    book = await GdBook.create(ctx.cin, { at: 0.0, cover: true });
    ctx.group.add(book.group);
    const a = book.spread('title');
    a.left.text('Ad Lectorem.', { x: -8, y: 12, w: 16, h: 1.4 }, { italic: true });
    a.left.text('Here beginneth the worke of the Alchemists, who would make Gold of Lead; and of the Kings rule, and of the Towne.', { x: -8, y: 9, w: 16, h: 12 }, { size: 0.55, align: 'left', valign: 'top' });
    a.right.text(SHARED.book.title, { x: -9, y: 13, w: 18, h: 2.6 }, { caps: true, weight: 700 });
    a.right.text(SHARED.book.sub, { x: -8, y: 9.8, w: 16, h: 3 }, { italic: true, size: 0.7 });
    a.right.text(SHARED.book.imprint, { x: -8, y: -11, w: 16, h: 1.6 }, { caps: true, ink: 'red', size: 0.5 });
    a.right.plate({ x0: -7, y0: -9, x1: 7, y1: 5.5 });
    a.right.draw((c, S) => {
      // a hatched sphere lit from the upper left
      const sph = ellipsePts(-2.5, -1.5, 3, 3, 64);
      const lx = -0.6, ly = 0.6;
      const tone = (x: number, y: number) => {
        const dx = (x + 2.5) / 3, dy = (y + 1.5) / 3;
        const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
        return Math.min(1, Math.max(0, 1 - (dx * lx + dy * ly + z * 0.55) * 1.05));
      };
      hatch(c, S, pathCm(S, sph), { box: { x0: -5.5, y0: -4.5, x1: 0.5, y1: 1.5 }, gap: 0.075, kind: 'rings', center: [-3.4, -0.6], tone });
      outline(c, S, sph, 0.05);
      // a stippled cheek
      const face = ellipsePts(3.5, -1.5, 2, 2.6, 48);
      stipple(c, S, pathCm(S, face), { box: { x0: 1.5, y0: -4.1, x1: 5.5, y1: 1.1 }, gap: 0.06, r: 0.022, tone: (x, y) => Math.max(0, ((x - 3.5) / 2) * 0.8 + 0.2 - (y + 1.5) * 0.05) });
      outline(c, S, face, 0.035);
      dropCap(c, S, 'W', { x: -6.5, y: 5, s: 2.2 }, { id: 'gold/test/cap' });
      fleuron(c, S, 0, 4, 0.8);
      ruleOrn(c, S, -6, 6, -7.5);
      manicule(c, S, -6, -5.6, 1.6);
    });
    a.right.paint((c, S) => {
      washPath(c, S, ellipsePts(-2.5, -1.5, 3, 3, 64), GD.ochre, { alpha: 0.75, stray: 0.12 });
      washPath(c, S, ellipsePts(3.5, -1.5, 2, 2.6, 48), GD.vermilion, { alpha: 0.35, stray: 0.1, seed: 3 });
    });
    a.right.note('☞ The King’s rule: if one fails, the whole town dies.', { x: 2, y: 13.5, w: 8.5, h: 2.2 }, { t0: 2.0, t1: 3.6 });
    const b = book.spread('king');
    b.left.text('PLATE II', { x: -8, y: 13, w: 16, h: 1.2 }, { caps: true });
    b.right.text('BY THE KING', { x: -8, y: 13, w: 16, h: 2 }, { caps: true, weight: 800 });
    b.right.text(SHARED.decree.prize, { x: -8, y: 10, w: 16, h: 4 }, { size: 0.9 });
    book.volvelle(b.right, {
      x: 0,
      y: -5,
      r: 5,
      draw: (c, S) => {
        c.lineWidth = S.s(0.04);
        c.beginPath();
        c.arc(S.x(0), S.y(0), S.s(4.8), 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = INKC.black;
        c.font = `600 ${S.s(0.6)}px Fraunces`;
        c.textAlign = 'center';
        c.fillText('HOW GOLD IT LOOKS', S.x(0), S.y(2.6));
      },
      paint: (c, S) => {
        c.fillStyle = GD.ochre;
        c.globalAlpha = 0.6;
        c.beginPath();
        c.arc(S.x(0), S.y(0), S.s(3), 0, Math.PI * 2);
        c.fill();
      },
    });
    town = TownPlate.build(book, 'town', { flap: true });
    book.schedule([
      { t: 0, show: 'title' },
      { t: 6, show: 'king', dur: 1.2 },
      { t: 9, show: 'town', dur: 1.0 },
    ]);
  },
  update(ctx, sub) {
    const cv = Math.min(1, Math.max(0, (sub.t - 0.2) / 1.1));
    book.update(sub.t, { cover: cv * cv * (3 - 2 * cv) });
    town.update(sub.t, { raise: Math.min(1, Math.max(0, (sub.t - 9.6) / 1.2)), flap: Math.min(0.5, Math.max(0, (sub.t - 12) / 1.5)) });
    const f = sub.frameT >= 9 ? book.framing('spread', ctx.cin.portrait) : book.framing(sub.frameT < 1.5 ? 'desk' : sub.frameT < 5.9 ? 'plate' : sub.frameT < 5 ? 'right' : sub.frameT < 9 ? 'spread' : 'raking', ctx.cin.portrait, { page: 1, x: -1, y: -1.5, size: 12 });
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.15, focus: f.focus });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
  },
  lyrics: () => ({ ...BOOK, place: 'low' }),
};
export default section;
