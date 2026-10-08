import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { frameShot, sideOfLine } from '../../../show/stage/camera.ts';
import { LumenLines } from './lines.ts';
import { ORDER } from './forms.ts';
import { Character, type Pose } from './character.ts';
import { JUNE_DESIGN, FELIX_DESIGN } from './cast.ts';
import type { CharacterDesign } from './character.ts';
import { RIG, syncFills } from './light.ts';
import { ROOM } from './room.ts';
import { RoomSet } from './roomset.ts';
import { StageProps } from './stageprops.ts';
import { FEELING, addExpr, body, eyeEstimate, hands, mouth, scaleExpr, springVec, torso, headingOf, pickupPhase, type Body } from './acting.ts';
import { markPos, ARCH } from './room.ts';

/**
 * LUMEN, THE BOOK SCENES' ACT II LOOK (src/show/stage/look.ts is the contract):
 * the same kitchen as the Designer Toy look with the lamp off, drawn in lines
 * of light. The screens are the only light (Cherenkov blue): June's laptop,
 * and Felix's phone when it's up. June and Felix stay warm white.
 *
 *   switch-in   every line draws itself on over DRAW_ON s from f.sinceSwitch = 0
 *               (skipped when the lamp comes back on within a moment, book-13)
 *   lamp-on     the frames before the toy takes over: the lamp's outline flares
 *   Act II arc  the room's lines take on the screen's blue, spreading out from
 *               the laptop: BLUE_ARC per scene (10 → 11 → 12, "the glow growing
 *               through the paper", docs/00-vision.md)
 *   acting      the Blocking places, walks, seats and turns the cast; the
 *               Director's cues give mouths (character-timed visemes), blinks,
 *               nods, brows, eye-lines and emotion (acting.ts)
 *   camera      the Director's shot through the shared grammar (camera.ts) from
 *               this room's wides (room.ts), 16:9 and 9:16
 *
 * Room, marks and wides: room.ts (follows src/cinema/look/toy/set-layout.ts).
 */

/** the switch-in draw-on (s) */
const DRAW_ON = 1.2;
/** the lamp-on flare before the toy takes over (s) */
const FLARE = 0.45;
/** how far (m) the blue has spread from the laptop through each scene: [at its start, at its end] */
export const BLUE_ARC: Record<string, [number, number]> = {
  'book-10': [0.3, 1.1],
  'book-11': [1.2, 2.6],
  'book-12': [2.7, 6.0],
  'book-13': [6.0, 6.0],
};
/** the people keep their warmth: how much of the screen's blue reaches their lines */
const PEOPLE_BLUE = 1.0;
/** the people's own warm glow in the dark (× the room's ambient): they stay warm white, and bright */
const PEOPLE_WARM = 1.75;

/**
 * 9:16: keep every head inside the frame with a margin (the master wide is composed for the toy
 * cast; Lumen's people are a little broader): turn toward the heads' centre and dolly back if needed.
 */
function fitHeads(c: { pos: THREE.Vector3; target: THREE.Vector3; fov: number; focus: number }, heads: THREE.Vector3[]) {
  if (heads.length < 2) return c;
  const mid = heads.reduce((a, h) => a.add(h), V()).multiplyScalar(1 / heads.length);
  const t = c.target.clone();
  t.x = mid.x;
  t.z = THREE.MathUtils.lerp(t.z, mid.z, 0.3);
  const fwd = t.clone().sub(c.pos).normalize();
  const right = V().crossVectors(fwd, V(0, 1, 0)).normalize();
  // horizontal half-angle of the 9:16 frame
  const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * (9 / 16));
  let pull = 0;
  for (const h of heads) {
    const d = h.clone().sub(c.pos);
    const z = d.dot(fwd), x = Math.abs(d.dot(right)) + 0.32;
    const need = x / Math.tan(hHalf * 0.92) - z;
    pull = Math.max(pull, need);
  }
  pull = Math.max(0, pull);
  // never back out through the camera-side wall (its sideboard and bookcase would cross the lens): widen instead
  const maxPull = fwd.z < -1e-3 ? Math.max(0, (ARCH.front - 0.2 - c.pos.z) / -fwd.z) : pull;
  let fov = c.fov;
  if (pull > maxPull) {
    let need = 0;
    const p2 = c.pos.clone().addScaledVector(fwd, -maxPull);
    for (const h of heads) {
      const d = h.clone().sub(p2);
      need = Math.max(need, Math.atan((Math.abs(d.dot(right)) + 0.32) / Math.max(0.1, d.dot(fwd))));
    }
    fov = Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(need / 0.92) / (9 / 16))));
    pull = maxPull;
  }
  const pos = c.pos.clone().addScaledVector(fwd, -pull);
  return { pos, target: t, fov, focus: c.focus + pull };
}

const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('lumendebug');

/** coverage: how far singles and close-ups swing off the subject's eye-line (0 = on it, 0.5 = 45°) */
const SINGLE_SWING = 0.4;
const CLOSE_SWING = 0.45;
/** the subject of a single, close-up or over-the-shoulder never looks closer than this to the lens (rad, ≈ 29°) */
const EYE_CHEAT = 0.5;

/** the toy look's head scale in camera.ts (src/cinema/look/toy/look.ts HEAD) */
const TOY_HEAD = 0.44;

const DESIGNS: Record<string, CharacterDesign> = { JUNE: JUNE_DESIGN, FELIX: FELIX_DESIGN };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

class LumenLook implements Look {
  samples = 3;
  private scene!: SceneInfo;
  private room!: RoomSet;
  private props!: StageProps;
  private lines!: LumenLines;
  private cast = new Map<string, Character>();
  private lampOnTimes: number[] = [];
  private lampOffTimes: number[] = [];
  private arcStart = 0;

  async setup(cin: Cinema, scene: SceneInfo, group: THREE.Group) {
    this.scene = scene;
    this.room = new RoomSet(cin, group, scene.clock0);
    this.props = new StageProps(group);
    this.lines = new LumenLines(cin, { order: ORDER.lines, mirrorOrder: ORDER.mirror });
    const T = ROOM.table;
    this.lines.setMirror(T.y, T.cx, T.cz, T.hx, T.hz, T.r);
    // the glossy top reflects what's on it; people, higher up, only faintly
    this.lines.mirrorFall = 5.5;
    group.add(this.lines.group);
    this.lines.revealOrigin = ROOM.props.laptop.pos.clone().add(V(0, 0.15, 0));
    this.lines.revealRadius = 2.2;
    for (const id of scene.cast) {
      const d = DESIGNS[id];
      if (!d) continue; // Okafor and Ada never stand in the dark kitchen
      const seat = ROOM.seats[id];
      this.cast.set(id, new Character(group, d, { pos: seat.pos.clone().setY(ROOM.seatY), yaw: seat.yaw }));
    }
    for (const e of scene.timing.events) {
      if (e.kind !== 'set') continue;
      const [prop, val] = e.text.trim().split(/\s+/);
      if (prop !== 'lamp') continue;
      (val === 'on' ? this.lampOnTimes : this.lampOffTimes).push(e.t);
    }
    // book-10 turns the lamp off mid-scene: its arc runs from then
    this.arcStart = this.lampOffTimes.find((t) => t > 0.05) ?? 0;
  }

  /** the next time the lamp comes back on after t (Infinity if never) */
  private lampOnAfter(t: number) {
    let best = Infinity;
    for (const x of this.lampOnTimes) if (x >= t - 1e-6 && x < best) best = x;
    return best;
  }

  /** how far the blue has spread (m) at t */
  private blueRadius(t: number) {
    const arc = BLUE_ARC[this.scene.id] ?? [2, 2];
    const dur = Math.max(1, this.scene.timing.duration - this.arcStart);
    const u = Math.max(0, Math.min(1, (t - this.arcStart) / dur));
    return arc[0] + (arc[1] - arc[0]) * u;
  }

  /**
   * LISTENING: while the other speaks a long line, the listener glances once at their own thing
   * (June at her screen, Felix at his glass) and comes back, and gives small nods just after the
   * speaker's stressed words. Hashed per line, pure.
   */
  private listenGlance(id: string, t: number): string | null {
    const l = this.scene.director.line(t);
    if (!l || l.speaker === id) return null;
    const len = l.t1 - l.t0;
    if (len < 3.4) return null;
    const h = Math.sin(l.i * 91.7 + id.length * 13.1) * 43758.5453;
    const r = h - Math.floor(h);
    if (r < 0.35) return null;
    const at = l.t0 + len * (0.32 + 0.3 * r);
    if (t < at || t > at + 0.95) return null;
    return id === 'JUNE' ? 'screen' : 'glass';
  }

  private listenNod(id: string, t: number) {
    const l = this.scene.director.line(t);
    if (!l || l.speaker === id) return 0;
    let n = 0;
    for (const e of l.emph) {
      const first = e.split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, '');
      const w = l.words.find((ww) => ww.text.toLowerCase().replace(/[^a-z']/g, '') === first);
      if (!w) continue;
      const d = t - (w.t0 + 0.28);
      if (d > 0 && d < 0.9) n = Math.max(n, Math.sin((d / 0.9) * Math.PI) * Math.exp(-d * 2));
    }
    // and a slow nod at the end of each sentence of a long line
    for (const w of l.words) {
      if (!/[.?!]$/.test(w.text) || w.t1 > l.t1 - 0.2) continue;
      const d = t - (w.t1 + 0.12);
      if (d > 0 && d < 0.8) n = Math.max(n, 0.6 * Math.sin((d / 0.8) * Math.PI));
    }
    return n * 0.06;
  }

  /** a world point for a look target: an actor's eyes, a prop, a mark, or 'away' */
  private targetPoint(what: string | null | undefined, self: string, bodies: Record<string, Body>, eyes: Record<string, THREE.Vector3>, phone: THREE.Vector3): THREE.Vector3 | null {
    if (!what) return null;
    if (eyes[what] && what !== self) return eyes[what].clone();
    const b = bodies[self];
    const fwd = V(Math.sin(b.yaw), 0, Math.cos(b.yaw));
    const myEye = eyes[self] ?? eyeEstimate(b);
    switch (what) {
      case 'away':
        // thinking: eyes drop and drift off to the side
        return myEye.clone().addScaledVector(fwd, 1.2).add(V(0, -0.35, 0)).addScaledVector(V(-fwd.z, 0, fwd.x), self === 'JUNE' ? 0.5 : -0.5);
      case 'phone':
        return phone.clone();
      case 'letter':
        return ROOM.props.letter.pos.clone();
      case 'glass':
        return ROOM.props.glass.clone().add(V(0, 0.06, 0));
      case 'laptop':
      case 'screen':
        return RIG.scr.clone();
      case 'mug':
        return (self === 'JUNE' ? ROOM.props.mugJune : ROOM.props.mugFelix).clone().add(V(0, 0.08, 0));
      case 'box':
        return ROOM.props.box.pos.clone().add(V(0, 0.15, 0));
      case 'lamp':
        return ROOM.lamp.pos.clone();
      case 'doorway':
      case 'door':
      case 'window':
        return markPos(what).setY(1.4);
    }
    if (ROOM.marks[what]) return markPos(what).setY(1.1);
    return null;
  }

  /**
   * The shot: wides and two-shots through the shared grammar (camera.ts) from the room's wides;
   * singles, close-ups and over-the-shoulders in Lumen's own, more frontal coverage (the camera
   * near the other's eye-line, swung a little to the wide's side of it: the 180° rule holds).
   */
  private camera(f: StageFrame, heads: Record<string, THREE.Vector3>, wide: { pos: THREE.Vector3; target: THREE.Vector3; fov: number; focus: number }, portrait: boolean) {
    const shot = f.shot;
    const ids = Object.keys(heads);
    // a shot that began in the toy kitchen (the lamp went out mid-shot) keeps the toy's exact camera
    // (camera.ts with the toy's head scale), so the switch reads as the same room with the lights out
    // (and one the lamp comes back on in, so the toy takes over without a jump)
    const switchedAt = f.frameT - f.sinceSwitch;
    const toyNext = this.lampOnAfter(f.frameT);
    if ((shot.t0 < switchedAt - 1e-3 || shot.t1 > toyNext + 1e-3) && ids.length) return frameShot(shot, heads, { wide, portrait, scale: TOY_HEAD, t: f.t });
    const subj = shot.subject && heads[shot.subject] ? shot.subject : null;
    if (!subj || shot.kind === 'wide' || shot.kind === 'establish' || shot.kind === 'two' || ids.length < 1) {
      const c = frameShot(shot, ids.length ? heads : { X: V(0, 1.1, 0) }, { wide, portrait, scale: 0.23, t: f.t });
      return portrait ? fitHeads(c, Object.values(heads)) : c;
    }
    const a = heads[subj];
    const otherId = shot.other && heads[shot.other] ? shot.other : ids.find((i) => i !== subj);
    const b = otherId ? heads[otherId] : a.clone().add(V(Math.sin(this.cast.get(subj) ? 0 : 0), 0, 1));
    const side = sideOfLine(a, b, wide.pos);
    const toOther = b.clone().sub(a).setY(0).normalize();
    const H = 0.23;
    const push = shot.push * sm(shot.u);
    let pos: THREE.Vector3, target: THREE.Vector3, fov: number;
    // 9:16 has no room for a shoulder in the foreground: an over-the-shoulder plays as a single
    if (shot.kind === 'ots' && !portrait) {
      // over the other's shoulder (theirs in the foreground, soft), onto the subject
      const behind = b.clone().addScaledVector(toOther, 0.38).addScaledVector(side, 0.26).add(V(0, 0.05, 0));
      pos = behind;
      // the subject a third of the way in from the open side, the shoulder's blur on the other
      const f0 = a.clone().sub(pos).normalize();
      const r0 = V().crossVectors(f0, V(0, 1, 0)).normalize();
      const shoulderSide = Math.sign(b.clone().sub(pos).dot(r0)) || -1;
      target = a.clone().addScaledVector(r0, shoulderSide * H * 0.6).add(V(0, -0.07, 0));
      fov = 22;
    } else {
      const close = shot.kind === 'close';
      // how far the camera swings off the subject's eye-line toward the wide's side: tan⁻¹(s/(1−s)),
      // ≈ 39° for close-ups (a tight face looking near the lens reads as direct address), ≈ 34° for singles
      const swing = close ? CLOSE_SWING : SINGLE_SWING;
      const dir = toOther.clone().multiplyScalar(1 - swing).addScaledVector(side, swing).normalize();
      const dist = H * (close ? 3.6 : 5.0) * (portrait ? 1.3 : 1);
      pos = a.clone().addScaledVector(dir, dist).add(V(0, close ? 0.01 : 0.04, 0));
      target = a.clone().add(V(0, close ? -0.03 : -0.1, 0));
      // lead room: the face sits off-centre, with space on the side it looks toward
      const fwd = target.clone().sub(pos).normalize();
      const right = V().crossVectors(fwd, V(0, 1, 0)).normalize();
      const lookSide = Math.sign(b.clone().sub(pos).dot(right)) || 1;
      if (!portrait) target.addScaledVector(right, lookSide * H * (close ? 0.55 : 0.75));
      else target.add(V(0, -H * (close ? 0.45 : 0.8), 0));
      fov = close ? (portrait ? 38 : 28) : portrait ? 42 : 31;
    }
    if (push > 0) pos.addScaledVector(target.clone().sub(pos), 0.16 * push);
    // a slow drift so held shots breathe
    pos.x += Math.sin(f.t * 0.31) * 0.008;
    pos.y += Math.sin(f.t * 0.23 + 1.3) * 0.005;
    return { pos, target, fov, focus: pos.distanceTo(a) };
  }

  frame(cin: Cinema, f: StageFrame, sub: SubFrame) {
    const t = f.t;
    const scene = this.scene;
    // ── bodies first (their eye estimates resolve everyone's eye-lines)
    const bodies: Record<string, Body> = {};
    const eyes: Record<string, THREE.Vector3> = {};
    for (const [id] of this.cast) {
      const st = f.state.actors[id];
      if (!st) continue;
      bodies[id] = body(st, f.state);
      if (bodies[id].present) eyes[id] = eyeEstimate(bodies[id]);
    }
    const phoneUp = String(f.state.props.phone?.value ?? 'down') === 'up';
    // pass 1: pose without head aim (to get the hands and the phone)
    const poses: Record<string, Pose> = {};
    let phoneHeld: THREE.Matrix4 | null = null;
    for (const [id, ch] of this.cast) {
      const b = bodies[id];
      const st = f.state.actors[id];
      if (!b || !st) continue;
      ch.setVisible(b.present);
      if (!b.present) continue;
      const cue = f.cues[id];
      const tor = torso({ b, cue, state: st, t, id });
      const other = Object.keys(eyes).find((o) => o !== id);
      const ph = f.state.props.phone;
      const pickup = ph && ph.since > 0 ? { since: ph.since, rest: ROOM.props.phone.pos.clone() } : undefined;
      const hd = hands({ id, b, cue, state: st, t, focus: eyes[other ?? id] ?? V(), other: other ? eyes[other] : undefined, pickup });
      const P: Pose = {
        face: {},
        root: { pos: b.pos, yaw: b.yaw },
        sit: b.sit,
        seatY: ROOM.seatY,
        walk: b.walk,
        lean: tor.lean,
        twist: tor.twist,
        side: tor.side,
        shrug: (tor.shrug ?? 0) + 0.04,
        breath: Math.sin((t + (id === 'JUNE' ? 0.7 : 0)) / (id === 'JUNE' ? 4.6 : 3.9) * Math.PI * 2),
        handL: hd.L,
        handR: hd.R,
      };
      poses[id] = P;
      ch.pose(P);
      if (DEBUG && sub.k === 0) console.warn(`[lumen] ${id} t=${t.toFixed(2)} sit=${b.sit.toFixed(2)} pos=${b.pos.toArray().map((x) => x.toFixed(2))} yaw=${b.yaw.toFixed(2)} L=${hd.L.pos.toArray().map((x) => x.toFixed(2))} R=${hd.R.pos.toArray().map((x) => x.toFixed(2))} shape=${hd.R.shape} speaking=${cue.speaking} gesture=${st.gesture?.name ?? ''} hold=${JSON.stringify(st.hold)}`);
      const inHand = !pickup || pickupPhase(t, pickup.since).inHand;
      if (hd.phoneHand && inHand) {
        // the phone rests in the palm, its screen toward the face
        const w = ch.wrist[hd.phoneHand === 'L' ? 0 : 1];
        phoneHeld = new THREE.Matrix4().copy(w).multiply(new THREE.Matrix4().makeTranslation(hd.phoneHand === 'L' ? 0.004 : -0.004, 0.078, -0.017)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
      }
    }
    const pf = { laptop: String(f.state.props.laptop?.value ?? 'on'), phone: phoneUp ? 'up' : 'down', phoneHeld, icecube: Number(f.state.props.icecube?.value ?? 0.1), t };
    const phonePos = V(0, 0, 0).applyMatrix4(this.props.phoneFrame(pf));
    // a provisional camera (on the pass-1 heads) for the eye-line cheat below
    const camEst = (() => {
      const h0: Record<string, THREE.Vector3> = {};
      for (const [id, ch] of this.cast) if (ch.visible && poses[id]) h0[id] = ch.headPoint(V(0, -0.01, 0.02));
      return this.camera(f, h0, cin.portrait ? ROOM.wide.portrait : ROOM.wide.landscape, cin.portrait).pos;
    })();
    // pass 2: faces and head aim (the head follows its eye-line on a spring; the eyes lead)
    for (const [id, ch] of this.cast) {
      const P = poses[id];
      if (!P) continue;
      const st = f.state.actors[id];
      const cue = f.cues[id];
      const what = st.look ?? this.listenGlance(id, t) ?? cue.lookAt;
      const look = this.targetPoint(what, id, bodies, eyes, phonePos);
      // the head's aim, smoothed: re-derive the target at earlier times from the blocking + cues
      const aimAt = (s: number): [number, number] => {
        const ss = scene.blocking.at(s);
        const a = ss.actors[id];
        if (!a) return [0, 0];
        const bb = body(a, ss);
        const bs: Record<string, Body> = {};
        const es: Record<string, THREE.Vector3> = {};
        for (const o of Object.keys(bodies)) {
          const ao = ss.actors[o];
          if (!ao) continue;
          bs[o] = o === id ? bb : body(ao, ss);
          es[o] = eyeEstimate(bs[o]);
        }
        const c = scene.director.actor(id, s);
        const tp = this.targetPoint(a.look ?? this.listenGlance(id, s) ?? c.lookAt, id, bs, es, phonePos);
        if (!tp) return [0, 0];
        const d = tp.sub(es[id]);
        const yaw = headingOf(d) - bb.yaw;
        const pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
        return [Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 0.72, pitch * 0.6];
      };
      const [hy, hp] = springVec(t, aimAt, 2.3, 0.9, 0.6, 50);
      const tor = torso({ b: bodies[id], cue, state: st, t, id });
      const feel = scaleExpr(FEELING[cue.emotion], cue.emotionAmt);
      const base = id === 'JUNE' ? { lid: 0.3, browKnit: 0.12 } : { lid: 0.12 };
      P.face = addExpr(base, feel, mouth(cue, 1.05), { blink: cue.blink, browUp: cue.brow * 0.6 });
      // the eye-line cheat: whoever the shot is on never looks within EYE_CHEAT of the lens (the other
      // person's eyes can sit right behind the camera in close coverage and over-the-shoulders,
      // which reads as direct address): the eyes, and the head most of the way, turn away from the lens
      let cheatYaw = 0;
      if (look && eyes[id] && f.shot.subject === id && f.shot.kind !== 'wide' && f.shot.kind !== 'establish') {
        const e = eyes[id];
        const toLook = look.clone().sub(e), toCam = camEst.clone().sub(e);
        const dist = toLook.length();
        const a = toLook.clone().setY(0).normalize(), c = toCam.clone().setY(0).normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, a.dot(c))));
        if (ang < EYE_CHEAT) {
          // turn away from the lens: a positive rotation about +Y raises the heading atan2(x, z)
          const sgn = a.x * c.z - a.z * c.x >= 0 ? 1 : -1;
          const rot = (EYE_CHEAT - ang) * sgn;
          toLook.applyAxisAngle(V(0, 1, 0), rot);
          look!.copy(e).addScaledVector(toLook.normalize(), dist);
          // the head turns with it (the actor's cheat: they play to a mark just beside the other's face)
          cheatYaw = rot * 0.8;
        }
      }
      P.look = look;
      P.yaw = Math.max(-1.2, Math.min(1.2, hy)) + tor.yaw + cheatYaw;
      P.pitch = Math.max(-0.5, Math.min(0.6, hp)) + tor.pitch + this.listenNod(id, t);
      P.roll = tor.roll;
      ch.pose(P);
    }
    // ── camera: the Director's shot through the shared grammar, from this room's wides
    const heads: Record<string, THREE.Vector3> = {};
    for (const [id, ch] of this.cast) if (ch.visible && poses[id]) heads[id] = ch.headPoint(V(0, -0.01, 0.02));
    const portrait = cin.portrait;
    const wide = portrait ? ROOM.wide.portrait : ROOM.wide.landscape;
    const c = this.camera(f, heads, wide, portrait);
    const kind = f.shot.kind;
    const ap = kind === 'close' ? 0.012 : kind === 'single' ? 0.009 : kind === 'ots' ? 0.008 : kind === 'two' ? 0.006 : 0.004;
    cin.shot(c.pos, c.target, { fov: c.fov, focus: c.focus, aperture: 0 });
    cin.lens.focus = c.focus;
    // ── light: the lamp is off; the screens light the room
    RIG.keyAmt = 0;
    RIG.amb = 0.5;
    const eye = cin.camera.position;
    syncFills(eye);
    // ── the switch-in draw-on, the Act II blue, the lamp-on flare
    const lampOn = this.lampOnAfter(f.frameT);
    const shortLumen = lampOn - (f.frameT - f.sinceSwitch) < DRAW_ON + 0.4;
    const reveal = shortLumen ? 1 : sm(f.sinceSwitch / DRAW_ON);
    const flare = sm((f.frameT - (lampOn - FLARE)) / FLARE);
    const radius = this.blueRadius(t);
    const blueOrigin = RIG.scr;
    for (const L of [this.room.room, this.room.city, this.lines]) {
      L.aperture = ap;
      L.reveal = reveal;
    }
    this.room.room.setBlue(0.92, blueOrigin, radius);
    this.room.moonHaze.set(0.1 * sm((reveal - 0.6) / 0.4));
    this.lines.setBlue(0, blueOrigin, radius);
    this.lines.sync();
    this.lines.begin();
    const roomBlue = Math.min(1, Math.max(0, (radius - 1.2) / 3));
    this.room.update(cin.camera, this.lines, { flare, clock: f.clock, blue: roomBlue });
    this.props.draw(this.lines, eye, pf);
    // an over-the-shoulder's foreground figure: a clean, dark, soft silhouette with few lines
    const fg = f.shot.kind === 'ots' && !portrait ? f.shot.other : undefined;
    for (const [id, ch] of this.cast) ch.draw(this.lines, eye, id === fg ? { screenK: 0.3, features: false, dim: 0.32, scale: 1.3 } : { screenK: PEOPLE_BLUE, ambK: PEOPLE_WARM });
    this.lines.end();
    // ── grade: night, the screens' blue in the shadows, a warm flash as the lamp returns
    const G = cin.grade;
    cin.scene.background = new THREE.Color(0x010205);
    G.exposure = 1.02 + flare * 0.5;
    G.bloom = 0.36 + flare * 0.5;
    G.bloomRadius = 0.5;
    G.halation = 0.08 + flare * 0.2;
    G.vignette = 0.45;
    G.grain = 0.025;
    G.aberration = 0.35;
    G.contrast = 1.06;
    G.lift = [0.002, 0.003, 0.008];
    void sub;
  }
}

export function createLook(): Look {
  return new LumenLook();
}
