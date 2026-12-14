import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { Ticket, Terminal, Drum, Stamp, TICKET, ROWS, rowY, STUDIO_GLSL, defaultLights, DRUM_R } from '../../../heroes/lottery.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, easeOutBack, lerp, shake, hit, clamp01 } from '../../../kit/anim.ts';
import { HUD, mono } from '../../../hud.ts';
import { LABEL_SMALL } from './label-ink.ts';
import { verdict } from '../../../kit/verdict.ts';
import type { V1Times } from './v1-time.ts';
import { pf } from './v1-ice.ts';
import { ease5 } from './glide.ts';
import { SHARED, V1 } from '../copy.ts';

/**
 * PLATE II: the ticket.
 *   E  a ticket terminal prints UP: JACKPOT, then one number per sung word
 *      ("Buy · a · ticket · for · the · lottery"), then PLAYER: YOU.
 *   F  five numbers get circled in light, each tagged with the whim that
 *      picked it (the book: "whatever complicated theories or whims you use");
 *      on "wish" a star glints across the gloss.
 *   G  the drum: 69 balls, every one printed "?", tumbling. HARD CALL on "say".
 *   H  the ticket on the table; a rubber stamp slams WILL NOT WIN on "this".
 *      P(JACKPOT) = 1 in 292,201,338. EASY CALL.
 *
 * Words on screen (and on the ticket, the stamp and the balls): copy.ts (V1).
 * Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** shot H: the stamp hits this long before "this" (0 = on the word); it drops over the last STAMP_DROP, squashes for STAMP_SQUASH, is gone STAMP_GONE after */
const STAMP_SLAM_LEAD = 0;
/** where the WILL NOT WIN mark lands on the ticket's length (0 top .. 1 bottom): in the gap between the 23 and the 41, so the die's words aren't printed across one number (the 41 ran through NOT) */
const STAMP_ROW = 0.413;
const STAMP_DROP = 0.07;
const STAMP_SQUASH = 0.16;
const STAMP_GONE = 0.75;
/** shot H: the EASY CALL chip starts landing this long after the slam; the odds readout fades in over [from, to] after the slam */
const TICKET_CHIP_AFTER = 0.02;
const ODDS_IN: [number, number] = [0.05, 0.25];
/** shot H: after the slam the camera pushes in on the verdict over [from, to] after it, eased in and out, landing
 * before the cut to the ridge (mv-01: it used to snap off at full speed the frame it began, an expo push) */
const STAMP_PUSH: [number, number] = [0.05, 1.0];
/**
 * shot H (30.40-32.41), both aspects: the ticket lies on a counter and the stamp casts a soft contact shadow, so the two
 * objects sit in a place (they hung in navy with no surface: critic10 row 5, sweep 10 round 11). `&ecounter=0` on the
 * studio URL = before (the counter and the shadow are not drawn; the code path is the old one).
 *  - COUNTER: a dark walnut counter top under the ticket, lit by the ticket's own key (the studio lights of
 *    heroes/lottery.ts) in a soft pool round the ticket (`pool`, world units, a gaussian's sigma) that falls to black
 *    before the frame's edges; `base` its colour; `grain` how strongly the wood's streaks show; `gloss` its clear
 *    coat (it mirrors the studio as the lacquer table did); `edge` the brass-bound edge's x from the ticket's centre
 *    (world units; the strip is `brass` wide; beyond it the counter drops away into the dark of the room); `contact` how dark the
 *    paper's own contact shade is right at its edges, over `contactW` units
 *  - STAMP_SHADOW: the stamp's shadow on the ticket and counter, from the key light. At height h (units, the rubber's
 *    face above the paper) its edge blurs over `blur0 + blurK * h`, it darkens to `dark / (1 + fadeK * h)`, and it
 *    sits `lean * h` along the key's direction (1 = the key's true angle); `size` is the block's footprint
 */
const ECOUNTER = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('ecounter') === '0');
const COUNTER = { pool: 8.5, base: [0.032, 0.017, 0.009] as [number, number, number], grain: 0.8, gloss: 0.5, edge: 10.5, brass: 0.5, contact: 0.45, contactW: 0.35 };
const STAMP_SHADOW = { blur0: 0.12, blurK: 0.36, dark: 0.75, fadeK: 0.12, lean: 0.15, size: [6.2, 2.9] as [number, number] };
/**
 * shot E: the camera follows the printed paper through a smoothing window this wide (s), weighted by a raised
 * cosine over E_CAM_TAPS samples, so it glides up as the printer feeds each number in its quick step (mv-01,
 * 2026-10-23: it used to follow every 0.085 s step, so the whole frame jumped on each sung word)
 */
const E_CAM_WIN = 0.7;
const E_CAM_TAPS = 31;
/**
 * shot F: the printed ticket's tail feeds out of the slot from FEED_TAIL.after s after the shot's downbeat, over
 * FEED_TAIL.dur s on a smoothstep (it was 0.5 s on an ease-in-out cubic: the paper swung up at the lens at 89 px a
 * frame in 9:16, review-c 2026-10-26)
 */
const FEED_TAIL = { after: 0.5, dur: 1.0 };
/**
 * shot F: the camera's aim slides down the fed ticket from row 0.5 to row F_AIM_END (16:9 / 9:16) as it pushes in from
 * F_DIST[0] to F_DIST[1] (units from the ticket). 9:16 holds its aim (row 0.4) and barely pushes (17 -> 16.8; it slid
 * to row 3.5 and pushed to 15, like 16:9), so the fed ticket's top stops at ~0.18 of the tall frame and the read-along
 * sits in the blue above it (v1.ts F_LYRIC_P); before, the ticket rose through the whole frame and the line crossed its
 * numbers, PLAYER: YOU and the barcode (mv7-01, 2026-11-04)
 */
const F_AIM_END = { land: 3.5, port: 0.4 };
const F_DIST = { land: [13.5, 11.5], port: [17, 16.8] };
/** shot F: the NUMBER-PICKING METHOD label's baseline (HUD px, 16:9 / 9:16); 9:16 sits between the read-along (0.11)
 *  and the fed ticket's top-left corner (~345 px); at 360 it crossed the corner (mv7-01, 2026-11-04) */
const METHOD_Y = { land: 140, port: 290 };

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const DRUM_AT = V3(80, 0, 0);
const DESK_AT = V3(-80, 0, 0);
const SLOT = V3(0, 6.42, 0.4);
const CURL = 21;
export const WHIMS = V1.whims;

function tableMaterial() {
  const L = defaultLights();
  return new THREE.ShaderMaterial({
    uniforms: {
      uKeyDir: { value: L.keyDir.clone() },
      uKeyCol: { value: new THREE.Vector3(L.keyCol.r, L.keyCol.g, L.keyCol.b) },
      uRimDir: { value: L.rimDir.clone() },
      uRimCol: { value: new THREE.Vector3(L.rimCol.r, L.rimCol.g, L.rimCol.b) },
      uSeed: { value: 0 },
      uCenter: { value: V3(0, 0, 0) },
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uSeed; uniform vec3 uCenter;
      varying vec3 vW;
      ${NOISE}
      ${STUDIO_GLSL}
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        vec2 d = vW.xz - uCenter.xz;
        // black lacquer with fine engraved grain lines; a pool of key light; glossy studio reflections
        float f = (vW.x*0.8 + vW.z*0.6) * 4.0 + vnoise(vW*0.4)*2.0;
        float line = 1.0 - smoothstep(0.02, 0.06, abs(fract(f) - 0.5));
        float pool = exp(-dot(d, d) / 900.0);
        vec3 col = vec3(0.004, 0.0045, 0.006) * (0.4 + pool) + vec3(0.93, 0.89, 0.82) * 0.006 * line * pool;
        vec3 n = normalize(vec3(0.0, 1.0, 0.0) + 0.02*(vec3(hash13(vec3(gl_FragCoord.xy, uSeed)), 0.0, hash13(vec3(gl_FragCoord.yx, uSeed + 3.0))) - 0.5));
        float F = 0.04 + 0.96*pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
        col += studio(reflect(-v, n)) * F * 0.5 * (0.3 + 0.7*pool);
        float fog = 1.0 - exp(-length(cameraPosition - vW) * 0.012);
        col = mix(col, vec3(0.003, 0.004, 0.007), fog);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** shot H's counter under the ticket (COUNTER): dark walnut in a pool of the ticket's key, a brass-bound edge, the paper's contact shade */
function counterMaterial() {
  const L = defaultLights();
  return new THREE.ShaderMaterial({
    uniforms: {
      uKeyDir: { value: L.keyDir.clone() },
      uKeyCol: { value: new THREE.Vector3(L.keyCol.r, L.keyCol.g, L.keyCol.b) },
      uRimDir: { value: L.rimDir.clone() },
      uRimCol: { value: new THREE.Vector3(L.rimCol.r, L.rimCol.g, L.rimCol.b) },
      uC: { value: DESK_AT.clone() },
      uBase: { value: new THREE.Vector3(...COUNTER.base) },
      uPool: { value: COUNTER.pool },
      uGrain: { value: COUNTER.grain },
      uGloss: { value: COUNTER.gloss },
      uEdge: { value: COUNTER.edge },
      uBrass: { value: COUNTER.brass },
      uContact: { value: COUNTER.contact },
      uContactW: { value: COUNTER.contactW },
      uHalf: { value: new THREE.Vector2(TICKET.w / 2, TICKET.l / 2) },
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uC, uBase; uniform float uPool, uGrain, uGloss, uEdge, uBrass, uContact, uContactW; uniform vec2 uHalf;
      varying vec3 vW;
      ${NOISE}
      ${STUDIO_GLSL}
      void main(){
        vec2 d = vW.xz - uC.xz;
        // past the brass edge the counter drops away: only the dark of the room below
        if(d.x > uEdge + uBrass){ gl_FragColor = vec4(0.003, 0.004, 0.007, 1.0); return; }
        vec3 v = normalize(cameraPosition - vW);
        float pool = exp(-dot(d, d) / (2.0 * uPool * uPool));
        // walnut: soft streaks along the counter (tone, never lines, so it can't alias)
        float gr = vnoise(vec3(vW.x * 0.16, 0.5, vW.z * 2.6) + vnoise(vW * 0.3) * 1.6);
        vec3 base = uBase * mix(1.0, 0.6 + 0.8 * gr, uGrain);
        vec3 n = vec3(0.0, 1.0, 0.0);
        float gloss = uGloss;
        if(d.x > uEdge){
          // the brass edge: a rounded nosing that turns away toward the drop
          float a = (d.x - uEdge) / uBrass * 1.25;
          n = normalize(vec3(sin(a), cos(a), 0.0));
          base = vec3(0.16, 0.095, 0.028) * (0.85 + 0.3 * vnoise(vec3(vW.z * 1.5, 0.0, 3.0)));
          gloss = 0.9;
        }
        float dif = clamp(dot(n, uKeyDir), 0.0, 1.0);
        vec3 col = base * (uKeyCol * 0.17 * (0.12 + 0.88 * dif)) * pool + base * 0.012;
        // the paper's contact shade: darker right at the ticket's edges
        vec2 q = abs(d) - uHalf;
        float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        col *= 1.0 - uContact * (1.0 - smoothstep(0.0, uContactW, sd));
        float F = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
        col += studio(reflect(-v, n)) * F * gloss * (0.3 + 0.7 * pool);
        float fog = 1.0 - exp(-length(cameraPosition - vW) * 0.012);
        col = mix(col, vec3(0.003, 0.004, 0.007), fog);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** shot H's stamp shadow (STAMP_SHADOW): a soft rounded rectangle of shade, laid on the paper under the block */
function stampShadowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: new THREE.Vector2(STAMP_SHADOW.size[0] / 2, STAMP_SHADOW.size[1] / 2) }, uExt: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 0.1 }, uDark: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uHalf, uExt; uniform float uBlur, uDark;
      varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * uExt;
        float r = 0.28;
        vec2 q = abs(p) - (uHalf - r);
        float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        float a = uDark * (1.0 - smoothstep(-uBlur, uBlur, sd));
        gl_FragColor = vec4(0.0, 0.0, 0.0, a);
      }`,
    transparent: true,
    depthWrite: false,
  });
}

export class LotterySet {
  readonly group = new THREE.Group();
  readonly ticket = new Ticket(undefined, { ticket: V1.ticket, stamp: V1.stamp });
  readonly terminal = new Terminal();
  readonly drum = new Drum(undefined, V1.ballMark);
  readonly stamp = new Stamp(undefined, V1.stamp);
  readonly table: THREE.Mesh;
  readonly tableMat = tableMaterial();
  /** shot H (ECOUNTER): the counter under the ticket and the stamp's shadow; built only when the flag is on */
  readonly counter: THREE.Mesh | null = null;
  readonly stampShadow: THREE.Mesh | null = null;
  constructor() {
    this.table = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), this.tableMat);
    this.table.rotation.x = -Math.PI / 2;
    this.terminal.group.position.set(0, 3.0, 0);
    this.group.add(this.table, this.ticket.mesh, this.terminal.group, this.drum.group, this.stamp.group);
    if (ECOUNTER) {
      this.counter = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), counterMaterial());
      this.counter.rotation.x = -Math.PI / 2;
      this.counter.position.copy(DESK_AT).add(V3(0, 0.02, 0));
      this.counter.visible = false;
      this.stampShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), stampShadowMaterial());
      this.stampShadow.rotation.order = 'YXZ';
      this.stampShadow.renderOrder = 1;
      this.stampShadow.visible = false;
      this.group.add(this.counter, this.stampShadow);
    }
    this.drum.group.position.copy(DRUM_AT).add(V3(0, DRUM_R + 5.6, 0));
  }
}

/** emerged length of the ticket: header, then a jerk per sung word, then PLAYER: YOU, then the rest */
export function feedAt(t: number, T: V1Times) {
  const px = (y: number) => (y / TICKET.py) * TICKET.l;
  const keys: [number, number][] = [[T.db[4] + 0.02, 0], [T.db[4] + 0.2, px(ROWS.head + 34)]];
  T.ticketWords.forEach((wt, k) => keys.push([wt - 0.03, px(ROWS.num0 + ROWS.numH * (k + 1) + 14)]));
  keys.push([T.lotteryEnd - 0.1, px(ROWS.playerEnd + 16)]);
  keys.push([T.db[5] + FEED_TAIL.after, TICKET.l + 0.05]);
  let f = 0;
  for (let i = 0; i < keys.length; i++) {
    const [kt, kv] = keys[i];
    const prev = i ? keys[i - 1][1] : 0;
    const tail = i === keys.length - 1;
    const u = seg(t, kt, kt + (tail ? FEED_TAIL.dur : 0.085));
    if (t >= kt) f = lerp(prev, kv, tail ? smooth(u) : easeInOutCubic(u));
  }
  return f;
}

/** shot E's framing for the paper fed out by time tt: the aim point, the newest printed row, the camera distance */
function frameE(tk: Ticket, tt: number, T: V1Times, P: boolean) {
  const feed = feedAt(tt, T);
  const fe = Math.max(feed, 2.5);
  const mid = tk.feedPoint(0.5, (fe * 0.5) / TICKET.l, fe, CURL);
  const newest = tk.feedPoint(0.5, Math.max(0.02, (feed - 0.9) / TICKET.l), feed, CURL);
  return { tgt: mid.lerp(newest, 0.35), newest, dist: (P ? 15 : 10.5) + fe * (P ? 1.1 : 0.85) };
}
/** shot E's framing as the camera sees it: frameE averaged over E_CAM_WIN, so it glides as the paper steps */
function frameCamE(tk: Ticket, t: number, T: V1Times, P: boolean) {
  const tgt = V3(0, 0, 0);
  const newest = V3(0, 0, 0);
  let dist = 0;
  let wsum = 0;
  for (let i = 0; i < E_CAM_TAPS; i++) {
    const x = (i + 0.5) / E_CAM_TAPS;
    const w = Math.sin(Math.PI * x) ** 2;
    const f = frameE(tk, t + E_CAM_WIN * (x - 0.5), T, P);
    tgt.addScaledVector(f.tgt, w);
    newest.addScaledVector(f.newest, w);
    dist += w * f.dist;
    wsum += w;
  }
  return { tgt: tgt.divideScalar(wsum), newest: newest.divideScalar(wsum), dist: dist / wsum };
}

export function poseLottery(ctx: SectionCtx, sub: SubFrame, S: LotterySet, T: V1Times, shot: 'E' | 'F' | 'G' | 'H') {
  const t = sub.t;
  const cin = ctx.cin;
  const P = cin.portrait;
  const tk = S.ticket;
  S.tableMat.uniforms.uSeed.value = sub.k * 7.3 + t;
  const feedShots = shot === 'E' || shot === 'F';
  S.terminal.group.visible = feedShots;
  S.drum.group.visible = shot === 'G';
  S.stamp.group.visible = shot === 'H';
  if (S.counter) S.counter.visible = shot === 'H';
  if (S.stampShadow) S.stampShadow.visible = shot === 'H';
  tk.mesh.visible = shot !== 'G';
  let cam = V3(0, 0, 0);
  let tgt = V3(0, 0, 0);
  let fov = 30;
  let aperture = 0.08;
  let focus: number | undefined;
  let roll = 0;
  if (feedShots) {
    const feed = feedAt(t, T);
    const printing = T.ticketWords.some((w) => t > w - 0.05 && t < w + 0.12) || (t > T.db[4] && t < T.db[4] + 0.25) ? 1 : 0;
    S.terminal.setHead(0.3 + 1.6 * printing);
    tk.mesh.position.set(0, 0, 0);
    tk.slot.copy(SLOT);
    const circles = T.pickWords.map((w) => easeInOutCubic(seg(t, w - 0.02, w + 0.28)));
    const sheenU = seg(t, T.wish - 0.05, T.wish + 0.55);
    tk.update({
      mode: 'feed',
      feed,
      curl: CURL,
      time: t,
      circles: shot === 'F' ? circles : [0, 0, 0, 0, 0],
      circAmt: 1,
      sheen: shot === 'F' && sheenU > 0 && sheenU < 1 ? lerp(-0.1, 1.1, sheenU) : -1,
      sheenAmt: 0.5 * Math.sin(Math.PI * sheenU),
      stamp: 0,
    });
    tk.mesh.updateMatrixWorld();
    if (shot === 'E') {
      // low and close at the slot as the header rises, then lift with the paper (smoothly: feedCamAt)
      const u = seg(t, T.db[4], T.db[5]);
      const e = easeInOutCubic(u);
      const fr = frameCamE(tk, t, T, P);
      const newest = fr.newest;
      tgt = fr.tgt;
      cam = tgt.clone().add(V3(lerp(-3.2, -2.2, e), lerp(-1.2, 0.4, e), fr.dist));
      cam.add(shake(t, 0.015, 31));
      fov = pf(P, 30, 1.45);
      focus = cam.distanceTo(newest);
      aperture = 0.13;
      roll = -0.04;
    } else {
      // F: frontal on the column of numbers; a slow push; the glint on "wish" (ease5: an easeInOutCubic peaked at 33 px/frame)
      const u = seg(t, T.db[5], T.db[6]);
      const e = ease5(u);
      const cA = tk.feedPoint(0.5, rowY(0.5) / TICKET.py, TICKET.l, CURL);
      const cB = tk.feedPoint(0.5, rowY(P ? F_AIM_END.port : F_AIM_END.land) / TICKET.py, TICKET.l, CURL);
      const c = cA.clone().lerp(cB, e);
      const th = (TICKET.l - (rowY(2) / TICKET.py) * TICKET.l) / CURL;
      const n = V3(0, -Math.sin(th), Math.cos(th));
      const side = V3(1, 0, 0);
      const fd = P ? F_DIST.port : F_DIST.land;
      cam = c.clone().addScaledVector(n, lerp(fd[0], fd[1], e)).addScaledVector(side, lerp(-2.2, -1.2, e)).add(V3(0, 0.6, 0));
      tgt = c.clone().addScaledVector(side, P ? 0 : 1.2);
      fov = pf(P, 30, 1.45);
      focus = cam.distanceTo(c);
      aperture = 0.12;
      roll = 0.03;
      cam.add(shake(t, 0.015, 33));
    }
  } else if (shot === 'G') {
    S.drum.group.position.copy(DRUM_AT).add(V3(0, DRUM_R + 5.6, 0));
    S.drum.ballMat.uniforms.uFlash.value = 0;
    const c = S.drum.group.position;
    const u = seg(t, T.db[6], T.db[7]);
    const e = easeInOutCubic(u);
    const ang = lerp(-0.55, 0.15, e);
    const r = lerp(P ? 62 : 46, P ? 46 : 31, e);
    cam = c.clone().add(V3(Math.sin(ang) * r, lerp(4, 1.5, e), Math.cos(ang) * r));
    S.drum.pose(t, 1 + 0.4 * hit(t, T.balls, 0.4), 0.55, cam.clone().sub(c));
    tgt = c.clone().add(V3(P ? 0 : -3.5, lerp(1.0, -0.5, e), 0));
    fov = pf(P, 32, 1.4);
    focus = cam.distanceTo(c) - 2;
    aperture = 0.16;
    cam.add(shake(t, 0.03, 35));
  } else {
    // H: the ticket on the desk, the stamp
    tk.mesh.position.copy(DESK_AT).add(V3(0, 0.05, 0));
    tk.slot.set(0, 0, 0);
    const slam = T.this_ - STAMP_SLAM_LEAD;
    const jolt = hit(t, slam, 0.09);
    const stampUV = new THREE.Vector2(0.5, STAMP_ROW);
    const stampRot = -0.13;
    tk.update({ mode: 'flat', feed: TICKET.l, time: t, circles: [1, 1, 1, 1, 1], circAmt: lerp(0.5, 0.12, seg(t, slam - 0.02, slam + 0.1)), sheen: -1, stamp: t >= slam ? 1 : 0, stampUV, stampRot, jolt });
    tk.mesh.updateMatrixWorld();
    // the stamp: hovers in, rises (anticipation), slams, holds, lifts away
    const above = V3(0, 0, 0);
    const p0 = DESK_AT.clone().add(V3(0.0, 0.05, (STAMP_ROW - 0.5) * TICKET.l));
    let y: number;
    if (t < T.you2) y = lerp(26, 4.6, easeOutExpo(seg(t, T.db[7], T.tell2)));
    else if (t < slam - STAMP_DROP) y = lerp(4.6, 6.6, easeOutExpo(seg(t, T.you2, slam - 0.1)));
    else if (t < slam) y = lerp(6.6, 0.05, Math.pow(seg(t, slam - STAMP_DROP, slam), 2));
    else if (t < slam + STAMP_SQUASH) y = 0.05 - 0.08 * Math.sin(Math.PI * seg(t, slam, slam + STAMP_SQUASH));
    else y = lerp(0.05, 30, Math.pow(seg(t, slam + STAMP_SQUASH, slam + STAMP_GONE), 1.6));
    above.copy(p0).add(V3(0.25 * Math.sin(t * 2.0) * (t < slam ? 1 : 0), y, 0));
    S.stamp.group.position.copy(above);
    S.stamp.group.rotation.set(0.04 * Math.sin(t * 1.7) * (t < slam - 0.1 ? 1 : 0), -stampRot, 0.05 * Math.sin(t * 2.3) * (t < slam - 0.1 ? 1 : 0));
    const squash = t >= slam && t < slam + STAMP_SQUASH ? 1 - 0.06 * Math.sin(Math.PI * seg(t, slam, slam + STAMP_SQUASH)) : 1;
    S.stamp.group.scale.set(1, squash, 1);
    if (S.stampShadow) {
      // the stamp's shadow (STAMP_SHADOW): tight and dark at contact, wider, fainter and further along the key as it rises
      const h = Math.max(0, y - 0.02);
      const blur = STAMP_SHADOW.blur0 + STAMP_SHADOW.blurK * h;
      const key = defaultLights().keyDir;
      const off = STAMP_SHADOW.lean * h;
      const u = (S.stampShadow.material as THREE.ShaderMaterial).uniforms;
      const ext = V3(STAMP_SHADOW.size[0] + 4 * blur, STAMP_SHADOW.size[1] + 4 * blur, 1);
      u.uExt.value.set(ext.x, ext.y);
      u.uBlur.value = blur;
      u.uDark.value = STAMP_SHADOW.dark / (1 + STAMP_SHADOW.fadeK * h);
      S.stampShadow.scale.copy(ext);
      S.stampShadow.position.set(above.x - (key.x / key.y) * off, 0.1, above.z - (key.z / key.y) * off);
      S.stampShadow.rotation.set(-Math.PI / 2, -stampRot, 0);
    }
    const c = DESK_AT.clone().add(V3(0, 0, -0.6));
    const u = seg(t, T.db[7], T.t1);
    const e = easeInOutCubic(u);
    cam = c.clone().add(V3(lerp(-2.2, -1.4, e), lerp(P ? 36 : 29, P ? 31 : 24.5, e), lerp(P ? 17 : 15, P ? 13 : 11.5, e)));
    tgt = c.clone().add(V3(0, 0, -0.4));
    // after the slam: push in on the verdict
    const push = easeInOutCubic(seg(t, slam + STAMP_PUSH[0], slam + STAMP_PUSH[1]));
    const imprint = DESK_AT.clone().add(V3(0, 0, (0.44 - 0.5) * TICKET.l));
    cam.lerp(imprint.clone().add(V3(-1.0, P ? 21 : 15.5, P ? 9 : 7.5)), push * (P ? 0.55 : 0.85));
    tgt.lerp(imprint.clone().add(V3(P ? 0 : -2.2, 0, P ? -0.6 : 0.2)), push);
    // the slam's one dip, which settles (no random jolt: mv-01 2026-10-23)
    cam.add(shake(t, 0.01, 37));
    cam.y -= 0.35 * jolt;
    fov = pf(P, 34, 1.5);
    focus = cam.distanceTo(c);
    aperture = 0.14;
  }
  cin.shot(cam, tgt, { fov, focus, aperture, roll });
}

/** a four-point star glint (drawn into the emissive overlay so it blooms) */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.translate(x, y);
  for (const [w, len] of [[2.4, r], [1.4, r * 0.55]] as [number, number][]) {
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + (len < r ? Math.PI / 4 : 0);
      const g = c.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.strokeStyle = g;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      c.stroke();
    }
  }
  const rg = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.25);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rg;
  c.fillRect(-r * 0.25, -r * 0.25, r * 0.5, r * 0.5);
  c.restore();
}

export function hudLottery(ctx: SectionCtx, t: number, S: LotterySet, T: V1Times, shot: 'E' | 'F' | 'G' | 'H') {
  const cin = ctx.cin;
  const c = cin.hud;
  const g = cin.glow;
  const P = cin.portrait;
  const mx = 64;
  if (shot === 'E' || shot === 'F') {
    const tk = S.ticket;
    tk.mesh.updateMatrixWorld();
    if (shot === 'F') {
      // whims: a tag for each circled number
      T.pickWords.forEach((w, k) => {
        const a = seg(t, w + 0.15, w + 0.3) * (1 - seg(t, T.db[6] - 0.2, T.db[6]));
        if (a <= 0) return;
        const p = cin.project(tk.feedPoint(0.82, rowY(k) / TICKET.py, TICKET.l, CURL));
        mono(c, P ? 15 : 14, 500);
        const lx = Math.min(p.x + (P ? 40 : 70), cin.W - 64 - c.measureText(WHIMS[k]).width - 14);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = HUD.blue;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(p.x + 6, p.y);
        c.lineTo(lx, p.y);
        c.stroke();
        mono(c, P ? 15 : 14, 500);
        const tw = c.measureText(WHIMS[k]).width;
        c.fillStyle = HUD.blue;
        c.fillRect(lx, p.y - 12, tw + 14, 21);
        c.fillStyle = '#05070b';
        c.fillText(WHIMS[k], lx + 7, p.y + 4);
        c.restore();
      });
      const ma = seg(t, T.pickWords[0], T.pickWords[0] + 0.2) * (1 - seg(t, T.db[6] - 0.2, T.db[6]));
      c.save();
      c.globalAlpha = ma;
      mono(c, 12, 500);
      c.fillStyle = HUD.dim;
      c.fillText(V1.method.label, mx, P ? METHOD_Y.port : METHOD_Y.land);
      mono(c, 11, 400);
      c.fillStyle = LABEL_SMALL;
      c.fillText(V1.method.sub, mx, (P ? METHOD_Y.port : METHOD_Y.land) + 20);
      c.restore();
      // the wish: a star runs across the gloss
      const su = seg(t, T.wish - 0.02, T.wish + 0.5);
      if (su > 0 && su < 1) {
        const ty = lerp(0.18, 0.75, easeInOutCubic(su));
        const p = cin.project(tk.feedPoint(lerp(0.25, 0.7, su), ty, TICKET.l, CURL));
        const a = Math.sin(Math.PI * su);
        star(g, p.x, p.y, 120 * a + 20, a);
        star(c, p.x, p.y, 70 * a + 10, a * 0.9);
      }
    }
    // title
    const a = seg(t, T.db[4] + 0.05, T.db[4] + 0.3) * (1 - seg(t, T.db[5] + 1.6, T.db[5] + 1.9));
    plate(c, mx, P ? 120 : 76, V1.plateII.num, V1.plateII.title, a);
  } else if (shot === 'G') {
    const a = seg(t, T.db[6] + 0.1, T.db[6] + 0.35);
    c.save();
    c.globalAlpha = a * (1 - seg(t, T.db[7] - 0.15, T.db[7]));
    mono(c, 12, 500);
    c.fillStyle = HUD.dim;
    c.fillText(V1.draw.label, mx, P ? 150 : 76);
    c.font = `300 ${P ? 46 : 52}px "Martian Mono"`;
    c.fillStyle = HUD.bone;
    c.fillText(V1.draw.big, mx - 2, P ? 205 : 132);
    mono(c, 12, 400);
    c.fillStyle = LABEL_SMALL;
    c.fillText(V1.draw.sub, mx, P ? 232 : 160);
    c.restore();
    // (no BALL #nn · ? tags on the flying balls: each ball already shows its "?"; label review, 2026-10-29)
    verdict(cin, P ? cin.W / 2 : mx + 10, P ? 330 : 240, 'hard', t, T.say, { label: SHARED.chip.hard, sub: V1.drawChip, align: P ? 'center' : 'left', scale: P ? 1.3 : 1.25, out: T.db[7] - 0.12 });
  } else {
    // H: the odds and the verdict
    const slam = T.this_ - STAMP_SLAM_LEAD;
    const a = seg(t, slam + ODDS_IN[0], slam + ODDS_IN[1]);
    const x = P ? cin.W / 2 : mx;
    const al: CanvasTextAlign = P ? 'center' : 'left';
    c.save();
    c.globalAlpha = a;
    c.textAlign = al;
    mono(c, 13, 500);
    c.fillStyle = HUD.dim;
    c.fillText(V1.odds.label, x, P ? 160 : 92);
    c.font = `300 ${P ? 50 : 58}px "Martian Mono"`;
    c.fillStyle = HUD.bone;
    c.fillText(V1.odds.value, x - (P ? 0 : 3), P ? 220 : 156);
    mono(c, 11, 400);
    c.fillStyle = LABEL_SMALL;
    c.fillText(V1.odds.pct, x, P ? 248 : 184);
    c.restore();
    verdict(cin, P ? cin.W / 2 : cin.W - 74, P ? 330 : 120, 'easy', t, slam + TICKET_CHIP_AFTER, { label: SHARED.chip.easy, sub: V1.ticketChip, align: P ? 'center' : 'right', scale: P ? 1.3 : 1.25 });
  }
}

/** the plate title, like an engraved caption under an illustration */
export function plate(c: CanvasRenderingContext2D, x: number, y: number, num: string, title: string, a: number) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  mono(c, 13, 500);
  const w = c.measureText(num).width + 16;
  c.fillStyle = HUD.bone;
  c.fillRect(x, y - 12, w, 20);
  c.fillStyle = '#05070b';
  c.fillText(num, x + 8, y + 3);
  c.fillStyle = HUD.bone;
  mono(c, 13, 500);
  c.fillText(title, x + w + 12, y + 3);
  c.strokeStyle = HUD.faint;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x, y + 18);
  c.lineTo(x + w + 12 + c.measureText(title).width, y + 18);
  c.stroke();
  c.restore();
}

export { clamp01, smooth, easeOutBack };
