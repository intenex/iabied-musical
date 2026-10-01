import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { HAND_POSES, inkMotion, mixPose, slamMotion, type HandPoseName } from '../../../heroes/cards.ts';
import { GT } from '../../../heroes/godtable.ts';
import { SCALE, type ChorusRig } from './ch-rig.ts';

/**
 * LOOK-DEV for the cards hero (builder C only; never on screen in the film).
 * Render with:  npx tsx render/frames.ts --video andyet-3d --at 70,70.5 --q '&cdev=stamp' --out /tmp/x
 * The `cdev` query picks a scene: stamp | hands | cards | seal. The orbit
 * angle follows the frame time so a list of --at times gives a turntable.
 */
export const DEV = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cdev') : null;

export function devUpdate(ctx: SectionCtx, rig: ChorusRig, sub: SubFrame) {
  const t = sub.t;
  rig.hideAll();
  rig.table(ctx, { t, candles: 1, flare: 0, apeSeat: 1 }, new THREE.Vector3(0, 0.3, 2.5));
  const P = ctx.cin.portrait;
  const center = new THREE.Vector3(0, GT.topY, 2.75);
  const az = (t % 8) * 0.785;
  const orbit = (d: number, h: number, tgt: THREE.Vector3, fov = 32) => {
    const pos = tgt.clone().add(new THREE.Vector3(Math.sin(az) * d, h, Math.cos(az) * d));
    ctx.cin.shot(pos, tgt, { fov: P ? fov * 1.4 : fov, aperture: 0.004 });
  };
  const keys = [...rig.cards.keys()];
  if (DEV === 'stamp') {
    const c = rig.cards.get(keys[0])!;
    c.group.visible = true;
    c.set({ pos: center, yaw: 0, flip: 0, ink: { ...inkMotion(t, 70.2), uv: [0.5, 0.42] }, inkBack: { amount: 0 } });
    const sl = slamMotion(t % 1 + 70, 70.6, { hover: 0.15, rise: 0.28, wind: 0.2, drop: 0.06, hold: 0.2, lift: 0.4 });
    rig.stamp.group.visible = true;
    rig.stamp.set({ pos: { x: center.x, y: center.y + 0.006 + sl.height, z: center.z }, yaw: 0, squash: sl.squash, tiltX: sl.tiltX, time: t });
    rig.apeHand.set({ pose: HAND_POSES.grip, time: t });
    orbit(0.95, 0.45, center.clone().add(new THREE.Vector3(0.08, 0.16, 0)), 34);
  } else if (DEV === 'hands') {
    const names: HandPoseName[] = ['rest', 'slap', 'tap', 'point', 'pinch', 'fist', 'splay', 'grip'];
    const k = Math.floor(t * 2) % names.length;
    const h = rig.freeHand;
    h.group.visible = true;
    h.group.position.set(0, 0.12, 2.5);
    h.group.rotation.set(0, Math.PI, 0);
    h.group.scale.setScalar(SCALE.hand);
    h.set({ pose: mixPose(HAND_POSES[names[k]], HAND_POSES[names[k]], 0), time: t });
    orbit(0.9, 0.5, new THREE.Vector3(0, 0.08, 2.32), 34);
  } else if (DEV === 'cards') {
    keys.slice(0, 4).forEach((k, i) => {
      const c = rig.cards.get(k)!;
      c.group.visible = true;
      c.set({ pos: { x: (i - 1.5) * 0.24, y: GT.topY, z: 2.7 }, yaw: 0, flip: i % 2, lift: 0, ink: { amount: 0 }, inkBack: { amount: 0 } });
    });
    ctx.cin.shot(new THREE.Vector3(0, 0.62, 3.25), new THREE.Vector3(0, 0, 2.68), { fov: P ? 52 : 38, aperture: 0.002 });
  } else if (DEV === 'seal') {
    const c = rig.cards.get(keys[0])!;
    c.group.visible = true;
    c.set({ pos: center, yaw: 0, flip: 0, ink: { amount: 0 }, inkBack: { amount: 0 } });
    const sp = c.sealAnchor.getWorldPosition(new THREE.Vector3());
    orbit(0.22, 0.14, sp, 30);
  }
}
