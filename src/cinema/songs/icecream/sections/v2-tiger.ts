import * as THREE from 'three';
import { Sculpt, meshSculpt, ellipsoid, chain, vnoise3 } from '../../../heroes/pieces-sculpt.ts';

/**
 * VERSE 2 shot F2's hero (sweep 7, mv7-05): the tiger's face in the grass, built for a close-up.
 * It replaces the downloaded model's low-poly head (stretched photo texture, flat disc eyes) and the
 * three flat green bars in front of it.
 *
 *   - form: a sculpted head (brow ridges, the long nose bridge, whisker pads, cheekbones, cheek ruffs,
 *     ears, the neck and shoulders sinking into the grass), meshed fine enough for 1080p at 13°;
 *   - fur: SHELLS fur shells over the skin (short on the face, long on the ruffs), combed back from
 *     the nose, darker at the root; the markings (orange, white brows and muzzle, black stripes, the
 *     forehead's bars, the tear lines, the whisker-spot rows) are one function of the skin point, so
 *     every hair carries its own stripe colour;
 *   - eyes: real eyeballs in the sockets: a concave amber iris with radial fibres seen through a clear
 *     cornea (parallax as the lens creeps), a round pupil, the lids' contact shadow, the wet meniscus on
 *     the lower lid and a catchlight from the sun;
 *   - light: a slit of sun across the eyes (`BAND`, applied in the fur shader as a soft gobo, the rest of
 *     the face at SHADE of the light), a warm back rim through the ruff's fur (`RIM`);
 *   - whiskers: thin tapered curves from the pads, catching the rim;
 *   - grass: real V-folded blades (a midrib, a dark base to a dry tip), hand-placed to frame the eyes.
 *
 * Same API as v2-jungle.ts's TigerHead (the Jungle builds it as `tigerHead`):
 *   const h = new TigerFace(env); await h.ready
 *   h.pose({ open, glow, t })     eyes open 0..1 on "tiger", eyeshine 0..1
 * Local frame: +z is where the face looks, +y up; the point between the eyes is (0, 0.035, 0.13).
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the fur: shell count, the base hair spacing (m), the face's and the ruff's hair length (m) */
const SHELLS = 30;
const HAIR = 0.0011;
const FUR_FACE = 0.0045;
const FUR_RUFF = 0.026;
/** the slit of sun across the eyes (head-local y of its lower and upper edge, softness, slant) and the shade outside it.
 *  Sweep 9: an even, warm light on the whole head with the sun a soft lift across the eyes (at SHADE 0.1 and a hard edge the
 *  crown was nearly black and the face read as behind bars) */
export const BAND = { lo: 0.006, hi: 0.08, soft: 0.035, slant: 0.1 };
const SHADE = 0.62;
/** the shut eye: the fur colour over the ball (matched to the lit face round it), the closed lid's almond (half-height
 *  as a share of the open eye's) and its darkening, the seam's width, and the ball's vertical squash when shut */
const SHUT_LID = { fur: [0.11, 0.058, 0.017], almond: 0.3, lid: 0.6, seam: 0.035, squash: 0.62 };
/** the hand-placed blades in front of the face: their light outside the same slit (the slit is traced back along the sun to them) */
const BLADE_SHADE = 0.35;
/** the ear tips stand above the grass in a patch of sun: how much of the light they keep (0 = all shade, 1 = full sun) */
const EAR_SUN = 0.32;
/** the forehead's vertical bars: how many per metre (the stripes' angular frequency) and the sharpness window */
const FBAR = { freq: 265, lo: 0.42, hi: 0.72 };
/** the warm back rim through the fur's edges (colour, strength) */
const RIM = { color: new THREE.Color(1.0, 0.62, 0.3), amt: 0.55 };
/** where the sun comes from, in the head's frame (v2.ts light('F2') puts the key there) */
export const TIGER_KEY_LOCAL = V(-0.42, 0.42, 1.0).normalize();
/** the eyes: centre (half-spacing, height, depth), eyeball radius, how far each turns outward (rad) */
const EYE = { half: 0.057, y: 0.036, z: 0.134, r: 0.0185, splay: 0.16 };

// ---------------------------------------------------------------- the markings (one function of the skin point)
const MARK_GLSL = /* glsl */ `
float th(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
vec3 th3(vec3 p){ return vec3(th(p), th(p + 17.31), th(p + 41.7)); }
float tvn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(th(i), th(i+vec3(1,0,0)), f.x), mix(th(i+vec3(0,1,0)), th(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(th(i+vec3(0,0,1)), th(i+vec3(1,0,1)), f.x), mix(th(i+vec3(0,1,1)), th(i+vec3(1,1,1)), f.x), f.y), f.z); }
// the ear's own radius (0 at the cavity's centre, 1 at the rim) and the front side (the cavity faces +z)
float earR(vec3 p){ return length(vec2((abs(p.x) - 0.105) / 0.048, (p.y - 0.158) / 0.05)); }
float earM(vec3 p){ return (1.0 - smoothstep(0.98, 1.12, earR(p))) * smoothstep(0.112, 0.128, p.y); }
// returns the fur colour at a skin point (head-local metres)
vec3 tigerMarks(vec3 p){
  float ax = abs(p.x);
  float n1 = tvn(p*38.0), n2 = tvn(p*90.0 + 7.0);
  vec3 orange = mix(vec3(0.62, 0.21, 0.035), vec3(0.88, 0.42, 0.09), n1);
  // the forehead and the nose bridge run a deeper rust
  orange = mix(orange, vec3(0.55, 0.17, 0.03), smoothstep(0.03, 0.0, ax) * smoothstep(-0.02, 0.06, p.y) * 0.6);
  vec3 col = orange;
  // white: the brow spots over each eye, the inner eye corners, the whisker pads and chin, the lower cheeks and ruff
  float brow = 1.0 - smoothstep(0.0, 0.008, length((vec2(ax, p.y) - vec2(0.064, 0.072)) * vec2(1.0, 1.9)) - 0.011 + (n2 - 0.5)*0.008);
  float under = 1.0 - smoothstep(0.0, 0.01, length((vec2(ax, p.y) - vec2(0.05, 0.012)) * vec2(1.3, 1.0)) - 0.016);
  float muzzle = smoothstep(-0.005, -0.03, p.y) * smoothstep(0.13, 0.17, p.z);
  float cheek = smoothstep(0.075, 0.115, ax + (n1 - 0.5)*0.03) * smoothstep(0.03, -0.02, p.y);
  float chin = smoothstep(-0.07, -0.09, p.y);
  float white = clamp(brow + under*0.9 + muzzle + cheek*0.9 + chin, 0.0, 1.0);
  col = mix(col, mix(vec3(0.86, 0.82, 0.74), vec3(0.95, 0.92, 0.86), n1), white);
  // black: the forehead's bars (vertical, wavy, broken), the bands over the crown, the cheek stripes sweeping
  // back from the outer eye corner, the eyeliner, the tear lines, the whisker-spot rows, the lip line
  float fh = smoothstep(0.035, 0.065, p.y) * (1.0 - smoothstep(0.05, 0.07, ax));
  float fbar = smoothstep(${FBAR.lo.toFixed(2)}, ${FBAR.hi.toFixed(2)}, sin(ax*${FBAR.freq.toFixed(1)} + sin(p.y*70.0)*1.3 + 0.6) * (0.55 + 0.6*tvn(p*vec3(40.0, 90.0, 40.0)))) * fh * smoothstep(0.004, 0.01, ax);
  // the paired bars arching over each brow (two thin broken arcs above the white brow spot)
  float rho = length(vec2(ax - 0.064, (p.y - 0.068) * 1.5));
  float arcs = max(1.0 - smoothstep(0.0, 0.0034, abs(rho - 0.03)), 1.0 - smoothstep(0.0, 0.003, abs(rho - 0.043)));
  arcs *= smoothstep(0.079, 0.09, p.y) * smoothstep(0.03, 0.045, ax) * (1.0 - smoothstep(0.1, 0.115, ax)) * smoothstep(0.3, 0.5, tvn(p*vec3(60.0, 40.0, 60.0) + 5.0));
  fbar = max(fbar, arcs);
  float crown = smoothstep(0.3, 0.65, sin(p.y*120.0 + ax*35.0 + n1*2.0)) * smoothstep(0.1, 0.13, p.y) * smoothstep(0.02, 0.05, ax) * smoothstep(0.2, 0.5, tvn(p*24.0 + 3.0));
  float cs = smoothstep(0.2, 0.55, sin((p.y + ax*0.62)*150.0 + tvn(p*16.0)*2.4)) * smoothstep(0.085, 0.105, ax) * smoothstep(0.06, 0.0, p.y) * smoothstep(-0.09, -0.04, p.y);
  cs *= smoothstep(0.15, 0.45, tvn(p*vec3(14.0, 40.0, 14.0) + 9.0));
  vec2 ec = vec2(ax, p.y) - vec2(0.057, 0.036);
  float lidR = length(ec * vec2(1.0, 1.75));
  float liner = 1.0 - smoothstep(0.0, 0.006, abs(lidR - 0.028));
  liner *= step(0.12, p.z);
  float tear = (1.0 - smoothstep(0.0, 0.0045, abs(ax - 0.041 + (p.y - 0.02)*0.45))) * smoothstep(0.03, 0.005, p.y) * smoothstep(-0.03, 0.0, p.y) * step(0.14, p.z);
  // the whisker spots: three rows of small dark dots on the pads
  vec2 wq = vec2(ax - 0.018, p.y + 0.04) * vec2(1.0, 1.0);
  vec2 wc = vec2(floor(wq.x / 0.0075), floor(wq.y / 0.0085));
  vec2 wf = vec2(fract(wq.x / 0.0075), fract(wq.y / 0.0085)) - 0.5;
  float spots = (1.0 - smoothstep(0.18, 0.3, length(wf))) * step(0.0, wq.x) * step(wq.x, 0.04) * step(-0.012, wq.y) * step(wq.y, 0.014) * step(0.18, p.z);
  float lip = (1.0 - smoothstep(0.0, 0.004, abs(p.y + 0.071 + ax*ax*3.0))) * step(0.15, p.z) * step(ax, 0.06);
  float black = max(max(fbar, crown), max(cs*(1.0 - muzzle*0.8), max(liner, max(tear, max(spots, lip)))));
  col = mix(col, vec3(0.018, 0.012, 0.009), black);
  // the ears: from the front a dark cavity, a thick rim of white hair, a black edge; behind, black with the white spot
  float ear = earM(p), er = earR(p);
  float front = smoothstep(-0.034, -0.022, p.z);
  vec3 earF = mix(vec3(0.16, 0.11, 0.08), mix(vec3(0.86, 0.82, 0.74), vec3(0.95, 0.92, 0.86), n2), smoothstep(0.42, 0.62, er + (n2 - 0.5)*0.12));
  earF = mix(earF, vec3(0.03, 0.02, 0.015), smoothstep(0.84, 0.95, er));
  vec3 earB = mix(vec3(0.025, 0.018, 0.012), vec3(0.88, 0.85, 0.78), 1.0 - smoothstep(0.32, 0.42, er));
  col = mix(col, mix(earB, earF, front), ear);
  return col;
}
float furLen(vec3 p){
  float ax = abs(p.x);
  float ruff = smoothstep(0.09, 0.16, ax) * smoothstep(0.06, -0.06, p.y);
  float jaw = smoothstep(-0.06, -0.1, p.y) * 0.5;
  float back = smoothstep(0.02, -0.08, p.z) * 0.35;
  float nose = smoothstep(0.17, 0.21, p.z) * smoothstep(0.03, 0.0, ax);
  float base = mix(${FUR_FACE.toFixed(4)}, ${FUR_RUFF.toFixed(4)}, clamp(ruff + jaw + back, 0.0, 1.0));
  // the long white hairs in the ear's cavity
  float tuft = earM(p) * smoothstep(-0.03, -0.015, p.z) * (1.0 - smoothstep(0.5, 0.85, earR(p)));
  return max(base * (1.0 - nose*0.85), 0.011 * tuft);
}
float sunBand(vec3 p){
  float y = p.y + p.x*${BAND.slant.toFixed(3)} + (tvn(p*vec3(30.0, 6.0, 30.0)) - 0.5)*0.012;
  return smoothstep(${BAND.lo.toFixed(3)} - ${BAND.soft.toFixed(3)}, ${BAND.lo.toFixed(3)} + ${BAND.soft.toFixed(3)}, y) * (1.0 - smoothstep(${BAND.hi.toFixed(3)} - ${BAND.soft.toFixed(3)}, ${BAND.hi.toFixed(3)} + ${BAND.soft.toFixed(3)}, y));
}
`;

/** the skin (s = 0) or a fur shell (instanced, s from the instance id); `shells` = 0 for the skin */
function furMaterial(env: THREE.Texture, shells: number, u: { uRim: { value: THREE.Color }; uRimAmt: { value: number }; uShade: { value: number } }) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.78, sheen: 0.7, sheenColor: new THREE.Color(0xffc890), sheenRoughness: 0.55, envMap: env, envMapIntensity: 0.12 });
  m.userData.keepEnv = true;
  m.customProgramCacheKey = () => 'ic-tigerfur-' + shells;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float ao; varying vec3 vBase; varying float vAO; varying float vS; varying vec3 vNb;\n${MARK_GLSL}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
         vBase = position; vAO = ao; vNb = normalize(normal);
         ${shells > 0 ? `float s = (float(gl_InstanceID) + 1.0) / ${shells.toFixed(1)};` : 'float s = 0.0;'}
         vS = s;
         float L = furLen(position);
         // the hair lies back from the nose and droops a little (the comb), standing out at the ruffs
         vec3 nn = normalize(normal);
         vec3 comb = vec3(sign(position.x) * 0.8, -0.45, -0.7);
         comb = normalize(comb - nn * dot(comb, nn));
         float stand = mix(0.45, 0.75, smoothstep(0.012, 0.024, L));
         transformed += (nn * stand + comb * (1.0 - stand)) * L * s + vec3(0.0, -0.25, 0.0) * L * s * s;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim; uniform float uRimAmt, uShade; varying vec3 vBase; varying float vAO; varying float vS; varying vec3 vNb;\n${MARK_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${
           shells > 0
             ? `// one strand per cell of a fine 3D grid on the skin; thinner toward the tip
         float hair = ${HAIR.toFixed(5)} * mix(1.0, 1.7, smoothstep(0.008, 0.02, furLen(vBase)));
         vec3 g = vBase / hair;
         vec3 c = floor(g);
         float dmin = 9.0; float rnd = 0.0;
         for (int k = 0; k < 2; k++) {
           vec3 cc = c + vec3(float(k), 0.0, float(k));
           vec3 o = th3(cc);
           float d = length(g - cc - o);
           if (d < dmin) { dmin = d; rnd = th(cc + 3.3); }
         }
         float lenK = 0.55 + 0.45 * rnd;             // hairs differ in length
         if (vS > lenK || dmin > 0.62 * (1.0 - vS / lenK * 0.8)) discard;`
             : ''
         }
         vec3 fc = tigerMarks(vBase);
         float root = ${shells > 0 ? 'mix(0.42, 1.08, vS)' : '0.32'};
         diffuseColor.rgb = fc * root * mix(0.45, 1.0, vAO);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// the slit of sun through the grass: everything outside the band falls to uShade of the light
         float band = max(sunBand(vBase), ${EAR_SUN.toFixed(2)} * earM(vBase) * smoothstep(0.13, 0.17, vBase.y));
         outgoingLight *= mix(uShade, 1.0, band);
         // the warm back rim: light through the fur's edges, strongest at the tips
         vec3 Vv = normalize(vViewPosition);
         float edge = pow(max(1.0 - abs(dot(normalize(vNormal), -Vv)), 0.0), 3.0);
         outgoingLight += uRim * uRimAmt * edge * ${shells > 0 ? 'vS * vS' : '0.0'} * tigerMarks(vBase);
         #include <opaque_fragment>`,
      );
  };
  return m;
}

/** the eye's read (sweep 10 round 3: in the close-up, 60.2-62.0, a small grey-green pupil in a pale ring read as a
 *  mask's eye): `pupil` the pupil's radius (of the iris; 0.275 before), `shine` how much of the tapetum's glow reaches the
 *  pupil (1 before: it greyed the pupil), `collar` the colour round the pupil (green-gold before) */
const EYE_LOOK = { pupil: 0.36, shine: 0.15, collar: [0.86, 0.6, 0.12] as [number, number, number] };
/** the OPEN lids (sweep 10 round 3, second pass: the whole ball outside the almond was black, so each eye sat in a
 *  heavy black disc, a mask's goggles): furred like the face round them, a shade darker (`shade`), with a thin black
 *  liner hugging the opening (`liner`: its width on the ball) and a soft socket shade toward the ball's edge (`edge`).
 *  `&lids=0` shows the black lids. */
const OPEN_LID = { liner: 0.075, shade: 0.8, edge: 0.55 };
const LIDS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('lids') !== '0';
/** the eyeball: a concave iris behind a clear cornea, the lids, the meniscus, a catchlight */
function eyeMaterial(side: number, u: { uOpen: { value: number }; uGlow: { value: number }; uLook: { value: THREE.Vector2 }; uKey: { value: THREE.Vector3 } }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, uSide: { value: side } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vVO; varying vec3 vN;
      void main(){
        vP = normalize(position);
        vN = normalize(normal);
        vec3 camO = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        vVO = normalize(camO - position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpen, uGlow, uSide; uniform vec2 uLook; uniform vec3 uKey;
      varying vec3 vP; varying vec3 vVO; varying vec3 vN;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
      void main(){
        // the lids: an almond opening on the eye's front, its outer corner a little higher
        vec2 q = vP.xy;
        float xo = q.x * uSide;                  // + toward the outer corner
        float hw = max(0.0, 1.0 - pow(q.x / 0.93, 2.0)) * 0.56 * uOpen;
        float y = q.y - xo * 0.16 - 0.02;
        // the lids: open, black like the eyeliner round the opening; shut, a dim furred lid with a black seam
        float litL = 0.55 + 0.45 * max(0.0, dot(vN, uKey));
        float shut = 1.0 - smoothstep(0.0, 0.5, uOpen);
        // shut (sweep 7: it read as a round brown disc with a black ring): the ball is furred like the face round it,
        // an almond of lid a shade darker, its black seam curving down a little in the middle, and only a soft socket
        // shade toward the ball's edge (no black ring), so the closed eye reads as an almond, not a disc
        float span = max(0.0, 1.0 - pow(q.x / 0.93, 2.0));
        vec3 fur = vec3(${SHUT_LID.fur.map((v) => v.toFixed(3)).join(', ')}) * litL * (0.75 + 0.25 * vn(q * vec2(40.0, 80.0)));
        float almond = 1.0 - smoothstep(span * ${SHUT_LID.almond.toFixed(3)}, span * ${SHUT_LID.almond.toFixed(3)} + 0.08, abs(y));
        vec3 shutC = mix(fur, fur * ${SHUT_LID.lid.toFixed(3)}, almond);
        float seam = (1.0 - smoothstep(0.0, ${SHUT_LID.seam.toFixed(3)}, abs(y + 0.05 * span))) * step(abs(q.x), 0.93);
        shutC = mix(shutC, vec3(0.02, 0.014, 0.01), seam);
        shutC *= mix(0.3, 1.0, smoothstep(0.1, 0.6, vP.z));
        // open (OPEN_LID): furred lids with a thin black liner round the opening, a soft socket shade at the ball's edge
        float liner = 1.0 - smoothstep(0.0, ${OPEN_LID.liner.toFixed(3)}, abs(y) - hw);
        vec3 openC = ${LIDS_ON ? `mix(fur * ${OPEN_LID.shade.toFixed(3)} * mix(${OPEN_LID.edge.toFixed(3)}, 1.0, smoothstep(0.1, 0.6, vP.z)), vec3(0.02, 0.014, 0.01), liner)` : 'vec3(0.02, 0.014, 0.01)'};
        vec3 lid = mix(openC, shutC, smoothstep(hw, hw + 0.12, abs(y)) * shut);
        if (vP.z < 0.15) { gl_FragColor = vec4(mix(${LIDS_ON ? `fur * ${(OPEN_LID.shade * OPEN_LID.edge).toFixed(3)}` : 'vec3(0.02, 0.014, 0.01)'}, shutC, shut), 1.0); return; }
        if (abs(y) > hw) { gl_FragColor = vec4(lid, 1.0); return; }
        // the iris lies behind the cornea: look it up where the view ray meets it (parallax)
        vec2 r2 = q - vVO.xy / max(0.35, vVO.z) * 0.14 - uLook * 0.22;
        float r = length(r2) / 0.8;
        float a = atan(r2.y, r2.x);
        float fib = 0.62 + 0.38 * sin(a * 46.0 + hh(vec2(floor(a * 14.0), 1.0)) * 6.0 + vn(vec2(a * 9.0, r * 6.0)) * 3.0);
        fib *= 0.8 + 0.4 * vn(vec2(a * 22.0, r * 14.0));
        vec3 inner = vec3(${EYE_LOOK.collar.map((v) => v.toFixed(3)).join(', ')});   // the collarette round the pupil (EYE_LOOK)
        vec3 mid = vec3(0.95, 0.6, 0.12);            // amber
        vec3 outer = vec3(0.6, 0.3, 0.05);
        vec3 iris = mix(inner, mid, smoothstep(${(EYE_LOOK.pupil + 0.01).toFixed(3)}, 0.6, r));
        iris = mix(iris, outer, smoothstep(0.6, 0.95, r)) * fib;
        iris = mix(iris, vec3(0.12, 0.06, 0.02), smoothstep(0.88, 1.0, r));   // the limbal ring
        float pupil = 1.0 - smoothstep(${(EYE_LOOK.pupil - 0.015).toFixed(3)}, ${(EYE_LOOK.pupil + 0.015).toFixed(3)}, r);
        vec3 col = mix(iris, vec3(0.006), pupil);
        col = mix(col, vec3(0.3, 0.22, 0.12), step(1.0, r));                // the corners (no white in a cat's eye)
        // the iris is lit from the sun side, the upper lid shades the top, the lower lid's rim is dark
        float lit = 0.55 + 0.45 * max(0.0, dot(vN, uKey));
        float topShade = smoothstep(0.0, 0.2, hw - y);
        float botShade = smoothstep(0.0, 0.07, y + hw);
        col *= lit * mix(0.25, 1.0, topShade) * mix(0.5, 1.0, botShade);
        // eyeshine: the tapetum's faint gold-green in the pupil and through the iris
        col += vec3(0.1, 0.11, 0.03) * uGlow * mix(0.4, ${EYE_LOOK.shine.toFixed(3)}, pupil);
        // wet: the meniscus along the lower lid, the sky's sheen, the sun's catchlight on the cornea
        col += vec3(0.5, 0.48, 0.42) * exp(-pow((y + hw - 0.035) / 0.018, 2.0)) * 0.35;
        vec3 R = reflect(-vVO, vN);
        col += vec3(0.18, 0.22, 0.16) * smoothstep(0.2, 0.9, R.y) * 0.5;
        float spec = pow(max(dot(R, uKey), 0.0), 900.0);
        col += vec3(3.2, 3.0, 2.7) * spec + vec3(0.35, 0.33, 0.3) * pow(max(dot(R, uKey), 0.0), 60.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** a V-folded grass blade (local: base at y = -0.5), coloured from a dark base to a dry tip */
function blade(x: number, z: number, lean: number, w: number, hgt: number, twist: number) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const N = 18;
  const c0 = new THREE.Color(0.018, 0.045, 0.012);
  const c1 = new THREE.Color(0.1, 0.22, 0.045);
  const c2 = new THREE.Color(0.3, 0.33, 0.09);
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const ww = w * Math.pow(1 - u, 0.7) * (0.6 + 0.4 * Math.sin(Math.min(1, u * 6) * Math.PI * 0.5));
    const bx = lean * u * u * hgt;
    const by = -0.5 + u * hgt * (1 - 0.08 * Math.abs(lean) * u);
    const fold = ww * 0.22;
    const tw = twist * u;
    const ct = Math.cos(tw);
    const st = Math.sin(tw);
    for (const [ox, oz] of [
      [-ww / 2, -fold],
      [0, fold],
      [ww / 2, -fold],
    ]) pos.push(bx + ox * ct - oz * st, by, ox * st + oz * ct);
    const c = u < 0.5 ? c0.clone().lerp(c1, u / 0.5) : c1.clone().lerp(c2, Math.pow((u - 0.5) / 0.5, 1.5));
    col.push(c.r, c.g, c.b, c.r * 1.35, c.g * 1.3, c.b * 1.2, c.r, c.g, c.b);
    if (k < N) {
      const a = k * 3;
      idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g);
  m.position.set(x, 0, z);
  m.rotation.y = (x > 0 ? -1 : 1) * 0.3;
  return m;
}
/** the hand-placed blades round the face: [x, z, lean, width, height, twist]. Sweep 9: none crosses the face any more
 *  (dark blades and one lit green one lay across the eyes and brow like bars): tall ones stand at the frame's sides and
 *  lean away from the face, short ones stand low in front of the ruff, under the muzzle */
const BLADES: [number, number, number, number, number, number][] = [
  [-0.25, 0.42, -0.1, 0.022, 1.1, 0.3],
  [-0.31, 0.62, -0.05, 0.024, 1.1, -0.2],
  [-0.36, 0.5, 0.04, 0.02, 1.05, 0.25],
  [0.26, 0.5, 0.1, 0.02, 1.05, -0.3],
  [0.31, 0.36, 0.06, 0.024, 1.15, 0.4],
  [0.36, 0.6, -0.04, 0.02, 1.0, 0.2],
  [-0.12, 0.4, -0.06, 0.016, 0.3, 0.3],
  [0.05, 0.46, 0.05, 0.014, 0.27, -0.4],
  [0.15, 0.3, 0.08, 0.018, 0.33, 0.2],
];

export class TigerFace {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private eyeU = { uOpen: { value: 0 }, uGlow: { value: 0 }, uLook: { value: new THREE.Vector2() }, uKey: { value: TIGER_KEY_LOCAL.clone() } };
  private furU = { uRim: { value: RIM.color.clone() }, uRimAmt: { value: RIM.amt }, uShade: { value: SHADE } };
  private eyes: THREE.Mesh[] = [];
  private corneas: THREE.Mesh[] = [];
  private head = new THREE.Group();
  private bladeU = { uGroupInv: { value: new THREE.Matrix4() } };
  private faceOn = true;
  private eyesOn = true;
  showFace(head: boolean, eyes = head) {
    this.faceOn = head;
    this.eyesOn = eyes;
    this.head.visible = head;
    for (const m of [...this.eyes, ...this.corneas]) m.visible = eyes;
  }
  /** (the old model-socket API; the sculpted face has its own sockets) */
  placeEyes(_half: number, _fwd: number, _up = 0, _size = 1) {}
  constructor(env: THREE.Texture) {
    this.group.add(this.head);
    // the eyes and their corneas (additive glass: env reflections and clearcoat only)
    const corneaM = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0, envMap: env, envMapIntensity: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    corneaM.userData.keepEnv = true;
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(EYE.r, 48, 32), eyeMaterial(s, this.eyeU));
      eye.position.set(s * EYE.half, EYE.y, EYE.z);
      eye.rotation.set(-0.05, s * EYE.splay, 0);
      const cornea = new THREE.Mesh(new THREE.SphereGeometry(EYE.r * 1.03, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.42), corneaM);
      cornea.rotation.set(Math.PI / 2, 0, 0);
      const holder = new THREE.Group();
      holder.position.copy(eye.position);
      holder.rotation.copy(eye.rotation);
      holder.add(cornea);
      this.eyes.push(eye);
      this.corneas.push(cornea);
      this.group.add(eye, holder);
    }
    // the grass in front: real blades, lit by the scene (dark against the lit face, the tips catching the sun)
    const bladeM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.25, emissive: new THREE.Color(0x0b1806), emissiveIntensity: 1 });
    // the blades sit in the grass's shade too, except where the face's slit of sun, traced back along the sun, crosses them
    const kx = -TIGER_KEY_LOCAL.x / TIGER_KEY_LOCAL.z;
    const ky = -TIGER_KEY_LOCAL.y / TIGER_KEY_LOCAL.z;
    bladeM.customProgramCacheKey = () => 'ic-tigerblade';
    bladeM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.bladeU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uGroupInv; varying vec3 vHL;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHL = (uGroupInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vHL;\n${MARK_GLSL}`)
        .replace(
          '#include <opaque_fragment>',
          `float dz = vHL.z - ${EYE.z.toFixed(3)};
           float bandB = sunBand(vec3(vHL.x + ${kx.toFixed(3)} * dz, vHL.y + ${ky.toFixed(3)} * dz, ${EYE.z.toFixed(3)}));
           outgoingLight *= mix(${BLADE_SHADE.toFixed(2)}, 1.0, bandB);
           #include <opaque_fragment>`,
        );
    };
    for (const b of BLADES) {
      const m = blade(...b);
      m.material = bladeM;
      this.group.add(m);
    }
    // whiskers: thin tapered curves from the pads, drooping outward
    const whiskM = new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.35, envMap: env, envMapIntensity: 0.4 });
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const row = i % 3;
        const ang = -0.25 + row * 0.22 + (i / 9) * 0.1;
        const L = 0.09 + 0.05 * ((i * 0.37) % 1);
        const p0 = V(s * (0.03 + 0.008 * (i % 3)), -0.05 + row * 0.008, 0.19 - 0.004 * row);
        const pts = [0, 0.33, 0.66, 1].map((k) => p0.clone().add(V(s * L * k * Math.cos(ang), L * k * Math.sin(ang) - 0.03 * k * k, -0.05 * k)));
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.TubeGeometry(curve, 24, 0.00045, 5, false);
        // taper: shrink each ring toward the tip
        const pa = tube.attributes.position as THREE.BufferAttribute;
        const ring = 6;
        for (let j = 0; j < pa.count; j++) {
          const seg = Math.floor(j / ring) / 24;
          const c = curve.getPointAt(Math.min(1, seg));
          const v = V(pa.getX(j), pa.getY(j), pa.getZ(j)).sub(c).multiplyScalar(1 - 0.8 * seg).add(c);
          pa.setXYZ(j, v.x, v.y, v.z);
        }
        this.head.add(new THREE.Mesh(tube, whiskM));
      }
    this.ready = (async () => {
      // the face: skull, brow, the long nose bridge, the whisker pads, the cheekbones and ruffs, the ears
      const S = new Sculpt();
      S.add(ellipsoid([0, 0.06, -0.01], [0.13, 0.105, 0.125]), 0, 0.03);
      S.add(ellipsoid([0, 0.075, 0.07], [0.105, 0.058, 0.075]), 0, 0.03);
      S.add(chain([[0, 0.055, 0.12], [0, 0.02, 0.175], [0, -0.004, 0.205]], [0.03, 0.028, 0.026], 0.01), 0, 0.03);
      S.add(ellipsoid([0, -0.012, 0.218], [0.024, 0.016, 0.013]), 0, 0.012);
      S.add(ellipsoid([0, -0.083, 0.16], [0.042, 0.022, 0.032]), 0, 0.02);
      for (const s of [-1, 1]) {
        S.add(ellipsoid([s * 0.06, 0.064, 0.128], [0.04, 0.016, 0.028]), 0, 0.02);
        S.add(ellipsoid([s * 0.033, -0.043, 0.188], [0.038, 0.032, 0.034]), 0, 0.02);
        S.add(ellipsoid([s * 0.098, 0.0, 0.07], [0.065, 0.06, 0.07]), 0, 0.035);
        S.add(ellipsoid([s * 0.145, -0.035, -0.005], [0.06, 0.08, 0.07]), 0, 0.04);
        S.add(ellipsoid([s * 0.105, 0.158, -0.03], [0.048, 0.05, 0.016]), 0, 0.02);
        S.sub(ellipsoid([s * 0.105, 0.158, -0.012], [0.032, 0.034, 0.01]), 0.006);
        S.sub(ellipsoid([s * EYE.half, EYE.y + 0.001, EYE.z + 0.02], [0.026, 0.0145, 0.015]), 0.006);
      }
      S.noise((x, y, z) => 0.0015 * (vnoise3(x * 80, y * 80, z * 80) - 0.5), 0.0015);
      S.bounds([-0.23, -0.12, -0.1], [0.23, 0.22, 0.24]);
      const face = meshSculpt(S, 0.0032, 1, { aoScale: 0.012 }).geometry;
      // the neck and shoulders, crouched low behind the head (coarse: mostly in shade)
      const B = new Sculpt();
      B.add(ellipsoid([0, -0.04, -0.12], [0.15, 0.15, 0.16]), 0, 0.04);
      B.add(ellipsoid([0, -0.16, -0.32], [0.2, 0.17, 0.22]), 0, 0.06);
      for (const s of [-1, 1]) B.add(ellipsoid([s * 0.15, -0.26, -0.24], [0.1, 0.15, 0.13]), 0, 0.05);
      B.bounds([-0.32, -0.45, -0.58], [0.32, 0.12, 0.05]);
      const body = meshSculpt(B, 0.01, 1, { aoScale: 0.03 }).geometry;
      for (const [g, n] of [
        [face, SHELLS],
        [body, Math.round(SHELLS * 0.6)],
      ] as [THREE.BufferGeometry, number][]) {
        const skin = new THREE.Mesh(g, furMaterial(env, 0, this.furU));
        const fur = new THREE.InstancedMesh(g, furMaterial(env, n, this.furU), n);
        for (let i = 0; i < n; i++) fur.setMatrixAt(i, new THREE.Matrix4());
        fur.frustumCulled = false;
        this.head.add(skin, fur);
      }
      this.head.visible = this.faceOn;
    })();
  }
  pose(p: { open: number; glow: number; t: number }) {
    const o = Math.max(0, Math.min(1, p.open));
    this.group.updateMatrixWorld();
    this.bladeU.uGroupInv.value.copy(this.group.matrixWorld).invert();
    this.eyeU.uOpen.value = o;
    this.eyeU.uGlow.value = p.glow;
    // the eyes shift a hair toward the bird
    this.eyeU.uLook.value.set(-0.25 * Math.min(1, o * 2), 0.0);
    for (const c of this.corneas) c.visible = o > 0.05 && this.eyesOn;
    // shut, the ball is squashed to the lids' almond (its round silhouette read as a disc); it rounds out as they open
    const sq = SHUT_LID.squash + (1 - SHUT_LID.squash) * Math.min(1, o / 0.6);
    for (const e of this.eyes) e.scale.set(1, sq, 1);
  }
}
