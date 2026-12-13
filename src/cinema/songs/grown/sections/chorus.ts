import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { Shoggoth } from '../../../heroes/shoggoth.ts';
import { colonize, scatter, pruneTree, pathTree, GrowthMesh, GrowthPoints, hashN } from '../../../heroes/growth.ts';
import { SlabType, rasterMask, maskAttractors } from './chorus-type.ts';
import { buildGrown, fitGhost, type GrownSet } from './chorus-grown.ts';
import { buildCode, placeCursor, updatePane, type CodeSet } from './chorus-code.ts';
import { buildPanel, FOOTER, type PanelSet } from './chorus-panel.ts';
import { eyeTag, tagK } from './tags.ts';
import { lockToShot } from './cutlock.ts';
import { Deep, type DeepLook } from './deep.ts';
import { seg, smooth, easeOutExpo, easeInOutCubic, hit, shake, lerp, clamp01 } from '../../../kit/anim.ts';
import { CHORUS, SHARED } from '../copy.ts';

/**
 * CHORUS (ch1 / ch2 / ch3): THE GROWTH. One module, three variants by ctx.id
 * (ch1 suggests the thing, ch2 half-reveals it, ch3 is everything at maximum).
 * Storyboard: docs/storyboard-03.md. Every hit keys off aligned word times,
 * matched by text (ch3 has no "It talks").
 *
 * Shots (shotAt(); ch1 times, ch2/ch3 in ../EDIT.md):
 *  burst   41.22  It talks (the bead bursts) / We didn't build it, we grew it (BUILD struck, GREW overgrown)
 *  grown1  44.78  Grown, not crafted / (grown, not crafted): GROWN made of branches, the plate shatters
 *  city    48.33  Nobody knows how the numbers make it talk: the growth as a city at night
 *  reveal  53.60  3-bar gap: it gathers into a form, eyes open on the kicks (ch2/ch3 eye callouts)
 *  write   57.86  We didn't write it, we grew it: a function nobody wrote crumbles into branches
 *  grown2  59.58  Grown, not crafted / (grown, not crafted): GROWN again, the thing behind it
 *  panel   62.90  We know how to make it: the recipe panel ticks
 *  made    66.53  We don't know what we made: face to face, glitch on "made"
 * On-screen words: copy.ts CHORUS (+ SHARED.eyeLabels). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- timing & tuning
/**
 * FALLBACK word onsets, in bars from the chorus downbeat, used only when a
 * line is missing from the aligned timing.
 */
/**
 * 9:16: the RECIPE card's row pitch (world units; the card is 5.2 tall). Sweep 10 round 8: at 0.62 (16:9's pitch) the
 * five rows sat in the card's upper half and a band a quarter of the card high stood empty above the stamp; 0.8 spaces
 * them down the card. SETUP. `?reciperows=0` = the old 0.62.
 */
const PANEL_P_ROW_GAP = 0.8;
const PANEL_P_ROWS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('reciperows') !== '0';
/**
 * 9:16: the RECIPE card's rows set a hair tighter (letter spacing, em; 16:9 keeps the font's own). Round 10 (critic 10's
 * row 5): row 04, NUDGE THE NUMBERS TOWARD THE ANSWER, ended about 24 px (of 1080) short of its tick box, the tightest
 * fit on the card; at -0.025 it ends about 20 px sooner. Moving the boxes right instead put them as tight against the
 * card's right border. SETUP. `?recipetrack=0` = before.
 */
const PANEL_P_ROW_TRACK = -0.025;
const PANEL_P_TRACK_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('recipetrack') !== '0';
const FB_BARS = {
  we1: 0.6,
  build: 1,
  we1b: 1.2,
  grew1: 1.4,
  grown1: 1.6,
  not1: 1.8,
  crafted1: 1.9,
  back1: 2.6,
  back1c: 2.9,
  nobody: 3.5,
  knows: 3.8,
  how: 4.5,
  numbers: 4.9,
  make: 5.4,
  talk: 5.9,
  talkEnd: 6.1,
  we2: 8.6,
  write: 8.9,
  grew2: 9.3,
  grown2: 9.5,
  not2: 9.7,
  crafted2: 9.8,
  back2: 10.6,
  back2c: 10.9,
  /** "We know how to make it": first word, then one word every wkStep bars */
  wk0: 11.1,
  wkStep: 0.2,
  /** "We don't know what we made": first word, then one word every wdStep bars */
  wd0: 12.9,
  wdStep: 0.15,
  made: 13.6,
};
/** fallback: "It" of "It talks", seconds before the downbeat, if the line exists but the word is missing */
const FB_IT_LEAD = 0.4;
/** ch3 has no "It talks": the bead's pulse is placed this many seconds before the downbeat */
const IT_LEAD_NO_PICKUP = 0.45;
/** sub-frames: default; shots where the raymarched creature is on screen; where it fills the frame */
const SAMPLES = 16;
const SAMPLES_SHOG = 7;
const SAMPLES_SHOG_FULL = 6;
/** the reveal (the growth gathers into the creature, eyes open on the kicks): its tentacles whip fast, and at 6-7
 *  sub-frames they showed as combed, stepped copies (ch2 126.5), so the whole reveal takes this many */
const SAMPLES_REVEAL = 20;
/**
 * 9:16 only: the GROWN shots' camera stands back along its view by this factor (at the shot's start -> at its end),
 * so the whole word stays in the tall frame. The angle along the word is kept; before, the swing round cropped the G
 * and the N off the edges ("ROWN"). `first`: GROWN 1 ("Grown, not crafted" after BUILD/GREW); `second`: GROWN 2.
 */
const GROWN_PORTRAIT_PULL = { first: [1.3, 1.6], second: [1.45, 1.45] } as const;
/** 9:16 only: the same for `function intelligence() {` (its "() {" ran off the right edge). 1.42 still cut the line
 *  numbers' first digit at the left edge and set the brace on the right edge (critic 3, sweep 10): the whole block, 001 to
 *  the brace, now sits inside the caption's margins */
const CODE_PORTRAIT_PULL = 1.8;
/** ch1's reveal: the creature's rim light is this many times its silhouette rim while it hatches, easing back as it
 *  grows (at 1 it was near-black mud on black for its first second; critic 3, sweep 10). No light on the background */
const REVEAL_HATCH_RIM = 8;
/** `?hatchclose=0` on the studio URL (or `--q '&hatchclose=0'` on a render) shows chorus 1's hatch in 9:16 as it was */
const HATCH_CLOSE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('hatchclose') !== '0';
/**
 * Chorus 1's hatch in 9:16 (sweep 10 round 4). The tall frame stands 0.45 of the camera's distance farther back than 16:9
 * (`grown`), which fits the grown creature but left the hatching, when it is a third of that size, a small dim shape in a
 * black phone frame for two seconds. Now the 9:16 camera starts `hatch` of its distance back and eases out to `grown` as
 * the creature grows, so the nest and the lump fill the middle of the frame from the first second. No light is added.
 */
const REVEAL_PORTRAIT_BACK = { hatch: -0.22, grown: 0.45 };
/** 9:16 only: where the write shot's aim ends along the code (x from the code's origin). It was -2.0, and the aim's
 *  drift right carried the line numbers off the left edge as the code crumbled */
const CODE_PORTRAIT_AIM_END = -3.2;
/** the base grade every shot starts from (each shot adds its flashes in its own function) */
const GRADE = {
  bloom: 0.3,
  exposure: 1.0,
  vignette: 0.45,
  lift: [0.0005, 0.0008, 0.0016] as [number, number, number],
  grain: 0.045,
  contrast: 1.14,
};

/**
 * THE DEEP (sweep 10, deep.ts): the water the growth hangs in, per shot: beams (`shafts`), flakes (`snow`; `front` =
 * the share of them between the camera and the focus plane, kept low where type is read), the hero's glow scattered
 * in the water (`halo`, with its core radius `haloR`; its centre is set in the shot), ambient (`amb`). 0 = off.
 */
const DEEP_SHOT: Record<ShotId, Partial<DeepLook>> = {
  burst: { shafts: 1, snow: 1, front: 1, halo: 0.55, haloR: 2.6 },
  grown1: { shafts: 1, snow: 0.9, front: 0.55, halo: 0.5, haloR: 4.5 },
  // no halo here: in this top-down shot it showed a hard straight edge across the frame (sweep10/03.md)
  city: { shafts: 0.8, snow: 1, front: 1, halo: 0 },
  reveal: { shafts: 0.9, snow: 0.8, front: 0.3, halo: 0.45, haloR: 3.4 },
  write: { shafts: 0.8, snow: 0.8, front: 0.2, halo: 0.4, haloR: 4.5 },
  grown2: { shafts: 1, snow: 0.9, front: 0.55, halo: 0.5, haloR: 4.5 },
  panel: { shafts: 0.6, snow: 0.6, front: 0, halo: 0 },
  made: { shafts: 0.9, snow: 0.7, front: 0.25, halo: 0.4, haloR: 3.4 },
};
/** the water's colour on the growth: far strands sink into it (each shot's density is its `fog`) */
const DEEP_FOG = new THREE.Color(0.0032, 0.0075, 0.019);

// ---------------------------------------------------------------- lyric times
interface Times {
  D0: number;
  end: number;
  talks: number;
  it0: number;
  we1: number;
  build: number;
  we1b: number;
  grew1: number;
  grown1: number;
  not1: number;
  crafted1: number;
  back1: number;
  back1c: number;
  nobody: number;
  knows: number;
  how: number;
  numbers: number;
  make: number;
  talk: number;
  talkEnd: number;
  we2: number;
  write: number;
  grew2: number;
  grown2: number;
  not2: number;
  crafted2: number;
  back2: number;
  back2c: number;
  wk: number[];
  wd: number[];
  made: number;
  beats: number[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').trim();

function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const D0 = c.T(sec.bar);
  const end = c.T(sec.bar + sec.bars);
  const lines = c.linesIn(ctx.id);
  const find = (txt: string) => lines.find((l) => norm(l.text).startsWith(txt));
  const w = (l: (typeof lines)[number] | undefined, i: number, fb: number) => l?.words[i]?.t0 ?? fb;
  const bar = (k: number) => c.T(sec.bar + k);
  const talksL = find('it talks');
  const b = find('we didnt build');
  const lead = lines.filter((l) => norm(l.text).startsWith('grown not crafted') && !l.text.trim().startsWith('('));
  const back = lines.filter((l) => norm(l.text).startsWith('grown not crafted') && l.text.trim().startsWith('('));
  const nb = find('nobody knows');
  const wr = find('we didnt write');
  const wk = find('we know how');
  const wd = find('we dont know');
  const beats: number[] = [];
  for (let k = 0; k < sec.bars * 4; k++) beats.push(c.T(sec.bar, k));
  return {
    D0,
    end,
    talks: talksL ? w(talksL, 1, D0) : D0,
    it0: talksL ? w(talksL, 0, D0 - FB_IT_LEAD) : D0 - IT_LEAD_NO_PICKUP,
    we1: w(b, 0, bar(FB_BARS.we1)),
    build: w(b, 2, bar(FB_BARS.build)),
    we1b: w(b, 4, bar(FB_BARS.we1b)),
    grew1: w(b, 5, bar(FB_BARS.grew1)),
    grown1: w(lead[0], 0, bar(FB_BARS.grown1)),
    not1: w(lead[0], 1, bar(FB_BARS.not1)),
    crafted1: w(lead[0], 2, bar(FB_BARS.crafted1)),
    back1: w(back[0], 0, bar(FB_BARS.back1)),
    back1c: w(back[0], 2, bar(FB_BARS.back1c)),
    nobody: w(nb, 0, bar(FB_BARS.nobody)),
    knows: w(nb, 1, bar(FB_BARS.knows)),
    how: w(nb, 2, bar(FB_BARS.how)),
    numbers: w(nb, 4, bar(FB_BARS.numbers)),
    make: w(nb, 5, bar(FB_BARS.make)),
    talk: w(nb, 7, bar(FB_BARS.talk)),
    talkEnd: nb ? nb.t1 : bar(FB_BARS.talkEnd),
    we2: w(wr, 0, bar(FB_BARS.we2)),
    write: w(wr, 2, bar(FB_BARS.write)),
    grew2: w(wr, 5, bar(FB_BARS.grew2)),
    grown2: w(lead[1], 0, bar(FB_BARS.grown2)),
    not2: w(lead[1], 1, bar(FB_BARS.not2)),
    crafted2: w(lead[1], 2, bar(FB_BARS.crafted2)),
    back2: w(back[1], 0, bar(FB_BARS.back2)),
    back2c: w(back[1], 2, bar(FB_BARS.back2c)),
    wk: wk ? wk.words.map((x) => x.t0) : [0, 1, 2, 3, 4, 5].map((k) => bar(FB_BARS.wk0 + k * FB_BARS.wkStep)),
    wd: wd ? wd.words.map((x) => x.t0) : [0, 1, 2, 3, 4, 5].map((k) => bar(FB_BARS.wd0 + k * FB_BARS.wdStep)),
    made: wd ? wd.words[wd.words.length - 1].t0 : bar(FB_BARS.made),
    beats,
  };
}

// ---------------------------------------------------------------- layout
const ROOT = new THREE.Vector3(0, -1.0, 0);
const BUILD_POS = new THREE.Vector3(0, 0.55, -5.2);
const GREW_POS = new THREE.Vector3(5.6, -0.5, -10.2);
const GROWN_POS = new THREE.Vector3(0, 0, 36);
const CODE_POS = new THREE.Vector3(-70, 0, 0);
const PANEL_POS = new THREE.Vector3(0, 0.35, 10.5);
const SHOG_POS = new THREE.Vector3(0, 0.5, -0.8);
/** the chorus sky's own glow (atmosphere): every shot starts from it; ch1's panel lifts it (PANEL_CH1) */
const ATMO_GLOW_DIR = new THREE.Vector3(0.2, 0.3, -1).normalize();
const ATMO_GLOW_COL = new THREE.Color(0.0025, 0.005, 0.012);
/**
 * ch1's panel (sweep 7): the creature stands right behind the glass, as in ch2, in ch1's own light (key from
 * behind, a hard rim, two eyes): a cold glow behind it in the murk turns it into a readable silhouette, its rim
 * and crevices are lifted, and it stands a little nearer the glass. Before, it was 21 units back at glow 0.25 and
 * read as two faint eyes on black.
 */
const PANEL_CH1 = {
  /** creature: offset from SHOG_POS, scale, Cherenkov glow, rim colour */
  pos: new THREE.Vector3(0.35, -0.45, 1.6),
  scale: 1.7,
  glow: 0.55,
  rim: [0.24, 0.5, 1.7] as [number, number, number],
  /** the glow behind it: colour, and its aim (a little above the creature, from the camera) */
  backGlow: [0.011, 0.023, 0.062] as [number, number, number],
  backGlowUp: 1.6,
};

interface World {
  root: THREE.Group;
  atmo: Atmosphere;
  dust: Dust;
  deep: Deep;
  org: GrowthMesh;
  orgPts: GrowthPoints;
  bead: THREE.Mesh;
  beadHalo: THREE.Mesh;
  build: SlabType;
  grew: SlabType;
  strike: GrowthMesh;
  strikePts: GrowthPoints;
  grewTree: GrowthMesh;
  grewPts: GrowthPoints;
  grewG: THREE.Group;
  grown: GrownSet;
  code: CodeSet;
  panel: PanelSet;
  panelP: PanelSet;
  shog: Shoggoth;
}

let worldP: Promise<World> | null = null;
let world: World | null = null;
const timesCache = new Map<string, Times>();

function haloMaterial(color: THREE.Color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uAmt: { value: 1 }, uStreak: { value: 0.5 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); mv.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAmt; uniform float uStreak; varying vec2 vUv;
      void main(){ vec2 q = (vUv - 0.5)*2.0; float r = length(q);
        float g = exp(-r*r*90.0)*0.4 + exp(-r*120.0)*3.0 + exp(-r*r*16.0)*0.01;
        float st = exp(-abs(q.y)*260.0) * exp(-abs(q.x)*2.2) * uStreak;
        gl_FragColor = vec4(uColor * (g + st) * uAmt * (1.0 - smoothstep(0.9, 1.0, max(r, abs(q.x)))), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function segDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ab = b.clone().sub(a);
  const t = clamp01(p.clone().sub(a).dot(ab) / ab.lengthSq());
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

async function buildWorld(ctx: SectionCtx): Promise<World> {
  const root = new THREE.Group();
  const atmo = new Atmosphere();
  const au = atmo.mat.uniforms;
  au.uTop.value.setRGB(0.0035, 0.0045, 0.008);
  au.uBottom.value.setRGB(0.0006, 0.0008, 0.0015);
  au.uGlowCol.value.copy(ATMO_GLOW_COL);
  au.uGlowDir.value.copy(ATMO_GLOW_DIR);
  au.uMurk.value = 0.5;
  root.add(atmo.mesh);
  const dust = new Dust(ctx.cin.lensUniforms, 2600, new THREE.Vector3(30, 18, 34));
  dust.mat.uniforms.uAmt.value = 0.35;
  root.add(dust.points);
  const deep = new Deep(ctx.cin.lensUniforms);
  root.add(deep.group);

  // ---- the organism: one root at the bead, attractors in a lumpy volume, a tunnel for the camera
  const R = 7.2;
  const inside = (x: number, y: number, z: number) => {
    const d = Math.hypot(x, y * 1.15, z);
    const th = Math.atan2(z, x);
    const ph = Math.atan2(y, Math.hypot(x, z));
    const rr = R * (0.82 + 0.14 * Math.sin(3 * th + 1.1) * Math.cos(2 * ph) + 0.08 * Math.sin(5 * th - 2 * ph));
    return d < rr && Math.hypot(x - ROOT.x, y - ROOT.y, z - ROOT.z) > 0.25;
  };
  const att = scatter(9000, new THREE.Box3(new THREE.Vector3(-R, -R, -R), new THREE.Vector3(R, R, R)), inside, 3);
  const tree0 = colonize({ attractors: att, roots: [[ROOT.x, ROOT.y, ROOT.z]], influence: 1.4, kill: 0.24, step: 0.08, rTip: 0.006, rMax: 0.07, rExp: 2.4, jitter: 0.25, seed: 7 });
  const pA = new THREE.Vector3(0.2, 0.4, -2.5);
  const pB = GREW_POS.clone().add(new THREE.Vector3(-0.6, 0.2, 2.5));
  const tmp = new THREE.Vector3();
  const tree = pruneTree(tree0, (x, y, z) => {
    if (Math.hypot(x - ROOT.x, y - ROOT.y, z - ROOT.z) < 0.45) return false;
    if (Math.abs(x) < 2.3 && Math.abs(y - 0.45) < 1.1 && z > -4.9 && z < 7.5) return true;
    // a shaft above the seed for the crane shot
    if (Math.abs(x - 0.2) < 1.3 && Math.abs(z - 0.9) < 1.3 && y > -0.1 && y < 7) return true;
    return segDist(tmp.set(x, y, z), pA, pB) < 1.5;
  });
  const org = new GrowthMesh(tree, { rings: 58 });
  const orgPts = new GrowthPoints(tree, ctx.cin.lensUniforms, 70);
  root.add(org, orgPts);

  // ---- the bead
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.8, 1.6).multiplyScalar(14) }));
  const beadHalo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMaterial(new THREE.Color(0.25, 0.5, 1.2)));
  root.add(bead, beadHalo);

  // ---- BUILD / GREW
  const build = new SlabType(CHORUS.build, { size: 2.3, depth: 0.42, layers: 12, stripes: 19, face: new THREE.Color(0xece6d8).multiplyScalar(1.05) });
  build.position.copy(BUILD_POS);
  const grew = new SlabType(CHORUS.grew, { size: 2.6, depth: 0.45, layers: 12, stripes: 17, face: new THREE.Color(0xece6d8).multiplyScalar(0.42), side: 0x0b0e15 });
  grew.position.copy(GREW_POS);
  grew.rotation.y = -0.42;
  root.add(build, grew);
  const B = BUILD_POS;
  const sTree = pathTree(
    [
      new THREE.Vector3(B.x - 5.8, B.y - 1.6, B.z - 0.8),
      new THREE.Vector3(B.x - 3.3, B.y - 0.55, B.z + 0.4),
      new THREE.Vector3(B.x - 1.0, B.y - 0.02, B.z + 0.5),
      new THREE.Vector3(B.x + 1.3, B.y + 0.18, B.z + 0.45),
      new THREE.Vector3(B.x + 3.1, B.y + 0.62, B.z + 0.3),
      new THREE.Vector3(B.x + 4.6, B.y + 1.45, B.z + 0.0),
    ],
    { r0: 0.17, r1: 0.03, step: 0.04, twigs: 16, twigLen: 0.9, seed: 3 },
  );
  const strike = new GrowthMesh(sTree, { rings: 34 });
  const strikePts = new GrowthPoints(sTree, ctx.cin.lensUniforms, 0);
  root.add(strike, strikePts);
  const M = rasterMask(CHORUS.grew, '900 {px}px "Big Shoulders Display"', 360);
  const H = 2.6 * 0.72;
  const { pts: gPts, map } = maskAttractors(M, H, 4200, 0.24, 'skin', 5);
  const roots: [number, number, number][] = [];
  for (let k = 0; k < 9; k++) roots.push([(-0.5 + (k + 0.5) / 9) * map.width, -H * 0.6, (k % 2 ? 1 : -1) * 0.3]);
  const gTree = colonize({ attractors: gPts, roots, influence: 0.4, kill: 0.06, step: 0.03, rTip: 0.006, rMax: 0.045, jitter: 0.4, seed: 5 });
  const grewTree = new GrowthMesh(gTree, { rings: 50 });
  const grewPts = new GrowthPoints(gTree, ctx.cin.lensUniforms, 14);
  const grewG = new THREE.Group();
  grewG.add(grewTree, grewPts);
  grewG.position.copy(GREW_POS);
  grewG.rotation.y = -0.42;
  root.add(grewG);

  // ---- GROWN, the code, the panel, the thing
  const grown = buildGrown(ctx.cin.lensUniforms);
  grown.group.position.copy(GROWN_POS);
  root.add(grown.group);
  const code = buildCode(ctx.cin.lensUniforms);
  code.group.position.copy(CODE_POS);
  root.add(code.group);
  const panel = buildPanel();
  panel.group.position.copy(PANEL_POS);
  root.add(panel.group);
  // portrait: a narrower, taller slab so the rows stay legible on a phone
  const panelP = buildPanel(4.3, 5.2, 0.118, PANEL_P_ROWS_ON ? PANEL_P_ROW_GAP : 0.62, PANEL_P_TRACK_ON ? PANEL_P_ROW_TRACK : 0);
  panelP.group.position.copy(PANEL_POS);
  root.add(panelP.group);
  const shog = new Shoggoth();
  root.add(shog.mesh);

  // fit the SDF ghosts once troika has laid them out (callback; never block setup on text)
  for (const g of [grown.ghost, grown.ghostBack]) {
    const f = () => fitGhost(g);
    g.addEventListener('synccomplete' as never, f);
  }
  for (const m of [org, strike, grewTree, grown.tree, code.tree]) m.u.uFog.value.copy(DEEP_FOG);
  return { root, atmo, dust, deep, org, orgPts, bead, beadHalo, build, grew, strike, strikePts, grewTree, grewPts, grewG, grown, code, panel, panelP, shog };
}

// ---------------------------------------------------------------- helpers
const V = (id: string) => (id === 'ch3' ? 2 : id === 'ch2' ? 1 : 0);

function growFront(t: number, t0: number, maxS: number, tau: number, tail = 0) {
  if (t < t0) return -0.01;
  const x = t - t0;
  return maxS * (1 - Math.exp(-x / tau)) + tail * x;
}

function setGrowth(m: GrowthMesh, p: GrowthPoints | null, t: number, F: number, o: Partial<Record<string, number>> = {}) {
  m.visible = true;
  const u = m.u;
  u.uFront.value = F;
  u.uTime.value = t;
  u.uTipHeat.value = o.tipHeat ?? 7;
  u.uTipLen.value = o.tipLen ?? 0.3;
  u.uGrowR.value = o.growR ?? 1.0;
  u.uSignal.value = o.signal ?? 0.5;
  u.uEmit.value = o.emit ?? 0.04;
  u.uDim.value = o.dim ?? 1;
  u.uLineAmt.value = o.lineAmt ?? 1;
  u.uScaleR.value = o.scaleR ?? 1;
  u.uPull.value = o.pull ?? 0;
  u.uSigSpeed.value = o.sigSpeed ?? 7;
  u.uSway.value = o.sway ?? 1;
  u.uFogD.value = o.fog ?? 0.035;
  if (p) {
    p.visible = true;
    const q = p.u;
    q.uFront.value = F;
    q.uTime.value = t;
    q.uTips.value = o.tips ?? 7;
    q.uAct.value = o.act ?? 0;
    q.uPull.value = o.pull ?? 0;
    q.uWaveSpeed.value = o.waveSpeed ?? 3;
    q.uWaveLen.value = o.waveLen ?? 3;
    q.uSway.value = o.sway ?? 1;
  }
}

function hideAll(W: World) {
  W.orgPts.u.uScale.value = 1;
  W.grown.pts.u.uScale.value = 2.2;
  for (const o of [W.org, W.orgPts, W.bead, W.beadHalo, W.build, W.grew, W.strike, W.strikePts, W.grewTree, W.grewPts, W.grown.group, W.code.group, W.panel.group, W.panelP.group, W.shog.mesh]) o.visible = false;
}

/** shoggoth light rigs: silhouette (ch1), half (ch2), full (ch3) */
function shogLight(W: World, mode: number) {
  const u = W.shog.mat.uniforms;
  if (mode === 0) {
    // ch1: a silhouette: key from behind, thin hard rim, eyes carry the frame
    u.uKeyDir.value.set(0.2, 0.5, -1).normalize();
    u.uRimDir.value.set(-0.3, 0.4, -1).normalize();
    u.uRimCol.value.set(0.12, 0.26, 0.9);
  } else if (mode === 1) {
    u.uKeyDir.value.set(0.95, 0.35, 0.05).normalize();
    u.uRimDir.value.set(-0.7, 0.3, -0.7).normalize();
    u.uRimCol.value.set(0.3, 0.6, 1.8);
  } else {
    u.uKeyDir.value.set(-0.6, 0.75, 0.35).normalize();
    u.uRimDir.value.set(0.6, 0.3, -0.75).normalize();
    u.uRimCol.value.set(0.3, 0.6, 1.5);
  }
}

/**
 * tighten the raymarch bounding sphere to the rig's actual extent (the stock
 * bound is 4.2 x scale; rays inside it march even when they miss). Same
 * silhouette, far fewer wasted steps when the creature fills the frame.
 */
function tightBound(W: World) {
  const R = W.shog.last;
  const c = new THREE.Vector3(R.bound.x, R.bound.y, R.bound.z);
  let r = 0;
  const grow = (x: number, y: number, z: number, rad: number) => {
    r = Math.max(r, Math.hypot(x - c.x, y - c.y, z - c.z) + rad);
  };
  for (const b of R.body) grow(b.x, b.y, b.z, b.w * 1.35);
  for (const k of R.knobs) grow(k.x, k.y, k.z, k.w * 1.2);
  for (const tp of R.tent) grow(tp.x, tp.y, tp.z, tp.w * 1.3 + 0.03);
  for (const e of R.eyes) grow(e.c.x, e.c.y, e.c.z, e.r * 1.4);
  if (R.mask.s > 0) grow(R.mask.c.x, R.mask.c.y, R.mask.c.z, R.mask.s * 1.2);
  W.shog.mat.uniforms.uBound.value.set(c.x, c.y, c.z, Math.min(R.bound.w, r + 0.15 * W.shog.P.scale));
}

/** per-eye opening (the rig only has a global one) + optional exact stare at a point */
function shogEyes(W: World, open: (i: number) => number, stare?: THREE.Vector3, stareAmt = 0) {
  tightBound(W);
  const u = W.shog.mat.uniforms;
  W.shog.last.eyes.forEach((e, i) => {
    e.open *= clamp01(open(i));
    u.uEyeG.value[i].w = e.open;
    if (stare && stareAmt > 0) {
      const d = stare.clone().sub(e.c).normalize();
      const g = new THREE.Vector3(u.uEyeG.value[i].x, u.uEyeG.value[i].y, u.uEyeG.value[i].z).lerp(d, stareAmt).normalize();
      u.uEyeG.value[i].x = g.x;
      u.uEyeG.value[i].y = g.y;
      u.uEyeG.value[i].z = g.z;
    }
  });
}

function baseGrade(ctx: SectionCtx) {
  const G = ctx.cin.grade;
  G.bloom = GRADE.bloom;
  G.exposure = GRADE.exposure;
  G.vignette = GRADE.vignette;
  G.lift = [...GRADE.lift];
  G.grain = GRADE.grain;
  G.contrast = GRADE.contrast;
  return G;
}

// ---------------------------------------------------------------- S1 + S2: the burst, BUILD, GREW
function shotBurst(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const v = V(ctx.id);
  const maxS = W.org.tree.maxS;
  const F = growFront(t, T.talks, maxS * 1.02, 0.62 - 0.08 * v, 0.0);
  setGrowth(W.org, W.orgPts, t, F, { tipHeat: 9 + 2 * v, tipLen: 0.9, growR: 1.4, emit: 0.06, signal: 0.8 * seg(t, T.talks + 0.4, T.talks + 1.4), act: 0.4 * seg(t, T.talks + 0.8, T.talks + 2), fog: 0.05 });
  const pre = t < T.talks;
  W.bead.visible = W.beadHalo.visible = t < T.talks + 0.35;
  const pulse = hit(t, T.it0, 0.18);
  const burst = hit(t, T.talks, 0.09);
  W.bead.position.copy(ROOT);
  W.beadHalo.position.copy(ROOT);
  const beadIn = ctx.id === 'ch1' ? 1 : seg(t, T.it0 - 0.35, T.it0 + 0.05);
  W.bead.scale.setScalar(pre ? (1 + 0.5 * pulse) * Math.max(0.05, beadIn) : 1 + 5 * (1 - Math.exp(-(t - T.talks) / 0.05)));
  (W.bead.material as THREE.MeshBasicMaterial).color.setRGB(0.5, 0.8, 1.6).multiplyScalar(pre ? 6.5 * (1 + pulse) * beadIn : 30 * (1 - seg(t, T.talks, T.talks + 0.35)));
  const hs = pre ? 2.4 * (1 + 0.3 * pulse) : 2.4 + 2.5 * seg(t, T.talks, T.talks + 0.2);
  W.beadHalo.scale.set(hs, hs, 1);
  (W.beadHalo.material as THREE.ShaderMaterial).uniforms.uAmt.value = pre ? (1 + pulse) * beadIn : 2 * (1 - seg(t, T.talks, T.talks + 0.3));

  if (t > T.we1 - 0.15) {
    W.build.visible = true;
    W.build.opacity = smooth(seg(t, T.we1 - 0.15, T.we1 + 0.25));
    W.build.scale.setScalar(0.92 + 0.08 * easeOutExpo(seg(t, T.we1 - 0.15, T.we1 + 0.6)));
    const struck = seg(t, T.build + 0.05, T.build + 0.35);
    W.build.faceMat.uni.uGain.value = 1.0 - 0.7 * struck + 1.4 * hit(t, T.build + 0.08, 0.08);
    const sF = growFront(t, T.build - 0.1, W.strike.tree.maxS * 1.05, 0.14);
    setGrowth(W.strike, W.strikePts, t, sF, { tipHeat: 10, growR: 0.5, tips: 10, signal: 0.8 });
  }
  if (t > T.we1b - 0.3) {
    W.grew.visible = true;
    W.grew.opacity = smooth(seg(t, T.we1b - 0.3, T.grew1));
    W.grew.faceMat.uni.uGlow.value = 0.25 * hit(t, T.grew1, 0.25);
    const gF = growFront(t, T.grew1 - 0.05, W.grewTree.tree.maxS * 1.05, 0.25, 0.2);
    setGrowth(W.grewTree, W.grewPts, t, gF, { tipHeat: 9, growR: 0.35, emit: 0.1, tips: 8, act: 0.3 });
  }

  // camera: close on the bead; recoil as it bursts; down the tunnel of growth to BUILD; truck to GREW
  const portrait = cin.portrait;
  const fov = portrait ? 56 : 36;
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  let focus: number;
  let ap = 0.035;
  if (pre) {
    const k = seg(t, T.it0 - 0.3, T.talks);
    pos = new THREE.Vector3(0.28, 0.1, lerp(2.0, 1.7, smooth(k))).add(ROOT);
    tgt = ROOT.clone();
    focus = pos.distanceTo(ROOT);
    ap = 0.02;
  } else if (t < T.we1b) {
    // crane up the shaft as it bursts (a starburst seen from above), then swoop down the tunnel to BUILD
    const k1 = easeOutExpo(seg(t, T.talks, T.talks + 0.9));
    const k2 = easeInOutCubic(seg(t, T.talks + 0.7, T.build + 0.1));
    const a = new THREE.Vector3(0.28, 0.1, 1.7).add(ROOT).lerp(new THREE.Vector3(0.35, 4.6, 1.35), k1);
    pos = a.lerp(new THREE.Vector3(-0.1, 0.55, 1.0), k2);
    tgt = ROOT.clone().lerp(BUILD_POS, smooth(seg(t, T.talks + 0.75, T.we1 + 0.2)));
    focus = lerp(pos.distanceTo(ROOT), pos.distanceTo(BUILD_POS), smooth(seg(t, T.talks + 0.7, T.we1)));
  } else {
    const k = easeInOutCubic(seg(t, T.we1b - 0.05, T.grown1 + 0.1));
    pos = new THREE.Vector3(-0.1, 0.55, 1.0).lerp(new THREE.Vector3(3.3, -0.05, -3.9), k);
    tgt = BUILD_POS.clone().lerp(GREW_POS, smooth(seg(t, T.we1b, T.grew1 + 0.1)));
    focus = lerp(pos.distanceTo(BUILD_POS), pos.distanceTo(GREW_POS), smooth(seg(t, T.grew1 - 0.2, T.grew1 + 0.15)));
  }
  if (portrait) pos.add(pos.clone().sub(tgt).multiplyScalar(t > T.we1 - 0.3 ? 0.75 : 0.25));
  pos.add(shake(t, 0.006 + 0.05 * burst + 0.03 * hit(t, T.build + 0.05, 0.12) + 0.02 * hit(t, T.grew1, 0.12), 3));
  cin.shot(pos, tgt, { fov, focus, aperture: ap, roll: 0.03 * Math.sin(t * 0.6) + 0.04 * burst + 0.45 * Math.sin(Math.PI * seg(t, T.talks + 0.25, T.we1 + 0.35)) * (pre ? 0 : 1) });
  const G = baseGrade(ctx);
  G.bloom = 0.3 + 0.6 * burst;
  G.flash = 0.16 * burst;
  G.flashColor = [0.55, 0.72, 1.0];
  G.aberration = 0.8 + 3 * burst;
}

// ---------------------------------------------------------------- S3 / S7: GROWN, not crafted
function shotGrown(ctx: SectionCtx, W: World, T: Times, t: number, second: boolean) {
  const cin = ctx.cin;
  const v = V(ctx.id);
  const S = W.grown;
  S.group.visible = true;
  const g0 = second ? T.grown2 : T.grown1;
  const n0 = second ? T.not2 : T.not1;
  const c0 = second ? T.crafted2 : T.crafted1;
  const b0 = second ? T.back2 : T.back1;
  const bc = second ? T.back2c : T.back1c;
  const end = second ? T.wk[0] : T.nobody;
  const maxS = S.tree.tree.maxS;
  const F = growFront(t, g0 - 0.06, maxS * 1.03, 0.3, 0.05);
  const pulse = hit(t, b0, 0.35) + 0.6 * hit(t, bc, 0.3);
  setGrowth(S.tree, S.pts, t, F, { tipHeat: 8, tipLen: 0.25, growR: 0.5, signal: 0.6 + 1.0 * pulse, emit: 0.3 + 0.35 * pulse, tips: 12, act: 0.9 + 1.0 * pulse, sigSpeed: 9, sway: 0.3, fog: 0.006, lineAmt: 1 });
  S.tree.u.uRimAmt.value = 2.2;
  S.tree.u.uLine.value.setRGB(0.93, 0.9, 0.85).multiplyScalar(1.6);
  const glow = smooth(seg(F, 0.2, maxS * 0.9));
  const gh = S.ghost as unknown as { color: THREE.Color; outlineColor: THREE.Color; fillOpacity: number; outlineOpacity: number };
  gh.color = new THREE.Color(0.2, 0.42, 1.0).multiplyScalar(0.03 * glow * (1 + 1.5 * pulse));
  gh.outlineColor = new THREE.Color(0.3, 0.55, 1.3).multiplyScalar(0.3 * glow * (1 + 1.2 * pulse));
  (S.ghostBack as unknown as { color: THREE.Color }).color = new THREE.Color(0.05, 0.12, 0.35).multiplyScalar(0.02 * glow);
  // the plate: seams glow on "not", it blows apart on "crafted"
  const crack = smooth(seg(t, n0 - 0.05, n0 + 0.2)) * (0.8 + 0.2 * Math.sin(t * 60));
  S.plate.group.visible = t < c0 + 2.2;
  S.plate.pose(t - c0, crack, hit(t, c0, 0.25), t);

  // the thing behind the word (second pass only)
  if (second) {
    W.shog.mesh.visible = true;
    const sc = [2.2, 2.6, 3.4][v];
    W.shog.update(t, { grow: 1, agitation: 0.5, pulse: ctx.clock.audio.kickP(t) * 0.6, eyesOpen: 1, gaze: cin.camera.position, mask: 0, glow: 0.9, pos: GROWN_POS.clone().add(new THREE.Vector3(0.6, 0.4, -9.5)), scale: sc, yaw: 0.2 });
    shogLight(W, v);
    const eyesFor = v === 0 ? [0, 2] : v === 1 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    shogEyes(W, (i) => (eyesFor.includes(i) ? seg(t, g0 + 0.2 + i * 0.12, g0 + 0.5 + i * 0.12) : 0), cin.camera.position, 0.8);
  }

  // camera
  const portrait = cin.portrait;
  const fov = portrait ? 64 : 34;
  const G0 = GROWN_POS;
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  if (!second) {
    const k1 = easeOutExpo(seg(t, g0, g0 + 1.4));
    const k2 = easeInOutCubic(seg(t, b0 - 0.4, end + 0.2));
    pos = new THREE.Vector3(-1.1, 0.6, 16.2).lerp(new THREE.Vector3(-0.3, 0.1, 13.2), k1).lerp(new THREE.Vector3(6.0, -1.5, 10.6), k2).add(G0);
    tgt = new THREE.Vector3(0, -0.45, 0).lerp(new THREE.Vector3(0.9, -0.2, 0), k2).add(G0);
  } else {
    const k1 = easeOutExpo(seg(t, g0, g0 + 1.4));
    const k2 = easeInOutCubic(seg(t, b0 - 0.3, end + 0.1));
    pos = new THREE.Vector3(-5.0, -3.2, 12.2).lerp(new THREE.Vector3(-2.0, -2.3, 11.0), k1).lerp(new THREE.Vector3(1.3, 0.2, 16.5), k2).add(G0);
    tgt = new THREE.Vector3(0, 0.1, 0).lerp(new THREE.Vector3(0.3, 0.4, -3), k2).add(G0);
  }
  if (portrait) {
    // sight along the word: G near and huge, N receding into the dark
    const kk = easeOutExpo(seg(t, g0, g0 + 1.6));
    const k2 = easeInOutCubic(seg(t, b0 - 0.4, end + 0.1));
    pos = (second ? new THREE.Vector3(-8.8, -2.6, 6.2) : new THREE.Vector3(-9.6, 0.4, 7.4)).lerp(second ? new THREE.Vector3(-7.4, -2.0, 5.4) : new THREE.Vector3(-8.2, 0.1, 6.2), kk).lerp(second ? new THREE.Vector3(-6.2, 0.5, 9.0) : new THREE.Vector3(-4.6, -1.2, 8.8), k2).add(G0);
    tgt = new THREE.Vector3(-1.4, -0.5, 0).lerp(new THREE.Vector3(-0.4, -0.2, -0.5), k2).add(G0);
    const pull = second ? GROWN_PORTRAIT_PULL.second : GROWN_PORTRAIT_PULL.first;
    pos.sub(tgt).multiplyScalar(lerp(pull[0], pull[1], k2)).add(tgt);
  }
  const imp = hit(t, c0, 0.14);
  pos.add(shake(t, 0.006 + 0.07 * imp + 0.02 * hit(t, g0, 0.1), 5));
  const focus = portrait ? pos.distanceTo(G0.clone().add(new THREE.Vector3(-2, 0, 0))) : pos.distanceTo(G0) * 0.98;
  cin.shot(pos, tgt, { fov, focus, aperture: 0.06, roll: -0.02 + 0.015 * Math.sin(t * 0.5) + 0.05 * imp * Math.sin(t * 40) });
  const G = baseGrade(ctx);
  G.bloom = 0.32 + 0.35 * imp + 0.2 * hit(t, g0, 0.2);
  G.flash = 0.1 * hit(t, g0, 0.08) + 0.12 * imp;
  G.flashColor = [0.6, 0.75, 1.0];
  G.aberration = 0.8 + 2.5 * imp;
}

// ---------------------------------------------------------------- S4: nobody knows (the city at night)
function shotCity(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const v = V(ctx.id);
  const k = seg(t, T.nobody, T.talkEnd + 0.3);
  const flash = hit(t, T.talk, 0.25);
  setGrowth(W.org, W.orgPts, t, 1e9, {
    tipHeat: 0,
    dim: 0.16 + 0.25 * flash,
    lineAmt: 0.6,
    signal: 0.9 + 0.8 * hit(t, T.numbers, 0.5),
    sigSpeed: 5,
    emit: 0.015,
    tips: 0,
    act: (2.2 + 1.5 * hit(t, T.knows, 0.6) + 2.0 * hit(t, T.numbers, 0.4) + 3.0 * flash) * (0.8 + 0.25 * v),
    waveSpeed: 2.4,
    waveLen: 2.2,
    sway: 0.6,
    fog: 0.05,
  });
  W.orgPts.u.uScale.value = 7;
  const portrait = cin.portrait;
  const fov = portrait ? 62 : 42;
  const e = easeInOutCubic(k);
  const hgt = lerp(11.5, 2.6, e);
  const ang = lerp(0.2, 1.4, e);
  const pos = new THREE.Vector3(Math.sin(ang) * lerp(1.5, 4.8, e), hgt, Math.cos(ang) * lerp(1.5, 4.8, e));
  const tgt = new THREE.Vector3(0, lerp(0, 0.6, e), 0);
  if (portrait) pos.multiplyScalar(1.2);
  pos.add(shake(t, 0.01 + 0.04 * flash, 7));
  cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt) * lerp(0.95, 0.8, e), aperture: lerp(0.035, 0.03, e), roll: lerp(0.4, -0.15, e) });
  const G = baseGrade(ctx);
  G.bloom = 0.42 + 0.3 * flash;
}

// ---------------------------------------------------------------- S5: the gap (it gathers into a form)
const k0 = (t: number, g0: number) => easeInOutCubic(seg(t, g0 - 0.3, g0 + 2.4));
function gapBeats(T: Times) {
  const g0 = T.talkEnd + 0.3;
  return T.beats.filter((b) => b > g0 + 0.9 && b < T.we2 - 0.2);
}

function shotReveal(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const v = V(ctx.id);
  const g0 = T.talkEnd + 0.3;
  const pull = smooth(seg(t, g0 - 0.2, g0 + 1.8));
  const fade = smooth(seg(t, g0 + 0.9, g0 + 2.6));
  if (fade < 0.999) {
    setGrowth(W.org, W.orgPts, t, 1e9, { tipHeat: 0, dim: 0.5 * (1 - fade), lineAmt: 0.8, signal: 1.2 * (1 - fade), emit: 0.03, tips: 0, act: 1.2 * (1 - fade), pull, scaleR: 1 - 0.7 * fade });
    W.org.u.uPullC.value.copy(SHOG_POS);
    W.orgPts.u.uPullC.value.copy(SHOG_POS);
  }
  const sc = [1.55, 1.9, 3.3][v];
  const sp = v === 2 ? SHOG_POS.clone().add(new THREE.Vector3(0, 2.2, -2)) : SHOG_POS;
  const grow = smooth(seg(t, g0 + 0.5, g0 + 2.6));
  W.shog.mesh.visible = grow > 0.001;
  const beats = gapBeats(T);
  W.shog.update(t, { grow: 0.2 + 0.8 * grow, agitation: 0.45 + 0.3 * v, pulse: ctx.clock.audio.kickP(t) * 0.8, eyesOpen: 1, gaze: cin.camera.position, mask: 0, glow: (v === 0 ? 0.25 : 1) * (0.3 + 0.7 * grow), pos: sp, scale: sc * (0.4 + 0.6 * grow), yaw: 0.15 });
  shogLight(W, v);
  // ch1's hatch: the form rises dark out of a dimming nest, so its thin rim is lifted until it has grown (REVEAL_HATCH_RIM)
  if (v === 0) W.shog.mat.uniforms.uRimCol.value.multiplyScalar(lerp(REVEAL_HATCH_RIM, 1, grow));
  const order = v === 0 ? [0, 2] : v === 1 ? [0, 2, 1, 3, 5, 4] : [0, 2, 1, 3, 5, 4, 6, 7, 8, 9, 10];
  shogEyes(W, (i) => {
    const k = order.indexOf(i);
    if (k < 0) return 0;
    const bt = beats[Math.min(beats.length - 1, Math.floor(k * Math.max(1, beats.length / order.length)))] ?? g0 + 1.5 + k * 0.3;
    return easeOutExpo(seg(t, bt - 0.02, bt + 0.18));
  }, cin.camera.position, 0.6);
  // camera: from above the growth, sinking to face what it became
  const portrait = cin.portrait;
  const fov = (portrait ? 58 : 36) + (v === 2 ? 8 * k0(t, g0) : 0);
  const k = easeInOutCubic(seg(t, g0 - 0.3, g0 + 2.4));
  const k2 = seg(t, g0 + 2.4, T.we2);
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  if (v === 2) {
    // colossal: low and far, looking up at it
    pos = new THREE.Vector3(4.8, 5, 6.5).lerp(new THREE.Vector3(3.2, -3.4, 17.5), k).add(new THREE.Vector3(-1.2 * k2, 0.2 * k2, -1.5 * k2));
    tgt = new THREE.Vector3(0, 0.6, 0).lerp(sp.clone().add(new THREE.Vector3(0, 1.4, 0)), k);
  } else {
    pos = new THREE.Vector3(4.8, 5, 6.5).lerp(new THREE.Vector3(0.9, 0.7, 7.2 - v * 0.6), k).add(new THREE.Vector3(-0.3 * k2, 0, -0.9 * k2));
    tgt = new THREE.Vector3(0, 0.6, 0).lerp(sp, k);
  }
  const back = v === 0 && HATCH_CLOSE_ON ? lerp(REVEAL_PORTRAIT_BACK.hatch, REVEAL_PORTRAIT_BACK.grown, grow) : REVEAL_PORTRAIT_BACK.grown;
  if (portrait) pos.add(pos.clone().sub(tgt).multiplyScalar(v === 2 ? -0.35 * k : back));
  pos.add(shake(t, 0.006 + 0.012 * ctx.clock.audio.kickP(t), 9));
  cin.shot(pos, tgt, { fov, focus: pos.distanceTo(sp) - sc * 0.6, aperture: 0.05, roll: 0.02 * Math.sin(t * 0.4) });
  const G = baseGrade(ctx);
  G.bloom = 0.32;
}

// ---------------------------------------------------------------- S6: WRITE (a function nobody wrote)
function shotWrite(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const C = W.code;
  C.group.visible = true;
  const on = smooth(seg(t, T.we2 - 0.1, T.we2 + 0.25));
  const hl = hit(t, T.write, 0.3);
  const dis0 = T.write + 0.12;
  let gi = 0;
  const total = C.runs.reduce((s, r) => s + r.glyphs.length, 0);
  for (const r of C.runs) {
    for (const g of r.glyphs) {
      const x = gi / Math.max(1, total - 1);
      const td = dis0 + x * 0.35;
      const d = clamp01((t - td) / 0.45);
      const a = on * (1 - smooth(d));
      g.visible = a > 0.01;
      g.position.copy(g.home);
      g.position.y += d * d * (0.5 + hashN(gi) * 1.2);
      g.position.z += d * (hashN(gi * 3.1) - 0.3) * 1.5;
      g.rotation.z = d * (hashN(gi * 5.3) - 0.5) * 2;
      g.fillOpacity = a;
      gi++;
    }
  }
  for (const g of C.gutter) for (const gl of g.glyphs) gl.fillOpacity = on * (1 - smooth(seg(t, dis0, dis0 + 0.6)));
  const blink = Math.floor((t - T.we2) * 2.4) % 2 === 0 ? 1 : 0.15;
  placeCursor(C);
  C.cursor.visible = t < dis0 + 0.3;
  (C.cursor.material as THREE.MeshBasicMaterial).opacity = on * blink * (1 + 2 * hl);
  updatePane(C, t, on, C.cursor.visible ? on * blink * (1 + 2 * hl) : 0);
  const F = growFront(t, dis0 + 0.1, C.tree.tree.maxS * 1.05, 0.45, 0.3);
  const gp = hit(t, T.grew2, 0.3);
  setGrowth(C.tree, C.pts, t, F, { tipHeat: 9, growR: 0.5, tips: 9, act: 0.3 + 1.2 * gp, signal: 0.6 + 1.2 * gp, emit: 0.05 + 0.2 * gp, sway: 0.4, fog: 0.012 });
  const portrait = cin.portrait;
  const fov = portrait ? 62 : 36;
  const k = easeInOutCubic(seg(t, T.we2 - 0.2, T.grown2));
  const pos = CODE_POS.clone().add(new THREE.Vector3(lerp(-3.2, -0.2, k), lerp(0.9, -0.3, k), lerp(14.5, 17.5, easeOutExpo(seg(t, dis0, dis0 + 1.4)) * 0.7 + k * 0.3)));
  const tgt = CODE_POS.clone().add(new THREE.Vector3(lerp(-1.6, -0.6, k), 0.1 + 1.6 * easeInOutCubic(seg(t, T.write + 0.3, T.grown2)), 0));
  if (portrait) {
    pos.copy(CODE_POS).add(new THREE.Vector3(lerp(-10.5, -9.0, k), lerp(0.6, 0.2, k), lerp(5.6, 8.5, k)));
    tgt.copy(CODE_POS).add(new THREE.Vector3(lerp(-4.2, CODE_PORTRAIT_AIM_END, k), lerp(0.1, 1.2, k), 0));
    pos.sub(tgt).multiplyScalar(CODE_PORTRAIT_PULL).add(tgt);
  }
  pos.add(shake(t, 0.005 + 0.04 * hit(t, dis0, 0.15) + 0.03 * hit(t, T.grew2, 0.12), 11));
  cin.shot(pos, tgt, { fov, focus: portrait ? pos.distanceTo(CODE_POS.clone().add(new THREE.Vector3(-4, 0, 0))) : pos.distanceTo(tgt), aperture: 0.045, roll: 0.02 });
  const G = baseGrade(ctx);
  G.bloom = 0.32 + 0.3 * hit(t, T.grew2, 0.2);
}

// ---------------------------------------------------------------- S8: we know how to make it (the panel)
function shotPanel(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const v = V(ctx.id);
  const P = cin.portrait ? W.panelP : W.panel;
  P.group.visible = true;
  const on = smooth(seg(t, T.wk[0] - 0.25, T.wk[0] + 0.1));
  const gu = (P.glass.material as THREE.ShaderMaterial).uniforms;
  gu.uAmt.value = on;
  gu.uScan.value = P.h / 2 - (((t - T.wk[0]) * 3.2) % (P.h + 1));
  const ticks = [T.wk[0], T.wk[1], T.wk[2], T.wk[3], T.wk[4]];
  P.rows.forEach((r, i) => {
    const a = on * smooth(seg(t, T.wk[0] - 0.2 + i * 0.04, T.wk[0] + 0.1 + i * 0.04));
    r.fillOpacity = a;
    P.nums[i].fillOpacity = a;
    const f = seg(t, ticks[i] - 0.02, ticks[i] + 0.06);
    const bm = P.boxes[i].material as THREE.ShaderMaterial;
    bm.uniforms.uFill.value = f * a + 0.0001;
    bm.uniforms.uHot.value = hit(t, ticks[i], 0.18);
    P.boxes[i].visible = a > 0.01;
    P.checks[i].visible = f > 0.01;
    P.checks[i].scale.setScalar(easeOutExpo(f) * (1 + 0.4 * hit(t, ticks[i], 0.1)));
  });
  P.title.fillOpacity = on;
  // the punchline lights as the last box ticks (chorus-panel.ts FOOTER); with ?tags=0 it stays the dim small print
  const lit = P.footerLit ? smooth(seg(t, ticks[4] + FOOTER.litAfter, ticks[4] + FOOTER.litAfter + FOOTER.litOver)) : 0;
  P.footer.fillOpacity = on * (1 - lit);
  if (P.footerLit) P.footerLit.fillOpacity = on * lit;
  P.stamp.fillOpacity = smooth(seg(t, T.wk[5] - 0.02, T.wk[5] + 0.15));
  P.stamp.scale.setScalar(1 + 0.3 * hit(t, T.wk[5], 0.12));
  // the thing waits behind the glass, out of focus
  W.shog.mesh.visible = true;
  const sc = v === 0 ? PANEL_CH1.scale : [1.55, 1.9, 3.3][v];
  // ch3: colossal, looming beside and behind the glass (never under the rows or the sung line)
  const sp = v === 2 ? SHOG_POS.clone().add(cin.portrait ? new THREE.Vector3(4.2, -2.4, -7) : new THREE.Vector3(5.5, -1.8, -6)) : v === 0 ? SHOG_POS.clone().add(PANEL_CH1.pos) : SHOG_POS.clone().add(new THREE.Vector3(0, -0.5, 0));
  W.shog.update(t, { grow: 1, agitation: 0.4 + 0.2 * v, pulse: ctx.clock.audio.kickP(t) * 0.5, eyesOpen: 1, gaze: cin.camera.position, mask: 0, glow: v === 0 ? PANEL_CH1.glow : 0.8, pos: sp, scale: sc, yaw: 0.15 });
  shogLight(W, v);
  if (v === 0) W.shog.mat.uniforms.uRimCol.value.set(...PANEL_CH1.rim);
  const order = v === 0 ? [0, 2] : v === 1 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  shogEyes(W, (i) => (order.includes(i) ? 1 : 0), cin.camera.position, 0.4);
  const portrait = cin.portrait;
  const fov = portrait ? 60 : 34;
  const k = easeInOutCubic(seg(t, T.wk[0] - 0.4, T.wd[0]));
  const pc = PANEL_POS;
  const pos = pc.clone().add(portrait ? new THREE.Vector3(lerp(1.0, 0.3, k), lerp(0.9, 0.5, k), lerp(9.6, 8.6, k)) : new THREE.Vector3(lerp(1.6, 0.5, k), lerp(1.3, 0.8, k), lerp(11.2, 9.6, k)));
  // aim above the panel so it sits in the lower three quarters (the lyric line lives on top)
  const tgt = pc.clone().add(new THREE.Vector3(lerp(0.3, 0, k), lerp(0.75, 0.6, k) * (portrait ? 1.3 : 1), 0));
  pos.add(shake(t, 0.004, 13));
  cin.shot(pos, tgt, { fov, focus: pos.distanceTo(pc), aperture: 0.07, roll: -0.03 + 0.01 * Math.sin(t) });
  if (v === 0) {
    // ch1: a cold glow in the murk behind the thing, so it stands against it
    const au = W.atmo.mat.uniforms;
    au.uGlowDir.value.copy(sp).add(new THREE.Vector3(0, PANEL_CH1.backGlowUp * sc, 0)).sub(pos).normalize();
    au.uGlowCol.value.setRGB(...PANEL_CH1.backGlow).multiplyScalar(on);
  }
  const G = baseGrade(ctx);
  G.saturation = 0.85;
}

// ---------------------------------------------------------------- S9: we don't know what we made
function shotMade(ctx: SectionCtx, W: World, T: Times, t: number) {
  const cin = ctx.cin;
  const v = V(ctx.id);
  const t0 = T.wd[0];
  const what = T.wd[3] ?? T.made - 0.6;
  const P = cin.portrait ? W.panelP : W.panel;
  // hard cut on "We": the panel is gone and we are face to face with the thing
  P.group.visible = false;
  W.shog.mesh.visible = true;
  const sc = [1.55, 1.9, 3.3][v];
  const sp = v === 2 ? SHOG_POS.clone().add(new THREE.Vector3(0, 2.2, -2)) : SHOG_POS;
  const glitch = hit(t, T.made, 0.3);
  const stare = smooth(seg(t, what - 0.05, what + 0.12));
  W.shog.update(t, { grow: 1, agitation: 0.5 + 0.3 * v + 0.6 * glitch, pulse: ctx.clock.audio.kickP(t) * 0.6 + glitch, eyesOpen: 1, gaze: cin.camera.position, mask: 0, glow: (v === 0 ? 0.3 : 0.9) + 0.8 * glitch, pos: sp, scale: sc, yaw: 0.15 });
  shogLight(W, v);
  const base = v === 0 ? [0, 2] : v === 1 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  shogEyes(W, (i) => (base.includes(i) ? 1 : 0) + stare, cin.camera.position, 0.5 + 0.5 * stare);
  // camera: after the cut, a slow orbit-and-settle toward it (slow enough to stay crisp in the shutter)
  const portrait = cin.portrait;
  const fov = portrait ? 60 : 34;
  const sx = seg(t, t0, t0 + 1.6);
  const settle = 1 - (1 - sx) * (1 - sx);
  const creep = seg(t, t0, T.end);
  const offA = v === 2 ? new THREE.Vector3(4.4, -5.2, 17.5) : v === 1 ? new THREE.Vector3(3.0, 0.6, 9.8) : new THREE.Vector3(2.4, 0.7, 5.2 + sc * 1.2);
  const offB = v === 2 ? new THREE.Vector3(2.6, -5.8, 15.5) : v === 1 ? new THREE.Vector3(1.7, 0.2, 8.6) : new THREE.Vector3(1.4, 0.3, 5.2 + sc * 0.9);
  const pos = sp.clone().add(offA.clone().lerp(offB, settle)).add(new THREE.Vector3(0, 0, -0.5 * creep));
  // aim a little above the creature: it sits lower in frame, leaving the top band to the sung line
  const tgt = sp.clone().add(new THREE.Vector3(0, (v === 2 ? 1.2 : 0) + sc * (portrait ? 0.12 : 0.28), 0));
  if (portrait) pos.add(pos.clone().sub(tgt).multiplyScalar(v === 2 ? 0.2 : 0.45));
  pos.add(shake(t, 0.006 + 0.08 * glitch + 0.02 * hit(t, what, 0.1) + 0.03 * hit(t, t0, 0.1), 15));
  cin.shot(pos, tgt, { fov: fov + (v === 2 ? 10 : 0), focus: pos.distanceTo(sp) - sc * 0.7, aperture: 0.05, roll: 0.03 + 0.06 * glitch - 0.04 * (1 - settle) });
  const G = baseGrade(ctx);
  G.glitch = 0.9 * glitch;
  G.aberration = 0.8 + 5 * glitch;
  G.flash = 0.25 * hit(t, T.made, 0.07);
  G.flashColor = [0.75, 0.85, 1.0];
  G.bloom = 0.32 + 0.3 * glitch;
}

// ---------------------------------------------------------------- dispatch
type ShotId = 'burst' | 'grown1' | 'city' | 'reveal' | 'write' | 'grown2' | 'panel' | 'made';
function shotAt(T: Times, t: number): ShotId {
  if (t < T.grown1 - 0.02) return 'burst';
  if (t < T.nobody - 0.05) return 'grown1';
  if (t < T.talkEnd + 0.3) return 'city';
  if (t < T.we2 - 0.1) return 'reveal';
  if (t < T.grown2 - 0.02) return 'write';
  if (t < T.wk[0] - 0.3) return 'grown2';
  if (t < T.wd[0] - 0.03) return 'panel';
  return 'made';
}

/** where each shot's glow in the water sits: behind its hero, seen from the camera */
function haloCentre(ctx: SectionCtx, s: ShotId): THREE.Vector3 {
  const v = V(ctx.id);
  if (s === 'grown1' || s === 'grown2') return GROWN_POS.clone().add(new THREE.Vector3(0, -0.3, -3.5));
  if (s === 'write') return CODE_POS.clone().add(new THREE.Vector3(0, 0.4, -4));
  if (s === 'reveal' || s === 'made') return (v === 2 ? SHOG_POS.clone().add(new THREE.Vector3(0, 2.2, -2)) : SHOG_POS.clone()).add(new THREE.Vector3(0, 0.6, -2.5));
  return new THREE.Vector3(0, 0.2, 0);
}

const SHOG_SHOTS: ShotId[] = ['reveal', 'grown2', 'panel', 'made'];
const section: CinemaSection = {
  prepare(ctx, t) {
    const T = timesCache.get(ctx.id);
    if (!T) return;
    const sh = shotAt(T, t);
    // the raymarched creature is the expensive part: fewer sub-frames when it fills the frame
    const fastPush = false;
    const v = V(ctx.id);
    section.samples = fastPush ? 9 : sh === 'reveal' ? Math.max(SAMPLES_REVEAL, t < T.talkEnd + 1.0 ? SAMPLES : 0) : sh === 'made' ? SAMPLES_SHOG_FULL : sh === 'panel' && v === 2 ? SAMPLES_SHOG_FULL : SHOG_SHOTS.includes(sh) ? SAMPLES_SHOG : SAMPLES;
  },
  async setup(ctx) {
    const t0 = performance.now();
    if (!worldP) worldP = buildWorld(ctx);
    world = await worldP;
    timesCache.set(ctx.id, timesFor(ctx));
    console.log(`[chorus] setup ${ctx.id} ${(performance.now() - t0).toFixed(0)}ms`);
  },
  update(ctx, sub) {
    const W = world;
    if (!W) return;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    const T = timesCache.get(ctx.id)!;
    // the shot is the output frame's: a cut never blends two shots (cutlock.ts)
    const t = lockToShot(sub.t, sub.frameT, (x) => shotAt(T, x));
    ctx.cin.scene.background = new THREE.Color(0x010204);
    W.atmo.update(t);
    W.atmo.mat.uniforms.uGlowDir.value.copy(ATMO_GLOW_DIR);
    W.atmo.mat.uniforms.uGlowCol.value.copy(ATMO_GLOW_COL);
    W.dust.update(t);
    hideAll(W);
    const s = shotAt(T, t);
    W.deep.update(t, sub.k);
    W.deep.look({ ...DEEP_SHOT[s], haloC: haloCentre(ctx, s) });
    if (s === 'burst') shotBurst(ctx, W, T, t);
    else if (s === 'grown1') shotGrown(ctx, W, T, t, false);
    else if (s === 'city') shotCity(ctx, W, T, t);
    else if (s === 'reveal') shotReveal(ctx, W, T, t);
    else if (s === 'write') shotWrite(ctx, W, T, t);
    else if (s === 'grown2') shotGrown(ctx, W, T, t, true);
    else if (s === 'panel') shotPanel(ctx, W, T, t);
    else shotMade(ctx, W, T, t);
  },
  samples: SAMPLES,
  /**
   * read-along: one placement for the whole chorus (high, in the dark above
   * the hero), so a line never jumps while it is on screen. Only the mode
   * changes, and only at hard cuts: 'quiet' while the hero type itself shows
   * the sung words (BUILD/GREW, GROWN / not crafted, the recipe panel).
   */
  lyrics(ctx, t) {
    const T = timesCache.get(ctx.id);
    if (!T) return undefined;
    const sh = shotAt(T, t);
    const quiet = (sh === 'burst' && t >= T.we1 - 0.4) || sh === 'grown1' || sh === 'grown2' || sh === 'panel';
    return {
      place: ctx.cin.portrait ? 0.13 : 0.14,
      theme: 'night',
      // quiet shrinks to 0.72; scale it back up so the backing echo still reads on a phone
      scale: quiet ? 1.3 : ctx.cin.portrait ? 1.05 : 1.0,
      mode: quiet ? 'quiet' : 'full',
      pulse: clamp01(ctx.clock.audio.kickP(t) * 0.9),
    };
  },
  hud(ctx, t) {
    const W = world;
    if (!W) return;
    const T = timesCache.get(ctx.id)!;
    const cin = ctx.cin;
    const c = cin.hud;
    const v = V(ctx.id);
    frameMarks(c, cin.W, cin.H, 0.6);
    const s = shotAt(T, t);
    const L = 56;
    mono(c, 11);
    c.fillStyle = HUD.faint;
    c.fillText(CHORUS.slate(ctx.id.toUpperCase()), L, 62);
    if ((s === 'reveal' || s === 'made') && v > 0) {
      const eyes = W.shog.eyesOnScreen(cin);
      eyes.forEach((e, i) => {
        const lab = SHARED.eyeLabels[i];
        if (!lab || i > 8 || e.open < 0.2 || !e.visible) return;
        const right = e.x > cin.cx;
        // the tags' size (tags.ts); the chip's width and the rows' stagger grow with it
        const tk = tagK(cin.portrait);
        // keep each label chip inside the frame, in both aspects
        mono(c, Math.round(13 * tk), 500);
        const tw = Math.max(c.measureText(lab).width + 16 * tk, 190);
        // at the tags' size a chip that has no room on its eye's side is set over the eye's ring (eyeTag), never across the face
        const lx = tk > 1
          ? right ? Math.max(e.x + 90, cin.W * 0.7) : Math.min(e.x - 90, cin.W * 0.3)
          : right ? Math.min(Math.max(e.x + 90, cin.W * 0.7), cin.W - 40 - 28 - tw) : Math.max(Math.min(e.x - 90, cin.W * 0.3), 40 + 28 + tw);
        const ly = Math.max(cin.H * (cin.portrait ? 0.22 : 0.27) + (i % 3) * 20 * tk, e.y - 40 - (i % 3) * 22 * tk);
        const dist = Math.max(0.5, cin.camera.position.distanceTo(W.shog.last.eyes[i].c));
        const px = (e.r * cin.H) / dist / Math.tan(THREE.MathUtils.degToRad(cin.lens.fov) / 2) / 2;
        const gate = s === 'made' ? smooth(seg(t, T.wd[0] + 0.25, T.wd[0] + 0.55)) : 1;
        eyeTag(c, cin.W, cin.H, e.x, e.y, Math.max(10, px * 1.1), lx, ly, lab, clamp01((e.open - 0.2) * 3) * gate, HUD.blue, tk, cin.H * (cin.portrait ? 0.2 : 0.25));
      });
    }
  },
};

export default section;
