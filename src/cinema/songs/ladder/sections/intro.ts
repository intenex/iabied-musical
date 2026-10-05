import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { CLIMB } from '../look.ts';
import { SHARED } from '../copy.ts';
import { Night, levelShot } from '../../../heroes/ld-night.ts';
import { Ladder } from '../../../heroes/ld-ladder.ts';
import { CompanySign, signShopReady } from '../../../heroes/ld-signs.ts';

/** LOOK-DEV (builder A, temporary): the night's row. Replaced by the intro proper. */
let night: Night;
const ladders: Ladder[] = [];
const signs: CompanySign[] = [];
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const VIEW = (Q?.get('ldview') ?? 'row') as 'row' | 'rooftop' | 'foot' | 'danger' | 'forest';
const section: CinemaSection = {
  async setup(ctx) {
    await signShopReady();
    night = await Night.create(ctx.cin, { layout: 'row' });
    ctx.group.add(night.group);
    night.towers.forEach((tw, i) => {
      const l = new Ladder({ env: ctx.cin.envMap, seed: i });
      tw.ladderFrame.add(l.group);
      ladders.push(l);
      const c = SHARED.companies[i % SHARED.companies.length];
      const s = new CompanySign({ name: c.name, sub: c.sub, seed: i, env: ctx.cin.envMap });
      tw.footFrame.add(s.group);
      signs.push(s);
    });
  },
  update(ctx, sub) {
    const t = sub.frameT;
    const v = night.view(VIEW, ctx.cin.portrait, 3);
    levelShot(ctx.cin, v.pos, v.target, { fov: v.fov, aperture: 0.01 });
    night.update(ctx.cin, sub.t, { frameT: t, cloudBase: 20 });
    ladders.forEach((l) => l.update(ctx.cin, sub.t, { frameT: t, rungs: 3, payout: 3, top: 3 }));
    signs.forEach((s) => s.update(t, { on: 0.5 }));
  },
  lyrics: () => ({ ...CLIMB, place: 'high' }),
};
export default section;
