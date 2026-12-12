import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { D_V3 } from '../copy.ts';
import { AL_FACES } from '../faces.ts';
import { seg, clamp01, lerp } from '../../../kit/anim.ts';
import { springKick, minJerk } from '../../../kit/motion.ts';
import { FilmStock, Intertitle, loadFilmFonts, type FilmLook } from '../../../heroes/al-film.ts';
import { pressReady } from '../../../heroes/al-press.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { shootCard, RESPECT_CARD } from './d-cards.ts';
import { Town, Wedding, TOWN_CAM, WED_CAM, WED_LIGHT, WEDDING_AT } from './d-pripyat.ts';
import { Desk, DESK_CAM, DESK_AT } from './d-desk.ts';
import { Studio, Radio, STUDIO_CAM, STUDIO_AT } from './d-radio.ts';
import { QuartetInset } from '../../../heroes/al-people-inset.ts';

/**
 * V3 (builder D): REEL 3 · 1986 (Pripyat) and REEL 4 · TODAY (the godfather of AI on the air).
 * docs/storyboard-16.md › V3; words in copy.ts › D_V3; word times in d-time.ts; sets in d-pripyat.ts, d-desk.ts,
 * d-radio.ts. Every shot is chosen from sub.frameT and moves on sub.t; every cut keys to a sung word.
 *
 *   REEL3    v3On → TOWN_IN       A's reel card: TEENY-TONE NEWS · REEL 3 · 1986 · THE REACTOR THAT COULDN'T EXPLODE
 *   TOWN     "Chernobyl" → "weddings"   the night town, the glow on the horizon flaring on "blew"
 *   WEDDING  "weddings" → "Who"    the couple's portrait through the hall window, the flash on "weddings",
 *                                    the fallout's specks drifting down outside on "fallout"
 *   DESK     "Who" → "aside" end   the dose gauge pins OFF THE SCALE on "radiation"; HIGHLY EMOTIONAL stamped on
 *                                    "emotional"; the report swept off on "Brushed", the ORDER beneath it
 *   REEL4    → "AI"                A's reel card: REEL 4 · TODAY (the cue dot flashes before it)
 *   STUDIO   "AI" → "at"           the empty studio; the ON AIR lamp strikes on "AI"
 *   SAID     "at" → "But"          the dialogue title: what he tells governments, AT LEAST 10%
 *   RADIO    "But" → "others"      the radio's dial: red to MORE THAN 50% on "more"; black up to meet it and the
 *                                    transcript on "said"; the knob turns itself down on "down" (the aside, closer)
 *   RESPECT  "others" → today      a fact title: he left his job to warn us; even he rounds down (held into today)
 */

// ---------------------------------------------------------------- tweakables
/** the town shot starts this long after "Chernobyl" (the reel card holds before it) */
const TOWN_AFTER_CHERNOBYL = 0.42;
/** cut to the wedding window this long before "weddings" */
const WED_LEAD = 0.14;
/** the fallout's specks fade in from `lead` s before "fallout" to `full` s after; (mv7 w10) on the outer sill rest the
 *  specks that landed in the `settled` s before that (they fade in with the falling ones), and more land and stay */
const WED_FALL = { lead: 0.6, full: 0.2, settled: 6 };
/** (sweep 9) the desk shot's halation (the film stock's default 0.6 bloomed the lit meter into a halo) */
const DESK_HALATION = 0.22;
/** (sweep 10, critic round 3 #1: "a scratch line runs straight down his face") the print's scratches in the desk shot, as a
 *  fraction of the film's wear (1 = as the other shots; the dust and grain stay). `?alface=0` = 1 */
const DESK_SCRATCHES = AL_FACES ? 0.25 : 1;
/** cut to the desk this long before "Who" */
const DESK_LEAD = 0.16;
/** cut to REEL 4 this long after "aside" ends */
const REEL4_AFTER_ASIDE = 0.0;
/** cut to the studio this long before "AI" */
const STUDIO_LEAD = 0.34;
/** the ON AIR lamp strikes this long after "AI" */
const LAMP_AFTER_AI = 0.0;
/** the dialogue title from this long before "at" */
const SAID_LEAD = 0.05;
/** the radio from this long before "But" */
const RADIO_LEAD = 0.16;
/** the creep in on the dial for the aside: from this long before "rounds" to this long after (s). r1 took 0.9 s (up
 *  to 54 px a frame); r2 a slow tripod creep that arrives as the knob turns the black hand down */
const DIAL_PUSH = { lead: 1.55, after: 0.3 };
/** the respect title from this long before "others" */
const RESPECT_LEAD = 0.18;
/** the quartet's iris inset on the aside: opens this long before "He", closes after "less"; its corner per aspect */
// (sweep 10, critic round 3 #4) the circle sits wholly in the black band UNDER the card (shootCard fills 0.8 of the frame from
// the top): at `size` 0.34 with a 0.05 margin it cut through the card's corner rule (16:9) and its bottom border (9:16).
// `size` = the circle's diameter as a fraction of the frame's short side per aspect, `margin` its gap to the frame's edges
const INSET = { lead: 0.3, open: 0.28, after: 0.25, close: 0.3, corner: { land: 'bl', port: 'bl' } as const, size: { land: 0.18, port: 0.3 }, margin: 0.02 };
/** (r3c) the aside's line on the TO HIS CREDIT card ('respect'): its place (fraction of the height) and, in 9:16, its
 *  width (fraction of the frame's): in 9:16 the quartet's inset sits in the bottom-left corner and r3's line at 0.9
 *  ran through the singers' faces; now it sits in the card's empty lower half, narrow enough to stay inside the
 *  card's border, clear above the inset */
const RESPECT_PLACE = { land: 0.91, port: 0.69, portWidth: 0.5 };
/** (sweep 10 round 8, critic 8's defect 6) off the frame's corner: the circle sat 0.02 of the short side from the edges
 *  (in 9:16 about 21 px of 1080, where a phone's rounded corner or the player's controls cut it) and the aside's line
 *  on TO HIS CREDIT ran at 0.91 in 16:9, lower than any other words in the film. Now the circle stands `margin` in from
 *  both edges, a little smaller so its top stays as clear of the card's border as before, and the 16:9 line sits at
 *  `land`. `?alcorner=0` = as before */
/** (sweep 10 round 8, critic 8's defect 7) the "At least 10%." card on a phone: its one explaining line was about 17 px
 *  on a 1080-wide frame with half the card empty; `sub` scales it in 9:16 (16:9 as before). `?altype=0` = as before */
/** (round 8) the quartet's aside on a phone, over the radio's dial and on TO HIS CREDIT: the backing echo's size times
 *  `echo` in 9:16 (its smoked ground with it); one line over the dial still. `?alaside=0` = as before */
const AL_ASIDE = typeof location === 'undefined' || !/[?&]alaside=0(&|$)/.test(location.search);
const ASIDE_TALL = { echo: 1.2 };
const AL_TYPE = typeof location === 'undefined' || !/[?&]altype=0(&|$)/.test(location.search);
const SAID_TALL = { sub: 1.5 };
const AL_CORNER = typeof location === 'undefined' || !/[?&]alcorner=0(&|$)/.test(location.search);
const CORNER = { size: { land: 0.165, port: 0.27 }, margin: { land: 0.035, port: 0.055 }, land: 0.885 };
/** the read-along's place in the radio shot (fraction of the height): the top, over the radio's dial window */
const RADIO_PLACE = { land: 0.1, port: 0.12 };
/** (mv-1516, review-c No. 16 item 1) in the radio shot the quartet's aside "(He rounds it down 'cause others say it's
 *  less!)" sits over the dial window, which is out of focus (the lens stays on the gauge: its needle carries the
 *  joke), so the straw-gold caps on a soft grey blur read soft and the unsung words barely show. Now a dark smoked
 *  ground (the gold theme's own scrim colour) sits behind the words, sized to them and feathered, coming in with them
 *  from "He": `alpha` its core, `padX`/`padY`/`feather` in type sizes, `inS` the fade-in (s, as the words'). Gone
 *  with the cut to TO HIS CREDIT (the aside's end sits on the card). */
const ASIDE_GROUND = { color: [10, 6, 1] as const, alpha: 0.74, padX: 0.55, padY: 0.42, feather: 0.7, inS: 0.32 };
/** the kit's size for a backing echo in this look (kit/lyrics.ts layout: base 56 / 50 in 9:16, x 1.28 for the
 *  display caps, x the look's scale, x 0.66 for an echo); the ground measures the words at it */
const ECHO_SIZE = { land: 56 * 1.28 * 0.86 * 0.66, port: 50 * 1.28 * 0.66, track: 0.02 };
/** tints by shot (the period's dye-bath code) */
const TINT = { reel: 'none', town: 'night', wedding: 'night', desk: 'amber', studio: 'amber', radio: 'amber', title: 'none' } as const;

type Shot = 'reel3' | 'town' | 'wedding' | 'desk' | 'reel4' | 'studio' | 'said' | 'radio' | 'respect';

let T: DTimes;
let film: FilmStock;
let card: Intertitle;
let town: Town;
let wed: Wedding;
let desk: Desk;
let studio: Studio;
let radio: Radio;
let inset: QuartetInset;
let cuts: { id: Shot; t0: number }[] = [];

function shotAt(ft: number) {
  let s = cuts[0];
  for (const c of cuts) if (ft >= c.t0) s = c;
  const i = cuts.indexOf(s);
  return { id: s.id, t0: s.t0, t1: cuts[i + 1]?.t0 ?? T.todayOn };
}


function framing(ctx: SectionCtx, c: { land: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }; port: { pos: THREE.Vector3; look: THREE.Vector3; fov: number } }) {
  return ctx.cin.portrait ? c.port : c.land;
}

const section: CinemaSection = {
  async setup(ctx) {
    await Promise.all([loadFilmFonts(), pressReady()]);
    T = dTimes(ctx);
    const g = ctx.group;
    film = new FilmStock(g, { seed: 31 });
    card = new Intertitle(g);
    town = new Town(ctx.cin);
    wed = new Wedding(ctx.cin);
    desk = new Desk(ctx.cin);
    studio = new Studio(ctx.cin);
    radio = new Radio(ctx.cin);
    g.add(town.group, wed.group, desk.group, studio.group, radio.group);
    inset = new QuartetInset(ctx.cin, g, { mode: 'film', corner: 'bl', size: INSET.size.land, margin: INSET.margin });
    await Promise.all([wed.ready, desk.ready, radio.ready, inset.ready]);
    inset.quartet.asides(ctx.clock.linesIn('v3').filter((l) => l.voice === 'backing'));
    desk.setTimeline({ start: T.who - 0.2, pinAt: T.radiation });
    radio.setTimeline({ start: T.but4, ten: T.ten, more: T.more, said: T.said, down: T.down, downEnd: T.down + 0.3 });
    cuts = [
      { id: 'reel3', t0: T.v3On - 1 },
      { id: 'town', t0: T.chernobyl + TOWN_AFTER_CHERNOBYL },
      { id: 'wedding', t0: T.weddings - WED_LEAD },
      { id: 'desk', t0: T.who - DESK_LEAD },
      { id: 'reel4', t0: T.asideEnd + REEL4_AFTER_ASIDE },
      { id: 'studio', t0: T.ai3 - STUDIO_LEAD },
      { id: 'said', t0: T.at - SAID_LEAD },
      { id: 'radio', t0: T.but4 - RADIO_LEAD },
      { id: 'respect', t0: T.others - RESPECT_LEAD },
    ];
  },

  prepare(ctx, t) {
    const s = shotAt(t);
    if (s.id === 'reel3') card.set(ctx.cin, { style: 'reel', reel: 2, id: 'alarm/v3/reel3' });
    else if (s.id === 'reel4') card.set(ctx.cin, { style: 'reel', reel: 3, id: 'alarm/v3/reel4' });
    else if (s.id === 'said') card.set(ctx.cin, { style: 'dialogue', text: D_V3.said.text, sub: D_V3.said.sub, id: 'alarm/v3/said', ...(AL_TYPE && ctx.cin.portrait ? { subScale: SAID_TALL.sub } : {}) });
    else if (s.id === 'respect') card.set(ctx.cin, RESPECT_CARD);
  },

  update(ctx, sub) {
    const cin = ctx.cin;
    const t = sub.t;
    const s = shotAt(sub.frameT);
    const u = seg(t, s.t0, s.t1);
    town.group.visible = s.id === 'town';
    wed.group.visible = s.id === 'wedding';
    desk.group.visible = s.id === 'desk';
    studio.group.visible = s.id === 'studio';
    radio.group.visible = s.id === 'radio';
    card.mesh.visible = false;
    cin.scene.background = new THREE.Color(0x020202);
    const look: FilmLook = { cut: s.t0, tint: 'none', grain: 1, wear: 1 };
    switch (s.id) {
      case 'reel3':
      case 'reel4':
      case 'said':
      case 'respect': {
        shootCard(cin, card, u);
        look.tint = TINT.title;
        if (s.id === 'reel4') look.cueAt = undefined;
        break;
      }
      case 'town': {
        const f = framing(ctx, TOWN_CAM);
        const pan = (u - 0.5) * TOWN_CAM.pan;
        const dir = f.look.clone().sub(f.pos);
        dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), -pan);
        cin.shot(f.pos, f.pos.clone().add(dir), { fov: f.fov, focus: 200, aperture: 0 });
        town.update(t, { flare: springKick(t, T.blew + 0.05, 1.2, 0.5) + 0.6 * clamp01(seg(t, T.blew, T.blew + 0.2)), cam: cin.camera });
        look.tint = TINT.town;
        look.exposure = 1.15;
        break;
      }
      case 'wedding': {
        const f = framing(ctx, WED_CAM);
        const push = minJerk(u) * 0.35;
        const pos = f.pos.clone().add(WEDDING_AT).add(new THREE.Vector3(0, 0, -push));
        const at = f.look.clone().add(WEDDING_AT);
        // (mv7 w9) the lens on the couple (was focus 4.6 m: in front of them), the window and the fallout soft before them
        cin.shot(pos, at, { fov: f.fov, focus: pos.distanceTo(WED_LIGHT.focus.clone().add(WEDDING_AT)), aperture: WED_LIGHT.aperture });
        wed.update(t, sub.frameT, { flash: t - T.weddings, fallout: clamp01(seg(t, T.fallout - WED_FALL.lead, T.fallout + WED_FALL.full)), landFrom: T.fallout - WED_FALL.lead - WED_FALL.settled, cam: cin.camera });
        look.tint = TINT.wedding;
        // the flash powder: a white frame on the print
        cin.grade.flash = 0;
        look.exposure = 1 + 1.6 * Wedding.flashFrame(t - T.weddings);
        break;
      }
      case 'desk': {
        const f = cin.portrait ? DESK_CAM.port : DESK_CAM.land;
        const push = minJerk(u) * f.push;
        const pos = f.pos.clone().add(DESK_AT);
        const at = f.look.clone().add(DESK_AT);
        pos.lerp(at, push);
        // the stamp's blow jolts the camera a hair
        const jolt = springKick(t, T.emotional, 9, 0.3) * 0.004;
        pos.y += jolt;
        cin.shot(pos, at, { fov: f.fov, focus: pos.distanceTo(at), aperture: 0.004 });
        desk.layout(cin.portrait);
        desk.update(t, sub.frameT, { pinAt: T.radiation, stampAt: T.emotional, sweepAt: T.brushed, sweepEnd: T.asideEnd });
        look.tint = TINT.desk;
        // (sweep 9) less halation: the dose meter under the lamp bloomed into a halo over its needle and HIGHLY EMOTIONAL
        look.halation = DESK_HALATION;
        look.scratches = DESK_SCRATCHES;
        look.cueAt = T.asideEnd + REEL4_AFTER_ASIDE;
        break;
      }
      case 'studio': {
        const f = cin.portrait ? STUDIO_CAM.port : STUDIO_CAM.land;
        const pos = f.pos.clone().add(STUDIO_AT);
        const at = f.look.clone().add(STUDIO_AT);
        pos.lerp(at, minJerk(u) * 0.12);
        cin.shot(pos, at, { fov: f.fov, focus: pos.distanceTo(at), aperture: 0.01 });
        studio.update(t, { lampOn: t - (T.ai3 + LAMP_AFTER_AI) });
        look.tint = TINT.studio;
        break;
      }
      case 'radio': {
        const P = cin.portrait;
        const dial = radio.dialWorld();
        const wide = P ? { p: new THREE.Vector3(0.06, 0.08, 1.3), l: new THREE.Vector3(0.06, -0.06, 0), fov: 44 } : { p: new THREE.Vector3(0.3, 0.1, 0.92), l: new THREE.Vector3(0.14, 0.0, 0), fov: 32 };
        const close = P ? { p: new THREE.Vector3(0.02, 0.03, 0.62), l: new THREE.Vector3(0.0, -0.01, 0), fov: 40 } : { p: new THREE.Vector3(0.02, 0.03, 0.46), l: new THREE.Vector3(0.0, 0.0, 0), fov: 32 };
        // the aside moves in on the dial (a slow tripod creep, eased)
        const k = minJerk(seg(t, T.rounds - DIAL_PUSH.lead, T.rounds + DIAL_PUSH.after));
        const pos = dial.clone().add(wide.p.clone().lerp(close.p, k));
        const at = dial.clone().add(wide.l.clone().lerp(close.l, k));
        cin.shot(pos, at, { fov: lerp(wide.fov, close.fov, k), focus: pos.distanceTo(dial), aperture: 0.004 });
        radio.update(t, cin.portrait);
        look.tint = TINT.radio;
        break;
      }
    }
    // the quartet sings the aside in an iris inset (over the radio's dial and the respect title)
    const io = seg(t, T.he5 - INSET.lead, T.he5 - INSET.lead + INSET.open) * (1 - seg(t, T.lessEnd + INSET.after, T.lessEnd + INSET.after + INSET.close));
    const sz = AL_CORNER ? CORNER.size : INSET.size;
    const mg = AL_CORNER ? CORNER.margin : { land: INSET.margin, port: INSET.margin };
    inset.update(cin, sub, { open: io, pose: { pop: 1 }, corner: cin.portrait ? INSET.corner.port : INSET.corner.land, size: cin.portrait ? sz.port : sz.land, margin: cin.portrait ? mg.port : mg.land, look: 'three-quarter' });
    film.look(cin, sub, look);
  },

  // the aside's dark ground in the radio shot (drawn under the read-along: the section's hud comes first)
  hud(ctx, t) {
    if (!cuts.length || shotAt(t).id !== 'radio') return;
    const line = ctx.clock.linesIn('v3').find((l) => l.voice === 'backing' && Math.abs((l.words[0]?.t0 ?? l.t0) - T.he5) < 0.3);
    if (!line) return;
    const x = clamp01((t - (T.he5 - 0.4)) / ASIDE_GROUND.inS);
    const a = 1 - Math.pow(1 - x, 3);
    if (a <= 0) return;
    const { cin } = ctx;
    const c = cin.hud;
    const P = cin.portrait;
    const size = P ? ECHO_SIZE.port * (AL_ASIDE ? ASIDE_TALL.echo : 1) : ECHO_SIZE.land;
    const text = line.words.map((w) => w.text.replace(/[()]/g, '').toUpperCase()).join(' ');
    c.save();
    c.font = `800 ${size}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ECHO_SIZE.track * size}px`;
    const w = Math.min(c.measureText(text).width, cin.W * 0.9);
    const base = (P ? RADIO_PLACE.port : RADIO_PLACE.land) * cin.H;
    // caps from the baseline up ~0.72 of the size; the kit's underline rides 0.26 below it
    const cy = base - size * 0.26;
    const hw = w / 2 + ASIDE_GROUND.padX * size, hh = size * (0.5 + ASIDE_GROUND.padY);
    const f = ASIDE_GROUND.feather * size;
    // a feathered ground: N nested rounded boxes, each a little alpha, so the core sums to `alpha`
    const N = 12;
    const k = 1 - Math.pow(1 - ASIDE_GROUND.alpha * a, 1 / N);
    const [r, g, b] = ASIDE_GROUND.color;
    c.fillStyle = `rgba(${r},${g},${b},${k})`;
    for (let i = 0; i < N; i++) {
      const e = f * (1 - i / N);
      c.beginPath();
      c.roundRect(cin.W / 2 - hw - e, cy - hh - e, 2 * (hw + e), 2 * (hh + e), hh + e);
      c.fill();
    }
    c.restore();
  },

  lyrics(ctx, t) {
    /** the backing voice at ASIDE_TALL.echo in 9:16 (AL_ASIDE) */
    const asideBig = (P: boolean) => (P && AL_ASIDE ? { voices: { ...REEL.voices, backing: { ...REEL.voices?.backing, scale: ASIDE_TALL.echo } } } : {});
    const s = cuts.length ? shotAt(t) : { id: 'reel3' as Shot };
    const P = ctx.cin.portrait;
    // one wide line in 16:9 (the slide stays a slim band), three short ones in 9:16
    const L = { ...REEL, width: P ? 0.9 : 0.92, scale: P ? 1 : 0.86 };
    switch (s.id) {
      case 'town':
      case 'wedding':
      case 'studio':
        return { ...L, place: P ? 0.84 : 0.9 };
      case 'desk':
        return { ...L, place: P ? 0.88 : 0.91 };
      case 'radio':
        return { ...L, ...asideBig(P), place: P ? RADIO_PLACE.port : RADIO_PLACE.land };
      case 'respect':
        return P ? { ...L, ...asideBig(P), place: RESPECT_PLACE.port, width: RESPECT_PLACE.portWidth } : { ...L, place: AL_CORNER ? CORNER.land : RESPECT_PLACE.land };
      default:
        return { ...L, place: P ? 0.9 : 0.91 };
    }
  },
};
export default section;
export { shotAt };
export type { SubFrame };
