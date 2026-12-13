import * as THREE from 'three';
import { GiltTitle } from './intro-title.ts';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { HALL_U } from '../../../heroes/wl-light.ts';
import { Hall, initDawn, hallGrade, hallPlace, panelFrame, panelPoint, setHallLamp, HANGING, PANELS } from '../../../heroes/wl-hall.ts';
import { hallWarm } from '../../../heroes/wl-hall.ts';
import type { StitchPlan } from '../../../heroes/wl-stitch.ts';
import { titleBoard, labelGrade, type WlLabel } from '../../../heroes/wl-label.ts';
import { WlFrame } from '../../../heroes/wl-frame.ts';
import { chronicle0 } from './intro-chronicle.ts';
import { panel4 } from './v1-panel.ts';
import { introTimes, type IntroTimes } from './a-time.ts';
import { cruise } from './cam.ts';
import { lookdevSection } from './a-lookdev.ts';
import { smooth, seg } from '../../../kit/anim.ts';
import { setVoid } from '../palette.ts';

/** an eased 0→1 between a and b */
const ease = (a: number, b: number, t: number) => smooth(seg(t, a, b));

/**
 * INTRO (0 → 16.73, v1's downbeat; builder A). Solo grand piano, rubato; no singing. THE HALL BEFORE SUNRISE.
 *   S1  0 → SWELL (≈7.2)        Low over the oak floor at the west end, looking down the long hall in grey pre-dawn
 *                               light: the great east window far off with a hairline of warm light on the horizon
 *                               (the film's first image), E's slate frame a silhouette against it and a needle's
 *                               glint (NEEDLE_GLINT); the hanging receding along the north wall; dust hanging still.
 *                               A slow push forward (S1.from → S1.to).
 *   S2  SWELL → GLIDE_T0         On the piano's low swell the camera rises to the museum's TITLE BOARD at the west
 *                               end (D's titleBoard: SHARED.title), squared up and held still, legible ≥ 2.5 s.
 *   S3  GLIDE_T0 → 16.73         A slow glide east along the hanging's opening stretch in cool light (PANELS.c0,
 *                               intro-chronicle.ts: raiders by sea, a plague year, AND THE WORLD DID NOT END): the
 *                               Bayeux idiom readable, the borders' beasts, the cloth's sag between its tapes; v1
 *                               cuts to Panel 4 on its downbeat.
 * Words: SHARED.title (the board), A_INTRO.chronicle (copy.ts). Times: a-time.ts › introTimes. Light: the dawn
 * (wl-hall), metered per shot on its subject. Look-dev: a `wlt` query param swaps in a-lookdev.ts.
 */

// ---------------------------------------------------------------- tweakables
/** S1: the slow push (world), its target (toward the east window), lens; 9:16 `pfrom`/`pto`/`ptarget`: nearer the
 * wall on a longer lens, so the hanging's near end fills more of the tall frame. Sweep 7 (critic-w2 #2:
 * low over the floor in the hall's middle it was a bare grey box with the hanging a strip at the left edge): by the
 * north wall at the hem's height, so the chronicle recedes from the near left to the east window's hairline of dawn,
 * the oak rail and the tapes catching the window light; the floor's sheen below */
const S1 = { from: new THREE.Vector3(1.3, 1.5, 1.0), to: new THREE.Vector3(2.3, 1.52, 0.95), target: new THREE.Vector3(17.0, 1.66, 0.3), pfrom: new THREE.Vector3(1.3, 1.5, 0.72), pto: new THREE.Vector3(2.3, 1.52, 0.68), ptarget: new THREE.Vector3(17.0, 1.62, 0.42), fov: 32, pfov: 46, aperture: 0.004, focus: 8, exposure: 0.62 };
/**
 * S1 in 9:16 (sweep 10 round 4, critic 4's film craft and AAA 1): looking straight down the hall, about four fifths of
 * the tall frame was near black and the lit cloth a thin band at the left: a dark screen on a phone for the first seven
 * seconds. The 9:16 lens is turned toward the cloth: it aims at `z` (m from the north wall at S1.ptarget's x; negative
 * = behind the wall, so the hanging runs across most of the frame's width) from `camz` m off the wall, with the east
 * window's dawn still whole in the frame's right to the end of the push (a little wider lens, `fov`, keeps it in).
 * Sweep 10 round 8 (critic 8 defect 7 and AAA 2: still about two thirds of the phone's frame near black, the cloth a
 * band about a seventh of its height): nearer the wall (`camz` 0.7 → 0.5), turned further toward the cloth (`z` -0.6 →
 * -1.0) on a longer lens (`fov` 50 → 44), so the hanging's near end fills the left of the frame and the push ends with
 * its panels large; the east window and the floor's moon pools stay in the right half. Round 4's framing:
 * `&wlopen9=-0.6,0.7,50`.
 * `on: false` (or `&wlopen9=0`) = S1.ptarget, S1.pfrom/pto and S1.pfov as before. A/B: `&wlopen9=<z>,<camz>,<fov>`.
 */
const OPEN9 = { on: true, z: -1.0, camz: 0.5, fov: 44 };
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search).get('wlopen9');
  if (q === '0') OPEN9.on = false;
  else if (q) {
    const k = q.split(',').map(Number);
    if (Number.isFinite(k[0])) OPEN9.z = k[0];
    if (Number.isFinite(k[1])) OPEN9.camz = k[1];
    if (Number.isFinite(k[2])) OPEN9.fov = k[2];
  }
}
/** S1: the needle's glint (screen-space star on the glow layer): when it twinkles, for how long, how bright, how big */
const NEEDLE_GLINT = { t: [1.6, 4.4], dur: 1.1, gain: 1.4, size: 26 };
/** S2: the title board framing: how much of the frame it fills, the rise (m below / back from its final eye), lens;
 * `aim` / `paim`: how much of the rise the aim point makes (16:9 / 9:16; round 3, mv-19e: at 0.45 the 16:9 cut
 * landed with the board's top cut off by the frame, then it eased down; now the eye stays on the board as it rises) */
const S2 = { fill: 0.66, pfill: 0.86, fov: 32, pfov: 50, rise: 0.55, back: 0.3, riseDur: 1.35, drift: 0.012, aim: 0.15, paim: 0.45, off: [-0.55, 0.02] as [number, number], poff: [-0.3, 0.02] as [number, number] };
/**
 * S2's wall (sweep 8): the film's name in raised gilt letters over the museum's card (intro-title.ts), one lamp on them.
 * Per aspect: the card's width and height and centre (`card`), the letters' box (`name`: x, y, w, h; 9:16 on two
 * lines), where the eye aims and how far it stands (`aim`, `dist`). `LAMP`: the lamp's place and its power (irradiance at 1 m).
 */
const TITLE_WALL = {
  l: { card: { x: 1.62, y: 1.31, w: 0.98, h: 0.62 }, name: { x: 1.62, y: 1.93, w: 2.5, h: 0.3 }, aim: [1.62, 1.56] as [number, number], dist: 2.78 },
  p: { card: { x: 1.62, y: 1.46, w: 1.06, h: 0.72 }, name: { x: 1.62, y: 2.27, w: 1.28, h: 0.62 }, aim: [1.62, 1.82] as [number, number], dist: 2.84 },
  LAMP: { pos: new THREE.Vector3(1.62, 2.95, 1.05), power: 2.1, r: 0.3 },
};
/** S2 (sweep 7, lens B): the board is seen a little from the west (`off` / `poff`: the eye's shift along the board's
 * right / up, m), so it stands on the lime-wash with its edge and shadow and the chronicle's first panel recedes beyond
 * it (it was a flat grey card filling the frame); and lifted by a little skylight (`TITLE_FILL`, wl-label's `fill`) so
 * the pre-dawn grey doesn't mottle the printing */
/** S1, 16:9: THE HALL'S DEPTH (sweep 10 round 9; critic 9 row 1, size M): the ceiling, the north wall over the lamps and
 * the far end were one flat black, so the lit hanging read as a cut-out. In this shot the picture lamps' own spill
 * (wl-light `ROW_SPILL`: their reflectors leak upward, a soft warm glow up the wall over each lamp and onto the beams)
 * is `spill` × the row's light; and the room's fill × `room` (1 = as the dawn has it), so the far wall and the ceiling's
 * structure are just readable a few levels above black. No new lamp, nothing moves; 9:16 untouched. `&wldepth=0` =
 * before; try: `&wldepth=spill,room`. */
const OPEN_DEPTH = (() => {
  const d = { on: true, spill: 0.8, room: 1.6 };
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('wldepth');
  if (q === '0') return { ...d, on: false };
  if (q) {
    const v = q.split(',').map(Number);
    if (Number.isFinite(v[0])) d.spill = v[0];
    if (Number.isFinite(v[1])) d.room = v[1];
  }
  return d;
})();
const TITLE_FILL = 0.22;
/** The title board as printed paper (sweep 10 round 9; critic 9: it was the flattest, whitest thing in the first eleven
 * seconds, each wall label after it cream with a soft shade): wl-label `TitlePaper` (`mottle`, `grain`, `edge`, `reach`,
 * `tone`), `fill` replaces TITLE_FILL (the skylight lift; lower = the paper further under white), `shadow` the card's
 * contact shade on the wall (wl-label's 0.55), `lift` m the 16:9 card sits higher so its foot clears the dado rail (its
 * foot was on the rail at 1.0 m). `&wlpaper=0` = before; try values: `&wlpaper=fill,mottle,grain,edge,reach,tone,shadow,lift`. */
const TITLE_PAPER = (() => {
  const d = { on: true, fill: 0.1, mottle: 0.7, grain: 1, edge: 0.12, reach: 0.05, tone: 0.95, shadow: 0.75, lift: 0.04 };
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('wlpaper');
  if (q === '0') return { ...d, on: false };
  if (q) {
    const v = q.split(',').map(Number);
    (['fill', 'mottle', 'grain', 'edge', 'reach', 'tone', 'shadow', 'lift'] as const).forEach((k, i) => { if (Number.isFinite(v[i])) d[k] = v[i]; });
  }
  return d;
})();
/** S3: the glide starts here (s); the eye's height, distance from the wall (16:9 / 9:16), the look ahead, x (world).
 * The polish pass (2026-10-23): further from the wall and a little shorter, so the glide peaks under ~30 px/frame */
const GLIDE_T0 = 11.0;
const S3 = { y: 1.62, z: 1.15, pz: 1.1, ahead: 0.5, x0: 3.15, x1: 5.25, fov: 32, pfov: 56, aperture: 0.002 };
/** S3's pace: an even glide with eased ends (cam.ts cruise: this share of it speeding up / slowing down); window 4:
 * the smoothstep glide peaked at 29.8 px/frame (9:16 32.6) in its middle */
const GLIDE_RAMP = 0.2;

let hall: Hall;
let board: WlLabel;
let frame: WlFrame;
let T: IntroTimes;
let shot = 1;

/** Panels 1–3 as the visitor finds them before the song tells them (each builder's plan, if it exists yet) */
const PANEL_MODS = import.meta.glob('./*-panel.ts') as Record<string, () => Promise<Record<string, unknown>>>;
async function otherPanel(file: string, fns: string[]): Promise<StitchPlan | null> {
  try {
    const m = PANEL_MODS[file] ? await PANEL_MODS[file]() : null;
    const items = fns.flatMap((f) => (typeof m?.[f] === 'function' ? ((m[f] as () => StitchPlan)().items ?? []) : []));
    return items.length ? { items } : null;
  } catch (e) {
    console.warn(`[intro] ${file} failed`, e);
    return null;
  }
}

/** the title board's face centre (fixed) */
const boardFace = () => board.face(0.5, 0.5);

const intro: CinemaSection = {
  async setup(ctx: SectionCtx) {
    initDawn(ctx.clock);
    T = introTimes(ctx);
    hall = new Hall({ motes: { n: 2200 } });
    ctx.group.add(hall.group);
    // the hanging along the north wall (R1): the chronicle, Panels 1–4 and the borders
    hall.addWork(chronicle0(), 'c0', { inkUnder: 0.2 });
    hall.addBorders('R1');
    const [p1, p2, p3, p5] = await Promise.all([
      otherPanel('./v2-panel.ts', ['panel1']),
      otherPanel('./v2-panel.ts', ['panel2Base', 'panel2War']),
      otherPanel('./v3-panel.ts', ['panel3']),
      otherPanel('./alone-panel.ts', ['panel5']),
    ]);
    if (p1) hall.addWork(p1, 'p1');
    if (p2) hall.addWork(p2, 'p2');
    if (p3) hall.addWork(p3, 'p3');
    // the crossing screen faces the west end: Panel 5 seen from far off in S1
    if (p5) hall.addWork(p5, 'p5');
    hall.addBorders('R2');
    hall.addWork(panel4(), 'p4');
    // the title board at the west end; the last panel on its frame before the east window
    const TW = ctx.cin.portrait ? TITLE_WALL.p : TITLE_WALL.l;
    const TP = TITLE_PAPER;
    board = await titleBoard(ctx.cin, { width: TW.card.w, height: TW.card.h, ...(TP.on ? { paper: TP } : {}) });
    const lift = TP.on && !ctx.cin.portrait ? TP.lift : 0;
    board.set({ pos: new THREE.Vector3(TW.card.x, TW.card.y + lift, hallPlace('title').pos.z), yaw: 0, fill: TP.on ? TP.fill : TITLE_FILL, ...(TP.on ? { shadow: TP.shadow } : {}) });
    ctx.group.add(board.group);
    await document.fonts.ready;
    ctx.group.add(new GiltTitle(TW.name.w, TW.name.h, new THREE.Vector3(TW.name.x, TW.name.y, 0), ctx.cin.portrait).group);
    frame = await WlFrame.create(ctx.cin);
    ctx.group.add(frame.group);

    await hallWarm(ctx);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const cin = ctx.cin;
    const t = sub.t;
    const ft = sub.frameT;
    hall.update(t, cin);
    frame.update(ft, {});
    shot = ft < T.swell ? 1 : ft < GLIDE_T0 ? 2 : 3;
    const P = cin.portrait;
    if (shot === 1) {
      const k = ease(0, T.swell, t);
      const pos = (P ? S1.pfrom : S1.from).clone().lerp(P ? S1.pto : S1.to, k);
      // 9:16: turned toward the cloth (OPEN9)
      const tgt = P && OPEN9.on ? S1.ptarget.clone().setZ(OPEN9.z) : P ? S1.ptarget : S1.target;
      if (P && OPEN9.on) pos.z += OPEN9.camz - S1.pfrom.z;
      cin.shot(pos, tgt, { fov: P ? (OPEN9.on ? OPEN9.fov : S1.pfov) : S1.fov, aperture: S1.aperture, focus: S1.focus });
      hall.lod(cin.camera.position);
      hall.motes(new THREE.Box3(new THREE.Vector3(1.5, 0.2, 0.3), new THREE.Vector3(14, 3.0, 5.0)));
      // 16:9: the hall's depth (OPEN_DEPTH), after hall.update wrote the dawn (it resets the spill every sub-frame)
      if (!P && OPEN_DEPTH.on) {
        HALL_U.uRowSpill.value = OPEN_DEPTH.spill;
        HALL_U.uRoomCol.value.multiplyScalar(OPEN_DEPTH.room);
      }
      hallGrade(cin, t, { exposure: S1.exposure, vignette: 0.46 });
    } else if (shot === 2) {
      const TW = P ? TITLE_WALL.p : TITLE_WALL.l;
      const off = P ? S2.poff : S2.off;
      const aim = new THREE.Vector3(TW.aim[0], TW.aim[1], 0);
      const F = { target: aim, pos: aim.clone().add(new THREE.Vector3(off[0], off[1], TW.dist)), fov: P ? S2.pfov : S2.fov, focus: TW.dist };
      setHallLamp(TITLE_WALL.LAMP.pos, TITLE_WALL.LAMP.power, TITLE_WALL.LAMP.r, undefined, true);
      const k = ease(T.swell, T.swell + S2.riseDur, t);
      const pos = F.pos.clone().add(new THREE.Vector3(0, -S2.rise * (1 - k), S2.back * (1 - k)));
      const target = F.target.clone().add(new THREE.Vector3(0, -S2.rise * (P ? S2.paim : S2.aim) * (1 - k), 0));
      pos.x += S2.drift * Math.sin((t - T.swell) * 0.4);
      cin.shot(pos, target, { fov: F.fov, aperture: 0.0015, focus: F.focus });
      hall.lod(cin.camera.position);
      hall.motes(new THREE.Box3(new THREE.Vector3(0.6, 0.6, 0.2), new THREE.Vector3(4.2, 2.6, 3.4)));
      hallGrade(cin, t, { meter: { p: boardFace(), n: new THREE.Vector3(0, 0, 1), key: 0.62 } });
      labelGrade(cin);
    } else {
      const k = cruise(seg(t, GLIDE_T0, T.end), GLIDE_RAMP);
      const x = S3.x0 + (S3.x1 - S3.x0) * k;
      const pos = new THREE.Vector3(x, S3.y, P ? S3.pz : S3.z);
      const target = new THREE.Vector3(x + S3.ahead, HANGING.bottom + 0.23, 0.07);
      cin.shot(pos, target, { fov: P ? S3.pfov : S3.fov, aperture: S3.aperture });
      hall.lod(cin.camera.position);
      hall.motes(new THREE.Box3(new THREE.Vector3(x - 0.5, 1.0, 0.1), new THREE.Vector3(x + 2.5, 2.4, 1.6)));
      const px = Math.min(PANELS.c0.x1, x - 3.0 + S3.ahead);
      hallGrade(cin, t, { meter: { p: panelPoint('c0', px, 0.25), n: panelFrame('c0').normal, key: 0.62 } });
    }
  },
  hud(ctx: SectionCtx, t: number) {
    if (shot !== 1) return;
    // the parked needle catches the window light: a brief star on the glow layer, twice
    const cin = ctx.cin;
    const p = cin.project(frame.anchor('needle'));
    if (!p.visible) return;
    let a = 0;
    for (const t0 of NEEDLE_GLINT.t) {
      const u = (t - t0) / NEEDLE_GLINT.dur;
      if (u > 0 && u < 1) a = Math.max(a, Math.sin(Math.PI * u) ** 2);
    }
    if (a <= 0.002) return;
    const g = cin.glow;
    const s = NEEDLE_GLINT.size * (0.6 + 0.4 * a);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(1, a * NEEDLE_GLINT.gain);
    const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 0.35);
    grad.addColorStop(0, 'rgba(255,240,215,1)');
    grad.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(p.x, p.y, s * 0.35, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,236,205,0.9)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(p.x - s, p.y);
    g.lineTo(p.x + s, p.y);
    g.moveTo(p.x, p.y - s * 0.7);
    g.lineTo(p.x, p.y + s * 0.7);
    g.stroke();
    g.restore();
  },
  // the glide along the cloth: a shorter shutter keeps its stitches crisp
  shutter: (_ctx: SectionCtx, t: number) => (t >= GLIDE_T0 ? 0.25 : 0.5),
  lyrics: () => ({ ...LIFE }),
};

const LOOKDEV = typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlt');
export default LOOKDEV ? lookdevSection : intro;
