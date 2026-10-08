import * as THREE from 'three';
import type { Lab } from './index.ts';
import { Moment } from '../look/lumen/moment.ts';
import { Hand, HAND_SHAPES } from '../look/lumen/hand.ts';
import { LumenLines } from '../look/lumen/lines.ts';
import { shade } from '../look/lumen/light.ts';

/**
 * LOOK-DEV for the show's book scenes (docs/16-the-show.md › Look-dev): "LUMEN",
 * people drawn in continuous lines of light. System: src/cinema/look/lumen/.
 *
 *   npx tsx render/frames.ts --lab look-lumen --video easy-3d --at 0,1,2 --out <dir>
 *   npx tsx render/frames.ts --lab look-lumen --video easy-3d --w 1080 --h 1920 --at 3 --out <dir>
 *   motion: --at 4,4.0833,…,6 --sheet          timing: --q '&lsamples=1'
 * t: 0 wide · 1 June close-up · 2 Felix close-up · 3 portrait two-shot · 4–6 motion test
 *    · 20–27 dev: a hand in each HAND_SHAPES pose (rest, hold, phone, point, open, type, mug), orbiting
 *    (Felix: "Nobody can predict the future"). Dev views: 10–12 June head turntable, 12–14 Felix.
 *
 * ── How it works ───────────────────────────────────────────────────────────
 * Every body part, prop and the lamp shade is a closed mesh defined in code (forms.ts:
 * Loft = splined superellipse rings, Star = radial surface; head.ts sculpts heads from
 * smooth-unioned ellipsoids). Each sub-frame the occluding contour seen from the camera is
 * extracted exactly (n·(p−eye) = 0 over the triangles), chained, smoothed and drawn as a
 * glowing stroke (lines.ts: screen-space ribbons, white-hot core, shader depth of field,
 * mirrored in the glossy table). The same meshes write depth, so hidden lines vanish.
 * Faces, hair, seams and props are designed strokes on those surfaces. Lines are lit
 * (light.ts): warm pendant key, Cherenkov-blue laptop, cool window rim.
 *
 * ── Driving a character (scene-engine API; full detail in look/lumen/character.ts) ─
 *   const june = new Character(scene, JUNE_DESIGN, { pos, yaw })
 *   june.pose({
 *     face: { jaw, wide, smile, press, teeth, tuck, round,      // mouth (perform.ts visemes)
 *             blink, lid, squint, wideEye,                       // eyes
 *             browUp, browIn, browKnit, browAsym },              // brows
 *     look: worldPoint,                                         // irises aim; lids follow
 *     yaw, pitch, roll,                                         // head turn / nod / tilt (rad)
 *     lean, side, twist, breath, shrug,                         // torso
 *     handL / handR: { pos, dir, palm, shape: 'rest'|'hold'|'point'|'open'|'mug'|'type', elbow },
 *     hairLag: [x, y],                                          // loose strands' spring sway
 *   })
 *   june.draw(lines, cameraPos, { reveal })                     // reveal 0..1 = draw-on entrance
 *   june.aimHead(target) → { yaw, pitch };  june.headPoint(local) for framing; june.wrist[i]
 *
 *   perform.ts: visemeKeys(words) from ElevenLabs word/char timings → mouthAt(t, keys)
 *   (coarticulated), blinkAt(t, times), breath(t), lag(t, f) springs for follow-through.
 *   moment.ts is a worked example: poses, a letter hung from a hand, five cameras.
 */
let m: Moment;
let devHand: Hand;
let devLines: LumenLines;
const DEV = new THREE.Vector3(0, 60, 0);
const SHAPES = ['rest', 'hold', 'phone', 'point', 'open', 'type', 'mug'] as const;
const lab: Lab = {
  duration: 8,
  setup(cin) {
    // &lsamples=N overrides the sub-frame count (timing tests: 1 = what a live browser view would do)
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
    cin.samples = q.has('lsamples') ? Number(q.get('lsamples')) : 3;
    m = new Moment(cin);
    devHand = new Hand(-1, 1).addTo(cin.scene);
    devLines = new LumenLines(cin, { noMirror: true });
    cin.scene.add(devLines.group);
  },
  frame(cin, t) {
    cin.begin();
    if (t >= 20) {
      // dev: one hand, close
      const shape = SHAPES[Math.min(SHAPES.length - 1, Math.floor(t - 20))];
      const a = ((t % 1) - 0.5) * Math.PI * 1.2;
      cin.frame(t, () => {
        const wrist = new THREE.Matrix4().compose(DEV, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0.4, 0.1)), new THREE.Vector3(1, 1, 1));
        devHand.place(wrist, HAND_SHAPES[shape]);
        const c = DEV.clone().add(new THREE.Vector3(0, 0.07, 0));
        cin.shot(c.clone().add(new THREE.Vector3(Math.sin(a) * 0.32, 0.06, Math.cos(a) * 0.32)), c, { fov: 30, aperture: 0 });
        devLines.sync();
        devLines.begin();
        const C: number[] = [], W: number[] = [];
        for (const f of devHand.forms)
          for (const ch of f.outline(cin.camera.position)) {
            const n = ch.p.length / 3;
            shade(ch.p, ch.n, n, C, W);
            if (ch.closed) ch.p.push(ch.p[0], ch.p[1], ch.p[2]);
            devLines.stroke(ch.p, ch.p.length / 3, { width: 1.6, color: [1, 0.86, 0.72], intensity: 1.2 });
          }
        for (const d of devHand.decor()) {
          const fl: number[] = [];
          for (const p of d.p) fl.push(p.x, p.y, p.z);
          devLines.stroke(fl, d.p.length, { width: 1.0, color: [1, 0.86, 0.72], intensity: d.k * 1.4 });
        }
        devLines.end();
        cin.scene.background = new THREE.Color(0x010204);
        cin.grade.bloom = 0.3;
      });
      return;
    }
    cin.frame(t, (sub) => m.update(sub));
  },
};
export default lab;
