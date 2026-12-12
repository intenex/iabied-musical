import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, hit } from '../../../kit/anim.ts';
import { CHORUS_REPEAT } from '../look.ts';
import { SHARED } from '../copy.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';
import { chorusProgram, chorusState } from '../../../heroes/qz-chorus.ts';
import { Puppet, armsAt } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern } from '../../../heroes/qz-podium.ts';
import { ch1Times, type Ch1Times } from './ch1-time.ts';

/**
 * CH1 · ≈21.0 → v1's first word − 0.12 (≈32.1) · THE HOSTESS sings the hook,
 * the backing singers answer (builder A). "Could a superintelligence do that?
 * (Do that!) Could a superintelligence do that? (Ding ding!) If the laws of
 * physics let it, and it's smart enough to try. Could it? (Yes!) Would it?
 * (Don't ask why!)"
 * Storyboard: docs/storyboard-09.md (CH1). Book: the show's own title question;
 * the host's "if it was smart enough and given a chance"; the wrap-up's "no
 * limits but the laws of physics". Could = this chapter; would = Ch. 5 (Nos. 06–07).
 * The choreography is the chorus kit (heroes/qz-chorus.ts), which builder E reuses.
 *
 * Shots (chosen by frame time):
 *   C1  start → "(Do"         the hostess at her mark sings to camera from low down, the logo above her lighting
 *                             word by word with her words (COULD · A · SUPERINTELLIGENCE · DO · THAT?)
 *   C2  "(Do" → 2nd "Could"   the three backing singers punch the air behind their frosted scrim
 *   C3  2nd "Could" → "(Ding" a whip to the big crane wide: the whole set, bulbs chasing on the beat, the audience
 *                             in the foreground; the logo lights again with the second line
 *   C4  "(Ding" → "If"        the tote board's gold DING lamps flash twice with the bell
 *   C5  "If" → "Could it?"    the tote board flips its two conditions: PHYSICS ALLOWS IT? ✓ on "physics",
 *                             SMART ENOUGH? ✓ on "smart"
 *   C6  "Could it?" → "Would" the YES sign flares white-hot on "(Yes!)"; the audience's hands go up
 *   C7  "Would" → "why"       the WOULD IT? panel flips over on its axle: NOT TONIGHT'S QUESTION (see songs 6–7)
 *   C8  "why" → end           the hostess winks
 * Words: copy.ts CHORUS_WORDS (the board, the panel). Word times: ch1-time.ts (the kit's chorusTimes).
 * Edit map: ../EDIT.md (A · INTRO + CH1).
 */

// ---------------------------------------------------------------- tweakables
/** C1: low on the hostess at her mark, the logo above (start → push) */
const C1_CAM = {
  l: { a: new THREE.Vector3(0.55, 0.62, 1.75), b: new THREE.Vector3(0.38, 0.68, 1.3), tgt: new THREE.Vector3(0, 2.75, -1.8), fov: 54 },
  p: { a: new THREE.Vector3(0.5, 0.62, 2.1), b: new THREE.Vector3(0.35, 0.68, 1.6), tgt: new THREE.Vector3(0, 2.9, -1.8), fov: 74 },
};
/** C2: the scrim, the singers' punch */
const C2_CAM = { l: { pos: new THREE.Vector3(3.0, 1.9, 1.7), fov: 38 }, p: { pos: new THREE.Vector3(4.4, 1.9, 2.8), fov: 54 } };
/** C2: aim this high on the scrim (m above its foot): low enough that its dark base takes the read-along */
const C2_AIM = { l: 0.85, p: 0.95 };
/** C3: the crane wide (a whip in, then the crane rises) */
const C3_CAM = {
  l: { a: new THREE.Vector3(1.2, 1.95, 12.45), b: new THREE.Vector3(-0.3, 4.6, 11.6), tgt: new THREE.Vector3(0, 2.7, -1.6), fov: 42 },
  p: { a: new THREE.Vector3(1.2, 1.95, 12.45), b: new THREE.Vector3(-0.3, 4.8, 12.2), tgt: new THREE.Vector3(0, 3.3, -1.6), fov: 64 },
};
/** C4: on the DING lamp and bell; C5: square on the board's rows (16:9: tight on the rows, the WOULD IT? panel cropped
 *  out below so the read-along sits on the blank third row; 9:16: the whole board, the read-along in the dark above it).
 *  C5 a → b: distance from the board's face (m), side: slide along it, lift: aim above the rows' middle */
/** C4: close on the left DING lamp and the bell (offset from their midpoint along the board's face, m). Round 3: 9:16 at
 *  fov 46 (was 40: the bell's shade was cut by the right edge, review-b item 11's "DING lamp out of frame", 26.0) */
const C4_CAM = { l: { off: new THREE.Vector3(0.7, -0.7, 2.9), drop: 0.62, fov: 30 }, p: { off: new THREE.Vector3(0.3, -0.75, 5.2), drop: 0.0, fov: 46 } };
const C5_CAM = {
  l: { a: 3.15, b: 2.75, side: 0.35, lift: 0.05, fov: 34 },
  p: { a: 6.6, b: 6.0, side: 0.3, lift: 0.35, fov: 50 },
};
/** C6: over the audience to the YES sign */
const C6_CAM = { l: { pos: new THREE.Vector3(0.0, 2.95, 15.2), tgt: new THREE.Vector3(1.4, 2.15, -2.4), fov: 41 }, p: { pos: new THREE.Vector3(0.0, 3.35, 15.6), tgt: new THREE.Vector3(1.7, 2.6, -2.4), fov: 60 } };
/** C7: the WOULD IT? panel close */
const C7_CAM = { l: { pos: new THREE.Vector3(-3.2, 1.75, 1.0), fov: 30 }, p: { pos: new THREE.Vector3(-4.6, 3.3, 3.3), fov: 56 } };
/** C8: the wink (offset from her head toward camera) */
const C8_CAM = { l: { off: new THREE.Vector3(0.2, -0.04, 1.45), fov: 30 }, p: { off: new THREE.Vector3(0.18, -0.08, 1.9), fov: 44 } };
/** C8: the close-up on her face sits a touch darker (the spot is right on her) */
const C8_EXPOSURE = 0.82;
/** where the hostess looks while she sings (stage-local): the main camera's lens (C1), then close for the wink (C8).
 *  Never the live camera: it still holds the previous frame's pose when a sub-frame starts */
const LOOK_MAIN = new THREE.Vector3(0.4, 1.0, 2.0);
const LOOK_WINK = new THREE.Vector3(0.2, 1.58, 0.85);
/** C1: the singer's look: the washes on the curtain dip and the follow spot takes her (the read-along sits on the dim curtain) */
const C1_LIGHTS = { foh: 0.7, down: 0.55, mid: 0.28, up: 0.14, back: 0.5, follow: 1.7, spill: 0.25 };
/** C1: less haze and a touch less exposure (the logo's bulbs are right overhead) */
const C1_HAZE = 0.45;
/** C1: the tinsel curtain dims behind her (1 = the full show) */
const C1_CURTAIN = 0.42;
const C1_EXPOSURE = 0.9;
/** where the read-along sits in each shot (fraction of the frame height: its last row's baseline), on a dark band */
/** (l = 16:9 y, p = 9:16 y; lx / lw = 16:9 x and width when the band sits off-centre: C8's close puts the chant and
 *  her line on the dark curtain left of her, and in 9:16 on the curtain over her head; sweep 7: low they sat on her
 *  dress and arms) */
/** C5 in 16:9 (sweep 10 r8, critic row 6): "If the laws of physics let it…" came up a third of a second early, blurred,
 *  across the DING close's rail while "(Ding ding!)" was sung (26.2-26.5): C4 and C5 had the read-along in one place, so
 *  the kit read the line ahead across the cut. C5's place is a line's third higher than C4's (more than the kit's
 *  tolerance for a moved line), so the line waits for the cut and arrives whole on it (`wholeByFirst`).
 *  `&qzlead=0` on the studio URL shows the old read-ahead. */
const LEAD_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzlead') !== '0';
const C5_PLACE_L = LEAD_ON ? 0.845 : 0.88;
const LYRIC_PLACE: Record<Shot, { l: number; p: number; lx?: number; lw?: number }> = {
  C1: { l: 0.91, p: 0.88 },
  C2: { l: 0.9, p: 0.88 },
  C3: { l: 0.91, p: 0.9 },
  C4: { l: 0.88, p: 0.9 },
  C5: { l: C5_PLACE_L, p: 0.2 },
  C6: { l: 0.85, p: 0.8 },
  C7: { l: 0.86, p: 0.82 },
  C8: { l: 0.6, p: 0.17, lx: 0.2, lw: 0.3 },
};
const GRADE = { exposure: 1.02 };

// ---------------------------------------------------------------- state
interface State {
  S: QzStudio;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
  T: Ch1Times;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8';
function shotAt(T: Ch1Times, t: number): Shot {
  if (t < T.doThat - 0.1) return 'C1';
  if (t < T.could2 - 0.08) return 'C2';
  if (t < T.ding - 0.08) return 'C3';
  if (t < T.if - 0.05) return 'C4';
  if (t < T.couldIt - 0.08) return 'C5';
  if (t < T.wouldIt - 0.08) return 'C6';
  if (t < T.why - 0.25) return 'C7';
  return 'C8';
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    const S = await QzStudio.create(cin);
    ctx.group.add(S.group);
    const hostess = new Puppet('hostess', { env: S.env });
    const skeptic = new Puppet('skeptic', { env: S.env });
    S.stage.add(hostess.group, skeptic.group);
    const podium = await Podium.create(cin);
    podium.place({ pos: STUDIO.slots.podium, yaw: STUDIO.slots.podiumYaw });
    S.stage.add(podium.group);
    const lectern = await Lectern.create(cin);
    lectern.place({ pos: STUDIO.slots.lectern, yaw: STUDIO.slots.lecternYaw });
    S.stage.add(lectern.group);
    await Promise.all([hostess.ready, skeptic.ready]);
    hostess.speak(ctx.clock.linesIn('ch1').filter((l) => l.voice === 'lead'));
    const T = ch1Times(ctx);
    S.board.set(0, 0, SHARED.studio);
    chorusProgram(S.board, T);
    ST.set(ctx, { S, hostess, skeptic, podium, lectern, T });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { S, T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const ch = chorusState(T, t);

    // ---- the hostess at her mark, singing with the stick mic
    const mark = STUDIO.slots.mark;
    st.hostess.update(t, {
      pos: mark,
      yaw: 0,
      frameT: sub.frameT,
      arms: (u: number) => armsAt(u, [
        [0, 'mic'],
        [T.couldIt - 0.2, 'present'],
        [T.wouldIt + 0.1, 'mic'],
      ]),
      look: shot === 'C8' ? LOOK_WINK : LOOK_MAIN,
      smile: 0.6,
      wink: smooth(seg(t, T.why - 0.05, T.why + 0.12)) * (1 - smooth(seg(t, T.whyEnd + 0.1, T.whyEnd + 0.3))),
    });
    const sp = STUDIO.slots.podium;
    const yaw = STUDIO.slots.podiumYaw;
    st.skeptic.update(t, { pos: new THREE.Vector3(sp.x - Math.sin(yaw) * 0.42, 0, sp.z - Math.cos(yaw) * 0.42), yaw, frameT: sub.frameT, arms: 'crossArms', lean: -0.04, browL: 0.3, eyesOpen: 0.85 });
    st.podium.update(t, { score: 0 });
    st.lectern.update(t, { taken: 0 });

    // ---- camera
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 35;
    let aperture = 0.02;
    let focus: number | undefined;
    if (shot === 'C1') {
      const c = C1_CAM[k];
      const u = easeInOutCubic(seg(t, T.could1 - 0.3, T.doThat));
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      focus = pos.distanceTo(mark.clone().setY(1.5));
      aperture = 0.018;
    } else if (shot === 'C2') {
      const c = C2_CAM[k];
      pos = c.pos.clone().add(new THREE.Vector3(0.1, 0, -0.25).multiplyScalar(seg(t, T.doThat - 0.1, T.could2)));
      tgt = STUDIO.slots.scrim.pos.clone().add(new THREE.Vector3(0, C2_AIM[k], 0));
      fov = c.fov;
      aperture = 0.02;
    } else if (shot === 'C3') {
      const c = C3_CAM[k];
      const u = easeInOutCubic(seg(t, T.could2 - 0.08, T.ding));
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.03;
      focus = pos.distanceTo(new THREE.Vector3(0, 2, -1));
    } else if (shot === 'C4') {
      const c = C4_CAM[k];
      const yaw = STUDIO.slots.board.yaw;
      const mid = S.anchor('dingL').lerp(S.anchor('bell'), P ? 0.5 : 0.55);
      const off = c.off.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      pos = mid.clone().add(off).add(new THREE.Vector3(0.04, 0.02, -0.12).multiplyScalar(seg(t, T.ding - 0.08, T.if)));
      tgt = mid.clone().add(new THREE.Vector3(0, -0.08 - c.drop, 0));
      fov = c.fov;
      aperture = 0.012;
      focus = pos.distanceTo(S.anchor('dingL'));
    } else if (shot === 'C5') {
      const c = C5_CAM[k];
      const u = easeInOutCubic(seg(t, T.if - 0.05, T.couldIt));
      const yaw = STUDIO.slots.board.yaw;
      const nrm = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const along = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      tgt = S.anchor('row1').lerp(S.anchor('row2'), 0.5).add(new THREE.Vector3(0, c.lift, 0));
      pos = tgt.clone().addScaledVector(nrm, lerp(c.a, c.b, u)).addScaledVector(along, c.side).add(new THREE.Vector3(0, 0.08, 0));
      fov = c.fov;
      aperture = 0.012;
      focus = pos.distanceTo(tgt);
    } else if (shot === 'C6') {
      const c = C6_CAM[k];
      pos = c.pos.clone().add(new THREE.Vector3(0, 0.12 * seg(t, T.couldIt, T.wouldIt), -0.15 * seg(t, T.couldIt, T.wouldIt)));
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.02;
      focus = pos.distanceTo(STUDIO.slots.signs.yes.pos);
    } else if (shot === 'C7') {
      const c = C7_CAM[k];
      pos = c.pos.clone();
      tgt = S.anchor('would');
      fov = c.fov;
      aperture = 0.015;
    } else {
      const c = C8_CAM[k];
      const head = st.hostess.anchor('head');
      pos = head.clone().add(c.off);
      tgt = head.clone();
      fov = c.fov;
      aperture = 0.01;
    }
    // (round 3: the chorus cues kick nothing: cam-kick.ts)
    cin.shot(pos, tgt, { fov, aperture, focus });

    // ---- the studio, full showbiz
    S.update(cin, {
      t,
      ...studioBeat(ctx.clock, t),
      ...ch,
      haze: shot === 'C1' ? C1_HAZE : 1,
      curtainLevel: shot === 'C1' ? C1_CURTAIN : 1,
      lights: shot === 'C1' ? C1_LIGHTS : { foh: 1, down: 1, mid: 1, up: 1, back: 1, follow: shot === 'C8' ? 0.9 : 0.8, spill: 1 },
      follow: { target: mark.clone().setY(1.0), radius: 0.95 },
      plinth: { rise: 0 },
      audience: { ...ch.audience, clap: 0 },
      cams: [{ tally: 0 }, { tally: shot === 'C1' || shot === 'C8' ? 1 : 0 }, { tally: shot === 'C3' || shot === 'C6' ? 1 : 0 }],
      tower: 0.4,
    });
    gradeStudio(cin, GRADE);
    cin.grade.bloom += ch.cue.yes * 0.25 + ch.cue.ding * 0.2;
    cin.grade.exposure *= 1 + 0.1 * ch.cue.yes;
    if (shot === 'C8') cin.grade.exposure *= C8_EXPOSURE;
    if (shot === 'C1') cin.grade.exposure *= C1_EXPOSURE;
    void lerp;
    void hit;
  },

  shutter: 0.45,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...CHORUS_REPEAT };
    const s = shotAt(st.T, t);
    // each shot puts the read-along on its calmest, darkest band (LYRIC_PLACE)
    const lp = LYRIC_PLACE[s];
    return { ...CHORUS_REPEAT, place: P ? lp.p : lp.l, ...(!P && lp.lx !== undefined ? { x: lp.lx, width: lp.lw } : {}), ...(s === 'C5' && !P && LEAD_ON ? { wholeByFirst: true } : {}) };
  },
};
export default section;
