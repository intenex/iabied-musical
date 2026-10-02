import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01, lerp, shake, hit, easeInOutCubic, easeOutExpo } from '../../../kit/anim.ts';
import { springStep, wobble } from '../../../kit/motion.ts';
import { callout, HUD } from '../../../hud.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { FloorRow, plaqueTimes } from '../../../heroes/qz-plaques.ts';
import { VOICES } from '../look.ts';
import { V2 } from '../copy.ts';
import { QZ } from '../palette.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { Computer, PART_IDS, type PartId } from './v2-computer.ts';
import { RadioRings, PhoneStand } from './v2-radio.ts';
import { qzcEnv, plateFonts } from './v2-props.ts';
import { caption, chip, checkFlash } from './v2-hud.ts';
import { StandinSet, StandinPuppet } from './v2-standin.ts';

/**
 * VERSE 2 · ≈54.9 → ≈75.1 · QUESTION TWO: THE GUTTED COMPUTER (builder C).
 * Storyboard: docs/storyboard-09.md (V2). Book: Ch. 6, the quiz show's second
 * question: rip out the Wi-Fi antenna and chip, the speakers, the hard drives
 * (they can be spun to make noise) and the microphones (they can be run in
 * reverse as speakers); can the mind inside still talk to the outside? Yes:
 * reading the right memory cells at the right frequencies sends radio that
 * NEARBY phones pick up (GSMem, 2015).
 *
 * Shots (chosen by the frame's time, so no frame blends two shots):
 *   A  start → "Rip"        "Question two!": the hostess at her lectern with card 2; the tote
 *                            board flips QUESTION 2; the plinth rises out of its trap with the
 *                            computer under the glass dome
 *   B  "Rip" → "Can"        "Rip out the wifi, mics, the speakers, every drive": the dome lifts
 *                            away; on each word a part springs out of the open case (a coil
 *                            spring pops out of its empty socket and keeps boinging), arcs into
 *                            the chrome wire bin REMOVED and its brass tag drops onto the rail:
 *                            WI-FI · MICROPHONES (can be run backwards as speakers) · SPEAKERS ·
 *                            DRIVES (can be spun to make noise)
 *   C  "Can" → "Not"        "Can the mind inside still get a message out?": into the case: the
 *                            AI's MIND lights Cherenkov blue in the chips and pulses out along
 *                            the traces; a little HELLO? flies to each empty socket (the springs
 *                            still boinging there) and bonks: no way out
 *   D1 "Not" → "It's"       SKEPTIC "Not a peep!": close on him, arms crossed
 *   D2 "It's" → "Ding"      "It's sealed up tight!": the side panel slams on (on "sealed"), the
 *                            SEALED band wraps round, the dome drops back on "tight"
 *   E  "Ding" → "Work"      "Ding ding!": the hostess, the gold ✓ verdict flash and a bell flash
 *   F1 "Work" → "they"      "Work the memory chips just right,": X-RAY VIEW: the shut panel turns to
 *                            smoked glass; the memory chips light in rhythm on the beat
 *   F2 "they" → plaque fall "they hum a radio song!": rings of radio ripple out of the sealed case to
 *                            the phone on its stand nearby (they fade out within a couple of metres:
 *                            NEARBY phones); its screen finds a signal and HELLO types in; caption
 *   G  plaque fall → "Ooooh" CHOIR "Humans did that too!": low across the apron, plaque 2 drops and
 *                            slams (builder E's FloorRow lands it on "Humans"): REAL RESEARCHERS
 *                            DID THIS · 2015; on "too" SO A SUPERINTELLIGENCE COULD DO IT TOO
 *   H  "Ooooh" → end        "Ooooh!": from behind the audience: the OOOH! sign lights over the
 *                            stage, the sealed computer, the phone still saying HELLO
 * Words: copy.ts V2. Word times: v2-time.ts. Exhibit: v2-computer.ts, v2-radio.ts.
 * Set and cast: STAND-INS (v2-standin.ts) until heroes/qz-studio.ts and qz-puppets.ts land.
 * Edit map: ../EDIT.md (C · V2 + V3).
 */

// ---------------------------------------------------------------- tweakables
/** where things stand on the stage (world, metres; the plinth is at the origin) */
const LAYOUT = {
  plinth: new THREE.Vector3(0, 0, 0),
  bin: new THREE.Vector3(0.82, 0, 0.32),
  binYaw: -0.32,
  phone: new THREE.Vector3(-1.25, 0, 0.75),
  phoneYaw: 0.55,
  hostess: new THREE.Vector3(-2.3, 0, 0.6),
  skeptic: new THREE.Vector3(2.4, 0, 0.7),
  floorRow: new THREE.Vector3(0, 0, 2.4),
};
/** A: the plinth rises from this long after the section starts, for RISE_DUR s */
const RISE_LEAD = 0.2;
const RISE_DUR = 1.25;
/** B: the dome lifts away this long before "Rip" */
const DOME_LEAD = 0.25;
/** B: the turntable's turn (rad) through the ejections (0 = open side square to the audience) */
const TURN_B = 0.32;
/** C: when the mind lights (s before "mind") and the HELLO? path */
const MIND_LEAD = 0.25;
/** D2: the panel slam lands exactly on "sealed" (it flies in for SLAM_DUR); the band wraps from "up" */
const SLAM_DUR = 0.22;
const BAND_DUR = 0.55;
/** D2: the dome drops back on "tight" */
const DOME_DROP = 0.3;
/** F1: the x-ray view comes up over this long from "Work" */
const XRAY_IN = 0.35;
/** F2: the cut to the apron this long before plaque 2 lands (so we see it fall) */
const G_LEAD = 0.42;
/** H: the OOOH! sign bangs on this long after "Ooooh" starts */
const OOOH_LAG = 0.0;
/** cameras (landscape / portrait): position, target, fov */
const CAM = {
  A0: { l: { pos: new THREE.Vector3(-0.6, 1.55, 5.6), tgt: new THREE.Vector3(-0.9, 1.25, 0), fov: 34 }, p: { pos: new THREE.Vector3(-0.9, 1.6, 6.6), tgt: new THREE.Vector3(-1.0, 1.35, 0), fov: 50 } },
  A1: { l: { pos: new THREE.Vector3(-0.35, 1.5, 4.7), tgt: new THREE.Vector3(-0.8, 1.2, 0), fov: 34 }, p: { pos: new THREE.Vector3(-0.7, 1.55, 5.7), tgt: new THREE.Vector3(-0.9, 1.3, 0), fov: 50 } },
  B0: { l: { pos: new THREE.Vector3(0.3, 1.32, 1.6), tgt: new THREE.Vector3(0.28, 1.05, 0.05), fov: 36 }, p: { pos: new THREE.Vector3(0.28, 1.38, 2.25), tgt: new THREE.Vector3(0.3, 1.0, 0.1), fov: 48 } },
  B1: { l: { pos: new THREE.Vector3(0.62, 1.3, 1.85), tgt: new THREE.Vector3(0.42, 0.98, 0.12), fov: 36 }, p: { pos: new THREE.Vector3(0.5, 1.36, 2.5), tgt: new THREE.Vector3(0.42, 0.96, 0.15), fov: 48 } },
  C0: { l: { pos: new THREE.Vector3(0.16, 1.3, 0.78), tgt: new THREE.Vector3(-0.02, 1.2, -0.05), fov: 36 }, p: { pos: new THREE.Vector3(0.12, 1.32, 0.95), tgt: new THREE.Vector3(-0.02, 1.2, -0.05), fov: 48 } },
  C1: { l: { pos: new THREE.Vector3(0.1, 1.27, 0.56), tgt: new THREE.Vector3(-0.03, 1.19, -0.06), fov: 36 }, p: { pos: new THREE.Vector3(0.08, 1.28, 0.7), tgt: new THREE.Vector3(-0.03, 1.19, -0.06), fov: 48 } },
  D1: { l: { pos: new THREE.Vector3(1.75, 1.5, 2.6), tgt: new THREE.Vector3(2.35, 1.38, 0.7), fov: 30 }, p: { pos: new THREE.Vector3(1.85, 1.5, 3.0), tgt: new THREE.Vector3(2.35, 1.3, 0.7), fov: 44 } },
  D2: { l: { pos: new THREE.Vector3(0.55, 1.42, 1.5), tgt: new THREE.Vector3(0.0, 1.16, 0.0), fov: 36 }, p: { pos: new THREE.Vector3(0.55, 1.45, 1.95), tgt: new THREE.Vector3(0.0, 1.18, 0.0), fov: 50 } },
  E: { l: { pos: new THREE.Vector3(-1.55, 1.6, 2.4), tgt: new THREE.Vector3(-2.25, 1.45, 0.6), fov: 32 }, p: { pos: new THREE.Vector3(-1.6, 1.6, 2.8), tgt: new THREE.Vector3(-2.25, 1.4, 0.6), fov: 46 } },
  F1: { l: { pos: new THREE.Vector3(0.18, 1.22, 0.72), tgt: new THREE.Vector3(0.0, 1.19, -0.02), fov: 34 }, p: { pos: new THREE.Vector3(0.15, 1.24, 0.9), tgt: new THREE.Vector3(0.0, 1.18, -0.02), fov: 46 } },
  F2: { l: { pos: new THREE.Vector3(-0.35, 1.45, 3.0), tgt: new THREE.Vector3(-0.6, 1.05, 0.3), fov: 36 }, p: { pos: new THREE.Vector3(-0.5, 1.5, 3.7), tgt: new THREE.Vector3(-0.6, 1.05, 0.3), fov: 50 } },
  G: { l: { pos: new THREE.Vector3(-0.2, 0.42, 4.6), tgt: new THREE.Vector3(-1.42, 0.45, 2.4), fov: 32 }, p: { pos: new THREE.Vector3(-0.6, 0.5, 5.2), tgt: new THREE.Vector3(-1.42, 0.5, 2.4), fov: 44 } },
  H: { l: { pos: new THREE.Vector3(0.2, 1.25, 7.8), tgt: new THREE.Vector3(0, 1.7, 0), fov: 34 }, p: { pos: new THREE.Vector3(0.1, 1.3, 9.0), tgt: new THREE.Vector3(0, 1.8, 0), fov: 50 } },
};
const APERTURE = { wide: 0.02, close: 0.006 };
const GRADE = { exposure: 1.05, bloom: 0.42, halation: 0.22, vignette: 0.42, contrast: 1.08, saturation: 1.02 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D1' | 'D2' | 'E' | 'F1' | 'F2' | 'G' | 'H';
interface State {
  T: V2Times;
  pc: Computer;
  rings: RadioRings;
  phone: PhoneStand;
  set: StandinSet;
  hostess: StandinPuppet;
  skeptic: StandinPuppet;
  row: FloorRow;
  plaqueT: number;
  hello: Text3D;
  emits: number[];
  key: THREE.SpotLight;
  rim: THREE.SpotLight;
  phoneKey: THREE.SpotLight;
  fill: THREE.HemisphereLight;
  shotNow: Shot;
}
const ST = new WeakMap<SectionCtx, State>();

function shotAt(S: State, t: number): Shot {
  const T = S.T;
  if (t < T.rip - 0.12) return 'A';
  if (t < T.can - 0.12) return 'B';
  if (t < T.not - 0.1) return 'C';
  if (t < T.its - 0.08) return 'D1';
  if (t < T.ding1 - 0.1) return 'D2';
  if (t < T.work - 0.1) return 'E';
  if (t < T.they - 0.1) return 'F1';
  if (t < S.plaqueT - G_LEAD) return 'F2';
  if (t < T.ooh - 0.1) return 'G';
  return 'H';
}

const camOf = (k: keyof typeof CAM, P: boolean) => (P ? CAM[k].p : CAM[k].l);
function camLerp(a: keyof typeof CAM, b: keyof typeof CAM, u: number, P: boolean) {
  const A = camOf(a, P);
  const B = camOf(b, P);
  const e = easeInOutCubic(clamp01(u));
  return { pos: A.pos.clone().lerp(B.pos, e), tgt: A.tgt.clone().lerp(B.tgt, e), fov: lerp(A.fov, B.fov, e) };
}

/** the HELLO? flight inside the case (caseRoot-local keys; the bonks land on the dead ends) */
function helloPath(S: State, t: number) {
  const T = S.T;
  const keys: [number, string][] = [
    [T.mind, 'cpu'],
    [T.inside + 0.12, 'wifiSlot'],
    [T.still + 0.3, 'hddSlot'],
    [T.message + 0.15, 'spkSlot'],
    [T.out + 0.1, 'micSlot'],
  ];
  const pts = keys.map(([, a]) => S.pc.anchorWorld(a));
  let i = 0;
  while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
  if (i >= keys.length - 1) return { p: pts[pts.length - 1], bonk: hit(t, keys[keys.length - 1][0], 0.12), seg: keys.length - 1 };
  const u = seg(t, keys[i][0], keys[i + 1][0]);
  const e = easeInOutCubic(u);
  const p = pts[i].clone().lerp(pts[i + 1], e);
  p.y += Math.sin(u * Math.PI) * 0.03;
  let bonk = 0;
  for (let k = 1; k < keys.length; k++) bonk = Math.max(bonk, hit(t, keys[k][0], 0.12));
  return { p, bonk, seg: i };
}

/** the memory chips' rhythm: lit on the beat in a travelling pattern (0..1 per chip) */
function chipRhythm(ctx: SectionCtx, S: State, t: number, i: number) {
  const T = S.T;
  if (t < T.work - 0.05) return 0;
  const beat = ctx.clock.map.timeToBeat(t);
  const b = Math.floor(beat * 2);
  const fr = beat * 2 - b;
  const stick = i >> 3;
  const k = i & 7;
  const on = (k + stick * 3 + b * 5) % 8 < 3 ? 1 : 0;
  return on * Math.exp(-fr * 2.2) * clamp01((t - T.work + 0.05) / 0.2);
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    const env = qzcEnv(cin.renderer);
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const T = v2Times(ctx);
    await plateFonts();
    const set = new StandinSet(env);
    ctx.group.add(set.group);
    const pc = new Computer(env, { eject: { wifi: T.wifi, mic: T.mics, spk: T.speakers, hdd1: T.every, hdd2: T.drive } });
    await pc.ready;
    pc.caseRoot.position.y = 0.045;
    set.anchor.add(pc.caseRoot);
    ctx.group.add(pc.binRoot, pc.partsRoot);
    if (pc.exhibit) {
      pc.exhibit.position.set(0, 0.05, STANDIN_PLATE_Z);
      pc.exhibit.rotation.x = -0.35;
      set.anchor.add(pc.exhibit);
    }
    const rings = new RadioRings({ reach: 1.9, speed: 1.5, lat: 7 });
    ctx.group.add(rings.mesh);
    const phone = new PhoneStand(env);
    phone.buildTag();
    ctx.group.add(phone.group);
    const hostess = new StandinPuppet('hostess', env);
    const skeptic = new StandinPuppet('skeptic', env);
    ctx.group.add(hostess.group, skeptic.group);
    const row = await FloorRow.create(cin, ctx.clock);
    ctx.group.add(row.group);
    const plaqueT = plaqueTimes(ctx.clock)[1];
    const hello = text3d(V2.hello, { font: 'monoMed', size: 0.024, color: QZ.cherenkovHot, intensity: 3.2 });
    ctx.group.add(hello);
    // the radio shells: one per half beat from "hum" until the cut to the apron
    const emits: number[] = [];
    {
      const b0 = Math.ceil(ctx.clock.map.timeToBeat(T.hum - 0.02) * 2) / 2;
      for (let b = b0; ; b += 0.5) {
        const tt = ctx.clock.map.beatToTime(b);
        if (tt > plaqueT + 6) break;
        emits.push(tt);
      }
    }
    // exhibit lights: a cool white key from above-front, a warm tungsten rim from behind, a soft
    // fill, a small key on the phone
    const key = new THREE.SpotLight(0xeef3ff, 60, 9, 0.38, 0.75, 1.6);
    key.position.set(1.4, 4.2, 2.6);
    key.target.position.set(0.2, 0.9, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 9;
    const rim = new THREE.SpotLight(0xffc98a, 45, 10, 0.45, 0.8, 1.6);
    rim.position.set(-2.4, 3.6, -3.0);
    rim.target.position.set(0, 1.0, 0);
    const phoneKey = new THREE.SpotLight(0xdfe8ff, 14, 5, 0.3, 0.8, 1.6);
    phoneKey.position.set(-0.6, 3.0, 2.2);
    phoneKey.target.position.copy(LAYOUT.phone).add(new THREE.Vector3(0, 1.0, 0));
    const fill = new THREE.HemisphereLight(0x2a3040, 0x07080a, 0.35);
    ctx.group.add(key, key.target, rim, rim.target, phoneKey, phoneKey.target, fill);
    ST.set(ctx, { T, pc, rings, phone, set, hostess, skeptic, row, plaqueT, hello, emits, key, rim, phoneKey, fill, shotNow: 'A' });
  },

  prepare(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    S.set.board(t < T.question - 0.3 ? '' : V2.question);
    // the phone's screen: asleep, then a signal found on "hum", HELLO typing in on "radio song"
    const awake = clamp01((t - T.hum + 0.1) / 0.25);
    const bars = t < T.hum ? 0 : Math.min(4, 1 + Math.floor((t - T.hum) / 0.12));
    const msg = V2.phoneMsg;
    const n = t < T.radio ? 0 : Math.min(msg.length, 1 + Math.floor(((t - T.radio) / Math.max(0.3, T.songEnd - T.radio)) * msg.length));
    S.phone.screen({ bars, head: awake > 0 ? V2.phoneHead : '', msg: msg.slice(0, n), glow: awake, ping: t > T.hum ? ((t - T.hum) * 0.9) % 1 : 0 });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const { T, pc, set } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(S, sub.frameT);
    S.shotNow = shot;
    cin.scene.background = new THREE.Color(QZ.black);

    // ---- the set (stand-in) and the plinth
    const rise = smooth(seg(t, T.t0 + RISE_LEAD, T.t0 + RISE_LEAD + RISE_DUR));
    const domeUp = smooth(seg(t, T.rip - DOME_LEAD - 0.35, T.rip - DOME_LEAD + 0.2));
    const domeDown = smooth(seg(t, T.tight - DOME_DROP, T.tight));
    const turn = lerp(-0.25, TURN_B, smooth(seg(t, T.t0, T.rip))) + (t > T.its ? lerp(0, -0.32, smooth(seg(t, T.its, T.work))) : 0);
    set.plinth(rise, turn, domeUp * (1 - domeDown));
    set.signs(t >= T.ooh + OOOH_LAG ? 0.5 + 0.5 * hit(t, T.ooh + OOOH_LAG, 0.5) + 0.1 * Math.sin(t * 20) : 0.03, 0);
    S.hostess.update(t, { pos: LAYOUT.hostess, yaw: 0.7 });
    S.skeptic.update(t, { pos: LAYOUT.skeptic, yaw: -0.7 });
    pc.binRoot.position.copy(LAYOUT.bin);
    pc.binRoot.rotation.y = LAYOUT.binYaw;
    S.phone.group.position.copy(LAYOUT.phone);
    S.phone.group.rotation.y = LAYOUT.phoneYaw;
    const rowState = S.row;
    rowState.place({ pos: LAYOUT.floorRow });
    const { kick } = rowState.update(t);

    // ---- the exhibit
    const mind = clamp01((t - (T.mind - MIND_LEAD)) / 0.3);
    const tSlam = T.sealed;
    let panel = 0;
    if (t > tSlam - SLAM_DUR) {
      const u = seg(t, tSlam - SLAM_DUR, tSlam);
      panel = u * u;
      if (t > tSlam) panel = 1 + Math.max(0, wobble(t, tSlam, 9, 0.06)) * 0.6;
    }
    const seal = smooth(seg(t, T.up - 0.05, T.up - 0.05 + BAND_DUR));
    const xray = smooth(seg(t, T.work - 0.1, T.work - 0.1 + XRAY_IN)) * (1 - smooth(seg(t, S.plaqueT - G_LEAD - 0.01, S.plaqueT - G_LEAD)));
    pc.update({ t, mind: mind * (shot === 'F1' || shot === 'F2' ? 1.15 : 1), panel, seal, xray: shot === 'F1' || shot === 'F2' ? xray : 0, chip: (i) => chipRhythm(ctx, S, t, i) + (S.emits.some((e) => t >= e && t < e + 0.12) ? 0.6 : 0) });

    // ---- HELLO? inside the case (shot C only)
    const showHello = shot === 'C' && t > T.mind - 0.05;
    S.hello.visible = showHello;
    if (showHello) {
      const h = helloPath(S, t);
      S.hello.position.copy(h.p);
      S.hello.quaternion.copy(cin.camera.quaternion);
      const sq = h.bonk;
      S.hello.scale.set(1 + sq * 0.35, 1 - sq * 0.3, 1);
    }

    // ---- radio rings from the case (from "hum")
    const centre = pc.anchorWorld('chips');
    S.rings.update(t, centre, S.emits.filter((e) => e >= T.hum - 0.01), shot === 'F2' || shot === 'G' || shot === 'H' ? 1 : 0);

    // ---- lights
    S.key.intensity = 60;
    S.rim.intensity = 45;
    S.fill.intensity = shot === 'C' || shot === 'F1' ? 0.12 : 0.35;

    // ---- camera
    let c: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
    let ap = APERTURE.wide;
    let focus: number | undefined;
    switch (shot) {
      case 'A':
        c = camLerp('A0', 'A1', seg(t, T.t0, T.rip), P);
        break;
      case 'B':
        c = camLerp('B0', 'B1', seg(t, T.rip - 0.1, T.drive + 0.6), P);
        ap = APERTURE.close;
        break;
      case 'C': {
        c = camLerp('C0', 'C1', seg(t, T.can - 0.12, T.not), P);
        ap = APERTURE.close * 0.6;
        focus = c.pos.distanceTo(pc.anchorWorld('cpu'));
        break;
      }
      case 'D1':
        c = camLerp('D1', 'D1', 0, P);
        c.pos.x -= seg(t, T.not - 0.1, T.its) * 0.12;
        break;
      case 'D2':
        c = camLerp('D2', 'D2', 0, P);
        c.pos.lerp(pc.anchorWorld('caseCentre'), seg(t, T.its, T.ding1) * 0.12);
        ap = APERTURE.close;
        break;
      case 'E':
        c = camLerp('E', 'E', 0, P);
        c.pos.lerp(S.hostess.anchor('head'), seg(t, T.ding1 - 0.1, T.work) * 0.1);
        break;
      case 'F1':
        c = camLerp('F1', 'F1', 0, P);
        c.pos.x -= seg(t, T.work, T.they) * 0.06;
        ap = APERTURE.close * 0.6;
        focus = c.pos.distanceTo(pc.anchorWorld('chips'));
        break;
      case 'F2':
        c = camLerp('F2', 'F2', 0, P);
        c.pos.z += seg(t, T.they, S.plaqueT) * 0.3;
        break;
      case 'G':
        c = camLerp('G', 'G', 0, P);
        c.pos.x += seg(t, S.plaqueT - G_LEAD, T.ooh) * 0.25;
        focus = c.pos.distanceTo(S.row.anchor(1));
        break;
      default:
        c = camLerp('H', 'H', 0, P);
        c.pos.y += seg(t, T.ooh - 0.1, T.t1) * 0.35;
        c.pos.z -= seg(t, T.ooh - 0.1, T.t1) * 0.6;
    }
    // camera kicks: each part's pop (B), the slam (D2), the plaque (G)
    let k = 0;
    if (shot === 'B') for (const id of PART_IDS) k = Math.max(k, hit(t, pc.landT(id), 0.08) * 0.004 + hit(t, (T as any)[id === 'wifi' ? 'wifi' : id === 'mic' ? 'mics' : id === 'spk' ? 'speakers' : id === 'hdd1' ? 'every' : 'drive'] + 0.07, 0.06) * 0.004);
    if (shot === 'D2') k = Math.max(k, hit(t, tSlam, 0.1) * 0.02);
    if (shot === 'G') k = Math.max(k, kick * 0.03);
    const sh = shake(t * 2.2, 0.0035 + k, 7);
    c.pos.add(sh);
    cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: ap, focus });

    // ---- grade
    Object.assign(cin.grade, GRADE);
    if (shot === 'C' || shot === 'F1') {
      cin.grade.exposure = 1.0;
      cin.grade.bloom = 0.55;
    }
    if (shot === 'E') {
      const f = hit(t, T.ding1, 0.1) + hit(t, T.ding2, 0.1) * 0.8;
      cin.grade.flash = Math.min(0.6, f * 0.5);
      cin.grade.flashColor = [1.0, 0.85, 0.5];
    }
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const { T, pc } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(S, t);
    // C: the mind's callout
    if (shot === 'C') {
      const a = clamp01((t - T.mind) / 0.25) * (1 - seg(t, T.not - 0.3, T.not - 0.1));
      const p = cin.project(pc.anchorWorld('cpu'));
      if (p.visible) callout(cin.hud, p.x, p.y, 34, p.x + (P ? -140 : -260), p.y - (P ? 260 : 170), V2.mind, '', a, HUD.blue, 1.7);
    }
    // E: the verdict flash (STAND-IN for builder B's)
    if (shot === 'E') {
      checkFlash(cin, t, T.ding1);
      checkFlash(cin, t, T.ding2);
    }
    // F1: the instrument chip
    if (shot === 'F1') {
      const a = clamp01((t - T.work) / 0.2);
      chip(cin, V2.xray, cin.W - 64 - 120, 64 + 30, { id: 'quiz/v2/xray', a, color: QZ.phosphor });
      const p = cin.project(pc.anchorWorld('chips'));
      if (p.visible) callout(cin.hud, p.x, p.y, 40, p.x + (P ? 120 : 260), p.y + (P ? 300 : 150), V2.memory, '', clamp01((t - T.memory) / 0.2), HUD.blue, 1.7);
    }
    // F2: the caption
    if (shot === 'F2') {
      const a = clamp01((t - T.hum) / 0.25);
      caption(cin, V2.caption, { id: 'quiz/v2/caption', y: P ? 0.2 : 0.16, a, sub: V2.nearby, glow: 1 });
    }
    // G / H: who did it, and what it means for AI
    if (shot === 'G') {
      const a = clamp01((t - S.plaqueT - 0.1) / 0.25);
      caption(cin, V2.researchers, { id: 'quiz/v2/researchers', y: P ? 0.2 : 0.16, a });
    }
    if (shot === 'H' || (shot === 'G' && t > T.too)) {
      const a = clamp01((t - T.too) / 0.25);
      caption(cin, V2.ai, { id: 'quiz/v2/ai', y: shot === 'H' ? (P ? 0.36 : 0.3) : P ? 0.2 : 0.16, a, glow: 1 });
    }
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const shot = S ? shotAt(S, t) : 'A';
    const P = ctx.cin.portrait;
    const place: LyricLook['place'] = shot === 'B' ? (P ? 0.12 : 'high') : shot === 'G' || shot === 'H' ? (P ? 0.78 : 'low') : P ? 0.84 : 'low';
    return { ...VOICES, place };
  },
};

/** the exhibit plate's distance out from the turntable centre (stand-in plinth) */
const STANDIN_PLATE_Z = 0.36;

export default section;
