import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { WL } from '../songs/life/palette.ts';
import { HALL_U, HALL_GLSL } from './wl-light.ts';
import { ClothSurface, Linen, StitchWork, Needle, Strand, STITCH } from './wl-stitch.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LAST, layout, itDrawing, type Layout } from './wl-frame-art.ts';
import { lastPlan, type LastWords, type LastPlan } from './wl-frame-plan.ts';

export type { LastWords } from './wl-frame-plan.ts';

/**
 * THE LAST PANEL ON ITS FRAME (No. 19 "Where There's Life", builder E; SHARED hero: A's intro shows its silhouette,
 * D's prayer ends on its needle). docs/storyboard-19.md › The idea, INK MEANS NOT BUILT, THE NEEDLE.
 *
 * The chronicle is still being made. Its last stretch of linen is laced into an embroiderer's SLATE FRAME standing
 * on two oak trestles before the great east window: two oak ROLLERS at its left and right ends (the hanging's long
 * cloth wound thick onto the left one, the blank linen still to come on the right), two flat STRETCHERS through the
 * rollers' slotted ends, held by pegs, the linen's hems laced over them with twine; a narrow shelf across the
 * trestles in front carries the TOOLS (a pin cushion, stork scissors, a thimble, a basket of wool skeins, a spool of
 * gilt thread) and a museum-label stand. The panel is A's needlework kit (wl-stitch: real linen, real stitches) laid
 * from the plan in wl-frame-plan.ts (composition: wl-frame-art.ts): the designer's iron-gall INK (the race of
 * horsemen toward IT; IT, a vast shape only ever drawn in ink; the caption HERE THEY RACE TO BUILD AN AI SMARTER THAN
 * US; the thesis IF ANYONE BUILDS IT, EVERYONE DIES), then THE THREAD (the racers half stitched; the thesis in walnut
 * stem stitch; the IF in couched gold; the stitched sun, a gilt ring the real sun can shine through; D's borders
 * with the callbacks and the gold dawn thread; THE REST IS NOT STITCHED YET). A needle threaded with gold is parked
 * in the linen beside the IF. The sun comes up behind it: the linen is translucent, and where the eye looks through
 * the cloth at the sun the cloth blooms with it (the stitched sun lines up with the real one).
 *
 * Stable API (it only grows):
 *
 *   import { WlFrame, FRAME } from '../../../heroes/wl-frame.ts';
 *
 *   const frame = await WlFrame.create(cin, { words? });   // in setup(); words = SHARED.panels.last (default)
 *   ctx.group.add(frame.group);                             // already placed at the hall's frame place (HALL.frame)
 *   frame.update(t, state);                                 // every sub-frame (after the hall's update, which writes
 *                                                           // the dawn into HALL_U); a pure function of the state.
 *                                                           // Pass sub.frameT for stepped time-lapse stitching.
 *
 *   state (all optional; 0..1 progress values):
 *     ink       { race, it, thesis, caption }    the designer's ink drawing itself (default all 1: drawn)
 *     stitch    { race, thesis, if, sun, hills, rest, border }   how much is stitched. Defaults: race 0.45 (the
 *               racers half stitched, the leader furthest on), border 1, hills 1, the rest 0. thesis stitches
 *               letter by letter; if couches the I then the F; rest = THE REST IS NOT STITCHED YET.
 *     needle    { mode: 'parked' | 'pierce' | 'work' | 'none', pierce?, pull?, at? }
 *               parked: in the linen beside the IF, its gold tail hanging (THE NEEDLE).
 *               pierce: at the IF's first stitch (D's spoken line): pierce 0 → 1 = the point touches, goes through and
 *               the needle slides out of sight to its eye; pull 0 → 1 = the gold thread drawn through until taut.
 *               work: at the working edge of the stitching named by `at` ('if' | 'thesis' | 'sun' | 'rest'), as
 *               the time-lapse runs (the needle where the last stitch went in).
 *     back      0..1+ extra sun through the linen from behind (multiplies the hall's own; 1 = physical)
 *     bloom     0..1+ the sun seen through the cloth (its disc and halo blooming in the linen where the eye looks
 *               through it at the sun; 1 = physical)
 *     glint     0..1+ extra sparkle on the gilt (the IF blazing)
 *     lod       0..1 extra fibre fade (fast moves, far)
 *
 *   frame.anchor(name)       world point (THREE.Vector3, fixed: use it for look-at targets): 'panel' (working area
 *                            centre), 'it', 'itLabel', 'if', 'ifStart', 'sun', 'thesis', 'caption', 'race', 'lead'
 *                            (the leading horseman), 'needle', 'rest', 'tools', 'label' (the label stand's face
 *                            centre), 'roll' (the chronicle's roll), 'top' (top stretcher centre)
 *   frame.point(x, y, z?)    world point at panel cm (x, y) (origin at the working area's centre; z cm out of the linen)
 *   frame.cloth(x, y)        world point at cloth metres (x, y) (origin at the working area's bottom-left)
 *   frame.normal()           world normal of the panel's face (toward the visitor)
 *   frame.framing(name, portrait) → { pos, target, fov, focus }  fixed camera poses: 'hall' (the frame from the
 *                            hall, the window behind), 'square' (the whole panel square-on), 'it' (macro on IT),
 *                            'if' (the IF and its sun), 'needle' (macro on the parked needle), 'race', 'thesis',
 *                            'rest', 'tools', 'sun', 'label', 'last' (the film's last shot)
 *   frame.sunLine(dir, dist) a camera position `dist` m from the stitched sun, on the line toward the real sun
 *                            (dir = world direction TO the sun): stand there and the real sun sits behind the
 *                            stitched one.
 *   frame.labelPlace()       { pos, yaw, pitch } for a WlLabel on the stand (lab.set(frame.labelPlace()))
 *   frame.work               the panel's StitchWork (ids in wl-frame-plan.ts) for anything the state doesn't cover
 *   frame.layout             the panel's layout in cm (wl-frame-art.ts › layout)
 *   FRAME                    sizes (m) and the place
 *
 * UNITS. World metres (A's hall: x east, y up, z south). The frame faces west (local +z = world −x; local +x = the
 * visitor's right = south). Panel cm as wl-frame-art.ts (origin at the working area's centre, x right, y up); cloth
 * metres as wl-frame-plan.ts (origin at its bottom-left).
 *
 * LIGHT. Everything is lit by the hall's analytic light (wl-light › HALL_U / HALL_GLSL); the hall's update (or
 * setHallLight(t)) must run before frame.update each sub-frame.
 *
 * Owner: builder E (wl-e). The API only grows; tell the director when it changes.
 */

// ---------------------------------------------------------------- sizes and place

/** the end card's stand (`WlFrame.cardStand`, the outro; sweep 7): the oak foot (w, t, d), the post's section and how
 * far below the board's centre it meets the board's back, the board's margin round the card and its thickness, the
 * ledge (height, depth) (m) */
export const CARD_STAND = { foot: [0.24, 0.022, 0.18] as [number, number, number], post: 0.036, postUp: 0.035, margin: 0.014, board: 0.012, ledge: [0.012, 0.018] as [number, number] };
export const FRAME = {
  /** the hall's frame place (A's hallPlace('frame')): world floor point; the frame faces west */
  at: new THREE.Vector3(46.4, 0, 5.5),
  /** rotation about y: local +z → world −x */
  yaw: -Math.PI / 2,
  /** the panel's centre above the floor (m) */
  centreY: 1.18,
  /** the frame leans back (rad) */
  tilt: THREE.MathUtils.degToRad(14),
  /** the working area (m) = LAST.W × LAST.H cm */
  W: LAST.W / 100,
  H: LAST.H / 100,
  /** the turned hems top and bottom, laced over the stretchers (m) */
  hem: 0.016,
  /** the rollers: oak core radius, the chronicle wound on the left one, the blank linen on the right (outer radii) */
  rollerR: 0.026,
  rollL: 0.078,
  rollR: 0.044,
  /** how far each roller runs past the linen's hems, top and bottom (m) */
  rollerOver: 0.16,
  /** the stretchers: gap from the linen's hem, width (in the panel plane), thickness, overhang past the rollers */
  stretch: { gap: 0.05, w: 0.044, t: 0.017, over: 0.2 },
  /** the trestles' x positions (local), beam height is computed to carry the bottom stretcher */
  trestleX: 0.68,
  /** the tool shelf in front (local z, depth, length) */
  shelf: { z: 0.2, d: 0.2, len: 1.5, t: 0.022 },
  /** the label stand (local x, z of its foot; its slanted face's height and tilt) */
  labelStand: { x: 0.98, z: 0.62, h: 0.92, tilt: THREE.MathUtils.degToRad(32) },
  /** the IF's progress split: the I couches over [0, ifSplit] of stitch.if, the F over the rest */
  ifSplit: 0.45,
  /** within a letter: its outline over [0, ifLine] of the letter's progress, then the fill */
  ifLine: 0.3,
  /** how far each racer is stitched ahead of the others (race progress ± this × (k − 1.5)) */
  raceSpread: 0.14,
  /** the width (m) the IF-alone framing shows: the IF, its sun and the needle, never the thesis */
  ifAloneW: 0.24,
  /** the parked needle: its gap right of the IF (m), height up the IF (× cap), its bite under the linen (m), lean */
  needle: { gap: 0.016, up: 0.22, bite: 0.03, lean: 0.004 },
  /** the sun seen through the cloth: core and halo sharpness, and strength */
  bloom: { core: 26000, halo: 2600, wide: 260, k: 1.5, vast: [60, 14] as [number, number] },
};

// ---------------------------------------------------------------- materials (the hall's light)

const lin = (hex: string) => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
};

const SURF_VERT = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vO;
void main(){
  vUv = uv; vO = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz; vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/** a lit surface for the frame's wood, metal and props (the hall's light; procedural grain per kind) */
export function surface(o: { color: string; rough?: number; metal?: number; kind?: 'oak' | 'steel' | 'gold' | 'brass' | 'wool' | 'velvet' | 'twine' | 'wicker' | 'plain'; grain?: number; side?: THREE.Side; axis?: [number, number, number]; map?: THREE.Texture }) {
  const kind = { plain: 0, oak: 1, steel: 2, gold: 3, brass: 4, wool: 5, velvet: 6, twine: 7, wicker: 8 }[o.kind ?? 'plain'];
  return new THREE.ShaderMaterial({
    uniforms: {
      ...HALL_U,
      uAlb: { value: lin(o.color) },
      uRough: { value: o.rough ?? 0.6 },
      uMetal: { value: o.metal ?? 0 },
      uKind: { value: kind },
      uGrain: { value: o.grain ?? 1 },
      uGlint: { value: 0 },
      uAxis: { value: new THREE.Vector3(...(o.axis ?? [0, 1, 0])) },
      // a painted albedo map (LECTERN_GRAIN): × the colour in the face's own UVs; uMapEnd = the main face's world
      // normal (xyz) and how dark the end grain on the other faces is (w)
      uMap: { value: o.map ?? null },
      uUseMap: { value: o.map ? 1 : 0 },
      uMapEnd: { value: new THREE.Vector4(0, 1, 0, 1) },
    },
    vertexShader: SURF_VERT,
    fragmentShader: /* glsl */ `
      ${HALL_GLSL}
      uniform vec3 uAlb; uniform float uRough, uMetal, uKind, uGrain, uGlint; uniform vec3 uAxis; uniform sampler2D uMap; uniform float uUseMap; uniform vec4 uMapEnd;
      varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying vec3 vO;
      void main(){
        float ln = length(vN);
        vec3 n = ln > 1e-6 ? vN / ln : vec3(0.0, 1.0, 0.0);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vP);
        vec3 alb = uAlb;
        float rough = uRough;
        if (uUseMap > 0.5) alb *= texture2D(uMap, vUv).rgb * mix(uMapEnd.w, 1.0, smoothstep(0.6, 0.9, abs(dot(n, uMapEnd.xyz))));
        if (uKind == 1.0) {
          // oak: the grain runs along the piece (uAxis): annual rings as long wavering stripes, open pores as fine
          // dark streaks, the silver flecks of medullary rays, colour drifting along the board, a worn waxed sheen
          vec3 ax = normalize(uAxis);
          vec3 b1 = normalize(abs(ax.y) > 0.9 ? cross(ax, vec3(1.0, 0.0, 0.0)) : cross(ax, vec3(0.0, 1.0, 0.0)));
          vec3 b2 = cross(ax, b1);
          float along = dot(vO, ax) * uGrain;
          float c1 = dot(vO, b1), c2 = dot(vO, b2);
          float wob = fbm3(vec3(along * 3.0, c1 * 20.0, c2 * 20.0));
          float ring = sin((c1 * 0.8 + c2 * 0.55) * 900.0 + wob * 14.0 + along * 1.5);
          float rings = smoothstep(-0.2, 0.9, ring);
          float pore = smoothstep(0.78, 0.95, vnoise(vec3(along * 260.0, c1 * 2600.0, c2 * 2600.0)));
          float ray = smoothstep(0.9, 1.0, vnoise(vec3(along * 30.0, c1 * 300.0, c2 * 300.0)));
          float drift = fbm3(vec3(along * 1.2, c1 * 4.0, 7.0));
          alb *= (0.74 + 0.3 * drift) * (0.84 + 0.2 * rings) * (1.0 - 0.28 * pore) + 0.06 * ray;
          rough = clamp(uRough - 0.18 * rings + 0.15 * pore, 0.22, 1.0);
          n = normalize(n + (b1 * (rings - 0.5) * 0.04 - b1 * pore * 0.08));
        } else if (uKind == 5.0 || uKind == 6.0) {
          float f = vnoise(vP * 900.0) * 0.5 + vnoise(vP * 2600.0) * 0.5;
          alb *= 0.85 + 0.3 * f;
        } else if (uKind == 7.0) {
          alb *= 0.85 + 0.25 * sin(vUv.x * 900.0 + vUv.y * 30.0);
        } else if (uKind == 8.0) {
          float w = sin(vUv.x * 160.0) * sin(vUv.y * 60.0 + step(0.5, fract(vUv.x * 80.0 / 3.14159)) * 3.14159);
          alb *= 0.7 + 0.35 * (w * 0.5 + 0.5);
          n = normalize(n + 0.25 * w * normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4));
        } else if (uKind == 3.0 || uKind == 4.0) {
          float sc = vnoise(vP * 3000.0);
          rough = clamp(uRough + (sc - 0.5) * 0.12, 0.08, 1.0);
        }
        vec3 diff = hallIrr(vP, n);
        vec3 spec = hallSpec(vP, n, v, rough);
        vec3 f0 = mix(vec3(0.035), alb, uMetal);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 F = f0 + (1.0 - f0) * fres * (1.0 - rough);
        vec3 col = diff * alb * (1.0 - uMetal) + spec * F * (1.0 + uGlint * 4.0) + diff * alb * uMetal * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: o.side ?? THREE.FrontSide,
  });
}

/** the cloth wound on a roller: linen (or the chronicle, its stitched bands showing at the edge) on a cylinder */
function rollMaterial(o: { chronicle: boolean; circ: number; len: number }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...HALL_U,
      uLinen: { value: lin(WL.linen) },
      uSpan: { value: new THREE.Vector2(o.circ, o.len) },
      uChron: { value: o.chronicle ? 1 : 0 },
      uWool: { value: [lin(WL.madder), lin(WL.weld), lin(WL.woad), lin(WL.sage), lin(WL.walnut), lin(WL.buff)] },
    },
    vertexShader: SURF_VERT,
    fragmentShader: /* glsl */ `
      ${HALL_GLSL}
      uniform vec3 uLinen; uniform vec2 uSpan; uniform float uChron; uniform vec3 uWool[6];
      varying vec3 vP; varying vec3 vN; varying vec2 vUv;
      void main(){
        float ln = length(vN);
        vec3 n = ln > 1e-6 ? vN / ln : vec3(0.0, 1.0, 0.0);
        vec2 q = vUv * uSpan;                // m along the circumference, m along the roller
        vec2 g = q * 2000.0;
        vec2 f = abs(fract(g) - 0.5);
        float px = max(fwidth(g.x), fwidth(g.y));
        float lod = smoothstep(0.3, 0.95, px);
        float wv = mix(0.82 + 0.18 * (1.0 - 2.0 * min(f.x, f.y)), 0.9, lod);
        vec3 alb = uLinen * wv * (0.95 + 0.06 * vnoise(vec3(q * 30.0, 2.0)));
        // the wound chronicle: the borders' bars and figures bleed through the layers as faint coloured bands
        if (uChron > 0.5) {
          float y = q.y / max(uSpan.y, 1e-3);
          float band = step(y, 0.16) + step(0.84, y);
          float cell = floor(q.x * 22.0 + floor(q.y * 3.0) * 7.0);
          float pick = fract(sin(cell * 91.7) * 43758.5);
          vec3 w = uWool[int(mod(cell, 6.0))];
          float mark = smoothstep(0.55, 0.7, vnoise(vec3(q * vec2(40.0, 30.0), cell))) * (band * 0.8 + (1.0 - band) * 0.45 * step(0.5, pick));
          alb = mix(alb, w, mark * 0.55);
          // the spiral of the wound layers' edges
          alb *= 0.9 + 0.1 * smoothstep(0.4, 0.5, abs(fract(q.x * 9.0) - 0.5));
        }
        // the roll's far side glows with the sun behind it; its shaded side warms with the light off the linen beside it
        vec3 c = alb * hallIrrSoft(vP, n, 0.3) * vec3(1.06, 0.98, 0.86) + alb * hallTrans(vP, n) * 0.3 + alb * uSunCol * 0.07;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

/**
 * THE SUN SEEN THROUGH THE CLOTH: an additive film just in front of the linen. Where the eye, looking through the
 * cloth, looks at the sun (and the sun reaches the cloth through the window), the linen blooms with its disc and
 * halo, a little spread by the weave; the stitches in front of it occlude it (they're nearer the eye).
 */
function bloomMaterial(surf: ClothSurface, rect: [number, number, number, number]) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...HALL_U,
      ...surf.uniforms,
      uRect: { value: new THREE.Vector4(...rect) },
      uBloom: { value: 1 },
      uVast: { value: 0 },
      uShape: { value: new THREE.Vector3(FRAME.bloom.core, FRAME.bloom.halo, FRAME.bloom.wide) },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uClothM; uniform vec4 uRect;
      varying vec3 vW; varying vec2 vQ; varying vec3 vNw;
      void main(){
        vec2 q = uRect.xy + uv * uRect.zw;
        vQ = q;
        vec4 w = uClothM * vec4(q, 0.00025, 1.0);
        vW = w.xyz; vNw = normalize(mat3(uClothM) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${HALL_GLSL}
      #define FRAME_VAST_A ${FRAME.bloom.vast[0].toFixed(1)}
      #define FRAME_VAST_B ${FRAME.bloom.vast[1].toFixed(1)}
      uniform float uBloom; uniform float uVast; uniform vec3 uShape; uniform mat4 uClothM;
      varying vec3 vW; varying vec2 vQ; varying vec3 vNw;
      void main(){
        vec3 D = normalize(vW - cameraPosition);
        float c = max(dot(D, uSunDir), 0.0);
        // only through the cloth (the eye on the front, the sun behind)
        float behind = step(0.0, dot(uSunDir, -vNw)) * step(0.0, dot(-D, vNw));
        float a = acos(min(c, 1.0));
        float core = exp(-a * a * uShape.x);
        float halo = exp(-a * a * uShape.y);
        float wide = exp(-a * a * uShape.z);
        // the weave scatters it: a little grain in the bloom
        vec2 g = abs(fract(vQ * 2000.0) - 0.5);
        float weave = 0.85 + 0.3 * (1.0 - 2.0 * min(g.x, g.y));
        // the sun's visibility is one value for the whole bloom: where the eye's line to the sun crosses the cloth
        // (so the window's bars never cut the disc into a pane; the light patch through the cloth is the linen's own)
        vec3 cn = normalize(mat3(uClothM) * vec3(0.0, 0.0, 1.0));
        vec3 co = (uClothM * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float dn = dot(uSunDir, cn);
        float tt = abs(dn) > 1e-4 ? dot(co - cameraPosition, cn) / dn : 0.0;
        vec3 ps = cameraPosition + uSunDir * max(tt, 0.0);
        float m = 0.0;
        vec3 tu = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
        vec3 tv = normalize(cross(tu, uSunDir));
        for (int i = 0; i < 5; i++) {
          float a = float(i) * 2.39996;
          float r = sqrt((float(i) + 0.5) / 5.0) * 0.03;
          m += sunMask(ps + uSunDir * 0.02 + (tu * cos(a) + tv * sin(a)) * r);
        }
        m /= 5.0;
        vec3 L = uSunCol * m * behind * uBloom;
        vec3 col = L * (core * 2.6 * weave + halo * 0.4 + wide * 0.04) * vec3(1.0, 0.88, 0.68);
        // the morning through the whole cloth: the linen lit from behind, far wider than the disc, amber at its edge
        float far1 = exp(-a * a * FRAME_VAST_A);
        float far2 = exp(-a * a * FRAME_VAST_B);
        col += uSunCol * m * behind * uVast * (far1 * vec3(1.0, 0.8, 0.5) + far2 * 0.55 * vec3(1.0, 0.62, 0.3)) * (0.92 + 0.16 * weave);
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
/** an oak material per grain direction (x, y, z); the y one is the default (rollers, legs, posts), box() picks */
function oakSet(color: string, rough: number) {
  const mk = (axis: [number, number, number]) => surface({ color, rough, kind: 'oak', axis });
  const y = mk([0, 1, 0]);
  y.userData.oakAxes = { x: mk([1, 0, 0]), y, z: mk([0, 0, 1]) };
  return y;
}

// ---------------------------------------------------------------- geometry helpers

/** an oak (or any) block with softly rounded arrises; an oak material is swapped for the one whose grain runs along
 *  the block's longest side */
function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const r = Math.min(w, h, d) * 0.14;
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.max(0.0005, r));
  const axes = (mat.userData as { oakAxes?: Record<'x' | 'y' | 'z', THREE.Material> }).oakAxes;
  const axis = w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z';
  const m = new THREE.Mesh(g, axes ? axes[axis] : mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(r: number, len: number, mat: THREE.Material, seg = 24) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg, 1), mat);
}
/** a tube along points (local) */
function tube(pts: THREE.Vector3[], r: number, mat: THREE.Material, seg = 64, radial = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, radial, closed), mat);
}
// ---------------------------------------------------------------- contact shadows

/**
 * CONTACT SHADOWS (sweep 10 round 6; critic 4 AAA 3: "the bowl, spool and pincushion have no contact shadow", and
 * the trestles and the stands stood on the floor the same way): a soft dark pool on the surface under each thing that
 * rests on one, so it sits there and does not float. No light casts it (the hall's sun is analytic, with no shadow
 * maps): it is the shade any object keeps under itself, the same from every side and at every time.
 *   `k`     how dark at the heart (0..1);  `core` where the pool starts to fall off (0 its centre … 1 its rim)
 *   `tools` a pool's size as a multiple of the tool's own footprint;  `feet` the same for the feet on the floor
 * `on: false` (or `&wlcontact=0`) = none, as before.
 */
/**
 * THE LABEL STAND'S TOP BOARD (sweep 10 round 8, sixth stretch; critic 8 AAA 4: "one flat tone with a coarse, even
 * stripe for grain"): a flat-sawn oak figure painted in code on a canvas (`lectGrain`: long wavering figure lines,
 * `arches` sets of cathedral arches, pores; a grey multiplier, its mean about `mean`), laid on the board in the box's
 * own UVs so it holds still; the board's colour × `lift` makes up the map's darkening; the edges (end grain) × `end`.
 * The frame's other oak is untouched. `on: false` (or `--q "&wllect=0"`) = the frame's oak as before.
 */
export const LECTERN_GRAIN = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wllect') !== '0',
  lines: 170, arches: 3, pores: 900, contrast: 1, lift: 1.12, end: 0.8,
};
/** LECTERN_GRAIN's map: deterministic (a hash, no random numbers), made once (exported in sweep 10 round 9 for the
 * alone section's label stand, c-stage `STAND_GRAIN`) */
let lectTex: THREE.CanvasTexture | null = null;
export function lectGrain() {
  if (lectTex) return lectTex;
  const G = LECTERN_GRAIN;
  const W = 1024, H = 740;
  const h1 = (x: number) => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, W, H);
  // broad colour drift across the board (bands of slightly darker and lighter wood)
  for (let i = 0; i < 14; i++) {
    const y = h1(i * 2.3) * H, hh = 20 + 70 * h1(i * 5.1);
    g.fillStyle = `rgba(${h1(i) < 0.5 ? '60,40,20' : '255,250,240'},${(0.03 + 0.04 * h1(i * 7.7)) * G.contrast})`;
    g.fillRect(0, y - hh / 2, W, hh);
  }
  // the long figure lines: along the board (u), each wandering gently
  for (let i = 0; i < G.lines; i++) {
    const y0 = h1(i * 1.7 + 0.3) * H;
    const dark = h1(i * 3.1 + 2) < 0.25;
    g.strokeStyle = `rgba(48,30,16,${((dark ? 0.14 : 0.07) + 0.06 * h1(i * 5.3)) * G.contrast})`;
    g.lineWidth = dark ? 1.1 + 0.9 * h1(i * 2.2) : 0.6 + 0.9 * h1(i * 4.4);
    g.beginPath();
    const ph = h1(i * 9.1) * 6.28, amp = 2 + 7 * h1(i * 6.6), fr = 0.003 + 0.006 * h1(i * 8.8);
    for (let x = 0; x <= W; x += 8) {
      const y = y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 2.7 + ph * 1.3) * amp * 0.3;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // cathedral arches: nested parabolas whose crowns point along the board, where a ring was cut near its crown
  for (let a = 0; a < G.arches; a++) {
    const cx = W * (0.2 + 0.6 * h1(a * 4.9 + 1)), cy = H * (0.2 + 0.6 * h1(a * 3.7 + 2));
    const n = 7 + Math.floor(5 * h1(a * 2.1));
    for (let k = 0; k < n; k++) {
      const half = 10 + k * (9 + 5 * h1(a * 11 + k)), len = 60 + k * 22;
      g.strokeStyle = `rgba(48,30,16,${(0.08 + 0.07 * h1(a * 7 + k * 1.3)) * G.contrast})`;
      g.lineWidth = 0.8 + 1.0 * h1(a * 5 + k);
      g.beginPath();
      // one parabola, its crown at cx + len, its legs opening out and flattening into the figure lines behind it
      for (let s = -2.4; s <= 2.4001; s += 0.04) {
        const x = cx + (1 - s * s) * len, y = cy + s * half + Math.sin(s * 3 + k) * 1.5;
        if (s === -2.4) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  // the open pores: short dark dashes along the grain
  for (let i = 0; i < G.pores; i++) {
    g.fillStyle = `rgba(40,24,12,${(0.1 + 0.12 * h1(i * 2.9 + 5)) * G.contrast})`;
    g.fillRect(h1(i * 4.7 + 1) * W, h1(i * 6.1 + 3) * H, 3 + 9 * h1(i * 1.9), 1 + 0.8 * h1(i * 3.3));
  }
  // the silver flecks of the medullary rays
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,246,230,${(0.06 + 0.08 * h1(i * 8.3)) * G.contrast})`;
    g.fillRect(h1(i * 5.9 + 7) * W, h1(i * 2.7 + 9) * H, 5 + 14 * h1(i * 1.1), 1.2 + 1.5 * h1(i * 6.3));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  lectTex = t;
  return t;
}

export const CONTACT = { on: true, k: 0.5, core: 0.28, tools: 1.5, feet: 1.9 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlcontact') === '0') CONTACT.on = false;

const CONTACT_FRAG = /* glsl */ `
uniform float uK; uniform float uCore; varying vec2 vUv;
void main(){
  float r = length(vUv * 2.0 - 1.0);
  float a = uK * pow(1.0 - smoothstep(uCore, 1.0, r), 1.6);
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;
/** a pool lying on a level surface at local (x, y, z): half sizes `rx` x `rz` (m), turned `yaw` about the vertical */
function contact(x: number, z: number, rx: number, rz: number, y = 0.0008, yaw = 0, k = 1) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * rx, 2 * rz),
    new THREE.ShaderMaterial({
      uniforms: { uK: { value: CONTACT.k * k }, uCore: { value: CONTACT.core } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: CONTACT_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  m.rotation.set(-Math.PI / 2, 0, yaw);
  m.position.set(x, y, z);
  m.renderOrder = 2;
  m.visible = CONTACT.on;
  return m;
}

// ---------------------------------------------------------------- tools on the shelf

function tools(mats: Record<string, THREE.Material>) {
  const g = new THREE.Group();
  // a pin cushion: a squat, ribbed wool cushion with pins
  const cushion = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI;
    prof.push(new THREE.Vector2(Math.sin(a) * 0.045 + 0.0001, 0.028 - Math.cos(a) * 0.028));
  }
  const cg = new THREE.LatheGeometry(prof, 48);
  const pos = cg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 4)), 6);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  cg.computeVertexNormals();
  cushion.add(new THREE.Mesh(cg, mats.cushion));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.012 + (i % 3) * 0.009;
    const pin = new THREE.Group();
    const shaft = cyl(0.0004, 0.022, mats.steel, 6);
    shaft.position.y = 0.011;
    pin.add(shaft);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 10, 8), i % 3 === 0 ? mats.pinRed : i % 3 === 1 ? mats.pinBone : mats.gold);
    head.position.y = 0.022;
    pin.add(head);
    pin.position.set(Math.cos(a) * r, 0.03 + (0.045 - r) * 0.2, Math.sin(a) * r);
    pin.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
    cushion.add(pin);
  }
  cushion.position.set(0.12, 0, -0.02);
  g.add(cushion);
  // a thimble: brass, dimpled crown
  const tp: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    tp.push(new THREE.Vector2(0.0085 + 0.001 * (1 - u) - (u > 0.8 ? (u - 0.8) * 0.03 : 0), u * 0.02));
  }
  tp.push(new THREE.Vector2(0.0001, 0.0215));
  const thimble = new THREE.Mesh(new THREE.LatheGeometry(tp, 32), mats.brass);
  thimble.position.set(-0.02, 0, 0.03);
  g.add(thimble);
  // stork scissors: two gilt blades (the stork's beak), handles as the wings, lying flat
  const sc = new THREE.Group();
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.012, 0.004, 0.05, 0.0012);
  bladeShape.lineTo(0.05, -0.0004);
  bladeShape.quadraticCurveTo(0.02, -0.002, 0, -0.003);
  bladeShape.lineTo(0, 0);
  const bladeG = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.0012, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(bladeG, mats.gold);
    b.rotation.set(-Math.PI / 2, 0, s * 0.05);
    b.position.set(0, 0.0012 + (s > 0 ? 0.0012 : 0), 0);
    sc.add(b);
  }
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0, 0);
  bodyShape.bezierCurveTo(-0.01, 0.012, -0.03, 0.014, -0.036, 0.004);
  bodyShape.bezierCurveTo(-0.03, -0.004, -0.015, -0.006, 0, 0);
  const bodyG = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.002, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2 });
  const sb = new THREE.Mesh(bodyG, mats.gold);
  sb.rotation.x = -Math.PI / 2;
  sb.position.y = 0.001;
  sc.add(sb);
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0013, 8, 24), mats.gold);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-0.045, 0.0016, s * 0.009);
    sc.add(ring);
  }
  sc.position.set(-0.16, 0, 0.02);
  sc.rotation.y = 0.5;
  g.add(sc);
  // a spool of gilt thread
  const spool = new THREE.Group();
  const flange = cyl(0.016, 0.004, mats.oak, 24);
  flange.position.y = 0.002;
  spool.add(flange);
  const f2 = flange.clone();
  f2.position.y = 0.036;
  spool.add(f2);
  const wound = cyl(0.0125, 0.03, mats.goldThread, 32);
  wound.position.y = 0.019;
  spool.add(wound);
  spool.position.set(0.3, 0, 0.0);
  g.add(spool);
  // a shallow wicker basket of wool skeins (plant dyes)
  const basket = new THREE.Group();
  const bp: THREE.Vector2[] = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.088, 0.05), new THREE.Vector2(0.09, 0.055)];
  basket.add(new THREE.Mesh(new THREE.LatheGeometry(bp, 40), mats.wicker));
  // twisted hanks, as wool is wound and sold (sweep 9, critic #7: smooth tori read as plastic pool rings): each a
  // folded loop twisted on itself into a short rope, two plies round its axis, each ply laid of fine strands twisted
  // the other way, so the twist and the strands catch the light (SKEIN)
  const dyes = ['skMadder', 'skWeld', 'skWoad', 'skSage', 'skWalnut', 'skBuff'];
  dyes.forEach((d, i) => {
    const a = (i / dyes.length) * Math.PI * 2 + 0.3;
    const sk = skein(mats[d], i);
    // lying across the basket, each a little further round and higher as they pile
    sk.position.set(Math.cos(a) * 0.02, 0.022 + (i % 3) * 0.006, Math.sin(a) * 0.02);
    sk.rotation.set(0.06 * ((i % 2) * 2 - 1), a + Math.PI / 2 + 0.25, 0.04 * ((i % 3) - 1));
    basket.add(sk);
  });
  basket.position.set(0.52, 0, -0.01);
  g.add(basket);
  // each tool's contact shadow on the shelf (CONTACT): the cushion, the thimble, the scissors, the spool, the basket
  const T = CONTACT.tools;
  g.add(contact(0.12, -0.02, 0.045 * T, 0.045 * T));
  g.add(contact(-0.02, 0.03, 0.0095 * T * 1.2, 0.0095 * T * 1.2));
  g.add(contact(-0.158, 0.012, 0.05 * T * 0.9, 0.014 * T, 0.0008, 0.5, 0.7));
  g.add(contact(0.3, 0, 0.016 * T * 1.15, 0.016 * T * 1.15));
  g.add(contact(0.52, -0.01, 0.075 * T, 0.075 * T, 0.0008, 0, 1.15));
  return g;
}


/** a twisted hank of wool (the basket on the tool shelf): its length (m), the twist's radius and turns, each ply's
 *  strands (count, radius, their own radius round the ply and turns the other way), the arc it lies in (m of sag) */
const SKEIN = { len: 0.09, twistR: 0.0047, turns: 1.7, strands: 7, strandR: 0.0019, strandOff: 0.0024, strandTurns: 3.5, sag: 0.006 };
function skein(mat: THREE.Material, seed: number) {
  const g = new THREE.Group();
  const S = SKEIN;
  // the hank's axis along x, sagging a little in the middle (it lies over the others)
  const axis = (t: number) => new THREE.Vector3((t - 0.5) * S.len, -S.sag * Math.sin(Math.PI * t), 0);
  const ph = seed * 1.7;
  class Strand extends THREE.Curve<THREE.Vector3> {
    ply: number;
    k: number;
    constructor(ply: number, k: number) {
      super();
      this.ply = ply;
      this.k = k;
    }
    getPoint(t: number, out = new THREE.Vector3()) {
      const c = axis(t);
      const a = this.ply * Math.PI + S.turns * Math.PI * 2 * t + ph;
      // the ply's centre round the hank's axis, then the strand round the ply's centre, twisted the other way
      const py = Math.cos(a) * S.twistR, pz = Math.sin(a) * S.twistR;
      const b = (this.k / S.strands) * Math.PI * 2 - S.strandTurns * Math.PI * 2 * t;
      return out.set(c.x, c.y + py + Math.cos(b) * S.strandOff, c.z + pz + Math.sin(b) * S.strandOff);
    }
  }
  for (let ply = 0; ply < 2; ply++) {
    for (let k = 0; k < S.strands; k++) {
      const geo = new THREE.TubeGeometry(new Strand(ply, k), 120, S.strandR, 7, false);
      g.add(new THREE.Mesh(geo, mat));
    }
  }
  // the folded ends: a soft knot of wool where the loop turns back (no open tube ends)
  for (const t of [0, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(S.twistR + S.strandR * 1.3, 16, 12), mat);
    e.position.copy(axis(t));
    e.scale.set(0.8, 1, 1);
    g.add(e);
  }
  return g;
}

// ---------------------------------------------------------------- the hero

export interface FrameState {
  ink?: { race?: number; it?: number; thesis?: number; caption?: number };
  stitch?: { race?: number; thesis?: number; if?: number; sun?: number; hills?: number; rest?: number; border?: number; people?: number };
  needle?: { mode: 'parked' | 'pierce' | 'work' | 'none'; pierce?: number; pull?: number; at?: 'if' | 'thesis' | 'sun' | 'rest' };
  back?: number;
  bloom?: number;
  /** the morning through the whole cloth (× the sun's colour): a wide, soft glow round the disc (`rise`) */
  vast?: number;
  glint?: number;
  lod?: number;
  /** 0..1: the panel under a macro lens (wl-stitch MACRO_LOOK: the work, its linen, the needle and its thread); default 0 */
  macro?: number;
}

type AnchorName = 'panel' | 'it' | 'itLabel' | 'if' | 'ifStart' | 'sun' | 'thesis' | 'caption' | 'race' | 'lead' | 'needle' | 'rest' | 'tools' | 'label' | 'roll' | 'top';
export interface Framing {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

/** the ink groups: which plan prefixes draw together */
const INK: Record<'race' | 'it' | 'thesis' | 'caption', string[]> = {
  race: ['last.race.ink', 'last.ground.ink', 'last.hills.ink', 'last.sun.ink', 'last.border.ink', 'last.note'],
  it: ['last.it'],
  thesis: ['last.thesis.ink', 'last.if.ink'],
  caption: ['last.caption.ink'],
};
const WORK_AT = { if: 'last.if.st', thesis: 'last.thesis.st', sun: 'last.sun.st', rest: 'last.rest' };

export class WlFrame {
  /** the root (world space: the kit's cloth, the needle); add this to your section's group */
  readonly group = new THREE.Group();
  /** the frame and its trestles, placed at FRAME.at facing west */
  readonly placed = new THREE.Group();
  /** the tilted slate (slate-local metres: the linen's plane is z = 0, origin at the working area's centre) */
  readonly slate = new THREE.Group();
  readonly layout: Layout;
  surface!: ClothSurface;
  linen!: Linen;
  work!: StitchWork;
  plan!: LastPlan;
  private bloomMat!: THREE.ShaderMaterial;
  private needle!: Needle;
  private bite!: Linen;
  private biteSurf!: ClothSurface;
  private goldMats: THREE.ShaderMaterial[] = [];
  private toolsAt = new THREE.Vector3();
  private shelfAt = { y: 0.9, z: 0.2, d: 0.2 };
  private oak?: THREE.Material;
  private shelfMat?: THREE.ShaderMaterial;
  private shelfAlb = new THREE.Color();

  /**
   * The tool shelf's finish (sweep 10 round 8, the outro's `SHELF_LOOK`): `rough` its oak's roughness (0.5 = the
   * frame's waxed oak; higher = less of the window's sheen at a grazing look), `alb` × its colour. Set every frame by
   * whoever shows the shelf; `shelfLook()` = the frame's own oak.
   */
  shelfLook(o: { rough: number; alb: number } = { rough: 0.5, alb: 1 }) {
    if (!this.shelfMat) return;
    this.shelfMat.uniforms.uRough.value = o.rough;
    (this.shelfMat.uniforms.uAlb.value as THREE.Color).copy(this.shelfAlb).multiplyScalar(o.alb);
  }

  /**
   * A place on the tool shelf in front of the panel: world point on its top at local x (− = the visitor's left,
   * under the IF), `back` 0 (front edge) … 1 (back edge); plus the world directions toward the visitor and up.
   */
  shelf(x: number, back = 0.5) {
    this.group.updateMatrixWorld(true);
    const S = this.shelfAt;
    const p = new THREE.Vector3(x, S.y, S.z + S.d * (0.5 - back)).applyMatrix4(this.placed.matrixWorld);
    const out = new THREE.Vector3(0, 0, 1).transformDirection(this.placed.matrixWorld);
    return { p, out, up: new THREE.Vector3(0, 1, 0), yaw: FRAME.yaw };
  }
  /**
   * THE END CARD'S STAND (sweep 7, critic-w2 #4; built only when the outro asks): on the tool shelf the card stood over
   * the cloth's lower border like a sticker. A museum label stand on the floor in front of the frame, `ahead` m in
   * front of the shelf's front edge, at local x `x` (− = the visitor's left): a square oak foot, a post, a backboard
   * leaning back `lean` (rad) from upright with its centre `y` m above the floor, a ledge at its foot the card rests on.
   * `w` × `h` is the card's size (the board has a margin round it). Returns the card's centre (world) and rotation
   * (its face +z toward the visitor).
   */
  cardStand(o: { x: number; y: number; lean: number; ahead: number; w: number; h: number; thick: number }) {
    const S = CARD_STAND;
    const oak = this.oak ?? oakSet(WL.oak, 0.5);
    const z0 = this.shelfAt.z + this.shelfAt.d / 2 + o.ahead;
    const g = new THREE.Group();
    g.add(box(S.foot[0], S.foot[1], S.foot[2], oak, o.x, S.foot[1] / 2, z0 - 0.02));
    g.add(contact(o.x, z0 - 0.02, (S.foot[0] / 2) * CONTACT.feet, (S.foot[2] / 2) * CONTACT.feet, 0.002));
    const board = new THREE.Group();
    board.position.set(o.x, o.y, z0);
    board.rotation.x = -o.lean;
    const bw = o.w + 2 * S.margin, bh = o.h + 2 * S.margin;
    board.add(box(bw, bh, S.board, oak, 0, 0, 0));
    // the ledge: a strip along the board's foot, standing proud of its face; the card's lower edge sits on it
    const ledgeTop = -o.h / 2 - 0.002;
    board.add(box(bw, S.ledge[0], S.ledge[1], oak, 0, ledgeTop - S.ledge[0] / 2, S.board / 2 + S.ledge[1] / 2));
    // the post: up from the foot to the board's back, a little below its centre
    board.updateMatrix();
    const back = new THREE.Vector3(0, -S.postUp, -S.board / 2 - S.post / 2 + 0.002).applyMatrix4(board.matrix);
    const len = back.y - S.foot[1];
    g.add(box(S.post, len, S.post, oak, o.x, S.foot[1] + len / 2, back.z));
    g.add(board);
    this.placed.add(g);
    this.group.updateMatrixWorld(true);
    const pos = new THREE.Vector3(0, ledgeTop + o.h / 2 + 0.001, S.board / 2 + o.thick / 2 + 0.0006).applyMatrix4(board.matrixWorld);
    const quat = new THREE.Quaternion();
    board.getWorldQuaternion(quat);
    return { pos, quat };
  }
  /** the IF's centre along the panel, as local x (m) of the placed frame (for things set under it) */
  ifLocalX() {
    const B = this.plan.anchors.ifBox;
    return B.x + B.w / 2 - FRAME.W / 2;
  }

  private constructor(
    readonly cin: Cinema,
    readonly words: LastWords,
  ) {
    this.layout = layout(LAST.W, LAST.H, LAST.border);
  }

  static async create(cin: Cinema, o: { words?: LastWords } = {}) {
    const copy = await import('../songs/life/copy.ts');
    const words = o.words ?? ({ ...copy.SHARED.panels.last, notes: copy.E_FRAME.notes } as LastWords);
    const f = new WlFrame(cin, words);
    await f.build();
    return f;
  }

  private async build() {
    const F = FRAME;
    this.group.add(this.placed);
    this.placed.position.copy(F.at);
    this.placed.rotation.y = F.yaw;
    this.placed.add(this.slate);
    this.slate.position.set(0, F.centreY, 0);
    this.slate.rotation.x = -F.tilt;
    this.group.updateMatrixWorld(true);

    const mats = {
      oak: oakSet(WL.oak, 0.5),
      oakDark: oakSet('#5E4430', 0.58),
      steel: surface({ color: '#B9BCC0', rough: 0.22, metal: 1, kind: 'steel' }),
      gold: surface({ color: WL.gold, rough: 0.28, metal: 1, kind: 'gold' }),
      goldThread: surface({ color: WL.gold, rough: 0.34, metal: 1, kind: 'gold' }),
      brass: surface({ color: '#B08A4A', rough: 0.35, metal: 1, kind: 'brass' }),
      twine: surface({ color: '#CDBE9E', rough: 0.9, kind: 'twine' }),
      cushion: surface({ color: WL.madderDeep, rough: 0.95, kind: 'velvet' }),
      pinRed: surface({ color: WL.madder, rough: 0.3 }),
      pinBone: surface({ color: '#EDE6D6', rough: 0.3 }),
      wicker: surface({ color: '#B49465', rough: 0.85, kind: 'wicker' }),
      skMadder: surface({ color: WL.madder, rough: 0.95, kind: 'wool' }),
      skWeld: surface({ color: WL.weld, rough: 0.95, kind: 'wool' }),
      skWoad: surface({ color: WL.woad, rough: 0.95, kind: 'wool' }),
      skSage: surface({ color: WL.sage, rough: 0.95, kind: 'wool' }),
      skWalnut: surface({ color: WL.walnut, rough: 0.95, kind: 'wool' }),
      skBuff: surface({ color: WL.buff, rough: 0.95, kind: 'wool' }),
    };
    this.goldMats.push(mats.gold, mats.goldThread, mats.brass);
    this.oak = mats.oak;

    // THE CLOTH: the kit's linen on a surface laid in the slate's plane (taut: no sag), the plan stitched on it
    const Wm = F.W, Hm = F.H;
    const sm = this.slate.matrixWorld;
    this.surface = new ClothSurface({
      origin: new THREE.Vector3(-Wm / 2, -Hm / 2, 0).applyMatrix4(sm),
      right: new THREE.Vector3(1, 0, 0).transformDirection(sm),
      normal: new THREE.Vector3(0, 0, 1).transformDirection(sm),
    });
    this.linen = new Linen(this.surface, { x0: 0, y0: -F.hem, w: Wm, h: Hm + 2 * F.hem, seg: 0.05, hem: true, age: 0.22 });
    // the panel's own backlight control (a private uniform: the shared HALL_U.uBacklit is never touched)
    this.linen.mat.uniforms.uBacklit = { value: 1 };
    this.group.add(this.linen.mesh);
    this.plan = await lastPlan(this.words);
    this.work = new StitchWork(cleanPlan(this.plan.plan), { surface: this.surface, seed: 19 });
    this.group.add(this.work.group);
    // the sun seen through the cloth
    this.bloomMat = bloomMaterial(this.surface, [0, -F.hem, Wm, Hm + 2 * F.hem]);
    const bloom = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.bloomMat);
    bloom.frustumCulled = false;
    bloom.renderOrder = 2;
    this.group.add(bloom);

    // the rolls: the chronicle (left, thick) and the blank linen (right)
    const rollLen = Hm + 2 * F.hem;
    const rollL = cyl(F.rollL, rollLen, rollMaterial({ chronicle: true, circ: Math.PI * 2 * F.rollL, len: rollLen }), 72);
    rollL.position.set(-Wm / 2, 0, -F.rollL);
    this.slate.add(rollL);
    const rollR = cyl(F.rollR, rollLen, rollMaterial({ chronicle: false, circ: Math.PI * 2 * F.rollR, len: rollLen }), 64);
    rollR.position.set(Wm / 2, 0, -F.rollR);
    this.slate.add(rollR);

    // THE ROLLERS: oak cores whose squared ends carry the stretchers' slots, with pegs
    const rollerLen = Hm + 2 * F.rollerOver;
    for (const [s, r] of [[-1, F.rollL], [1, F.rollR]] as const) {
      const x = s * (Wm / 2);
      const z = -r;
      const core = cyl(F.rollerR, rollerLen, mats.oak, 20);
      core.position.set(x, 0, z);
      this.slate.add(core);
      for (const e of [-1, 1]) {
        const endY = e * (Hm / 2 + F.stretch.gap + F.stretch.w / 2);
        this.slate.add(box(0.062, 0.11, 0.05, mats.oak, x, endY, z));
        const peg = cyl(0.0055, 0.07, mats.oakDark, 10);
        peg.rotation.x = Math.PI / 2;
        peg.position.set(x + s * 0.06, endY, z + 0.006);
        this.slate.add(peg);
      }
    }
    // THE STRETCHERS through the rollers' ends, top and bottom, and the lacing over them
    const zL = -F.rollL, zR = -F.rollR;
    const sz = (zL + zR) / 2;
    for (const e of [-1, 1]) {
      const y = e * (Hm / 2 + F.stretch.gap + F.stretch.w / 2);
      const st = box(Wm + 2 * F.stretch.over, F.stretch.w, F.stretch.t, mats.oak, 0, y, sz);
      st.rotation.y = Math.atan2(zL - zR, Wm);
      this.slate.add(st);
      for (let i = 0; i < 9; i++) {
        const hx = (Wm / 2 + 0.03 + i * 0.022) * (i % 2 ? 1 : -1);
        const hole = cyl(0.0035, 0.002, mats.oakDark, 8);
        hole.rotation.x = Math.PI / 2;
        hole.position.set(hx, y, sz + F.stretch.t / 2 + 0.0005);
        this.slate.add(hole);
      }
      const pts: THREE.Vector3[] = [];
      const n = Math.floor(Wm / 0.04);
      for (let i = 0; i <= n; i++) {
        const x = -Wm / 2 + 0.02 + (i / n) * (Wm - 0.04);
        const hy = e * (Hm / 2 + F.hem - 0.005);
        const sy = y + e * (F.stretch.w / 2 + 0.002);
        pts.push(new THREE.Vector3(x, hy, 0.0012));
        pts.push(new THREE.Vector3(x + 0.008, sy, sz + F.stretch.t / 2 + 0.002));
        pts.push(new THREE.Vector3(x + 0.014, sy, sz - F.stretch.t / 2 - 0.002));
        pts.push(new THREE.Vector3(x + 0.02, hy, -0.002));
      }
      this.slate.add(tube(pts, 0.0007, mats.twine, n * 24, 5));
    }

    // THE TRESTLES under the bottom stretcher, with back props up to the top one; the shelf and the tools
    this.slate.updateMatrix();
    const bottomStretch = new THREE.Vector3(0, -(Hm / 2 + F.stretch.gap + F.stretch.w), sz).applyMatrix4(this.slate.matrix);
    const topStretch = new THREE.Vector3(0, Hm / 2 + F.stretch.gap + F.stretch.w, sz - F.stretch.t).applyMatrix4(this.slate.matrix);
    const beamY = bottomStretch.y - 0.012;
    const beamLen = 0.62;
    const beamZ = bottomStretch.z + 0.06;
    for (const s of [-1, 1]) {
      const tr = new THREE.Group();
      tr.add(box(0.06, 0.07, beamLen, mats.oak, 0, beamY - 0.035, beamZ));
      for (const ez of [-1, 1]) {
        for (const ex of [-1, 1]) {
          const top = new THREE.Vector3(ex * 0.025, beamY - 0.06, beamZ + ez * (beamLen / 2 - 0.06));
          const foot = new THREE.Vector3(ex * 0.16, 0, beamZ + ez * (beamLen / 2));
          const leg = box(0.045, top.distanceTo(foot), 0.045, mats.oak);
          leg.position.copy(top).add(foot).multiplyScalar(0.5);
          leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
          tr.add(leg);
          // the foot's contact shadow on the floor (CONTACT)
          tr.add(contact(foot.x, foot.z, 0.045 * CONTACT.feet, 0.045 * CONTACT.feet, 0.002));
        }
        tr.add(box(0.22, 0.035, 0.03, mats.oak, 0, 0.26, beamZ + ez * (beamLen / 2 - 0.02)));
      }
      const pFoot = new THREE.Vector3(0, beamY, beamZ - beamLen / 2 + 0.04);
      const pTop = new THREE.Vector3(0, topStretch.y - 0.02, topStretch.z - 0.02);
      const prop = box(0.04, pFoot.distanceTo(pTop), 0.03, mats.oak);
      prop.position.copy(pFoot).add(pTop).multiplyScalar(0.5);
      prop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pTop.clone().sub(pFoot).normalize());
      tr.add(prop);
      tr.position.x = s * F.trestleX;
      this.placed.add(tr);
    }
    const shelfZ = beamZ + beamLen / 2 - F.shelf.d / 2 + 0.01;
    // the shelf has its own oak, so one shot can change its finish (shelfLook) without touching the frame's
    const shelf = box(F.shelf.len, F.shelf.t, F.shelf.d, oakSet(WL.oak, 0.5), 0, beamY + F.shelf.t / 2, shelfZ);
    this.shelfMat = shelf.material as THREE.ShaderMaterial;
    this.shelfAlb = (this.shelfMat.uniforms.uAlb.value as THREE.Color).clone();
    this.placed.add(shelf);
    const tl = tools(mats);
    tl.position.set(0.05, beamY + F.shelf.t, shelfZ);
    this.placed.add(tl);
    this.toolsAt.set(0.3, beamY + 0.04, shelfZ);
    this.shelfAt = { y: beamY + F.shelf.t, z: shelfZ, d: F.shelf.d };

    // THE LABEL STAND: an oak post with a slanted top board (the museum's label sits on it)
    const LS = F.labelStand;
    const post = box(0.05, LS.h - 0.03, 0.05, mats.oak, LS.x, (LS.h - 0.03) / 2, LS.z);
    this.placed.add(post);
    this.placed.add(box(0.26, 0.03, 0.26, mats.oak, LS.x, 0.015, LS.z));
    this.placed.add(contact(LS.x, LS.z, 0.13 * CONTACT.feet, 0.13 * CONTACT.feet, 0.002));
    const lectMat = LECTERN_GRAIN.on ? surface({ color: '#' + new THREE.Color(WL.oak).multiplyScalar(LECTERN_GRAIN.lift).getHexString(), rough: 0.5, kind: 'plain', map: lectGrain() }) : null;
    const top = box(0.36, 0.018, 0.26, lectMat ?? mats.oak);
    top.position.set(LS.x, LS.h, LS.z);
    top.rotation.x = LS.tilt;
    this.placed.add(top);
    if (lectMat) {
      // the main face is the board's top (local +y): its world normal, for the darker end grain on the other faces
      // (set as it is drawn, from where the board is then: the frame is placed in the hall after it is built)
      const nW = new THREE.Vector3();
      top.onBeforeRender = () => {
        nW.set(0, 1, 0).transformDirection(top.matrixWorld);
        (lectMat.uniforms.uMapEnd.value as THREE.Vector4).set(nW.x, nW.y, nW.z, LECTERN_GRAIN.end);
      };
    }

    // THE NEEDLE threaded with gold, and the few linen threads it's slipped under when parked
    this.needle = new Needle({ gilt: true, len: 0.046 });
    this.group.add(this.needle.group);
    this.biteSurf = new ClothSurface({ origin: new THREE.Vector3(), right: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1) });
    this.bite = new Linen(this.biteSurf, { x0: 0, y0: -0.0012, w: 0.012, h: 0.0024, seg: 0.002, hem: false, age: 0.22 });
    this.group.add(this.bite.mesh);
    this.update(0, {});
    // debug: ?wlfhide=bloom,work,linen,needle,bite,slate,placed hides parts (to find a misbehaving one)
    const hide = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlfhide') : null;
    if (hide) {
      const parts: Record<string, THREE.Object3D> = { bloom, work: this.work.group, linen: this.linen.mesh, needle: this.needle.group, bite: this.bite.mesh, slate: this.slate, placed: this.placed };
      for (const k of hide.split(',')) if (parts[k]) parts[k].visible = false;
      this.debugHide = new Set(hide.split(','));
    }
  }
  private debugHide = new Set<string>();

  /** the parked needle's two holes (cloth m): just right of the IF's F, a near-vertical bite of linen */
  needleHoles(): [[number, number], [number, number]] {
    const B = this.plan.anchors.ifBox;
    const x = B.x + B.w + FRAME.needle.gap;
    const y = B.y + B.h * FRAME.needle.up;
    return [[x, y], [x + FRAME.needle.lean, y + FRAME.needle.bite]];
  }

  /** panel cm (centred) → slate-local metres */
  private sl(x: number, y: number, z = 0) {
    return new THREE.Vector3(x / 100, y / 100, z / 100);
  }
  /** world point at panel cm (x, y), z cm out of the linen */
  point(x: number, y: number, z = 0) {
    this.group.updateMatrixWorld(true);
    return this.sl(x, y, z).applyMatrix4(this.slate.matrixWorld);
  }
  /** world point at cloth metres (origin at the working area's bottom-left) */
  cloth(x: number, y: number, out = new THREE.Vector3()) {
    return this.surface.point(x, y, out);
  }
  normal() {
    this.group.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, 1).transformDirection(this.slate.matrixWorld);
  }

  anchor(name: AnchorName): THREE.Vector3 {
    const L = this.layout;
    const P = this.plan.anchors;
    switch (name) {
      case 'panel':
        return this.point(0, 0);
      case 'it':
        return this.point((L.it.x0 + L.it.x1) / 2, (L.it.y0 + L.top) / 2);
      case 'itLabel':
      {
        const lab = itDrawing(L).label;
        return this.point(lab.x, lab.y + lab.cap / 2);
      }
      case 'if':
        return this.cloth(P.ifBox.x + P.ifBox.w / 2, P.ifBox.y + P.ifBox.h / 2);
      case 'ifStart':
        return this.cloth(...P.ifStart);
      case 'sun':
        return this.cloth(P.sun[0], P.sun[1] + L.sun.r * 0.004);
      case 'thesis':
        return this.cloth(P.thesis1.x + P.thesis1.w * 0.45, (P.thesis1.y + P.thesis2.y + P.thesis1.h) / 2);
      case 'caption':
        return this.point(L.caption.x + 26 * L.k, (L.caption.y1 + L.caption.y2) / 2 + L.caption.cap / 2);
      case 'race':
        return this.point((L.race.x0 + L.race.x1) / 2, L.ground.y + 6 * L.k);
      case 'lead': {
        const r = P.racers[P.racers.length - 1];
        return this.cloth(r[0], r[1] + 0.06);
      }
      case 'needle': {
        const [a, b] = this.needleHoles();
        return this.cloth((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).addScaledVector(this.normal(), 0.004);
      }
      case 'rest':
        return this.cloth(P.restBox.x + P.restBox.w / 2, P.restBox.y + P.restBox.h / 2);
      case 'tools':
        this.group.updateMatrixWorld(true);
        return this.toolsAt.clone().applyMatrix4(this.placed.matrixWorld);
      case 'label':
        return this.labelPlace().pos.clone();
      case 'roll':
        return this.point(-L.W / 2 - FRAME.rollL * 100, 0, -FRAME.rollL * 100);
      case 'top':
        return this.point(0, L.H / 2 + FRAME.stretch.gap * 100);
    }
  }

  /** where a WlLabel sits on the stand: pos (the board's face centre, world), yaw and pitch for lab.set() */
  labelPlace() {
    this.group.updateMatrixWorld(true);
    const LS = FRAME.labelStand;
    const local = new THREE.Vector3(LS.x, LS.h + 0.0095, LS.z);
    // the board's face normal (local): up, tipped toward the visitor (+z) by (90° − tilt)
    const pos = local.applyMatrix4(this.placed.matrixWorld);
    return { pos, yaw: FRAME.yaw, pitch: -(Math.PI / 2 - LS.tilt) };
  }

  /** a camera position `dist` m from the stitched sun, on the line toward the real sun */
  sunLine(dir: THREE.Vector3Like, dist: number) {
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
    return this.anchor('sun').addScaledVector(d, -dist);
  }

  /** fixed camera poses (world); callers move within them on sub.t */
  framing(name: 'hall' | 'square' | 'it' | 'if' | 'ifAlone' | 'needle' | 'race' | 'thesis' | 'rest' | 'tools' | 'sun' | 'label' | 'last', portrait: boolean): Framing {
    const nrm = this.normal();
    const up = new THREE.Vector3(0, 1, 0);
    // the viewer's right (facing the panel)
    const right = new THREE.Vector3().crossVectors(up, nrm).normalize();
    const make = (target: THREE.Vector3, dist: number, fov: number, lift = 0, side = 0): Framing => {
      const pos = target.clone().addScaledVector(nrm, dist).addScaledVector(up, lift).addScaledVector(right, side);
      return { pos, target, fov, focus: pos.distanceTo(target) };
    };
    const P = portrait;
    switch (name) {
      case 'hall':
        return make(this.anchor('panel').addScaledVector(up, 0.4), P ? 7.5 : 6.2, P ? 42 : 30, 0.25, 0.6);
      case 'square':
        return make(this.anchor('panel'), P ? 2.9 : 1.62, P ? 40 : 34, 0.02);
      case 'it':
        return make(this.anchor('it'), P ? 0.95 : 0.62, P ? 34 : 30, 0.02, 0.03);
      case 'if':
        if (P) return this.framing('ifAlone', true);
        return make(this.anchor('if'), 0.42, 30, 0.01);
      case 'needle': {
        // the needle beside the IF: both in frame (the needle a little right of centre)
        if (P) return this.framing('ifAlone', true);
        const tg = this.anchor('needle').lerp(this.anchor('if'), 0.42);
        return make(tg, 0.26, 30, 0.02, 0.015);
      }
      case 'race':
        return make(this.anchor('race'), P ? 1.25 : 0.9, P ? 34 : 30, 0.04, -0.05);
      case 'thesis':
        return make(this.anchor('thesis'), P ? 1.45 : 0.95, P ? 34 : 30, 0.02);
      case 'rest':
        return make(this.anchor('rest'), P ? 0.7 : 0.5, P ? 32 : 28, 0.05);
      case 'tools':
        return make(this.anchor('tools'), P ? 0.9 : 0.7, P ? 36 : 30, 0.25, -0.1);
      case 'sun':
        return make(this.anchor('sun'), P ? 1.3 : 1.0, P ? 36 : 30, -0.05);
      case 'label': {
        const lp = this.labelPlace();
        const n = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), FRAME.labelStand.tilt).applyAxisAngle(up, FRAME.yaw);
        const pos = lp.pos.clone().addScaledVector(n, P ? 0.55 : 0.4);
        return { pos, target: lp.pos.clone(), fov: P ? 30 : 28, focus: pos.distanceTo(lp.pos) };
      }
      case 'ifAlone': {
        // the IF and its sun alone (9:16 and close shots): the frame's right edge stops before ANYONE
        const B = this.plan.anchors.ifBox;
        const tg = this.cloth(B.x + B.w * 0.3, B.y + B.h * 0.48);
        const width = FRAME.ifAloneW;
        const fov = P ? 34 : 24;
        const hHalf = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (P ? 9 / 16 : 16 / 9));
        return make(tg, width / 2 / Math.tan(hHalf), fov, 0.0);
      }
      case 'last':
        return make(this.anchor('if').addScaledVector(up, 0.25), P ? 2.6 : 2.0, P ? 40 : 32, 0.5, 0.15);
    }
  }

  // ------------------------------------------------ state
  private prog(prefix: string, p: number, t: number) {
    if (p <= 0) this.work.hide(prefix);
    else if (p >= 1) this.work.show(prefix);
    else this.work.schedule(prefix, t - p, t - p + 1);
  }

  private poseNeedle(n: NonNullable<FrameState['needle']>, t: number) {
    const L = this.layout;
    const nd = this.needle;
    this.bite.mesh.visible = false;
    if (n.mode === 'none') {
      nd.pose({ tip: new THREE.Vector3(), eyeDir: new THREE.Vector3(0, 1, 0), visible: false });
      return;
    }
    const nrm = this.normal();
    // the needle carries the thread of the work it's at: walnut wool for the thesis and THE REST, gold elsewhere
    const wool = n.mode === 'work' && (n.at === 'thesis' || n.at === 'rest');
    nd.thread(wool ? WL.walnut : WL.gold, !wool);
    if (n.mode === 'parked') {
      // in at one hole, under three threads of the linen, out at the other: the point shows past the second hole
      const [ha, hb] = this.needleHoles();
      const a = this.cloth(...ha);
      const b = this.cloth(...hb);
      const dir = b.clone().sub(a).normalize();
      const tip = b.clone().addScaledVector(dir, nd.len * 0.2).addScaledVector(nrm, 0.0009);
      const eye = a.clone().addScaledVector(dir, -nd.len * 0.52).addScaledVector(nrm, 0.0016);
      const eyeDir = eye.clone().sub(tip).normalize();
      // the tail: from the eye, the gold hangs in a loose curve and its end lies on the linen below
      const e0 = tip.clone().addScaledVector(eyeDir, nd.len * 0.93);
      const down = new THREE.Vector3(0, -1, 0).projectOnPlane(nrm).normalize();
      const side = new THREE.Vector3().crossVectors(nrm, down).normalize();
      const p1 = e0.clone().addScaledVector(down, 0.012).addScaledVector(nrm, 0.004).addScaledVector(side, -0.003);
      const p2 = e0.clone().addScaledVector(down, 0.026).addScaledVector(nrm, 0.0015).addScaledVector(side, -0.008);
      const p3 = e0.clone().addScaledVector(down, 0.04).addScaledVector(nrm, 0.0006).addScaledVector(side, -0.006);
      const p4 = e0.clone().addScaledVector(down, 0.052).addScaledVector(nrm, 0.0005).addScaledVector(side, 0.002);
      nd.pose({ tip, eyeDir, threadTo: [p1, p2, p3, p4] });
      // the bite: a strip of linen threads arched over the needle between the two holes
      const right = dir.clone();
      const mid = a.clone().addScaledVector(nrm, 0.0007);
      this.biteSurf.set({ origin: mid, right, normal: nrm });
      this.bite.mesh.visible = true;
      (this.bite.mat.uniforms.uRect.value as THREE.Vector4).set(0, -0.0012, a.distanceTo(b), 0.0024);
      return;
    }
    if (n.mode === 'work') {
      const e = this.work.edge(WORK_AT[n.at ?? 'if'], t);
      if (!e.active && e.world.lengthSq() === 0) {
        nd.pose({ tip: new THREE.Vector3(), eyeDir: new THREE.Vector3(0, 1, 0), visible: false });
        return;
      }
      const dirW = this.cloth(e.p[0] + e.dir[0] * 0.01, e.p[1] + e.dir[1] * 0.01).sub(e.world).normalize();
      const tip = e.world.clone().addScaledVector(e.normal, 0.003).addScaledVector(dirW, 0.004);
      const eyeDir = e.normal.clone().multiplyScalar(0.75).addScaledVector(dirW, 0.55).add(new THREE.Vector3(0, 0.25, 0)).normalize();
      const eye = tip.clone().addScaledVector(eyeDir, nd.len * 0.93);
      // the gold leaves the eye and sags in a curve down to the last stitch at the working edge (it was laid eye ->
      // edge -> mid, so it ran back down inside the shaft and ended in the air: sweep 7, collide/19 row 1)
      const mid = e.world.clone().lerp(eye, 0.5).addScaledVector(e.normal, 0.004).add(new THREE.Vector3(0, -0.006, 0));
      nd.pose({ tip, eyeDir, threadTo: [mid, e.world.clone().addScaledVector(e.normal, 0.0006)] });
      return;
    }
    // pierce: the needle comes in at the IF's first stitch from the front, at an angle, and slides through
    const p = THREE.MathUtils.clamp(n.pierce ?? 0, 0, 1);
    const pull = THREE.MathUtils.clamp(n.pull ?? 0, 0, 1);
    const hole = this.anchor('ifStart');
    const dirIn = nrm.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.3, 0)).addScaledVector(new THREE.Vector3().crossVectors(nrm, new THREE.Vector3(0, 1, 0)), -0.35).normalize();
    const depth = -0.012 + p * (nd.len + 0.014);
    const tip = hole.clone().addScaledVector(dirIn, depth);
    const eyeDir = dirIn.clone().multiplyScalar(-1);
    const eye = tip.clone().addScaledVector(eyeDir, nd.len * 0.93);
    const eyeOut = eye.clone().sub(hole).dot(nrm) > 0;
    const second = this.cloth(this.plan.anchors.ifStart[0] + 0.0015, this.plan.anchors.ifStart[1] + 0.022);
    const slack = 1 - pull;
    // while the eye is still in front the gold trails from it to the loop (it ran from the eye down the shaft into
    // the hole, lying inside the needle: sweep 7, collide/19 row 24); once the eye is through, it comes out of the hole
    const thr: THREE.Vector3[] = [];
    if (!eyeOut) thr.push(hole.clone().addScaledVector(nrm, 0.0004));
    const loop = hole.clone().lerp(second, 0.5).addScaledVector(nrm, 0.012 * slack + 0.0006).add(new THREE.Vector3(0, -0.02 * slack, 0));
    thr.push(loop, second.clone().addScaledVector(nrm, 0.0006));
    nd.pose({ tip, eyeDir, threadTo: thr, visible: p < 0.999 || eyeOut });
  }

  /** pose for time t (pure function of the state). Pass sub.frameT for stepped time-lapse. */
  update(t: number, s: FrameState = {}) {
    const ink = s.ink ?? {};
    const st = s.stitch ?? {};
    for (const [k, prefixes] of Object.entries(INK) as [keyof typeof INK, string[]][]) for (const p of prefixes) this.prog(p, ink[k] ?? 1, t);
    const race = st.race ?? 0.45;
    const n = this.plan.anchors.racers.length;
    for (let k = 0; k < n; k++) this.prog(`last.race.st.${k}`, THREE.MathUtils.clamp(race + (k - (n - 1) / 2) * FRAME.raceSpread, 0, 1), t);
    this.prog('last.ground.st', race, t);
    this.prog('last.thesis.st', st.thesis ?? 0, t);
    // the IF couches letter by letter: the I over the first half of `if`, the F over the second
    // (each letter: its gilt outline couched first, then the laid gold fill row by row)
    const ifP = st.if ?? 0;
    const letters: [string, number][] = [
      ['I', THREE.MathUtils.clamp(ifP / FRAME.ifSplit, 0, 1)],
      ['F', THREE.MathUtils.clamp((ifP - FRAME.ifSplit) / (1 - FRAME.ifSplit), 0, 1)],
    ];
    for (const [ch, lp] of letters) {
      this.prog(`last.if.st.${ch}.line`, THREE.MathUtils.clamp(lp / FRAME.ifLine, 0, 1), t);
      this.prog(`last.if.st.${ch}.fill`, THREE.MathUtils.clamp((lp - FRAME.ifLine) / (1 - FRAME.ifLine), 0, 1), t);
    }
    this.prog('last.sun.st', st.sun ?? 0, t);
    this.prog('last.people', st.people ?? 0, t);
    this.prog('last.hills.st', st.hills ?? 1, t);
    this.prog('last.rest', st.rest ?? 0, t);
    this.prog('border', st.border ?? 1, t);
    this.work.lod = s.lod ?? 0;
    this.work.update(t);
    this.linen.lod = s.lod ?? 0;
    this.linen.mat.uniforms.uBacklit.value = s.back ?? 1;
    this.bloomMat.uniforms.uBloom.value = (s.bloom ?? 1) * FRAME.bloom.k;
    this.bloomMat.uniforms.uVast.value = s.vast ?? 0;
    for (const m of this.goldMats) m.uniforms.uGlint.value = s.glint ?? 0;
    // under a macro lens (MACRO_LOOK): the work's fibres, the linen's weave, mirror steel, plied gilt, and the needle's
    // and its thread's soft shade on the linen
    const macro = s.macro ?? 0;
    this.work.macro = macro;
    this.linen.macro = macro;
    this.needle.setMacro(macro, macro > 0 ? this.normal() : undefined);
    this.poseNeedle(s.needle ?? { mode: 'parked' }, t);
    const nd = this.needle;
    if (macro > 0 && nd.group.visible) {
      const caps = [{ a: nd.body.position.clone(), b: nd.eye(), r: nd.r }];
      const th = nd.tail.mesh.visible ? nd.tail.samples(4) : [];
      for (let k = 0; k + 1 < th.length; k++) caps.push({ a: th[k], b: th[k + 1], r: nd.tail.width * 0.5 });
      this.linen.ground(caps);
    } else this.linen.ground([]);
    if (this.debugHide.has('needle')) this.needle.group.visible = false;
    if (this.debugHide.has('bite')) this.bite.mesh.visible = false;
  }
}

/** drop consecutive duplicate points (a zero-length stitch makes a NaN in the kit's thread shader) */
function cleanPlan(plan: LastPlan['plan']): LastPlan['plan'] {
  const dedup = (pts: [number, number][]) => pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6);
  const items = plan.items
    .map((it) => {
      if ('path' in it) {
        let path = dedup(it.path);
        if ((it as { closed?: boolean }).closed && path.length > 2 && Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) < 1e-6) path = path.slice(0, -1);
        return path.length >= 2 ? { ...it, path } : null;
      }
      if ('poly' in it) {
        let poly = dedup(it.poly);
        if (poly.length > 2 && Math.hypot(poly[0][0] - poly[poly.length - 1][0], poly[0][1] - poly[poly.length - 1][1]) < 1e-6) poly = poly.slice(0, -1);
        const holes = it.holes?.map((h) => dedup(h)).filter((h) => h.length >= 3);
        return poly.length >= 3 ? { ...it, poly, holes } : null;
      }
      return it;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  return { items } as LastPlan['plan'];
}
