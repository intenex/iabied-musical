import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { GdBook, bookGrade } from '../../../heroes/gd-book.ts';
import { GdFigure, ROLES, bandLook, type Role } from '../../../heroes/gd-figures.ts';

/** WORK IN PROGRESS (builder C): the paper figures' look-dev bed; v2's shots replace it. */
let book: GdBook;
const figs: GdFigure[] = [];
const T0 = 71.4;
const section: CinemaSection = {
  async setup(ctx) {
    book = await GdBook.create(ctx.cin, { at: 0.45 });
    ctx.group.add(book.group);
    const s = book.spread('elders');
    s.right.text('PLATE VII · THE FIGVRES', { x: -9, y: 14.5, w: 18, h: 1.2 }, { caps: true });
    book.schedule([{ t: 0, show: 'elders' }]);
    const roles: [Role, number][] = ROLES.map((r) => [r, 0] as [Role, number]);
    roles.forEach(([role, v], i) => {
      const f = new GdFigure({ role, variant: v, facing: i % 2 ? -1 : 1 });
      const row = Math.floor(i / 6), col = i % 6;
      s.right.mount(-8.5 + col * 3.4, 2 - row * 11).add(f.group);
      book.adopt(f.group);
      f.pose(T0 + 0.5, ['plead', 'point', 'boast', 'wave', 'shrug', 'cradle'][i % 6], 0.5, 'spring');
      f.pose(T0 + 3.0, 'rest', 0.6);
      f.say([{ t0: T0 + 1, t1: T0 + 1.4 }, { t0: T0 + 1.6, t1: T0 + 2.2 }]);
      figs.push(f);
    });
  },
  update(ctx, sub) {
    book.update(sub.t);
    for (const f of figs) f.update(sub.t);
    const t = sub.frameT - T0;
    const portrait = ctx.cin.portrait;
    if (t < 6) {
      const f = book.framing('right', portrait);
      ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.05, focus: f.focus });
    } else {
      // a macro on one figure (cycle through them)
      const i = Math.floor((t - 6) / 1.5) % figs.length;
      const p = figs[i].world('chest');
      const pos = p.clone().add(new THREE.Vector3(0, 7, 14));
      ctx.cin.shot(pos, p.clone().add(new THREE.Vector3(0, 0.6, 0)), { fov: portrait ? 34 : 24, aperture: 0.04, focus: pos.distanceTo(p) });
    }
    ctx.cin.scene.background = new THREE.Color(0x070504);
    bookGrade(ctx.cin.grade);
  },
  lyrics: (ctx) => ({ ...BOOK, ...bandLook(ctx.cin, figs[1]) }),
};
export default section;
