import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { GdBook, INKC, bookGrade } from '../../../heroes/gd-book.ts';
import { GD } from '../palette.ts';
import { SHARED } from '../copy.ts';

/** WORK IN PROGRESS (builder A): the book's look-dev harness; the intro's shots replace it. */
let book: GdBook;
const section: CinemaSection = {
  async setup(ctx) {
    book = await GdBook.create(ctx.cin, { at: 0.35 });
    ctx.group.add(book.group);
    const a = book.spread('title');
    a.left.text('Ad Lectorem.', { x: -8, y: 12, w: 16, h: 1.4 }, { italic: true });
    a.left.text('Here beginneth the worke of the Alchemists, who would make Gold of Lead; and of the Kings rule, and of the Towne.', { x: -8, y: 9, w: 16, h: 12 }, { size: 0.55, align: 'left', valign: 'top' });
    a.right.text(SHARED.book.title, { x: -9, y: 13, w: 18, h: 2.6 }, { caps: true, weight: 700 });
    a.right.text(SHARED.book.sub, { x: -8, y: 9.8, w: 16, h: 3 }, { italic: true, size: 0.7 });
    a.right.text(SHARED.book.imprint, { x: -8, y: -11, w: 16, h: 1.6 }, { caps: true, ink: 'red', size: 0.5 });
    a.right.plate({ x0: -7, y0: -9, x1: 7, y1: 5.5 });
    a.right.draw((c, S) => {
      // a test engraving: a hatched sun inside the plate
      c.lineWidth = S.s(0.03);
      for (let i = 0; i < 80; i++) {
        const ang = (i / 80) * Math.PI * 2;
        c.beginPath();
        c.moveTo(S.x(Math.cos(ang) * 2.4), S.y(-1.5 + Math.sin(ang) * 2.4));
        c.lineTo(S.x(Math.cos(ang) * (4.2 + (i % 2) * 1.2)), S.y(-1.5 + Math.sin(ang) * (4.2 + (i % 2) * 1.2)));
        c.stroke();
      }
      for (let y = -3.8; y < 0.8; y += 0.12) {
        const hw = Math.sqrt(Math.max(0, 2.3 * 2.3 - (y + 1.5) * (y + 1.5)));
        c.lineWidth = S.s(0.02 + 0.03 * ((y + 3.8) / 4.6));
        c.beginPath();
        c.moveTo(S.x(-hw), S.y(y));
        c.lineTo(S.x(hw), S.y(y));
        c.stroke();
      }
    });
    a.right.paint((c, S) => {
      c.fillStyle = GD.ochre;
      c.globalAlpha = 0.7;
      c.beginPath();
      c.arc(S.x(0.1), S.y(-1.4), S.s(3.0), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = GD.vermilion;
      c.globalAlpha = 0.55;
      c.fillRect(S.x(-6.5), S.y(-6.5), S.s(4), S.s(2));
    });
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
    book.schedule([
      { t: 0, show: 'title' },
      { t: 6, show: 'king', dur: 1.2 },
    ]);
  },
  update(ctx, sub) {
    book.update(sub.t);
    const f = book.framing(sub.frameT < 3 ? 'spread' : sub.frameT < 5 ? 'right' : sub.frameT < 9 ? 'spread' : 'raking', ctx.cin.portrait);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.15, focus: f.focus });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
  },
  lyrics: () => ({ ...BOOK, place: 'low' }),
};
export default section;
