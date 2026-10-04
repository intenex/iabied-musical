import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { BOOK } from '../look.ts';
import { GdBook, bookGrade } from '../../../heroes/gd-book.ts';
import { GdCrucible } from '../../../heroes/gd-crucible.ts';
import { GdDeath } from '../../../heroes/gd-death.ts';

/** WORK IN PROGRESS (builder B): a test bed for the crucible and Death in the book. */
let rig: GdCrucible;
let death: GdDeath;
let book: GdBook;

const VIEW = new URLSearchParams(typeof location !== 'undefined' ? location.search : '').get('bview') ?? 'spread';

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    book = await GdBook.create(ctx.cin, { at: 0.45 });
    ctx.group.add(book.group);
    const s = book.spread('test');
    s.right.plate({ x0: -9.5, y0: -14, x1: 9.5, y1: 12.5 });
    rig = await GdCrucible.create({ book, page: s.right, x: 0, y: -1 });
    death = await GdDeath.create({ book, page: s.left, x: -1, y: -6 });
    const t0 = 45.6;
    rig.dial.set(-1e9, 0).turn(t0 + 1, t0 + 2.2, 1).turn(t0 + 4, t0 + 5, 2).turn(t0 + 7, t0 + 8, 3).creep(t0 + 9, t0 + 12, 4);
    death.dance(t0, t0 + 13, { step: 0.8 });
  },
  prepare(ctx, t) {
    rig.prepare(t);
  },
  update(ctx, sub) {
    const t = sub.t;
    book.update(t);
    rig.update(t);
    death.update(t);
    const f = VIEW === 'dial' ? book.framing('plate', ctx.cin.portrait, { page: 1, x: 0.4, y: 4.4, size: 12 }) : VIEW === 'furnace' ? book.framing('plate', ctx.cin.portrait, { page: 1, x: -1.5, y: -6, size: 12 }) : VIEW === 'death' ? book.framing('plate', ctx.cin.portrait, { page: -1, x: -1, y: -2.5, size: 10 }) : book.framing(VIEW as 'spread', ctx.cin.portrait);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: 0.02 });
    bookGrade(ctx.cin.grade);
  },
  lyrics: () => ({ ...BOOK }),
};
export default section;
