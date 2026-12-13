import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { easeInOutCubic, lerp, seg, smooth } from '../../../kit/anim.ts';
import { WlLabel, labelGrade } from '../../../heroes/wl-label.ts';
import { LABEL_W, hemSillIf, hemPose, LATER_MEDIUM } from './d-label-shot.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { SHARED } from '../copy.ts';
import { WL, setVoid } from '../palette.ts';
import { LIFE } from '../look.ts';
import { ch2Times, type Ch2Times } from './c-time.ts';
import { panel6, panel6Flow, panel6Sched } from './ch2-panel.ts';
import { CStage, frameRect, lerpPose, needleFollow, panelFrame, type Pose } from './c-stage.ts';
import type { Sched } from './c-plan.ts';
import { addOtherPanels } from './c-hanging.ts';

/**
 * CH2 · 163.04–190.88 · builder C · PANEL 6, NOW: THE PROCESSION. Every voice.
 *
 * Both singers with the choir (`choir`): "Where there's life, there's hope / Where there's breath, there's a
 * choice / We can un-write a fate already written / If we lift up our voice / Where there's life, there's hope /
 * It's not over, it's not done / Rise to the occasion, humanity / And win". The band drops out ≈165–173.8
 * (voices nearly alone) and comes back on "If we lift up our voice"; from ≈155 s the take runs at ≈71.75 BPM
 * and the aligner's grid drifts, so beat motion keys to kick/snare onsets (clock.audio.kickP), never the grid.
 * The dawn's ch2 step swings the sun onto Panels 6–7 over the chorus (warm daylight). Shots (frameT-chosen):
 *   S1 HOUSES   start → breath      the houses, doors open, a person stepping out of each (worked on "Where
 *                                   there's life, there's hope"); HERE THEY COME OUT OF THEIR HOUSES
 *   S2 FORMS    breath → we         the procession forms: the needle works east from walker to walker, each a
 *                                   step further on in the stride (the stitched flipbook); the frame drifts with it
 *   S3 FIND     we → if             further along: HERE THEY FIND EACH OTHER, the groups' names (mothers and
 *                                   fathers, soldiers, police officers …) as each group is finished
 *   S4 VOICE    if → where3         the head: on "lift up our voice" the poles rise and the banners are worked,
 *                                   WE'D RATHER NOT DIE OF THIS · NOBODY BUILDS IT · A TREATY, PLEASE; HERE THEY
 *                                   LIFT UP THEIR VOICE (the band is back; the frame stays calm)
 *   S5 LABEL    where3 → its        the panel's museum label on the wall under the procession, held to read
 *   S6 EDGE     its → rise          the working edge beyond the head: walkers only in ink; the needle stitches
 *                                   the next one over its ink ("It's not over, it's not done")
 *   S7 HALL     rise → win          "Rise to the occasion, humanity": the hall wide in morning sun, the
 *                                   procession along the hanging, the crossing screen at its west end
 *   S8 WIN      win → end           cut on "win": the head's banners in full sun
 */

// ------------------------------------------------------------------ tweakables
/** cuts lead their word by this much (s) */
const CUT_LEAD = 0.1;
/** S4: the push on each kick once the band is back (m toward the cloth) and its decay (s); 0 since the polish pass
 * (2026-10-23: a camera pulsing on every kick reads as fidgety; the banners rise in a still frame) */
const KICK_PUSH = 0;
const KICK_TAU = 0.16;
/** lens */
const FOV = 30;
const APERTURE = 0.006;
/** S7: low along the procession (a: the near walkers big, the rest receding east), craning up and back a little on the held "humanity" (b: the procession along the sunlit wall, its people still people) */
const HALL_WIDE = {
  a: { pos: new THREE.Vector3(30.75, 1.5, 0.95), target: new THREE.Vector3(36.0, 1.56, 0.1), fov: 30 },
  b: { pos: new THREE.Vector3(31.5, 1.8, 1.85), target: new THREE.Vector3(35.2, 1.5, 0.15), fov: 31 },
  /** the low shot focuses on the walkers a couple of metres off */
  focusA: 2.2,
  pfov: 62,
  /** 9:16's own a / b (round 3, mv-19e: the 16:9 eyes on a 62° lens left the procession a sliver at the frame's
   * left edge, the tall frame an empty sunlit corridor for 6 s): nearer the wall on a longer lens, so the
   * procession runs from big at the left edge across the frame to the far end */
  pa: { pos: new THREE.Vector3(30.6, 1.5, 0.75), target: new THREE.Vector3(34.6, 1.5, 0.08), fov: 36 },
  pb: { pos: new THREE.Vector3(31.0, 1.75, 1.15), target: new THREE.Vector3(34.8, 1.5, 0.1), fov: 38 },
};
/** the label shot's exposure (× the metered one) */
const LABEL_EXPOSURE = 1;
/** 16:9: the read-along's share of the frame's foot the card keeps clear of (d-label-shot hemPose `tape`): the panel
 * grows to ~27% as it swaps to "It's not over" (179.5), over the card's foot at HEM's 0.25 */
const LABEL_TAPE = 0.3;
/** 9:16 (window 12): the card under the hem in its own shot too, framed as 16:9 (`on`; it was held at the frame's top
 * under the dado rail, the lower part of the tall frame bare wall, 178.0): the card at most `fill` of the width, the
 * read-along's share `tape` under it */
const LABEL_HEM9 = { on: true, fill: 0.94, tape: 0.28, dx: -0.138 };
/**
 * 9:16 (sweep 10 round 4, critic 4 #11): under the dado rail the wall card showed at the foot of the walkers' tall
 * frame, a bright blurred corner cut by the frame under the read-along (166.6-170.2). The card is hidden in these
 * shots (ids of `shots`); `&wlcard9=0` shows it everywhere, as before.
 */
const CARD_OUT9: string[] = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlcard9') === '0' ? [] : ['forms'];
/**
 * 16:9 (sweep 10 round 6): the same card's top edge showed at the foot of the walkers' wide frame too, a bright sliver
 * cut by the frame's bottom edge at the left under the read-along (166.6-170.2). Hidden in these shots in 16:9;
 * `&wlcard16=0` shows it, as before.
 */
const CARD_OUT16: string[] = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlcard16') === '0' ? [] : ['forms'];
/** `dx` (window 13): in its own 9:16 read the card (and so the frame centred on it) hangs this far along the panel from
 * LABEL_X (m, west), about one bar-pitch of the lower border: the tall frame then holds one whole cell centred, the dog
 * between its two bars (the next cells' plants ~2 cm off each edge), instead of the plant's cell with the dog's snout cut at the left edge and a bird halved at the right (178.0).
 * West of LABEL_X is further into the shade; a cut hides the move, as the raise */
/** the label under the panel (panel-local x of its centre): in the shade west of the sun patch (sunAt ≈ 0 at 177 s) */
const LABEL_X = 1.6;

type Rect = [cx: number, cy: number, w: number, h: number, yawDeg?: number, pitchDeg?: number];
/** framings on Panel 6 (panel-local m: centre x, y, width, height, eye yaw and pitch), start a / end b */
const FRAMES: Record<'houses' | 'forms' | 'find' | 'voice' | 'edge' | 'win', { land: { a: Rect; b: Rect }; por: { a: Rect; b: Rect } }> = {
  // the houses and the people stepping out, a slow drift east
  houses: { land: { a: [0.6, 0.255, 1.25, 0.33, -6], b: [0.72, 0.255, 1.18, 0.33, -4] }, por: { a: [0.4, 0.25, 0.6, 0.33, -6], b: [0.85, 0.25, 0.6, 0.33, -4] } },
  // the procession forming (the needle crossing from the tail toward the middle); 9:16 opens on the tail's first walker
  // (P6.x0), stitched from the cut, and drifts east after the needle (mv-sweep-3: it opened at 1.7, east of the
  // needle, on 0.5-0.7 s of bare linen)
  forms: { land: { a: [1.75, 0.25, 1.55, 0.33, -8], b: [2.35, 0.25, 1.55, 0.33, -6] }, por: { a: [1.45, 0.25, 0.62, 0.33, -8], b: [2.45, 0.25, 0.62, 0.33, -6] } },
  // the middle: HERE THEY FIND EACH OTHER and the groups' names
  find: { land: { a: [3.0, 0.26, 1.6, 0.34, -6], b: [3.25, 0.26, 1.6, 0.34, -4] }, por: { a: [2.85, 0.26, 0.7, 0.34, -6], b: [3.45, 0.26, 0.7, 0.34, -4] } },
  // the head: the banners rise; the caption over them
  voice: { land: { a: [4.68, 0.29, 1.32, 0.28, -10], b: [4.7, 0.29, 1.2, 0.27, -5] }, por: { a: [4.78, 0.3, 0.66, 0.26], b: [4.78, 0.3, 0.62, 0.25] } },
  // the working edge beyond the head: the ink walkers, the needle on the next one
  edge: { land: { a: [5.1, 0.22, 0.75, 0.25, -10], b: [5.14, 0.215, 0.5, 0.2, -6] }, por: { a: [5.12, 0.22, 0.42, 0.24, -8], b: [5.16, 0.22, 0.36, 0.22, -5] } },
  // "win": the banners in full sun
  win: { land: { a: [4.6, 0.31, 1.1, 0.22, -8], b: [4.6, 0.31, 1.05, 0.21, -6] }, por: { a: [4.78, 0.31, 0.5, 0.2, -6], b: [4.78, 0.31, 0.46, 0.19, -5] } },
};

type ShotId = 'houses' | 'forms' | 'find' | 'voice' | 'label' | 'edge' | 'hall' | 'win';
interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}
function shots(T: Ch2Times): Shot[] {
  const s: [ShotId, number][] = [
    ['houses', T.start],
    ['forms', T.where2 - CUT_LEAD],
    ['find', T.we - CUT_LEAD],
    ['voice', T.if - CUT_LEAD],
    ['label', T.where3 - CUT_LEAD],
    ['edge', T.its - CUT_LEAD],
    ['hall', T.rise - CUT_LEAD],
    ['win', T.win - 0.04],
  ];
  return s.map(([id, t0], i) => ({ id, t0, t1: s[i + 1]?.[1] ?? T.end }));
}

let stage: CStage;
let work: StitchWork;
let needle: Needle;
let SCHED: Sched;
let T: Ch2Times;
let SHOTS: Shot[];
let label: WlLabel;

function shotAt(t: number) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].t0) return SHOTS[i];
  return SHOTS[0];
}

function camera(ctx: SectionCtx, sh: Shot, t: number) {
  const cin = ctx.cin;
  const por = cin.portrait;
  const u = seg(t, sh.t0, sh.t1);
  const F = (r: Rect) => frameRect('p6', r[0], r[1], r[2], r[3], cin.aspect, { fov: FOV, room: por ? 0.24 : 0.26, yawDeg: r[4] ?? 0, pitchDeg: r[5] ?? 0 });
  const fr = (id: keyof typeof FRAMES, end: 'a' | 'b') => F(FRAMES[id][por ? 'por' : 'land'][end]);
  let pose: Pose;
  let aperture = APERTURE;
  switch (sh.id) {
    case 'houses':
    case 'forms':
    case 'find':
    case 'edge':
    case 'win':
      pose = lerpPose(fr(sh.id, 'a'), fr(sh.id, 'b'), smooth(u));
      break;
    case 'voice': {
      pose = lerpPose(fr('voice', 'a'), fr('voice', 'b'), smooth(u));
      // the band is back: a small push toward the cloth on each kick (onsets, not the drifting grid)
      const k = ctx.clock.audio.kickP(t, KICK_TAU);
      const dir = pose.target.clone().sub(pose.pos).normalize();
      pose.pos.addScaledVector(dir, KICK_PUSH * k);
      break;
    }
    case 'label': {
      // 16:9: the card under the procession's hem, the cloth's lower border across the frame's top (d-label-shot HEM),
      // held still (as ch1's and v1's: a push in took the card's foot under the read-along, 179.5);
      // 9:16: the card in the frame's upper part; the read-along line under it; drifting a little closer as it's read
      const hem = !por || LABEL_HEM9.on;
      const p = !hem ? label.frameOn({ fov: FOV, aspect: cin.aspect, fill: 0.94 }) : hemPose([label], FOV, cin.aspect, por ? { fill: LABEL_HEM9.fill, tape: LABEL_HEM9.tape } : { tape: LABEL_TAPE });
      if (!hem) {
        const up = new THREE.Vector3(0, 1, 0);
        const th = Math.tan(((FOV / 2) * Math.PI) / 180) * p.focus;
        p.pos.addScaledVector(up, -th * 0.22);
        p.target.addScaledVector(up, -th * 0.22);
        const toward = p.target.clone().sub(p.pos).normalize();
        p.pos.addScaledVector(toward, p.focus * 0.06 * smooth(u));
      }
      pose = p;
      break;
    }
    case 'hall': {
      // hold low along the procession through "Rise to the occasion,", crane up and back on the held "humanity"
      const k = easeInOutCubic(seg(t, T.humanity - 0.2, T.win - 0.35));
      const A = por ? HALL_WIDE.pa : HALL_WIDE.a, B = por ? HALL_WIDE.pb : HALL_WIDE.b;
      const a = { pos: A.pos.clone(), target: A.target.clone(), focus: HALL_WIDE.focusA, fov: A.fov };
      const b = { pos: B.pos.clone(), target: B.target.clone(), focus: B.pos.distanceTo(B.target), fov: B.fov };
      // a slow drift east along the walkers while it holds
      a.pos.x += 0.25 * smooth(seg(t, sh.t0, T.humanity));
      pose = lerpPose(a, b, k);
      aperture = lerp(0.004, 0.008, k);
      break;
    }
  }
  cin.shot(pose.pos, pose.target, { fov: pose.fov, focus: pose.focus, aperture });
  return pose;
}

/** the surface each shot meters on: the cloth, or the label's face */
/** the sunlit air on the cloth shots: a trace (the shafts veiled the dyes in front of the linen) */
const CLOTH_AIR = 0.0025;
const METER_N = (id: ShotId) => (id === 'label' ? label.normal() : panelFrame('p6').normal);

const section: CinemaSection = {
  async setup(ctx) {
    T = ch2Times(ctx);
    SHOTS = shots(T);
    stage = new CStage(ctx);
    SCHED = panel6Sched(T);
    work = stage.addPanel('p6', panel6(), SCHED, { inkUnder: true });
    // each person's outline first, then the wool from the feet up (ch2-panel WALK_FLOW)
    panel6Flow(work, T);
    // the hall wide sees the rest of the hanging
    await addOtherPanels(ctx, stage, ['p6']);
    // the needle's wool: the walnut of the walkers' outlines
    needle = new Needle({ thread: WL.walnut, len: 0.055 });
    ctx.group.add(needle.group);
    // 9:16 prints the card narrower with bigger type (as the bridge's and the prayer's: d-label-shot LABEL_W), so its
    // title reads in the tall frame (window 10: the 16:9 card was a small block in a bare wall)
    label = await WlLabel.create(ctx.cin, { label: SHARED.panels.voices.label, id: 'life/ch2/label', medium: LATER_MEDIUM, ...(ctx.cin.portrait ? { width: LABEL_W.w9, body: LABEL_W.body } : {}) });
    // under the dado rail; 16:9 raises it under the hem in its own shot (update, S5)
    stage.hall.hangLabel(label, 'p6', LABEL_X);
    // last: compile the shaders up front (wl-a: a heavy first frame can otherwise come back blank)
    await stage.warm(ctx);
  },
  update(ctx, sub) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const sh = shotAt(sub.frameT);
    // 16:9: the card just under the hem (d-label-shot HEM) only in its own shot, a cut in and out; under the dado rail
    // in every other (raised, it showed at the foot of the procession's wides under the read-along, 170.0)
    const own9 = ctx.cin.portrait && LABEL_HEM9.on && sh.id === 'label';
    stage.hall.hangLabel(label, 'p6', LABEL_X + (own9 ? LABEL_HEM9.dx : 0), hemSillIf(ctx.cin.portrait, sh.id === 'label', LABEL_HEM9.on));
    // 9:16: the card is out of the close shots whose foot it poked into under the read-along (CARD_OUT9)
    label.group.visible = !(ctx.cin.portrait ? CARD_OUT9 : CARD_OUT16).includes(sh.id);
    const pose = camera(ctx, sh, sub.t);
    // meter the exposure on what the shot looks at (the cloth, or the label)
    // the label is printed card: metered on its face it reads as paper, not as a lamp
    stage.hall.air = sh.id === 'hall' ? 0.012 : sh.id === 'label' ? 0 : CLOTH_AIR;
    stage.update(ctx.cin, sub, { meter: { p: pose.target, n: METER_N(sh.id) }, exposure: sh.id === 'label' ? LABEL_EXPOSURE : 1 });
    // a label read: no bloom or halation, so its ink stays crisp
    if (sh.id === 'label') labelGrade(ctx.cin);
    // the needle at the working edge of whatever is being stitched: the people stepping out, the walkers one by
    // one, the names, the banners, the next walker over its ink
    needleFollow(needle, work, SCHED, sub.frameT);
  },
  lyrics(ctx, t) {
    if (!SHOTS) return { ...LIFE };
    const sh = shotAt(t);
    if (sh.id === 'hall') return { ...LIFE, place: 'low' };
    return { ...LIFE, place: ctx.cin.portrait ? 0.8 : 'low' };
  },
};
export default section;
