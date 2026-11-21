import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { Cinema } from '../../../cinema.ts';
import { QzStudio, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';
import type { TvCamPose } from '../../../heroes/qz-house.ts';
import { Puppet } from '../../../heroes/qz-puppets.ts';
import { Dust } from '../../../dust.ts';
import { kitReady } from './bonus-kit.ts';
import { HazeCone } from './br1-world.ts';
import { newsPage, type NewsPage } from './br1-paper.ts';

/**
 * The bridge's stage (builder D; br1 and br2 each build one): builder A's
 * Studio Nine with every bank killed, ONE hard spotlight (A's `special` lamp,
 * so it lights the set's own shaders and every standard material alike) in a
 * raymarched haze cone, the exhibit plinth risen with the 2008 front page on
 * its turntable, and the hostess.
 *
 *   const B = await bridgeStage(ctx)
 *   B.light(cin, t, { spot, haze, dome, turn, bulbs, tower, chase, ceiling, blue, follow })   AFTER cin.shot
 *   B.top                       world point of the turntable surface centre (after light())
 */

export const BRIDGE_SPOT = {
  /** the lamp, high in the flies, a little to the right of the audience's view (stage-local) */
  pos: new THREE.Vector3(1.2, 9.2, 6.2),
  /** aimed just above the turntable, nudged toward the hostess's side */
  aim: new THREE.Vector3(-0.2, 1.0, 0.9),
  /** cone half-angle (rad): the pool takes in the plinth and the hostess beside it */
  angle: 0.135,
  color: '#FFF0DA',
  /** A's lamp power (irradiance at the lit point) */
  power: 2.2,
  /** the haze cone's brightness (the camera is often inside the beam: keep it a veil, not a fog) */
  haze: 0.03,
};

export interface BridgeStage {
  S: QzStudio;
  page: NewsPage;
  cone: HazeCone;
  dust: Dust;
  hostess: Puppet;
  top: THREE.Vector3;
  light(cin: Cinema, t: number, o: BridgeLight): void;
}

export interface BridgeLight {
  /** 0..1 the spot (multiplies its power and its haze) */
  spot: number;
  haze?: number;
  /** the bell jar: 1 on the turntable, 0 flown out */
  dome?: number;
  turn?: number;
  /** marquee bulbs (0 in the dark bridge) and the fly tower's bulbs */
  bulbs?: number;
  tower?: number;
  chase?: number;
  /** the far-up ceiling sign's light */
  ceiling?: number;
  /** the YES sign (never off; dimmed in the dark) */
  yes?: number;
  /** the stage banks for the floor shots (0 in the bridge) */
  down?: number;
  foh?: number;
  /** the follow spot on a target (stage-local) */
  follow?: { level: number; target: THREE.Vector3; radius?: number };
  /** how much the bulbs pulse with the music's kick drum (1, the studio's; 0 holds them steady) */
  pulse?: number;
  /** the lamp's cone half-angle (rad), in place of BRIDGE_SPOT.angle (br1's O: a pool that takes her and the floor; the
   *  haze cone keeps BRIDGE_SPOT's, a wider one greyed the whole frame) */
  spotAngle?: number;
  /** the TV cameras' poses (per camera, as the studio's state; undefined = its slot) */
  cams?: (TvCamPose | undefined)[];
}

export async function bridgeStage(ctx: SectionCtx): Promise<BridgeStage> {
  const cin = ctx.cin;
  await kitReady();
  const S = await QzStudio.create(cin, { reflect: true, audience: true });
  ctx.group.add(S.group);
  const page = await newsPage(ctx);
  S.plinthTop.add(page.mesh);
  page.place(new THREE.Vector3(0, 0.001, 0), 0.06);
  const cone = new HazeCone();
  ctx.group.add(cone.mesh);
  const dust = new Dust(cin.lensUniforms, 700, new THREE.Vector3(3, 7, 3), new THREE.Color(1.0, 0.92, 0.8));
  ctx.group.add(dust.points);
  const hostess = new Puppet('hostess', { env: S.env });
  ctx.group.add(hostess.group);
  await hostess.ready;
  const top = new THREE.Vector3(0, 1, 0.9);
  const B: BridgeStage = {
    S,
    page,
    cone,
    dust,
    hostess,
    top,
    light(c, t, o) {
      const sp = BRIDGE_SPOT;
      const beat = studioBeat(ctx.clock, t);
      S.update(c, {
        t,
        beat: beat.beat,
        kick: beat.kick * (o.pulse ?? 1),
        lights: { foh: o.foh ?? 0, down: o.down ?? 0, mid: 0, up: 0, back: 0, spill: 0, work: 0, exhibit: 0, follow: o.follow?.level ?? 0 },
        follow: o.follow ? { target: o.follow.target, radius: o.follow.radius } : undefined,
        special: o.spot > 0.001 ? { pos: sp.pos, target: sp.aim, color: sp.color, power: sp.power * o.spot, angle: o.spotAngle ?? sp.angle } : undefined,
        haze: 0.3 * (o.haze ?? 1),
        bulbs: o.bulbs ?? 0,
        chase: o.chase ?? 0.85,
        tower: o.tower ?? 0,
        signs: { yes: o.yes ?? 0.35, ceiling: o.ceiling ?? 0, applause: 0, oooh: 0, onAir: 0 },
        logo: { lit: 0, bulbs: 0 },
        board: { lit: 0 },
        plinth: { rise: 1, turn: o.turn ?? 0, dome: o.dome ?? 0, glow: 0 },
        singers: { lit: 0 },
        audience: { house: 0, rim: 0.3 * o.spot },
        cams: o.cams,
      });
      S.plinthTop.updateMatrixWorld(true);
      top.copy(S.anchor('plinthTop'));
      cone.set({ from: sp.pos, to: sp.aim, angle: sp.angle * 0.95, color: sp.color, amt: sp.haze * o.spot * (o.haze ?? 1), t });
      dust.points.position.copy(top).add(new THREE.Vector3(0, 2.6, 0));
      dust.update(t);
      (dust.mat.uniforms.uAmt as { value: number }).value = 0.45 * o.spot;
      gradeStudio(c);
    },
  };
  // pose the plinth once so the page's world transform is right before the first shot
  B.light(cin, 0, { spot: 0 });
  return B;
}
