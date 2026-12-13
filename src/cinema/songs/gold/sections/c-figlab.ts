import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { FIGLAB } from '../copy.ts';
import { GdBook, bookGrade } from '../../../heroes/gd-book.ts';
import { GdFigure, ROLES, bandLook } from '../../../heroes/gd-figures.ts';

/**
 * THE PAPER FIGURES' LOOK-DEV BED (builder C; not in the film): every role alone on a page, one a second from REV0,
 * turned toward the candle, the camera framing it whole. To use it, make v2.ts `export { default } from './c-figlab.ts';`
 * for a session (never commit that), then render REV0 + 0.5, + 1.5 … (one frame per role).
 */
let book: GdBook;
const figs: GdFigure[] = [];
const T0 = 71.4;
/** review: one role a second from REV0, alone on the right page */
const REV0 = 76;
const section: CinemaSection = {
  async setup(ctx) {
    book = await GdBook.create(ctx.cin, { at: 0.45 });
    ctx.group.add(book.group);
    const s = book.spread('elders');
    s.right.text(FIGLAB.plate, { x: -9, y: 14.5, w: 18, h: 1.2 }, { caps: true });
    book.schedule([{ t: 0, show: 'elders' }]);
    ROLES.forEach((role, i) => {
      const f = new GdFigure({ role, variant: 0, facing: 1 });
      const m = s.right.mount(-2, -2);
      m.add(f.group);
      // turned toward the candle (low at the left)
      f.group.rotation.z = -0.55;
      book.adopt(f.group);
      f.pose(T0 + 0.5, ['plead', 'point', 'boast', 'wave', 'shrug', 'cradle'][i % 6], 0.5, 'spring');
      f.pose(REV0 - 1, i % 2 ? 'rest' : 'gesture', 0.6);
      f.say([{ t0: REV0 + i + 0.3, t1: REV0 + i + 0.7 }]);
      figs.push(f);
    });
  },
  update(ctx, sub) {
    book.update(sub.t);
    const t = sub.frameT;
    const i = Math.max(0, Math.min(figs.length - 1, Math.floor(t - REV0)));
    figs.forEach((f, k) => {
      f.group.visible = k === i;
      f.update(sub.t);
    });
    const portrait = ctx.cin.portrait;
    const f = figs[i];
    const p = f.world('chest');
    const pos = p.clone().add(new THREE.Vector3(5, 2.5, 17));
    const tgt = p.clone().add(new THREE.Vector3(0, -1.0, 0));
    ctx.cin.shot(pos, tgt, { fov: portrait ? 40 : 30, aperture: 0.015, focus: pos.distanceTo(tgt) });
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
  },
  lyrics: (ctx) => ({ ...BOOK, ...bandLook(ctx.cin, figs[Math.max(0, Math.min(figs.length - 1, Math.floor(ctx.clock.t - REV0)))]) }),
};
export default section;
