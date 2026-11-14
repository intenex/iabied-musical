import * as THREE from 'three';
import type { CharId } from './rig.ts';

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
    col: [0.87, 0.81, 0.75] as [number, number, number],
    /** what it goes toward in the lids' and the corners' shade (× the white): the skin's warm bounce, never grey */
    shade: [0.62, 0.43, 0.36] as [number, number, number],
    /** how much darker the white is toward the ball's edge as the lens sees it (the form's own turn) */
    edge: 0.22,
    /** the corners: the white darkens from `corner[0]` to `[1]` rad of azimuth round the socket (inner, then outer), by `cornerK` */
    cornerIn: [0.3, 0.75] as [number, number],
    cornerOut: [0.42, 0.95] as [number, number],
    cornerK: 0.4,
    /** the soft pink toward the inner corner (× the shade) */
    pink: 0.1,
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
    inner: [1.75, 1.35, 0.95] as [number, number, number],
    innerR: 0.62,
    /** the mid iris × `mid`, the limbal ring × `limbal` from `limbalR` of the radius out, its dark reaching `limbalOut` past the limbus onto the white */
    mid: 1.0,
    limbal: 0.22,
    limbalR: 0.74,
    limbalOut: 0.07,
    /** the fibres: their contrast, how many round the iris (two layers), the collarette's lift at `collarR` */
    fibre: 0.34,
    fibreN: [46, 104] as [number, number],
    collar: 0.16,
    collarR: 0.5,
    /** the caustic crescent on the side away from the key: its strength (× the key), where it sits (of the radius), the bowl's own share */
    caustic: 1.5,
    causticR: [0.42, 0.9] as [number, number],
    bowlLit: 0.75,
    /** the iris's own level under the lights (it sits behind the cornea, in the lids' shade) */
    lit: 1.25,
  },
  LIDS_ON_BALL: {
    /** the upper lid's shadow: full `dark` at the edge, gone `soft` rad under it (wider by `keyUp` × how far over the eye the key stands) */
    dark: 0.42,
    soft: 0.4,
    keyUp: 0.22,
    /** the contact line right under the lid's edge (the lash line's own shade): `contact` darker within `contactW` rad */
    contact: 0.35,
    contactW: 0.07,
    /** the lower lid's occlusion: `lowDark` at its edge, gone `lowSoft` rad over it */
    lowDark: 0.78,
    lowSoft: 0.16,
    /** the wet line along the lower lid: `wet` × the key, `wetW` rad wide, sitting `wetAt` rad over the lid's edge */
    wet: 0.55,
    wetW: 0.022,
    wetAt: 0.03,
  },
  CATCH: {
    /** the key highlight: its radius on the ball (rad of the ball's normal), its edge's softness (of the radius), its glow */
    r: 0.088,
    edge: 0.16,
    glow: 0.1,
    /** it stays within `max` × irisA of the gaze and at least `min` × irisA off it (toward the key), `lid` rad clear of the lids */
    max: 0.6,
    min: 0.38,
    lid: 0.07,
    /** the most the lids may push it (rad): past that they cover it */
    push: 0.3,
    /** the fill reflection: `fill` × the key highlight's level, `fillR` wide (and `fillWide` × that across), at `fillAt` × irisA, low on the other side */
    fill: 0.2,
    fillR: 0.085,
    fillWide: 1.7,
    fillAt: 0.52,
    /** the broad wet sheen over the whole ball (× the key) and its tightness */
    sheen: 0.07,
    sheenPow: 40,
    /** the rim of sky the wet white picks up at grazing angles (× the fill) */
    fresnel: 0.5,
  },
};
{
  const q = Q.get('toyeye');
  if (q) {
    const o = JSON.parse(q) as Record<string, Record<string, unknown>>;
    for (const k in o) Object.assign((EYE as unknown as Record<string, object>)[k], o[k]);
  }
}

/**
 * each character's iris (sRGB): June's a warm dark brown, Felix's a brown a little lighter (the reference's closes,
 * ref_073 and ref_017); Ada her father's, Okafor's darker. `pupil` scales IRIS.pupil.
 */
export const EYE_IRIS: Record<CharId, { iris: number; pupil?: number }> = {
  june: { iris: 0x53301c },
  felix: { iris: 0x62391f },
  ada: { iris: 0x5a341e },
  okafor: { iris: 0x3a2214 },
};

const v3 = (a: [number, number, number]) => new THREE.Vector3(a[0], a[1], a[2]);

export function eyeMaterial(iris: number, irisA: number, pupilA: number, id?: CharId) {
  if (EYE.flat) return eyeMaterialFlat(iris, irisA, pupilA);
  const look = id ? EYE_IRIS[id] : null;
  const S = EYE.SCLERA, I = EYE.IRIS, L = EYE.LIDS_ON_BALL, C = EYE.CATCH;
  const uniforms = {
    uIris: { value: new THREE.Color(look?.iris ?? iris) },
    uIrisA: { value: irisA },
    uPupilA: { value: pupilA * I.pupil * (look?.pupil ?? 1) },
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
    uCatchI: { value: 1.6 },
    // the look's numbers (EYE)
    uWhite: { value: v3(S.col) },
    uShade: { value: v3(S.shade) },
    uScl: { value: new THREE.Vector4(S.edge, S.cornerK, S.pink, 0) },
    uCorner: { value: new THREE.Vector4(S.cornerIn[0], S.cornerIn[1], S.cornerOut[0], S.cornerOut[1]) },
    uIrisGeo: { value: new THREE.Vector4(I.depth, I.bowl, 1 / I.ior, I.pupilSoft) },
    uIrisInner: { value: v3(I.inner) },
    uIrisTone: { value: new THREE.Vector4(I.innerR, I.limbal, I.limbalR, I.limbalOut) },
    uIrisFib: { value: new THREE.Vector4(I.fibre, I.fibreN[0], I.fibreN[1], I.collar) },
    uIrisLit: { value: new THREE.Vector4(I.caustic, I.causticR[0], I.causticR[1], I.bowlLit) },
    uIrisLvl: { value: new THREE.Vector3(I.lit, I.collarR, I.mid) },
    uLidSh: { value: new THREE.Vector4(L.dark, L.soft, L.keyUp, L.contact) },
    uLidLo: { value: new THREE.Vector4(L.contactW, L.lowDark, L.lowSoft, 0) },
    uWet: { value: new THREE.Vector3(L.wet, L.wetW, L.wetAt) },
    uCatchGeo: { value: new THREE.Vector4(C.r, C.edge, C.glow, C.push) },
    uCatchLim: { value: new THREE.Vector3(C.max, C.min, C.lid) },
    uCatchFill: { value: new THREE.Vector4(C.fill, C.fillR, C.fillWide, C.fillAt) },
    uSheen: { value: new THREE.Vector3(C.sheen, C.sheenPow, C.fresnel) },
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
      uniform vec4 uLidSh; uniform vec4 uLidLo; uniform vec3 uWet;
      uniform vec4 uCatchGeo; uniform vec4 uCatchFill; uniform vec3 uSheen;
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
        float shade = lidSh * lowSh * (1.0 - uScl.y * corner);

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
        vec3 scl = white * Lw * mix(uShade, vec3(1.0), shade);
        // the limbus: the iris's dark ring feathers onto the white
        float limb = smoothstep(uIrisA + uIrisTone.w + aw, uIrisA - aw, ang);
        scl = mix(scl, scl * mix(vec3(1.0), uIris * 3.0, 0.75), limb * 0.85);
        float irisM = 1.0 - smoothstep(uIrisA - aw - 0.012, uIrisA + aw + 0.012, ang);
        vec3 col = mix(scl, irisCol * mix(0.55, 1.0, shade), irisM);

        // ---- the wet line along the lower lid (the tear's meniscus catches the key)
        float wetBand = exp(-((dD - uWet.z) * (dD - uWet.z)) / (uWet.y * uWet.y));
        vec3 up = transpose(uGaze) * vec3(0.0, 1.0, 0.0);
        vec3 nm = normalize(n + up * 0.7);
        float wetSpec = 0.25 + 0.75 * pow(max(dot(reflect(-V, nm), vKey), 0.0), 3.0);
        col += uKeyCol * uWet.x * wetBand * wetSpec * (1.0 - corner) * smoothstep(0.0, 0.25, dU);

        // ---- the catchlights
        float lit = smoothstep(0.0, 0.06, dU) * smoothstep(-0.01, 0.03, dD);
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
        // a screen's
        float db = acos(clamp(dot(n, normalize(vHiB)), -1.0, 1.0));
        float kb = 1.0 - smoothstep(0.05, 0.075, db);
        col += (k1 * vec3(1.0, 0.94, 0.86) + k2 * uCatchFill.x * fillC) * uCatchI * lit;
        col += kb * vec3(0.24, 0.48, 1.0) * uCatchBAmt * lit;
        // the wet sheen: a broad soft highlight toward the key, a rim of the room at grazing angles
        vec3 Rv = reflect(-V, n);
        col += pow(max(dot(Rv, vKey), 0.0), uSheen.y) * uKeyCol * uSheen.x * shade;
        col += pow(1.0 - NV, 4.0) * (uFillCol + uAmb) * uSheen.z * shade;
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
