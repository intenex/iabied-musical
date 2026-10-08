import type { Lab } from './index.ts';
import { Moment } from '../look/lumen/moment.ts';

/**
 * LOOK-DEV for the show's book scenes (docs/16-the-show.md › Look-dev): "LUMEN",
 * people drawn in continuous lines of light. System: src/cinema/look/lumen/.
 *
 *   npx tsx render/frames.ts --lab look-lumen --video easy-3d --at 0,1,2 --out <dir>
 *   npx tsx render/frames.ts --lab look-lumen --video easy-3d --w 1080 --h 1920 --at 3 --out <dir>
 *   motion: --at 4,4.0833,…,6 --sheet          timing: --q '&lsamples=1'
 * t: 0 wide · 1 June close-up · 2 Felix close-up · 3 portrait two-shot · 4–6 motion test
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
const lab: Lab = {
  duration: 8,
  setup(cin) {
    // &lsamples=N overrides the sub-frame count (timing tests: 1 = what a live browser view would do)
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
    cin.samples = q.has('lsamples') ? Number(q.get('lsamples')) : 3;
    m = new Moment(cin);
  },
  frame(cin, t) {
    cin.begin();
    cin.frame(t, (sub) => m.update(sub));
  },
};
export default lab;
