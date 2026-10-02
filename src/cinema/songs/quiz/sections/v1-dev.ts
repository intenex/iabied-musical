import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { Puppet, type ArmPose, type MouthShape } from '../../../heroes/qz-puppets.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';

/**
 * PUPPET LOOK-DEV (builder B, not in the film): with ?qzdev=hostess|skeptic|both on
 * the render URL, v1 shows the puppet(s) at the mark in Studio Nine under a
 * follow spot, framed by ?qzcam=face|bust|full|hands|mouth, turned by ?qzyaw=rad,
 * with ?qzmouth=A|E|O|F|smile|closed|grim, ?qzarms=<pose>, ?qzblink=0..1,
 * ?qzlook=x,y,z, ?qzwink, ?qzbrow. Render it with:
 *   npx tsx render/frames.ts --video quiz-3d --at 40 --q "&qzdev=hostess&qzcam=face" --out …
 */
export const QZDEV = (() => {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams(location.search);
  const who = q.get('qzdev');
  if (!who) return null;
  const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
  return {
    who: who as 'hostess' | 'skeptic' | 'both',
    cam: (q.get('qzcam') ?? 'face') as 'face' | 'bust' | 'full' | 'hands' | 'mouth',
    yaw: num('qzyaw', 0),
    pitch: num('qzpitch', 0),
    mouth: (q.get('qzmouth') ?? undefined) as MouthShape | undefined,
    arms: (q.get('qzarms') ?? 'rest') as ArmPose,
    blink: q.has('qzblink') ? num('qzblink', 0) : undefined,
    wink: num('qzwink', 0),
    brow: num('qzbrow', 0),
    card: num('qzcard', 1),
    look: q.get('qzlook')?.split(',').map(Number),
  };
})();

interface DevState {
  studio: QzStudio;
  hostess: Puppet;
  skeptic: Puppet;
}
const DS = new WeakMap<SectionCtx, DevState>();

export async function devSetup(ctx: SectionCtx) {
  const studio = await QzStudio.create(ctx.cin);
  ctx.group.add(studio.group);
  const hostess = new Puppet('hostess', { env: studio.env });
  const skeptic = new Puppet('skeptic', { env: studio.env });
  studio.stage.add(hostess.group, skeptic.group);
  await Promise.all([hostess.ready, skeptic.ready]);
  const lines = ctx.clock.linesIn('v1');
  hostess.speak(lines.filter((l) => l.voice === 'lead'));
  skeptic.speak(lines.filter((l) => l.voice === 'duet'));
  DS.set(ctx, { studio, hostess, skeptic });
}

/** a look-dev SHEET: with ?qzdev=…&qzsheet=1 the frame time picks the view (40.0, 40.1, … one per 0.1 s) */
const SHEET: Partial<NonNullable<typeof QZDEV>>[] = [
  { cam: 'face', yaw: 0, mouth: 'closed' },
  { cam: 'face', yaw: 0.6, mouth: 'closed' },
  { cam: 'face', yaw: 1.45, mouth: 'closed' },
  { cam: 'mouth', yaw: 0.25, mouth: 'A' },
  { cam: 'mouth', yaw: 0.25, mouth: 'E' },
  { cam: 'mouth', yaw: 0.25, mouth: 'O' },
  { cam: 'mouth', yaw: 0.25, mouth: 'F' },
  { cam: 'mouth', yaw: 0.25, mouth: 'smile' },
  { cam: 'face', yaw: -0.5, mouth: 'smile', blink: 1 },
  { cam: 'bust', yaw: 0.3, mouth: 'closed' },
  { cam: 'full', yaw: 0.25 },
  { cam: 'face', yaw: 2.6, mouth: 'closed' },
];
export const SHEET_TIMES = SHEET.map((_, i) => (40 + i * 0.1).toFixed(1)).join(',');

export function devUpdate(ctx: SectionCtx, sub: SubFrame) {
  const S = DS.get(ctx)!;
  const q = new URLSearchParams(location.search);
  const k = Math.round((sub.frameT - 40) * 10);
  const D = { ...QZDEV!, ...(q.has('qzsheet') && k >= 0 && k < SHEET.length ? SHEET[k] : {}) };
  const cin = ctx.cin;
  const t = sub.t;
  const mark = STUDIO.slots.mark;
  const both = D.who === 'both';
  const hPos = mark.clone().add(new THREE.Vector3(both ? -0.45 : 0, 0, 0));
  const sPos = mark.clone().add(new THREE.Vector3(both ? 0.45 : 0, 0, 0));
  const main = D.who === 'skeptic' ? S.skeptic : S.hostess;
  const mPos = D.who === 'skeptic' ? sPos : hPos;
  // the camera
  const H = main.height;
  const headY = main.kind === 'hostess' ? 1.62 : 1.5;
  let tgt: THREE.Vector3;
  let dist: number;
  let fov = 30;
  if (D.cam === 'face') {
    tgt = new THREE.Vector3(0, headY + (main.kind === 'hostess' ? 0.05 : 0.02), 0);
    dist = main.kind === 'hostess' ? 0.95 : 0.8;
  } else if (D.cam === 'mouth') {
    tgt = new THREE.Vector3(0, headY - 0.06, 0.05);
    dist = 0.45;
  } else if (D.cam === 'bust') {
    tgt = new THREE.Vector3(0, headY - 0.25, 0);
    dist = 2.2;
  } else if (D.cam === 'hands') {
    tgt = new THREE.Vector3(0, 1.2, 0.15);
    dist = 1.6;
  } else {
    tgt = new THREE.Vector3(0, H * 0.52, 0);
    dist = 5.2;
    fov = 32;
  }
  if (both && D.cam === 'full') dist = 6;
  if (cin.portrait) dist *= 1.6;
  const camDir = new THREE.Vector3(Math.sin(D.yaw), Math.sin(D.pitch), Math.cos(D.yaw)).normalize();
  const tW = tgt.clone().add(both ? mark.clone().setY(0) : mPos.clone().setY(0));
  const cam = tW.clone().addScaledVector(camDir, dist);
  const look = D.look ? new THREE.Vector3(D.look[0], D.look[1], D.look[2]) : cam;
  const common = { frameT: sub.frameT, look, mouth: D.mouth, blink: D.blink, wink: D.wink, brow: D.brow };
  S.hostess.update(t, { ...common, pos: hPos, arms: D.arms, card: D.card, visible: D.who !== 'skeptic' });
  S.skeptic.update(t, { ...common, pos: sPos, arms: D.arms === 'rest' ? 'crossArms' : D.arms, visible: D.who !== 'hostess' });
  cin.shot(cam, tW, { fov, aperture: D.cam === 'face' || D.cam === 'mouth' ? 0.006 : 0.004, focus: dist });
  S.studio.update(cin, {
    t,
    ...studioBeat(ctx.clock, t),
    lights: { foh: 0.75, down: 0.6, mid: 0.6, up: 0.5, back: 1, follow: 0.45, exhibit: 0 },
    follow: { target: mark.clone().setY(1.2), radius: 1.1 },
    chase: 0.4,
  });
  gradeStudio(cin);
}
