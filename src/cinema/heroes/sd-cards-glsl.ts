import { SDL_GLSL, WIDE_LOOK } from './sd-stadium-light.ts';

/**
 * How a held card drifts sideways (sweep 7): `amp` m either way, along a smooth wobble down its row (`perSeat` cycles
 * of the noise a seat), and the sway's phase steps `swayStep` rad a seat, so neighbours drift and sway together and
 * the ≈8 cm between their cards stays clear for their hands. (Random per-seat offsets, ±2.5 cm plus ±1.2 cm of sway,
 * closed the gap to 1-3 cm and two neighbours' hands met in it, palm in palm.)
 */
export const ROW_DRIFT = { amp: 0.02, perSeat: 0.2, swayStep: 0.45 };
const f4 = (x: number) => x.toFixed(4);
/** Sweep 8: fans past `from` m fade to `sat` of their colour and `dim` of their light by `to` m (a confetti of bright
 *  jackets at full light fought every picture on the stands) */
export const FAN_RECEDE = { from: 22, to: 60, sat: 0.55, dim: 0.62 };
/** a camera inside the crowd (CardFrame.nearDark): the fans this close to the lens are dark shapes against the lit pitch
 *  (m: full dark inside `from`, none past `to`; `keep` the light left), so the soft heads at the frame's foot give the shot
 *  depth instead of reading as bright eggs (sweep 8) */
export const FAN_NEAR_DARK = { from: 7, to: 12, keep: 0.09 };
/** Sweep 10, round 3: with the key at the scoreboard end and its reach (LIGHT_SHAPE), a head by the lens under a key
 *  pylon took two to four times its old light and one orange beanie glowed at the foot of chorus 1's map (56 s). The
 *  light left on those fans is this now (0.09 with `?sdwide=0`), so they are dark shapes again */
const NEAR_DARK_KEEP_WIDE = 0.035;
/**
 * THE FANS AS PEOPLE (sweep 10, round 3). Every fan took one flat colour a part under hard lamps: skin like painted
 * wood, hair a helmet, every jacket the same smooth shell, nothing shading anything. Now, at every distance:
 *   under      the light left on a surface facing straight down (under a chin, a brim, an arm, a thigh): the body and
 *              the row in front block the bounce (1 = the old even body)
 *   skinWrap   skin carries the lamps' light past the shadow's edge, warm (how far it wraps, 0 = a hard edge);
 *   skinGain   its strength; skinTint its colour (light that has been through skin is red)
 *   brow       the shade of a fringe or a hat's cuff on the forehead (0 = none); blush: warmer cheeks (0 = none)
 *   hairSheen  the band of light across combed strands (0 = the old matte cap); hairTight: how narrow the band is;
 *              hairShift: how far each strand moves it (at 0.5 and a tight band it was a white zigzag on dark hair)
 *   puffer     the share of jackets that are quilted (stitched seams every `baffle` m, the down bulging between: `quilt`
 *              the seams' depth, `bulge` how far the down tips the surface between them, `shell`
 *              the nylon's gloss: at 0.36 and 0.24 a jacket under the key read as a black-and-white striped shirt); knit: the share in ribbed knit or
 *              fleece; the rest keep the plain shell
 *   fuzz       cloth brightens toward its edges (fibres catch the light at a glancing angle; 0 = a hard shell)
 *   zip        a jacket's front zip (its darkness, 0 = none)
 *   detailFrom / detailTo   the fine detail (seams, ribs, the zip) fades out between these distances from the lens (m),
 *              so a far stand stays calm; the soft shading (under, skin, hair) holds at every distance
 * `?sdfolk=0` on the page's address shows the fans as they were (and sd-cards-geo.ts leaves out the ears, the nose and
 * the mid fans' shoulders).
 */
export const FOLK = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdfolk') === '0'),
  under: 0.55,
  skinWrap: 0.5,
  skinGain: 0.55,
  skinTint: [1.0, 0.45, 0.3] as [number, number, number],
  brow: 0.28,
  blush: 0.38,
  hairSheen: 0.32,
  hairTight: 9,
  hairShift: 0.12,
  puffer: 0.38,
  baffle: 0.07,
  quilt: 0.24,
  bulge: 0.2,
  shell: 0.09,
  knit: 0.27,
  fuzz: 0.35,
  zip: 0.4,
  detailFrom: 9,
  detailTo: 32,
};
/** Sweep 9: a close in front of the crowd (CardFrame.chestNear, the quarter's POV): a raised card held at the chest, so the
 *  face shows over it (m above the pan and forward of it, the card's tilt back). At the face's height (`HOLD`) the near
 *  fans' cards hid their faces, and the shot that shows people seeing each other had two faceless fans at its middle */
export const CHEST_HOLD = { y: 0.42, z: 0.33, pitch: -0.16 };
/** Sweep 8: how much of the light a card throws back at the top of its turn (× the light on it; 0 = none) */
const FLIP_GLINT = 0.12;
/**
 * THE CARD STOCK (sweep 10): coated board, not flat paint. A thin varnish catches the floodlights (so each card's own
 * tilt and its bow give it its own brightness and a soft band of sheen), and a little light comes through the board
 * when the lamps are behind it.
 *   coat      the varnish's reflectance facing the lens (0.04 = a real clear coat; 0 = the old matte card)
 *   rough     the coat's roughness in a close (0.2 a hard gloss … 0.6 satin)
 *   roughFar  its roughness from `farAt` metres on: wider, so the sheen across a far stand is calm (no sparkle)
 *   coatFar   the share of the coat a far stand keeps (from farAt on): at full strength it greyed the black cards
 *             of a picture seen across the pitch
 *   thru      the share of the light on a card's far side that comes through white stock (inked faces pass less)
 *   tone      each card's own tone, ± this (print runs, wear)
 */
export const STOCK = { coat: 0.04, coatFar: 0.22, rough: 0.3, roughFar: 0.52, farAt: 70, thru: 0.09, tone: 0.08 };
/**
 * THE CROWD'S OWN SHADE (sweep 10, round 2: the wides). A seated fan is lit from above and in front: the head and
 * shoulders catch the floods, the chest, lap and legs sit in the shade of the row in front and of the neighbours, and a
 * card resting on the lap lies in that shade too. Before, every part took the same light, and from across the pitch
 * the resting crowd was a salt-and-pepper of white lap cards with no people in it.
 *   lap       the light left on a fan at lap height (1 = the old even body)
 *   y0 / y1   seat-space heights (m above the pan): `lap` below y0, full light from y1 (the shoulders are at 0.55)
 *   card      the light left on a card resting on the lap (1 = the old white speckle)
 *   from / to the shade fades in over these distances from the lens (m), so a close keeps the light it was approved with
 */
export const CROWD_SHADE = { lap: 0.45, y0: 0.2, y1: 0.58, card: 0.32, from: 9, to: 30 };
/**
 * THE HOLD'S UNEVENNESS (sweep 10, round 3: the critic: "matte, evenly lit, perfectly gridded tiles ... a seat-colour
 * display"). A stand of people does not hold ten thousand cards on one line: each fan's card sits a little higher or
 * lower and a little off square, and it stays there. Fixed per seat (a hash of the seat, never time: nothing jitters),
 * on raised cards only, and only from `from` m out to full at `to` m, so the closes (the intro's close, the seat's
 * point of view) keep the hold they were approved with.
 *   dy     the card's height, ± this much (m; a card is 0.34 m tall)
 *   roll   its lean in its own plane, ± this much (rad) on top of the hold's own ±0.065
 *   pitch  its tip toward or away from the field, ± this much (rad) on top of the hold's own ±0.085: with the varnish
 *          (STOCK.coat) it gives each card its own share of the sheen
 * `&sdheld=0`: the old even hold
 * The words stay whole (round 3, third builder): at dy 0.045 and pitch 0.06 a card that sat low showed its holder's
 * head over it and one that sat high the jacket under it, dark dashes between the rows that nicked the letters in the
 * middle distance (the bridge's US RICHER, 126.9). The height and the tip are what open the rows, so they are small;
 * the lean, which opens nothing, carries the unevenness. Raise `dy` or `pitch` again only with the lettered pictures
 * open beside the even hold.
 */
export const HELD = { dy: 0.018, roll: 0.05, pitch: 0.03, from: 14, to: 30 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdheld') === '0') Object.assign(HELD, { dy: 0, roll: 0, pitch: 0 });
/**
 * THE CROWD FROM THE STANDS' DISTANCE (sweep 10, round 4: the critic: "a black-and-white dither", "striped seat
 * rows"). A fan past the near rows was a card, an open tube and a bald skin ball: from an aerial the lit concrete tread
 * showed between every two rows (the stripes), nothing had shoulders to catch the key, and jackets from near black to
 * near white sat side by side at a pixel each (the dither). Now a far fan is a head with hair over shoulders with a
 * top, sitting with a lap that covers the tread, in clothes from a narrow palette:
 *   lap        the thighs: `w` across both, `h` thick, `len` forward from the hips (m); far fans one slab, mid fans two
 *              thighs of `r` (the near fans have had legs since sweep 9). In the lap's shade (CROWD_SHADE.lap)
 *   trunk      a far fan's torso: this many sides, closed over sloping shoulders (it was an open five-sided tube)
 *   hair       a head past the near rows has hair: over the crown from `y` m above the head's centre, further down
 *              at the back (`back`: m of hairline per m behind the centre) and a fringe in front (`front`)
 *   narrow     how far clothes' brightness is pulled toward `tone` by `to` m (0 = the whole palette, near black to
 *              near white; 1 = one tone); `tone` is the linear reflectance they gather round
 *   block      each section's own share of that tone, ± this (supporters sit together; 0 = every block the same)
 *   skinSat / skinDim   a far face keeps this much of its colour and light (FAN_RECEDE takes clothes to `sat` and
 *              `dim`): warm dots over cool shoulders are what says "people" at four pixels a head
 *   tread      the light left on the concrete tread between two rows of seated people, out of the aisles (they sit
 *              in each other's shade; sd-stadium.ts reads it; 1 = the lit grey stripes between the rows), fading in
 *              between `treadFrom` and `treadTo` m from the lens (CROWD_SHADE's distances: a close keeps its floor)
 *   lapCard    the light left on a card resting on a lap, on top of CROWD_SHADE.card (1 = as before: the brightest
 *              thing in every seat was the card on the knees)
 *   from / to  the palette and the lap card change over these distances from the lens (m); the mesh is the far and
 *              mid fans' at every distance
 * `&sdfar=0` on the page's address shows the crowd as it was (so does `&sdfolk=0`).
 */
export const FAR_FOLK = {
  on: FOLK.on && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdfar') === '0'),
  lap: { w: 0.36, h: 0.13, len: 0.47, r: 0.078 },
  trunk: 5,
  hair: { y: 0.04, back: 1.2, front: 0.3 },
  narrow: 0.6,
  tone: 0.065,
  block: 0.22,
  skinSat: 0.9,
  skinDim: 0.95,
  tread: 0.42,
  treadFrom: 9,
  treadTo: 30,
  lapCard: 0.55,
  from: 22,
  to: 60,
};
// `?sdwide=0`: the film before round 2's wides (WIDE_LOOK in sd-stadium-light.ts)
if (!WIDE_LOOK) Object.assign(CROWD_SHADE, { lap: 1, card: 1 });
else FAN_NEAR_DARK.keep = NEAR_DARK_KEEP_WIDE;

/**
 * The card section's shaders (builder B; internal to heroes/sd-cards.ts). Every fan and card is posed in the
 * vertex shader from time and the seat's state texel (prev ink, ink, when it changed, flags), so 100,000 seats
 * cost the CPU nothing per sub-frame; the fragment shader lights matte card stock, cloth, skin and hair with
 * the floodlight banks and the phone torches (cards are lit paper: nothing on a card emits light).
 */

export const CARDS_VERT = /* glsl */ `
precision highp float;
precision highp int;
attribute vec4 aSeat;   // seat pan centre (world), yaw (forward = (sin yaw, 0, cos yaw))
attribute vec4 aInfo;   // seat id, u, v, code (sec*10000 + row*100 + col)
attribute float aPart;
attribute vec2 aUV;
attribute vec4 aVis;   // how much of each pylon's light reaches this seat (A's seatVisibility: the balcony's shadow)

uniform highp sampler2D uState;
uniform float uStateW;
uniform float uTime, uFrameT;
uniform float uFlipDur, uRaiseDur;
uniform vec4 uWave[4];       // t0, speed (laps per second), startU, laps
uniform vec4 uWaveShape[4];  // amplitude, width (s), direction (+1 clockwise / -1), span (fraction of a lap it runs)
uniform vec4 uStand;         // fraction standing: from, to, t0, dur
uniform float uNearPass;
uniform float uBob;
uniform vec2 uCard;          // W, H
uniform float uHold;         // the card's held height above the pan (seated, metres)
uniform float uCloth;        // a close's lighter jacket mix: the share of the darkest jackets re-dressed (0 = none)
uniform float uNearDark;     // the fans by the lens as dark shapes (CardFrame.nearDark, FAN_NEAR_DARK)
uniform vec2 uChest;         // the fans within x m of the lens hold a raised card at the chest, fading over y m (CardFrame.chestNear)

varying vec3 vW;
varying vec3 vN;
varying vec3 vLocal;
varying vec3 vAlb;
flat varying float vPart;
flat varying float vFieldInk;
flat varying float vHolderInk;
flat varying float vFrontField;
flat varying float vTextFlip;
flat varying vec4 vCode;
flat varying float vSpec;
flat varying vec4 vVis;
varying float vShade;
flat varying vec3 vFwd;
flat varying float vGlint;
varying float vSeatY;
flat varying float vRaise;
flat varying vec3 vHair;
flat varying float vFarK;

const float PI = 3.14159265;
const float DOWN = 254.0;
const float EMPTY = 253.0;
const float STOCK = 11.0;

float hs(float id, float k) {
  uint x = uint(id) * 747796405u + uint(k) * 2891336453u + 12345u;
  x ^= x >> 16u; x *= 2246822519u; x ^= x >> 13u; x *= 3266489917u; x ^= x >> 16u;
  return float(x) * (1.0 / 4294967295.0);
}
/** value noise along a row (x ≥ 0) */
float rowNoise(float x, float key) {
  float i = floor(x), f = fract(x);
  return mix(hs(mod(key, 4096.0) * 128.0 + i, 33.0), hs(mod(key, 4096.0) * 128.0 + i + 1.0, 33.0), f * f * (3.0 - 2.0 * f));
}
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }

// a flip about the card's own x axis: 0 → π with a little rock past flat and a settle
float flipAngle(float age) {
  if (age <= 0.0) return 0.0;
  float x = age / uFlipDur;
  if (x < 1.0) { float e = 1.0 - pow(max(1.0 - x, 0.0), 3.0); return PI * e * 1.07; }
  float y = age - uFlipDur;
  return PI * (1.0 + 0.07 * exp(-y * 13.0) * cos(y * 28.0));
}

float standAt(float thr) {
  float a = uStand.x, b = uStand.y;
  if (abs(b - a) < 1e-4) return thr < a ? 1.0 : 0.0;
  float tc = uStand.z + uStand.w * (thr - a) / (b - a);
  float k = clamp((uTime - tc) / 0.55, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  if (b > a) { if (thr < a) return 1.0; if (thr > b) return 0.0; return k; }
  if (thr < b) return 1.0; if (thr > a) return 0.0; return 1.0 - k;
}

float waveAt(int i, float u) {
  vec4 w = uWave[i]; vec4 sh = uWaveShape[i];
  if (sh.x <= 0.0 || w.y <= 0.0) return 0.0;
  float d = fract((u - w.z) * sh.z);
  if (d > sh.w) return 0.0;
  float k = floor((uTime - w.x) * w.y - d + 0.5);
  float best = 0.0;
  for (int j = -1; j <= 1; j++) {
    float kk = k + float(j);
    if (kk < 0.0 || kk > w.w - 1.0) continue;
    float ta = w.x + (d + kk) / w.y;
    float x = (uTime - ta) / sh.y;
    best = max(best, exp(-x * x));
  }
  return best * sh.x;
}

// two-bone IK: shoulder S, wrist Wr, bone lengths a, b, a pole (out and down) → the elbow
vec3 elbow(vec3 S, vec3 Wr, float a, float b, vec3 pole) {
  vec3 d = Wr - S;
  float L = clamp(length(d), 0.05, a + b - 0.002);
  vec3 dir = normalize(d);
  vec3 p = normalize(pole - dir * dot(pole, dir));
  float x = (a * a - b * b + L * L) / (2.0 * L);
  float h = sqrt(max(a * a - x * x, 0.0));
  return S + dir * x + p * h;
}

void segment(vec3 A, vec3 B, vec3 pole, out vec3 P, out vec3 Nn) {
  vec3 ax = B - A;
  float len = length(ax);
  vec3 an = ax / max(len, 1e-4);
  vec3 bx = normalize(cross(an, pole));
  vec3 bz = cross(bx, an);
  P = A + an * (position.y * len) + bx * position.x + bz * position.z;
  Nn = normalize(bx * normal.x + an * normal.y + bz * normal.z);
}

void main() {
  float id = aInfo.x;
  vec4 st = texelFetch(uState, ivec2(int(mod(id, uStateW)), int(floor(id / uStateW))), 0);
  float prev = st.r, cur = st.g, chRel = st.b, flags = st.a;
  float isNear = mod(flags, 2.0);
  float parity = mod(floor(flags / 2.0), 2.0);
  float part = aPart;
  vPart = part;
  if (abs(isNear - uNearPass) > 0.5 || cur == EMPTY) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }

  float hA = hs(id, 1.0), hB = hs(id, 2.0), hC = hs(id, 3.0), hD = hs(id, 4.0), hE = hs(id, 5.0);
  bool child = hs(id, 11.0) < 0.012;
  float sc = child ? 0.7 : 0.93 + 0.14 * hA;

  // ---- the card's state: raised or down, flipping or settled, which ink faces the field
  float age = (uTime - uFrameT) - chRel;
  bool toDown = cur == DOWN;
  bool fromDown = prev == DOWN;
  float ra = clamp(age / uRaiseDur, 0.0, 1.0);
  float rs = ra * ra * (3.0 - 2.0 * ra);
  float raise = 1.0;
  float fieldInk = cur;
  float angle = parity * PI;
  if (toDown) { raise = fromDown ? 0.0 : 1.0 - rs; fieldInk = fromDown ? 1.0 : prev; }
  else if (fromDown) { raise = rs; fieldInk = cur; }
  else if (prev != cur && age < uFlipDur + 0.6) {
    float fa = flipAngle(age);
    angle = (parity - 1.0) * PI + fa;
    fieldInk = fa < PI * 0.5 ? prev : cur;
  }
  // a card turning catches the lamps for a moment: the flip runs across a picture as a shimmer (FLIP_GLINT)
  vGlint = (prev != cur && !toDown && !fromDown && age > 0.0 && age < uFlipDur) ? sin(age / uFlipDur * PI) : 0.0;
  bool upside = hs(id, 12.0) < 0.0016;
  vFieldInk = upside ? STOCK : fieldInk;
  vHolderInk = upside ? fieldInk : STOCK;
  float ca = cos(angle);
  vFrontField = ca > 0.0 ? 1.0 : 0.0;
  vTextFlip = ca > 0.0 ? 0.0 : 1.0;
  vCode = vec4(floor(aInfo.w / 10000.0), mod(floor(aInfo.w / 100.0), 100.0), mod(aInfo.w, 100.0), id);

  // ---- the body: standing, the wave, a little life
  float wv = max(max(waveAt(0, aInfo.y), waveAt(1, aInfo.y)), max(waveAt(2, aInfo.y), waveAt(3, aInfo.y)));
  float standL = max(standAt(hs(id, 21.0)), wv * 0.95);
  float up = standL * 0.42 * sc;
  float t = uTime;
  float bob = uBob * (0.009 * sin(t * (2.1 + hC * 1.7) + hD * 40.0) + 0.006 * sin(t * (0.9 + hE) + hA * 30.0));
  // the row's drift and sway (ROW_DRIFT): smooth along the row, so neighbours keep the gap between their cards
  float rowKey = floor(aInfo.w / 100.0);
  float col = mod(aInfo.w, 100.0);
  float drift = ${f4(ROW_DRIFT.amp)} * (2.0 * rowNoise(col * ${f4(ROW_DRIFT.perSeat)}, rowKey) - 1.0);
  float sway = uBob * 0.012 * sin(t * (0.7 + hs(rowKey, 32.0) * 0.6) + col * ${f4(ROW_DRIFT.swayStep)} + hs(rowKey, 34.0) * 50.0);

  // the card: up in front of the face (tilted back a touch to the far stand), or flat on the lap
  // (a close in front of the crowd: the near fans hold it at the chest, their faces over it: CHEST_HOLD)
  float chest = uChest.x > 0.0 ? 1.0 - smoothstep(uChest.x, uChest.x + uChest.y, length(cameraPosition - aSeat.xyz)) : 0.0;
  vec3 cUp = vec3(drift + sway, mix(uHold, ${f4(CHEST_HOLD.y)}, chest) * sc + up + wv * 0.34 + bob, mix(0.3, ${f4(CHEST_HOLD.z)}, chest) + standL * 0.05 + wv * 0.05);
  // the hold's own unevenness (HELD): fixed per seat, away from the lens only
  float heldK = smoothstep(${f4(HELD.from)}, ${f4(HELD.to)}, length(cameraPosition - aSeat.xyz));
  cUp.y += (hs(id, 41.0) - 0.5) * ${f4(2 * HELD.dy)} * heldK;
  vec3 cDown = vec3(0.0, 0.17 * sc, 0.33);
  vec3 C = mix(cDown, cUp, raise) + vec3(0.0, sin(raise * PI) * 0.06, sin(raise * PI) * 0.04);
  float pitch = mix(-PI * 0.5, mix(-0.1, ${f4(CHEST_HOLD.pitch)}, chest) + (hC - 0.5) * 0.17 - wv * 0.35, raise) + angle;
  pitch += (hs(id, 43.0) - 0.5) * ${f4(2 * HELD.pitch)} * heldK * raise;
  float roll = (hD - 0.5) * 0.13 + (hs(id, 42.0) - 0.5) * ${f4(2 * HELD.roll)} * heldK + (child && hs(id, 13.0) < 0.5 ? PI * 0.5 : 0.0) + sway * 1.5;
  float yawC = (hE - 0.5) * 0.15;
  mat3 Rc = rotY(yawC) * rotZ(roll) * rotX(pitch);

  vec3 P, Nn;
  float W = uCard.x;
  vLocal = position;
  if (part < 2.5) {
    // the card stock, bowed toward the field
    vec3 p = position;
    float s = ca > 0.0 ? 1.0 : -1.0;
    float B = 0.011;
    float xx = 2.0 * p.x / W;
    p.z += s * B * (1.0 - xx * xx);
    vec3 n = normal;
    if (part < 1.5) { float fp = -8.0 * B * p.x / (W * W) * s; n = normalize(vec3(-fp * n.z, 0.0, n.z)); }
    P = C + Rc * p;
    Nn = Rc * n;
  } else if (part > 9.5 && part < 11.5) {
    // hands at the grips (on the line through the card's side edges, so a flip turns them with it)
    vec3 G = C + Rc * vec3((part < 10.5 ? 0.5 : -0.5) * W, 0.0, 0.0);
    P = G + Rc * position;
    Nn = Rc * normal;
  } else if (part > 5.5 && part < 9.5) {
    // arms: shoulder → elbow → wrist (two-bone IK; the elbow out and down)
    float side = part < 7.5 ? 1.0 : -1.0;
    vec3 S = vec3(side * 0.185 * sc, 0.555 * sc + up, -0.01 + standL * 0.02);
    vec3 G = C + Rc * vec3(side * 0.5 * W, 0.0, 0.0);
    vec3 Wr = G + Rc * vec3(side * 0.04, -0.008, -0.012);
    vec3 pole = vec3(side * 0.9, -1.0, -0.35);
    vec3 E = elbow(S, Wr, 0.29 * sc, 0.27 * sc, pole);
    bool upper = part == 6.0 || part == 8.0;
    segment(upper ? S : E, upper ? E : Wr, pole, P, Nn);
  } else {
    // the body in seat space: lean in when the card is up, stand, nod
    vec3 p = position * vec3(sc);
    vec3 n = normal;
    if (part == 12.0) {
      // thighs: forward from the hips seated, down when standing
      vec3 hip = vec3(p.x, 0.07 * sc, 0.0);
      mat3 r = rotX(standL * PI * 0.5);
      p = hip + r * (p - hip);
      n = r * n;
    } else if (part == 30.0) {
      // shins: hang from the knee wherever the thigh's turn takes it (standing, straight down under it)
      vec3 hip = vec3(0.0, 0.07 * sc, 0.0);
      vec3 knee = vec3(0.0, 0.07 * sc, 0.44 * sc);
      p += hip + rotX(standL * PI * 0.5) * (knee - hip) - knee;
    } else {
      float lean = 0.06 + 0.06 * raise - standL * 0.04;
      vec3 piv = vec3(0.0, 0.05 * sc, 0.0);
      mat3 r = rotX(lean) * rotZ(sway * 1.2);
      bool headPart = part == 4.0 || part == 5.0 || (part >= 20.0 && part <= 25.0) || part == 28.0 || part == 29.0;
      if (headPart) {
        vec3 nk = vec3(0.0, 0.66 * sc, 0.0);
        mat3 rh = rotY((hA - 0.5) * 0.5 + sin(t * 0.37 + hB * 9.0) * 0.08 * uBob) * rotX(-0.12 * raise + (hC - 0.5) * 0.2);
        if (part == 24.0 && hs(id, 35.0) < 0.4) rh = rh * rotY(PI);
        p = nk + rh * (p - nk);
        n = rh * n;
      }
      p = piv + r * (p - piv);
      n = r * n;
    }
    P = p + vec3(0.0, up, standL * 0.02);
    Nn = n;
  }

  // ---- which pieces this fan wears
  float style = hs(id, 31.0);
  bool beanie = style < 0.15, cap = style >= 0.15 && style < 0.26, hood = style >= 0.26 && style < 0.35;
  bool hat = beanie || cap || hood;
  bool show = true;
  if (part == 20.0) show = hs(id, 32.0) < 0.33 && !hood;
  else if (part == 28.0) show = hs(id, 33.0) < 0.12 && !hat;
  else if (part == 21.0) show = beanie;
  else if (part == 22.0) show = beanie && hs(id, 34.0) < 0.55;
  else if (part == 23.0 || part == 24.0) show = cap;
  else if (part == 25.0) show = hood;
  else if (part == 26.0) show = hs(id, 36.0) < 0.1;
  else if (part == 27.0) show = hs(id, 37.0) < 0.22 && !hood;
  if (!show) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }

  // ---- colours (sRGB → linear)
  vec3 skins[6] = vec3[6](vec3(0.95, 0.79, 0.65), vec3(0.88, 0.67, 0.53), vec3(0.78, 0.53, 0.39), vec3(0.62, 0.42, 0.28), vec3(0.45, 0.29, 0.18), vec3(0.33, 0.2, 0.13));
  vec3 cloth[14] = vec3[14](vec3(0.12, 0.15, 0.22), vec3(0.17, 0.17, 0.18), vec3(0.08, 0.08, 0.09), vec3(0.29, 0.29, 0.18), vec3(0.35, 0.12, 0.13), vec3(0.23, 0.29, 0.4),
    vec3(0.54, 0.46, 0.34), vec3(0.42, 0.42, 0.44), vec3(0.12, 0.23, 0.16), vec3(0.29, 0.2, 0.15), vec3(0.54, 0.23, 0.12), vec3(0.66, 0.53, 0.16), vec3(0.79, 0.64, 0.12), vec3(0.85, 0.84, 0.82));
  vec3 hairs[6] = vec3[6](vec3(0.08, 0.07, 0.06), vec3(0.18, 0.12, 0.08), vec3(0.31, 0.2, 0.13), vec3(0.66, 0.53, 0.31), vec3(0.56, 0.54, 0.52), vec3(0.48, 0.2, 0.09));
  vec3 brights[8] = vec3[8](vec3(0.7, 0.12, 0.1), vec3(0.79, 0.62, 0.1), vec3(0.1, 0.2, 0.42), vec3(0.15, 0.4, 0.22), vec3(0.85, 0.84, 0.8), vec3(0.08, 0.08, 0.09), vec3(0.85, 0.42, 0.12), vec3(0.4, 0.22, 0.5));
  vec3 skin = skins[int(hs(id, 40.0) * 5.999)];
  float hc = hs(id, 41.0);
  int ji = int(min(hc * hc * 1.25, 0.9999) * 13.999);
  // a close's lighter mix (CardLights.cloth): this share of the three darkest jackets (~41% of the fans, 1-2.5%
  // reflectance: black between the cards under one bank) re-dressed in one of the lighter eleven; the rest unchanged
  if (ji < 3 && hs(id, 49.0) < uCloth) ji = 3 + int(hs(id, 50.0) * 10.999);
  vec3 jacket = cloth[ji];
  vec3 hairC = hairs[int(hs(id, 42.0) * 5.999)];
  vec3 hatC = brights[int(hs(id, 43.0) * 7.999)];
  vec3 alb = jacket;
  float spec = 0.012;
  if (part == 4.0 || part == 13.0) alb = skin;
  else if (part == 29.0) { alb = vec3(0.035, 0.028, 0.026); spec = 0.02; }
  else if (part == 5.0 || part == 20.0 || part == 28.0) { alb = hs(id, 38.0) < 0.06 && !hat ? skin : hairC; spec = 0.04; }
  else if (part == 21.0 || part == 22.0 || part == 23.0 || part == 24.0 || part == 25.0) alb = part == 25.0 ? jacket : hatC;
  else if (part == 26.0) { bool clear = hs(id, 39.0) < 0.6; alb = clear ? vec3(0.62, 0.66, 0.7) : brights[int(hs(id, 44.0) * 3.999)]; spec = clear ? 0.35 : 0.2; }
  // a rain poncho (it rained earlier): the jacket and sleeves in thin plastic, clear over the clothes or coloured
  if (hs(id, 36.0) < 0.07 && (part == 3.0 || (part > 5.5 && part < 9.5))) {
    bool clear = hs(id, 39.0) < 0.55;
    alb = clear ? mix(jacket, vec3(0.7, 0.74, 0.78), 0.45) : brights[int(hs(id, 44.0) * 3.999)];
    spec = clear ? 0.4 : 0.22;
  }
  else if (part == 27.0) alb = brights[int(hs(id, 45.0) * 7.999)];
  else if (part == 12.0 || part == 30.0) alb = mix(vec3(0.16, 0.2, 0.3), vec3(0.09, 0.09, 0.1), step(0.5, hs(id, 46.0)));
  // hands: 18% in black gloves; in a close's lighter mix (CardLights.cloth) that share of them in grey knit or tan
  // leather instead (a black glove at a card's corner read as part of a black cross between the cards)
  else if (part > 9.5 && part < 11.5) alb = hs(id, 47.0) < 0.18 ? (hs(id, 49.0) < uCloth ? (hs(id, 51.0) < 0.5 ? vec3(0.42, 0.42, 0.44) : vec3(0.54, 0.44, 0.32)) : vec3(0.07, 0.07, 0.08)) : skin;
  else if (part < 2.5) { alb = vec3(1.0); spec = 0.01; }
  vec3 lalb = srgb(alb);
  float lum = dot(lalb, vec3(0.2126, 0.7152, 0.0722));
  // real clothes under floodlight are less saturated than a palette: pull the fans toward grey a little
  vAlb = part < 2.5 ? vec3(1.0 + ${f4(STOCK.tone)} * (2.0 * hs(id, 48.0) - 1.0)) : mix(vec3(lum), lalb, 0.78) * (0.85 + 0.3 * hs(id, 48.0 + part));
  vSpec = spec;
  vVis = aVis;
  // a fan holding the card up is in its shadow (and the row in front's): the grout between the cards reads dark
  vShade = part < 2.5 || (part > 9.5 && part < 11.5) ? 0.0 : raise * (1.0 - 0.8 * chest);
  vFwd = vec3(sin(aSeat.w), 0.0, cos(aSeat.w));
  // the height on the seated body (without the lift of standing), and how far the card is raised (CROWD_SHADE)
  vSeatY = P.y - up;
  vRaise = raise;

  vec3 seat = aSeat.xyz;
  mat3 Ry = rotY(aSeat.w);
  vec3 w = seat + Ry * P;
  vW = w;
  // far fans are a dark, quiet crowd (FAN_RECEDE): the stunt's cards are what reads from across the field; up close they
  // keep their colours
  vHair = vec3(0.0);
  vFarK = 0.0;
  if (part >= 2.5) {
    float far = smoothstep(${f4(FAN_RECEDE.from)}, ${f4(FAN_RECEDE.to)}, length(cameraPosition - w));
    vec3 farAlb = mix(vec3(dot(vAlb, vec3(0.2126, 0.7152, 0.0722))), vAlb, ${f4(FAN_RECEDE.sat)}) * ${f4(FAN_RECEDE.dim)};
${FAR_FOLK.on ? `
    // (FAR_FOLK) the crowd from the stands' distance: clothes gather round one tone (a block's own), faces stay warm
    float farF = smoothstep(${f4(FAR_FOLK.from)}, ${f4(FAR_FOLK.to)}, length(cameraPosition - w));
    bool hands = part > 9.5 && part < 11.5;
    bool hairy = part == 5.0 || part == 20.0 || part == 28.0;
    if (part == 4.0 || part == 13.0) {
      farAlb = mix(farAlb, mix(vec3(dot(vAlb, vec3(0.2126, 0.7152, 0.0722))), vAlb, ${f4(FAR_FOLK.skinSat)}) * ${f4(FAR_FOLK.skinDim)}, farF);
    } else if (!hands && !hairy) {
      float fl = max(dot(farAlb, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float tone = ${f4(FAR_FOLK.tone)} * (1.0 + ${f4(FAR_FOLK.block)} * (2.0 * hs(floor(aInfo.w / 10000.0), 61.0) - 1.0));
      // legs are darker cloth than jackets: they gather round a lower tone
      if (part == 12.0 || part == 30.0) tone *= 0.5;
      farAlb *= mix(1.0, tone * pow(fl / tone, ${f4(1 - FAR_FOLK.narrow)}) / fl, farF);
    }
    // the hair a head past the near rows wears (painted on the head in the fragment shader), receding as hair does
    if (part == 4.0) {
      vec3 hl = srgb(hs(id, 38.0) < 0.06 && !hat ? skin : hairC);
      hl = mix(vec3(dot(hl, vec3(0.2126, 0.7152, 0.0722))), hl, 0.78) * (0.85 + 0.3 * hs(id, 53.0));
      vHair = mix(hl, mix(vec3(dot(hl, vec3(0.2126, 0.7152, 0.0722))), hl, ${f4(FAN_RECEDE.sat)}) * ${f4(FAN_RECEDE.dim)}, far);
    }
    vFarK = farF;
` : ''}
    vAlb = mix(vAlb, farAlb, far);
    if (uNearDark > 0.0) {
      float keep = mix(${f4(FAN_NEAR_DARK.keep)}, 1.0, 1.0 - uNearDark * (1.0 - smoothstep(${f4(FAN_NEAR_DARK.from)}, ${f4(FAN_NEAR_DARK.to)}, length(cameraPosition - w))));
      vAlb *= keep;
      vHair *= keep;
      vSpec *= keep * keep;
    }
  } else vFarK = ${FAR_FOLK.on ? `smoothstep(${f4(FAR_FOLK.from)}, ${f4(FAR_FOLK.to)}, length(cameraPosition - w))` : '0.0'};
  vN = normalize(Ry * Nn);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

export const CARDS_FRAG = /* glsl */ `
precision highp float;
${FOLK.on ? '#define FOLK 1' : ''}
${FAR_FOLK.on ? '#define FAR_FOLK 1' : ''}
uniform vec3 uInk[12];
uniform vec3 uTorchPos[24];
uniform vec3 uTorchCol[24];
uniform int uTorchN;
uniform float uLight;
uniform float uShadeK;       // a close's scale on the held card's shadow on its holder (CardLights.shade, 1 = as the wides)
uniform float uFanK;         // the light left on the fans alone (CardLights.fans, 1 = all of it)
uniform float uFill;         // a close's soft fill on the fans from the pitch side (CardLights.fill, 0 = as the wides)
uniform vec2 uCard;
uniform sampler2D uGlyphs;
uniform vec3 uStencilInk;
${SDL_GLSL}

varying vec3 vW;
varying vec3 vN;
varying vec3 vLocal;
varying vec3 vAlb;
flat varying float vPart;
flat varying float vFieldInk;
flat varying float vHolderInk;
flat varying float vFrontField;
flat varying float vTextFlip;
flat varying vec4 vCode;
flat varying float vSpec;
flat varying vec4 vVis;
varying float vShade;
flat varying vec3 vFwd;
flat varying float vGlint;
varying float vSeatY;
flat varying float vRaise;
flat varying vec3 vHair;
flat varying float vFarK;

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
vec3 ink(float i) { int k = int(clamp(i, 0.0, 11.0) + 0.5); return uInk[k]; }

#ifdef NEAR
float ndig(float n) { return n >= 100.0 ? 3.0 : (n >= 10.0 ? 2.0 : 1.0); }
float digitOf(float n, float nd, float j) { return mod(floor(n / pow(10.0, nd - 1.0 - j) + 1e-3), 10.0); }
// glyph atlas: 0-9, S E C R O W A T ·, space (20 cells)
float code1(float k, float sec) {
  if (k < 0.5) return 10.0; if (k < 1.5) return 11.0; if (k < 2.5) return 12.0; if (k < 3.5) return 19.0;
  return digitOf(sec, ndig(sec), k - 4.0);
}
float code2(float k, float row, float col) {
  if (k < 0.5) return 13.0; if (k < 1.5) return 14.0; if (k < 2.5) return 15.0; if (k < 3.5) return 19.0;
  k -= 4.0; float nr = ndig(row);
  if (k < nr - 0.5) return digitOf(row, nr, k);
  k -= nr;
  if (k < 0.5) return 19.0; if (k < 1.5) return 18.0; if (k < 2.5) return 19.0; if (k < 3.5) return 10.0; if (k < 4.5) return 11.0; if (k < 5.5) return 16.0; if (k < 6.5) return 17.0; if (k < 7.5) return 19.0;
  k -= 8.0; return digitOf(col, ndig(col), k);
}
float glyph(float code, vec2 g) {
  if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0) return 0.0;
  return texture(uGlyphs, vec2((code + 0.08 + g.x * 0.84) / 20.0, g.y)).a;
}
// the stencilled SEC / ROW · SEAT on the holder's side; q in metres, as the holder reads it
float stencil(vec2 q) {
  float sec = vCode.x, row = vCode.y, col = vCode.z;
  float a = 0.0;
  // line 1: SEC nn
  float n1 = 4.0 + ndig(sec);
  vec2 c1 = vec2(0.03, 0.044);
  vec2 o1 = vec2(-n1 * c1.x * 0.5, 0.015);
  float k1 = floor((q.x - o1.x) / c1.x);
  if (k1 >= 0.0 && k1 < n1) a = max(a, glyph(code1(k1, sec), vec2((q.x - o1.x) / c1.x - k1, (q.y - o1.y) / c1.y)));
  // line 2: ROW nn · SEAT nn
  float n2 = 4.0 + ndig(row) + 8.0 + ndig(col);
  vec2 c2 = vec2(0.0175, 0.026);
  vec2 o2 = vec2(-n2 * c2.x * 0.5, -0.05);
  float k2 = floor((q.x - o2.x) / c2.x);
  if (k2 >= 0.0 && k2 < n2) a = max(a, glyph(code2(k2, row, col), vec2((q.x - o2.x) / c2.x - k2, (q.y - o2.y) / c2.y)));
  return a;
}
#endif

void main() {
  float part = vPart;
  // the card's two faces are 3.5 mm apart: each is one-sided (the far face never fights the near one)
  if (part < 2.5 && !gl_FrontFacing) discard;
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  bool isCard = part < 2.5;
  vec3 alb = vAlb;
  float spec = vSpec;
  float specPow = 10.0;
  // (FOLK) a hair's strand value, a cloth's fuzz, the fine detail's share at this distance
  float strand = 0.5;
  float fuzz = 0.0;
  float fDet = 1.0 - smoothstep(${f4(FOLK.detailFrom)}, ${f4(FOLK.detailTo)}, length(cameraPosition - vW));
  if (part < 1.5) {
    bool front = part < 0.5;
    bool field = front == (vFrontField > 0.5);
    float k = field ? vFieldInk : vHolderInk;
    alb = ink(k) * vAlb;
    // the stock's fibre and a little press mottle
    float f = vn(vLocal.xy * 380.0) * 0.6 + vn(vLocal.xy * 90.0 + 7.0) * 0.4;
    alb *= 0.94 + 0.1 * f;
    specPow = 14.0;
#ifdef NEAR
    if (!field && k > 10.5) {
      // as the holder reads it: their right is the card's −x (a flip about the card's x axis turns the text upside
      // down, never mirrors it)
      vec2 q = vec2(-vLocal.x, vTextFlip > 0.5 ? -vLocal.y : vLocal.y);
      float s = stencil(q);
      // sprayed stencil: soft edges, a little overspray
      alb = mix(alb, uStencilInk, s * (0.86 + 0.14 * vn(vLocal.xy * 900.0)));
    }
#endif
  } else if (part < 2.5) {
    alb = vec3(0.78, 0.76, 0.72) * vAlb;
  } else {
    // the fans' materials (they matter in close shots from behind: hair, knit, cloth, plastic)
    vec3 q = vLocal;
    float a = atan(q.x, q.z);
#ifdef FAR_FOLK
#ifndef NEAR
    if (part == 4.0) {
      // (FAR_FOLK) a head past the near rows has hair: the crown, the back, a fringe (the mid fans' cap sits over it)
      vec3 hh = q - vec3(0.0, 0.8, 0.008);
      float line = ${f4(FAR_FOLK.hair.y)} - ${f4(FAR_FOLK.hair.back)} * max(-hh.z, 0.0) + ${f4(FAR_FOLK.hair.front)} * max(hh.z, 0.0);
      alb = mix(alb, vHair, smoothstep(-0.012, 0.012, hh.y - line));
    }
#endif
#endif
#ifdef FOLK
    if (part == 4.0) {
      // (FOLK) a face has shade and warmth: the fringe's or the cuff's shadow on the forehead, warmer cheeks
      vec3 hh = q - vec3(0.0, 0.8, 0.008);
      float fore = smoothstep(0.036, 0.085, hh.y) * smoothstep(-0.02, 0.05, hh.z);
      alb *= 1.0 - ${f4(FOLK.brow)} * fore;
      float cheek = (1.0 - smoothstep(0.0, 0.036, length(vec2(abs(hh.x) - 0.046, hh.y + 0.024)))) * step(0.03, hh.z);
      alb = mix(alb, alb * vec3(1.14, 0.9, 0.86), ${f4(FOLK.blush)} * cheek);
    }
#endif
    if (part == 5.0 || part == 20.0 || part == 28.0) {
      // hair: strands combed back and down, darker at the roots, a sheen along them
      float st = vn(vec2(a * 34.0, q.y * 7.0)) * 0.55 + vn(vec2(a * 95.0, q.y * 16.0)) * 0.45;
      alb *= 0.55 + 0.75 * st;
      strand = st;
      spec *= 0.6 + 1.6 * st;
      specPow = 22.0;
    } else if (part == 21.0 || part == 22.0) {
      // knit: ribs round the beanie, a pom's fluff
      float rib = 0.5 + 0.5 * sin(a * 26.0);
      alb *= 0.78 + 0.3 * rib + 0.12 * vn(q.xy * 400.0);
      fuzz = 1.0;
    } else if (part == 26.0) {
      // a rain poncho: thin plastic, creased, glossy
      alb *= 0.85 + 0.25 * vn(vec2(a * 6.0, q.y * 18.0));
      specPow = 60.0;
    } else if (part == 4.0) {
#ifdef NEAR
      // a face (the near fans face the lens in a few shots: the rows behind her in the quarter's point of view; a
      // blank head read as a mannequin, the polish pass): two eyes, the brows' shadow, a mouth; seat space, the fan
      // facing +z, the head's centre at FACE.c
      vec3 h = q - vec3(0.0, 0.8, 0.008);
      if (h.z > 0.045) {
        float eye = 1.0 - smoothstep(0.55, 1.0, length(vec2(abs(h.x) - 0.031, h.y - 0.012) / vec2(0.0105, 0.0078)));
        float brow = 0.45 * (1.0 - smoothstep(0.55, 1.0, length(vec2(abs(h.x) - 0.031, h.y - 0.03) / vec2(0.017, 0.0045))));
        float mouth = 0.5 * (1.0 - smoothstep(0.5, 1.0, length(vec2(h.x, h.y + 0.042) / vec2(0.02, 0.0045))));
        alb *= 1.0 - 0.82 * max(eye, max(brow, mouth));
      }
#endif
    } else if (part != 4.0 && part != 13.0 && !(part > 9.5 && part < 11.5)) {
      // cloth: soft folds and a weave
      float f = vn(q.xy * 13.0 + q.z * 7.0) * 0.55 + vn(vec2(q.y * 31.0, a * 4.0)) * 0.45;
      alb *= 0.8 + 0.34 * f + 0.08 * vn(q.xy * 520.0);
#ifdef FOLK
      // (FOLK) what the jacket is made of, a fan's own: quilted down, ribbed knit or fleece, or the plain shell
      bool sleeve = part > 5.5 && part < 9.5;
      if (part == 3.0 || sleeve) {
        float gt = fract(sin(vCode.w * 12.9898 + 4.1) * 43758.5453);
        // metres along the garment (a sleeve's bone is a unit long in its own space: about 0.3 m)
        float along = sleeve ? q.y * 0.3 : q.y;
        if (gt < ${f4(FOLK.puffer)}) {
          // (the seams stop at the shoulder line: on the shoulders' flat top and the collar one seam is a ring round
          // the neck, and under the key it read as a white zigzag at the foot of the intro's close)
          float qk = fDet * (sleeve ? 1.0 : 1.0 - smoothstep(0.52, 0.575, q.y));
          float ph = along / ${f4(FOLK.baffle)};
          float sd = abs(fract(ph) - 0.5) * 2.0;
          alb *= 1.0 - ${f4(FOLK.quilt)} * qk * smoothstep(0.72, 1.0, sd);
          // the down bulges between the seams: the surface tips up over a seam and down under it
          // (the trunk only: a sleeve's seams are rings round a bone that points anywhere, and tipped the same way
          // they lit up as a chain of white rings on the forearms under the key; a sleeve keeps its seams' shade)
          if (!sleeve) {
            N = normalize(N + vec3(0.0, -${f4(FOLK.bulge)} * qk * sin(fract(ph) * 6.2832), 0.0));
            spec = mix(spec, ${f4(FOLK.shell)}, 0.7 * qk);
            specPow = 16.0;
          }
        } else if (gt < ${f4(FOLK.puffer + FOLK.knit)}) {
          float rib = 0.5 + 0.5 * sin(a * (sleeve ? 9.0 : 46.0));
          alb *= 1.0 - 0.17 * fDet * rib;
          fuzz = 1.0;
        } else fuzz = 0.45;
        if (part == 3.0) {
          float zip = (1.0 - smoothstep(0.004, 0.0095, abs(q.x))) * step(0.0, q.z) * smoothstep(0.1, 0.17, q.y);
          alb *= 1.0 - ${f4(FOLK.zip)} * fDet * zip;
        }
      } else if (part == 27.0 || part == 25.0) fuzz = 1.0;
#endif
    }
  }
  // the stadium's floodlights (A's shared light: the banks, the extra lamps), the paper matte with a faint sheen
  vec3 dif, spc, coat, back;
  // (the card's varnish: STOCK; wider with distance so a far stand's sheen is calm)
  float farK = smoothstep(6.0, ${f4(STOCK.farAt)}, length(cameraPosition - vW));
  float rough = mix(${f4(STOCK.rough)}, ${f4(STOCK.roughFar)}, farK);
  sdlShadeC(vW, N, V, specPow, vVis, rough, ${f4(STOCK.coat)}, dif, spc, coat, back);
  coat *= mix(1.0, ${f4(STOCK.coatFar)}, farK);
  // a close's fill (CardLights.fill): the lit bowl's bounce from the pitch side on the fans, soft (wrapped round the
  // body), a little warm from the grass and the stands' cards
  if (!isCard && uFill > 0.0) dif += uFill * vec3(1.0, 0.96, 0.9) * (0.35 + 0.65 * clamp(0.5 + 0.5 * dot(N, vFwd), 0.0, 1.0));
  vec3 col = (alb * dif * (1.0 / 3.14159265) + spc * spec) * uLight;
  // the stock: the varnish's highlight, and the lamps behind the card glowing through the board (tinted by its inks)
  if (part < 1.5) col += (coat + sqrt(alb) * alb * back * (${f4(STOCK.thru)} / 3.14159265)) * uLight;
  // the card held up shades its holder's face and chest, and the row in front shades the lap: from across the field
  // the gaps between the cards are dark grout, so a black or sea-blue picture reads as cards, not as the crowd
  if (!isCard) col *= 1.0 - vShade * uShadeK * (0.45 + 0.4 * smoothstep(-0.3, 0.5, dot(N, vFwd)));
  // the crowd's own shade (CROWD_SHADE): the lap and legs in the shade of the row in front, a resting card with them
  {
    float cs = smoothstep(${f4(CROWD_SHADE.from)}, ${f4(CROWD_SHADE.to)}, length(cameraPosition - vW));
    if (isCard) col *= mix(1.0, mix(${f4(CROWD_SHADE.card)} * mix(1.0, ${f4(FAR_FOLK.on ? FAR_FOLK.lapCard : 1)}, vFarK), 1.0, vRaise), cs);
    else col *= mix(1.0, mix(${f4(CROWD_SHADE.lap)}, 1.0, smoothstep(${f4(CROWD_SHADE.y0)}, ${f4(CROWD_SHADE.y1)}, vSeatY)), cs);
  }
#ifdef FOLK
  if (!isCard) {
    // (FOLK) what faces down is in the body's own shade; cloth's fibres catch the light toward its edges
    col *= mix(${f4(FOLK.under)}, 1.0, smoothstep(-0.9, 0.25, N.y));
    col *= 1.0 + ${f4(FOLK.fuzz)} * fuzz * pow(1.0 - max(dot(N, V), 0.0), 2.5);
  }
#endif
  if (!isCard) {
    // cloth and hair catch the floodlight round their edges (silhouettes against the lamps)
    for (int i = 0; i < SDL_PYL; i++) {
      vec3 L; vec3 E = sdlE(i, vW, L);
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(-V, L), 0.0);
      col += E * alb * rim * 0.22 * uLight * vVis[i];
#ifdef FOLK
      float nlF = dot(N, L);
      if (part == 4.0 || part == 13.0) {
        // (FOLK) skin: the lamp's light carried past the shadow's edge, warm
        float wr = max((nlF + ${f4(FOLK.skinWrap)}) / ${f4(1 + FOLK.skinWrap)}, 0.0) - max(nlF, 0.0);
        col += E * alb * vec3(${FOLK.skinTint.map(f4).join(', ')}) * (wr * ${f4(FOLK.skinGain / Math.PI)}) * uLight * vVis[i];
      } else if (part == 5.0 || part == 20.0 || part == 28.0) {
        // (FOLK) hair: a band of light across the strands, which run down over the head (shifted strand by strand)
        vec3 T = normalize(cross(N, cross(vec3(0.0, 1.0, 0.0), N)) + N * ((strand - 0.5) * ${f4(FOLK.hairShift)}));
        float th = dot(T, normalize(L + V));
        float band = pow(max(1.0 - th * th, 0.0), ${f4(FOLK.hairTight)}) * smoothstep(-0.3, 0.4, nlF);
        col += E * mix(alb, vec3(0.6), 0.2) * (band * ${f4(FOLK.hairSheen * 0.16)}) * (0.5 + strand) * uLight * vVis[i];
      }
#endif
    }
  }
  if (!isCard) col *= uFanK;
  // phone torches close by (D's quarter; up to 24 more than the stadium's extra lights)
  for (int i = 0; i < 24; i++) {
    if (i >= uTorchN) break;
    vec3 Lv = uTorchPos[i] - vW;
    float d2 = dot(Lv, Lv);
    vec3 L = Lv * inversesqrt(d2);
    float ndl = dot(N, L);
    vec3 E = uTorchCol[i] / max(d2, 0.04);
    col += alb * E * max(isCard ? ndl : (ndl + 0.3) / 1.3, 0.0);
  }
  if (isCard && vGlint > 0.0) col += vec3(1.0, 0.97, 0.9) * vGlint * ${f4(FLIP_GLINT)} * dot(dif, vec3(0.333)) * uLight;
  col = sdlFog(col, vW);
  gl_FragColor = vec4(col, 1.0);
}
`;
