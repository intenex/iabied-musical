import * as THREE from 'three';
import { LID, type CharId } from './rig.ts';

/**
 * DESIGNER TOY · THE EYES (anim-r3): the eyeball's shader, and the lash and brow materials. face.ts builds an eye from
 * these and poses it; sculpt-face.ts owns the lids', lashes' and brows' geometry.
 *
 * ── THE EYEBALL (eyeMaterial) ────────────────────────────────────────────
 * One sphere, shaded in the ball's own space (+z the gaze):
 *   the white     warm, never pure; darker and warmer toward the lids and the corners (the socket's shade), SCLERA
 *   the cornea    the cap inside `irisA`: the lens looks through it at an iris set back behind it (the view ray bent at
 *                 the surface and met with a shallow bowl, IRIS.depth / bowl), so the iris has depth and parallax, and
 *                 the pupil sits in the middle of the limbus from any side, not painted on the dome's top
 *   the iris      radial fibres, a lighter ring round a large soft pupil, a dark limbal ring, and the light the cornea
 *                 gathers onto the side away from the key (the caustic crescent), IRIS
 *   the lids      the upper lid's soft shadow on the ball, the lower lid's wet line, a little occlusion in the corners:
 *                 from the lids' own angles, roll and crescent bend (face.ts hands them over each pose), LIDS_ON_BALL
 *   catchlights   one crisp key highlight that always sits on the cornea, on the key's side of the pupil and clear of the
 *                 lids, a soft low fill reflection on the other side, the screens' blue one, a broad wet sheen, CATCH
 * The lights come from look.ts each frame (EyeLights, view space): the scene's key (the pendant, the moon), the window's
 * fill, a screen's glow; `catch1` is where the key's reflection is wanted.
 *
 * `&toyoff=eyeball` draws the round-4 painted eye instead (eyeMaterialFlat), for A/B.
 * `&toyeye=<json>` overrides any of EYE's numbers for a page (look-dev), e.g. &toyeye={"IRIS":{"depth":0.1}}
 */

export interface EyeLights {
  /** view-space directions toward each light and their colours (linear, pre-multiplied by intensity) */
  key: { dir: THREE.Vector3; col: THREE.Color };
  fill: { dir: THREE.Vector3; col: THREE.Color };
  blue: { dir: THREE.Vector3; col: THREE.Color };
  amb: THREE.Color;
  /** catchlights: view-space reflection directions and their brightness */
  catch1: THREE.Vector3;
  catch2: THREE.Vector3;
  catchBlue: THREE.Vector3;
  catchBlueAmt: number;
}

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const OFF = new Set((Q.get('toyoff') ?? '').split(',').filter(Boolean));

/** every number of the eye's look (the shader reads them as uniforms once, at build) */
export const EYE = {
  /** the painted eye of the rounds before (off: the new ball) */
  flat: OFF.has('eyeball'),
  SCLERA: {
    /** the white, lit (linear): warm, a little under paper white */
    col: [0.6, 0.53, 0.46] as [number, number, number],
    /** what it goes toward in the lids' and the corners' shade (× the white): the skin's warm bounce, never grey */
    shade: [0.6, 0.44, 0.37] as [number, number, number],
    /** how much darker the white is toward the ball's edge as the lens sees it (the form's own turn) */
    edge: 0.16,
    /** the corners: the white darkens from `corner[0]` to `[1]` rad of azimuth round the socket (inner, then outer), by `cornerK` */
    cornerIn: [0.3, 0.75] as [number, number],
    cornerOut: [0.42, 0.95] as [number, number],
    cornerK: 0.3,
    /** the soft pink toward the inner corner (× the shade) */
    pink: 0.1,
    /** under an almond opening in the lids' skin (the new heads): the fold's shade on the ball, `foldDark` at the opening's
     *  edge, gone `foldSoft` rad inside it */
    foldDark: 0.5,
    foldSoft: 0.34,
    /** the white's level never passes `cap` (linear luminance): a warm light grey-cream in the socket's shade, under the lit
     *  cheek's highlight in any light, never bright enough to bloom (the director at 1812d238: the whites glowed) */
    cap: 0.42,
  },
  IRIS: {
    /** the iris sits this far behind the limbus's plane (× the ball's radius), and its bowl is this deep at the pupil */
    depth: 0.035,
    bowl: 0.07,
    /** the cornea's index (the view ray's bend at the surface) */
    ior: 1.34,
    /** the pupil's radius × the spec's pupilA / irisA, and its soft edge (of the iris's radius) */
    pupil: 1.08,
    pupilSoft: 0.035,
    /** the ring round the pupil: its colour × the iris's, from the pupil out to `innerR` of the iris's radius */
    inner: [1.3, 1.12, 0.92] as [number, number, number],
    innerR: 0.62,
    /** the mid iris × `mid`, the limbal ring × `limbal` from `limbalR` of the radius out, its dark reaching `limbalOut` × irisA past the limbus onto the white */
    mid: 1.0,
    limbal: 0.3,
    limbalR: 0.7,
    limbalOut: 0.12,
    /** the fibres: their contrast, how many round the iris (two layers), the collarette's lift at `collarR` */
    fibre: 0.18,
    fibreN: [46, 104] as [number, number],
    collar: 0.07,
    collarR: 0.5,
    /** the caustic crescent on the side away from the key: its strength (× the key), where it sits (of the radius), the bowl's own share */
    caustic: 0.55,
    causticR: [0.42, 0.9] as [number, number],
    bowlLit: 0.35,
    /** the iris's own level under the lights (it sits behind the cornea, in the lids' shade) */
    lit: 1.0,
  },
  LIDS_ON_BALL: {
    /** the upper lid's shadow: full `dark` at the edge, gone `soft` rad under it (wider by `keyUp` × how far over the eye the key stands) */
    dark: 0.5,
    soft: 0.42,
    keyUp: 0.22,
    /** the contact line right under the lid's edge (the lash line's own shade): `contact` darker within `contactW` rad */
    contact: 0.2,
    contactW: 0.07,
    /** the lower lid's occlusion: `lowDark` at its edge, gone `lowSoft` rad over it */
    lowDark: 0.9,
    lowSoft: 0.16,
    /** the wet line along the lower lid: `wet` × the key, `wetW` rad wide, sitting `wetAt` rad over the lid's edge */
    wet: 0.16,
    wetW: 0.03,
    wetAt: 0.03,
  },
  CATCH: {
    /** the key highlight's level (linear; 1.6 before the lens went wide open on faces: out of focus it spread into a pale
     *  disc over the whole iris, the director at 9f33c618) */
    level: 1.7,
    /** the key highlight: its radius (× irisA: a seventh of the iris, whatever the ball's size), its edge's softness (of the radius), its glow */
    r: 0.2,
    edge: 0.16,
    glow: 0.07,
    /** it stays within `max` × irisA of the gaze and at least `min` × irisA off it (toward the key), `lid` rad clear of the lids */
    max: 0.6,
    min: 0.44,
    lid: 0.025,
    /** the most the lids may push it (rad): past that they cover it */
    push: 0.3,
    /** the fill reflection: `fill` × the key highlight's level, `fillR` × irisA wide (and `fillWide` × that across), at `fillAt` × irisA, low on the other side */
    fill: 0.11,
    fillR: 0.14,
    fillWide: 1.7,
    fillAt: 0.52,
    /** the broad wet sheen over the whole ball (× the key) and its tightness */
    sheen: 0.03,
    sheenPow: 40,
    /** the rim of sky the wet white picks up at grazing angles (× the fill) */
    fresnel: 0.06,
  },
};
{
  // (look-dev only, and guarded: a URL may change the numbers EYE already has, nothing else. Only EYE's own groups, only
  // their own fields, only a value of the field's own type (a finite number, or numbers in a list of the same length);
  // never a prototype's key; a malformed override is ignored)
  const q = Q.get('toyeye');
  if (q) {
    try {
      const own = (t: object, k: string) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && Object.prototype.hasOwnProperty.call(t, k);
      const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
      const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
      const o: unknown = JSON.parse(q);
      const E = EYE as unknown as Record<string, unknown>;
      if (plain(o))
        for (const k of Object.keys(o)) {
          if (!own(E, k)) continue;
          const tgt = E[k], src = o[k];
          if (!plain(tgt) || !plain(src)) continue;
          for (const f of Object.keys(src)) {
            if (!own(tgt, f) || !own(src, f)) continue;
            const cur = tgt[f], nv = src[f];
            if (typeof cur === 'number' && num(nv)) tgt[f] = nv;
            else if (Array.isArray(cur) && Array.isArray(nv) && nv.length === cur.length && nv.every(num)) for (let i = 0; i < cur.length; i++) cur[i] = nv[i];
          }
        }
    } catch {
      // (ignored)
    }
  }
}

/**
 * each character's iris (sRGB): June's a warm dark brown, Felix's a brown a little lighter (the reference's closes,
 * ref_073 and ref_017); Ada her father's, Okafor's darker. `pupil` scales IRIS.pupil; `size` scales the iris and the pupil
 * (× rig.ts FACE irisA, pupilA): a slightly larger iris on the new heads, so the eyes read warm and big and the lids' rest
 * sits over its top fifth.
 */
export const EYE_IRIS: Record<CharId, { iris: number; pupil?: number; size?: number }> = {
  june: { iris: 0x44260f, size: 1.15 },
  felix: { iris: 0x4f2d15, size: 1.13 },
  ada: { iris: 0x4c2b13, size: 1.14 }, // r3:cast (on the new head: June's size, a warm brown between June's and her father's; was 0x5a341e)
  okafor: { iris: 0x3f2616, size: 1.13 }, // r3:cast (on the new head, as Felix's size; a touch warmer than 0x3a2214 so the eyes read kind, not black)
};

const v3 = (a: [number, number, number]) => new THREE.Vector3(a[0], a[1], a[2]);

/**
 * THE SLIT (EYE_SLIT, r3:eyes2): between lids nearly shut the ball is in the lashes' shade. Where the opening (the upper
 * lid's edge to the lower's, rad, at that point of the ball) is under `from` the ball is × `dark` and takes no highlight
 * (the wet line, the catchlights, a screen's, the sheen); whole from `to` up. A lowered or blinking lid's line is then
 * dark in every light: lit, the sliver of ball under it was a pale, almost white line (the wet line and a catchlight in
 * the slit, 10 at 66 by the laptop's glow, 15 at 42, 07 at 18). An open eye is 0.6 rad, a half-lowered lid 0.3: untouched.
 * `&toyoff=eyeslit` off
 */
export const EYE_SLIT = { on: !OFF.has('eyeslit'), from: 0.1, to: 0.28, dark: 0.1 };

/** the opening in the lids' skin round an eye (sculpt-face.ts HEAD2.eye: an almond in the socket's frame; rad) */
export interface EyeOpening {
  up: number;
  down: number;
  in: number;
  out: number;
  tilt: number;
  n: number;
}
export function eyeMaterial(iris: number, irisA: number, pupilA: number, id?: CharId, open?: EyeOpening | null) {
  if (EYE.flat) return eyeMaterialFlat(iris, irisA, pupilA);
  const look = id ? EYE_IRIS[id] : null;
  irisA *= look?.size ?? 1;
  const S = EYE.SCLERA, I = EYE.IRIS, L = EYE.LIDS_ON_BALL, C = EYE.CATCH;
  const uniforms = {
    uIris: { value: new THREE.Color(look?.iris ?? iris) },
    uIrisA: { value: irisA },
    uPupilA: { value: pupilA * (look?.size ?? 1) * I.pupil * (look?.pupil ?? 1) },
    uGaze: { value: new THREE.Matrix3() },
    /** the lids' edges (rad over the socket's axis), the upper lid's roll, and the crescent's bend (upper, lower) */
    uLidU: { value: 0.4 },
    uLidD: { value: -0.6 },
    uLidRoll: { value: 0 },
    uLidBend: { value: new THREE.Vector2(0, 0) },
    uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
    uKeyCol: { value: new THREE.Color(1, 1, 1) },
    uFillDir: { value: new THREE.Vector3(0, 0, 1) },
    uFillCol: { value: new THREE.Color(0.2, 0.2, 0.3) },
    uBlueDir: { value: new THREE.Vector3(0, -1, 0) },
    uBlueCol: { value: new THREE.Color(0, 0, 0) },
    uAmb: { value: new THREE.Color(0.05, 0.05, 0.06) },
    uCatch1: { value: new THREE.Vector3(-0.3, 0.4, 1).normalize() },
    uCatch2: { value: new THREE.Vector3(0.35, -0.2, 1).normalize() },
    uCatchB: { value: new THREE.Vector3(0, -0.4, 1).normalize() },
    uCatchBAmt: { value: 0 },
    uCatchI: { value: C.level },
    // the look's numbers (EYE)
    uWhite: { value: v3(S.col) },
    uShade: { value: v3(S.shade) },
    uScl: { value: new THREE.Vector4(S.edge, S.cornerK, S.pink, 0) },
    uCorner: { value: new THREE.Vector4(S.cornerIn[0], S.cornerIn[1], S.cornerOut[0], S.cornerOut[1]) },
    uIrisGeo: { value: new THREE.Vector4(I.depth, I.bowl, 1 / I.ior, I.pupilSoft) },
    uIrisInner: { value: v3(I.inner) },
    uIrisTone: { value: new THREE.Vector4(I.innerR, I.limbal, I.limbalR, I.limbalOut * irisA) },
    uIrisFib: { value: new THREE.Vector4(I.fibre, I.fibreN[0], I.fibreN[1], I.collar) },
    uIrisLit: { value: new THREE.Vector4(I.caustic, I.causticR[0], I.causticR[1], I.bowlLit) },
    uIrisLvl: { value: new THREE.Vector3(I.lit, I.collarR, I.mid) },
    uLidSh: { value: new THREE.Vector4(L.dark, L.soft, L.keyUp, L.contact) },
    uLidLo: { value: new THREE.Vector4(L.contactW, L.lowDark, L.lowSoft, 0) },
    uWet: { value: new THREE.Vector3(L.wet, L.wetW, L.wetAt) },
    uSlit: { value: new THREE.Vector3(EYE_SLIT.on ? EYE_SLIT.from : -2, EYE_SLIT.on ? EYE_SLIT.to : -1, EYE_SLIT.dark) },
    uCatchGeo: { value: new THREE.Vector4(C.r * irisA, C.edge, C.glow, C.push) },
    uCatchLim: { value: new THREE.Vector3(C.max, C.min, C.lid) },
    uCatchFill: { value: new THREE.Vector4(C.fill, C.fillR * irisA, C.fillWide, C.fillAt) },
    uSheen: { value: new THREE.Vector3(C.sheen, C.sheenPow, C.fresnel) },
    // the opening in the lids' skin (an almond: up, down, in, out; tilt, power, on, the fold's shade's reach)
    uOpenA: { value: new THREE.Vector4(open?.up ?? 1, open?.down ?? 1, open?.in ?? 1, open?.out ?? 1) },
    uOpenB: { value: new THREE.Vector4(open?.tilt ?? 0, open?.n ?? 2, open ? 1 : 0, S.foldSoft) },
    uOpenC: { value: new THREE.Vector2(S.foldDark, S.cap) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform mat3 uGaze;
      uniform vec3 uKeyDir; uniform vec3 uFillDir; uniform vec3 uBlueDir; uniform vec3 uCatch1; uniform vec3 uCatchB;
      uniform float uIrisA; uniform float uLidU; uniform float uLidD; uniform vec4 uCatchGeo; uniform vec3 uCatchLim;
      varying vec3 vP;
      // the lens and the lights in the ball's own space (the same at every vertex)
      varying vec3 vCam; varying vec3 vKey; varying vec3 vFill; varying vec3 vBlue; varying vec3 vHi; varying vec3 vHiB;
      void main() {
        vP = position;
        mat4 imv = inverse(modelViewMatrix);
        mat3 v2o = mat3(imv);
        vCam = imv[3].xyz;
        vKey = normalize(v2o * uKeyDir);
        vFill = normalize(v2o * uFillDir);
        vBlue = normalize(v2o * uBlueDir);
        vec3 Vc = normalize(vCam);
        // the key highlight: where the ball's normal sends catch1 to the lens, brought onto the cornea (within max × irisA
        // of the gaze, at least min × irisA off it) and clear of the lids
        vec3 H = normalize(Vc + normalize(v2o * uCatch1));
        float a = acos(clamp(H.z, -1.0, 1.0));
        vec2 dir = length(H.xy) > 1e-4 ? normalize(H.xy) : normalize(vec2(-0.5, 0.8));
        a = clamp(a, uCatchLim.y * uIrisA, uCatchLim.x * uIrisA);
        H = vec3(dir * sin(a), cos(a));
        vec3 Hs = uGaze * H;
        float e = atan(Hs.y, Hs.z);
        float e2 = clamp(e, uLidD + uCatchLim.z + uCatchGeo.x, max(uLidU - uCatchLim.z - uCatchGeo.x, uLidD + uCatchLim.z + uCatchGeo.x));
        e2 = clamp(e2, e - uCatchGeo.w, e + uCatchGeo.w);
        float c = length(Hs.yz);
        Hs = vec3(Hs.x, sin(e2) * c, cos(e2) * c);
        vHi = transpose(uGaze) * Hs;
        vHiB = normalize(Vc + normalize(v2o * uCatchB));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uIris; uniform float uIrisA; uniform float uPupilA; uniform mat3 uGaze;
      uniform float uLidU; uniform float uLidD; uniform float uLidRoll; uniform vec2 uLidBend;
      uniform vec3 uKeyCol; uniform vec3 uFillCol; uniform vec3 uBlueCol; uniform vec3 uAmb;
      uniform float uCatchBAmt; uniform float uCatchI;
      uniform vec3 uWhite; uniform vec3 uShade; uniform vec4 uScl; uniform vec4 uCorner;
      uniform vec4 uIrisGeo; uniform vec3 uIrisInner; uniform vec4 uIrisTone; uniform vec4 uIrisFib; uniform vec4 uIrisLit; uniform vec3 uIrisLvl;
      uniform vec4 uLidSh; uniform vec4 uLidLo; uniform vec3 uWet; uniform vec3 uSlit;
      uniform vec4 uCatchGeo; uniform vec4 uCatchFill; uniform vec3 uSheen;
      uniform vec4 uOpenA; uniform vec4 uOpenB; uniform vec2 uOpenC;
      varying vec3 vP;
      varying vec3 vCam; varying vec3 vKey; varying vec3 vFill; varying vec3 vBlue; varying vec3 vHi; varying vec3 vHiB;

      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      // value noise round the iris (n cells round, wrapping) and along its radius
      float fib(float phi, float v, float n) {
        vec2 q = vec2((phi / 6.2831853 + 0.5) * n, v);
        vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        float x0 = mod(i.x, n), x1 = mod(i.x + 1.0, n);
        return mix(mix(h21(vec2(x0, i.y)), h21(vec2(x1, i.y)), f.x), mix(h21(vec2(x0, i.y + 1.0)), h21(vec2(x1, i.y + 1.0)), f.x), f.y);
      }
      // a socket-space direction in a lid's rest frame: the lid turned e about x, rolled about z
      vec3 lidLocal(vec3 s, float e, float roll) {
        float c = cos(e), sn = sin(e);
        vec3 p = vec3(s.x, s.y * c - s.z * sn, s.y * sn + s.z * c);
        float cr = cos(roll), sr = sin(roll);
        return vec3(p.x * cr + p.y * sr, -p.x * sr + p.y * cr, p.z);
      }
      void main() {
        float R = length(vP);
        vec3 n = vP / R;
        vec3 V = normalize(vCam - vP);
        float ang = acos(clamp(n.z, -1.0, 1.0));
        float aw = max(fwidth(ang), 1e-4);
        float NV = max(dot(n, V), 0.0);

        // ---- the lids on the ball (socket space): how far under the upper lid's edge, over the lower's (rad)
        vec3 s = normalize(uGaze * n);
        vec3 pu = lidLocal(s, uLidU, uLidRoll), pd = lidLocal(s, uLidD, 0.0);
        float qx = min(1.0, (1.047 * s.x) * (1.047 * s.x));
        float dU = -(atan(pu.y, pu.z) + uLidBend.x * qx);
        float dD = atan(pd.y, pd.z) + uLidBend.y * qx;
        vec3 keyS = uGaze * vKey;
        float soft = uLidSh.y + uLidSh.z * clamp(keyS.y, 0.0, 1.0);
        float lidSh = mix(uLidSh.x, 1.0, smoothstep(0.0, soft, dU));
        lidSh *= mix(1.0 - uLidSh.w, 1.0, smoothstep(0.0, uLidLo.x, dU));
        float lowSh = mix(uLidLo.y, 1.0, smoothstep(0.0, uLidLo.z, dD));
        // the corners: the opening's ends, where the ball goes back into the socket
        float az = atan(s.x, s.z);
        float corner = az < 0.0 ? smoothstep(uCorner.x, uCorner.y, -az) : smoothstep(uCorner.z, uCorner.w, az);
        float shade = lidSh * lowSh;
        if (uOpenB.z > 0.5) {
          // an almond opening in the lids' skin: the ball goes into shade toward the fold all round it, most in the corners
          float omid = (uOpenA.w - uOpenA.z) * 0.5, ohalf = (uOpenA.w + uOpenA.z) * 0.5;
          float ot = abs((az - omid) / ohalf);
          float oP = ot < 1.0 ? pow(1.0 - pow(ot, uOpenB.y), 1.0 / uOpenB.y) : 0.0;
          float ov = asin(clamp(s.y, -1.0, 1.0)) - uOpenB.x * az;
          float dOpen = min(uOpenA.x * oP - ov, ov + uOpenA.y * oP);
          corner = smoothstep(0.55, 1.0, ot);
          shade *= mix(uOpenC.x, 1.0, smoothstep(0.0, uOpenB.w, dOpen)) * (1.0 - uScl.y * corner);
        } else {
          shade *= 1.0 - uScl.y * corner;
        }

        // ---- the white
        vec3 white = uWhite * (1.0 - uScl.x * smoothstep(0.75, 0.15, NV));
        white = mix(white, white * vec3(1.0, 0.86, 0.84), uScl.z * 4.0 * smoothstep(0.2, 0.9, -az));

        // ---- the iris, behind the cornea: the view ray bent at the surface and met with a shallow bowl
        float rl = R * sin(uIrisA), z0 = R * cos(uIrisA);
        vec3 T = refract(-V, n, uIrisGeo.z);
        T.z = min(T.z, -0.2);
        vec2 ip = (vP + T * ((z0 - uIrisGeo.x * R - vP.z) / T.z)).xy / rl;
        for (int k = 0; k < 2; k++) {
          float rr = min(dot(ip, ip), 1.0);
          float zi = z0 - (uIrisGeo.x + uIrisGeo.y * (1.0 - rr)) * R;
          ip = (vP + T * ((zi - vP.z) / T.z)).xy / rl;
        }
        float rho = length(ip);
        float phi = atan(ip.y, ip.x);
        float dw = max(fwidth(rho), 1e-4);
        // (fine detail fades as the iris gets small on screen: no shimmer in a wide)
        float fine = 1.0 - smoothstep(0.02, 0.09, dw);
        float pr = uPupilA / uIrisA;
        float w1 = fib(phi + 0.1 * sin(rho * 7.0), rho * 1.6, uIrisFib.y);
        float w2 = fib(phi - 0.05 * sin(rho * 11.0 + 1.7), rho * 2.4 + 5.3, uIrisFib.z);
        float fibres = (w1 * 0.6 + w2 * 0.4 - 0.5) * 2.0;
        // the ring round the pupil lighter and warmer, the outer iris the iris's own colour, the limbal ring dark
        vec3 ic = uIris * mix(uIrisInner, vec3(uIrisLvl.z), smoothstep(pr, uIrisTone.x, rho));
        ic *= 1.0 + uIrisFib.x * fibres * fine * smoothstep(pr - 0.02, pr + 0.14, rho);
        // the collarette: a soft wavy ring a little out from the pupil
        float cr = uIrisLvl.y + 0.035 * (w1 - 0.5);
        ic *= 1.0 + uIrisFib.w * fine * exp(-((rho - cr) * (rho - cr)) / 0.004);
        ic = mix(ic, uIris * uIrisTone.y, smoothstep(uIrisTone.z, 1.0, rho));
        // the iris's light: the room's, the bowl's far wall catching the key, and the cornea's gathered light opposite it
        vec3 Li = uAmb + uKeyCol * (0.3 + 0.7 * clamp(vKey.z, 0.0, 1.0)) + uFillCol * (0.5 + 0.5 * clamp(vFill.z, 0.0, 1.0)) + uBlueCol * (0.4 + 0.6 * clamp(vBlue.z, 0.0, 1.0));
        // (a brown iris stays brown: its light keeps its level and loses most of its hue, so a cool fill never greys it)
        Li = mix(vec3(dot(Li, vec3(0.3, 0.5, 0.2))) * vec3(1.06, 1.0, 0.9), Li, 0.35);
        vec2 hd = length(vHi.xy) > 1e-4 ? normalize(vHi.xy) : vec2(0.0, 1.0);
        float away = dot(rho > 1e-4 ? ip / rho : vec2(0.0), -hd);
        float bowl = 1.0 + uIrisLit.w * away * smoothstep(0.0, 0.6, rho);
        float caus = pow(clamp(away, 0.0, 1.0), 1.6) * smoothstep(uIrisLit.y - 0.2, uIrisLit.y + 0.15, rho) * (1.0 - smoothstep(uIrisLit.z - 0.12, uIrisLit.z + 0.08, rho));
        vec3 irisCol = ic * uIrisLvl.x * (Li * bowl + uKeyCol * uIrisLit.x * caus);
        // the pupil: large, soft-edged, not quite black
        irisCol = mix(irisCol, vec3(0.006, 0.005, 0.005) * (Li + 0.3), 1.0 - smoothstep(pr - uIrisGeo.w, pr + uIrisGeo.w + dw, rho));

        // ---- the white's light: wrapped round the ball, the lids' and the corners' warm shade
        vec3 Lw = uAmb;
        Lw += uKeyCol * clamp(dot(n, vKey) * 0.5 + 0.5, 0.0, 1.0);
        Lw += uFillCol * clamp(dot(n, vFill) * 0.5 + 0.5, 0.0, 1.0);
        Lw += uBlueCol * clamp(dot(n, vBlue) * 0.6 + 0.4, 0.0, 1.0);
        // (the white stays warm: its light keeps its level and loses half its hue, so a cool fill never turns it lavender)
        Lw = mix(vec3(dot(Lw, vec3(0.3, 0.5, 0.2))) * vec3(1.05, 1.0, 0.93), Lw, 0.5);
        vec3 scl = white * Lw * mix(uShade, vec3(1.0), shade);
        // (SCLERA.cap: the white never brighter than a light cream, whatever the eye's lights add up to)
        scl *= min(1.0, uOpenC.y / max(dot(scl, vec3(0.3, 0.5, 0.2)), 1e-3));
        // the limbus: the iris's dark ring feathers onto the white
        float limb = smoothstep(uIrisA + uIrisTone.w + aw, uIrisA - aw, ang);
        scl = mix(scl, scl * mix(vec3(1.0), uIris * 3.0, 0.75), limb * 0.85);
        float irisM = 1.0 - smoothstep(uIrisA - aw - 0.012, uIrisA + aw + 0.012, ang);
        vec3 col = mix(scl, irisCol * mix(0.72, 1.0, shade), irisM);

        // ---- a slit (EYE_SLIT): between lids nearly shut the ball is in the lashes' shade and takes no highlight
        float slit = smoothstep(uSlit.x, uSlit.y, dU + dD);
        col *= mix(uSlit.z, 1.0, slit);

        // ---- the wet line along the lower lid (the tear's meniscus catches the key)
        float wetBand = exp(-((dD - uWet.z) * (dD - uWet.z)) / (uWet.y * uWet.y));
        vec3 up = transpose(uGaze) * vec3(0.0, 1.0, 0.0);
        vec3 nm = normalize(n + up * 0.7);
        float wetSpec = 0.25 + 0.75 * pow(max(dot(reflect(-V, nm), vKey), 0.0), 3.0);
        col += uKeyCol * uWet.x * wetBand * wetSpec * (1.0 - corner) * smoothstep(0.0, 0.25, dU) * slit;

        // ---- the catchlights
        float lit = smoothstep(0.0, 0.06, dU) * smoothstep(-0.01, 0.03, dD) * slit;
        // the key's: crisp, round, on the cornea
        float dh = acos(clamp(dot(n, normalize(vHi)), -1.0, 1.0));
        float hw = max(fwidth(dh), uCatchGeo.x * uCatchGeo.y);
        float k1 = 1.0 - smoothstep(uCatchGeo.x - hw, uCatchGeo.x + hw, dh);
        k1 += uCatchGeo.z * exp(-(dh * dh) / (uCatchGeo.x * uCatchGeo.x * 1.6));
        // the fill's: soft, low, on the other side of the pupil
        vec3 Hf = normalize(vec3(-hd * vec2(1.0, 0.75) - vec2(0.0, 0.45), 0.0));
        float af = uCatchFill.w * uIrisA;
        Hf = vec3(Hf.xy * sin(af), cos(af));
        vec3 df = n - Hf;
        vec2 d2 = vec2(dot(df, normalize(cross(vec3(0.0, 1.0, 0.0), Hf))) / uCatchFill.z, df.y);
        float k2 = exp(-dot(d2, d2) / (uCatchFill.y * uCatchFill.y));
        vec3 fillC = uFillCol + uBlueCol + uKeyCol * 0.25;
        fillC = fillC / max(max(fillC.r, max(fillC.g, fillC.b)), 1e-3);
        fillC = mix(fillC, vec3(1.0, 0.95, 0.88), 0.7);
        // a screen's
        float db = acos(clamp(dot(n, normalize(vHiB)), -1.0, 1.0));
        float kb = 1.0 - smoothstep(0.05, 0.075, db);
        col += (k1 * vec3(1.0, 0.94, 0.86) + k2 * uCatchFill.x * fillC) * uCatchI * lit;
        col += kb * vec3(0.24, 0.48, 1.0) * uCatchBAmt * lit;
        // the wet sheen: a broad soft highlight toward the key, a rim of the room at grazing angles
        vec3 Rv = reflect(-V, n);
        col += pow(max(dot(Rv, vKey), 0.0), uSheen.y) * uKeyCol * uSheen.x * shade * irisM * slit;
        col += pow(1.0 - NV, 4.0) * (uFillCol + uAmb) * uSheen.z * shade * irisM * slit;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return { mat, uniforms };
}

/** the painted eye of the rounds before anim-r3 (`&toyoff=eyeball`): a flat iris cap on the ball, two dot catchlights */
function eyeMaterialFlat(iris: number, irisA: number, pupilA: number) {
  const uniforms = {
    uIris: { value: new THREE.Color(iris) },
    uIrisA: { value: irisA },
    uPupilA: { value: pupilA },
    uGaze: { value: new THREE.Matrix3() },
    uLidU: { value: 0.4 },
    uLidD: { value: -0.6 },
    uLidRoll: { value: 0 },
    uLidBend: { value: new THREE.Vector2(0, 0) },
    uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
    uKeyCol: { value: new THREE.Color(1, 1, 1) },
    uFillDir: { value: new THREE.Vector3(0, 0, 1) },
    uFillCol: { value: new THREE.Color(0.2, 0.2, 0.3) },
    uBlueDir: { value: new THREE.Vector3(0, -1, 0) },
    uBlueCol: { value: new THREE.Color(0, 0, 0) },
    uAmb: { value: new THREE.Color(0.05, 0.05, 0.06) },
    uCatch1: { value: new THREE.Vector3(-0.3, 0.4, 1).normalize() },
    uCatch2: { value: new THREE.Vector3(0.35, -0.2, 1).normalize() },
    uCatchB: { value: new THREE.Vector3(0, -0.4, 1).normalize() },
    uCatchBAmt: { value: 0 },
    uCatchI: { value: 1.6 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform mat3 uGaze;
      varying vec3 vObjN; varying vec3 vSockN; varying vec3 vViewN; varying vec3 vViewPos;
      void main() {
        vObjN = normalize(position);
        vSockN = uGaze * vObjN;
        vViewN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uIris; uniform float uIrisA; uniform float uPupilA; uniform float uLidU; uniform float uLidD;
      uniform vec3 uKeyDir; uniform vec3 uKeyCol; uniform vec3 uFillDir; uniform vec3 uFillCol; uniform vec3 uBlueDir; uniform vec3 uBlueCol; uniform vec3 uAmb;
      uniform vec3 uCatch1; uniform vec3 uCatch2; uniform vec3 uCatchB; uniform float uCatchBAmt; uniform float uCatchI;
      varying vec3 vObjN; varying vec3 vSockN; varying vec3 vViewN; varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vObjN);
        float ang = acos(clamp(n.z, -1.0, 1.0));
        float aw = max(fwidth(ang), 1e-4);
        float irisM = 1.0 - smoothstep(uIrisA - aw, uIrisA + aw, ang);
        float pupilM = 1.0 - smoothstep(uPupilA - aw, uPupilA + aw, ang);
        float r = ang / uIrisA;
        float phi = atan(n.y, n.x);
        vec3 ic = uIris * (0.7 + 0.9 * smoothstep(1.0, 0.3, r));
        ic *= 0.92 + 0.1 * sin(phi * 21.0 + r * 4.0) * smoothstep(0.25, 0.85, r);
        ic *= 1.0 + 0.9 * smoothstep(0.3, 0.95, r) * smoothstep(0.1, 0.9, -n.y / max(sin(ang), 1e-3));
        ic = mix(ic, uIris * 0.28, smoothstep(0.8, 1.0, r));
        vec3 white = vec3(0.86, 0.84, 0.8);
        white *= 0.82 + 0.18 * smoothstep(1.5, 0.4, ang);
        vec3 col = mix(white, ic, irisM);
        col = mix(col, vec3(0.008, 0.007, 0.008), pupilM);
        vec3 N = normalize(vViewN);
        vec3 L = uAmb;
        L += uKeyCol * clamp(dot(N, uKeyDir) * 0.55 + 0.45, 0.0, 1.0);
        L += uFillCol * clamp(dot(N, uFillDir) * 0.5 + 0.5, 0.0, 1.0);
        L += uBlueCol * clamp(dot(N, uBlueDir) * 0.6 + 0.4, 0.0, 1.0);
        vec3 s = normalize(vSockN);
        float el = atan(s.y, s.z);
        float lidSh = mix(0.35, 1.0, smoothstep(uLidU - 0.02, uLidU - 0.42, el)) * mix(0.6, 1.0, smoothstep(uLidD + 0.0, uLidD + 0.3, el));
        col *= L * lidSh;
        vec3 V = normalize(-vViewPos);
        vec3 R = reflect(-V, N);
        float c1 = dot(R, normalize(uCatch1));
        float c2 = dot(R, normalize(uCatch2));
        float cb = dot(R, normalize(uCatchB));
        float w1 = max(fwidth(c1), 1e-5);
        float k1 = smoothstep(cos(0.17) - w1, cos(0.17) + w1, c1);
        float k2 = smoothstep(cos(0.065) - w1, cos(0.065) + w1, c2);
        float kb = smoothstep(cos(0.11) - w1, cos(0.11) + w1, cb);
        float occl = smoothstep(uLidU - 0.03, uLidU - 0.1, el);
        col += (k1 * vec3(1.0, 0.92, 0.82) + k2 * vec3(0.8, 0.85, 1.0) * 0.8) * uCatchI * occl;
        col += kb * vec3(0.24, 0.48, 1.0) * uCatchBAmt * occl;
        col += pow(max(dot(R, normalize(uKeyDir)), 0.0), 18.0) * uKeyCol * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return { mat, uniforms };
}

// ====================================================================== lids and lashes
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * THE LIDS' PAINT (vertex colours on the lid shells, × the lid's skin; paintLid): the upper lid's lash line, dark from the
 * lid's edge up `w` × the eye's radius (`wOut` more by the outer corner, so the line thickens outward), and the lower
 * lid's rim, a shade darker and warmer over `w`. The shell's cut face (the lid's thickness, which faced the lamp and read
 * as a hard pale rim round the eye) takes the line's colour whole. `k` 0 leaves a lid unpainted. `&toyoff=lidpaint` off
 */
export const LID_PAINT = {
  on: !OFF.has('lidpaint'),
  upper: {
    june: { w: 0.045, wOut: 0.06, col: [0.13, 0.08, 0.07], k: 1 }, // r3:face2 (w 0.03, wOut 0.04: the reference's upper lid is a clean dark arc, thicker outward)
    felix: { w: 0.016, wOut: 0.008, col: [0.3, 0.2, 0.17], k: 1 },
    ada: { w: 0.03, wOut: 0.03, col: [0.17, 0.11, 0.095], k: 1 }, // r3:cast (a soft dark lash line on the new head, lighter than June's; was w 0.02 wOut 0.015 col [0.22, 0.14, 0.12])
    okafor: { w: 0.02, wOut: 0.008, col: [0.3, 0.2, 0.17], k: 1 },
  } as Record<CharId, { w: number; wOut: number; col: [number, number, number]; k: number }>,
  lower: {
    june: { w: 0.02, wOut: 0.006, col: [0.8, 0.64, 0.57], k: 1 },
    felix: { w: 0.018, wOut: 0.004, col: [0.84, 0.68, 0.6], k: 1 },
    ada: { w: 0.02, wOut: 0.006, col: [0.8, 0.64, 0.57], k: 1 }, // r3:cast (June's: the rim near the skin's tone, no ring under the eye; was col [0.58, 0.4, 0.34])
    okafor: { w: 0.018, wOut: 0.004, col: [0.84, 0.68, 0.6], k: 1 }, // r3:cast (Felix's on the new head: the rim near the skin's tone, no dark ring; was w 0.02 col [0.58, 0.4, 0.34])
  } as Record<CharId, { w: number; wOut: number; col: [number, number, number]; k: number }>,
};
/**
 * THE UNDER-EYE (UNDER_EYE, r3:eyes2; HEAD2 heads): when the lower lid rises with a look (face.ts LID_SPAN.lowLook) its shell
 * shows as a band under the eye, and on Felix it was darker and redder than the cheek under it (the shell takes the
 * opening's occlusion, materials.ts LID_AO, over its whole height): a dark crescent between the lid and the cheek, bags
 * under his eyes (10 at 14 and 30, 13 at 14 and 38, 03 at 38). `lift`: the lower shell's colour x this (vertex colours, over
 * 1), up to the cheek's tone. A character without an entry is as before. `&toyoff=undereye` off
 */
export const UNDER_EYE: { on: boolean; lift: Partial<Record<CharId, [number, number, number]>> } = { on: !OFF.has('undereye'), lift: { felix: [1.1, 1.15, 1.17] } };
/** paint a lid shell's lash line or rim into a `color` attribute (the lid material draws with vertex colours); r the eye's radius */
/** `flush`: a new head's lid, inside the face's own skin: its baked occlusion goes (the face round the opening sheds its own,
 *  and the shell's drew a dark ring just inside the rim) and the lower lid carries no rim paint (it is skin to its edge) */
export function paintLid(g: THREE.BufferGeometry, which: 'U' | 'D', id: CharId, r: number, flush = false) {
  const P = g.getAttribute('position'), N = g.getAttribute('normal');
  const col = new Float32Array(P.count * 3).fill(1);
  const sp = LID_PAINT[which === 'U' ? 'upper' : 'lower'][id];
  const s = which === 'U' ? 1 : -1;
  if (flush) {
    const A = g.getAttribute('ao') as THREE.BufferAttribute | undefined;
    if (A) {
      for (let v = 0; v < A.count; v++) A.setX(v, 1);
      A.needsUpdate = true;
    }
  }
  // (UNDER_EYE: a new head's lower lid lifted to the cheek's tone)
  const lift = flush && which === 'D' && UNDER_EYE.on ? UNDER_EYE.lift[id] : undefined;
  if (lift) for (let v = 0; v < P.count; v++) for (let c = 0; c < 3; c++) col[v * 3 + c] = lift[c];
  if (LID_PAINT.on && sp.k > 0 && !(flush && which === 'D'))
    for (let v = 0; v < P.count; v++) {
      // (y up from the lid's edge; the shell's cut face looks back across the opening)
      const y = P.getY(v) * s, out = ss(-0.3 * r, 0.85 * r, P.getX(v));
      const w = (sp.w + sp.wOut * out) * r;
      const k = Math.max(1 - ss(w * 0.55, w * 1.4, y), ss(0.25, 0.6, -N.getY(v) * s)) * sp.k;
      for (let c = 0; c < 3; c++) col[v * 3 + c] = 1 + (sp.col[c] - 1) * k;
    }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * JUNE'S LASHES (LASH_FRINGE; lashFringe): a fringe of fine tapered lashes rooted on the upper lid's edge, sweeping out and
 * curling up, short at the inner corner and long, dense and swept toward the outer one, so the lash line reads as a dark
 * soft fringe that thickens outward and ends in a wing. Built in the lid's rest frame (it rides and bends with the upper
 * lid, face.ts). `n` lashes from azimuth `a`[0] (inner) to [1] (outer) rad round the eye; lengths `len`[0]..[1] and root
 * widths `wid` × the eye's radius; `sweep` how far they lean toward the outer corner (inner, outer), `curl` their upward
 * curl, `lift` their rise from the lid's edge, `jit` the scatter. A character without an entry has none. `&toyoff=lashes` off
 */
export const LASH_FRINGE: Partial<Record<CharId, { n: number; a: [number, number]; len: [number, number]; wid: number; sweep: [number, number]; curl: number; lift: number; jit: number }>> = OFF.has('lashes')
  ? {}
  : {
      june: { n: 60, a: [-0.5, 0.56], len: [0.04, 0.1], wid: 0.03, sweep: [0.05, 0.45], curl: 0.55, lift: 0.14, jit: 0.16 },
    };
/** the fringe's own vinyl (over the wardrobe's `lash`): near black and matt, so the lashes stay dark under the lamp */
export const LASH_VINYL = { color: 0x0e0908, rough: 0.95, coat: 0, sheen: 0, wrap: 0.05, speckle: 0, side: THREE.DoubleSide };
/**
 * the old lash sculpt's wing (sculpt-face.ts LASH_WING: a cone out from the lash's outer end) drawn in to a stub, where a
 * fringe makes the wing instead: beside the fringe it read as a pin stuck out of the corner. In place, on the lash's own
 * geometry (the lid's rest frame): what lies past `from` × the lash's radius in x keeps `keep` of its reach
 */
export const WING_TUCK = { from: 0.93, keep: 0.12 };
export function tuckWing(g: THREE.BufferGeometry, id: CharId, r: number, lidOuter: number = LID.outer) {
  if (!LASH_FRINGE[id]) return g;
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const x0 = WING_TUCK.from * (lidOuter * r);
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v);
    if (x > x0) {
      const k = WING_TUCK.keep;
      P.setXYZ(v, x0 + (x - x0) * k, P.getY(v) * (k + (1 - k) * Math.max(0, 1 - (x - x0) / (0.004))), P.getZ(v));
    }
  }
  P.needsUpdate = true;
  return g;
}
/** `lidOuter`: the upper lid shell's outer radius × the ball's (rig.ts LID.outer, or a new head's thinner shell, sculpt-face.ts LID2) */
export function lashFringe(id: CharId, r: number, lidOuter: number = LID.outer): THREE.BufferGeometry | null {
  const S = LASH_FRINGE[id];
  if (!S) return null;
  const R = lidOuter * r - 0.0002;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const SEG = 4, SIDES = 3;
  for (let i = 0; i < S.n; i++) {
    const u = (i + 0.5 + 0.35 * rnd()) / S.n;
    const a = S.a[0] + (S.a[1] - S.a[0]) * u;
    const o = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), t = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), up = new THREE.Vector3(0, 1, 0);
    const grow = ss(0.05, 1, u);
    const len = (S.len[0] + (S.len[1] - S.len[0]) * grow * grow) * r * (1 + S.jit * rnd());
    const sweep = S.sweep[0] + (S.sweep[1] - S.sweep[0]) * grow + S.jit * 0.6 * rnd();
    const d = o.clone().addScaledVector(t, sweep).addScaledVector(up, S.lift + S.jit * 0.3 * rnd()).normalize();
    const root = o.clone().multiplyScalar(R).addScaledVector(up, -0.0003);
    // (a frame across the lash: the lid's tangent and the lash's own up)
    const e1 = t.clone().addScaledVector(d, -t.dot(d)).normalize(), e2 = new THREE.Vector3().crossVectors(d, e1);
    const base = pos.length / 3;
    for (let k = 0; k <= SEG; k++) {
      const q = k / SEG;
      const c = root.clone().addScaledVector(d, len * q).addScaledVector(up, len * S.curl * q * q);
      const w = S.wid * r * (1 - q) ** 0.8 * (0.75 + 0.5 * grow);
      for (let j = 0; j < SIDES; j++) {
        const th = (j / SIDES) * Math.PI * 2;
        const off = e1.clone().multiplyScalar(Math.cos(th) * w).addScaledVector(e2, Math.sin(th) * w * 0.6);
        const p = c.clone().add(off);
        pos.push(p.x, p.y, p.z);
        // (shaded as the lid's edge is: the lashes take the light softly, as one fringe)
        const n = o.clone().addScaledVector(up, 0.5).addScaledVector(off.normalize(), 0.35).normalize();
        nor.push(n.x, n.y, n.z);
      }
    }
    for (let k = 0; k < SEG; k++)
      for (let j = 0; j < SIDES; j++) {
        const a0 = base + k * SIDES + j, a1 = base + k * SIDES + ((j + 1) % SIDES), b0 = a0 + SIDES, b1 = a1 + SIDES;
        idx.push(a0, a1, b0, a1, b1, b0);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  g.setIndex(idx);
  return g;
}

// ====================================================================== brows
/**
 * THE BROWS AS HAIR (BROW_HAIR; browHair): the brow's sculpt (sculpt-face.ts browField, with the face's morphs) shaded as
 * dense short hairs. In the brow's own frame (x along it from the inner end out, y across) the hairs follow a flow: upright
 * at the inner end, laid over toward the tail, the upper rows leaning down and the lower up so they meet along the middle.
 * Two layers of hairs `pitch` apart and `len` long (head units), and clumps three hairs wide that still read in a mid shot,
 * vary the colour by `contrast` (`light` of that lighter than the brow's own colour); the outline is feathered: the brow
 * fades over `edge`[0]..[1] of its half height in from its rim (and at its ends), broken into hair tips by `tips`, so its
 * edge is soft and hairy, not a moulded bar's. The vinyl is matt (BROW_VINYL: no coat, the bar's long highlight gone). `wild` scatters the
 * hairs' directions (June's neat, Felix's a bit unruly), `flow` the upright angle at the inner end and the laid-over one at
 * the tail (rad), `lean` how much the rows lean together. The pattern reads the rest position, so it rides the brow's
 * morphs. `&toyoff=browhair` leaves the plain vinyl brow
 */
export const BROW_HAIR: { on: boolean } & Record<CharId, { pitch: number; len: number; contrast: number; light: number; edge: [number, number]; tips: number; wild: number; flow: [number, number]; lean: number }> = {
  on: !OFF.has('browhair'),
  june: { pitch: 0.001, len: 0.0085, contrast: 0.36, light: 0.55, edge: [-0.2, 0.16], tips: 0.4, wild: 0.1, flow: [1.15, 0.1], lean: 0.3 },
  felix: { pitch: 0.0012, len: 0.0105, contrast: 0.42, light: 0.6, edge: [-0.2, 0.15], tips: 0.55, wild: 0.3, flow: [1.2, 0.16], lean: 0.35 },
  ada: { pitch: 0.0009, len: 0.008, contrast: 0.45, light: 0.9, edge: [-0.12, 0.26], tips: 0.5, wild: 0.1, flow: [1.15, 0.1], lean: 0.3 },
  okafor: { pitch: 0.0013, len: 0.012, contrast: 0.5, light: 0.8, edge: [-0.12, 0.24], tips: 0.7, wild: 0.35, flow: [1.15, 0.2], lean: 0.35 },
};
/** the brow's own vinyl over the wardrobe's `brow`: matt hair, no clear coat */
export const BROW_VINYL = { rough: 0.9, coat: 0, sheen: 0.18, speckle: 0 };
/** June's and Felix's brows' own colour (darker than the wardrobe's: the reference's brows are near black, full and soft) */
// (r3:cast: Okafor's a soft grey, darker than his wardrobe's near-white, which read as chalk marks on the human head)
export const BROW_COLOR: Partial<Record<CharId, number>> = { june: 0x1c110c, felix: 0x180f0b, okafor: 0x8f8a84 };
const BROW_FRAG_PRE = /* glsl */ `
uniform vec4 uBrowDim; uniform vec4 uBrowHair; uniform vec4 uBrowEdge; uniform vec4 uBrowFlow; uniform vec4 uBrow2;
varying vec3 vBrowP; varying vec3 vBrowN;
float browH(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.56); return fract(p.x * p.y); }
float browVN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(browH(i), browH(i + vec2(1.0, 0.0)), f.x), mix(browH(i + vec2(0.0, 1.0)), browH(i + vec2(1.0, 1.0)), f.x), f.y); }
// one layer of hairs: q.x across them (a hair a cell), q.y along (a hair a cell, each row its own phase)
float browLayer(vec2 q, float seed, out float tone) {
  float i = floor(q.x), f = fract(q.x);
  float ph = browH(vec2(i, seed));
  float j = floor(q.y + ph), g = fract(q.y + ph);
  tone = browH(vec2(i + seed, j));
  float prof = smoothstep(0.0, 0.42, 0.5 - abs(f - 0.5));
  float tip = smoothstep(0.0, 0.2, g) * (1.0 - smoothstep(0.6, 1.0, g));
  return prof * mix(0.45, 1.0, tip);
}
`;
const BROW_FRAG = /* glsl */ `
{
  float bu = vBrowP.x / uBrowDim.x + 0.5;
  float byr = vBrowP.y - uBrowDim.z * (1.0 - (2.0 * bu - 1.0) * (2.0 * bu - 1.0)) - uBrowDim.w * vBrowP.x;
  // (the brow's half height here: sculpt-face.ts browField's taper)
  float buc = clamp(bu, 0.0, 1.0);
  float bhh = uBrow2.w > 0.5 ? uBrowDim.y * (0.72 + 0.28 * smoothstep(0.0, uBrow2.x, buc)) * (1.0 - uBrow2.z * smoothstep(uBrow2.y, 1.0, buc)) : uBrowDim.y * (1.0 - uBrowFlow.w * buc) * (bu < 0.15 ? 0.85 + max(bu, 0.0) : 1.0);
  float by = byr / bhh;
  // the flow: the hairs' slope falls from the inner end's (upright) to the tail's (laid over); G is the line a hair follows
  // (the slope's integral along the brow), so the hairs are drawn across their own lines, never sheared
  float bm0 = tan(uBrowFlow.x), bm1 = tan(uBrowFlow.y), bk = 0.14, bue = max(bu, 0.0);
  float bex = exp(-bue / bk);
  float bG = uBrowDim.x * (bm1 * bu + (bm0 - bm1) * bk * (1.0 - bex));
  float bm = bm1 + (bm0 - bm1) * bex;
  float bct = inversesqrt(1.0 + bm * bm);
  // (the rows lean together: the upper rows' slope less, the lower rows' more)
  float boff = byr - bG + uBrowFlow.z * by * vBrowP.x;
  // (unruly: the hairs wander off their lines a little, smoothly)
  float bwav = uBrowHair.w * (browVN(vBrowP.xy / 0.006) - 0.5) * 6.0;
  vec2 bq = vec2(boff * bct / uBrowHair.x + bwav, (vBrowP.x + 0.85 * (bG - uBrowDim.x * bm1 * bu) + boff * bm * bct) / uBrowHair.y);
  float t1, t2, t3;
  float h1 = browLayer(bq, 3.7, t1);
  // (a second layer crossing the first at a small angle)
  float bm2 = bm + 0.2;
  float bct2 = inversesqrt(1.0 + bm2 * bm2);
  float boff2 = boff - 0.2 * vBrowP.x;
  vec2 bq2 = vec2(boff2 * bct2 / (uBrowHair.x * 1.37) + 11.3 - bwav * 0.7, bq.y * 1.25 + 4.1);
  float h2 = browLayer(bq2, 9.2, t2);
  float hair = max(h1, h2 * 0.9);
  float tone = h1 >= h2 * 0.9 ? t1 : t2;
  // the clumps: the same flow three hairs wide, what still reads when the hairs are finer than the pixels
  float clump = browLayer(vec2(bq.x * 0.3 + 7.7, bq.y * 0.6 + 2.3), 5.1, t3);
  float bw = fwidth(bq.x);
  float bfine = 1.0 - smoothstep(0.4, 1.1, bw), cfine = 1.0 - smoothstep(0.4, 1.1, bw * 0.3);
  hair = mix(mix(0.62, clump, cfine), hair, bfine);
  tone = mix(mix(0.5, t3, cfine * 0.6), tone, bfine);
  diffuseColor.rgb *= (1.0 + uBrowHair.z * (tone - 0.5) * 2.0 * mix(1.0, uBrowEdge.w, step(0.5, tone))) * mix(0.6, 1.0, hair);
  // the outline: soft over uBrowEdge.y of the half height, and at the ends, breaking into hair tips
  float be = 1.0 - abs(by);
  // (whole inside: only the outer part of the brow breaks into hairs, no pinholes of skin in its middle)
  diffuseColor.a *= max(smoothstep(uBrowEdge.x, uBrowEdge.y, be + uBrowEdge.z * (hair - 0.55)), smoothstep(0.3, 0.5, be));
  // (the ends: the inner end's upright hairs thin out over a tenth of the brow, the tail fades to its point)
  diffuseColor.a *= smoothstep(0.0, 1.0, min(bu / 0.1 + 0.5 * (hair - 0.6), (1.0 - bu) / 0.08));
}
`;
/**
 * a brow's vinyl (the wardrobe's `brow`) shaded as hair. `frame` takes head space to the brow's own (the inverse of the frame
 * sculpt-face.ts browHead lays the brow in), `dim` the brow's length, thickness, arch and tilt (rig.ts FACE.brow)
 */
export function browHair(m: THREE.MeshPhysicalMaterial, id: CharId, frame: THREE.Matrix4, dim: { len: number; th: number; arch: number; tilt: number }, taper: number, brow2?: { head: number; from: number; taper: number } | null) {
  if (!BROW_HAIR.on) return m;
  const B = BROW_HAIR[id];
  const u = {
    uBrowInv: { value: frame },
    uBrowDim: { value: new THREE.Vector4(dim.len, dim.th, dim.arch, dim.tilt) },
    uBrowHair: { value: new THREE.Vector4(B.pitch, B.len, B.contrast, B.wild) },
    uBrowEdge: { value: new THREE.Vector4(B.edge[0], B.edge[1], B.tips, B.light) },
    uBrowFlow: { value: new THREE.Vector4(B.flow[0], B.flow[1], B.lean, taper) },
    // (a new head's brow: full at its head, tapering to its tail, sculpt-face.ts BROW2)
    uBrow2: { value: new THREE.Vector4(brow2?.head ?? 0, brow2?.from ?? 0, brow2?.taper ?? 0, brow2 ? 1 : 0) },
  };
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (shader, renderer) => {
    prev.call(m, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uBrowInv; varying vec3 vBrowP; varying vec3 vBrowN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrowP = (uBrowInv * vec4(position, 1.0)).xyz; vBrowN = mat3(uBrowInv) * normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${BROW_FRAG_PRE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${BROW_FRAG}`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}-browhair`;
  m.transparent = true;
  m.depthWrite = false;
  return m;
}
