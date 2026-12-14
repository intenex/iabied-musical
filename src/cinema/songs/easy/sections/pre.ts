import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import {
  buildWatershed,
  terrainMaterial,
  terrainMesh,
  ribbonGeometry,
  ribbonMaterial,
  seaMaterial,
  seaMesh,
  WsSky,
  fogUniforms,
  SEA_C,
  hash1,
  type Watershed,
  type FogU,
  type Polyline,
} from '../../../heroes/terrain.ts';
import { text3d, whenSynced, type Text3D } from '../../../kit/text3d.ts';
import { verdict } from '../../../kit/verdict.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { Dust } from '../../../dust.ts';
import { Wisps } from './pre-wisps.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, hit, shake, lerp } from '../../../kit/anim.ts';
import { FoldPaper, paperTexture, stampTexture } from './pre-map.ts';
import { glide } from './glide.ts';
import { PRE, SHARED } from '../copy.ts';

/**
 * PRE-CHORUS: THE WATERSHED (pre1 by day, pre2 the same land by night).
 *
 * Book (Intro): "we can't calculate which exact path gets taken, but we know
 * where almost all paths lead." One engraved range, thousands of rivulets
 * that all run downhill into one sea.
 *  - "I can't see the path": low on a ridge inside a cloud; one drop strikes
 *    the divide and splits; its streams vanish into the fog.  HARD CALL.
 *  - "But I know where the paths all go": crane up out of the cloud; the
 *    whole range, every rivulet threading to the sea, which flares.  EASY CALL.
 *  - "You don't need a map": a folded route map tumbles past and is gone.
 *  - "When every road runs downhill, you know": dive down a river into the
 *    sea's light; whiteout into the chorus.
 * pre2: the routes are labelled (JUST MAKE IT BIGGER, FREE TO DOWNLOAD, ...) and the sea is
 * SUPERINTELLIGENCE; the map is an AI ROADMAP. The streams move by gradient
 * descent, which is also how these minds are grown (Ch. 2).
 *
 * Words on screen (and on the map): copy.ts (PRE). Edit map: ../EDIT.md.
 * One module, two sections: ctx.id 'pre1' (dawn) / 'pre2' (night, W.night).
 */

const ROUTES = PRE.routes;

// ---------------------------------------------------------------- tuning (seconds)
/** each cut leads its line's first word by: crane (on "But"), map (on "You"), dive (on "When") */
const CUT_LEAD_CRANE = 0.04;
const CUT_LEAD_MAP = 0.06;
const CUT_LEAD_DIVE = 0.06;
/** the HUD's words on pre1's pale dawn fog and sand (bone and sky blue read ~1.2:1 there; pre2's night keeps them): ink and the accent */
const DAY_INK = '#141A28';
const DAY_ACCENT = '#1F3F99';
/**
 * the stamp on the map, on "map": `hold`, how long the stamped map stays square to the lens before the wind takes it (it
 * was 0.07 s: nobody could read the stamp; the cut is ~0.46 s after "map"). Where it lands on the paper (u, v from the
 * lower left) and how wide (share of the paper's width), on pre1's map and pre2's roadmap (mv8-01, 2026-11-06).
 */
const MAP_STAMP = { hold: 0.3, dawn: { u: 0.6, v: 0.27, w: 0.62 }, night: { u: 0.56, v: 0.15, w: 0.5 } };
/** the drop falls for this long and hits on "path" */
const DROP_FALL = 0.55;
/** the section ends this long before the chorus's first sung word (when it pre-rolls) */
const END_LEAD = 0.12;
/** the base grade (night lifts less; the dive adds the whiteout) */
const GRADE = { bloom: 0.42, bloomRadius: 0.85, vignette: 0.5, contrast: 1.12, grain: 0.05, halation: 0.3 };
const LIFT_DAY: [number, number, number] = [0.002, 0.0026, 0.0036];
const LIFT_NIGHT: [number, number, number] = [0.0008, 0.001, 0.0018];
/**
 * route tags (pre2) keep their labels inside the frame: a label box never comes closer than the HUD margin to an
 * edge (its leader line stretches instead), and a tag whose point runs off the frame fades over TAG_EDGE_FADE px
 * (mv-01, 2026-10-23: in 9:16 NEW ARCHITECTURE / OPEN WEIGHTS were cut by the frame edge)
 */
const TAG_EDGE_FADE = 60;
/**
 * pre1 (dawn), 9:16: the read-along takes the dark ink (the 'paper' theme) on the map shot too, where it sits on the
 * pale dawn sky above the mountains: white words there needed the kit's dark pad, which showed as a grey oval smudge on
 * the sky (36.4-38.6; critic3 #5). The ink changes at the cut into the map. Not on the crane (either aspect) nor 16:9's
 * map: the crane tilts up until the dark mountain band is behind the line, and 16:9's map line sits on that band.
 * `&paleink=0` on the studio URL shows it as before
 */
const PALE_INK = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('paleink') === '0');
/**
 * pre1 (dawn), both aspects: the crane's line ("But I know where the paths all go") and 16:9's map line ("You don't need
 * a map") are dark ink too, so all four lines of the pre-chorus read the same way on the pale dawn sky. They were white on
 * the kit's dark pad, a grey oval smudge on the sky, between two dark-ink lines (critic4 #3, sweep 10 round 4). Where the
 * far mountains pass behind the line, the ink's own pale ground shows as a patch of the same mist. `&dawnink=0` on the
 * studio URL shows it as before
 */
const DAWN_INK = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('dawnink') === '0');
/**
 * the route tags keep clear of the sea's title block (SUPERINTELLIGENCE and its sub-line, EVERY ROUTE ENDS HERE): a tag
 * whose box comes within this margin of the block (px at 1080) fades out while it crosses it and back in once clear
 * (moving it above or below made it jump mid-shot). SCALING sat on "RY RO" at 102.6-104.8 (critic3 #4, sweep 10 round 3).
 * `&tagclear=0` on the studio URL shows it as before
 */
const TAG_CLEAR_TITLE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('tagclear') === '0' ? -1 : 8;
/**
 * 16:9, pre2: the route tags keep clear of the read-along's rows, as of the sea's title block (TAG_CLEAR_TITLE): a tag
 * whose box comes within TAG_CLEAR_TITLE's margin of this rect (frame shares: the sung line at `lyrics()`'s place 0.14,
 * cap height to underline, and wide enough for pre2's longest line) fades out while it crosses it and back in once clear.
 * JUST MAKE IT BIGGER rode down through "But I know where the paths all go" and sat on the underline under "paths" at
 * 99.4-99.7 (critic10 row 1, sweep 10 round 10). 9:16 is untouched.
 * Round 10's version (the line's own rows, y 0.065-0.175, faded over TAG_CLEAR_TITLE's 14 px) blinked: the tag dropped in
 * from the top above the line, vanished in a frame and came back under it (01-review.md). Round 11: only that tag
 * (`route`: PRE.routes[0], JUST MAKE IT BIGGER) in that shot (`shot`), and the rect runs from the frame's top edge
 * (`y[0]` = 0) to the line's underline, so the tag is never seen above the line: it fades in under it, over `fade` px
 * (at 1080) as it rides clear. On by default; `&taglyric=0` on the studio URL = before (no fade)
 */
const TAG_CLEAR_LYRIC_L = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('taglyric') === '0'),
  x: [0.17, 0.83] as [number, number],
  y: [0, 0.175] as [number, number],
  route: 0,
  shot: 'crane',
  fade: 80,
};
const _box = new THREE.Box3();
const _corner = new THREE.Vector3();
/** the screen rect (x0, y0, x1, y1) of the sea's title block, or null when it is off or not on screen */
function titleRect(cin: SectionCtx['cin'], W: World): [number, number, number, number] | null {
  const lab = W.basinLabel;
  const sub = W.basinSub;
  if (!lab || !sub || !lab.visible || ((lab as any).fillOpacity ?? 1) < 0.05) return null;
  lab.updateMatrixWorld(true);
  sub.updateMatrixWorld(true);
  _box.makeEmpty().expandByObject(lab).expandByObject(sub);
  if (_box.isEmpty()) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < 8; k++) {
    _corner.set(k & 1 ? _box.max.x : _box.min.x, k & 2 ? _box.max.y : _box.min.y, k & 4 ? _box.max.z : _box.min.z);
    const q = cin.project(_corner);
    if (!q.visible) return null;
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
  }
  return [x0, y0, x1, y1];
}
/**
 * 9:16, pre2's dive (about 104.0-105.4): the SUPERINTELLIGENCE sign over the basin never grows past the frame. Once the
 * push brings its letters within `margin` (share of the frame's width) of either edge, the sign shrinks about its own
 * foot so it holds that width until the whiteout takes it (WHITEOUT.signOut). EVERY ROUTE ENDS HERE under it is not
 * scaled (it stays whole). It used to run off both edges (SUPERINTELLIGENC, the first S at the left edge, at 104.5;
 * critic10 row 2, sweep 10 round 10). 16:9 holds the word whole and is untouched. `&signfit=0` on the studio URL = before
 */
const SIGN_FIT_P = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('signfit') === '0'),
  margin: 0.05,
};
/** the dive glides on into the whiteout after "know" at DIVE_GLIDE m/s, easing down to it from the dive's own speed
 * over DIVE_BRAKE s (mv-01, 2026-10-23: it used to drop to that speed in one frame as the whiteout began) */
const DIVE_GLIDE = 12;
const DIVE_BRAKE = 0.3;
/**
 * the whiteout into the chorus (mv7-01, 2026-11-02). The fog turns to glow from LEAD s before "know" to RAMP s after
 * it, so the river dissolves into the light and the frame is fully blown only for the last ~0.4 s before the cut (it
 * used to blow out by know + 0.55: ~0.9 s of pure #FFF, a glare on a phone at night). The blown frame peaks at a
 * paper tone, not white: the grade's gain (linear, after the filmic curve) caps it at `dawn` (pre1, warm paper) or
 * `night` (pre2, cool fog); `tone` is what each reads as on screen (sRGB 0..1), and chorus.ts's call1 flash opens on
 * it, so the board emerges from the same paper. The pre's lyric turns to dark ink once the scene is INK_AT white.
 */
export const WHITEOUT = {
  lead: 0.08,
  ramp: 1.1,
  gain: { dawn: [0.74, 0.7, 0.62] as [number, number, number], night: [0.66, 0.7, 0.76] as [number, number, number] },
  tone: { dawn: [0.91, 0.885, 0.84] as [number, number, number], night: [0.85, 0.875, 0.915] as [number, number, number] },
  /** the cap comes on over [know - a, know + b], ahead of the fog: the sea's flare blows the frame out early */
  cap: [0.3, 0.4] as [number, number],
  /** pre2's SUPERINTELLIGENCE sign over the basin fades into the light over [know - a, know + b] (it switched off in one frame on "know") */
  signOut: [0.15, 0.25] as [number, number],
  inkAt: 0.3,
};
/** how far the dive's fog has turned to glow (0..1) at t */
const whiteK = (T: Times, t: number) => smooth(seg(t, T.know - WHITEOUT.lead, T.know + WHITEOUT.ramp));
/**
 * the crane out of the cloud (mv-01s, 2026-10-26). It starts to rise CRANE_RISE_AFTER s after the drop lands on
 * "path" (an ease-in under the splash, so it is already moving on "But") and lands CRANE_LAND s before the map's cut;
 * its lens reaches the sea CRANE_TURN_LEAD s before that, so the sea is framed before it flares on "go". Its speed
 * eases up and down over the share CRANE_EASE of the move (a raised-cosine ramp: the peak is 1 / (1 - CRANE_EASE) of
 * the mean, where a smoothstep's is 1.5). Its distance from the crest grows in equal ratios, and its lens holds the
 * drop's crest (the ridge's aim) as it starts to rise, so the split sinks and shrinks in the frame while the land
 * opens round it, then lifts on to the sea. It used to rise only from "But", in 1.6 s, with its lens level: the crest
 * and its split dropped out of the frame in a third of a second (probe peaks 106 / 115 px/frame in 16:9, 173 / 178 in
 * 9:16 for pre1 / pre2; now 39 / 45 and 54 / 60).
 */
const CRANE_RISE_AFTER = 0.0;
const CRANE_LAND = 0.04;
const CRANE_TURN_LEAD = 0.5;
const CRANE_EASE = 0.2;

// ---------------------------------------------------------------- timing (aligned words, matched by text)
interface Times {
  D0: number;
  end: number;
  l1: number[];
  l2: number[];
  l3: number[];
  l4: number[];
  path: number;
  go: number;
  map: number;
  downhill: number;
  know: number;
  /** cut points */
  cCrane: number;
  cMap: number;
  cDive: number;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const D0 = c.T(sec.bar);
  const bar = (k: number) => c.T(sec.bar + k);
  const L = c.linesIn(ctx.id);
  const ws = (p: string, fb: number[]) => {
    const l = L.find((x) => norm(x.text).startsWith(p));
    return l && l.words.length ? l.words.map((w) => w.t0) : fb;
  };
  const l1 = ws('icantsee', [-0.12, 0.0, 0.2, 0.25, 0.33].map(bar));
  const l2 = ws('butiknow', [1.28, 1.36, 1.43, 1.5, 1.57, 1.62, 1.72, 1.8].map(bar));
  const l3 = ws('youdontneed', [2.15, 2.35, 2.6, 2.66, 2.7].map(bar));
  const l4 = ws('wheneveryroad', [3.23, 3.3, 3.37, 3.47, 3.55, 3.85, 3.92].map(bar));
  const next = c.score.sections[c.score.sections.indexOf(sec) + 1];
  const nl = next ? c.linesIn(next.id)[0] : undefined;
  const end = nl && nl.t0 < bar(sec.bars) ? nl.t0 - END_LEAD : bar(sec.bars);
  return {
    D0,
    end,
    l1,
    l2,
    l3,
    l4,
    path: l1[l1.length - 1],
    go: l2[l2.length - 1],
    map: l3[l3.length - 1],
    downhill: l4[4] ?? l4[l4.length - 3],
    know: l4[l4.length - 1],
    cCrane: l2[0] - CUT_LEAD_CRANE,
    cMap: l3[0] - CUT_LEAD_MAP,
    cDive: l4[0] - CUT_LEAD_DIVE,
  };
}

type Shot = 'ridge' | 'crane' | 'map' | 'dive';
const shotAt = (T: Times, t: number): Shot => (t < T.cCrane ? 'ridge' : t < T.cMap ? 'crane' : t < T.cDive ? 'map' : 'dive');

// ---------------------------------------------------------------- the world (one per ctx)
interface Drop {
  P: THREE.Vector3;
  crest: THREE.Vector2;
  drop: THREE.Mesh;
  dropMat: THREE.ShaderMaterial;
  crown: THREE.InstancedMesh;
  crownMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  halo: THREE.Mesh;
  haloMat: THREE.ShaderMaterial;
  split: THREE.Mesh;
  splitMat: THREE.ShaderMaterial;
  paths: THREE.Vector2[][];
  heads: { p: THREE.Vector2[]; s: number[] }[];
}

interface Route {
  name: string;
  p: THREE.Vector2[];
  s: number[];
  len: number;
}

interface World {
  night: boolean;
  ws: Watershed;
  root: THREE.Group;
  fog: FogU;
  sky: WsSky;
  terrain: THREE.Mesh;
  patch: THREE.Mesh;
  tmats: THREE.ShaderMaterial[];
  rivers: THREE.Mesh;
  rivulets: THREE.Mesh;
  sea: THREE.Mesh;
  drop: Drop;
  paper: FoldPaper;
  dive: { p: THREE.Vector2[]; s: number[]; mouthS: number };
  routes: Route[];
  routeMesh: THREE.Mesh | null;
  basinLabel: Text3D | null;
  basinSub: Text3D | null;
  dust: Dust;
  /** the ridge shot's drifting banks of cloud (pre-wisps.ts) */
  wisps: Wisps;
}
const worlds = new Map<string, World>();
const times = new Map<string, Times>();

function haloMaterial(color = new THREE.Color(0.35, 0.6, 1.3)) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uAmt: { value: 1 }, uStreak: { value: 0.4 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAmt, uStreak; varying vec2 vUv;
      void main(){ vec2 q = (vUv - 0.5) * 2.0; float r = length(q);
        float g = exp(-r * r * 60.0) * 0.5 + exp(-r * 90.0) * 3.0 + exp(-r * r * 9.0) * 0.06;
        float st = exp(-abs(q.y) * 220.0) * exp(-abs(q.x) * 2.5) * uStreak;
        gl_FragColor = vec4(uColor * (g + st) * uAmt * (1.0 - smoothstep(0.85, 1.0, max(r, abs(q.x)))), 1.0); }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
}

function crestDir(ws: Watershed, P: THREE.Vector2) {
  let best = -1e9;
  let a0 = 0;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    const h = ws.height(P.x + Math.cos(a) * 1.8, P.y + Math.sin(a) * 1.8) + ws.height(P.x + Math.cos(a) * 3.2, P.y + Math.sin(a) * 3.2);
    if (h > best) {
      best = h;
      a0 = a;
    }
  }
  const d = new THREE.Vector2(Math.cos(a0), Math.sin(a0));
  // face the sea
  if (d.dot(new THREE.Vector2(SEA_C.x - P.x, SEA_C.z - P.y)) < 0) d.multiplyScalar(-1);
  return d;
}

function polyFrom(pts: THREE.Vector2[], id: number, width = 1, bright = 1): Polyline {
  const n = pts.length;
  const p = new Float32Array(n * 2);
  const fd = new Float32Array(n);
  const w = new Float32Array(n);
  const b = new Float32Array(n);
  let s = 0;
  const cum: number[] = [0];
  for (let q = 1; q < n; q++) {
    s += pts[q].distanceTo(pts[q - 1]);
    cum.push(s);
  }
  for (let q = 0; q < n; q++) {
    p[q * 2] = pts[q].x;
    p[q * 2 + 1] = pts[q].y;
    fd[q] = s - cum[q];
    w[q] = width * (0.4 + 0.6 * Math.min(1, cum[q] / 0.6));
    b[q] = bright;
  }
  return { p, fd, w, b, id };
}

async function build(ctx: SectionCtx): Promise<World> {
  const night = ctx.id === 'pre2';
  const ws = await buildWatershed();
  const root = new THREE.Group();
  const fog = fogUniforms();
  const sky = new WsSky(fog);
  root.add(sky.mesh);
  const tmat = terrainMaterial(ws, fog);
  const terrain = terrainMesh(tmat, 180, 760);
  root.add(terrain);

  // ---- the drop: on a divide south of the sea
  const P2 = night ? ws.bestDivide(8, 50, -12, 32, 30, 12) : ws.bestDivide(-30, 30, 18, 50, 0, 32);
  const P = new THREE.Vector3(P2.x, ws.height(P2.x, P2.y), P2.y);
  const crest = crestDir(ws, P2).clone();
  const pmat = terrainMaterial(ws, fog);
  const patch = terrainMesh(pmat, 26, 520, { x: P.x, z: P.z });
  root.add(patch);
  const sea = seaMesh(seaMaterial(ws, fog));
  root.add(sea);
  const rivers = new THREE.Mesh(ribbonGeometry(ws.rivers), ribbonMaterial(ws, fog));
  rivers.frustumCulled = false;
  const rivulets = new THREE.Mesh(ribbonGeometry(ws.rivulets), ribbonMaterial(ws, fog));
  rivulets.frustumCulled = false;
  root.add(rivers, rivulets);

  const dropMat = new THREE.ShaderMaterial({
    uniforms: { uI: { value: 1 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uI; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
        float fres = pow(max(1.0 - abs(dot(n, v)), 0.0), 2.2);
        vec3 col = vec3(0.45, 0.7, 1.0) * (0.25 + 3.0 * fres) * uI;
        col += vec3(1.0) * pow(max(dot(reflect(-v, n), normalize(vec3(-0.6, 0.7, 0.4))), 0.0), 30.0) * 6.0 * uI;
        gl_FragColor = vec4(col, 1.0); }`,
  });
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), dropMat);
  const crownMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.85, 1.4).multiplyScalar(5) });
  const crown = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), crownMat, 26);
  crown.frustumCulled = false;
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 0 }, uColor: { value: new THREE.Color(0.4, 0.7, 1.4) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uAmt; uniform vec3 uColor; varying vec2 vUv;
      void main(){ float r = length(vUv - 0.5) * 2.0; float ring = exp(-pow((r - 0.86) / 0.06, 2.0)) + 0.25 * exp(-pow((r - 0.6) / 0.05, 2.0));
        gl_FragColor = vec4(uColor * ring * uAmt * (1.0 - smoothstep(0.95, 1.0, r)), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat);
  const haloMat = haloMaterial();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMat);
  // the split: streams leave the impact in every direction; keep an even number down each flank
  const nSplit = night ? 6 : 10;
  const perp = new THREE.Vector2(-crest.y, crest.x);
  const cand: { pts: THREE.Vector2[]; basin: number; len: number }[] = [];
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2 + 0.03;
    const dir = new THREE.Vector2(Math.cos(a), Math.sin(a));
    const start = P2.clone().addScaledVector(dir, 0.06);
    const pts = [P2.clone(), ...ws.trace(start.x, start.y, 0.035, 14, 0.25)];
    const e = pts[pts.length - 1];
    let len = 0;
    for (let q = 1; q < pts.length; q++) len += pts[q].distanceTo(pts[q - 1]);
    cand.push({ pts, basin: ws.basinOf(e.x, e.y), len });
  }
  // the two drainage basins this divide separates: half the streams go to each
  const counts = new Map<number, number>();
  for (const c of cand) if (c.len > 1.2) counts.set(c.basin, (counts.get(c.basin) ?? 0) + 1);
  const basins = [...counts.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]).slice(0, 2);
  const paths: THREE.Vector2[][] = [];
  for (let i = 0; i < nSplit; i++) {
    const b = basins[i % basins.length];
    const c = cand.filter((x) => x.basin === b && x.len > 1.2);
    const j = Math.floor(i / basins.length);
    const want = Math.ceil(nSplit / basins.length);
    if (c.length) paths.push(c[Math.floor(((j + 0.5) / want) * c.length)].pts);
  }
  // the camera looks along the crest: perpendicular to the axis between the two basins' streams
  const flank = (b: number) => {
    const v = new THREE.Vector2();
    for (const c of cand) if (c.basin === b) v.add(c.pts[Math.min(c.pts.length - 1, 40)].clone().sub(P2).normalize());
    return v.normalize();
  };
  if (basins.length === 2) {
    const axis = flank(basins[0]).sub(flank(basins[1])).normalize();
    crest.set(-axis.y, axis.x);
    if (crest.dot(new THREE.Vector2(SEA_C.x - P2.x, SEA_C.z - P2.y)) < 0) crest.multiplyScalar(-1);
  }
  const split = new THREE.Mesh(ribbonGeometry(paths.map((p, i) => polyFrom(p, i, 1, 1.4))), ribbonMaterial(ws, fog));
  split.frustumCulled = false;
  const splitMat = split.material as THREE.ShaderMaterial;
  splitMat.uniforms.uHot.value.setRGB(0.55, 0.75, 1.0);
  const heads = paths.map((p) => {
    const s: number[] = [0];
    for (let q = 1; q < p.length; q++) s.push(s[q - 1] + p[q].distanceTo(p[q - 1]));
    return { p, s };
  });
  root.add(drop, crown, ring, halo, split);
  const dust = new Dust(ctx.cin.lensUniforms, 2200, new THREE.Vector3(9, 4, 9), new THREE.Color(0.55, 0.62, 0.75));
  dust.points.position.copy(P);
  dust.mat.uniforms.uAmt.value = 0.35;
  dust.mat.uniforms.uRise.value = -0.03;
  root.add(dust.points);
  const wisps = new Wisps(fog.uFogCol.value);
  root.add(wisps.group);

  // ---- the map
  const paper = new FoldPaper(paperTexture(night ? 'roadmap' : 'map', ws), 1.0, 0.667, 96, 64, stampTexture(PRE.mapStamp));
  root.add(paper.mesh);

  // ---- the dive: down a long river on the south side, on into the sea
  const hasKid = new Uint8Array(ws.nodes.length);
  for (const n of ws.nodes) if (n.parent >= 0) hasKid[n.parent] = 1;
  const leaves = ws.nodes.map((n, i) => ({ n, i })).filter(({ n, i }) => n.parent >= 0 && !hasKid[i]);
  const south = leaves.filter(({ n }) => n.z > SEA_C.z + 30 && Math.abs(n.x - SEA_C.x) < 45);
  south.sort((a, b) => b.n.fd - a.n.fd);
  const diveLeaf = (night ? south[3] : south[0]) ?? leaves[0];
  const diveRp = ws.riverPath(ws.chainToSea(diveLeaf.i), 0.25, 14);
  // the coastline: where the river first reaches the sea
  let mouthS = diveRp.s[diveRp.s.length - 1] - 14;
  for (let q = 0; q < diveRp.p.length; q++)
    if (ws.height(diveRp.p[q].x, diveRp.p[q].y) < 0.02) {
      mouthS = diveRp.s[q];
      break;
    }
  const dive = { p: diveRp.p, s: diveRp.s, mouthS };

  // ---- pre2: six labelled routes from six directions into the same basin
  const routes: Route[] = [];
  let routeMesh: THREE.Mesh | null = null;
  let basinLabel: Text3D | null = null;
  let basinSub: Text3D | null = null;
  if (night) {
    const byBasin = new Map<number, { n: (typeof leaves)[number]['n']; i: number }>();
    for (const l of leaves) {
      const cur = byBasin.get(l.n.basin);
      if (!cur || l.n.fd > cur.n.fd) byBasin.set(l.n.basin, l);
    }
    const picks = [...byBasin.values()].sort((a, b) => Math.atan2(a.n.z - SEA_C.z, a.n.x - SEA_C.x) - Math.atan2(b.n.z - SEA_C.z, b.n.x - SEA_C.x)).slice(0, 6);
    picks.forEach((l, k) => {
      const rp = ws.riverPath(ws.chainToSea(l.i), 0.3, 10);
      routes.push({ name: ROUTES[k], p: rp.p, s: rp.s, len: rp.s[rp.s.length - 1] });
    });
    routeMesh = new THREE.Mesh(
      ribbonGeometry(routes.map((r, k) => polyFrom(r.p, k, 1, 1))),
      ribbonMaterial(ws, fog),
    );
    routeMesh.frustumCulled = false;
    root.add(routeMesh);
    basinLabel = text3d(PRE.basin.label, { font: 'display', size: 3.4, color: 0xdfe8ff, intensity: 2.2, anchorX: 'center', anchorY: 'bottom', letterSpacing: 0.04 });
    basinSub = text3d(PRE.basin.sub, { font: 'monoMed', size: 0.75, color: 0x9fc0ff, intensity: 2.0, anchorX: 'center', anchorY: 'top', letterSpacing: 0.12 });
    root.add(basinLabel, basinSub);
    await Promise.all([whenSynced(basinLabel), whenSynced(basinSub)]);
  }

  const drop2: Drop = { P, crest, drop, dropMat, crown, crownMat, ring, ringMat, halo, haloMat, split, splitMat, paths, heads };
  return { night, ws, root, fog, sky, terrain, patch, tmats: [tmat, pmat], rivers, rivulets, sea, drop: drop2, paper, dive, routes, routeMesh, basinLabel, basinSub, dust, wisps };
}

// ---------------------------------------------------------------- helpers
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function pathAt(p: THREE.Vector2[], s: number[], at: number) {
  const n = p.length;
  if (at <= 0) return p[0].clone();
  if (at >= s[n - 1]) return p[n - 1].clone();
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (s[m] <= at) lo = m;
    else hi = m;
  }
  const f = (at - s[lo]) / Math.max(1e-6, s[hi] - s[lo]);
  return p[lo].clone().lerp(p[hi], f);
}

function setAll(W: World, name: string, v: number) {
  for (const m of W.tmats) m.uniforms[name].value = v;
}

// ---------------------------------------------------------------- the look (day / night) and per-shot fog
function look(ctx: SectionCtx, W: World, t: number) {
  const F = W.fog;
  const su = W.sky.mat.uniforms;
  F.uFogT.value = t;
  if (!W.night) {
    // dawn: cool pale sky, low sun on the ridges, mist pooled in the valleys
    F.uFogCol.value.setRGB(0.24, 0.28, 0.34);
    F.uFogSun.value.setRGB(0.42, 0.3, 0.17);
    F.uFogA.value = 0.032;
    F.uFogH.value = 2.6;
    F.uSeaFogCol.value.setRGB(0.04, 0.1, 0.26);
    F.uSeaFog.value = 0.35;
    su.uZen.value.setRGB(0.06, 0.1, 0.19);
    su.uHor.value.setRGB(0.42, 0.43, 0.46);
    su.uSunI.value = 1.6;
    su.uStars.value = 0;
    setAll(W, 'uKeyI', 1.3);
    setAll(W, 'uAmb', 0.05);
    setAll(W, 'uSpill', 0.5);
    setAll(W, 'uBaseLit', 0.09);
    for (const m of W.tmats) m.uniforms.uSkyFill.value.setRGB(0.012, 0.018, 0.032);
  } else {
    F.uFogCol.value.setRGB(0.006, 0.008, 0.015);
    F.uFogSun.value.setRGB(0.008, 0.01, 0.016);
    F.uFogA.value = 0.03;
    F.uFogH.value = 4.5;
    F.uSeaFogCol.value.setRGB(0.05, 0.14, 0.5);
    F.uSeaFog.value = 1.4;
    su.uZen.value.setRGB(0.002, 0.003, 0.006);
    su.uHor.value.setRGB(0.012, 0.016, 0.028);
    su.uSunI.value = 0.0;
    su.uStars.value = 1;
    setAll(W, 'uKeyI', 0.32);
    setAll(W, 'uAmb', 0.012);
    setAll(W, 'uSpill', 2.0);
    setAll(W, 'uBaseLit', 0);
    for (const m of W.tmats) m.uniforms.uSkyFill.value.setRGB(0, 0, 0);
  }
  su.uTime.value = t;
  for (const m of W.tmats) {
    m.uniforms.uTime.value = t;
    m.uniforms.uKeyCol.value.setRGB(...((W.night ? [0.7, 0.8, 1.0] : [1.0, 0.9, 0.76]) as [number, number, number]));
  }
}

// ---------------------------------------------------------------- update
/** pose everything at sub-frame time t; the shot comes from the output frame's time ft, so a cut frame never
 *  double-exposes two shots (all motion runs on t: 07-cinema.md "Rules of the house") */
function pose(ctx: SectionCtx, W: World, T: Times, t: number, ft: number) {
  const cin = ctx.cin;
  const portrait = cin.portrait;
  const shot = shotAt(T, ft);
  const ws = W.ws;
  const D = W.drop;
  const F = W.fog;
  look(ctx, W, t);
  const G = cin.grade;
  G.bloom = GRADE.bloom;
  G.bloomRadius = GRADE.bloomRadius;
  G.vignette = GRADE.vignette;
  G.contrast = GRADE.contrast;
  G.grain = GRADE.grain;
  G.halation = GRADE.halation;
  G.lift = W.night ? LIFT_NIGHT : LIFT_DAY;
  cin.scene.background = new THREE.Color(0, 0, 0);

  const fov0 = portrait ? 62 : 38;
  const pxA = (fov: number) => (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / cin.pxH;
  const rm = W.rivers.material as THREE.ShaderMaterial;
  const lm = W.rivulets.material as THREE.ShaderMaterial;
  const sm = W.sea.material as THREE.ShaderMaterial;
  const su = sm.uniforms;
  su.uTime.value = t;
  su.uSeaI.value = W.night ? 1.0 : 0.75;
  su.uFlare.value = 0;
  su.uRings.value = W.night ? 1 : 0;
  su.uSky.value.setRGB(...((W.night ? [0.01, 0.015, 0.03] : [0.3, 0.33, 0.38]) as [number, number, number]));
  for (const m of [rm, lm, D.splitMat]) {
    m.uniforms.uTime.value = t;
    m.uniforms.uFront.value = -100;
    m.uniforms.uFrontAmt.value = 0;
  }
  rm.uniforms.uWidth.value = 0.032;
  rm.uniforms.uAmt.value = W.night ? 2.2 : 2.0;
  lm.uniforms.uWidth.value = 0.02;
  lm.uniforms.uAmt.value = W.night ? 1.3 : 1.2;
  lm.uniforms.uLift.value = 0.03;
  rm.uniforms.uLift.value = 0.04;
  // default fog: valley haze, a soft deck
  F.uDeckA.value = 0.1;
  F.uDeckY.value = 4.5;
  F.uDeckW.value = 1.4;
  F.uDeckN.value = 1;
  F.uDeckR.value = 0;
  // visibility defaults
  W.patch.visible = false;
  W.terrain.visible = true;
  D.drop.visible = D.crown.visible = D.ring.visible = D.halo.visible = false;
  D.split.visible = false;
  W.paper.mesh.visible = false;
  if (W.routeMesh) W.routeMesh.visible = false;
  if (W.basinLabel) W.basinLabel.visible = W.basinSub!.visible = false;
  setAll(W, 'uWaveAmt', 0);
  W.dust.points.visible = shot === 'ridge' || (shot === 'crane' && t < T.cCrane + 0.7);
  W.dust.update(t);
  // inside the cloud on the crest, banks of it drift past; they thin away as the crane rises out of it
  W.wisps.update(t - T.D0, D.P, D.crest, shot === 'ridge' ? 1 : shot === 'crane' ? 1 - smooth(seg(t, T.cCrane, T.cCrane + 0.8)) : 0);

  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let fov = fov0;
  let focus: number | undefined;
  let aperture = 0;
  let roll = 0;

  const P = D.P;
  const c2 = D.crest;
  const camRidge = (tt: number) => {
    const k = smooth(seg(tt, T.D0 - 0.3, T.cCrane + 0.2));
    const back = lerp(3.3, 2.8, k);
    const x = P.x - c2.x * back;
    const z = P.z - c2.y * back;
    return v3(x, Math.max(ws.height(x, z) + 0.6, P.y + 1.25) + 0.08 * k, z);
  };
  const tImpact = T.path;
  // where the ridge shot aims: before the drop the camera searches the fog; it settles on the crest as the drop
  // falls. The crane starts from this aim, so the two read as one move (mv-01: it used to jump 0.2 m at the cut)
  const ridgeAim = (tt: number) => {
    const a = v3(P.x + c2.x * 0.6, P.y - 0.25, P.z + c2.y * 0.6);
    const look0 = smooth(seg(tt, T.D0, tImpact - 0.6));
    const searchA = (1 - look0) * 0.35 * Math.sin((tt - T.D0) * 1.1);
    const off = new THREE.Vector2(c2.y, -c2.x).multiplyScalar(searchA * 2.5);
    a.x += off.x;
    a.z += off.y;
    a.y -= (1 - look0) * 0.4;
    return a;
  };

  // the drop and its split (ridge + the first beat of the crane)
  if (shot === 'ridge' || (shot === 'crane' && t < T.cCrane + 1.3)) {
    W.patch.visible = shot === 'ridge';
    const fall = DROP_FALL;
    const tau = t - (tImpact - fall);
    if (tau > 0 && t < tImpact) {
      const u = tau / fall;
      const y = P.y + 0.02 + 5.5 * (1 - u * u);
      D.drop.visible = true;
      D.drop.position.set(P.x + 0.04 * (1 - u), y, P.z);
      const speed = 11 * u * 2;
      D.drop.scale.set(1, 1 + speed * 0.05, 1);
      D.dropMat.uniforms.uI.value = W.night ? 2.4 : 1.4;
    }
    const age = t - tImpact;
    if (age >= 0) {
      // crown splash
      D.crown.visible = age < 0.7;
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + hash1(i * 3.3) * 0.4;
        const sp = 0.5 + 0.9 * hash1(i * 7.1);
        const up = 0.8 + 1.2 * hash1(i * 1.9);
        const tt = Math.min(age, 0.6);
        const x = P.x + Math.cos(a) * sp * tt;
        const z = P.z + Math.sin(a) * sp * tt;
        const y = P.y + 0.01 + up * tt - 4.9 * tt * tt;
        const s = 0.006 * (1 - seg(age, 0.25, 0.7)) * (0.6 + 0.8 * hash1(i));
        m4.compose(v3(x, Math.max(y, ws.height(x, z) + 0.005), z), new THREE.Quaternion(), v3(s, s, s));
        D.crown.setMatrixAt(i, m4);
      }
      D.crown.instanceMatrix.needsUpdate = true;
      D.crownMat.color.setRGB(0.6, 0.85, 1.4).multiplyScalar(5 * (1 - seg(age, 0.2, 0.7)));
      D.ring.visible = age < 1.2;
      D.ring.position.set(P.x, P.y + 0.012, P.z);
      D.ring.rotation.set(-Math.PI / 2, 0, 0);
      const rs = 0.03 + 0.42 * easeOutExpo(seg(age, 0, 0.9));
      D.ring.scale.set(rs, rs, 1);
      D.ringMat.uniforms.uAmt.value = 1.4 * (1 - seg(age, 0.05, 0.9));
      D.halo.visible = age < 0.6;
      D.halo.position.set(P.x, P.y + 0.03, P.z);
      const hs = 0.5 * (1 + 2 * age);
      D.halo.scale.set(hs, hs, 1);
      D.haloMat.uniforms.uAmt.value = 1.6 * hit(t, tImpact, 0.12);
      // the streams race down, accelerating, into the cloud
      D.split.visible = true;
      const su2 = D.splitMat.uniforms;
      su2.uHead.value = 0.1 + 2.4 * age + 3.0 * age * age;
      su2.uHeadGlow.value = 1;
      su2.uWidth.value = 0.01;
      su2.uLift.value = 0.006;
      su2.uAmt.value = W.night ? 1.5 : 2.4;
      su2.uPx.value = pxA(fov0) * 1.0;
      su2.uFogK.value = 1.0;
      su2.uPulseAmt.value = 0.25;
    }
  }

  // the crane out of the cloud starts inside the ridge shot, CRANE_RISE_AFTER after "path"
  const riseT = T.path + CRANE_RISE_AFTER;
  const craning = shot === 'crane' || (shot === 'ridge' && t >= riseT);
  /** the crane's share of the way up (0 on the ridge) */
  let craneE = 0;
  if (shot === 'ridge' && !craning) {
    // inside a cloud on the crest: nothing beyond a few metres
    F.uDeckA.value = W.night ? 0.5 : 0.36;
    F.uDeckY.value = P.y - 1.7;
    F.uDeckW.value = 1.6;
    F.uDeckN.value = 0.25;
    F.uDeckR.value = 0;
    F.uDeckC.value.set(P.x, P.z);
    pos = camRidge(t);
    tgt = ridgeAim(t);
    fov = portrait ? 58 : 36;
    focus = pos.distanceTo(P);
    aperture = 0.012;
    pos.add(shake(t, 0.003, 3));
    roll = -0.03;
  } else if (craning) {
    // up out of the cloud: the range revealed, every rivulet threading to the sea
    const landT = T.cMap - CRANE_LAND;
    // the ridge's own slow push carries on under the crane, so the crane starts from it without a kink
    const p0 = camRidge(t);
    const sea = v3(SEA_C.x, 0, SEA_C.z);
    const toSea = sea.clone().sub(P).setY(0).normalize();
    const high = P.clone().addScaledVector(toSea, -14).add(v3(-toSea.z * 5, 0, toSea.x * 5));
    high.y = 28;
    // the share of the way up for a share r of the move: the lens gains distance from the crest in equal ratios, so
    // the land streams away at an even rate (in equal metres the first metres off the crest flew past the lens)
    const d0 = Math.max(0.5, p0.distanceTo(P));
    const d1 = Math.max(d0 + 1, high.distanceTo(P));
    const gain = (r: number) => (Math.exp(lerp(Math.log(d0), Math.log(d1), r)) - d0) / (d1 - d0);
    const e = gain(glide(seg(t, riseT, landT), CRANE_EASE));
    craneE = e;
    pos = p0.clone().lerp(high, e);
    // ease the altitude in first (a crane, not a dolly)
    pos.y = lerp(p0.y, high.y, e);
    pos.add(v3(0, 1.5 * e, 0).addScaledVector(toSea, 2.5 * e));
    // the lens holds the crest (the ridge's aim), then lifts to the sea: it turns from the crest's direction by a
    // share of the turn that takes the crest's direction at the end onto the sea's, so the crest leaves the centre
    // at an even rate while the land opens round it
    const anchor = ridgeAim(t);
    const tg1 = sea.clone().addScaledVector(toSea, -2);
    const posEnd = high.clone().add(v3(0, 1.5, 0)).addScaledVector(toSea, 2.5);
    const dir1 = tg1.clone().sub(posEnd).normalize();
    const qEnd = new THREE.Quaternion().setFromUnitVectors(anchor.clone().sub(posEnd).normalize(), dir1);
    const turn = glide(seg(t, riseT, landT - CRANE_TURN_LEAD), CRANE_EASE);
    const dir = anchor.clone().sub(pos).normalize().applyQuaternion(new THREE.Quaternion().slerp(qEnd, turn));
    tgt = pos.clone().addScaledVector(dir, lerp(anchor.distanceTo(pos), tg1.distanceTo(posEnd), turn));
    fov = lerp(portrait ? 58 : 36, portrait ? 66 : 42, e);
    focus = lerp(pos.distanceTo(P), pos.distanceTo(tgt), turn);
    aperture = lerp(0.012, 0.0, e);
    // the cloud cap stays on the ridge as we rise out of it
    // the cloud sea settles into the valleys as we rise
    F.uDeckA.value = lerp(W.night ? 0.5 : 0.36, 0.16, e);
    F.uDeckY.value = lerp(P.y - 1.7, 4.0, e);
    F.uDeckW.value = lerp(1.6, 1.4, e);
    F.uDeckN.value = lerp(0.25, 1.0, e);
    F.uDeckR.value = 0;
    F.uDeckC.value.set(P.x, P.z);
    // light races down every river into the sea, which flares on "go"
    const front = lerp(80, -5, easeInOutCubic(seg(t, T.go - 0.9, T.go + 0.05)));
    for (const m of [rm, lm]) {
      m.uniforms.uFront.value = front;
      m.uniforms.uFrontW.value = 5;
      m.uniforms.uFrontAmt.value = seg(t, T.go - 0.9, T.go - 0.6) * (1 - seg(t, T.go + 0.1, T.go + 0.5));
    }
    su.uFlare.value = 1.4 * hit(t, T.go, 0.4) + 0.35 * seg(t, T.go, T.go + 0.3);
    G.flash = 0.06 * hit(t, T.go, 0.1);
    G.flashColor = [0.6, 0.75, 1.0];
    // the ridge's drift fades out as the crane rises (the same noise, so it carries on from the ridge seamlessly)
    pos.add(shake(t, 0.003 * (1 - e), 3));
    roll = lerp(-0.03, 0.02, e);
  } else if (shot === 'map') {
    // a slow drift across the basin from the east rim; a map blows past and is gone
    const k = seg(t, T.cMap, T.cDive);
    const a = lerp(0.95, 1.15, smooth(k));
    const R = 62;
    pos = v3(SEA_C.x + Math.cos(a) * R, 21 - 2 * k, SEA_C.z + Math.sin(a) * R);
    tgt = v3(SEA_C.x - 4, 0, SEA_C.z - 4);
    fov = portrait ? 64 : 40;
    // focus holds on the map, then racks out to the watershed as the wind takes it
    const PS = paperState(T, t);
    const rack = smooth(seg(t, PS.tGo, PS.tGo + 0.32));
    const dPaper = lerp(3.2, 1.55, PS.kIn) - lerp(0, 0.33, PS.kOpen) - 0.07;
    focus = lerp(dPaper, pos.distanceTo(tgt), PS.visible ? rack : 1);
    aperture = lerp(0.012, 0.004, rack);
    su.uFlare.value = 0.5;
    pos.add(shake(t, 0.006, 6));
    roll = 0.015;
  } else {
    // the dive: down one river, fast, into the light
    const k = seg(t, T.cDive, T.know);
    const e = Math.pow(k, 1.6) * 0.75 + k * 0.25;
    const s0 = Math.max(0, W.dive.mouthS - 40);
    const s1 = W.dive.mouthS + 3;
    // after "know": from the dive's speed at the word (de/dk = 1.45 at k = 1) down to the glide, smoothly
    const v1 = ((s1 - s0) * 1.45) / Math.max(0.1, T.know - T.cDive);
    const dk = Math.max(0, t - T.know);
    const s = lerp(s0, s1, e) + DIVE_GLIDE * dk + Math.max(0, v1 - DIVE_GLIDE) * DIVE_BRAKE * (1 - Math.exp(-dk / DIVE_BRAKE));
    const c = pathAt(W.dive.p, W.dive.s, s);
    // aim down the valley: a long look-ahead along the river, blended toward the sea
    const ah = pathAt(W.dive.p, W.dive.s, s + 16);
    const sea = new THREE.Vector2(SEA_C.x, SEA_C.z);
    const aim = ah.clone().lerp(sea, 0.25 + 0.35 * k);
    const hgt = lerp(7.5, 1.4, Math.pow(smooth(seg(t, T.cDive, T.know)), 0.8));
    const gy = Math.max(ws.height(c.x, c.y), 0);
    pos = v3(c.x, gy + hgt, c.y);
    tgt = v3(aim.x, Math.max(ws.height(aim.x, aim.y), 0) - 1.5 + 1.0 * k, aim.y);
    fov = lerp(portrait ? 66 : 46, portrait ? 72 : 52, smooth(seg(t, T.downhill, T.know)));
    focus = 14;
    aperture = 0.008;
    roll = 0.08 * Math.sin((t - T.cDive) * 1.7) * (1 - k * 0.5);
    if (!W.night) {
      F.uFogA.value = 0.016;
      F.uFogH.value = 2.0;
      F.uDeckA.value = 0.05;
    }
    pos.add(shake(t, 0.015 + 0.03 * k, 7));
    // light rushes down the rivers ahead of us; the sea fills with light on "know"
    for (const m of [rm, lm]) {
      m.uniforms.uFront.value = lerp(60, 0, k);
      m.uniforms.uFrontW.value = 6;
      m.uniforms.uFrontAmt.value = 0.8;
    }
    su.uFlare.value = 0.6 + 6 * seg(t, T.know - 0.3, T.know + 0.25);
    // the whiteout is light in the scene (fog turning to glow), not a flash over the frame, so the lyric stays on top
    const white = whiteK(T, t);
    const wc = W.night ? [1.1, 1.35, 1.9] : [1.5, 1.6, 1.8];
    F.uFogCol.value.setRGB(lerp(F.uFogCol.value.r, wc[0], white), lerp(F.uFogCol.value.g, wc[1], white), lerp(F.uFogCol.value.b, wc[2], white));
    F.uFogA.value = lerp(F.uFogA.value, 0.9, white * white);
    F.uFogH.value = lerp(F.uFogH.value, 60, white);
    F.uSeaFogCol.value.multiplyScalar(1 + 3 * white);
    G.exposure = 1 + 0.8 * white;
    G.bloom = 0.42 + 0.4 * white;
    G.vignette = 0.5 * (1 - white);
    // the blown fog peaks at a paper tone, not #FFF (WHITEOUT)
    const cap = W.night ? WHITEOUT.gain.night : WHITEOUT.gain.dawn;
    const ck = smooth(seg(t, T.know - WHITEOUT.cap[0], T.know + WHITEOUT.cap[1]));
    G.gain = [lerp(1, cap[0], ck), lerp(1, cap[1], ck), lerp(1, cap[2], ck)];
  }

  // pre2 labels and routes on every wide shot
  if (W.night && W.routeMesh && shot !== 'ridge') {
    W.routeMesh.visible = true;
    const ru = (W.routeMesh.material as THREE.ShaderMaterial).uniforms;
    ru.uTime.value = t;
    ru.uWidth.value = 0.16;
    ru.uAmt.value = 2.4;
    ru.uLift.value = 0.08;
    ru.uPx.value = pxA(fov) * 2.0;
    ru.uPulseAmt.value = 0.55;
    ru.uPulseK.value = 0.6;
    ru.uHot.value.setRGB(0.85, 0.92, 1.0);
    const lab = W.basinLabel!;
    const sub = W.basinSub!;
    // (in the dive it fades into the whiteout's light: WHITEOUT.signOut)
    const signK = shot === 'dive' ? 1 - smooth(seg(t, T.know - WHITEOUT.signOut[0], T.know + WHITEOUT.signOut[1])) : 1;
    lab.visible = sub.visible = signK > 0.001;
    const lp = v3(SEA_C.x, 2.2, SEA_C.z + 2);
    lab.position.copy(lp);
    sub.position.copy(lp).add(v3(0, -0.4, 0));
    const yaw = Math.atan2(pos.x - lp.x, pos.z - lp.z);
    lab.rotation.set(0, yaw, 0);
    sub.rotation.set(0, yaw, 0);
    const on = shot === 'crane' ? smooth(seg(t, T.go - 0.15, T.go + 0.25)) : 1;
    (lab as any).fillOpacity = on * signK;
    (sub as any).fillOpacity = on * smooth(seg(t, T.go + 0.2, T.go + 0.6)) * signK;
    const ls = (shot === 'dive' ? 0.8 : 1) * (0.92 + 0.08 * on);
    lab.scale.setScalar(ls);
    lab.position.y += 0.4 * (1 - on);
  }

  // portrait: pull back a little on the wides (the crane grows into it as it rises: it used to jump 0.4 m back on
  // the crane's first frame, a one-frame pop in 9:16)
  const wide = craning ? craneE : shot === 'ridge' || shot === 'dive' ? 0 : 1;
  if (portrait && wide > 0) pos.add(pos.clone().sub(tgt).multiplyScalar(0.12 * wide));
  // never below the ground
  pos.y = Math.max(pos.y, ws.height(pos.x, pos.z) + 0.18);
  const px = pxA(fov);
  rm.uniforms.uPx.value = px * 1.15;
  lm.uniforms.uPx.value = px * 0.9;
  cin.shot(pos, tgt, { fov, focus, aperture, roll });
  // 9:16: the sea's sign never wider than the frame (SIGN_FIT_P)
  if (SIGN_FIT_P.on && portrait && W.night && W.basinLabel && W.basinLabel.visible) fitSign(cin, W.basinLabel);

  // the map rides in camera space: the camera ignores it
  if (shot === 'map') posePaper(ctx, W, T, t);
}

/** shrink the sign about its foot until its letters sit `SIGN_FIT_P.margin` inside both edges of the frame */
function fitSign(cin: SectionCtx['cin'], lab: Text3D) {
  lab.updateMatrixWorld(true);
  _box.makeEmpty().expandByObject(lab);
  if (_box.isEmpty()) return;
  let x0 = Infinity, x1 = -Infinity;
  for (let k = 0; k < 8; k++) {
    _corner.set(k & 1 ? _box.max.x : _box.min.x, k & 2 ? _box.max.y : _box.min.y, k & 4 ? _box.max.z : _box.min.z);
    const q = cin.project(_corner);
    if (!q.visible) return;
    x0 = Math.min(x0, q.x);
    x1 = Math.max(x1, q.x);
  }
  const foot = cin.project(lab.position);
  if (!foot.visible) return;
  const m = SIGN_FIT_P.margin * cin.W;
  const k = Math.min(1, (foot.x - m) / Math.max(1e-3, foot.x - x0), (cin.W - m - foot.x) / Math.max(1e-3, x1 - foot.x));
  if (k < 1) lab.scale.multiplyScalar(Math.max(0.2, k));
}

/** the map's choreography (camera space): in folded, unfolds toward the lens, stamped on "map", snatched by the wind */
function paperState(T: Times, t: number) {
  const tIn = T.cMap - 0.12;
  const tOpen0 = (T.l3[1] ?? T.cMap + 0.4) - 0.12;
  const tOpen1 = (T.l3[2] ?? T.map - 0.4) + 0.05;
  const tGo = T.map + MAP_STAMP.hold;
  const kIn = easeOutExpo(seg(t, tIn, tOpen0 + 0.1));
  const kOpen = easeInOutCubic(seg(t, tOpen0, tOpen1));
  const away = Math.max(0, t - tGo);
  return { tIn, tOpen0, tOpen1, tGo, kIn, kOpen, away, visible: t > tIn && away < 0.75 };
}

function posePaper(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cam = ctx.cin.camera;
  const portrait = ctx.cin.portrait;
  const S = paperState(T, t);
  if (!S.visible) return;
  W.paper.mesh.visible = true;
  const right = v3(1, 0, 0).applyQuaternion(cam.quaternion);
  const up = v3(0, 1, 0).applyQuaternion(cam.quaternion);
  const fwd = v3(0, 0, -1).applyQuaternion(cam.quaternion);
  const { kIn, kOpen, away } = S;
  const settle = smooth(seg(t, S.tOpen1, T.map));
  const thunk = hit(t, T.map, 0.06);
  // camera-space position: from low-left and far, to the middle of the frame, close
  let x = lerp(-0.95, -0.12, kIn) + lerp(0, portrait ? 0.12 : 0.14, kOpen);
  let y = lerp(-0.75, -0.16, kIn) + lerp(0, 0.1, kOpen) + (portrait ? -0.02 : 0);
  let z = lerp(3.2, 1.55, kIn) - lerp(0, 0.33, kOpen) - 0.07 * settle + 0.05 * thunk;
  // the wind: up and to the right, past the lens
  x += away * away * 6.5 + away * 1.2;
  y += away * away * 3.2 + away * 0.4;
  z -= away * 1.6;
  const p = cam.position.clone().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(fwd, z);
  W.paper.mesh.position.copy(p);
  // orientation: tumbling on the way in, squaring up to the lens as it opens, cartwheeling away
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(cam.position, p, up));
  const wild = (1 - kOpen) * (1 - 0.5 * kIn);
  const tumble = new THREE.Euler(
    -0.18 + wild * (0.9 * Math.sin(t * 2.1) + 0.6) + 0.06 * Math.sin(t * 1.3) * (1 - settle) - 0.04 * thunk + away * away * 14,
    0.1 + wild * (1.3 * Math.sin(t * 1.6 + 1.0) + 0.9) + away * 5,
    0.05 + wild * 0.7 * Math.sin(t * 1.2) + away * away * 9,
  );
  q.multiply(new THREE.Quaternion().setFromEuler(tumble));
  W.paper.mesh.quaternion.copy(q);
  W.paper.mesh.scale.setScalar(portrait ? 0.66 : 0.82);
  W.paper.pose({
    fold: Math.min(1, lerp(1, 0.05, kOpen) + away * 1.4),
    half: lerp(2.75, 0, easeInOutCubic(seg(t, S.tOpen0, S.tOpen1 - 0.15))) + away * 1.2,
    flutter: lerp(0.6, 0.35, settle) + away * 3,
    time: t,
  });
  const pu = W.paper.mat.uniforms;
  // lit from the camera side (upper left), a little light through the sheet
  pu.uKey.value.copy(up).multiplyScalar(0.55).addScaledVector(right, -0.45).addScaledVector(fwd, -0.75).normalize();
  pu.uKeyI.value = W.night ? 0.78 : 0.8;
  pu.uKeyCol.value.setRGB(...((W.night ? [0.82, 0.88, 1.0] : [1.0, 0.95, 0.86]) as [number, number, number]));
  pu.uAmb.value.setRGB(...((W.night ? [0.04, 0.06, 0.11] : [0.05, 0.055, 0.065]) as [number, number, number]));
  pu.uFade.value = 1;
  // the stamp thunks on with "map"
  const ks = seg(t, T.map - 0.01, T.map + 0.04);
  pu.uStamp.value = ks;
  const st = W.night ? MAP_STAMP.night : MAP_STAMP.dawn;
  pu.uStampXf.value.set(st.u, st.v, st.w * (1 + 0.25 * (1 - ks)), 0.18);
}

// ---------------------------------------------------------------- HUD
function hudDraw(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const shot = shotAt(T, t);
  const portrait = cin.portrait;
  const M = portrait ? 48 : 60;
  const B = cin.H - (portrait ? 150 : 70);
  const white = seg(t, T.know - 0.05, T.know + 0.35);
  const A = 1 - white;
  frameMarks(c, cin.W, cin.H, 0.55 * A);
  c.save();
  c.globalAlpha = A;
  mono(c, 11, 500);
  c.fillStyle = W.night ? HUD.faint : DAY_INK;
  c.fillText(W.night ? PRE.slate.pre2 : PRE.slate.pre1, M, portrait ? 96 : 62);
  c.restore();
  const D = W.drop;
  const sc = portrait ? 1.0 : 1.1;

  if (shot === 'ridge' && t < T.path - 0.35) {
    // the forecaster keeps trying to draw the route, and can't: dashed guesses flicker and die
    const n = D.heads.length;
    const span = T.path - 0.6 - (T.D0 + 0.25);
    for (let i = 0; i < n; i++) {
      const ti = T.D0 + 0.25 + (i / n) * span;
      const life = seg(t, ti, ti + 0.12) * (1 - seg(t, ti + 0.42, ti + 0.6));
      if (life <= 0.01) continue;
      const h = D.heads[i];
      const len = Math.min(h.s[h.s.length - 1], 2.2);
      c.save();
      c.globalAlpha = life * 0.85;
      const inkC = W.night ? HUD.bone : '#1B2233';
      c.strokeStyle = inkC;
      c.lineWidth = 1.3;
      c.setLineDash([6, 6]);
      c.lineDashOffset = -t * 40;
      c.beginPath();
      let last: { x: number; y: number } | null = null;
      for (let s = 0; s <= len; s += 0.08) {
        const p2 = pathAt(h.p, h.s, s);
        const q = cin.project(v3(p2.x, W.ws.height(p2.x, p2.y) + 0.03, p2.y));
        if (!q.visible) continue;
        if (!last) c.moveTo(q.x, q.y);
        else c.lineTo(q.x, q.y);
        last = q;
      }
      c.stroke();
      c.setLineDash([]);
      if (last) {
        mono(c, cin.portrait ? 16 : 13, 600);
        c.fillStyle = inkC;
        const guess = `${W.night ? ROUTES[i] ?? PRE.guess.route : PRE.guess.route + ' ' + String.fromCharCode(65 + i)}${PRE.guess.unknown}`;
        // inside the frame (the route's end can run off an edge in 9:16); fades if its end is well off-frame
        const gw = c.measureText(guess).width;
        const gx = Math.min(Math.max(last.x + 8, M), cin.W - M - gw);
        c.globalAlpha = life * 0.85 * smooth(seg(last.x, -TAG_EDGE_FADE, 0)) * smooth(seg(cin.W - last.x, -TAG_EDGE_FADE, 0));
        c.fillText(guess, gx, last.y + 4);
      }
      c.restore();
    }
    const a = smooth(seg(t, T.D0 + 0.1, T.D0 + 0.4));
    c.save();
    c.globalAlpha = a;
    mono(c, 12, 500);
    c.fillStyle = W.night ? HUD.blue : DAY_ACCENT;
    c.fillText(PRE.forecast.label, M, B - 34);
    mono(c, 28, 300);
    c.fillStyle = W.night ? HUD.bone : DAY_INK;
    c.fillText(PRE.forecast.confidence((Math.floor(t * 23) % 7 === 0 ? 1 : 0).toFixed(1)), M, B);
    c.restore();
  }

  if (shot === 'ridge') {
    // the falling drop, tracked; then the hard call
    const fall = DROP_FALL;
    if (t > T.path - fall - 0.4 && t < T.path) {
      const q = cin.project(D.drop.visible ? D.drop.position : v3(D.P.x, D.P.y + 4.5, D.P.z));
      if (q.visible) {
        const a = smooth(seg(t, T.path - fall - 0.4, T.path - fall));
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = HUD.blue;
        c.lineWidth = 1.2;
        const r = 16;
        c.strokeRect(q.x - r, q.y - r, r * 2, r * 2);
        mono(c, 12, 500);
        c.fillStyle = HUD.bone;
        c.fillText(W.night ? PRE.dropTag.pre2 : PRE.dropTag.pre1, q.x + r + 10, q.y - 4);
        mono(c, 11, 400);
        c.fillStyle = HUD.dim;
        c.fillText(PRE.dropTag.sub, q.x + r + 10, q.y + 12);
        c.restore();
      }
    }
    if (t >= T.path - 0.05) {
      verdict(cin, M, B - 40, 'hard', t, T.path, { label: SHARED.chip.hard, sub: W.night ? PRE.routeChip.pre2 : PRE.routeChip.pre1, align: 'left', scale: sc });
      // a question mark rides each stream head into the fog
      const age = t - T.path;
      const head = 0.1 + 2.4 * age + 3.0 * age * age;
      D.heads.forEach((h, i) => {
        const p2 = pathAt(h.p, h.s, Math.min(head, h.s[h.s.length - 1]));
        const p3 = v3(p2.x, W.ws.height(p2.x, p2.y) + 0.02, p2.y);
        const q = cin.project(p3);
        if (!q.visible) return;
        const a = smooth(seg(age, 0.15 + i * 0.03, 0.4 + i * 0.03)) * (1 - seg(age, 0.9, 1.6));
        if (a <= 0.01) return;
        c.save();
        c.globalAlpha = a;
        mono(c, W.night ? 12 : 14, 500);
        const label = W.night ? `${ROUTES[i] ?? PRE.streamMark}${PRE.guess.unknown}` : PRE.streamMark;
        const tw = c.measureText(label).width;
        const dy = W.night ? -18 - (i % 3) * 22 : -14;
        // the label stays inside the frame (its leader still starts at the stream head)
        const lxc = Math.min(Math.max(q.x, M + tw / 2 + 6), cin.W - M - tw / 2 - 6);
        c.globalAlpha = a * smooth(seg(q.x, -TAG_EDGE_FADE, 0)) * smooth(seg(cin.W - q.x, -TAG_EDGE_FADE, 0));
        if (W.night) {
          c.fillStyle = 'rgba(5,7,11,0.6)';
          c.fillRect(lxc - tw / 2 - 6, q.y + dy - 12, tw + 12, 18);
          c.strokeStyle = HUD.blue;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(q.x, q.y);
          c.lineTo(lxc, q.y + dy + 6);
          c.stroke();
        }
        c.fillStyle = W.night ? HUD.blue : HUD.bone;
        c.textAlign = 'center';
        c.fillText(label, lxc, q.y + dy + 2);
        c.restore();
      });
    }
  }

  if (shot === 'crane') {
    const a = smooth(seg(t, T.go - 0.05, T.go + 0.3));
    verdict(cin, M, B - 40, 'easy', t, T.go, { label: SHARED.chip.easy, sub: W.night ? PRE.destChip.pre2 : PRE.destChip.pre1, align: 'left', scale: sc });
    // the tally that makes the claim
    const n = W.ws.rivulets.length;
    const k = smooth(seg(t, T.l2[0], T.go));
    const done = Math.floor(n * k);
    c.save();
    c.globalAlpha = a * A;
    c.textAlign = 'right';
    mono(c, 12, 500);
    c.fillStyle = HUD.blue;
    const xr = cin.W - M;
    const TA = PRE.tally;
    c.fillText(W.night ? TA.pre2.traced : TA.pre1.traced, xr, B - 62);
    mono(c, 30, 300);
    c.fillStyle = HUD.bone;
    c.fillText(W.night ? TA.pre2.count : done.toLocaleString('en-US'), xr, B - 30);
    mono(c, 12, 500);
    c.fillStyle = HUD.blue;
    c.fillText(W.night ? TA.pre2.end : TA.pre1.end, xr, B - 6);
    mono(c, 30, 300);
    c.fillStyle = HUD.bone;
    c.fillText(W.night ? TA.pre2.all : TA.pre1.all(done.toLocaleString('en-US')), xr, B + 26);
    c.restore();
    // a callout on the sea (day); the basin label is in the scene at night
    if (!W.night) {
      const q = cin.project(v3(SEA_C.x, 0.2, SEA_C.z));
      if (q.visible) {
        c.save();
        c.globalAlpha = a * A;
        c.strokeStyle = HUD.blue;
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(q.x, q.y, 22, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(q.x + 16, q.y - 16);
        c.lineTo(q.x + 70, q.y - 64);
        c.lineTo(q.x + 96, q.y - 64);
        c.stroke();
        mono(c, 13, 500);
        const tw = c.measureText(PRE.sea.label).width;
        c.fillStyle = HUD.blue;
        c.fillRect(q.x + 100, q.y - 75, tw + 16, 19);
        c.fillStyle = '#05070b';
        c.fillText(PRE.sea.label, q.x + 108, q.y - 61);
        mono(c, 11);
        c.fillStyle = HUD.dim;
        c.fillText(PRE.sea.sub, q.x + 108, q.y - 40);
        c.restore();
      }
    }
  }

  // (the dive has no readouts: its ELEVATION counter was invented numbers and GRADIENT ↓ DOWNHILL only repeated the
  // sung "downhill"; label review, 2026-10-29)

  // pre2: route tags ride the streams; the rule that moves them
  if (W.night && shot !== 'ridge') {
    const progress = (r: Route, i: number) => {
      // tags ride the last stretch of each route into the basin (staggered so they don't stack)
      const k = seg(t, T.cCrane - 0.4, T.know);
      const end = r.len - 9 - (i % 3) * 3.5;
      return lerp(end - 26, end, Math.pow(k, 0.8));
    };
    const title = TAG_CLEAR_TITLE >= 0 ? titleRect(cin, W) : null;
    W.routes.forEach((r, i) => {
      const s = progress(r, i);
      const p2 = pathAt(r.p, r.s, s);
      const q = cin.project(v3(p2.x, W.ws.height(p2.x, p2.y) + 0.3, p2.y));
      if (!q.visible || q.x < -50 || q.x > cin.W + 50) return;
      // tags step aside while the roadmap is up
      const PS = paperState(T, t);
      const paperUp = shot === 'map' ? smooth(seg(t, PS.tIn, PS.tOpen0)) * (1 - smooth(seg(t, PS.tGo, PS.tGo + 0.35))) : 0;
      const a = (shot === 'crane' ? smooth(seg(t, T.cCrane + 0.1 + i * 0.07, T.cCrane + 0.5 + i * 0.07)) : 1) * A * (1 - paperUp);
      if (a <= 0.01) return;
      c.save();
      c.globalAlpha = a * smooth(seg(q.x, -TAG_EDGE_FADE, 0)) * smooth(seg(cin.W - q.x, -TAG_EDGE_FADE, 0));
      c.fillStyle = HUD.blue;
      c.beginPath();
      c.arc(q.x, q.y, 3, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = HUD.blue;
      c.lineWidth = 1;
      mono(c, portrait ? 11 : 12, 500);
      const tw = c.measureText(r.name).width;
      const left = q.x < cin.W / 2;
      const ly = q.y - 22;
      // the box sits beside the point, clamped inside the frame; the leader runs to its near edge
      const bx = Math.min(Math.max(left ? q.x - 18 - tw - 12 : q.x + 18, M), cin.W - M - tw - 12);
      // ... and never on the sea's title block (TAG_CLEAR_TITLE): a tag riding across it fades out as it comes within
      // the margin and back in once it is clear (moving it above or below made it jump mid-shot)
      if (title) {
        const g = TAG_CLEAR_TITLE * (Math.min(cin.W, cin.H) / 1080);
        const [x0, y0, x1, y1] = title;
        const sepX = Math.max(x0 - (bx + tw + 12), bx - x1);
        const sepY = Math.max(y0 - (ly + 7), ly - 10 - y1);
        const clear = smooth(seg(Math.max(sepX, sepY), 0, g + 6));
        if (clear <= 0.01) {
          c.restore();
          return;
        }
        c.globalAlpha *= clear;
      }
      // ... nor on the read-along's rows in 16:9 (TAG_CLEAR_LYRIC_L), the same way
      if (TAG_CLEAR_LYRIC_L.on && !portrait && shot === TAG_CLEAR_LYRIC_L.shot && i === TAG_CLEAR_LYRIC_L.route) {
        const g = TAG_CLEAR_LYRIC_L.fade * (Math.min(cin.W, cin.H) / 1080);
        const [x0, x1] = [TAG_CLEAR_LYRIC_L.x[0] * cin.W, TAG_CLEAR_LYRIC_L.x[1] * cin.W];
        const [y0, y1] = [TAG_CLEAR_LYRIC_L.y[0] * cin.H, TAG_CLEAR_LYRIC_L.y[1] * cin.H];
        const sepX = Math.max(x0 - (bx + tw + 12), bx - x1);
        const sepY = Math.max(y0 - (ly + 7), ly - 10 - y1);
        const clear = smooth(seg(Math.max(sepX, sepY), 0, g));
        if (clear <= 0.01) {
          c.restore();
          return;
        }
        c.globalAlpha *= clear;
      }
      const lx = left ? bx + tw + 12 : bx;
      c.beginPath();
      c.moveTo(q.x, q.y);
      c.lineTo(lx, ly);
      c.stroke();
      c.fillStyle = 'rgba(111,160,255,0.92)';
      c.fillRect(bx, ly - 10, tw + 12, 17);
      c.fillStyle = '#05070b';
      c.fillText(r.name, bx + 6, ly + 3);
      c.restore();
    });
    // (no FLOW RULE · GRADIENT DESCENT caption: jargon and a formula a lay viewer can't use; label review, 2026-10-29)
  }
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    const t0 = performance.now();
    const w = await build(ctx);
    worlds.set(ctx.id, w);
    times.set(ctx.id, timesFor(ctx));
    ctx.group.add(w.root);
    console.warn(`[${ctx.id}] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },
  update(ctx, sub) {
    const W = worlds.get(ctx.id);
    const T = times.get(ctx.id);
    if (!W || !T) return;
    pose(ctx, W, T, sub.t, sub.frameT);
  },
  hud(ctx, t) {
    const W = worlds.get(ctx.id);
    const T = times.get(ctx.id);
    if (!W || !T) return;
    hudDraw(ctx, W, T, t);
  },
  samples(ctx, t) {
    const T = times.get(ctx.id);
    if (!T) return 8;
    const s = shotAt(T, t);
    if (s === 'dive') return 20;
    if (s === 'ridge') return 16;
    if (s === 'crane') return 16;
    return 14;
  },
  lyrics(ctx, t) {
    const T = times.get(ctx.id);
    const portrait = ctx.cin.portrait;
    if (!T) return { place: 'high' };
    const s = shotAt(T, t);
    const white = s === 'dive' ? whiteK(T, t) : 0;
    // dawn (pre1): dark ink on the pale mist of the ridge and the dive; night theme over the mountain band
    // (PALE_INK: also where the line sits on pale dawn sky or dune instead of the mountains)
    const dawn = !worlds.get(ctx.id)?.night;
    const pale = dawn && (s === 'ridge' || s === 'dive' || (PALE_INK && portrait && s === 'map') || (DAWN_INK && (s === 'crane' || s === 'map')));
    return {
      place: portrait ? 0.15 : 0.14,
      theme: white > WHITEOUT.inkAt || pale ? 'paper' : 'night',
      scale: portrait ? 1.05 : 1.12,
    };
  },
};
export default section;
