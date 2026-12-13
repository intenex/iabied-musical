import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { LABEL_INK } from './label-ink.ts';
import { verdict } from '../../../kit/verdict.ts';
import { text3d, whenSynced, type Text3D } from '../../../kit/text3d.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, easeOutBack, hit, shake, lerp, clamp01, hash } from '../../../kit/anim.ts';
import { flyerUniforms, buildFlyer1903, buildGlider1901, buildRail, type WrightMachine, type FlyerU } from '../../../heroes/flyer.ts';
import { duneUniforms, duneMesh, DuneSky, SandDrift, duneH, duneN, shadowCaster, HILL, CREST, type DuneU } from './v2-dunes.ts';
import { restGlider, clearWreck, SunShadow } from './v2-wreck.ts';
import { tapeTexture, cardTexture, blueprintTexture, stampTexture, Sheet, type Tape, type CardSpec } from './v2-paper.ts';
import { Build } from './v2-build.ts';
import { DESK_LAMP, copyOcc, deskMaterial, setOcc, steelRule } from './v2-desk.ts';
import { SHARED, V2 } from '../copy.ts';

/**
 * VERSE 2: KITTY HAWK. Book (Intro): in 1901 Wilbur Wright, fed up with the
 * glider, told Orville that man would not fly for a thousand years; in 1903
 * they flew. Even the builders can't call the WHEN. But what physics allows,
 * someone builds: flight, nuclear energy, the crewed Moon rocket, all called
 * in advance. And the brain proves thinking matter is possible.
 *
 *  glider    dusk on the dunes, the 1901 glider nose-down after a bad hop
 *  tape      a typed strip: from Wilbur, to Orville, (sigh)
 *  quote     "Man won't fly for a thousand years" in the dusk sky; FORECAST 1000 YEARS
 *  flyer     17 Dec 1903: the Flyer lifts off its rail; the forecast is struck: 2
 *  corridor  a wall of wrong forecasts; the AI jumps light up the timeline; past 2025, fog. HARD CALL: WHEN
 *  prints    blueprints stamped CALLED IN ADVANCE; then the brain: EXISTENCE PROOF · 1.4 KG
 *  build     the brain's lines rise into a datacenter. EASY CALL: SOMEBODY BUILDS IT
 *
 * Words on screen (cards, blueprints, the tape, the quote): copy.ts (V2).
 * Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** each cut leads its line's first word by: tape ("Told"), quote ("Man"), flyer ("Nineteen-oh-three"), corridor ("Nobody"), prints ("But"), build ("Somebody") */
/** the prints' light (v2-desk.ts has the lamp itself): the table's lamp, and on the blueprints the lamp, the soft key and their own glow */
const PRINTS_LIGHT = { table: 3.0, sheetLamp: 3.2, sheetKey: 0.15, sheetEmis: 0.06 };
/** the steel rule along the far edge of the prints (table units: x, z of its centre, length, yaw) */
const PRINTS_RULE = { x: 0.15, z: -1.42, len: 2.7, yaw: 0.035 };
const CUT_LEAD = { tape: 0.05, quote: 0.06, flyer: 0.04, corridor: 0.05, prints: 0.05, build: 0.05 };
/** the build's EASY CALL chip starts riffling this long before "does", so it slams home on the word */
const BUILD_CHIP_LEAD = 0.25;
/** the base grade (shots set exposure; the build flashes on "does") */
const GRADE = { bloom: 0.38, vignette: 0.5, contrast: 1.1, grain: 0.05, halation: 0.3 };
/**
 * the corridor's lateral track keeps its word-keyed stops (keys in pose()), smoothed through a raised-cosine
 * window this wide (s) over CORR_CAM_TAPS samples, so it glides instead of kinking at every key (mv-01, 2026-10-23)
 */
const CORR_CAM_WIN = 0.9;
const CORR_CAM_TAPS = 31;
/**
 * each lit AI jump's beam stands on the engraved plate and lights it (mv7-01, 2026-11-02): a pool of the beam's blue
 * at its foot (radius `r`, units), its engraved lines catching it (`i`: linear brightness of a lit line at the foot;
 * `fill`: the share that lights the plate between the lines), spilling `spill` units toward the viewer, so the floor
 * carries the timeline's story (it read as a plain dark glossy floor)
 */
const CORR_POOL = { r: 0.75, i: 0.5, fill: 0.25, spill: 2.4 };
/**
 * the quote shot's camera (mv7-01, 2026-11-04): it pushes in toward the wreck, rising `rise` m and tilting its aim up
 * `tilt` m over the shot (both were 0.8 / 1.0: the glider sank into the lyric band as it grew), aimed `drop` m (16:9,
 * 9:16) below the sky so the glider rides above the sung line instead of under it; the sky quote and the sun rise with it
 */
const QUOTE_CAM = { rise: 0, tilt: 0, drop: { land: 3.2, port: 1.8 } };
/**
 * CALLED IN ADVANCE on a blueprint: its centre on the sheet (sheet units from the centre, x right, y up; a sheet is 1.4 x 1.0
 * with its title block in the lower right, x 0.23..0.67, y -0.47..-0.35). Clear of the title block: it was stamped across
 * NUCLEAR ENERGY and CREWED MOON ROCKET (mv8-01, 2026-11-06).
 */
const PRINT_STAMP = { x: 0.06, y: -0.17 };
/** the sky quote's type: `glow`, its brightness over the sun's haze; a soft dark edge so "thousand" holds on the glow behind it (`edge` width, `blur`, `opacity`) (mv8-01, 2026-11-06) */
const QUOTE_TYPE = { glow: 1.5, edge: '22%', blur: '35%', opacity: 0.5 };
/** the flyer shot's gauge (on the bright morning sky): its centre (9:16 in the deep blue top right of the frame, where it no longer met the wing) and the soft shade behind it */
const FLYER_GAUGE = { xL: 330, yL: 0.52, xP: 250, yP: 0.2, shadeL: 0.42, shadeP: 0.12 };
/** the quote shot's forecast gauge: its centre's height (share of the frame) in 16:9 and 9:16 (9:16 was 0.62: its label met the glider's wingtip once the glider rode higher) */
const QUOTE_GAUGE_Y = { land: 0.7, port: 0.56 };
/** the tape shot's lyric (share of the frame's height): 16:9 on the dark sand under the lower wing (it was 0.17, on the typed strip's top edge and the upper wing); 9:16 in the sky above the wing */
const TAPE_LYRIC_PLACE = { land: 0.86, port: 0.2 };
/**
 * 9:16's flyer shot ("Nineteen-oh-three, they're in the sky"): the read-along lies on the pale rippled sand, where the
 * night theme's unsung words were pale grey on pale grey (86.5-88.2; critic8 #9, sweep 10 round 8); dark ink ('paper')
 * reads on the sand, as on the tape shot's sky. 'night' = before; `&flyink=0` on the studio URL shows it
 */
const FLYER_LYRIC_THEME_P: 'paper' | 'night' =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('flyink') === '0' ? 'night' : 'paper';
/**
 * 16:9's flyer shot: the same line lies on the same mid-grey rippled sand, where the night theme's unsung words were
 * grey on grey and the sung ones held only by their shadow (86.5-88.2; critic9 defect 2, sweep 10 round 9). Dark ink,
 * as 9:16 has it. 'night' = before; `&flyinkl=0` on the studio URL shows it
 */
const FLYER_LYRIC_THEME_L: 'paper' | 'night' =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('flyinkl') === '0' ? 'night' : 'paper';
/**
 * 9:16's tape shot: the read-along in the sky above the wing takes this theme. White words there needed the kit's dark
 * pad, which showed as a grey oval smudge on the pale grey sky (80.5-82.2; critic3 #5, sweep 10 round 3); dark ink
 * ('paper') reads on the sky without one. 'night' = before; `&tapeink=0` on the studio URL shows it
 */
const TAPE_LYRIC_THEME_P: 'paper' | 'night' =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('tapeink') === '0' ? 'night' : 'paper';

// ---------------------------------------------------------------- timing
interface Times {
  D0: number;
  end: number;
  l1: number[];
  l2: number[];
  l3: number[];
  l4: number[];
  l5: number[];
  l6: number[];
  l7: number[];
  l8: number[];
  cTape: number;
  cQuote: number;
  cFlyer: number;
  cCorr: number;
  cPrints: number;
  cBuild: number;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const D0 = c.T(sec.bar);
  const end = c.T(sec.bar + sec.bars);
  const bar = (k: number) => c.T(sec.bar + k);
  const L = c.linesIn(ctx.id);
  const ws = (p: string, fb: number[]) => {
    const l = L.find((x) => norm(x.text).startsWith(p));
    return l && l.words.length ? l.words.map((w) => w.t0) : fb;
  };
  const spread = (b: number, n: number, len = 0.8) => Array.from({ length: n }, (_, i) => bar(b + (i / n) * len));
  const l1 = ws('nineteenohone', spread(0.02, 3));
  const l2 = ws('toldhis', spread(1.1, 6));
  const l3 = ws('manwont', spread(2.22, 7, 1.6));
  const l4 = ws('nineteenohthree', spread(4.21, 5));
  const l5 = ws('nobodyever', spread(5.2, 5));
  const l6 = ws('thewhenisfog', spread(6.17, 7));
  const l7 = ws('butifphysics', spread(7.11, 6));
  const l8 = ws('somebodybuilds', spread(8.09, 5));
  return {
    D0,
    end,
    l1,
    l2,
    l3,
    l4,
    l5,
    l6,
    l7,
    l8,
    cTape: l2[0] - CUT_LEAD.tape,
    cQuote: l3[0] - CUT_LEAD.quote,
    cFlyer: l4[0] - CUT_LEAD.flyer,
    cCorr: l5[0] - CUT_LEAD.corridor,
    cPrints: l7[0] - CUT_LEAD.prints,
    cBuild: l8[0] - CUT_LEAD.build,
  };
}
type Shot = 'glider' | 'tape' | 'quote' | 'flyer' | 'corridor' | 'prints' | 'build';
function shotAt(T: Times, t: number): Shot {
  if (t < T.cTape) return 'glider';
  if (t < T.cQuote) return 'tape';
  if (t < T.cFlyer) return 'quote';
  if (t < T.cCorr) return 'flyer';
  if (t < T.cPrints) return 'corridor';
  if (t < T.cBuild) return 'prints';
  return 'build';
}

// ---------------------------------------------------------------- world
const G_POS = new THREE.Vector3(-21, 0, -46);
/** sub-frames (aperture samples) for the tape shot's shallow focus */
const TAPE_SAMPLES = 40;
/** half-size (m) of the fine sand patch under the wreck */
const WRECK_PATCH = 10;
const DUSK_SUN = new THREE.Vector3(-0.94, 0.17, -0.34).normalize();
function pickGliderSpot() {
  // the most sun-facing gentle slope near the hill's foot (so the sand around the wreck catches the light)
  let best = -1;
  for (let x = -34; x <= -8; x += 1)
    for (let z = -52; z <= -28; z += 1) {
      const n = duneN(x, z);
      if (n.y < 0.93) continue;
      const s = n.dot(DUSK_SUN) - 0.004 * Math.hypot(x + 21, z + 40);
      if (s > best) {
        best = s;
        G_POS.set(x, 0, z);
      }
    }
}
/** the timeline runs along +x: 1900-2010 compressed on the left, then a year every 0.55 m */
const yx = (y: number) => (y < 2010 ? -2.6 + ((y - 1900) / 110) * 2.6 : (y - 2010) * 0.75);
const MILESTONES = V2.milestones.map((m) => ({ ...m, x: yx(Number(m.y)) }));
const FOG_X = yx(2025.6);

interface World {
  du: DuneU;
  fu: FlyerU;
  dunes: THREE.Mesh;
  sky: DuneSky;
  sand: SandDrift;
  glider: WrightMachine;
  /** the fine sand under the wreck (its furrows and heaps need a finer mesh than the dunes') */
  patch: THREE.Mesh;
  gShadow: SunShadow;
  figure: THREE.Mesh;
  flyer: WrightMachine;
  fShadow: ReturnType<typeof shadowCaster>;
  rail: ReturnType<typeof buildRail>;
  tape: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; tape: Tape; tokens: string[] };
  quote: { words: Text3D[]; root: THREE.Group };
  space: THREE.Group;
  void: THREE.Mesh;
  corridor: { root: THREE.Group; rail: THREE.Mesh; railMat: THREE.ShaderMaterial; floorMat: THREE.ShaderMaterial; cards: Sheet[]; hero: Sheet[]; marks: { beam: THREE.Mesh; mat: THREE.ShaderMaterial; label: Text3D; sub: Text3D }[]; fog: THREE.Mesh[]; fogMat: THREE.ShaderMaterial; years: Text3D[] };
  prints: { root: THREE.Group; table: THREE.Mesh; rule: THREE.Mesh; sheets: Sheet[]; stamps: Sheet[] };
  build: Build;
}
let world: World | null = null;
let TT: Times | null = null;

function voidMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uInvPV: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uTop: { value: new THREE.Color(0.012, 0.018, 0.035) }, uBot: { value: new THREE.Color(0.002, 0.003, 0.006) }, uGlow: { value: new THREE.Color(0.02, 0.04, 0.09) }, uGlowDir: { value: new THREE.Vector3(0, 0.05, -1).normalize() } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: /* glsl */ `uniform mat4 uInvPV; uniform vec3 uCamPos, uTop, uBot, uGlow, uGlowDir; varying vec2 vUv;
      void main(){ vec4 wp = uInvPV * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); wp /= wp.w; vec3 rd = normalize(wp.xyz - uCamPos);
        vec3 c = mix(uBot, uTop, smoothstep(-0.4, 0.6, rd.y)); float g = max(dot(rd, uGlowDir), 0.0); c += uGlow * (pow(g, 6.0) + 2.0 * pow(g, 40.0));
        gl_FragColor = vec4(c, 1.0); }`,
    depthTest: false,
    depthWrite: false,
  });
}

function fogCardMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(0.11, 0.13, 0.17) }, uAmt: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uTime, uAmt; uniform vec3 uCol; varying vec2 vUv; varying vec3 vW;
      float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ float s = 0.0, a = 0.5; for(int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main(){
        vec2 q = vW.xy * 0.35 + vec2(uTime * 0.08 + vW.z * 0.31, uTime * 0.02);
        float d = smoothstep(0.32, 0.85, fb(q)) ;
        float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        float a = d * edge * uAmt;
        gl_FragColor = vec4(uCol * (0.8 + 0.6 * d), a * 0.55);
      }`,
    transparent: true,
    depthWrite: false,
  });
}

function railGlowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uFogX: { value: FOG_X }, uTime: { value: 0 }, uHead: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uFogX, uTime, uHead; varying vec3 vW; varying vec2 vUv;
      void main(){ float core = exp(-pow((vUv.y - 0.5) * 7.0, 2.0));
        float fog = exp(-max(0.0, vW.x - uFogX) * 0.45);
        float tick = smoothstep(0.9, 1.0, fract(vW.x / 0.75 + 0.5)) * step(0.0, vW.x) * 0.8;
        vec3 c = vec3(0.3, 0.55, 1.2) * (core * 1.4 + tick * core) * fog;
        gl_FragColor = vec4(c, 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function figureGeometry() {
  // a man in a short coat and a flat cap, fed up: hands on his hips, elbows out, legs apart, the sky through the gaps. A
  // silhouette 80 px tall behind the lens's blur, so the shape does the work (the arms-down figure read as a cone on a stick)
  const limb = (x0: number, y0: number, x1: number, y1: number, r0: number, r1 = r0, z = 0) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    return new THREE.CylinderGeometry(r1, r0, L, 8).rotateZ(-Math.atan2(dx, dy)).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  };
  const ball = (x: number, y: number, r: number) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, 0);
  const parts: THREE.BufferGeometry[] = [
    // legs and boots
    limb(0.1, 0.92, 0.19, 0.06, 0.085, 0.06),
    limb(-0.1, 0.92, -0.19, 0.06, 0.085, 0.06),
    new THREE.BoxGeometry(0.13, 0.07, 0.26).translate(0.2, 0.035, 0.03),
    new THREE.BoxGeometry(0.13, 0.07, 0.26).translate(-0.2, 0.035, 0.03),
    // the coat: broad at the shoulders, in at the waist, a short skirt over the hips
    new THREE.CylinderGeometry(0.235, 0.165, 0.46, 10).scale(1, 1, 0.62).translate(0, 1.26, 0),
    new THREE.CylinderGeometry(0.165, 0.2, 0.26, 10).scale(1, 1, 0.68).translate(0, 0.92, 0),
    ball(0.21, 1.47, 0.07),
    ball(-0.21, 1.47, 0.07),
    // arms: shoulder to elbow, elbow to the hip
    limb(0.23, 1.46, 0.43, 1.2, 0.058, 0.048),
    limb(0.43, 1.2, 0.2, 1.0, 0.046, 0.04),
    ball(0.43, 1.2, 0.05),
    limb(-0.23, 1.46, -0.43, 1.2, 0.058, 0.048),
    limb(-0.43, 1.2, -0.2, 1.0, 0.046, 0.04),
    ball(-0.43, 1.2, 0.05),
    // neck, head, a flat cap with its peak
    new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8).translate(0, 1.54, 0),
    new THREE.SphereGeometry(0.105, 12, 10).scale(0.95, 1.08, 1).translate(0, 1.66, 0),
    new THREE.CylinderGeometry(0.125, 0.115, 0.05, 12).translate(0, 1.76, 0),
    new THREE.BoxGeometry(0.17, 0.02, 0.12).translate(0.07, 1.74, 0.06),
  ];
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  for (const p of parts) {
    const n = p.index ? p.toNonIndexed() : p;
    const a = n.getAttribute('position');
    for (let i = 0; i < a.count; i++) pos.push(a.getX(i), a.getY(i), a.getZ(i));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const GENERIC: CardSpec[] = V2.cards;

const FIG_POS = new THREE.Vector3();
/** Wilbur stands on the skyline beside the wreck: march out along a bearing from the glider shot's camera and take the terrain point with the highest elevation angle (so the sky is behind him) */
function placeFigure() {
  const sunXZ = new THREE.Vector2(DUSK_SUN.x, DUSK_SUN.z).normalize();
  const side = new THREE.Vector2(-sunXZ.y, sunXZ.x);
  const cx = G_POS.x - sunXZ.x * 5.25 + side.x * 11.5;
  const cz = G_POS.z - sunXZ.y * 5.25 + side.y * 11.5;
  const cy = duneH(cx, cz) + 1.7;
  const toG = new THREE.Vector2(G_POS.x - cx, G_POS.z - cz).normalize();
  // screen-right of the camera looking along toG is (-toG.y, toG.x): stand him up-right of the wreck
  const right = new THREE.Vector2(-toG.y, toG.x);
  const dir = toG.clone().addScaledVector(right, Math.tan(0.2)).normalize();
  const D = 44;
  const x = cx + dir.x * D;
  const z = cz + dir.y * D;
  // raise a dune crest there whose top sits above the camera's eyeline, so he is seen against the sky
  const base = duneH(x, z);
  CREST.x = x;
  CREST.z = z;
  CREST.r = 11;
  CREST.h = Math.max(0, cy + 0.35 - base);
  FIG_POS.set(x, duneH(x, z), z);
}

async function build(ctx: SectionCtx): Promise<World> {
  const root = ctx.group;
  pickGliderSpot();
  placeFigure();
  // ---- the dunes
  const du = duneUniforms();
  const sky = new DuneSky(du);
  const dunes = duneMesh(du, 460, 620, { x: -20, z: -60 });
  const sand = new SandDrift(16000, 24);
  root.add(sky.mesh, dunes, sand.mesh);
  // ---- the machines
  const fu = flyerUniforms();
  const glider = buildGlider1901(fu);
  // nobody lies on the wreck: Wilbur has walked off to the crest (the HUD's WILBUR); the hero's prone pilot (its one
  // dark mesh) showed through the backlit muslin and crossed the wing in the tape shot
  const pilot = glider.group.children.find((o) => (o as THREE.Mesh).material === glider.mats[3]);
  if (pilot) glider.group.remove(pilot);
  root.add(glider.group);
  const gShadow = new SunShadow(glider.group);
  const patch = duneMesh(du, 2 * WRECK_PATCH, 500, { x: G_POS.x, z: G_POS.z }, true);
  root.add(patch);
  const figure = new THREE.Mesh(figureGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.006, 0.006, 0.008) }));
  figure.frustumCulled = false;
  root.add(figure);
  const flyer = buildFlyer1903(fu);
  root.add(flyer.group);
  const fShadow = shadowCaster(flyer.group, 0.5);
  root.add(fShadow.group);
  const rail = buildRail(fu, 18.3);
  root.add(rail.group);
  // ---- the typed strip
  const tokens = V2.tape;
  const tape = tapeTexture(tokens);
  const tapeW = 2.4;
  const tapeH = tapeW / 18;
  const tapeMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { tInk: { value: tape.tex }, uReveal: { value: 0 }, uWin0: { value: 0 }, uWin1: { value: 1 }, uKey: { value: new THREE.Vector3(0.3, 0.5, 0.8).normalize() }, uLight: { value: new THREE.Color(1, 0.94, 0.85) }, uBack: { value: new THREE.Color(0.9, 0.8, 0.65) }, uBackI: { value: 0.5 } },
    vertexShader: /* glsl */ `uniform float uWin0, uWin1; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ vUv = vec2(mix(uWin0, uWin1, 1.0 - uv.x), 1.0 - uv.y); vec3 p = position; p.z += 0.04 * pow(uv.x - 0.5, 2.0) * 4.0; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform sampler2D tInk; uniform float uReveal, uBackI; uniform vec3 uKey, uLight, uBack; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 paper = vec3(0.78, 0.72, 0.585);
        float ink = texture2D(tInk, vUv).r < 0.5 ? 0.0 : 1.0;
        vec4 tx = texture2D(tInk, vUv);
        float dark = 1.0 - dot(tx.rgb, vec3(0.333));
        float shown = step(vUv.x, uReveal);
        vec3 alb = mix(paper, tx.rgb, shown);
        float dif = max(dot(n, uKey), 0.0);
        vec3 col = alb * (uLight * (0.15 + 0.85 * dif)) + alb * uBack * uBackI * 0.3;
        // the edge of the strip catches the light
        col *= 0.9 + 0.1 * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        gl_FragColor = vec4(col, 1.0); }`,
  });
  const tapeMesh = new THREE.Mesh(new THREE.PlaneGeometry(tapeW, tapeH, 40, 2), tapeMat);
  tapeMesh.frustumCulled = false;
  root.add(tapeMesh);
  // ---- the quote, word by word in the dusk sky
  const qroot = new THREE.Group();
  const qwords = V2.quote;
  const words = qwords.map((w, i) => text3d(w, { font: 'serifItalic', size: i >= 4 ? 4.6 : 3.4, color: 0xece6d8, intensity: QUOTE_TYPE.glow, anchorX: 'left', anchorY: 'baseline', outlineWidth: QUOTE_TYPE.edge, outlineColor: 0x070c1c }));
  for (const w of words) {
    (w as any).outlineBlur = QUOTE_TYPE.blur;
    (w as any).outlineOpacity = QUOTE_TYPE.opacity;
    qroot.add(w);
  }
  root.add(qroot);
  await Promise.all(words.map(whenSynced));
  // lay out two lines: “Man won’t fly / for a thousand years”
  const wOf = (t: Text3D) => {
    const b = t.textRenderInfo!.blockBounds;
    return b[2] - b[0];
  };
  const gap = 1.1;
  const line1 = words.slice(0, 3);
  const line2 = words.slice(3);
  const w1 = line1.reduce((s, w) => s + wOf(w), 0) + gap * 2;
  const w2 = line2.reduce((s, w) => s + wOf(w), 0) + gap * 2;
  let x = -w1 / 2;
  for (const w of line1) {
    w.position.set(x, 5.2, 0);
    (w as any).userData.home = w.position.clone();
    x += wOf(w) + gap;
  }
  x = -w2 / 2;
  for (const w of line2) {
    w.position.set(x, 0, 0);
    (w as any).userData.home = w.position.clone();
    x += wOf(w) + gap;
  }
  // ---- the abstract space: corridor of forecasts, timeline, fog
  const space = new THREE.Group();
  root.add(space);
  const vmat = voidMaterial();
  const vmesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), vmat);
  vmesh.frustumCulled = false;
  vmesh.renderOrder = -10;
  const pv = new THREE.Matrix4();
  vmesh.onBeforeRender = (_r, _s, camera) => {
    camera.updateMatrixWorld();
    vmat.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    vmat.uniforms.uInvPV.value.copy(pv).invert();
  };
  space.add(vmesh);
  const corr = new THREE.Group();
  space.add(corr);
  const railMat = railGlowMaterial();
  const railMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.12, 400, 1).rotateX(-Math.PI / 2).translate(10, 0.002, 0), railMat);
  railMesh.frustumCulled = false;
  corr.add(railMesh);
  // the floor: a dark engraved plate. White-line hatching along the timeline (the film's engraving), thicker where
  // the light falls (the rail, each lit year), finer and darker toward the wall and the fog; it still mirrors the wall
  const floorMat = new THREE.ShaderMaterial({
    uniforms: { uFogX: { value: FOG_X }, uMarks: { value: MILESTONES.map((m) => m.x) }, uLit: { value: MILESTONES.map(() => 0) }, uPool: { value: new THREE.Vector4(CORR_POOL.r, CORR_POOL.i, CORR_POOL.fill, CORR_POOL.spill) } },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uFogX; uniform float uMarks[${MILESTONES.length}]; uniform float uLit[${MILESTONES.length}]; uniform vec4 uPool; varying vec3 vW;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      // an engraved line of width w (0..1 of the pitch); far away it melts into its average tone
      float ln(float f, float w){ float fw = max(fwidth(f), 1e-5); float x = abs(fract(f) - 0.5); float L = 1.0 - smoothstep(w * 0.5 - fw, w * 0.5 + fw, x); return mix(L, w, smoothstep(0.3, 0.7, fw)); }
      void main(){
        // the light on the plate: the rail's glow, and a pool under each AI jump once it is lit
        float tone = 0.22 + 0.5 * exp(-abs(vW.z) * 0.8);
        for(int i = 0; i < ${MILESTONES.length}; i++) tone += uLit[i] * 0.55 * exp(-pow((vW.x - uMarks[i]) / 0.9, 2.0)) * exp(-abs(vW.z) * 0.6);
        tone *= exp(-max(0.0, vW.x - uFogX) * 0.5);
        tone = clamp(tone, 0.0, 1.0);
        // the burin wobbles a little: lines along x, pitch 0.05, width by tone
        float wob = (vn(vec2(vW.x * 0.7, vW.z * 3.0)) - 0.5) * 0.35;
        float L = ln(vW.z / 0.05 + wob, mix(0.05, 0.42, tone));
        // in the darkest plate a second, finer cut across at a slant
        L = max(L, ln((vW.x * 0.26 + vW.z) / 0.035, 0.08) * 0.35 * (1.0 - smoothstep(0.05, 0.3, tone)));
        float fade = exp(-abs(vW.z) * 0.26) * exp(-max(0.0, vW.x - uFogX) * 0.5);
        vec3 col = vec3(0.004, 0.006, 0.011) + vec3(0.42, 0.5, 0.66) * L * (0.1 + 0.3 * tone) * fade;
        // each lit beam's own light on the plate at its foot (CORR_POOL): its engraved lines catch the blue, spilling toward us
        float pool = 0.0;
        for(int i = 0; i < ${MILESTONES.length}; i++){
          float dx = vW.x - uMarks[i];
          float dz = vW.z > 0.0 ? vW.z / (uPool.x + uPool.w) : vW.z / uPool.x;
          pool += uLit[i] * exp(-(dx * dx) / (uPool.x * uPool.x) - dz * dz);
        }
        col += vec3(0.35, 0.6, 1.3) * pool * uPool.y * (uPool.z + (1.0 - uPool.z) * L) * exp(-max(0.0, vW.x - uFogX) * 0.5);
        // a glossy black floor: the mirrored wall shows through, more at grazing angles
        vec3 vd = normalize(cameraPosition - vW);
        float a = mix(0.62, 0.9, clamp(vd.y * 1.6, 0.0, 1.0));
        gl_FragColor = vec4(col, a);
      }`,
    extensions: { derivatives: true } as never,
  });
  floorMat.transparent = true;
  floorMat.depthWrite = false;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2).translate(8, -0.002, 2), floorMat);
  floor.frustumCulled = false;
  corr.add(floor);
  const cardTex = GENERIC.map((s, i) => cardTexture(s, i < 2));
  // the receding wall of wrong forecasts behind the timeline
  const cards: Sheet[] = [];
  let k = 0;
  for (let row = 0; row < 9; row++)
    for (let col = 0; col < 31; col++) {
      const tex = cardTex[2 + (k % 4)];
      const s = new Sheet(tex, 0.9, 0.56, { seg: 4 });
      const z = -2.6 - Math.min(row, 4) * 1.25 - hash(k * 1.7) * 0.3;
      const x = -7 + col * 0.98 + (row % 2) * 0.45 + (hash(k * 2.3) - 0.5) * 0.2;
      s.mesh.position.set(x, 0.55 + (hash(k * 3.9) - 0.5) * 0.4 + row * 0.42, z);
      s.mesh.rotation.set(-0.05, (hash(k * 5.1) - 0.5) * 0.3, (hash(k * 6.7) - 0.5) * 0.12);
      corr.add(s.mesh);
      cards.push(s);
      k++;
    }
  // the two struck forecasts, on little stands on the timeline
  const hero = [new Sheet(cardTex[0], 2.1, 1.31, { seg: 8 }), new Sheet(cardTex[1], 2.1, 1.31, { seg: 8 })];
  hero[0].mesh.position.set(yx(1902) + 0.4, 1.05, 1.3);
  hero[0].mesh.rotation.set(-0.08, 0.16, 0.015);
  hero[1].mesh.position.set(yx(2015) + 0.2, 1.08, 1.3);
  hero[1].mesh.rotation.set(-0.08, -0.08, -0.02);
  for (const h of hero) {
    corr.add(h.mesh);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03).translate(0, 0.21, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.06, 0.08) }));
    stand.position.set(h.mesh.position.x, 0, h.mesh.position.z - 0.02);
    corr.add(stand);
  }
  // milestones: a beam of light and a label at each AI jump
  const marks = MILESTONES.map((m) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAmt: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uAmt; varying vec2 vUv; void main(){ vec2 uv = clamp(vUv, 0.0, 1.0); float core = exp(-pow((uv.x - 0.5) * 10.0, 2.0)); float fade = pow(1.0 - uv.y, 1.5); gl_FragColor = vec4(vec3(0.35, 0.6, 1.3) * core * fade * uAmt * 3.0, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 3.6).translate(0, 1.8, 0), mat);
    beam.position.set(m.x, 0, 0);
    beam.frustumCulled = false;
    const label = text3d(m.y, { font: 'display', size: 0.42, color: 0xdfe8ff, intensity: 1.6, anchorX: 'center', anchorY: 'bottom' });
    const sub = text3d(m.s, { font: 'monoMed', size: 0.12, color: 0x9fc0ff, intensity: 1.8, anchorX: 'center', anchorY: 'top', letterSpacing: 0.1 });
    const hy = 1.75 + (MILESTONES.indexOf(m) % 2) * 0.55;
    label.position.set(m.x, hy, 0);
    sub.position.set(m.x, hy - 0.05, 0);
    corr.add(beam, label, sub);
    return { beam, mat, label, sub };
  });
  const years: Text3D[] = [];
  for (const yr of V2.floorYears) {
    const t = text3d(yr > 2025 ? V2.future : String(yr), { font: 'monoMed', size: 0.11, color: 0xb8c8e8, intensity: 1.2, anchorX: 'center', anchorY: 'top', letterSpacing: 0.08 });
    t.position.set(yx(yr), 0.004, 0.14);
    t.rotation.set(-Math.PI / 2, 0, 0);
    corr.add(t);
    years.push(t);
  }
  const nowT = text3d(V2.now, { font: 'monoMed', size: 0.13, color: 0xdfe8ff, intensity: 2.0, anchorX: 'center', anchorY: 'top', letterSpacing: 0.12 });
  nowT.position.set(yx(2025.2), 0.004, 0.14);
  nowT.rotation.set(-Math.PI / 2, 0, 0);
  corr.add(nowT);
  years.push(nowT);
  await Promise.all([...marks.flatMap((m) => [whenSynced(m.label), whenSynced(m.sub)]), ...years.map(whenSynced)]);
  // the mirror world under the glossy floor: the forecast wall, the hero cards and the beams, flipped
  const refl = new THREE.Group();
  refl.scale.set(1, -1, 1);
  const mirror = (m: THREE.Mesh) => {
    const r = new THREE.Mesh(m.geometry, m.material);
    r.position.copy(m.position);
    r.quaternion.copy(m.quaternion);
    r.scale.copy(m.scale);
    r.frustumCulled = false;
    refl.add(r);
    return r;
  };
  for (const s2 of [...cards, ...hero]) mirror(s2.mesh);
  const reflBeams = marks.map((m) => mirror(m.beam));
  void reflBeams;
  corr.add(refl);
  // the fog bank: past now, the line runs into it
  const fogMat = fogCardMaterial();
  const fog: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.5), fogMat);
    m.position.set(FOG_X + 1.2 + i * 0.55 + hash(i * 2.3) * 0.3, 1.5 + (hash(i * 4.1) - 0.5) * 0.8, -1.5 + (hash(i * 7.7) - 0.5) * 5);
    m.frustumCulled = false;
    corr.add(m);
    fog.push(m);
  }
  // ---- the prints: a walnut drafting table in a lamp's pool (v2-desk.ts), a steel rule along the far edge
  const prints = new THREE.Group();
  space.add(prints);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), deskMaterial());
  table.position.set(0, -0.005, 0);
  table.frustumCulled = false;
  prints.add(table);
  const rule = steelRule(PRINTS_RULE.len, 0.1);
  rule.position.set(PRINTS_RULE.x, -0.002, PRINTS_RULE.z);
  rule.rotation.y = PRINTS_RULE.yaw;
  prints.add(rule);
  const kinds = ['flight', 'nuclear', 'moon', 'brain'] as const;
  const sheets = kinds.map((kd, i) => {
    const s = new Sheet(blueprintTexture(kd), 1.4, 1.0, { seg: 20, occ: true });
    s.u.uSelf.value = i;
    prints.add(s.mesh);
    return s;
  });
  const stampTex = stampTexture(V2.printStamp);
  const stamps = [0, 1, 2].map(() => {
    const s = new Sheet(stampTex, 0.62, 0.22, { seg: 2, transparent: true });
    s.u.uEmis.value = 0.25;
    prints.add(s.mesh);
    return s;
  });
  const buildObj = new Build(1.4, 1.0);
  prints.add(buildObj.group);
  return {
    du,
    fu,
    dunes,
    sky,
    sand,
    glider,
    patch,
    gShadow,
    figure,
    flyer,
    fShadow,
    rail,
    tape: { mesh: tapeMesh, mat: tapeMat, tape, tokens },
    quote: { words, root: qroot },
    space,
    void: vmesh,
    corridor: { root: corr, rail: railMesh, railMat, floorMat, cards, hero, marks, fog, fogMat, years },
    prints: { root: prints, table, rule, sheets, stamps },
    build: buildObj,
  };
}

// ---------------------------------------------------------------- looks
function duskLook(W: World) {
  const U = W.du;
  U.uSun.value.copy(DUSK_SUN);
  U.uLine.value.setRGB(0.93, 0.88, 0.78);
  U.uBase.value.setRGB(0.02, 0.019, 0.018);
  U.uSunCol.value.setRGB(1.0, 0.89, 0.78);
  U.uSunI.value = 0.95;
  U.uSky.value.setRGB(0.02, 0.03, 0.07);
  U.uFog.value.setRGB(0.06, 0.07, 0.11);
  U.uFogD.value = 0.005;
  U.uZen.value.setRGB(0.004, 0.009, 0.035);
  U.uHor.value.setRGB(0.1, 0.11, 0.16);
  U.uStars.value = 0.7;
  U.uClouds.value = 0.45;
  U.uWind.value.set(1, 0.15).normalize();
  const F = W.fu;
  F.uKey.value.copy(U.uSun.value);
  F.uKeyCol.value.setRGB(1.0, 0.88, 0.76);
  F.uKeyI.value = 0.7;
  F.uBack.value = 2.4;
  F.uAmb.value.setRGB(0.008, 0.012, 0.025);
  F.uRim.value.setRGB(0.35, 0.33, 0.38);
  F.uRimI.value = 0.35;
  F.uFog.value.setRGB(0.05, 0.055, 0.08);
  F.uFogD.value = 0.006;
  F.uReal.value = 0.55;
}
function morningLook(W: World) {
  // 17 Dec 1903: a low, cold winter sun raking in from the side; deep blue zenith, pale horizon
  const U = W.du;
  U.uSun.value.set(-0.76, 0.22, -0.62).normalize();
  U.uLine.value.setRGB(1.0, 0.86, 0.66);
  U.uBase.value.setRGB(0.035, 0.03, 0.026);
  U.uSunCol.value.setRGB(1.0, 0.86, 0.68);
  U.uSunI.value = 1.35;
  U.uSky.value.setRGB(0.03, 0.04, 0.07);
  U.uFog.value.setRGB(0.36, 0.42, 0.52);
  U.uFogD.value = 0.0042;
  U.uZen.value.setRGB(0.01, 0.04, 0.16);
  U.uHor.value.setRGB(0.4, 0.46, 0.55);
  U.uStars.value = 0;
  U.uClouds.value = 0.22;
  U.uWind.value.set(-1, -0.1).normalize();
  const F = W.fu;
  F.uKey.value.copy(U.uSun.value);
  F.uKeyCol.value.setRGB(1.0, 0.88, 0.72);
  F.uKeyI.value = 1.2;
  F.uBack.value = 2.4;
  F.uAmb.value.setRGB(0.05, 0.07, 0.12);
  F.uRim.value.setRGB(0.35, 0.45, 0.65);
  F.uRimI.value = 0.3;
  F.uFog.value.setRGB(0.36, 0.42, 0.52);
  F.uFogD.value = 0.0042;
  F.uReal.value = 1;
}

// ---------------------------------------------------------------- pose
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function gliderPose(W: World, renderer: THREE.WebGLRenderer) {
  // nose-down after a bad hop, pointing at the low sun: it rests on its skids and its uphill wingtip, which has
  // ploughed into the sand (v2-wreck.ts: the rest, the furrows and heaps, the sun shadow)
  const g = W.glider.group;
  const sun = W.du.uSun.value;
  const yaw = Math.atan2(sun.z, -sun.x) + Math.PI + 0.35;
  restGlider(g, G_POS.x, G_POS.z, yaw, W.du);
  W.du.uPatch.value.set(G_POS.x, G_POS.z, WRECK_PATCH, 1);
  W.gShadow.render(renderer, W.du, sun, g.localToWorld(new THREE.Vector3(0.4, 0.7, 0)));
}

/** where the Flyer is along the rail (x), its height and pitch, at time t */
function flyerState(T: Times, t: number) {
  const t0 = T.cFlyer;
  const tau = Math.max(0, t - t0);
  const liftT = (T.l4[1] ?? t0 + 1.0) - t0 - 0.45; // airborne by "they're"
  const v0 = 4.5;
  const a = 3.2;
  const x = 7.5 + v0 * tau + 0.5 * a * tau * tau;
  const up = Math.max(0, tau - liftT);
  const y = 0.56 + 1.7 * (1 - Math.exp(-up / 0.6)) * Math.min(1, up / 0.2) + 0.4 * up;
  const pitch = 0.1 * smooth(clamp01(up / 0.35)) - 0.03 * smooth(clamp01((up - 0.6) / 0.6));
  return { x, y, pitch, airborne: up > 0, tau, liftT };
}

/** pose everything at sub-frame time t; the shot (and every set, look and grade that switches with it) comes from
 *  the output frame's time ft, so a cut frame never double-exposes two shots (07-cinema.md "Rules of the house") */
function pose(ctx: SectionCtx, W: World, T: Times, t: number, ft: number) {
  const cin = ctx.cin;
  const portrait = cin.portrait;
  const shot = shotAt(T, ft);
  const G = cin.grade;
  G.bloom = GRADE.bloom;
  G.vignette = GRADE.vignette;
  G.contrast = GRADE.contrast;
  G.grain = GRADE.grain;
  G.halation = GRADE.halation;
  cin.scene.background = new THREE.Color(0, 0, 0);
  const outdoors = shot === 'glider' || shot === 'tape' || shot === 'quote' || shot === 'flyer';
  W.dunes.visible = W.sky.mesh.visible = W.sand.mesh.visible = outdoors;
  W.space.visible = !outdoors;
  W.glider.group.visible = W.patch.visible = W.figure.visible = shot === 'glider' || shot === 'tape' || shot === 'quote';
  clearWreck(W.du);
  W.flyer.group.visible = W.fShadow.group.visible = W.rail.group.visible = shot === 'flyer';
  W.tape.mesh.visible = shot === 'tape';
  W.quote.root.visible = shot === 'quote';
  W.corridor.root.visible = shot === 'corridor';
  W.prints.root.visible = shot === 'prints' || shot === 'build';
  W.du.uTime.value = t;
  W.fu.uTime.value = t;
  const sm = W.sand.mat.uniforms;
  sm.uTime.value = t;
  // 1903: the level ground below the hill (the hill shrinks into the distance)
  HILL.k = shot === 'flyer' ? 0.22 : 1;
  W.du.uHill.value = HILL.k;
  sm.uHill.value = HILL.k;
  const crestOn = shot !== 'flyer';
  W.du.uCrest.value.set(CREST.x, CREST.z, crestOn ? CREST.h : 0, CREST.r);
  sm.uCrest.value.copy(W.du.uCrest.value);
  const savedH = CREST.h;
  if (!crestOn) CREST.h = 0;

  let pos = v3(0, 2, 6);
  let tgt = v3(0, 1, 0);
  let fov = portrait ? 60 : 36;
  let focus: number | undefined;
  let aperture = 0;
  let roll = 0;

  if (shot === 'glider' || shot === 'tape' || shot === 'quote') {
    duskLook(W);
    gliderPose(W, cin.renderer);
    // the distant figure on a crest against the glow
    W.figure.position.set(FIG_POS.x, FIG_POS.y - 0.04, FIG_POS.z);
    W.figure.scale.setScalar(1.08);
    sm.uC.value.set(G_POS.x + 6, 0, G_POS.z + 2);
    sm.uSpeed.value = 5;
    sm.uAmt.value = 0.35;
    sm.uSize.value = 0.006;
    sm.uWind.value.set(1, 0.15).normalize();
    sm.uCol.value.setRGB(0.95, 0.85, 0.72);
    sm.uLift.value = 0.8;
  }
  if (shot === 'glider') {
    // out of the dark: sand blows across, then the dusk and the wreck
    const k = seg(t, T.D0, T.cTape);
    const e = easeInOutCubic(k);
    const sunXZ = new THREE.Vector2(DUSK_SUN.x, DUSK_SUN.z).normalize();
    const side = new THREE.Vector2(-sunXZ.y, sunXZ.x);
    const back = lerp(6, 4.5, e);
    const cx = G_POS.x - sunXZ.x * back + side.x * lerp(12.5, 10.5, e);
    const cz = G_POS.z - sunXZ.y * back + side.y * lerp(12.5, 10.5, e);
    pos = v3(cx, duneH(cx, cz) + lerp(1.5, 1.9, e), cz);
    tgt = v3(G_POS.x + sunXZ.x * 1.5, duneH(G_POS.x, G_POS.z) + lerp(1.1, 1.25, e), G_POS.z + sunXZ.y * 1.5);
    if (portrait) {
      // pull back and aim at the wreck's middle so the whole span fits the tall frame
      tgt = v3(G_POS.x - sunXZ.x * 0.5, duneH(G_POS.x, G_POS.z) + 1.3, G_POS.z - sunXZ.y * 0.5);
      pos.add(pos.clone().sub(tgt).setY(0).multiplyScalar(0.55));
      pos.y += 1.2;
    }
    fov = portrait ? 52 : 32;
    focus = pos.distanceTo(v3(G_POS.x, pos.y, G_POS.z));
    aperture = 0.06;
    G.exposure = lerp(0.15, 1, smooth(seg(t, T.D0, T.D0 + 0.9)));
    sm.uAmt.value = 0.35 + 0.5 * (1 - seg(t, T.D0, T.D0 + 1.2));
    sm.uC.value.set(pos.x - 8, 0, pos.z - 3);
    roll = 0.02;
    pos.add(shake(t, 0.01, 1));
  } else if (shot === 'tape') {
    // a typed strip in the foreground; the wreck soft behind it
    const k = seg(t, T.cTape, T.cQuote);
    pos = v3(G_POS.x + 6.0, duneH(G_POS.x + 6, G_POS.z + 2.5) + 0.85, G_POS.z + 2.4);
    tgt = v3(G_POS.x, duneH(G_POS.x, G_POS.z) + 0.8, G_POS.z);
    const fwd = tgt.clone().sub(pos).normalize();
    const right = v3(0, 1, 0).cross(fwd).negate().normalize();
    const up = right.clone().cross(fwd).negate().normalize();
    // the strip: 0.55 m in front of the lens, tilted, feeding leftward as it is typed
    const tp = pos.clone().addScaledVector(fwd, 0.55).addScaledVector(up, portrait ? -0.035 : -0.07).addScaledVector(right, lerp(0.015, -0.015, k));
    W.tape.mesh.position.copy(tp);
    W.tape.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, tp, up));
    W.tape.mesh.rotateZ(-0.08);
    W.tape.mesh.rotateY(0.22);
    W.tape.mesh.scale.setScalar(portrait ? 0.15 : 0.21);
    // typing: each token types over its word; the strip feeds so the print head stays put
    const tm = T.l2;
    const sched = [tm[0], tm[1], tm[1] + 0.15, tm[2], tm[2] + 0.22, tm[3], tm[5]];
    let reveal = 0;
    W.tape.tape.words.forEach((w, i) => {
      const t0 = sched[i];
      const dur = i === 6 ? 0.36 : 0.22;
      const f = clamp01((t - t0) / dur);
      if (t >= t0) reveal = Math.max(reveal, w.u0 + (w.u1 - w.u0) * f);
    });
    const win = 0.42;
    const charU = (W.tape.tape.words[1].u1 - W.tape.tape.words[1].u0) / W.tape.tokens[1].length;
    const steps = reveal / charU;
    const stepped = (Math.floor(steps) + easeOutExpo(clamp01((steps - Math.floor(steps)) * 3))) * charU;
    const head = Math.max(win * 0.82, stepped + 0.01);
    W.tape.mat.uniforms.uReveal.value = reveal;
    W.tape.mat.uniforms.uWin1.value = head + win * 0.18;
    W.tape.mat.uniforms.uWin0.value = head + win * 0.18 - win;
    W.tape.mat.uniforms.uKey.value.copy(W.du.uSun.value).add(v3(0.4, 0.6, 0.6)).normalize();
    fov = portrait ? 52 : 30;
    focus = 0.56;
    aperture = 0.0035;
    pos.add(shake(t, 0.0008, 2));
    G.exposure = 1.0;
  } else if (shot === 'quote') {
    // the forecast hangs in the dusk sky over the wreck
    const k = seg(t, T.cQuote, T.cFlyer);
    const e = easeInOutCubic(k);
    const gp = v3(G_POS.x, duneH(G_POS.x, G_POS.z), G_POS.z);
    pos = gp.clone().add(v3(lerp(16, 13, e), 1.6 + QUOTE_CAM.rise * e, lerp(7, 5.5, e)));
    tgt = gp.clone().add(v3(-6, 7.6 + QUOTE_CAM.tilt * e, -3));
    if (portrait) tgt = gp.clone().add(v3(-9, 9.8 + QUOTE_CAM.tilt * e, -5));
    tgt.y -= portrait ? QUOTE_CAM.drop.port : QUOTE_CAM.drop.land;
    fov = portrait ? 70 : 46;
    focus = 22;
    aperture = 0.02;
    roll = -0.015;
    // the quote: in the sky beyond the glider, facing the camera
    const qr = W.quote.root;
    qr.position.copy(gp).add(v3(-16, 12.8, -9));
    qr.lookAt(pos.x, qr.position.y - 1.5, pos.z);
    qr.scale.setScalar(portrait ? 0.46 : 0.85);
    if (portrait) qr.position.y += 2.5;
    const ws = T.l3;
    const wt = [ws[0], ws[1], ws[2], ws[3], ws[5], ws[6]];
    W.quote.words.forEach((w, i) => {
      const t0 = wt[i] ?? ws[ws.length - 1];
      const a = smooth(seg(t, t0 - 0.06, t0 + 0.28));
      const home = (w as any).userData.home as THREE.Vector3;
      w.position.set(home.x, home.y - 0.9 * (1 - easeOutExpo(seg(t, t0 - 0.06, t0 + 0.45))), home.z);
      (w as any).fillOpacity = a;
      (w as any).outlineOpacity = a * QUOTE_TYPE.opacity;
      const big = i >= 4 ? 1 + 0.06 * hit(t, t0, 0.25) : 1;
      w.scale.setScalar(big);
    });
    pos.add(shake(t, 0.01, 3));
  } else if (shot === 'flyer') {
    // 17 December 1903: cold, bright; the Flyer lifts off its rail
    morningLook(W);
    const fs = flyerState(T, t);
    const fl = W.flyer.group;
    fl.position.set(fs.x, fs.y, 0);
    fl.rotation.set(0, 0, fs.pitch);
    // the truck stays on the rail
    W.rail.truck.position.set(Math.min(fs.x, 17.6), 0, 0);
    W.rail.group.position.set(0, duneH(0, 0) * 0, 0);
    for (const p of W.flyer.props) p.rotation.x = t * 2 * Math.PI * 5.6 * (p.userData.dir as number);
    W.fShadow.update(v3(0, 1, 0), v3(0, 0.0, 0), W.du.uSun.value);
    W.fShadow.mat.opacity = 0.62;
    W.fShadow.mat.color.setRGB(0.02, 0.03, 0.07);
    // tracking alongside, a little ahead, at wing height
    const k = seg(t, T.cFlyer, T.cCorr);
    const cx = fs.x + lerp(7.5, 4.5, k) + (portrait ? 1.5 : 0);
    pos = v3(cx, lerp(1.05, 0.5, smooth(seg(t, T.cFlyer, T.l4[2] ?? T.cFlyer + 1.2))), portrait ? 14 : 11.5);
    tgt = v3(fs.x - 0.2, lerp(2.0, fs.y + 1.4, smooth(k)) + (portrait ? 2.4 : 0), portrait ? -1.5 : -0.5);
    fov = portrait ? 72 : 40;
    focus = pos.distanceTo(tgt);
    aperture = 0.03;
    roll = -0.02 + 0.03 * smooth(k);
    sm.uC.value.set(fs.x + 2, 0, 5);
    sm.uSpeed.value = 9;
    sm.uAmt.value = 0.5;
    sm.uSize.value = 0.01;
    sm.uWind.value.set(-1, -0.1).normalize();
    sm.uCol.value.setRGB(0.95, 0.94, 0.9);
    sm.uLift.value = 0.5;
    pos.add(shake(t, 0.012, 4));
    G.exposure = 1.0;
  } else if (shot === 'corridor') {
    // a lateral track along time: the struck forecasts, the AI jumps flaring on each word, then the fog
    const C = W.corridor;
    const ws = T.l5;
    const wf = T.l6;
    const keys: [number, number][] = [
      [T.cCorr, 1.9],
      [ws[0], 2.2],
      [ws[4], 4.0],
      [wf[0], 5.0],
      [wf[3], 8.6],
      [T.cPrints, 11.6],
    ];
    const keyX = (tt: number) => {
      for (let i = 0; i < keys.length - 1; i++) {
        const [ta, xa] = keys[i];
        const [tb, xb] = keys[i + 1];
        if (tt < tb) {
          const u = clamp01((tt - ta) / Math.max(1e-3, tb - ta));
          return lerp(xa, xb, u * 0.55 + smooth(u) * 0.45);
        }
      }
      return keys[keys.length - 1][1];
    };
    let cx = 0;
    let cw = 0;
    for (let i = 0; i < CORR_CAM_TAPS; i++) {
      const x = (i + 0.5) / CORR_CAM_TAPS;
      const wgt = Math.sin(Math.PI * x) ** 2;
      cx += wgt * keyX(t + CORR_CAM_WIN * (x - 0.5));
      cw += wgt;
    }
    cx /= cw;
    const intoFog = smooth(seg(t, wf[0], T.cPrints));
    pos = v3(cx, lerp(2.0, 1.3, intoFog), lerp(portrait ? 15 : 9.6, portrait ? 8 : 5.2, intoFog));
    tgt = v3(cx + lerp(0.8, 2.4, intoFog), lerp(1.15, 1.2, intoFog), -0.4);
    if (portrait) {
      // tall frame: crane up and look down the timeline so the floor of years fills the lower half
      tgt.x -= lerp(1.2, 0, intoFog);
      pos.y = lerp(2.5, 1.9, intoFog);
      tgt.y = lerp(0.8, 1.0, intoFog);
    }
    fov = portrait ? 64 : 46;
    focus = lerp(pos.distanceTo(v3(cx, 1.0, 1.3)), 5, intoFog);
    aperture = 0.025;
    roll = 0.012 * Math.sin(t * 0.8);
    MILESTONES.forEach((m, i) => {
      const t0 = ws[i] ?? ws[ws.length - 1];
      const on = t >= t0 - 0.02;
      C.marks[i].mat.uniforms.uAmt.value = on ? hit(t, t0, 0.35) * 1.6 + 0.35 * seg(t, t0, t0 + 0.3) : 0;
      (C.marks[i].label as any).fillOpacity = on ? 1 : 0.0;
      (C.marks[i].sub as any).fillOpacity = on ? 1 : 0.0;
      C.marks[i].label.scale.setScalar(1 + 0.25 * hit(t, t0, 0.15));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, C.marks[i].label.position, v3(0, 1, 0)));
      C.marks[i].label.quaternion.copy(q);
      C.marks[i].sub.quaternion.copy(C.marks[i].label.quaternion);
    });
    // each lit year warms the engraved floor under it
    MILESTONES.forEach((_, i) => {
      const t0 = ws[i] ?? ws[ws.length - 1];
      C.floorMat.uniforms.uLit.value[i] = t >= t0 - 0.02 ? 0.7 + 0.6 * hit(t, t0, 0.35) : 0;
    });
    C.railMat.uniforms.uTime.value = t;
    C.fogMat.uniforms.uTime.value = t;
    C.fogMat.uniforms.uAmt.value = 0.75 + 0.5 * seg(t, wf[2] ?? wf[0], wf[3] ?? wf[0] + 0.5);
    for (const f of C.fog) f.lookAt(pos.x, f.position.y, pos.z + 10);
    for (const s of C.cards) {
      s.u.uKey.value.set(-0.3, 0.8, 0.5).normalize();
      s.u.uKeyI.value = 0.55;
      s.u.uAmb.value.setRGB(0.03, 0.035, 0.05);
      s.u.uFog.value.setRGB(0.012, 0.016, 0.03);
      s.u.uFogD.value = 0.16;
      s.u.uAlpha.value = 1;
    }
    for (const s of C.hero) {
      s.u.uKey.value.set(-0.35, 0.7, 0.6).normalize();
      s.u.uKeyI.value = 1.0;
      s.u.uAmb.value.setRGB(0.06, 0.07, 0.09);
      s.u.uFogD.value = 0.0;
    }
    pos.add(shake(t, 0.004, 6));
    G.exposure = 1.0;
  } else {
    // the drafting table: blueprints dealt under a lamp, then the build
    const P = W.prints;
    const ws = T.l7;
    const wb = T.l8;
    const land = [ws[2], ws[3], ws[4], ws[5]];
    const homes = [v3(-1.15, 0.0, -0.45), v3(0.25, 0.002, -0.62), v3(1.25, 0.004, 0.25), v3(0.0, 0.006, 0.42)];
    const rots = [0.12, -0.08, 0.15, -0.03];
    const fromDir = [v3(-6, 0.6, -1), v3(1, 0.6, -6), v3(6, 0.6, 1), v3(0, 0.6, 6)];
    const tb = W.prints.table.material as THREE.ShaderMaterial;
    P.sheets.forEach((s, i) => {
      const t0 = land[i] ?? ws[ws.length - 1];
      const k = easeOutExpo(seg(t, t0 - 0.32, t0));
      const p = homes[i].clone().add(fromDir[i].clone().multiplyScalar(1 - k));
      const yaw = rots[i] + (1 - k) * 0.6;
      s.mesh.position.copy(p);
      s.mesh.rotation.set(-Math.PI / 2, 0, yaw);
      s.mesh.visible = t > t0 - 0.34;
      s.u.uCurl.value = 0.25 * (1 - k) + 0.04;
      s.u.uLamp.value.copy(DESK_LAMP.pos);
      s.u.uLampI.value = PRINTS_LIGHT.sheetLamp;
      s.u.uKeyI.value = PRINTS_LIGHT.sheetKey;
      s.u.uAmb.value.setRGB(0.03, 0.035, 0.055);
      s.u.uEmis.value = PRINTS_LIGHT.sheetEmis;
      // each sheet shades the table and the sheets under it (a soft shadow while it flies in, a contact shade once down)
      setOcc(tb.uniforms, i, p, 1.4, 1.0, yaw, s.mesh.visible ? 1 : 0);
    });
    for (const m of [...P.sheets.map((s) => s.mat), W.prints.rule.material as THREE.ShaderMaterial]) copyOcc(tb.uniforms, m.uniforms);
    P.stamps.forEach((s, i) => {
      const t0 = (land[i] ?? ws[ws.length - 1]) + 0.1;
      const k = seg(t, t0 - 0.12, t0);
      const h = homes[i];
      s.mesh.visible = t > t0 - 0.12;
      // its place on the sheet, turned with the sheet (rotation z maps sheet x/y to world x/-z)
      const ca = Math.cos(rots[i]);
      const sa = Math.sin(rots[i]);
      s.mesh.position.set(h.x + PRINT_STAMP.x * ca - PRINT_STAMP.y * sa, 0.02 + 0.5 * (1 - easeOutExpo(k)), h.z - (PRINT_STAMP.x * sa + PRINT_STAMP.y * ca));
      s.mesh.rotation.set(-Math.PI / 2, 0, rots[i] - 0.18);
      s.mesh.scale.setScalar(1 + 0.4 * (1 - k));
      s.u.uAlpha.value = k;
      s.u.uLamp.value.copy(DESK_LAMP.pos);
      s.u.uLampI.value = 2.0;
    });
    tb.uniforms.uLampI.value = PRINTS_LIGHT.table;
    // the build rises from the brain sheet
    const B = W.build;
    const bs = P.sheets[3];
    B.group.position.copy(homes[3]).add(v3(0, 0.008, 0));
    B.group.rotation.set(0, -rots[3], 0);
    const kb = shot === 'build' ? seg(t, wb[1] - 0.05, wb[4]) : 0;
    const wallH = shot === 'build' ? 0.16 * easeOutBack(seg(t, wb[0] - 0.05, wb[0] + 0.35)) : 0;
    B.set(kb, wallH, smooth(seg(t, wb[4] - 0.05, wb[4] + 0.3)), t);
    B.group.visible = shot === 'build';
    void bs;
    if (shot === 'prints') {
      const k = seg(t, T.cPrints, T.cBuild);
      const e = easeInOutCubic(k);
      pos = v3(lerp(-0.6, -0.2, e), lerp(3.7, 3.2, e), lerp(2.2, 1.9, e));
      tgt = v3(lerp(0.1, 0.0, e), 0, lerp(-0.1, 0.2, e));
      fov = portrait ? 62 : 40;
      focus = pos.distanceTo(tgt);
      aperture = 0.02;
      roll = 0.02;
      pos.add(shake(t, 0.004, 7));
    } else {
      const k = seg(t, T.cBuild, T.end);
      const e = easeInOutCubic(k);
      const c = homes[3];
      const ang = lerp(-0.25, 0.35, e);
      const R = lerp(1.1, 0.95, e);
      pos = v3(c.x + Math.sin(ang) * R, lerp(1.5, 1.05, e), c.z + Math.cos(ang) * R);
      tgt = v3(c.x, lerp(0.0, 0.06, e), c.z);
      fov = portrait ? 60 : 38;
      focus = pos.distanceTo(tgt);
      aperture = 0.025;
      pos.add(shake(t, 0.002, 8));
      G.flash = 0.25 * hit(t, wb[4], 0.12);
      G.flashColor = [0.6, 0.75, 1.0];
    }
    G.exposure = 1.0;
  }
  CREST.h = savedH;
  const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('v2dbg') : null;
  if (dbg === 'w') {
    // look-dev: circle the wreck at its rest, in the shot's dusk (?v2dbg=w&v2a=<deg>&v2r=<m>&v2h=<m>)
    const q = new URLSearchParams(location.search);
    const a = THREE.MathUtils.degToRad(Number(q.get('v2a') ?? 0));
    const r = Number(q.get('v2r') ?? 7);
    const c = W.glider.group.localToWorld(new THREE.Vector3(0.4, 0.3, 1.2));
    pos = c.clone().add(v3(Math.cos(a) * r, Number(q.get('v2h') ?? 2.2), Math.sin(a) * r));
    tgt = c;
    fov = portrait ? 60 : 40;
    focus = pos.distanceTo(tgt);
    aperture = 0;
    roll = 0;
  } else if (dbg) {
    // look-dev: orbit a machine (1 = Flyer, 2 = glider) in plain light
    morningLook(W);
    const tgtObj = dbg === '2' ? W.glider.group : W.flyer.group;
    W.flyer.group.visible = dbg !== '2';
    W.glider.group.visible = dbg === '2';
    W.dunes.visible = W.sky.mesh.visible = true;
    W.space.visible = false;
    W.tape.mesh.visible = W.quote.root.visible = false;
    if (dbg !== '2') {
      W.flyer.group.position.set(0, 1.5, 0);
      W.flyer.group.rotation.set(0, 0, 0);
      for (const p of W.flyer.props) p.rotation.x = 0.4;
    }
    const c = tgtObj.position.clone();
    const a = (t - 78) * 0.9;
    pos = c.clone().add(v3(Math.cos(a) * 11, 3.5, Math.sin(a) * 11));
    tgt = c.clone().add(v3(0, 0.5, 0));
    fov = 40;
    focus = pos.distanceTo(tgt);
    aperture = 0;
    roll = 0;
  }
  cin.shot(pos, tgt, { fov, focus, aperture, roll });
}

// ---------------------------------------------------------------- HUD
function typeOn(s: string, t: number, t0: number, cps = 40) {
  const n = Math.max(0, Math.min(s.length, Math.floor((t - t0) * cps)));
  return s.slice(0, n);
}

function gauge(c: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, T: Times, a: number, phase: 'quote' | 'flyer', shade = 0) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  const fly = phase === 'flyer';
  if (fly) {
    // the bright morning sky: a soft shade behind the dial and its readout
    const cy = y + r * 0.75;
    const g = c.createRadialGradient(x, cy, r * 0.4, x, cy, r * 3.1);
    g.addColorStop(0, `rgba(4,8,22,${shade})`);
    g.addColorStop(0.6, `rgba(4,8,22,${shade * 0.6})`);
    g.addColorStop(1, 'rgba(4,8,22,0)');
    c.fillStyle = g;
    c.fillRect(x - r * 3.1, cy - r * 3.1, r * 6.2, r * 6.2);
  }
  // a log dial: 1, 10, 100, 1000 years
  const a0 = Math.PI * 0.85;
  const a1 = Math.PI * 2.15;
  c.strokeStyle = fly ? HUD.dim : HUD.faint;
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(x, y, r, a0, a1);
  c.stroke();
  const ang = (v: number) => a0 + (a1 - a0) * (Math.log10(Math.max(1, v)) / 3);
  mono(c, 10, 500);
  c.fillStyle = LABEL_INK;
  c.textAlign = 'center';
  for (const v of [1, 10, 100, 1000]) {
    const th = ang(v);
    c.strokeStyle = LABEL_INK;
    c.beginPath();
    c.moveTo(x + Math.cos(th) * (r - 8), y + Math.sin(th) * (r - 8));
    c.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    c.stroke();
    c.fillText(String(v), x + Math.cos(th) * (r + 14), y + Math.sin(th) * (r + 14) + 4);
  }
  for (let v = 2; v < 1000; v *= 1.5) {
    const th = ang(v);
    c.beginPath();
    c.moveTo(x + Math.cos(th) * (r - 4), y + Math.sin(th) * (r - 4));
    c.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    c.stroke();
  }
  // the needle swings up to 1000 on "thousand", then drops to 2 on "sky"
  const thousand = T.l3[5] ?? T.l3[T.l3.length - 2];
  const sky = T.l4[4] ?? T.l4[T.l4.length - 1];
  let v = 1;
  if (phase === 'quote') v = Math.pow(10, 3 * easeOutBack(seg(t, thousand - 0.1, thousand + 0.35), 1.2));
  else v = t < sky ? 1000 : Math.pow(10, 3 - (3 - Math.log10(2)) * easeOutBack(seg(t, sky, sky + 0.3), 1.4));
  const th = ang(Math.max(1, Math.min(1400, v)));
  c.strokeStyle = phase === 'flyer' && t >= sky ? HUD.blue : HUD.bone;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + Math.cos(th) * (r - 12), y + Math.sin(th) * (r - 12));
  c.stroke();
  c.fillStyle = HUD.bone;
  c.beginPath();
  c.arc(x, y, 3.5, 0, Math.PI * 2);
  c.fill();
  // readout
  c.textAlign = 'left';
  const rx = x - r;
  const ry = y + r + 22;
  mono(c, 11, 500);
  c.fillStyle = HUD.blue;
  c.fillText(V2.gauge.label, rx, ry);
  mono(c, 30, 300);
  c.fillStyle = HUD.bone;
  const shownYears = phase === 'quote' ? Math.round(Math.min(1000, v)) : 1000;
  const txt = V2.gauge.years(shownYears.toLocaleString('en-US'));
  c.fillText(txt, rx, ry + 36);
  if (phase === 'flyer' && t >= sky) {
    // struck through, corrected
    const tw = c.measureText(txt).width;
    const k = seg(t, sky, sky + 0.12);
    c.strokeStyle = HUD.red;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(rx - 4, ry + 26);
    c.lineTo(rx - 4 + (tw + 8) * k, ry + 22);
    c.stroke();
    const k2 = easeOutBack(seg(t, sky + 0.06, sky + 0.3));
    c.save();
    c.translate(rx + tw + 22, ry + 40);
    c.rotate(-0.12);
    c.scale(k2, k2);
    c.fillStyle = HUD.blue;
    c.font = 'italic 460 60px "Fraunces"';
    c.fillText(V2.correction.digit, 0, 0);
    c.restore();
    mono(c, 12, 500);
    c.fillStyle = HUD.bone;
    c.fillText(typeOn(V2.correction.actual, t, sky + 0.04, 110), rx, ry + 64);
  }
  c.restore();
}

function hudDraw(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const c = cin.hud;
  const shot = shotAt(T, t);
  const portrait = cin.portrait;
  const M = portrait ? 48 : 60;
  frameMarks(c, cin.W, cin.H, 0.5);
  const top = portrait ? 96 : 62;
  const stamp = (line: string, sub: string, t0: number) => {
    c.save();
    mono(c, 12, 500);
    c.fillStyle = HUD.bone;
    c.fillText(typeOn(line, t, t0, 140), M, top);
    mono(c, 11, 400);
    c.fillStyle = LABEL_INK;
    c.fillText(typeOn(sub, t, t0 + 0.12, 140), M, top + 18);
    c.restore();
  };
  if (shot === 'glider' || shot === 'tape' || shot === 'quote') stamp(V2.stamp1901.line, V2.stamp1901.sub, T.D0 + 0.25);
  if (shot === 'glider') {
    // a callout on the wreck; a bracket on the distant figure on "Wilbur"
    const gp = W.glider.group.localToWorld(W.glider.poi.centre.clone());
    const q = cin.project(gp);
    const a = smooth(seg(t, T.l1[0] + 0.3, T.l1[0] + 0.7));
    if (q.visible && a > 0.01) {
      c.save();
      c.globalAlpha = a;
      c.strokeStyle = HUD.bone;
      c.lineWidth = 1.1;
      const lx = q.x + (portrait ? -40 : 150);
      const ly = q.y - (portrait ? 260 : 170);
      c.beginPath();
      c.arc(q.x, q.y, 14, 0, Math.PI * 2);
      c.moveTo(q.x + 10, q.y - 10);
      c.lineTo(lx, ly);
      c.lineTo(lx + 24, ly);
      c.stroke();
      mono(c, 13, 500);
      const tw = c.measureText(V2.glider.label).width;
      c.fillStyle = HUD.bone;
      c.fillRect(lx + 28, ly - 11, tw + 16, 19);
      c.fillStyle = '#05070b';
      c.fillText(V2.glider.label, lx + 36, ly + 3.5);
      mono(c, 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(V2.glider.sub, lx + 36, ly + 24);
      c.restore();
    }
    const fTop = cin.project(W.figure.position.clone().add(v3(0, 2.1, 0)));
    const fBot = cin.project(W.figure.position.clone().add(v3(0, -0.05, 0)));
    const fa = smooth(seg(t, T.l1[1] - 0.05, T.l1[1] + 0.25));
    if (fTop.visible && fa > 0.01) {
      c.save();
      c.globalAlpha = fa;
      c.strokeStyle = HUD.blue;
      c.lineWidth = 1.2;
      const hgt = Math.max(16, fBot.y - fTop.y) + 10;
      const wdt = hgt * 0.5;
      const x0 = fTop.x - wdt / 2;
      const y0 = fTop.y - 5;
      const L = 6;
      for (const [px, py, sx, sy] of [
        [x0, y0, 1, 1],
        [x0 + wdt, y0, -1, 1],
        [x0, y0 + hgt, 1, -1],
        [x0 + wdt, y0 + hgt, -1, -1],
      ]) {
        c.beginPath();
        c.moveTo(px, py + sy * L);
        c.lineTo(px, py);
        c.lineTo(px + sx * L, py);
        c.stroke();
      }
      // the label goes on whichever side has room
      const leftSide = x0 + wdt + 260 > cin.W - 30;
      const lx2 = leftSide ? x0 - 8 : x0 + wdt + 8;
      c.textAlign = leftSide ? 'right' : 'left';
      mono(c, portrait ? 16 : 13, 600);
      c.fillStyle = HUD.blue;
      c.fillText(V2.wilbur.label, lx2, y0 + 12);
      mono(c, portrait ? 14 : 11, 400);
      c.fillStyle = HUD.dim;
      c.fillText(V2.wilbur.sub, lx2, y0 + (portrait ? 32 : 28));
      c.restore();
    }
  }
  if (shot === 'quote') {
    const gx = portrait ? cin.W - 250 : cin.W - 330;
    const gy = cin.H * (portrait ? QUOTE_GAUGE_Y.port : QUOTE_GAUGE_Y.land);
    gauge(c, gx, gy, portrait ? 70 : 84, t, T, smooth(seg(t, T.cQuote + 0.2, T.cQuote + 0.6)), 'quote');
  }
  if (shot === 'flyer') {
    stamp(V2.stamp1903.line, V2.stamp1903.sub, T.cFlyer + 0.05);
    const gx = cin.W - (portrait ? FLYER_GAUGE.xP : FLYER_GAUGE.xL);
    const gy = cin.H * (portrait ? FLYER_GAUGE.yP : FLYER_GAUGE.yL);
    gauge(c, gx, gy, portrait ? 70 : 84, t, T, 1, 'flyer', portrait ? FLYER_GAUGE.shadeP : FLYER_GAUGE.shadeL);
    // (no part tags on the Flyer: its parts don't matter to the forecast; label review, 2026-10-29)
  }
  if (shot === 'corridor') {
    const ws = T.l5;
    const wf = T.l6;
    // the jump ticker along the bottom
    c.save();
    mono(c, 11, 500);
    c.fillStyle = LABEL_INK;
    c.fillText(V2.corridorTitle, M, top);
    c.restore();
    const fogT = wf[3] ?? wf[0] + 0.5;
    if (t >= fogT - 0.05) verdict(cin, M, cin.H - (portrait ? 190 : 110), 'hard', t, fogT, { label: SHARED.chip.hard, sub: V2.whenChip, align: 'left', scale: portrait ? 1.0 : 1.1 });
    void ws;
  }
  if (shot === 'prints') {
    const ws = T.l7;
    c.save();
    mono(c, 11, 500);
    c.fillStyle = LABEL_INK;
    c.fillText(V2.printsTitle, M, top);
    c.restore();
    // the brain's annotation
    const t0 = ws[5] ?? ws[ws.length - 1];
    const a = smooth(seg(t, t0 + 0.05, t0 + 0.35));
    if (a > 0.01) {
      const q = cin.project(v3(0.0, 0.01, 0.42));
      c.save();
      c.globalAlpha = a;
      const lx = q.x + (portrait ? -120 : 230);
      const ly = q.y + (portrait ? 240 : -170);
      c.strokeStyle = HUD.bone;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(q.x, q.y, 26, 0, Math.PI * 2);
      c.moveTo(q.x + 18, q.y - 18);
      c.lineTo(lx, ly);
      c.lineTo(lx + 30, ly);
      c.stroke();
      mono(c, 15, 500);
      const tw = c.measureText(V2.proof.label).width;
      c.fillStyle = HUD.bone;
      c.fillRect(lx + 34, ly - 13, tw + 18, 23);
      c.fillStyle = '#05070b';
      c.fillText(V2.proof.label, lx + 43, ly + 4);
      mono(c, 13, 400);
      c.fillStyle = HUD.bone;
      c.fillText(V2.proof.sub, lx + 43, ly + 28);
      c.restore();
    }
  }
  if (shot === 'build') {
    const wb = T.l8;
    const does = wb[4] ?? wb[wb.length - 1];
    const k = seg(t, wb[1] - 0.05, does);
    c.save();
    mono(c, 12, 500);
    c.fillStyle = HUD.blue;
    const B = M;
    const yb = cin.H - (portrait ? 150 : 70);
    c.fillText(V2.racks.label, B, yb - 34);
    mono(c, 30, 300);
    c.fillStyle = HUD.bone;
    c.fillText(V2.racks.count(Math.floor(W.build.count * k).toLocaleString('en-US'), W.build.count.toLocaleString('en-US')), B, yb);
    c.restore();
    // starts riffling just ahead so the cells slam home on "does" (the cut to pre2 comes 0.4 s later)
    if (t >= does - 0.3) verdict(cin, cin.W - M, yb - 40, 'easy', t, does - BUILD_CHIP_LEAD, { label: SHARED.chip.easy, sub: V2.buildChip, align: 'right', scale: portrait ? 1.0 : 1.1 });
  }
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    const t0 = performance.now();
    world = await build(ctx);
    TT = timesFor(ctx);
    console.warn(`[v2] setup ${(performance.now() - t0).toFixed(0)} ms, racks ${world.build.count}`);
  },
  update(ctx, sub) {
    if (!world || !TT) return;
    pose(ctx, world, TT, sub.t, sub.frameT);
  },
  hud(ctx, t) {
    if (!world || !TT) return;
    hudDraw(ctx, world, TT, t);
  },
  samples(_ctx, t) {
    if (!TT) return 8;
    const s = shotAt(TT, t);
    // the tape: the wreck behind it is far out of focus, and its skids and pilot cross its bright wing; 12 aperture
    // samples drew them as stepped copies (a torn-looking wing at 81.4)
    return s === 'flyer' ? 20 : s === 'corridor' ? 16 : s === 'build' ? 16 : s === 'tape' ? TAPE_SAMPLES : 12;
  },
  lyrics(ctx, t) {
    if (!TT) return { place: 'low' };
    const portrait = ctx.cin.portrait;
    const s = shotAt(TT, t);
    if (s === 'quote') return { place: portrait ? 0.86 : 0.88, mode: 'quiet', theme: 'night' };
    if (s === 'tape') return { place: portrait ? TAPE_LYRIC_PLACE.port : TAPE_LYRIC_PLACE.land, theme: portrait ? TAPE_LYRIC_THEME_P : 'night' };
    if (s === 'flyer' && portrait) return { place: 0.84, theme: FLYER_LYRIC_THEME_P };
    if (s === 'flyer') return { place: 0.86, theme: FLYER_LYRIC_THEME_L };
    if (s === 'corridor') return { place: portrait ? 0.7 : 0.15, theme: 'night' };
    if (s === 'prints' || s === 'build') return { place: portrait ? 0.15 : 0.13, theme: 'night' };
    return { place: portrait ? 0.84 : 0.86, theme: 'night' };
  },
};
export default section;
