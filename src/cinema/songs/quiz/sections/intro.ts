import * as THREE from 'three';
import { minJerk } from '../../../kit/motion.ts';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, shake, hit, clamp01 } from '../../../kit/anim.ts';
import { VOICES } from '../look.ts';
import { SHARED } from '../copy.ts';
import { QzStudio, STUDIO, studioBeat, gradeStudio } from '../../../heroes/qz-studio.ts';
import { Puppet, armsAt } from '../../../heroes/qz-puppets.ts';
import { Podium, Lectern } from '../../../heroes/qz-podium.ts';
import { introTimes, type IntroTimes } from './intro-time.ts';
import { Monitor } from './intro-card.ts';
import { RuleCard } from './intro-rule.ts';
import { castSuper } from './intro-hud.ts';
import { softKick } from './cam-kick.ts';

/**
 * INTRO · 0 → ch1's first word − 0.12 (≈21.0) · THE ANNOUNCER (spoken): "Live
 * from Studio Nine, it's the quiz show where we ask if a superintelligent AI
 * could really pull off the scary stuff, and the answer is always YES! Please
 * welcome your hostess!" then the applause (builder A).
 * Storyboard: docs/storyboard-09.md (INTRO). Book: Ch. 6 stages its evidence
 * as this very quiz show, and ties one hand behind its back first: only tricks
 * human science already understands (no magic sticks).
 *
 * Shots (chosen by frame time):
 *   I1  0 → "Live"           a 1960s colour test card on a studio monitor hung over the house: PLEASE STAND BY
 *   I2  "Live" → "it's"      cut to the back of the dark house: the red ON AIR box snaps on, camera 2's tally goes
 *                            red; the lens pushes over the audience's heads toward the black stage
 *   I3  "it's" → "and"       the set lights up bank by bank on the announcer's words (foh, down, mid, up, back);
 *                            the logo spells itself in bulbs (COULD A … SUPERINTELLIGENCE on "superintelligent" …
 *                            DO THAT?); on "scary" the exhibit plinth rises out of its trap, empty, under its dome
 *   I4  "and" → "Please"     the giant YES sign: dark until "YES!", then it bangs on (flare, camera kick) and
 *                            stays lit for the rest of the film
 *   I5  "Please" → applause  a follow spot hits the gold tinsel curtain; on "hostess!" it parts and THE HOSTESS
 *                            steps through; APPLAUSE flashes from "hostess!" to the chorus
 *   I6  RULE_AT → SKEP_AT    she holds the house-rule card up to camera: TONIGHT'S RULE / ONLY TRICKS HUMANS
 *                            ALREADY UNDERSTAND / NO MAGIC STICKS; the cast super THE HOSTESS
 *   I7  SKEP_AT → end        MR. SOBERSKEPTIC at his podium, arms crossed; the split-flap nameplate riffles into
 *                            MR. SOBERSKEPTIC; score 0; the cast super THE SKEPTIC
 * Words: copy.ts SHARED (rule, cast) and INTRO (test card). Word times: intro-time.ts. Test card: intro-card.ts.
 * The rule card: intro-rule.ts. Supers: intro-hud.ts. Edit map: ../EDIT.md (A · INTRO + CH1).
 */

// ---------------------------------------------------------------- tweakables
/** I6/I7: the applause's two beats (s; no words to key to: the applause after "hostess!") */
const RULE_AT = 16.3;
const SKEP_AT = 18.6;
/** I6: THE HOSTESS super slides in this long after "hostess" ends (s): the read-along's line has left by then (a line
 *  leaves 0.7 s after its last word, kit/lyrics.ts). Round 3: it came in at RULE_AT + 0.25 and its right edge butted the
 *  fading "Please welcome your hostess!" at the same height (16.5-17.0, review-b item 11) */
const SUPER_AFTER = 0.75;
/** I6: where THE HOSTESS super sits (its side, its top as a share of the frame's height, its size). 16:9 (sweep 10 r8,
 *  critic row 1): on the left at 0.74 it lay under her chin at 17.2 and, as the push-in carried her face down, over her
 *  mouth by 18.3, the first time we meet her; it sits on the right now, on the curtain under the rule card, clear of her
 *  face and her raised forearm for the whole shot (the read-along's line has left that corner by then, SUPER_AFTER).
 *  9:16 keeps its place on her dress. `&qzsuper=0` on the studio URL shows the old place. */
const I6_SUPER_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzsuper') !== '0';
const I6_SUPER: { l: { side: 'left' | 'right'; y: number; k: number }; p: { side: 'left' | 'right'; y: number; k: number } } = {
  l: I6_SUPER_ON ? { side: 'right', y: 0.76, k: 0.9 } : { side: 'left', y: 0.74, k: 1 },
  p: { side: 'left', y: 0.8, k: 1 },
};
/** I1: the monitor hangs over the house (house coordinates), facing the stage-side camera */
const MONITOR_AT = new THREE.Vector3(2.6, 4.7, 7.2);
const I1_CAM = { l: { pos: new THREE.Vector3(2.66, 4.72, 8.35), fov: 38 }, p: { pos: new THREE.Vector3(2.62, 4.75, 8.55), fov: 50 } };
/** I2: from the back of the house over the heads, past camera 2 */
const I2_CAM = {
  l: { a: new THREE.Vector3(0.0, 1.65, 12.6), b: new THREE.Vector3(0.3, 1.6, 8.3), tgt: new THREE.Vector3(-0.7, 2.0, -1.5), fov: 44 },
  p: { a: new THREE.Vector3(0.0, 1.65, 12.6), b: new THREE.Vector3(0.2, 1.5, 8.6), tgt: new THREE.Vector3(-0.6, 2.9, -1.5), fov: 70 },
};
/** I2: it opens looking up at the ON AIR box as it snaps on, then pans down to the stage as the push begins */
const I2_LOOK0 = { l: new THREE.Vector3(-1.9, 3.1, 3.0), p: new THREE.Vector3(-1.7, 3.4, 3.0) };
/** the ON AIR box's height in the intro (house y): lower than the rest of the film's (it hangs clear of the logo and APPLAUSE there), so I2's pan down from it stays gentle */
const ON_AIR_Y = 4.3;
/** I7: in on the skeptic and his nameplate (offsets from the podium slot) */
const I7_CAM = {
  l: { a: new THREE.Vector3(-1.0, 1.45, 3.0), b: new THREE.Vector3(-0.75, 1.4, 2.35), tgt: new THREE.Vector3(0.05, 1.12, -0.25), fov: 32 },
  p: { a: new THREE.Vector3(-0.9, 1.45, 3.4), b: new THREE.Vector3(-0.7, 1.4, 2.7), tgt: new THREE.Vector3(0.05, 1.12, -0.25), fov: 46 },
};
/** I3: a hard cut back to the centre aisle among the audience: the set lighting up above the dark riser and the
 *  rows of heads (the read-along sits on that dark band); a slow creep in as the logo spells */
const I3_CAM = {
  l: { a: new THREE.Vector3(0.0, 2.1, 13.4), b: new THREE.Vector3(0.0, 2.05, 12.9), ta: new THREE.Vector3(0, 1.25, -2.0), tb: new THREE.Vector3(0, 1.5, -2.4), fov: [46, 46] as const },
  p: { a: new THREE.Vector3(0.32, 2.1, 13.4), b: new THREE.Vector3(0.3, 2.05, 12.9), ta: new THREE.Vector3(0, 2.0, -2.0), tb: new THREE.Vector3(0, 2.3, -2.4), fov: [66, 66] as const },
};
/** I4: a crane across to the YES sign */
const I4_CAM = {
  l: { a: new THREE.Vector3(2.0, 3.6, 5.6), b: new THREE.Vector3(3.2, 4.5, 3.4), fov: 34 },
  p: { a: new THREE.Vector3(2.4, 3.8, 6.2), b: new THREE.Vector3(3.6, 4.6, 3.8), fov: 52 },
};
/** I5: the curtain, low and centred; the lens creeps in as it parts */
const I5_CAM = {
  l: { a: new THREE.Vector3(0.5, 1.45, 6.4), b: new THREE.Vector3(0.2, 1.35, 3.2), tgt: new THREE.Vector3(0, 1.75, -2.6), fov: 34 },
  p: { a: new THREE.Vector3(0.5, 1.5, 7.2), b: new THREE.Vector3(0.2, 1.4, 3.9), tgt: new THREE.Vector3(0, 1.85, -2.6), fov: 52 },
};
/** I5: the hostess steps through: from behind the curtain to her first mark */
const HOSTESS_FROM = new THREE.Vector3(0, 0, -3.7);
const HOSTESS_TO = new THREE.Vector3(0, 0, -1.6);
/** she starts her step this long after "hostess!" and takes STEP_DUR s */
const STEP_LAG = 0.15;
const STEP_DUR = 0.9;
/** I6: close on the card (offset from her head, camera side) */
const I6_CAM = { l: { off: new THREE.Vector3(0.1, -0.02, 1.35), fov: 30 }, p: { off: new THREE.Vector3(0.0, -0.1, 2.35), fov: 44 } };
/** I6: how far the close pushes in over the shot (m). 9:16 (sweep 10 r4): from 2.1 m with a 0.25 m push the rule card
 *  slid off the right edge after a second ("ONLY TRICKS HUMA"); from 2.35 m with a small push it stays whole, with a margin */
const I6_PUSH = { l: 0.25, p: 0.08 };
/** I6: the point the close frames, between her head and the card's middle, as a fixed world point (round 3: the camera
 *  rode the live head and card anchors, so it fidgeted 2-6 px a frame as the card settled, 16.3-16.6; this is where they
 *  settle, from the camera probe) */
const I6_MID = new THREE.Vector3(0.238, 1.714, -1.492);
/** I4: the camera's dip as YES bangs on (m at its peak, straight down) and its ease (s; round 3: hit() moved it in
 *  one frame, the probe's POP at 12.0; its forward part stalled the pull-back for 3 frames in 9:16; now a dip from rest
 *  with a 0.1 s rise, softKick in cam-kick.ts) */
const YES_KICK = { amount: new THREE.Vector3(0, -0.04, 0), attack: 0.1, tau: 0.25 };
/** I3: each light bank snaps on with one of the announcer's words (keys of intro-time.ts); the backlight leads its word */
const BANK_WORDS = { foh: 'quiz', down: 'show', mid: 'ask', up: 'if', back: 'superintelligent' } as const;
const BACK_LEAD = 0.25;
/** before the show: a dim backlight (so the audience's heads read as silhouettes) and a grey work light */
const PRESHOW_BACK = 0.4;
const PRESHOW_WORK = 0.25;
/** I3: DO THAT? finishes spelling this long after "could" */
const SPELL_TAIL = 0.2;
/** I3: the plinth rises over PLINTH_UP s from "scary"; it sinks from "always" until YES's end + PLINTH_DOWN */
const PLINTH_UP = 0.9;
const PLINTH_DOWN = 0.6;
/** I4: the YES sign's white-hot flare on "YES!" (0 = none) */
const YES_FLARE = 1.4;
/** I5: the curtain parts from "hostess!" over CURTAIN_DUR s; APPLAUSE blinks at APPLAUSE_HZ to the end */
const CURTAIN_DUR = 1.15;
const APPLAUSE_HZ = 1.4;
/** I6/I7: where the hostess and the skeptic look (near each shot's lens; stage-local). Never the live camera:
 *  it still holds the previous frame's pose when a sub-frame starts, so frames would depend on render order */
const I6_LOOK = { l: new THREE.Vector3(0.25, 1.55, -0.25), p: new THREE.Vector3(0.15, 1.5, 0.5) };
/** where the read-along sits in each shot (fraction of the frame height: its last row's baseline), on a dark band;
 *  lx / lw (16:9) and px / pw (9:16) set the band's x and width when it sits off-centre (I6: the tail of "Please welcome
 *  your hostess!" in two rows on the dark right of her, under the card and her raised arm; sweep 7: at 0.85 / 0.8 it
 *  lay across her bust, 16.3-16.75) */
const STANDBY_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzstandby') !== '0';
const LYRIC_PLACE: Record<Shot, { l: number; p: number; lx?: number; lw?: number; px?: number; pw?: number }> = {
  // (I1 16:9: 0.95, just off I2's 0.85, so the kit holds the first line to the cut; at 0.85 it faded in over the test
  //  card's PLEASE STAND BY, 1.6-1.77; sweep 10 r8, critic row 15. `&qzstandby=0`: the old 0.85)
  I1: { l: STANDBY_ON ? 0.95 : 0.85, p: 0.8 },
  I2: { l: 0.85, p: 0.8 },
  I3: { l: 0.86, p: 0.88 },
  I4: { l: 0.84, p: 0.27 }, // (9:16: above the YES sign, on the dark: at 0.8 it sat on the cream singers' screen)
  I5: { l: 0.9, p: 0.88 },
  I6: { l: 0.86, p: 0.86, lx: 0.78, lw: 0.3, px: 0.7, pw: 0.5 },
  I7: { l: 0.85, p: 0.8 },
};
/** grade */
const GRADE = { exposure: 1.0 };
/** I6's grade: the close on her and the rule card under the follow spot, all cream: with the show's bloom it was a halo and the card's ink washed out (sweep 8) */
const I6_GRADE = { exposure: 0.74, bloom: 0.14, halation: 0.05 };
/**
 * I6 (sweep 10 r4, the critic's first lift): the hostess's first close-up is photographed in her own set. It was on
 * black: the parted curtain stayed open behind her (backstage), under the flat front follow spot.
 *   closeAt / closeDur   the strand curtain falls closed behind her this long after "hostess" (she is 0.6 m clear of
 *                        it by then), so the close has the gold strands behind her, out of focus, and the set is
 *                        whole again for I7 and chorus 1
 *   follow               the follow spot's level in I6 (was 1.5: flat and frontal)
 *   fill                 the right front-of-house bank's share: the left bank is the key (from camera left), the
 *                        right side of her face falls into a soft shade
 *   rim                  a warm back light from upstage right, high (stage-local `pos`, aimed `aimY` m up her):
 *                        it edges the beehive, her shoulder and the card's top
 *   exposure             I6's exposure (of the show's grade) with these lights
 *   up, mid, aperture    the curtain a stop under her and out of focus
 * `&qzclose=0` on the studio URL shows the old close on black.
 */
const I6_SET = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzclose') !== '0',
  closeAt: 0.65,
  closeDur: 0.6,
  follow: 0.8,
  fill: 0.3,
  rim: { pos: new THREE.Vector3(2.0, 3.9, -2.85), aimY: 1.7, color: '#FFE4BE', power: 3.6, angle: 0.3 },
  exposure: 0.86,
  /** the upstage and midstage banks' share in I6: the curtain behind her sits a stop under her */
  up: 0.38,
  mid: 0.6,
  /** I6's lens opening (was 0.012): the strands and the pennants' bulbs go soft behind her; the card stays in focus */
  aperture: 0.022,
  /** the focus sits this share of the way from the card to her eyes (0: on the card, as before) */
  focusToEyes: 0.45,
};

// ---------------------------------------------------------------- state
interface State {
  S: QzStudio;
  hostess: Puppet;
  skeptic: Puppet;
  podium: Podium;
  lectern: Lectern;
  monitor: Monitor;
  rule: RuleCard;
  T: IntroTimes;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'I1' | 'I2' | 'I3' | 'I4' | 'I5' | 'I6' | 'I7';
function shotAt(T: IntroTimes, t: number): Shot {
  if (t < T.live - 0.12) return 'I1';
  if (t < T.its - 0.1) return 'I2';
  if (t < T.and - 0.2) return 'I3';
  if (t < T.please - 0.35) return 'I4';
  if (t < RULE_AT) return 'I5';
  if (t < SKEP_AT) return 'I6';
  return 'I7';
}

/** the podium's stand-in point behind it (where the contestant stands) */
function behind(pos: THREE.Vector3, yaw: number, d = 0.42) {
  return new THREE.Vector3(pos.x - Math.sin(yaw) * d, 0, pos.z - Math.cos(yaw) * d);
}

/** bank levels during the light-up (each bank snaps on with a little tungsten warm-up) */
function bankOn(t: number, t0: number) {
  if (t < t0) return 0;
  const u = clamp01((t - t0) / 0.18);
  return u * u * (1 + 0.35 * Math.exp(-(t - t0) / 0.12));
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    const S = await QzStudio.create(cin);
    S.hangOnAir(ON_AIR_Y);
    ctx.group.add(S.group);
    const hostess = new Puppet('hostess', { env: S.env });
    const skeptic = new Puppet('skeptic', { env: S.env });
    S.stage.add(hostess.group, skeptic.group);
    const podium = await Podium.create(cin, { name: '' });
    podium.place({ pos: STUDIO.slots.podium, yaw: STUDIO.slots.podiumYaw });
    S.stage.add(podium.group);
    const lectern = await Lectern.create(cin);
    lectern.place({ pos: STUDIO.slots.lectern, yaw: STUDIO.slots.lecternYaw });
    S.stage.add(lectern.group);
    const monitor = await Monitor.create(S.env);
    monitor.group.position.copy(MONITOR_AT);
    S.house.add(monitor.group);
    const rule = await RuleCard.create(S.env);
    ctx.group.add(rule.group);
    await Promise.all([hostess.ready, skeptic.ready]);
    const T = introTimes(ctx);
    // the tote board idles on the show's studio number
    S.board.set(0, 0, SHARED.studio).compile();
    ST.set(ctx, { S, hostess, skeptic, podium, lectern, monitor, rule, T });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { S, T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);

    // ---- light-up: banks on the announcer's words, the logo spelling itself, the plinth
    const lights = {
      foh: bankOn(t, T[BANK_WORDS.foh]),
      down: bankOn(t, T[BANK_WORDS.down]),
      mid: bankOn(t, T[BANK_WORDS.mid]),
      up: bankOn(t, T[BANK_WORDS.up]),
      back: Math.max(t < T.quiz ? PRESHOW_BACK : 0, bankOn(t, T[BANK_WORDS.back] - BACK_LEAD)),
      spill: 1,
      follow: 0,
      work: t < T.quiz ? PRESHOW_WORK : PRESHOW_WORK * (1 - smooth(seg(t, T.quiz, T.ask))),
    };
    // spelling: COULD A from "where" to "a", SUPERINTELLIGENCE on "superintelligent", DO THAT? over "AI" … "could"
    const n1 = 6; // C O U L D A
    const n2 = 17;
    const letters =
      t < T.where ? 0 : t < T.superintelligent ? lerp(0, n1, seg(t, T.where, T.a + 0.1)) : t < T.ai ? n1 + n2 * (t >= T.superintelligent ? 1 : 0) : n1 + n2 + lerp(0, 7, seg(t, T.ai, T.could + SPELL_TAIL));
    const logoFlare = 0.5 * hit(t, T.superintelligent, 0.25);
    // the plinth rises out of its trap on "scary", empty, under its dome; it sinks back while the answer is given
    const plinthRise = smooth(seg(t, T.scary - 0.1, T.scary + PLINTH_UP)) * (1 - smooth(seg(t, T.always, T.yesEnd + PLINTH_DOWN)));
    // YES bangs on at "YES!" and never goes off
    const yes = t < T.yes ? 0 : 1;
    const yesFlare = hit(t, T.yes, 0.35) * YES_FLARE;
    // the follow spot on the curtain from "Please", then on the hostess; the curtain parts on "hostess!"
    const followOn = smooth(seg(t, T.please - 0.15, T.please + 0.1));
    // (I6_SET: the strands fall closed again once she is through)
    const cu = (x: number) =>
      smooth(seg(x, T.hostess - 0.05, T.hostess + CURTAIN_DUR)) * (I6_SET.on ? 1 - smooth(seg(x, T.hostess + I6_SET.closeAt, T.hostess + I6_SET.closeAt + I6_SET.closeDur)) : 1);
    const curtain = cu(t);
    const curtainV = (cu(t + 0.02) - cu(t - 0.02)) / 0.04;
    const applause = t >= T.hostess ? (Math.sin((t - T.hostess) * Math.PI * 2 * APPLAUSE_HZ) > -0.2 ? 1 : 0.15) : 0;
    const onAir = t >= T.live ? 1 : 0; // the ON AIR box snaps on with the announcer's first word

    // ---- the hostess steps through the curtain
    const step = easeInOutCubic(seg(t, T.hostess + STEP_LAG, T.hostess + STEP_LAG + STEP_DUR));
    const hpos = HOSTESS_FROM.clone().lerp(HOSTESS_TO, step);
    hpos.y += Math.abs(Math.sin(step * Math.PI * 3)) * 0.02 * (step < 1 ? 1 : 0);
    const hArms = (u: number) => armsAt(u, [
      [0, 'rest'],
      [T.hostess + 0.2, 'wave'],
      [RULE_AT - 0.1, 'cardUp'],
    ]);
    st.hostess.update(t, {
      pos: hpos,
      yaw: 0,
      frameT: sub.frameT,
      arms: hArms,
      look: shot === 'I6' ? I6_LOOK[k] : undefined,
      smile: 0.8,
      card: 0,
      lean: 0.03,
      visible: t > T.hostess - 0.3,
    });
    // ---- the skeptic at his podium, arms crossed
    const spos = behind(STUDIO.slots.podium, STUDIO.slots.podiumYaw);
    st.skeptic.update(t, { pos: spos, yaw: STUDIO.slots.podiumYaw, frameT: sub.frameT, arms: 'crossArms', lean: -0.04, nod: -0.05, browL: 0.4, eyesOpen: 0.85, look: shot === 'I7' ? STUDIO.slots.podium.clone().add(I7_CAM[k].b) : undefined, lookAmt: 0.4 });
    st.podium.update(t, { score: 0, renameAt: { text: SHARED.cast.skeptic, t: SKEP_AT + 0.55 }, lights: 1 });
    st.lectern.update(t, { taken: 0 });
    st.monitor.update(t, 1);

    // ---- camera
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 35;
    let aperture = 0.02;
    let focus: number | undefined;
    if (shot === 'I1') {
      const c = I1_CAM[k];
      pos = c.pos.clone().add(new THREE.Vector3(0, 0, -0.2 * seg(t, 0, T.live)));
      tgt = MONITOR_AT.clone().add(new THREE.Vector3(0, 0.05, 0));
      fov = c.fov;
      aperture = 0.006;
    } else if (shot === 'I2') {
      const c = I2_CAM[k];
      const u = easeInOutCubic(seg(t, T.live - 0.12, T.its - 0.1));
      pos = c.a.clone().lerp(c.b, u);
      pos.y += Math.sin(u * Math.PI) * 0.35;
      // (minJerk: at easeInOutCubic the pan peaked at 34 px a frame with a 3.8 px/frame² kink, sweep 8)
      tgt = I2_LOOK0[k].clone().lerp(c.tgt, minJerk(seg(t, T.live + 0.45, T.nineEnd + 0.1)));
      fov = c.fov;
      aperture = 0.03;
      focus = 9;
    } else if (shot === 'I3') {
      const c = I3_CAM[k];
      const u = easeInOutCubic(seg(t, T.its - 0.1, T.and - 0.2));
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.ta.clone().lerp(c.tb, u);
      fov = lerp(c.fov[0], c.fov[1], u);
      aperture = 0.02;
      focus = pos.distanceTo(new THREE.Vector3(0, 3.0, -2.0));
    } else if (shot === 'I4') {
      const c = I4_CAM[k];
      const u = easeInOutCubic(seg(t, T.and - 0.2, T.please - 0.35));
      pos = c.a.clone().lerp(c.b, u);
      tgt = STUDIO.slots.signs.yes.pos.clone();
      fov = c.fov;
      aperture = 0.02;
      pos.addScaledVector(YES_KICK.amount, softKick(t, T.yes, YES_KICK));
    } else if (shot === 'I5') {
      const c = I5_CAM[k];
      const u = easeInOutCubic(seg(t, T.please - 0.35, RULE_AT));
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone().lerp(hpos.clone().setY(1.6), smooth(seg(t, T.hostess + 0.3, RULE_AT)));
      fov = c.fov;
      aperture = 0.03;
      focus = pos.distanceTo(hpos.clone().setY(1.5));
    } else if (shot === 'I6') {
      const c = I6_CAM[k];
      const card = st.hostess.grip('L').pos.clone().add(new THREE.Vector3(0.15, 0.12, 0));
      const mid = I6_MID.clone();
      const u = easeInOutCubic(seg(t, RULE_AT, SKEP_AT));
      pos = mid.clone().add(c.off).add(new THREE.Vector3(0, 0, -I6_PUSH[k] * u));
      tgt = mid;
      fov = c.fov;
      aperture = I6_SET.on ? I6_SET.aperture : 0.012;
      focus = I6_SET.on ? lerp(pos.distanceTo(card), pos.distanceTo(st.hostess.anchor('eyes')), I6_SET.focusToEyes) : pos.distanceTo(card);
    } else {
      const u = easeInOutCubic(seg(t, SKEP_AT, T.end));
      const c = I7_CAM[k];
      const sp = STUDIO.slots.podium;
      pos = sp.clone().add(c.a.clone().lerp(c.b, u));
      tgt = sp.clone().add(c.tgt);
      fov = c.fov;
      aperture = 0.016;
    }
    cin.shot(pos, tgt, { fov, aperture, focus }); // (polish pass: no constant handheld drift, the user's camera rule; only kicks on hits)
    st.rule.update(st.hostess.grip('L'), shot === 'I6', pos.clone(), 1);

    // ---- the studio
    const i6set = I6_SET.on && shot === 'I6';
    S.update(cin, {
      t,
      ...studioBeat(ctx.clock, t),
      lights: { ...lights, follow: followOn * (i6set ? I6_SET.follow : t > T.hostess + 0.3 ? 1.5 : 1), ...(i6set ? { fohR: I6_SET.fill, up: lights.up * I6_SET.up, mid: lights.mid * I6_SET.mid } : {}) },
      ...(i6set ? { special: { pos: I6_SET.rim.pos, target: hpos.clone().setY(I6_SET.rim.aimY), color: I6_SET.rim.color, power: I6_SET.rim.power, angle: I6_SET.rim.angle } } : {}),
      follow: { target: t < T.hostess + 0.3 ? new THREE.Vector3(0, 1.4, STUDIO.slots.curtain.z) : hpos.clone().setY(1.0), radius: t < T.hostess + 0.3 ? 1.3 : 1.0 },
      bulbs: t < T.its ? 0 : 1,
      chase: t < T.yes ? 0.2 : 0.85,
      logo: { letters, flare: logoFlare },
      signs: { yes, yesFlare, applause, onAir },
      curtain,
      curtainV,
      plinth: { rise: plinthRise, dome: 1, glow: 0.3 },
      board: { lit: bankOn(t, T.if) },
      singers: { lit: bankOn(t, T.superintelligent), punch: 0 },
      audience: { hands: 0, clap: t > T.hostess ? 1 : 0, house: 0, rim: t < T.quiz ? 3.5 : 1.2 },
      cams: [{ tally: 0 }, { tally: onAir }, { tally: 0 }],
      tower: 0.35,
    });
    gradeStudio(cin, GRADE);
    if (shot === 'I1') cin.grade.vignette = 0.55;
    if (shot === 'I6') Object.assign(cin.grade, { exposure: cin.grade.exposure * (I6_SET.on ? I6_SET.exposure : I6_GRADE.exposure), bloom: I6_GRADE.bloom, halation: I6_GRADE.halation });
    cin.grade.bloom += hit(t, T.yes, 0.4) * 0.3;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const P = cin.portrait;
    if (shot === 'I6') {
      const sIn = Math.max(RULE_AT + 0.25, T.hostessEnd + SUPER_AFTER);
      const a = smooth(seg(t, sIn, sIn + 0.35)) * (1 - smooth(seg(t, SKEP_AT - 0.3, SKEP_AT)));
      const sp = I6_SUPER[P ? 'p' : 'l'];
      castSuper(cin, { name: SHARED.cast.hostess, sub: SHARED.cast.hostessSub, a, side: sp.side, y: cin.H * sp.y, k: sp.k });
    } else if (shot === 'I7') {
      const a = smooth(seg(t, SKEP_AT + 0.7, SKEP_AT + 1.05));
      castSuper(cin, { name: SHARED.cast.skepticShort, sub: SHARED.cast.skepticSub, a, side: 'left', y: P ? cin.H * 0.8 : cin.H * 0.74 });
    }
  },

  shutter: 0.45,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...VOICES };
    const s = shotAt(st.T, t);
    // each shot puts the read-along on its calmest, darkest band (LYRIC_PLACE)
    const lp = LYRIC_PLACE[s];
    const x = P ? lp.px : lp.lx;
    const width = P ? lp.pw : lp.lw;
    return { ...VOICES, place: P ? lp.p : lp.l, ...(s === 'I4' ? { x: 0.42 } : {}), ...(x !== undefined ? { x } : {}), ...(width !== undefined ? { width } : {}) };
  },
};
export default section;
