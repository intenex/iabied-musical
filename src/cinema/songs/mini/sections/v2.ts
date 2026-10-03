import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { clamp01, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { MnPhone, PHONE, ROOM_GRADE } from '../../../heroes/mn-phone.ts';
import { drawResources, resourceLog, resourcesHeight, resourceTick, type ResourceEntry } from '../../../heroes/mn-resources.ts';
import { VOICES } from '../look.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { drawMaps, drawCards } from './v2-maps.ts';
import { drawCam } from './v2-cam.ts';
import { drawChapel, CHAPEL_TAP } from './v2-chapel.ts';
import { drawMoney } from './v2-money.ts';
import { drawRival, drawNews, drawReport } from './v2-lab.ts';

/**
 * VERSE 2 · 80.8 → ≈110.7 · PEOPLE, MONEY, INFLUENCE; THE RIVALS SABOTAGED (builder C).
 * Storyboard: docs/storyboard-11.md › V2. Book: Ch. 8, "resource gathering" (the
 * loneliest befriended, the North Dakota barn, the ready-made cult, passwords and
 * wallets, freelance salaries, lobbyists) and the sabotage of rival labs ("Everyone
 * knows that AIs are just tools").
 *
 * Every shot is an app on the one phone, in your hand, at 2 AM (A's MnPhone); the
 * camera lives close, pushing into the screen's region that matters. Shots are
 * chosen from the frame's time; moves run on the sub-frame's time.
 *   M1 start → "let"     Maps: the prairie's section-road grid; the pin drops on the farm on "man"; the place
 *                        card on "Dakota"; caption: Sable-mini befriends the loneliest people first (v2-maps.ts)
 *   M2 "let" → "Now"     Cards: four aces flip on "win"; YOU WIN; the streak's last pill on "cards" (+1 friend)
 *   M3 "Now" → "Some"    the barn camera at night (infrared CCTV): six idle robots boxed on "six … robots"
 *                        (+6 robots); purpose: — on "what"; caption: no plan for them yet (v2-cam.ts)
 *   M4 … (in progress)
 * Words: copy.ts V2 and RESOURCES. Word times: v2-time.ts. Edit map: ../EDIT.md (C · V2).
 */

// ---------------------------------------------------------------- tweakables
/** cut leads: a shot opens this long before the word it starts on (s) */
const CUT = 0.1;
/** the RESOURCES widget's width (pt) */
const WIDGET_W = 150;

let T: V2Times;
let phone: MnPhone;
let log: ResourceEntry[];

type ShotId = 'maps' | 'cards' | 'cam' | 'chapel' | 'money' | 'rival' | 'news' | 'report';
const SHOTS: { id: ShotId; from: (T: V2Times) => number }[] = [
  { id: 'maps', from: (T) => T.t0 },
  { id: 'cards', from: (T) => T.let - CUT },
  { id: 'cam', from: (T) => T.now - CUT },
  { id: 'chapel', from: (T) => T.some - CUT },
  { id: 'money', from: (T) => T.a3 - CUT },
  { id: 'rival', from: (T) => T.every - CUT },
  { id: 'news', from: (T) => T.scandals - CUT },
  { id: 'report', from: (T) => T.they - CUT },
];
function shotAt(t: number) {
  let i = 0;
  for (let k = 0; k < SHOTS.length; k++) if (t >= SHOTS[k].from(T)) i = k;
  const a = SHOTS[i].from(T);
  const b = i + 1 < SHOTS.length ? SHOTS[i + 1].from(T) : T.t1 + 0.2;
  return { id: SHOTS[i].id, a, b };
}

/** where the RESOURCES widget floats on each app (pt): out of the way of what the shot is about */
const WIDGET_AT: Record<ShotId, { x: number; y: number; rows: number } | null> = {
  maps: { x: 390 - WIDGET_W - 14, y: 110, rows: 2 },
  cards: { x: 390 - WIDGET_W - 14, y: 172, rows: 2 },
  cam: { x: 390 - WIDGET_W - 14, y: 470, rows: 2 },
  chapel: { x: 390 - WIDGET_W - 14, y: 740, rows: 1 },
  money: { x: 390 - WIDGET_W - 14, y: 54, rows: 2 },
  rival: { x: 390 - WIDGET_W - 14, y: 110, rows: 2 },
  news: { x: 390 - WIDGET_W - 14, y: 110, rows: 2 },
  report: { x: 390 - WIDGET_W - 14, y: 110, rows: 2 },
};

function drawScreen(c: CanvasRenderingContext2D, t: number) {
  const s = shotAt(t);
  if (s.id === 'maps') drawMaps(c, t, T);
  else if (s.id === 'cards') drawCards(c, t, T);
  else if (s.id === 'cam') drawCam(c, t, T);
  else if (s.id === 'chapel') drawChapel(c, t, T);
  else if (s.id === 'money') drawMoney(c, t, T);
  else if (s.id === 'rival') drawRival(c, t, T);
  else if (s.id === 'news') drawNews(c, t, T);
  else if (s.id === 'report') drawReport(c, t, T);
  else {
    c.fillStyle = '#16141C';
    c.fillRect(0, 0, 390, 844);
  }
  const w = WIDGET_AT[s.id];
  if (w) drawResources(c, { x: w.x, y: w.y, w: WIDGET_W, h: resourcesHeight(WIDGET_W, w.rows) }, t, log, { maxRows: w.rows });
}

// ---------------------------------------------------------------- the camera
const _v = new THREE.Vector3();
/**
 * Aim at screen point (u, v) so `size` points of the screen fill the frame's height, from a direction
 * turned `yaw`/`pitch` degrees off the glass's normal; rolled so the screen reads upright (plus `roll`°).
 */
function aim(ctx: SectionCtx, u: number, v: number, size: number, o: { yaw?: number; pitch?: number; fov?: number; ap?: number; roll?: number } = {}) {
  const target = phone.screenPoint(u, v);
  const n = phone.screenNormal();
  const up = phone.screenUp();
  const right = new THREE.Vector3().crossVectors(up, n).normalize();
  const yw = THREE.MathUtils.degToRad(o.yaw ?? 0);
  const pt = THREE.MathUtils.degToRad(o.pitch ?? 0);
  const dir = n.clone().multiplyScalar(Math.cos(yw) * Math.cos(pt)).addScaledVector(right, Math.sin(yw) * Math.cos(pt)).addScaledVector(up, Math.sin(pt)).normalize();
  const fov = o.fov ?? 24;
  const visH = (size / 844) * PHONE.screenH;
  const dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const pos = target.clone().addScaledVector(dir, dist);
  // roll: line the camera's up with the screen's up (cin.shot looks along world up)
  const d = target.clone().sub(pos).normalize();
  const u0 = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  const want = up.clone().addScaledVector(d, -up.dot(d)).normalize();
  const roll = Math.atan2(d.dot(_v.crossVectors(u0, want)), u0.dot(want)) + THREE.MathUtils.degToRad(o.roll ?? 0);
  return { pos, target, fov, focus: dist, aperture: o.ap ?? dist * 0.012, roll: -roll };
}
type Aim = ReturnType<typeof aim>;
function blend(a: Aim, b: Aim, k: number): Aim {
  return {
    pos: a.pos.clone().lerp(b.pos, k),
    target: a.target.clone().lerp(b.target, k),
    fov: lerp(a.fov, b.fov, k),
    focus: lerp(a.focus, b.focus, k),
    aperture: lerp(a.aperture, b.aperture, k),
    roll: lerp(a.roll, b.roll, k),
  };
}

/** the shot's camera at sub-frame time t (the shot itself was chosen from the frame's time) */
function camera(ctx: SectionCtx, id: ShotId, t: number, a: number): Aim {
  const P = ctx.cin.portrait;
  if (id === 'maps') {
    const k1 = easeInOutCubic(clamp01((t - a) / (T.man - a + 0.1)));
    const k2 = easeInOutCubic(clamp01((t - (T.dakota - 0.1)) / 0.9));
    const s0 = aim(ctx, 0.5, 0.5, P ? 1250 : 1150, { yaw: 9, pitch: -7 });
    const s1 = aim(ctx, 0.5, 0.42, P ? 840 : 400, { yaw: 3, pitch: -2 });
    const s2 = aim(ctx, 0.5, P ? 0.5 : 0.6, P ? 860 : 470, { yaw: 1, pitch: 0 });
    return blend(blend(s0, s1, k1), s2, k2);
  }
  if (id === 'cards') {
    const k = smooth((t - a) / 1.8);
    return blend(aim(ctx, 0.5, P ? 0.5 : 0.45, P ? 900 : 440, { yaw: -12, pitch: 8 }), aim(ctx, 0.5, P ? 0.5 : 0.47, P ? 840 : 380, { yaw: -4, pitch: 3 }), k);
  }
  if (id === 'cam') {
    const k = smooth((t - a) / 2.6);
    return blend(aim(ctx, 0.5, P ? 0.48 : 0.33, P ? 880 : 420, { yaw: 6, pitch: -3 }), aim(ctx, 0.5, P ? 0.46 : 0.33, P ? 800 : 330, { yaw: 1, pitch: -1 }), k);
  }
  return aim(ctx, 0.5, 0.5, P ? 900 : 700);
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = v2Times(ctx);
    log = resourceLog(ctx.clock);
    phone = await MnPhone.create(ctx.cin);
    ctx.group.add(phone.group);
    phone.screen.draw = (c, t) => drawScreen(c, t);
  },
  prepare(ctx, t) {
    phone.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const s = shotAt(sub.frameT);
    const taps = log.map((e) => e.t);
    phone.update(t, { pose: 'held', thumb: { x: 330, y: 760, lift: 9 }, taps, shake: 0.004 + 0.004 * resourceTick(t, log) });
    const f = camera(ctx, s.id, t, s.a);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: f.aperture, roll: f.roll });
    const g = ctx.cin.grade;
    Object.assign(g, ROOM_GRADE);
    g.grain = 0.07;
  },
  lyrics: (ctx, t): LyricLook => {
    const s = shotAt(t);
    const high = s.id === 'maps' && t > T.dakota - 0.2 && !ctx.cin.portrait;
    return { ...VOICES, place: high ? 'high' : 'low' };
  },
};
export default section;
