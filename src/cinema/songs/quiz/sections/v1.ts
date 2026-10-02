import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { VOICES } from '../look.ts';
import { Puppet, armsAt } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern, verdict, drawVerdict, applyVerdictGrade, buzzLamp } from '../../../heroes/qz-podium.ts';
import { StandInStage, STANDIN_SLOTS } from './v1-stage.ts';
import { QZDEV, devSetup, devUpdate } from './v1-dev.ts';

/**
 * VERSE 1 · 31.9–54.9 · question one: the power light (builder B).
 * BLOCKING PASS: the shared puppets and podium on a stand-in stage.
 */
interface State {
  stage: StandInStage;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    if (QZDEV) return devSetup(ctx);
    const cin = ctx.cin;
    const stage = new StandInStage(cin);
    const hostess = new Puppet('hostess', { env: cin.envMap });
    const skeptic = new Puppet('skeptic', { env: cin.envMap });
    const [podium, lectern] = await Promise.all([Podium.create(cin), Lectern.create(cin), hostess.ready, skeptic.ready]);
    ctx.group.add(stage.group, hostess.group, skeptic.group, podium.group, lectern.group);
    const lines = ctx.clock.linesIn('v1');
    hostess.speak(lines.filter((l) => l.voice === 'lead'));
    skeptic.speak(lines.filter((l) => l.voice === 'duet'));
    podium.place({ pos: STANDIN_SLOTS.contestant.clone().add(new THREE.Vector3(0, 0, 0.45)), yaw: -0.25 });
    lectern.place({ pos: STANDIN_SLOTS.hostess.clone().add(new THREE.Vector3(0, 0, 0.45)), yaw: 0.25 });
    ST.set(ctx, { stage, hostess, skeptic, podium, lectern });
  },
  update(ctx, sub: SubFrame) {
    if (QZDEV) return devUpdate(ctx, sub);
    const S = ST.get(ctx)!;
    const t = sub.t;
    const cin = ctx.cin;
    const cam = new THREE.Vector3(0, 1.6, 7.5);
    S.hostess.update(t, { pos: STANDIN_SLOTS.hostess, yaw: 0.25, frameT: sub.frameT, look: cam, card: 1, arms: armsAt(t, [[32, 'rest'], [33, 'cardUp'], [35, 'present'], [38, 'mic']]) });
    S.skeptic.update(t, { pos: STANDIN_SLOTS.contestant, yaw: -0.25, frameT: sub.frameT, look: cam, arms: armsAt(t, [[32, 'crossArms'], [43.5, 'scoff'], [45.5, 'crossArms'], [51.2, 'protest']]), brow: 0.4 });
    S.podium.update(t, { answer: t > 43.5 && t < 46.5 ? 1 : 0, buzz: buzzLamp(t, 46.46) });
    S.lectern.update(t, { taken: 1 });
    const v = verdict(t, 46.46, 'buzz');
    cin.shot(cam.clone().add(v.kick), new THREE.Vector3(0, 1.3, 0).add(v.kick), { fov: 34, aperture: 0.01, roll: v.roll });
    cin.scene.background = new THREE.Color(0x05060a);
    applyVerdictGrade(cin, v);
  },
  hud(ctx, t) {
    if (QZDEV) return;
    drawVerdict(ctx.cin, t, 46.46, 'buzz');
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
