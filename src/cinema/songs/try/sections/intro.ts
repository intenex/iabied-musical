import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, shake } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES } from '../look.ts';
import { FtPage, deskGrade, FT_CAM } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { introTimes, type IntroTimes } from './a-time.ts';

/**
 * INTRO · 0–10.7 · the count-in and the riff (builder A). Storyboard: docs/storyboard-13.md › INTRO.
 * (First pass: the heroes' test bed. Shots to come.)
 */

interface St {
  T: IntroTimes;
  page: FtPage;
  gap: FtGap;
}
const ST = new WeakMap<SectionCtx, St>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = introTimes(ctx);
    const page = await FtPage.create(ctx.cin, { lampOn: T.one });
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    gap.left.click(T.four, 2);
    page.writeHeader(3.0, 7.5);
    ctx.group.add(page.group);
    ST.set(ctx, { T, page, gap });
  },
  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    s.page.update(sub.t);
    s.gap.update(sub.t);
    const p = cin.portrait;
    const a = s.page.framing('page', p), b = s.page.framing('top', p), c = s.page.framing('header', p);
    const u = minJerk(seg(sub.t, 2.4, 3.2));
    if (sub.t > 8.6) { const f = s.page.framing('counterL', p); cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.05 }); deskGrade(cin.grade, 1); return; }
    const v = minJerk(seg(sub.t, 6.5, 8.0));
    const pos = a.pos.clone().lerp(b.pos, u).lerp(c.pos, 0).add(shake(sub.t, 0.05));
    const tgt = a.target.clone().lerp(b.target, u);
    if (v > 0) {
      pos.lerp(s.page.framing('lineDown', p).pos, v);
      tgt.lerp(s.page.framing('lineDown', p).target, v);
    }
    cin.shot(pos, tgt, { fov: a.fov + (b.fov - a.fov) * u, aperture: 0.15 });
    deskGrade(cin.grade, 1);
  },
  lyrics: () => ({ ...VOICES, place: 'low' }),
};
export default section;
