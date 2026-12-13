import './people-gen.ts';
import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { REEL } from '../look.ts';
import { SHARED, A_INTRO } from '../copy.ts';
import { FilmStock, Intertitle, loadFilmFonts, drawCard, type CardLit } from '../../../heroes/al-film.ts';
import { House, houseGrade, HOUSE } from '../../../heroes/al-house.ts';
import { AlPerson, armsAt } from '../../../heroes/al-people.ts';
import { clamp01, seg, softHit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { introTimes, findLine, norm, INTRO_LINES, type IntroTimes } from './a-time.ts';
import { SoundStage } from './intro-set.ts';
import { YearPad } from './a-calendar.ts';

/**
 * INTRO (0 → 19.95; builder A). THE TRANQUIL, then the crooner's sound short on nitrate (spoken).
 *   H1  0 → 1.0               THE TRANQUIL in the dark from the back rows (WIDE): hats in silhouette, the courtyard
 *                              walls under the painted sky; the beam strikes overhead from the booth (BEAM_ON), the
 *                              screen lights behind the tabs, the tabs part (TABS) on the programme card
 *                              (SHARED.house.presents)
 *   H2  1.0 → "Folks," − SHORT_LEAD   from the aisle, the push into the screen while the film's grain, weave and gate take
 *                              over (FILM_IN)
 *   F1  → "the"               the sound short: the crooner before a painted drape (intro-set.ts), amber tint;
 *                              he tips his boater on "Folks," and gives a deprecating little wave on "alarmist,"
 *   F2  "the" → "Oh,"         THE PREMISE CARD (SHARED.premise.card), held ≥ 2.5 s (it's ≈ 5 s)
 *   F3  "Oh," → "one!"        close on him: finger and thumb pinched on "teeny"
 *   F4  "one!" → +1.2 s       the tiny card: a vast deco frame, SHARED.premise.teeny in the tiniest type
 *   F5  → "Maestro!"          "Why, history's full of teeny ones.": THE REEL RUNS BACKWARDS: the desk pad's
 *                              leaves fly back up onto it, a year earlier each (A_INTRO.years, a-calendar.ts),
 *                              the reel cards flash past on "history's" and "full" (A_INTRO.flashReels), and
 *                              1921 slaps down on "ones."; sepia
 *   F6  "Maestro!" → 19.95    he snaps his fingers at the camera, the band hits (a jolt); the iris closes on his
 *                              smile; the cue dot flashes before the reel change (v1's REEL 1 card at 19.95)
 * Words: SHARED (house, premise, newsreel), A_INTRO (copy.ts). Times: a-time.ts › introTimes.
 */

// ---------------------------------------------------------------- tweakables
/** the projector's arc strikes (s): the beam and the screen's lamp come on with a stutter of 3 film frames */
/** the programme card's caps lines (indexes into SHARED.house.presents: THE TRANQUIL, HISTORY’S TEENY ONES); the
 *  others are the small italic lines. By index, not by case: the ja and zh-Hans lines have no case. */
const PROGRAMME_CAPS = [0, 2];
const BEAM_ON = 0.42;
/** the tab curtains part (s) */
const TABS = { t0: 0.6, t1: 1.8 };
/** H1, the wide from the back rows (until the cut, s), and H2: from the aisle (z, m), the push into the screen
 *  from H1's cut until the cut to the short (SHORT_LEAD before "Folks,") */
const WIDE = { cut: 1.0, pos: new THREE.Vector3(0.7, 4.6, 21.6), tgt: new THREE.Vector3(0, 4.4, -2), ptgt: new THREE.Vector3(0, 3.2, -2), drift: 1.1, fov: 52, pfov: 74 };
/** H2's push starts from the aisle at z0 (16:9) / z0P (9:16: nearer, so the narrow frame's push stays a glide; r1's
 *  9:16 push from 13.6 m peaked at 62 px a frame). (r3: both nearer, 13.6 → 11.5 and 10.4 → 7.6, and H1 cuts to it at
 *  1.0 s instead of 1.62, so the push is calmer than r2's (camera probe: 16:9 31 → 26 px a frame) though it now ends
 *  SHORT_LEAD earlier; the tabs finish parting in it. 9:16 (r3): the 4:3 card can't fill the narrow frame without
 *  losing its sides (r2 pushed until the screen filled the frame's height: "TRANQ… ORY'S TEENY O"), so it pushes
 *  from z0P to `endP` m from the screen, where the title just fits the frame's width, the house above and below:
 *  the card stays legible and the push is short and calm (r2 56 px a frame) */
const DRIFT = { z0: 11.5, z0P: 10.7, endP: 10.5 };
/** (r3) the cut to the sound short comes this long before "Folks," (s): the first line's read-along pre-rolls 0.4 s
 *  before its first word, and in r2 (a cut on "Folks,") it arrived over the programme card's credits ("a TEENY-TONE
 *  programme / introduced by THE CROONER", 2.5–2.9); now it arrives on him */
const SHORT_LEAD = 0.5;
/** the film's grain and weave fade in over the push's last stretch (s before the cut to the short) */
const FILM_IN = 0.75;
/** (sweep 10, round 4, critic #10) THE PROGRAMME CARD'S GLOW. The house's bloom (0.5) and halation (0.35) suit the wide
 *  of the gilt room; as the push fills the frame with the lit card they spread every letter into a white haze and only
 *  THE TRANQUIL could be read in the card's 1.5 s. Both ease down with the push: `wide` the bloom from the back rows,
 *  `card` the bloom once the card fills the frame, `halation` the halation there (`card: 0.5, halation: 0.35` = before) */
const TITLE_GLOW = { wide: 0.5, card: 0.14, halation: 0.08 };
/** the house lights: up at the start, down (dim) as the projector strikes */
const HOUSE_LIGHTS = { up: 0.32, dim: 0.05 };
/** the premise card holds from "the" until this long before "Oh," (s) */
const PREMISE_OUT = 0.24;
/** the tiny card: in this long before "one!", out this long after "Why," (s) */
const TINY = { lead: 0.06, out: 0.36 };
/** the pad's leaves: the last lands on "ones." (offset s); the others land STEP s apart before it */
const PAD_LAND = { off: 0.0, step: 0.26 };
/** the reel cards flash for this many film frames on "history's" and "full". (sweep 10, critic round 3 #3) 0 = no
 *  flash: at 4 two dark cards cut into the bright calendar flip for five frames each, too short to read: a flicker.
 *  The calendar now runs unbroken to 1921 */
const FLASH_FRAMES = 0;
/** "Maestro!": the cut comes this long before the word; the snap lands this long after it (s); (r3) the band's hit
 *  dips the camera this far (m) once and it settles (r2 shook it: a 10 Hz decaying sine, 0.012 m) */
const MAESTRO = { lead: 0.16, snap: 0.12, dip: 0.007 };
/** (r3) the last leaf's slap on "ones." dips the pad camera this far (m) once and it settles (r2 shook it at 8 Hz) */
const PAD_SLAP = 0.0025;
/** the pinch on "teeny": the hand starts up this long before the word (s) */
const PINCH_LEAD = 0.62;
/** the iris closes on his smile over [IRIS.t0, IRIS.t1] (s after "Maestro!" ends) */
const IRIS = { t0: 0.12, t1: 0.95 };
/** the sound short's film look */
/** (sweep 8) the hat tip on "Folks,": the hand takes `lead` s from his side up to the brim before the word, the tip lands
 *  `up` s after it (the hand came up from his hip in about a fifth of a second: a jerk, not a gesture), held until `hold`, down
 *  over `down` */
const HAT_TIP = { lead: 0.42, up: 0.62, hold: 1.5, down: 0.95 };
const smooth01 = (u: number) => u * u * (3 - 2 * u);
/** (sweep 8) the "teeny" shot's camera: a medium shot, from further back, not a mask-filling close-up */
const PINCH_CAM = { x: 0.12, y: 1.62, z: 2.1, push: 0.18 };
/** (sweep 8) the back light on him, × the set's: at full it blew his boater and collar into glowing bands */
const STAGE_BACK = 0.45;
const SHORT_LOOK = { tint: 'amber' as const, wear: 0.85, halation: 0.42, exposure: 0.86 };
/**
 * (sweep 10, round 8: critic 8's defect 4) THE FIRST LINE'S READ-ALONG OFF HIS LEGS (the sound short, to "the"). The
 * first time we meet him the plate lay across him: over his thighs and half the megaphone in 16:9, over his shins in
 * 9:16 with his shoes poking out under it. A frame with boards under his feet for the plate makes him a small figure
 * (16:9 would need a 5.5 m wide set), so the plate sits over his head, on the dark top of the painted drape, as the
 * first colour line does (final.ts LYRIC.first): `place` its foot (0..1 of the frame's height), `lift` how far the
 * camera's aim comes up (m), which seats him that much lower so his tipped boater stays clear under the plate (16:9;
 * the tall frame has the room over his head as it is).
 * `?alfolks=0` (or `--q '&alfolks=0'`) = the shot before, the plate low across him.
 */
/**
 * (sweep 10, round 8: critic 8's defect 5) THE PREMISE CARD IS ITS OWN READ-ALONG. The film's thesis was on screen
 * twice at once for five seconds: large on the card and again in the read-along plate under it. Now the card's own
 * words light as he speaks them (each keyed to the line's word of the same letters, from "the" on; copy.ts
 * SHARED.premise.card is the spoken line word for word) and the plate stays out of the frame while the card is up
 * (`off`: its place, below the frame; the lyric kit has no "hide"). `dim`: a word not yet spoken (0..1 of the cream);
 * `fade`: how long a word takes to light (s), starting `lead` s before it; `steps`: the levels a word passes through
 * (the card's canvas redraws per step). With no plate the card keeps no room for one (`reserve` 0, was 0.24): the
 * words sit in the middle of the frame. In a language whose card isn't the line word for word the characters light
 * left to right from "the" to the line's end.
 * `?althesis=0` (or `--q '&althesis=0'`) = the card all lit with the plate under it, as before.
 */
const AL_THESIS = typeof location === 'undefined' || !/[?&]althesis=0(&|$)/.test(location.search);
const THESIS = { dim: 0.4, fade: 0.16, lead: 0.03, steps: 8, off: 1.5 };
const AL_FOLKS = typeof location === 'undefined' || !/[?&]alfolks=0(&|$)/.test(location.search);
const FOLKS_CARD = { land: { place: 0.185, lift: 0.13 }, port: { place: 0.15, lift: 0 } };

// ---------------------------------------------------------------- state
let film: FilmStock;
let card: Intertitle;
let flash: Intertitle;
let house: House;
let stage: SoundStage;
let pad: YearPad;
let crooner: AlPerson;
let T: IntroTimes;
let screenTex: THREE.CanvasTexture;
const STAGE_AT = new THREE.Vector3(0, 0, -60);
/** look-dev: `?alhouse=<framing>&alhl=<house lights>&alfire=<0..1>` shows the house from a named framing (al-house) during 0–2.9 s */
const DBG = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const DBG_HOUSE = DBG?.get('alhouse') as Parameters<House['frame']>[1] | null;
const PAD_AT = new THREE.Vector3(0, 0, -120);

/** the premise card's words: the time each is spoken, or null when the card isn't the line word for word (THESIS) */
let thesisKey = '';
let thesisAt: number[] | null = null;
function thesisLit(ctx: SectionCtx, t: number): CardLit {
  const text = SHARED.premise.card;
  if (thesisKey !== text) {
    thesisKey = text;
    thesisAt = null;
    const line = findLine(ctx, 'intro', INTRO_LINES.I1);
    const at: number[] = [];
    let k = Math.max(0, line?.words.findIndex((w) => w.t0 >= T.the - 0.01) ?? 0);
    for (const tok of text.split(/\s+/).filter(Boolean)) {
      const n = norm(tok);
      while (line && k < line.words.length && norm(line.words[k].text) !== n) k++;
      if (!line || !n || /[^\x20-\x7e’]/.test(tok) || k >= line.words.length) {
        at.length = 0;
        break;
      }
      at.push(line.words[k++].t0);
    }
    if (at.length) thesisAt = at;
  }
  const q = (x: number, n: number) => Math.round(x * n) / n;
  if (thesisAt) return { dim: THESIS.dim, levels: thesisAt.map((w) => q(smooth01(clamp01((t - w + THESIS.lead) / THESIS.fade)), THESIS.steps)) };
  return { dim: THESIS.dim, sweep: q(seg(t, T.the, T.allEnd), 60) };
}

type Shot = 'house' | 'short' | 'premise' | 'pinch' | 'tiny' | 'pad' | 'maestro';
function shotAt(ft: number): { id: Shot; t0: number } {
  if (ft < T.folks - SHORT_LEAD) return { id: 'house', t0: 0 };
  if (ft < T.the) return { id: 'short', t0: T.folks - SHORT_LEAD };
  if (ft < T.oh - PREMISE_OUT) return { id: 'premise', t0: T.the };
  if (ft < T.one - TINY.lead) return { id: 'pinch', t0: T.oh - PREMISE_OUT };
  if (ft < T.why + TINY.out) return { id: 'tiny', t0: T.one - TINY.lead };
  if (ft < T.maestro - MAESTRO.lead) return { id: 'pad', t0: T.why + TINY.out };
  return { id: 'maestro', t0: T.maestro - MAESTRO.lead };
}
/** the reel card flashing at ft (index into SHARED.newsreel.reels), or -1 */
function flashAt(ft: number) {
  const at = [T.history, T.full];
  for (let i = 0; i < at.length; i++) if (ft >= at[i] && ft < at[i] + FLASH_FRAMES / 24) return A_INTRO.flashReels[i];
  return -1;
}
const padLand = () => A_INTRO.years.map((_, i) => T.ones + PAD_LAND.off - (A_INTRO.years.length - 1 - i) * PAD_LAND.step);

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    await loadFilmFonts();
    const cin = ctx.cin;
    T = introTimes(ctx);
    house = await House.create(cin);
    ctx.group.add(house.group);
    // the programme card on the house screen (4:3, the screen's own shape)
    const cv = document.createElement('canvas');
    cv.width = 1440;
    cv.height = 1080;
    drawCard(cv.getContext('2d')!, cv.width, cv.height, { style: 'programme', lines: SHARED.house.presents, caps: PROGRAMME_CAPS, id: 'alarm/intro/programme' });
    screenTex = new THREE.CanvasTexture(cv);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    house.screenMap(screenTex);
    // the sound short's stage, far from the house
    stage = new SoundStage(cin);
    stage.group.position.copy(STAGE_AT);
    ctx.group.add(stage.group);
    crooner = new AlPerson('crooner', { mode: 'film', env: cin.envMap });
    stage.group.add(crooner.group);
    await crooner.ready;
    crooner.speak(ctx.clock.linesIn('intro'));
    // the year pad
    pad = new YearPad(cin);
    pad.group.position.copy(PAD_AT);
    ctx.group.add(pad.group);
    // cards
    card = new Intertitle(ctx.group);
    flash = new Intertitle(ctx.group);
    film = new FilmStock(ctx.group, { seed: 1 });
  },

  prepare(ctx, t) {
    const s = shotAt(t).id;
    if (s === 'premise') card.set(ctx.cin, AL_THESIS ? { style: 'fact', text: SHARED.premise.card, reserve: 0, lit: thesisLit(ctx, t), id: 'alarm/intro/premise' } : { style: 'fact', text: SHARED.premise.card, reserve: 0.24, id: 'alarm/intro/premise' });
    else if (s === 'tiny') card.set(ctx.cin, { style: 'tiny', text: SHARED.premise.teeny, id: 'alarm/intro/tiny' });
    const f = flashAt(t);
    if (f >= 0) flash.set(ctx.cin, { style: 'reel', reel: f, id: `alarm/intro/flash-${f}` });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const cin = ctx.cin;
    const ft = sub.frameT;
    const t = sub.t;
    const shot = shotAt(ft);
    const s = shot.id;
    const fl = flashAt(ft);
    house.group.visible = s === 'house';
    stage.group.visible = s === 'short' || s === 'pinch' || s === 'maestro';
    pad.group.visible = s === 'pad' && fl < 0;
    card.mesh.visible = (s === 'premise' || s === 'tiny') && fl < 0;
    flash.mesh.visible = fl >= 0;

    if (s === 'house') {
      // ---- THE TRANQUIL in the dark; the beam strikes, the tabs part, we push into the screen
      const k = Math.floor(ft * 24);
      const strike = ft < BEAM_ON ? 0 : ft < BEAM_ON + 3 / 24 ? (k % 2 ? 0.25 : 1) : 1;
      const tabs = minJerk(seg(ft, TABS.t0, TABS.t1));
      if (DBG_HOUSE) {
        const hl = Number(DBG?.get('alhl') ?? 0.3);
        const fire = Number(DBG?.get('alfire') ?? 0);
        house.update(t, { house: hl, beam: 1, screen: { on: 1 }, tabs: 1, pit: 0.85, foot: 0.5, fire: fire ? { level: fire, flicker: 0.5 } : undefined });
        house.frame(cin, DBG_HOUSE);
        houseGrade(cin);
        film.look(cin, sub, { on: false });
        return;
      }
      // the house lights go down as the projector strikes
      const hl = HOUSE_LIGHTS.dim + (HOUSE_LIGHTS.up - HOUSE_LIGHTS.dim) * (1 - minJerk(seg(ft, 0, BEAM_ON + 0.15)));
      house.update(t, { house: hl, beam: strike, haze: ft < WIDE.cut ? 2.4 : 1, screen: { on: strike, wear: 0.9, intensity: 2.2 }, tabs, pit: 0.85, exit: 1, foot: 0.12 * (1 - tabs * 0.6) });
      const portrait = cin.portrait;
      if (ft < WIDE.cut) {
        // H1: THE TRANQUIL from the back rows: the hats in silhouette, the courtyard walls and the painted sky, the
        // beam striking overhead from the booth, the tabs parting; a slow drift forward
        const u = minJerk(seg(t, 0, WIDE.cut + 0.4));
        const pos = WIDE.pos.clone().add(new THREE.Vector3(0, -0.15 * u, -WIDE.drift * u));
        cin.shot(pos, portrait ? WIDE.ptgt : WIDE.tgt, { fov: portrait ? WIDE.pfov : WIDE.fov, aperture: 0.03, focus: pos.distanceTo(new THREE.Vector3(0, 5, -1.2)) });
      } else {
        // H2: from the aisle mid-house, the push into the screen as the film takes over
        const fov = portrait ? 66 : 42;
        const z0 = portrait ? DRIFT.z0P : DRIFT.z0;
        const aisleY = 1.25 + HOUSE.rows.rise * Math.round((z0 - HOUSE.rows.z0) / HOUSE.rows.dz);
        const p0 = new THREE.Vector3(0.05, aisleY, z0);
        const tg0 = new THREE.Vector3(0, HOUSE.screen.cy - 0.6, HOUSE.screen.z);
        // where the screen fills the frame (16:9: its width; 9:16: its height)
        const half = (fov * Math.PI) / 360;
        const dFill = portrait ? DRIFT.endP / 0.94 : HOUSE.screen.w / 2 / (Math.tan(half) * cin.aspect);
        const p1 = new THREE.Vector3(0, HOUSE.screen.cy, HOUSE.screen.z + dFill * 0.94);
        const tg1 = new THREE.Vector3(0, HOUSE.screen.cy, HOUSE.screen.z);
        // the push into the screen: eased in and out, arriving softly as the screen fills the frame, so the film takes
        // over without a lurch (r1 accelerated into the cut: up to 35 px a frame in 16:9, 60 in 9:16)
        const u = clamp01((t - WIDE.cut) / (T.folks - SHORT_LEAD - WIDE.cut));
        const e = minJerk(u);
        const pos = p0.clone().lerp(p1, e);
        pos.y += Math.sin(e * Math.PI) * 0.6;
        const tgt = tg0.clone().lerp(tg1, minJerk(u));
        cin.shot(pos, tgt, { fov, aperture: 0.035 * (1 - e), focus: pos.distanceTo(tg1) });
      }
      // (the programme card's glow eases down as the card comes to fill the frame: TITLE_GLOW)
      const cardK = ft < WIDE.cut ? 0 : minJerk(clamp01((t - WIDE.cut) / Math.max(0.01, (T.folks - SHORT_LEAD - WIDE.cut) * 0.6)));
      houseGrade(cin, { exposure: 1.05, bloom: TITLE_GLOW.wide + (TITLE_GLOW.card - TITLE_GLOW.wide) * cardK });
      cin.grade.halation = 0.35 + (TITLE_GLOW.halation - 0.35) * cardK;
      // the film takes over as the screen fills the frame
      const kf = seg(ft, T.folks - SHORT_LEAD - FILM_IN, T.folks - SHORT_LEAD);
      if (kf > 0) film.look(cin, sub, { grade: false, grain: kf, wear: kf, weave: kf, flicker: kf, gate: kf, hotspot: kf * 0.7, splices: false });
      else film.look(cin, sub, { on: false });
      return;
    }

    if (fl >= 0) {
      // ---- a reel card flashing past as the reel runs back
      flash.shoot(cin, {});
      film.look(cin, sub, { tint: 'sepia', cut: ft, wear: 1.4, flicker: 2, weave: 3, cueAt: T.reel1 });
      return;
    }

    if (s === 'premise' || s === 'tiny') {
      // ---- the cards: a slow push (a title camera on a stand)
      const u = seg(t, shot.t0, shot.t0 + (s === 'premise' ? 5.4 : 1.4));
      card.shoot(cin, { push: s === 'tiny' ? 0.4 + 1.6 * minJerk(u) : 0.8 * u });
      film.look(cin, sub, { tint: 'none', cut: shot.t0, wear: 0.9, hair: s === 'premise' ? 0.5 : 0, cueAt: T.reel1 });
      return;
    }

    if (s === 'pad') {
      // ---- the reel runs backwards: the leaves fly back onto the pad
      pad.update(t, padLand());
      const u = seg(t, shot.t0, T.maestro);
      const portrait = cin.portrait;
      const at = PAD_AT;
      const pos = new THREE.Vector3(at.x + 0.02, at.y + (portrait ? 0.78 : 0.56) - 0.06 * u, at.z + (portrait ? 0.34 : 0.3) - 0.04 * u);
      const tgt = new THREE.Vector3(at.x, at.y, at.z - 0.025 + (portrait ? 0.03 : 0));
      // the slap of the last leaf dips the camera a hair, once (softHit: eased in, settling)
      const slap = -PAD_SLAP * softHit(t, T.ones, 0.12, 0.035);
      cin.shot(pos.add(new THREE.Vector3(0, slap, 0)), tgt, { fov: portrait ? 48 : 34, aperture: 0.004, focus: pos.distanceTo(tgt) });
      cin.scene.background = new THREE.Color(0x020202);
      film.look(cin, sub, { tint: 'sepia', cut: shot.t0, wear: 1.1, cueAt: T.reel1, weave: 1.4 });
      return;
    }

    // ---- the sound short (F1, F3, F6): the crooner before his painted drape
    stage.update(t, { lamp: 1, back: STAGE_BACK });
    const hat = s === 'short' ? Math.min(smooth01(seg(t, T.folks - HAT_TIP.lead, T.folks + HAT_TIP.up)), 1 - smooth01(seg(t, T.folks + HAT_TIP.hold, T.folks + HAT_TIP.hold + HAT_TIP.down))) : 0;
    const arms = armsAt(t, [
      [0, 'rest'],
      [T.alarmist, 'wave'],
      [T.but + 0.15, 'rest'],
      // (r2: the hand comes up to his face over PINCH_LEAD; r1's 0.32 s smeared it across the close-up)
      [T.teeny, 'pinch', PINCH_LEAD],
      [T.one + 0.5, 'rest'],
      [T.maestro + MAESTRO.snap, 'snap'],
      [T.maestroEnd + 0.4, 'rest'],
    ]);
    crooner.update(t, {
      pos: { x: 0, y: 0, z: 0 },
      arms,
      hat,
      mega: s === 'short' ? 0.15 * seg(t, T.but, T.but + 0.4) : 0,
      lean: s === 'maestro' ? 0.08 * seg(t, T.maestro - 0.1, T.maestro + 0.2) : 0,
      nod: s === 'pinch' ? -0.05 : 0,
      // (r2: no constant sine tilt; the head performs the words itself, al-people › PERFORM)
      sub,
    });
    const portrait = cin.portrait;
    let pos: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov: number;
    if (s === 'short') {
      const u = minJerk(seg(t, T.folks, T.the));
      pos = new THREE.Vector3(0.32 - 0.12 * u, 1.5, 3.0 - 0.45 * u);
      tgt = new THREE.Vector3(0, (portrait ? 1.28 : 1.4) + (AL_FOLKS ? (portrait ? FOLKS_CARD.port.lift : FOLKS_CARD.land.lift) : 0), 0);
      fov = portrait ? 52 : 32;
    } else if (s === 'pinch') {
      const u = minJerk(seg(t, shot.t0, T.one));
      pos = new THREE.Vector3(PINCH_CAM.x, PINCH_CAM.y, PINCH_CAM.z - PINCH_CAM.push * u);
      tgt = new THREE.Vector3(0.06, portrait ? 1.46 : 1.54, 0);
      fov = portrait ? 46 : 30;
    } else {
      // "Maestro!": the band hits on the snap: one small eased dip that settles (no shake)
      const ts = T.maestro + MAESTRO.snap;
      const jolt = -MAESTRO.dip * softHit(t, ts, 0.14, 0.035);
      const u = minJerk(seg(t, shot.t0, T.maestroEnd + IRIS.t1));
      pos = new THREE.Vector3(-0.1, 1.6 + jolt, 2.05 - 0.25 * u);
      tgt = new THREE.Vector3(0.02, portrait ? 1.45 : 1.52, 0);
      fov = portrait ? 48 : 32;
    }
    pos.add(STAGE_AT);
    tgt.add(STAGE_AT);
    cin.shot(pos, tgt, { fov, aperture: 0.02, focus: pos.distanceTo(crooner.anchor('head')) });
    cin.scene.background = new THREE.Color(0x030303);
    let iris = null;
    if (s === 'maestro') {
      const r = 1 - minJerk(seg(ft, T.maestroEnd + IRIS.t0, T.maestroEnd + IRIS.t1));
      if (r < 1) {
        const h = cin.project(crooner.anchor('mouth'));
        iris = { x: h.x / cin.W, y: h.y / cin.H, r: Math.max(0, r * 1.05), soft: 0.03 };
      }
    }
    // a splice-jump on the snap
    const onSnap = s === 'maestro' && Math.abs(ft - T.maestro - MAESTRO.snap) < 0.05;
    film.look(cin, sub, { ...SHORT_LOOK, cut: shot.t0, hair: s === 'short' ? 0.7 : 0, iris, cueAt: T.reel1, weave: onSnap ? 6 : 1 });
  },

  lyrics: (ctx, t) => {
    const s = T ? shotAt(t).id : 'house';
    // (round 8) the sound short's first line: over his head, not across his legs (FOLKS_CARD)
    if (s === 'short' && AL_FOLKS) return { ...REEL, place: ctx.cin.portrait ? FOLKS_CARD.port.place : FOLKS_CARD.land.place };
    // (round 8) the premise card lights its own words: the plate waits below the frame (THESIS)
    if (s === 'premise' && AL_THESIS) return { ...REEL, place: THESIS.off };
    return { ...REEL };
  },
};
export default section;
