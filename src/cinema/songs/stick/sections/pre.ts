import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { StickSet, AllowedCards, arriveAt } from '../../../heroes/ps-stick.ts';
import { VOICES } from '../look.ts';

/** WORK IN PROGRESS (builder B): a look-dev stage for the shared heroes until the real shots land. */
let ship: LatticeShip;
let sticks: StickSet;
let cards: AllowedCards;
const section: CinemaSection = {
  async setup(ctx) {
    ship = new LatticeShip(ctx.cin);
    ctx.group.add(ship.group);
    sticks = new StickSet(ctx.cin, 4);
    ctx.group.add(sticks.group);
    cards = new AllowedCards(ctx.cin);
    await cards.ready;
    ctx.group.add(cards.group);
    const l = new THREE.PointLight(0xff8a2a, 30, 0, 2);
    l.position.set(0, 3, 6);
    ctx.group.add(l);
  },
  update(ctx, sub) {
    const t = sub.t;
    const T = t - 44;
    ctx.cin.scene.background = new THREE.Color(0x05070b);
    const draw = Math.min(1, T / 8);
    const toMind = Math.min(1, Math.max(0, (T - 12) / 6));
    ship.update(t, { draw, toMind, pos: new THREE.Vector3(0, 0, -40), heading: 0.35 });
    const p = ctx.cin.portrait;
    ctx.cin.shot(new THREE.Vector3(18, 9, 30), new THREE.Vector3(0, 9, -40), { fov: p ? 50 : 35, aperture: 0.02 });
    const gp = ship.anchor('gunport', 2);
    sticks.update(t, [arriveAt({ from: gp, to: new THREE.Vector3(6, 1, 8), at: 47, dur: 0.6 })]);
    cards.update(t, { hits: [50, 51, 52, 53], layout: { centre: new THREE.Vector3(6, 0, 10), size: 1.2, yaw: -0.4 } });
  },
  hud(ctx, t) {
    ship.drawGlow(ctx.cin, 1);
    cards.drawGlow(ctx.cin, t);
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
