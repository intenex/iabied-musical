import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { NIGHT, NIGHT_PRINT } from '../look.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCamPose, blendPose, shoot, wirePoint, type Pose } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr } from '../../../heroes/wd-print.ts';
import type { Cinema } from '../../../cinema.ts';
import { outroTimes, type OutroTimes } from './bd-time.ts';
import { Coda, codaTimes, type CodaTimes } from './outro-coda.ts';
import { drawColophon } from './outro-colophon.ts';

/**
 * OUTRO · 259.03–303.2 · BOTH (whispered), then the swell and the piano's fade (builder E).
 * Storyboard: docs/storyboard-12.md › OUTRO. Brief: docs/book/12-the-world-doesnt-end-when-you-die.md (last
 * rows; the Coda). Book: Ch. 9's last section ("The world doesn't end when you die. But it doesn't last much
 * longer.") and the Coda.
 *
 * Shots (chosen by the FRAME's time; the camera moves within them on sub.t):
 *   O1  start → "It"    "The world doesn't end when you die": THE LOCKED VIEW AS VIEW 7, all black ink (the
 *                       night frame, cartouche No. 7). On "world" one swallow is printed back onto the wire in
 *                       colour: its keyline first, then the colour soaking in. It sings, softly. A slow push.
 *   O2  → swell         "It just doesn't last much longer": the push goes on; on "longer" the black takes the
 *                       bird (it is inked over like everything else). The sheet is black.
 *   O3  swell → drop    THE CODA (outro-coda.ts): the full band crashes in after a breath of silence; No. 01's
 *                       watershed engraved in light; one road, then every road, runs downhill to one sea; the
 *                       light drains back to where the story would begin; SHARED.coda line by line.
 *   O4  drop → end      THE END CARD (outro-colophon.ts): the series' colophon on a washi sheet on the bench.
 * Words: SHARED.coda, SHARED.endCard, E_OUTRO (copy.ts). Word times: bd-time.ts (outroTimes; the swell and
 * the drop are found in the recording's loudness envelope). Edit map: ../EDIT.md (E · BD + OUTRO).
 */

// ---------------------------------------------------------------- tweakables (seconds relative to words)
/** the bird's keyline prints from "world" − a over b s; its colour from "world" + c over d s */
const BIRD_KEY = [0.1, 0.7] as const;
const BIRD_COLOUR = [0.45, 1.3] as const;
/** the bird sings from "end" for this long (s), softly */
const SING = [0.0, 3.6] as const;
/** the black takes the bird over "longer": from its start + a over b s */
const INKED = [0.05, 0.75] as const;
/** the push toward the bird: 0..1 of the way from the locked view to the bird's close framing, start → swell (r1 0.68 left
 * the returning swallow a speck on a phone) */
const PUSH = 0.85;
/** 9:16's push (sweep 7): it starts this far in along the same line and ends here (from the locked view's own frame,
 * 0 → 0.85, the returning bird stayed ~12 % of the frame's width in a tall black sheet for the first five seconds) */
const PUSH_PORT = [0.35, 0.92] as const;
/** the bird's close framing (offset from its head, fov 16:9 / 9:16) */
const BIRD_CAM = { off: new THREE.Vector3(-0.35, 0.12, 3.4), fov: 30, pfov: 46 };
/** the end card fades up this long after the drop */
const CARD_LAG = 1.0;
/** the camera's far clip (the film's default; br raises it for its night) */
const FAR = 400;
/** the song's last sung line ("...much longer") leaves this long after its last word (the kit's default 2.2 s hung it over
 * the Coda's first card; 0.7 s is every other line's exit) */
const LAST_LINE_HOLD = 0.7;

let view: View;
let coda: Coda;
let T: OutroTimes;
let C: CodaTimes;

/** the swallow that comes back (bird 0 on the bird wire; its perch is fixed) */
const BIRD_AT = wirePoint(2, 0.33).add(new THREE.Vector3(0.05, 0.2, 0));

function birdPose(cin: Cinema): Pose {
  return { pos: BIRD_AT.clone().add(BIRD_CAM.off), target: BIRD_AT.clone(), fov: cin.portrait ? BIRD_CAM.pfov : BIRD_CAM.fov };
}

/** which shot the frame is in */
const shotAt = (ft: number) => (ft < T.swell ? 'view' : ft < T.drop + CARD_LAG ? 'coda' : 'card');

const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
    coda = new Coda(ctx.group);
    T = outroTimes(ctx);
    C = codaTimes(T, 4 * ctx.clock.map.spb);
  },
  async prepare(_ctx, t) {
    // the watershed grows lazily, the first time a frame near the Coda is drawn
    if (t > T.swell - 2) await coda.ensure();
  },
  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const shot = shotAt(sub.frameT);
    // br raises the far clip for its night sky; frames render out of order, so pin ours every sub-frame
    cin.camera.far = FAR;
    view.group.visible = shot === 'view';
    if (shot === 'view') {
      coda.root.visible = false;
      const key = seg(t, T.world - BIRD_KEY[0], T.world - BIRD_KEY[0] + BIRD_KEY[1]);
      const col = smooth(seg(t, T.world + BIRD_COLOUR[0], T.world + BIRD_COLOUR[0] + BIRD_COLOUR[1]));
      const wet = 1 - seg(t, T.world + BIRD_COLOUR[0] + BIRD_COLOUR[1], T.world + BIRD_COLOUR[0] + BIRD_COLOUR[1] + 1.5);
      const sing = smooth(seg(t, T.end + SING[0], T.end + SING[0] + 0.4)) * (1 - smooth(seg(t, T.end + SING[1], T.end + SING[1] + 0.8)));
      const inked = smooth(seg(t, T.longer + INKED[0], T.longer + INKED[0] + INKED[1]));
      // heat 0: View 7's heat would bleach the returning bird's colours (everything else is under the black)
      view.update(viewState(7, { birds: key > 0 ? 1 : 0, inkBirds: inked, singing: 0.55 * sing, heat: 0 }), t);
      view.passes({ keyBirds: key, birds: col }, { birds: wet * col });
      const [k0, k1] = cin.portrait ? PUSH_PORT : [0, PUSH];
      const k = k0 + minJerk(seg(t, T.start, T.swell)) * (k1 - k0);
      shoot(cin, blendPose(viewCamPose(cin), birdPose(cin), k));
      printGrade(cin, { night: true });
      cin.scene.background = hdr(WD.ink);
      return;
    }
    if (shot === 'coda') {
      coda.update(cin, t, C, sub.frameT);
      return;
    }
    // the end card: the 3D world is black; the colophon is drawn in hud()
    coda.root.visible = false;
    cin.scene.background = new THREE.Color(0, 0, 0);
    cin.shot(new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, 0, 0), { fov: 40 });
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    const shot = shotAt(t);
    if (shot === 'view') frame(cin, { view: 7, night: true });
    else if (shot === 'coda') coda.hud(cin, t, C);
    else drawColophon(cin, t, T.drop + CARD_LAG, T.fileEnd);
  },
  lyrics: (_ctx, t) => ({ ...(t < T.swell ? NIGHT_PRINT : NIGHT), place: 'low', lastHold: LAST_LINE_HOLD }),
  shutter: 0.5,
};
export default section;
