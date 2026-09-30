import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { ChorusShot } from '../shots.ts';
import { HUD, mono } from '../../../hud.ts';

/** STUB (chorus sub-shot: planet): replaced by its builder. See docs/storyboard-01.md and ../shots.ts. */
export async function buildPlanetShot(_ctx: SectionCtx): Promise<ChorusShot> {
  const group = new THREE.Group();
  return {
    group,
    update(ctx) {
      ctx.cin.shot({ x: 0, y: 0, z: 6 }, { x: 0, y: 0, z: 0 }, { fov: 35 });
    },
    hud(ctx, _t, s) {
      const c = ctx.cin.hud;
      mono(c, 18, 500);
      c.fillStyle = HUD.dim;
      c.fillText(`PLANET · ${s.mode} · stub`, 60, 110);
    },
  };
}
