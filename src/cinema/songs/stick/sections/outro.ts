import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES, layFilmLook, r3On, r4On, r6On, r8On, LENS, lensPlanes } from '../look.ts';
import { SHARED } from '../copy.ts';
import { PS } from '../palette.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { LatticeShip, SHIP } from '../../../heroes/ps-ship.ts';
import { PsShore, SHORE, gradeShore } from '../../../heroes/ps-shore.ts';
import { codexReady, CodexFigure } from '../../../heroes/ps-codex.ts';
import { MIND } from './final-mind.ts';
import { voiceWords } from './talk.ts';

/**
 * OUTRO · 229.3–242 · only waves (builder D). Storyboard: docs/storyboard-08.md
 * (OUTRO). Book: Ch. 6's parable ("our skeptic waits by the shore, readying his
 * obsidian-bladed sword") and its last page (the big boat on the horizon carried
 * the guns anyway).
 *
 * One continuous shot, keyed to the two spoken lines (outro-time.ts):
 *   A  229.3 → "beach"+CRANE_AFTER  out of the final's black (the camera holds still): the fire low in its brazier; THE SKEPTIC sits on his
 *                                 stone beside it, facing the fire, his back to the sea, knapping obsidian for his
 *                                 blade (a core on a pad on his thigh, an antler billet; a flake on "beach" and one
 *                                 every bar after), calm and dignified; his scroll unfurls
 *                                                             "We'll beat them on the beach."
 *   B  → "mind"+CRANE_LAND        the camera cranes up over him toward the sea in one min-jerk move: THE LOOKOUT stands at the waterline
 *                                 facing the other way, out to the horizon, where the lattice MIND hangs over the
 *                                 paper sea where the ship was (builder B's ship at toMind = 1); her thin whisper-
 *                                 scroll; focus racks to the mind on "ship", it brightens on "mind"
 *                                                             "This time, the ship is a mind."
 *   C  → end                      hold; the fire dies to embers and goes out; only the mind's cold light on the
 *                                 waves; the end card (SHARED.endCard) quietly over the last waves.
 * Words: SHARED.endCard (no other words on screen; the cast is told by the scrolls and the read-along).
 * Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
/** A: fade up out of the final's black over this long from the section's start (s) */
const FADE_IN = 1.2;
/** A: the fade-up's ease-out power (exposure = 1 - (1 - u)^FADE_POW): it leaves black quickly and settles slowly, so
 *  the brazier's glowing rim (far brighter than anything it lights) never floats alone in the dark for the first
 *  fifth of a second while the exposure creeps up (sweep 7: a smoothstep held it near zero that long) */
const FADE_POW = 2.4;
/** the fire's level through the outro (builder A's fire: low values leave embers) */
const FIRE_LOW = 0.48;
/** …and guttering (builder A's gutter: a low flame, the circle shrinks and dims) */
const GUTTER = 0.7;
/** C: the fire starts to die this long after "mind" ends, and is out FIRE_OUT s later */
const FIRE_LAG = 1.0;
const FIRE_OUT = 2.0;
/** the knapping (heroes/ps-knap.ts): he strikes a flake off the obsidian on "beach" (+ KNAP_LAG), then once
 *  every KNAP_EVERY s (a bar of the take's 90.2 BPM), with a little human variation (KNAP_JITTER s), KNAP_N
 *  strikes in all. Between strikes he rests, tips the core up to look at the edge, rubs the platform, aims. */
const KNAP_LAG = 0;
const KNAP_EVERY = 2.662;
const KNAP_JITTER = 0.12;
const KNAP_N = 5;
/** the strikes are fast: more sub-frames for this long round each contact (smooth motion blur, no copies) */
const KNAP_SAMPLES = 20;
const KNAP_SAMPLE_WINDOW = 0.22;
/** B: the crane starts this long after "beach" ends (he has struck his flake and looks at the edge) and lands this
 *  long after "mind" ends: one min-jerk move over the whole gap, the position along the arc and the lens's pan and tilt
 *  on the same clock (sweep 7: it ran 1.5 s before "This" to 0.7 s after "ship" on an in-out cubic, its aim sliding
 *  from a point 3 m away to one 55 m away on a second smoothstep: a cusp at its middle, the aim lagging the rise and
 *  then catching up, 9:16 peak 38 px/frame with kinks at 233.2-234.7, 16:9 28) */
const CRANE_AFTER = 0.35;
const CRANE_LAND = 0.25;
/** B: the crane's arc, m (up, toward the sea) at its middle on top of the straight line from A to B */
const CRANE_ARC = { y: 0.45, z: 0.5 };
/** B: focus racks to the mind on "ship" over RACK s; the mind brightens on "mind" */
const RACK = 0.8;
const MIND_GLOW = [0.22, 0.38] as const;
const MIND_HOLD = 0.7;
/** C: the end card fades up this long after the fire starts to die, over CARD_FADE s */
const CARD_LAG = 1.4;
const CARD_FADE = 1.2;
/** the end card in 16:9: its right margin and its title's centre line (design px, from the top) */
const CARD_RIGHT = 130;
const CARD_Y = 200;
/** …and in 9:16, high in the sky above the mind */
const CARD_Y_P = 190;
/** C: the end card set as the film prints its words (sweep 7): the title in the boards' display face with a soft
 *  halo and a faint fire glow (intro-hud.ts caption's warm style), a cochineal rule, and the sub-line in Fraunces caps,
 *  tracked like a book's title page (it was Martian Mono, the HUD's face, and read as an interface over the shore) */
const CARD_TITLE = { weight: 800, track: 0.05, glow: 0.16 };
const CARD_SUB = { px: [21, 24] as [number, number], track: 0.12, alpha: 0.86 };
const CARD_RULE = { w: [300, 260] as [number, number], h: 2.5 };
/** the cast: the skeptic on his stone left of the fire (facing it, his back to the sea), the lookout at the
 *  waterline looking out to the mind */
const SKEPTIC_AT = new THREE.Vector3(-1.6, 0, 0.6);
const LOOKOUT_AT = new THREE.Vector3(-2.4, 0, SHORE.waterZ + 0.55);
/** his shield rests in the sand behind him (so his hands and the work show) */
const SHIELD_AT = new THREE.Vector3(-2.45, 0, 0.3);
/** the lookout's self-light (builder A's lift2), so she reads against the mind's glade */
const LOOKOUT_LIFT = 0.28;
/** camera: A close on the skeptic, B high over his shoulder on the sea (16:9 / 9:16) */
const CAM = {
  /** A: from his front-left, turned ~30° toward the sea on his right, so the mind (far left) stays out of frame. It
   *  holds still while he speaks (sweep 7: it pushed in 12% of the way to its aim and then pulled back on the crane, a
   *  hesitation; these are the pushed-in framings, held) */
  a: { pos: new THREE.Vector3(-2.052, 0.803, 2.77), tgt: new THREE.Vector3(-0.6, 0.68, 0.35), fov: 34 },
  aP: { pos: new THREE.Vector3(-2.246, 0.932, 3.312), tgt: new THREE.Vector3(-0.75, 0.8, 0.1), fov: 50 },
  /** B: up and back to his left: the mind far out over the sea, upper left; the lookout at the waterline looking
   *  out at it; him by the fire facing it (his back to the mind); the fire at the right */
  b: { pos: new THREE.Vector3(-3.5, 1.3, 4.8), tgt: new THREE.Vector3(11.0, -0.8, -53.4), fov: 40 },
  /** 9:16: a longer lens stacks them up the tall frame: the skeptic large at the bottom left, the lookout at the
   *  waterline in the middle, the mind over the sea at the upper right (she turns to face it here) */
  bP: { pos: new THREE.Vector3(-0.2, 2.75, 4.4), tgt: new THREE.Vector3(-10.6, -6.75, -54.7), fov: 50 },
};
/** 9:16 (round 8; `&r8moon=0` shows the before): the paper moon's disc is out of the sky here. The phone frame's top
 *  edge cut it from the crane's end to the last frame (a half disc, then a sliver, in the corner beside the title,
 *  235.5-242) and it is never whole in this section; its glow in the corner and its light on the sand and sea stay */
const R8_MOON = r8On('moon');
/** the fire is behind his card's plane, so its light never reaches the face we see: a warm bounce off the
 *  fire-lit sand in front of him (a point light low on the camera side) lights his hands and the work, and
 *  dies with the fire. Position (world m), intensity at FIRE_LOW, range */
const BOUNCE = { at: new THREE.Vector3(-0.9, 0.42, 1.55), power: 1.6, range: 2.6, color: 0xff9a52 };
/** his self-light (builder A's lift2): a touch more than the default so the obsidian work reads */
const SKEPTIC_LIFT = 0.07;
/** the moon's and the mind's glade on the wave crests (builder A's glade, 1 = default) */
const GLADE = 0.55;
/** lens */
const AP_A = 0.008;
const AP_B = 0.012;
/** C, the fire's death (sweep 10 round 3, `&r3dusk=0` shows the before): the whole set's light dies with the fire,
 *  so the last image is one lit picture, not lit cut-outs on a black void.
 *   - `ember`     the fire never quite reaches 0: the coals glow, and the fire's light (about 2 m) stays low on the
 *                 bowl, the stones and the near side of him
 *   - `front`     the film's moon key from the lens's side (on the figures' faces) falls to this share of itself
 *   - `lift`      the figures' self-light falls to this share of itself (it held them up while the fire burned)
 *   - `back`      a cool moon from the real moon's side (over the sea, low): it rakes the sand's creases, puts a rim
 *                 on the figures and throws their long shadows toward us. Intensity when the fire is out
 *   - `backDir`   where it comes from (unit-ish, world: -z is the sea); `backBox` its shadow frustum's half-size (m) */
const DUSK = { ember: 0.07, front: 0.42, lift: 0.3, back: 0.62, backDir: new THREE.Vector3(-0.35, 0.34, -1), backBox: 7 };
const DUSK_ON = r3On('dusk');
/** round 4 (`&r4ground=0` shows the before): the last shot's ground. Once the fire is out the moon from the sea is
 *  `back` strong (round 3's 0.62 left the sand near black: the shield and the bowl stood on nothing), so the sand's
 *  creases and the long shadows under each base carry to the end */
const GROUND = { back: 1.7 };
const GROUND_ON = r4On('ground');
/** round 6 (`&r6beach=0` shows the before), 16:9: A's read-along ("We'll beat them on the beach.") sits on the open
 *  sand under the fire bowl's stones and right of his sandal (`x`: the block's centre, `place`: its height; at 0.5 /
 *  0.86 it ran across the bowl's foot and stones) */
const A_LYRIC = r6On('beach') ? { place: 0.925, x: 0.63 } : { place: 0.86, x: 0.5 };
/** grade (builder A's night grade, a touch darker once the fire is out) */
const GRADE = { exposure: 1.02, vignette: 0.55 };

// ---------------------------------------------------------------- state
interface World {
  bounce: THREE.PointLight;
  moonBack: THREE.DirectionalLight;
  shore: PsShore;
  skeptic: CodexFigure;
  lookout: CodexFigure;
  mind: LatticeShip;
}
let W: World;
let T: OutroTimes;
let HITS: number[] = [];
const knapHits = () =>
  Array.from({ length: KNAP_N }, (_, i) => T.beach + KNAP_LAG + i * KNAP_EVERY + (i ? KNAP_JITTER * Math.sin(i * 2.3 + 0.7) : 0));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const craneK = (t: number) => minJerk(seg(t, T.beachEnd + CRANE_AFTER, T.mindEnd + CRANE_LAND));
/** the lens's heading (yaw, pitch) looking from `pos` at `tgt` */
const heading = (pos: THREE.Vector3, tgt: THREE.Vector3) => {
  const d = tgt.clone().sub(pos).normalize();
  return { yaw: Math.atan2(d.x, -d.z), pitch: Math.asin(d.y) };
};
const fireOutK = (t: number) => smooth(seg(t, T.mindEnd + FIRE_LAG, T.mindEnd + FIRE_LAG + FIRE_OUT));
const fireAt = (t: number) => lerp(FIRE_LOW, DUSK_ON ? DUSK.ember : 0, fireOutK(t));
const mindGlow = (t: number) => {
  const up = smooth(seg(t, T.mind - 0.1, T.mind + MIND_HOLD));
  return lerp(MIND_GLOW[0], MIND_GLOW[1], up) * (1 - 0.2 * smooth(seg(t, T.mindEnd + 2.5, T.end)));
};

function camFor(ctx: SectionCtx, t: number) {
  const P = ctx.cin.portrait;
  const a = P ? CAM.aP : CAM.a;
  const b = P ? CAM.bP : CAM.b;
  const k = craneK(t);
  // A holds; B: the crane up and back along an arc (no straight line), the lens panning and tilting on the same clock
  const pos = a.pos.clone().lerp(b.pos, k);
  pos.y += Math.sin(Math.PI * k) * CRANE_ARC.y;
  pos.z += Math.sin(Math.PI * k) * CRANE_ARC.z;
  const ha = heading(a.pos, a.tgt);
  const hb = heading(b.pos, b.tgt);
  const yaw = lerp(ha.yaw, hb.yaw, k);
  const pitch = lerp(ha.pitch, hb.pitch, k);
  const tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(10));
  // C: a last slow drift toward the horizon
  const drift = smooth(seg(t, T.mindEnd, T.end)) * 0.5;
  pos.add(V(-0.12, 0.06, -1).multiplyScalar(drift));
  // focus: on him, the lookout as we rise, then the mind on "ship"
  const dSk = pos.distanceTo(SKEPTIC_AT.clone().add(V(0, 0.75, 0)));
  const dLo = pos.distanceTo(LOOKOUT_AT.clone().add(V(0, 1.3, 0)));
  const dMi = pos.distanceTo(MIND.centre);
  const rack = smooth(seg(t, T.ship - 0.1, T.ship + RACK));
  const focus = lerp(lerp(dSk, dLo, smooth(seg(k, 0.4, 1))), dMi, rack);
  return { pos, tgt, fov: lerp(a.fov, b.fov, k), focus, ap: lerp(AP_A, AP_B, k) };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    T = outroTimes(ctx);
    HITS = knapHits();
    const cin = ctx.cin;
    await codexReady();
    const shore = new PsShore(cin);
    ctx.group.add(shore.group);
    const skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    ctx.group.add(skeptic.root);
    // "We'll beat them on the beach." (calm: an ordinary say-scroll, bobbing on each word)
    skeptic.speak(T.well, T.beachEnd + 0.3, { kind: 'say', words: [T.well, T.beat, T.beach] });
    const lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    ctx.group.add(lookout.root);
    // "This time, the ship is a mind." (whispered: the thin dotted scroll)
    lookout.speak(T.this, T.mindEnd + 0.3, { kind: 'whisper', words: [T.this, T.time, T.the, T.ship, T.mind] });
    const mind = new LatticeShip(cin);
    ctx.group.add(mind.group);
    const bounce = new THREE.PointLight(BOUNCE.color, 0, BOUNCE.range, 1.5);
    bounce.position.copy(BOUNCE.at);
    ctx.group.add(bounce);
    const moonBack = new THREE.DirectionalLight(new THREE.Color(PS.moon), 0);
    moonBack.position.copy(DUSK.backDir).normalize().multiplyScalar(30);
    moonBack.target.position.set(0, 0, 0);
    moonBack.castShadow = DUSK_ON;
    moonBack.shadow.mapSize.set(1024, 1024);
    const sc = moonBack.shadow.camera;
    sc.left = sc.bottom = -DUSK.backBox;
    sc.right = sc.top = DUSK.backBox;
    sc.near = 5;
    sc.far = 60;
    moonBack.shadow.bias = -0.0008;
    moonBack.shadow.radius = 3;
    ctx.group.add(moonBack, moonBack.target);
    W = { bounce, shore, skeptic, lookout, mind, moonBack };
  },

  update(ctx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const t = sub.t;
    const cin = ctx.cin;
    // the mind first (the shore reads its light for the glade on the waves)
    W.mind.update(t, { toMind: 1, glow: mindGlow(t), pos: MIND.shipPos(), scale: MIND.scale, heading: MIND.heading, light: 1 });
    // he faces the fire (to his right, +x), his back to the sea, knapping a fresh edge onto his obsidian
    const dusk = DUSK_ON ? fireOutK(t) : 0;
    const liftK = lerp(1, DUSK.lift, dusk);
    W.skeptic.pose({ t, pos: SKEPTIC_AT, face: 1, seat: 1, knap: HITS, lift2: SKEPTIC_LIFT * liftK, shieldPlant: 1, shieldAt: SHIELD_AT });
    W.bounce.intensity = BOUNCE.power * (fireAt(t) / FIRE_LOW);
    // she looks out to the mind (to her left, -x), still
    W.lookout.pose({ t, pos: LOOKOUT_AT, face: cin.portrait ? 1 : -1, head: -0.04, lift2: DUSK_ON ? LOOKOUT_LIFT * 0.6 * liftK : LOOKOUT_LIFT * (0.6 + 0.4 * fireOutK(t)) });
    const cam = camFor(ctx, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    W.shore.update(cin, { t, fire: fireAt(t), gutter: GUTTER, ship: W.mind.lightInfo(), sparks: 0.5 * (1 - fireOutK(t)), smoke: 0.6 + fireOutK(t), glade: GLADE, moon: lerp(1, DUSK.front, dusk), moonDisc: cin.portrait && R8_MOON ? 0 : 1 });
    W.moonBack.intensity = (GROUND_ON ? GROUND.back : DUSK.back) * dusk;
    // out of black (exposure, not the grade's fade, so the read-along is never dimmed)
    const up = 1 - Math.pow(1 - seg(t, T.t0, T.t0 + FADE_IN), FADE_POW);
    gradeShore(cin, { exposure: GRADE.exposure * (1 - 0.15 * fireOutK(t)) * up, vignette: GRADE.vignette, warm: 1 - 0.7 * fireOutK(t) });
  },

  shutter: 0.5,
  samples: (_ctx, t) => (HITS.some((h) => Math.abs(t - h) < KNAP_SAMPLE_WINDOW) ? KNAP_SAMPLES : 8),

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    W.mind.drawGlow(cin, mindGlow(t) * 0.5);
    // C: the end card, quietly, over the last waves
    const cardT = T.mindEnd + FIRE_LAG + CARD_LAG;
    const ca = smooth(seg(t, cardT, cardT + CARD_FADE));
    if (ca < 0.01) return;
    const lift = (1 - ca) * 10;
    c.save();
    c.globalAlpha = ca;
    // 16:9: right-aligned high in the clear night sky right of the mind; 9:16: centred low over the dark sand
    c.textAlign = P ? 'center' : 'right';
    c.textBaseline = 'middle';
    const ts = P ? 84 : 80;
    const cy = P ? CARD_Y_P : CARD_Y;
    const cx = P ? cin.cx : cin.W - CARD_RIGHT;
    const title = SHARED.endCard.title;
    type Ctx = CanvasRenderingContext2D & { letterSpacing?: string };
    const titleFont = `${CARD_TITLE.weight} ${ts}px "Big Shoulders Display"`;
    // a soft dark halo under the type so it reads over the stars
    c.shadowColor = 'rgba(0,0,0,0.7)';
    c.shadowBlur = 14;
    c.font = titleFont;
    (c as Ctx).letterSpacing = `${ts * CARD_TITLE.track}px`;
    c.fillStyle = PS.amateLight;
    const [l1, l2] = title.split(' · ');
    const titleY = P ? cy - 50 + lift : cy - 20 + lift;
    if (P) {
      c.fillText(l1, cx, titleY);
      c.font = `italic 600 ${Math.round(ts * 0.42)}px "Fraunces"`;
      (c as Ctx).letterSpacing = '0px';
      c.fillText(l2 ?? '', cx, cy + 14 + lift);
    } else c.fillText(title, cx, titleY);
    c.shadowBlur = 0;
    c.shadowColor = 'rgba(0,0,0,0)';
    // the cochineal rule between title and sub-line (the codex cards' red band, as a pen line)
    const rw = CARD_RULE.w[P ? 1 : 0];
    const ruleY = cy + (P ? 52 : 26) + lift;
    c.fillStyle = PS.cochineal;
    c.fillRect(P ? cx - rw / 2 : cx - rw, ruleY, rw, CARD_RULE.h);
    const ss = CARD_SUB.px[P ? 1 : 0];
    c.font = `600 ${ss}px "Fraunces"`;
    (c as Ctx).letterSpacing = `${ss * CARD_SUB.track}px`;
    c.fillStyle = `rgba(227,201,149,${CARD_SUB.alpha})`;
    c.shadowColor = 'rgba(0,0,0,0.7)';
    c.shadowBlur = 10;
    const subT = SHARED.endCard.sub;
    const y = cy + (P ? 92 : 56) + lift;
    if (P) {
      const [s1, s2] = subT.split(' · ');
      c.fillText(s1, cx, y);
      c.fillText(s2 ?? '', cx, y + 38);
    } else c.fillText(subT, cx, y);
    (c as Ctx).letterSpacing = '0px';
    c.restore();
    // the title's faint fire glow (the HDR overlay)
    const g = cin.glow;
    g.save();
    g.globalAlpha = ca * CARD_TITLE.glow;
    g.fillStyle = PS.fire;
    g.textAlign = P ? 'center' : 'right';
    g.textBaseline = 'middle';
    g.font = titleFont;
    (g as Ctx).letterSpacing = `${ts * CARD_TITLE.track}px`;
    if (P) g.fillText(l1, cx, titleY);
    else g.fillText(title, cx, titleY);
    g.restore();
    void SHIP;
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // A: his calm line, low, by the fire; B: her whisper, low under the horizon (the mind stays clear above)
    if (t < T.this - 0.5) return { ...VOICES, place: P ? 0.84 : A_LYRIC.place, ...(P ? {} : { x: A_LYRIC.x }) };
    // her line high in the night sky in both aspects (the skeptic fills the bottom of the tall frame; low in 16:9 it ran
    // across his knee, the whetstone and then his shield)
    return { ...VOICES, place: P ? 0.1 : 0.14 };
  },
};
export default section;
