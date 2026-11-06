import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { Trails } from '../../../heroes/sh-trails.ts';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { SH } from '../palette.ts';
import { INTRO } from '../copy.ts';
import { facade as facadeDepth, lobby, car, island, ISLANDS, SIGN_Z, LOBBY } from './exterior-dress.ts';

/**
 * GALVANIC LABS FROM THE CAR PARK (builder A; intro "Galvanic Labs.", outro tail): the lab at night as one long
 * exposure. A long, low office block with a curtain wall (a few windows still lit), the windowless GPU hall
 * behind it (ribbed cladding, chillers on the roof with red beacons), a monument sign with the Galvanic mark,
 * lamp posts with sodium pools, and the night's last cars leaving: their headlights and tail lights drawn as
 * light trails along the exit road (the exposure's own medium, before the hall's). At dawn (outro) the same
 * place in morning light, the trails gone, the sky pale.
 *
 * World (metres, its own group; put it anywhere away from the hall): the building's front face runs along
 * z = 0 from x −34 … 34, facing +z; the car park is z 0 … 40; the exit road curves out toward +x, +z.
 *
 *   const ext = await Exterior.create(cin);  group.add(ext.group);
 *   ext.update(t, { dawn, cars: { t0, exposure }, windows, sign });
 *   EXT.cams: named framings (l/p) in the exterior's local frame (add ext.group.position).
 */

export const EXT = {
  cams: {
    /** across the car park toward the entrance, low, the exit road's curve in the foreground */
    park: { l: { pos: new THREE.Vector3(-17, 6.2, 50), tgt: new THREE.Vector3(4, 2.6, 6), fov: 40 }, p: { pos: new THREE.Vector3(-15, 6.5, 54), tgt: new THREE.Vector3(12, 4.2, 6), fov: 62 } },
    /** the push in toward the sign and the door glass */
    door: { l: { pos: new THREE.Vector3(-8, 4.2, 36), tgt: new THREE.Vector3(3, 2.2, 8), fov: 36 }, p: { pos: new THREE.Vector3(-7, 4.4, 38), tgt: new THREE.Vector3(8, 3.4, 8), fov: 56 } },
    /** high and wide in the morning: the whole site, the hall behind, the road out */
    // (portrait, round 3: aimed 2 m further right and wider, with outro.ts O8_PUSH, so the push no longer carries
    // the GALVANIC LABS sign off the frame's right edge; it ended at "GALVANIC LA")
    // (sweep 7: lower and nearer; the islands, the cars by the lit entrance and the sign fill what was empty asphalt)
    morning: { l: { pos: new THREE.Vector3(-6, 1.5, 50), tgt: new THREE.Vector3(4, 3.2, 8), fov: 32 }, p: { pos: new THREE.Vector3(2, 1.4, 52), tgt: new THREE.Vector3(4.3, 3.9, 12), fov: 46 } },
  },
};

const lin = (h: string) => new THREE.Color(h);
/** (sweep 7) the morning's three parked cars: bay centre x, z (the first row, nose to the building), yaw, paint */
const PARKED = [
  { x: -14.3, z: 6.5, yaw: 0.02, paint: '#5a1f1c', metal: 0.45 },
  { x: -11.7, z: 6.75, yaw: -0.035, paint: '#22313f', metal: 0.55 },
  { x: -9.1, z: 6.4, yaw: 0.05, paint: '#9a9da1', metal: 0.7 },
];
/** the sun's strength on the standard-material props at full morning (× dawn; sweep 7: 26 → 34 with the lower sun) */
const SUN_POWER = 34;

/** the Galvanic lab mark (copied from No. 05's heroes/ic-mink.ts drawGalvanicMark): a ring, and inside it a G
 *  made of one zig-zag spark */
export function drawGalvanicMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = r * 0.14;
  c.beginPath();
  c.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = r * 0.17;
  c.beginPath();
  c.arc(0, 0, r * 0.56, -0.25 * Math.PI, 1.62 * Math.PI, true);
  c.stroke();
  c.beginPath();
  c.moveTo(r * 0.02, r * 0.02);
  c.lineTo(r * 0.3, -r * 0.12);
  c.lineTo(r * 0.2, r * 0.1);
  c.lineTo(r * 0.5, -r * 0.02);
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- shaders
/** (sweep 7) the dawn sky comes up this much faster than the ground and the facade (O8 runs at EXT_DAWN 0.5, which
 *  left the sky a flat grey); the clouds' strength; the morning mist over the car park (strength, bands' z) */
const SKY_DAWN_K = 1.7;
const CLOUDS = 0.85;
/** the clouds' cover (fbm thresholds: higher = fewer, with the blue between) */
const CLOUD_COVER = [0.55, 0.67];
const MIST = { gain: 0.2, zs: [24, 6], h: 7, w: 220 };
/** (sweep 7) the parked cars' long shadows at dawn (the low sun behind the site to the right throws them toward the
 *  lens and left; the cars stood on the asphalt with no contact at all): length (m) and darkness */
const CAR_SHADOW = { len: 4.9, dark: 0.55 };
/** (sweep 7) the dawn sun: low in the east, off to the right and a little in front of the building, so it rakes the
 *  facade (the fins stripe the spandrel band with shadow, the end wall glows) and every post, tree, car and the sign
 *  throws a long shadow left across the car park (it stood behind the building, which left the whole front in its
 *  own shade; sweep 7: lower, y 0.21 → 0.16, so the rake and the long shadows read at normal size) */
export const SUN_DIR = new THREE.Vector3(0.85, 0.16, 0.42).normalize();
/** the sun's shadow map over the site (half-size in m, texels) and the shadows' strength and tint on the asphalt */
const SUN_SHADOW = { half: 46, map: 4096, opacity: 0.74, tint: '#141c2e' };
/** (sweep 7) the wet morning asphalt: puddle mask thresholds (fbm), the damp reflection's strength outside them, how
 *  far a damp reflection streaks toward the lens (reflection-texture texels per tap), how much darker wet asphalt is,
 *  the reflection's resolution (share of the frame) */
const WET = { puddle: [0.635, 0.66], damp: 0.14, streak: 11, darken: 0.3, res: 0.5, mirror: 0.72 };
/** (sweep 7, eighth pass) one broad puddle in O8's 16:9 foreground, across the bays where the lens sees the lit
 *  entrance, the green windows and the coping mirrored (centre x, z in the set's metres; radii; how ragged its edge
 *  is; `ripple` the mirror's faint ripple, in reflection texels, on every puddle), so the near asphalt holds the building's reflection instead of bare damp tarmac. Morning only (dry at night) */
const HERO_PUDDLE = { x: -4.2, z: 36.5, rx: 7.0, rz: 8.5, ragged: 0.45, ripple: 3.0 };
/** (sweep 7, ninth pass) a second broad puddle for O8's 9:16 lens: its push ends 4-8 m over bare asphalt (the frame's
 *  lower third), so this one lies across it (x, z, radii, edge as HERO_PUDDLE): from 1.4 m up the green windows mirror
 *  at z ≈ 43, the coping ≈ 46 and the morning sky nearer, the tall frame's foreground holding the building's
 *  reflection as 16:9's does; 16:9 sees only its far left edge at the bottom right */
const HERO_PUDDLE_P = { x: 3.2, z: 45.5, rx: 3.4, rz: 6.0, ragged: 0.45 };
const SUNV = `vec3(${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.y.toFixed(4)}, ${SUN_DIR.z.toFixed(4)})`;
const SKY_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uDawn, uArc;
  varying vec3 vW;
  void main(){
    vec3 d = normalize(vW - cameraPosition);
    float h = clamp(d.y, -0.1, 1.0);
    vec3 night = mix(vec3(0.030, 0.026, 0.032), vec3(0.004, 0.006, 0.014), smoothstep(0.0, 0.5, h));
    vec3 sunD = ${SUNV};
    float sd = max(dot(d, sunD), 0.0);
    // (sweep 7) the dawn's gradient: warm peach low on the sun's side, lavender-grey low opposite, a clear blue zenith
    float sh2 = max(dot(normalize(d.xz + vec2(1e-4)), normalize(sunD.xz)), 0.0);
    // away from the sun: the earth's blue-grey shadow on the horizon and the pink band above it (the belt of Venus)
    float anti = max(dot(normalize(d.xz + vec2(1e-4)), -normalize(sunD.xz)), 0.0);
    vec3 horizon = mix(vec3(0.42, 0.45, 0.58), vec3(1.0, 0.66, 0.42), pow(sh2, 2.5));
    vec3 mid = mix(vec3(0.3, 0.42, 0.7), vec3(0.62, 0.6, 0.66), pow(sh2, 3.0));
    vec3 dawn = mix(horizon, mix(mid, vec3(0.08, 0.19, 0.46), smoothstep(0.12, 0.5, h)), smoothstep(-0.02, 0.1, h));
    dawn = mix(dawn, vec3(0.95, 0.62, 0.62), exp(-pow((h - 0.1) / 0.06, 2.0)) * (0.25 + 0.4 * anti));
    dawn += vec3(1.0, 0.62, 0.3) * pow(sd, 6.0) * 0.9 + vec3(1.0, 0.85, 0.6) * pow(sd, 120.0) * 6.0;
    // (sweep 7) the morning's clouds: long stratus bands low over the site, their undersides lit gold toward the sun and
    // rose further off, slate where the light doesn't reach; the sky itself comes up faster than the ground (SKY_DAWN_K)
    float dw = clamp(uDawn * ${SKY_DAWN_K.toFixed(2)}, 0.0, 1.0);
    vec2 cp = d.xz / max(d.y + 0.06, 0.04);
    float band = fbm3(vec3(cp.x * 0.22, cp.y * 0.9, 1.7)) * 0.75 + fbm3(vec3(cp * 0.9, 4.2)) * 0.25;
    float cloud = smoothstep(${CLOUD_COVER[0].toFixed(2)}, ${CLOUD_COVER[1].toFixed(2)}, band) * smoothstep(0.015, 0.07, h) * (1.0 - smoothstep(0.32, 0.55, h));
    vec3 lit = mix(vec3(0.95, 0.66, 0.6), vec3(1.0, 0.6, 0.38), pow(sd, 2.0));
    lit = mix(lit, vec3(1.0, 0.82, 0.58), pow(sd, 10.0));
    float under = smoothstep(0.5, 0.72, band);
    vec3 cloudC = mix(lit * 1.1, vec3(0.36, 0.36, 0.46), under);
    dawn = mix(dawn, cloudC, cloud * ${CLOUDS.toFixed(2)});
    vec3 col = mix(night, dawn, dw);
    // short star trails (a few minutes' exposure) around a pole up and to the left
    vec3 P = normalize(vec3(-0.4, 0.62, -0.68));
    vec3 e1 = normalize(cross(P, vec3(1.0, 0.0, 0.0))); vec3 e2 = cross(P, e1);
    float r = acos(clamp(dot(d, P), -1.0, 1.0)); float th = atan(dot(d, e2), dot(d, e1));
    float dr = 0.0022; float ring = floor(r / dr); float rad = abs(r - (ring + 0.5) * dr);
    float aaR = fwidth(r) + 1e-5; vec3 stars = vec3(0.0);
    for (int k = 0; k < 3; k++) {
      if (hash12(vec2(ring, float(k) * 7.1)) > 0.3) continue;
      float th0 = hash12(vec2(ring * 1.3, float(k) + 2.0)) * 6.2831853;
      float mag = pow(hash12(vec2(ring * 0.7, float(k) * 3.3)), 3.0);
      float wid = 0.0002 + 0.0004 * mag;
      float dth = mod(th - th0, 6.2831853); float s = sin(max(r, 0.002));
      float along = dth * s; float aaT = fwidth(th) * s + 1e-5;
      float on = 1.0 - smoothstep(uArc * s + wid, uArc * s + wid + aaT, along);
      vec3 sc = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.8, 0.6), hash12(vec2(ring, float(k) + 5.0)));
      stars += sc * (1.0 - smoothstep(wid, wid + aaR, rad)) * on * (0.15 + 2.2 * mag);
    }
    stars *= smoothstep(0.02, 0.15, h) * (1.0 - smoothstep(0.0, 0.3, uDawn));
    // the town's glow low on the horizon
    col += vec3(0.05, 0.03, 0.015) * exp(-max(h, 0.0) * 14.0) * (1.0 - uDawn);
    gl_FragColor = vec4(col + stars * 1.4, 1.0);
  }`;

const MIST_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uDawn, uGain, uH;
  varying vec3 vW; varying vec2 vUv;
  void main(){
    vec3 d = normalize(vW - cameraPosition);
    vec3 sunD = ${SUNV};
    float sd = max(dot(d, sunD), 0.0);
    float y = vUv.y;
    float n = fbm3(vec3(vW.x * 0.035, y * 1.4, vW.z * 0.05 + 3.0));
    float a = smoothstep(0.35, 0.75, n) * (1.0 - smoothstep(0.0, 0.85, y)) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    vec3 c = mix(vec3(0.62, 0.62, 0.7), vec3(1.0, 0.72, 0.45), pow(sd, 3.0)) * (0.6 + 1.4 * pow(sd, 4.0));
    a *= uGain * smoothstep(0.25, 0.5, uDawn);
    gl_FragColor = vec4(c * a, a);
  }`;

const GROUND_FRAG = /* glsl */ `
  ${NOISE}
  uniform vec4 uPools[10]; // xyz, radius
  uniform float uDawn, uLamp;
  uniform vec3 uOrigin;
  uniform vec4 uLobby; // x, z, radius, gain
  uniform sampler2D tDiffuse; uniform vec3 color; uniform vec2 uRTexel; uniform float uWet;
  varying vec4 vRUv;
  varying vec3 vW;
  void main(){
    vec3 P = vW - uOrigin; // the set's own coordinates (it sits far from the hall)
    vec2 q = P.xz;
    // asphalt: grain, patches, oil stains
    float g = 0.75 + 0.25 * vnoise(vec3(q * 9.0, 1.0)) + 0.15 * (fbm3(vec3(q * 0.12, 3.0)) - 0.5);
    vec3 base = vec3(0.055, 0.056, 0.06) * g;
    // the car park: painted bays (white lines) in rows, and the road's centre line
    float park = step(0.0, P.z) * step(P.z, 48.0) * step(-30.0, P.x) * step(P.x, 26.0); // (sweep 7: to z 48, under O8's lens)
    float row = mod(P.z - 4.0, 13.0);
    float inRow = step(0.0, row) * step(row, 5.0) + step(8.0, row) * step(row, 13.0);
    float bay = abs(fract(P.x / 2.6) - 0.5) * 2.6;
    float aa = fwidth(P.x) * 1.5 + 0.01;
    float lines = (1.0 - smoothstep(0.06, 0.06 + aa, bay)) * inRow * park;
    float wear = 0.55 + 0.45 * vnoise(vec3(q * 3.0, 7.0));
    base = mix(base, vec3(0.5, 0.5, 0.47) * wear, lines * 0.8);
    // light: sodium pools under the lamp posts, the moon, dawn
    vec3 lit = vec3(0.015, 0.02, 0.03);
    for (int i = 0; i < 10; i++) {
      float d = length(P.xz - uPools[i].xz);
      lit += vec3(1.0, 0.62, 0.3) * 0.22 * uLamp * exp(-d * d / (uPools[i].w * uPools[i].w));
    }
    vec3 sunD = ${SUNV};
    // walk toward the sun: blocked by the office block (z −14..0, y < 7.4, |x| < 34) or the hall (z −89..−15, y < 11)?
    float sh = 1.0;
    // ray toward the sun against the office block and the hall (slab tests)
    vec3 inv = 1.0 / sunD;
    vec3 bmin[2]; vec3 bmax[2];
    bmin[0] = vec3(-34.0, 0.0, -14.0); bmax[0] = vec3(34.0, 7.4, 0.0);
    bmin[1] = vec3(-71.0, 0.0, -89.0); bmax[1] = vec3(59.0, 11.0, -15.0);
    for (int k = 0; k < 2; k++) {
      vec3 ta = (bmin[k] - P) * inv, tb = (bmax[k] - P) * inv;
      vec3 tn = min(ta, tb), tf = max(ta, tb);
      float n0 = max(max(tn.x, tn.y), tn.z), f0 = min(min(tf.x, tf.y), tf.z);
      if (f0 > max(n0, 0.0)) sh = 0.0;
    }
    // (the posts, cars, trees and kerbs throw theirs through the sun's shadow map onto a catcher over this ground)
    // the entrance hall's warm light spilling out under the canopy
    float dl = length((P.xz - uLobby.xy) * vec2(0.55, 1.0));
    lit += vec3(1.0, 0.8, 0.55) * uLobby.w * exp(-dl * dl / (uLobby.z * uLobby.z));
    vec3 sky = mix(vec3(0.3, 0.38, 0.55), vec3(0.55, 0.5, 0.48), 0.3) * 0.55;
    lit += (sky * 0.7 + vec3(1.0, 0.66, 0.4) * 5.0 * sunD.y * sh) * uDawn;
    // asphalt detail: sealed crack lines (tar snakes) and patched rectangles
    float crack = 1.0 - smoothstep(0.0, 0.035, abs(fbm3(vec3(q * 0.35, 9.0)) - 0.5) * 2.0 * 3.0);
    base *= 1.0 - 0.45 * crack * step(0.3, vnoise(vec3(q * 0.2, 4.0)));
    vec2 pc = floor(q / vec2(7.0, 4.0));
    float patchA = step(0.86, hash12(pc)) * step(0.15, fract(q.x / 7.0)) * step(fract(q.x / 7.0), 0.75) * step(0.2, fract(q.y / 4.0)) * step(fract(q.y / 4.0), 0.8);
    base *= 1.0 - 0.25 * patchA;
    vec3 col = base * lit * 3.0;
    // (sweep 7) the night's rain: the asphalt is damp (a soft reflection drawn out toward the lens, strongest at
    // grazing angles) and lies in puddles (sharp mirrors) in the low spots; the reflections are the scene's own
    // (a Reflector at half resolution): the building, the lit entrance, the trees, the sign, the sky. Morning only.
    vec3 Vd = normalize(cameraPosition - vW);
    float fres = 0.03 + 0.97 * pow(1.0 - max(Vd.y, 0.0), 5.0);
    float puddle = smoothstep(${WET.puddle[0].toFixed(3)}, ${WET.puddle[1].toFixed(3)}, fbm3(vec3(q * 0.16, 2.0)) + 0.06 * vnoise(vec3(q * 1.3, 5.0)));
    // (eighth pass) the broad puddle in O8's foreground: a ragged blob (fbm on its edge, finer lobes at the rim)
    vec2 hq = (q - vec2(${HERO_PUDDLE.x.toFixed(2)}, ${HERO_PUDDLE.z.toFixed(2)})) / vec2(${HERO_PUDDLE.rx.toFixed(2)}, ${HERO_PUDDLE.rz.toFixed(2)});
    float hr = length(hq) + ${HERO_PUDDLE.ragged.toFixed(2)} * (fbm3(vec3(q * 0.3, 11.0)) - 0.5) + 0.08 * (vnoise(vec3(q * 1.6, 13.0)) - 0.5);
    puddle = max(puddle, 1.0 - smoothstep(0.86, 0.9, hr));
    vec2 hq2 = (q - vec2(${HERO_PUDDLE_P.x.toFixed(2)}, ${HERO_PUDDLE_P.z.toFixed(2)})) / vec2(${HERO_PUDDLE_P.rx.toFixed(2)}, ${HERO_PUDDLE_P.rz.toFixed(2)});
    float hr2 = length(hq2) + ${HERO_PUDDLE_P.ragged.toFixed(2)} * (fbm3(vec3(q * 0.3, 17.0)) - 0.5) + 0.08 * (vnoise(vec3(q * 1.6, 19.0)) - 0.5);
    puddle = max(puddle, 1.0 - smoothstep(0.86, 0.9, hr2));
    float rough = 1.0 - puddle;
    vec2 jit = vec2(vnoise(vec3(q * 2.6, 1.0)) - 0.5, vnoise(vec3(q * 2.6, 8.0)) - 0.5) * uRTexel * 6.0 * rough;
    // (eighth pass) a faint ripple on the puddles' mirror, so it reads as water, not a polished floor
    jit += vec2(vnoise(vec3(q * 3.5, 21.0)) - 0.5, vnoise(vec3(q.x * 2.0, q.y * 7.0, 23.0)) - 0.5) * uRTexel * ${HERO_PUDDLE.ripple.toFixed(1)} * puddle;
    vec3 R = vec3(0.0);
    for (int k = -3; k <= 3; k++) {
      vec4 u = vRUv;
      u.xy += (jit + vec2(0.0, float(k) * uRTexel.y * mix(0.4, ${WET.streak.toFixed(1)}, rough))) * vRUv.w;
      R += texture2DProj(tDiffuse, u).rgb;
    }
    R /= 7.0;
    float wet = uWet * smoothstep(0.25, 0.5, uDawn);
    col *= 1.0 - ${WET.darken.toFixed(2)} * wet * (0.5 + 0.5 * puddle);
    // a breath of wind on the puddles
    R *= 1.0 + 0.1 * (vnoise(vec3(q.x * 9.0, q.y * 30.0, 3.0)) - 0.5) * puddle;
    col = mix(col, R, wet * fres * mix(${WET.damp.toFixed(2)}, ${WET.mirror.toFixed(2)}, puddle));
    // a faint dew sheen toward the lamps
    vec3 V = normalize(cameraPosition - vW);
    col += vec3(1.0, 0.6, 0.3) * pow(max(1.0 - V.y, 0.0), 6.0) * 0.02 * uLamp;
    float d = length(vW - cameraPosition);
    col = mix(col, mix(vec3(0.012, 0.012, 0.018), vec3(0.22, 0.24, 0.3), uDawn), 1.0 - exp(-d * 0.005));
    gl_FragColor = vec4(col, 1.0);
  }`;

const FACADE_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uDawn, uWindows;
  uniform vec3 uGreen;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    // curtain wall: 1.5 m mullion bays, 3.6 m floors, a spandrel band at each floor
    vec2 g = vec2(vW.x / 1.5, vW.y / 3.6);
    vec2 f = fract(g); vec2 id = floor(g);
    float aa = fwidth(g.x) * 1.2 + 0.002;
    float mull = 1.0 - smoothstep(0.03, 0.03 + aa, min(f.x, 1.0 - f.x));
    float span = step(f.y, 0.22);
    float rnd = hash12(id + 13.0);
    // glass reflects the sky (dark blue at night, pale at dawn) with a soft gradient
    vec3 R = reflect(-V, N);
    vec3 skyN = vec3(0.01, 0.014, 0.03);
    vec3 skyD = mix(vec3(0.75, 0.5, 0.36), vec3(0.2, 0.3, 0.52), smoothstep(-0.05, 0.5, R.y));
    skyD += vec3(1.0, 0.62, 0.38) * pow(max(dot(R, ${SUNV}), 0.0), 2.5) * 0.8; // (sweep 7) the sun's side of the sky
    vec3 sky = mix(skyN, skyD * 0.56 * (0.82 + 0.36 * f.y), uDawn); // (sweep 7: darker, each pane brighter toward its top)
    vec3 glass = sky * (0.55 + 0.6 * pow(max(1.0 - abs(dot(N, V)), 0.0), 2.0)) * (0.8 + 0.2 * rnd);
    // a few offices still lit (warm), and one floor of cool monitors; the control room's green strip
    // office blinds: some panes half or fully down (light slatted bands), the rest show the dim office behind
    float blind = step(0.72, hash12(id + 31.0)) * (0.35 + 0.65 * hash12(id + 47.0));
    float slats = 0.85 + 0.15 * step(0.5, fract(f.y * 22.0));
    vec3 blindC = vec3(0.42, 0.38, 0.32) * (0.4 + 0.45 * uDawn) * slats;
    float inBlind = step(1.0 - blind, 1.0 - f.y) * step(0.22, f.y);
    vec3 office = vec3(0.02, 0.022, 0.024) + vec3(0.18, 0.2, 0.22) * step(0.82, f.y) * step(0.3, fract(f.x * 3.0)) * uDawn * 0.4;
    glass = mix(glass + office * 0.6, blindC, inBlind * 0.9);
    float lit = step(0.86, rnd) * uWindows * step(0.5, f.y) * (1.0 - span);
    vec3 warm = vec3(1.0, 0.75, 0.45) * (0.8 + 0.4 * hash12(id + 3.0)) * 1.4;
    float green = step(-6.0, vW.x) * step(vW.x, 6.0) * step(1.0, id.y) * step(id.y, 1.0) * uWindows;
    vec3 col = glass;
    col = mix(col, warm, lit);
    col = mix(col, uGreen * 0.9, green * (1.0 - span) * step(0.3, f.y));
    vec3 sunD = ${SUNV};
    float sunF = max(dot(N, sunD), 0.0);
    vec3 conc = vec3(0.05, 0.05, 0.052) * (0.85 + 0.3 * hash12(floor(vW.xy * 3.0)));
    vec3 amb = vec3(0.25, 0.3, 0.4) * uDawn + 0.05;
    col = mix(col, conc * (amb * 2.0 + vec3(1.0, 0.7, 0.45) * sunF * 3.0 * uDawn), span);
    col = mix(col, vec3(0.08, 0.085, 0.09) * (amb * 2.0 + vec3(1.0, 0.7, 0.45) * sunF * 2.0 * uDawn), mull);
    if (N.y > 0.5) col = conc * (amb * 2.5 + vec3(1.0, 0.7, 0.45) * 3.5 * uDawn * sunD.y);
    // (sweep 7) the end walls are precast panels (3 m x 1.8 m, dark joints), not curtain wall
    if (abs(N.x) > 0.5) {
      vec2 pc = vec2(vW.z / 3.0, vW.y / 1.8);
      vec2 pf = fract(pc);
      float aj = fwidth(pc.y) * 1.5 + 0.004;
      float joint = max(1.0 - smoothstep(0.0, 0.012 + aj, min(pf.x, 1.0 - pf.x)), 1.0 - smoothstep(0.0, 0.02 + aj, min(pf.y, 1.0 - pf.y)));
      vec3 panel = vec3(0.30, 0.29, 0.27) * (0.9 + 0.2 * hash12(floor(pc) + 5.0)) * (0.92 + 0.08 * vnoise(vec3(vW.zy * 6.0, 2.0)));
      col = panel * (1.0 - 0.6 * joint) * (amb * 0.9 + vec3(1.0, 0.72, 0.48) * sunF * 2.6 * uDawn) + vec3(0.004);
    }
    float d = length(vW - cameraPosition);
    col = mix(col, mix(vec3(0.012, 0.012, 0.018), vec3(0.22, 0.24, 0.3), uDawn), 1.0 - exp(-d * 0.005));
    gl_FragColor = vec4(col, 1.0);
  }`;

const HALLBOX_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uDawn;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main(){
    vec3 N = normalize(vN);
    // ribbed metal cladding (vertical ribs every 0.3 m), dark at night, cool grey at dawn
    float c = abs(N.x) > 0.5 ? vW.z : vW.x;
    float rib = 0.75 + 0.25 * smoothstep(0.2, 0.5, abs(fract(c / 0.3) - 0.5) * 2.0);
    vec3 col = vec3(0.022, 0.025, 0.03) * rib;
    vec3 sunD = ${SUNV};
    vec3 amb = vec3(0.3, 0.35, 0.45);
    float roof = step(0.5, N.y);
    if (roof > 0.5) col = vec3(0.02, 0.021, 0.024) * (0.7 + 0.3 * smoothstep(0.3, 0.5, abs(fract(vW.x / 4.0) - 0.5) * 2.0));
    col *= 1.0 + uDawn * (amb * mix(4.0, 2.0, roof) + vec3(1.0, 0.7, 0.45) * mix(10.0, 5.0, roof) * max(dot(N, sunD), 0.0));
    float d = length(vW - cameraPosition);
    col = mix(col, mix(vec3(0.012, 0.012, 0.018), vec3(0.22, 0.24, 0.3), uDawn), 1.0 - exp(-d * 0.005));
    gl_FragColor = vec4(col, 1.0);
  }`;

const GROUND_VERT = /* glsl */ `
  uniform mat4 textureMatrix;
  varying vec3 vW; varying vec4 vRUv;
  void main(){ vRUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

// ---------------------------------------------------------------- the cars leaving (light trails)
interface Car {
  t0: number;
  dur: number;
  path: THREE.CatmullRomCurve3;
}
/** a car's lamp offsets in its own frame: x right, z forward (m) */
const LAMPS = { head: [-0.62, 0.62], tail: [-0.66, 0.66], headY: 0.68, tailY: 0.82, headZ: 2.2, tailZ: -2.15 };

export class Exterior {
  readonly group = new THREE.Group();
  private mats: THREE.ShaderMaterial[] = [];
  private lampMat: THREE.MeshBasicMaterial;
  private signMat: THREE.MeshBasicMaterial;
  private beaconMat: THREE.MeshBasicMaterial;
  private trails: Trails;
  private sky: THREE.ShaderMaterial;
  private mist: THREE.ShaderMaterial;
  private hemi!: THREE.HemisphereLight;
  private cars!: THREE.Group;
  private sun!: THREE.DirectionalLight;
  private catcher!: THREE.Mesh;
  private dress!: THREE.Group;
  private envBase = new Map<THREE.MeshStandardMaterial, number>();

  static async create(cin: Cinema) {
    await loadCanvasFonts();
    return new Exterior(cin);
  }

  private constructor(cin: Cinema) {
    const G = this.group;
    const uni = () => ({ uDawn: { value: 0 } });
    // sky
    this.sky = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SKY_FRAG, uniforms: { ...uni(), uArc: { value: 0.022 } }, side: THREE.BackSide, depthWrite: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(330, 40, 20), this.sky);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    G.add(sky);
    this.mats.push(this.sky);
    // (sweep 7) the morning mist: low bands across the car park lit warm toward the sun (only at dawn)
    this.mist = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: MIST_FRAG,
      uniforms: { uDawn: { value: 0 }, uGain: { value: MIST.gain }, uH: { value: MIST.h } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const z of MIST.zs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(MIST.w, MIST.h), this.mist);
      m.position.set(0, MIST.h / 2, z);
      G.add(m);
    }
    // ground with lamp pools
    const pools: THREE.Vector4[] = [];
    const poles: THREE.Vector3[] = [];
    for (let i = 0; i < 10; i++) {
      // along the building front (z 4) and down the exit road's inside edge (x 24): the car park's middle stays open
      const x = i < 6 ? -27 + i * 10 : 24;
      const z = i < 6 ? 4 : 10 + (i - 6) * 10;
      poles.push(new THREE.Vector3(x, 0, z));
      pools.push(new THREE.Vector4(x, 0, z, 6.5));
    }
    // (sweep 7) the ground is a Reflector (its wet asphalt reflects the scene; see GROUND_FRAG)
    const tw = Math.round(cin.pxW * WET.res), th = Math.round(cin.pxH * WET.res);
    const gm = new Reflector(new THREE.PlaneGeometry(800, 800), {
      textureWidth: tw,
      textureHeight: th,
      clipBias: 0.003,
      multisample: 0,
      color: 0xffffff,
      shader: {
        name: 'ExteriorGround',
        vertexShader: GROUND_VERT,
        fragmentShader: GROUND_FRAG,
        uniforms: { ...uni(), uPools: { value: pools }, uLamp: { value: 1 }, uOrigin: { value: new THREE.Vector3() }, uLobby: { value: new THREE.Vector4((LOBBY.x0 + LOBBY.x1) / 2, LOBBY.d + 1.2, 3.2, 0.12) }, tDiffuse: { value: null }, color: { value: new THREE.Color() }, textureMatrix: { value: new THREE.Matrix4() }, uRTexel: { value: new THREE.Vector2(1 / tw, 1 / th) }, uWet: { value: 1 } },
      } as never,
    });
    const ground = gm.material as THREE.ShaderMaterial;
    gm.rotation.x = -Math.PI / 2;
    G.add(gm);
    this.mats.push(ground);
    // the office block (curtain wall) and the hall behind it
    const facade = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FACADE_FRAG, uniforms: { ...uni(), uWindows: { value: 1 }, uGreen: { value: lin(SH.logGreen) } } });
    const office = new THREE.Mesh(new THREE.BoxGeometry(68, 7.4, 14), facade);
    office.position.set(0, 3.7, -7);
    G.add(office);
    this.mats.push(facade);
    const hallMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HALLBOX_FRAG, uniforms: uni() });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(130, 11, 74), hallMat);
    hall.position.set(-6, 5.5, -52);
    G.add(hall);
    this.mats.push(hallMat);
    // real light for the standard-material props (posts, canopy, plinth, chillers): sky and the low sun
    this.hemi = new THREE.HemisphereLight('#7f93b8', '#2a2018', 0);
    this.sun = new THREE.DirectionalLight('#ffb070', 0);
    // (sweep 7) aimed at the site (its target sat at the world's origin, 3 km away, so the light came from behind the
    // lens); its shadow map covers the car park and the facade
    const aim = new THREE.Vector3(2, 0, 14);
    this.sun.target.position.copy(aim);
    this.sun.position.copy(aim).addScaledVector(SUN_DIR, 90);
    this.sun.shadow.mapSize.set(SUN_SHADOW.map, SUN_SHADOW.map);
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = sc.bottom = -SUN_SHADOW.half;
    sc.right = sc.top = SUN_SHADOW.half;
    sc.near = 20;
    sc.far = 180;
    sc.updateProjectionMatrix(); // (the shadow pass never does: without it the map covered only its default ±5 m)
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2;
    G.add(this.hemi, this.sun, this.sun.target);
    // the shadows' catcher over the shader ground (it can't take the shadow map itself)
    this.catcher = new THREE.Mesh(new THREE.PlaneGeometry(130, 90), new THREE.ShadowMaterial({ color: SUN_SHADOW.tint, opacity: SUN_SHADOW.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.catcher.rotation.x = -Math.PI / 2;
    this.catcher.position.set(2, 0.006, 22);
    this.catcher.receiveShadow = true;
    G.add(this.catcher);
    // (sweep 7) the facade's real depth (fins, bands, coping), the entrance hall, the planted islands
    this.dress = new THREE.Group();
    this.dress.add(facadeDepth(cin), lobby(cin));
    for (const sp of ISLANDS) this.dress.add(island(cin, sp));
    G.add(this.dress);
    // rooftop chillers with red beacons
    this.beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(SH.standby).multiplyScalar(5), toneMapped: false });
    const chillerM = new THREE.MeshStandardMaterial({ color: '#1a1d21', roughness: 0.7 });
    chillerM.envMap = cin.envMap;
    chillerM.envMapIntensity = 0.02;
    for (let i = 0; i < 12; i++) {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 3), chillerM);
      ch.position.set(-60 + i * 10.5, 12.1, -36 - (i % 2) * 8);
      G.add(ch);
      if (i % 3 === 0) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), this.beaconMat);
        b.position.set(ch.position.x, 13.4, ch.position.z);
        G.add(b);
      }
    }
    // the monument sign: the mark and GALVANIC LABS, backlit
    const signTex = canvasTex(2048, 512, (c) => {
      c.fillStyle = '#000000';
      c.fillRect(0, 0, 2048, 512);
      drawGalvanicMark(c, 260, 256, 170, '#F2F4F6');
      const r = fitText(c, INTRO.sign, { x: 480, y: 90, w: 1500, h: 330 }, { id: 'sixteen/intro/sign', family: CF.display7, weight: 700, maxSize: 260, minSize: 80, align: 'left', valign: 'middle', maxLines: 1, tracking: 0.08, upper: true });
      c.fillStyle = '#F2F4F6';
      drawFitted(c, r);
    });
    this.signMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) });
    const plinthM = new THREE.MeshStandardMaterial({ color: '#15181b', roughness: 0.8 });
    plinthM.envMap = cin.envMap;
    plinthM.envMapIntensity = 0.02;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.8, 0.6), plinthM);
    plinth.position.set(5, 0.9, SIGN_Z);
    plinth.castShadow = plinth.receiveShadow = true;
    plinth.rotation.y = -0.9;
    G.add(plinth);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.5), this.signMat);
    sign.position.set(0, 0.05, 0.31);
    const signBack = sign.clone();
    signBack.position.set(0, 0.05, -0.31);
    signBack.rotation.y = Math.PI;
    plinth.add(sign, signBack);
    // lamp posts
    this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.6, 0.8), toneMapped: false });
    const poleM = new THREE.MeshStandardMaterial({ color: '#202326', roughness: 0.6, metalness: 0.4 });
    poleM.envMap = cin.envMap;
    poleM.envMapIntensity = 0.04;
    for (const p of poles) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 8, 8), poleM);
      pole.position.set(p.x, 4, p.z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.25), poleM);
      arm.position.set(p.x + 0.5, 8, p.z);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.32), this.lampMat);
      head.position.set(p.x + 0.85, 7.92, p.z);
      pole.castShadow = arm.castShadow = true;
      G.add(pole, arm, head);
    }
    // three cars parked by the entrance: the first engineers are back in the morning (hidden at night)
    this.cars = new THREE.Group();
    // (sweep 7) sculpted saloons nose-in in the first row west of the entrance (they were rounded boxes standing in the
    // aisle), each with a soft contact shadow under it (the sun's shadow map throws the long one)
    for (let i = 0; i < PARKED.length; i++) {
      const p = PARKED[i];
      const c = car(cin, p.paint, p.metal);
      const ao = new THREE.Mesh(new THREE.PlaneGeometry(2.3, CAR_SHADOW.len), new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: this.carShadowTex(), transparent: true, opacity: CAR_SHADOW.dark, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      ao.rotation.x = -Math.PI / 2;
      ao.position.y = 0.012;
      c.add(ao);
      c.position.set(p.x, 0, p.z);
      c.rotation.y = p.yaw;
      this.cars.add(c);
    }
    G.add(this.cars);
    // a tree line behind the site (silhouettes)
    const treeM = new THREE.MeshBasicMaterial({ color: '#030405' });
    for (let i = 0; i < 70; i++) {
      const h = 7 + ((i * 37) % 11);
      const tr = new THREE.Mesh(new THREE.ConeGeometry(2.2 + (i % 3), h, 7), treeM);
      tr.position.set(-140 + i * 4.2, h / 2, -100 - ((i * 13) % 17));
      G.add(tr);
    }
    // the cars: lamps along the exit road, baked as light trails (white heads, red tails)
    const cars: Car[] = [];
    for (let i = 0; i < 14; i++) {
      const bayX = -24 + ((i * 7) % 12) * 4.1;
      const bayZ = i % 2 ? 9 : 22;
      const pts = [
        new THREE.Vector3(bayX, 0, bayZ),
        new THREE.Vector3(bayX + 1.5, 0, bayZ + 1.3),
        new THREE.Vector3(bayX + 8, 0, bayZ + 1.6 + (i % 3) * 0.25),
        new THREE.Vector3(15, 0, 15 + (i % 2) * 0.6),
        new THREE.Vector3(22, 0, 21),
        new THREE.Vector3(27.5, 0, 33),
        new THREE.Vector3(30 + (i % 3) * 0.5, 0, 52),
        new THREE.Vector3(29, 0, 85),
        new THREE.Vector3(22, 0, 140),
      ];
      cars.push({ t0: i * 0.55, dur: 3.4 + (i % 4) * 0.35, path: new THREE.CatmullRomCurve3(pts, false, 'centripetal') });
    }
    this.trails = new Trails({ count: cars.length * 4, segments: 160, samples: 512 });
    const tmpF = new THREE.Vector3();
    const tmpT = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    cars.forEach((car) => {
      const lamp = (side: number, kind: 'head' | 'tail') => (t: number, out: THREE.Vector3) => {
        const u = Math.min(Math.max((t - car.t0) / car.dur, 0), 1);
        const e = u * u * (3 - 2 * u) * 0.25 + u * 0.75;
        car.path.getPointAt(Math.min(e, 1), tmpF);
        car.path.getTangentAt(Math.min(e, 0.999), tmpT);
        const right = tmpT.clone().cross(up).normalize();
        out.copy(tmpF).addScaledVector(right, kind === 'head' ? LAMPS.head[side] : LAMPS.tail[side]).addScaledVector(tmpT, kind === 'head' ? LAMPS.headZ : LAMPS.tailZ);
        out.y = kind === 'head' ? LAMPS.headY : LAMPS.tailY;
        return u > 0 && u < 1 ? 1 : 0;
      };
      // the window spans the car's whole drive (the trail keeps everything since it set off)
      for (const side of [0, 1]) {
        this.trails.add(lamp(side, 'head'), { t0: car.t0, t1: car.t0 + car.dur, keep: true, color: '#FFE8C8', core: '#FFFFFF', width: 0.09, intensity: 2.2, speedRef: 0 });
        this.trails.add(lamp(side, 'tail'), { t0: car.t0, t1: car.t0 + car.dur, keep: true, color: '#FF2A14', core: '#FF9A80', width: 0.07, intensity: 1.6, speedRef: 0 });
      }
    });
    this.trails.build();
    this.trails.mesh.renderOrder = 10;
    G.add(this.trails.mesh);
  }

  /**
   * dawn 0 night .. 1 morning; cars.t = the exposure's own clock (seconds since the first car set off; the
   * trails keep everything since each car left); windows 0..1 the lit offices; sign 0..1 the sign's light.
   */
  private shadowTex?: THREE.CanvasTexture;
  /** a car's contact shadow: a soft rounded footprint, densest between the wheels */
  private carShadowTex() {
    if (this.shadowTex) return this.shadowTex;
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 256;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#000';
    c.fillRect(0, 0, 128, 256);
    c.filter = 'blur(10px)';
    c.fillStyle = '#fff';
    c.beginPath();
    c.roundRect(22, 26, 84, 204, 30);
    c.fill();
    c.filter = 'blur(4px)';
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (const [x, y] of [[30, 54], [98, 54], [30, 202], [98, 202]]) {
      c.beginPath();
      c.ellipse(x, y, 9, 18, 0, 0, Math.PI * 2);
      c.fill();
    }
    this.shadowTex = new THREE.CanvasTexture(cv);
    return this.shadowTex;
  }
  update(o: { dawn?: number; carsT?: number; windows?: number; sign?: number; pxH?: number }) {
    const d = o.dawn ?? 0;
    for (const m of this.mats) m.uniforms.uDawn.value = d;
    this.mist.uniforms.uDawn.value = d;
    this.hemi.intensity = 1.2 * d;
    this.cars.visible = d > 0.2;
    this.sun.intensity = SUN_POWER * d;
    this.sun.castShadow = d > 0.05;
    this.catcher.visible = d > 0.05;
    // the props' reflections of the (studio) environment fade with the light at night
    if (!this.envBase.size)
      this.group.traverse((m) => {
        const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial && !this.envBase.has(mat)) this.envBase.set(mat, mat.envMapIntensity);
      });
    const envK = Math.min(1, 0.06 + d * 2);
    for (const [mat, base] of this.envBase) mat.envMapIntensity = base * envK;
    const lob = this.mats.find((m) => m.uniforms.uLobby);
    if (lob) lob.uniforms.uLobby.value.w = 0.05 + 0.25 * (1 - d);
    const fac = this.mats.find((m) => m.uniforms.uWindows);
    if (fac) fac.uniforms.uWindows.value = o.windows ?? 1;
    const gm = this.mats.find((m) => m.uniforms.uLamp);
    // the lamps' photocells switch them off as the sky brightens
    const lampOn = Math.max(0, 1 - d * 2.2);
    if (gm) {
      gm.uniforms.uLamp.value = lampOn;
      gm.uniforms.uOrigin.value.copy(this.group.position);
    }
    this.lampMat.color.setRGB(2.5 * lampOn + 0.05, 1.6 * lampOn + 0.05, 0.8 * lampOn + 0.05);
    this.signMat.color.setScalar(2.2 * (o.sign ?? 1) * (1 - 0.6 * d));
    this.beaconMat.color.copy(lin(SH.standby)).multiplyScalar(5 * (1 - 0.7 * d));
    this.trails.mesh.visible = (o.carsT ?? -1) >= 0;
    this.trails.update(o.carsT ?? 0, { exposure: 999, tailFade: 0, gain: 1 - d }, o.pxH);
  }
}

function std2(cin: Cinema, color: string, rough: number, metal: number, env = 0.5) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  m.envMap = cin.envMap;
  m.envMapIntensity = env;
  return m;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
