import * as THREE from 'three';

/**
 * CARDS LIGHT: the one light rig every material of heroes/cards.ts reads
 * (cards, wax seals, stamps, hands). Internal; the public handle is
 * `CARDS_LIGHT` re-exported from ./cards.ts.
 *
 * The gods' hall is candlelit: a warm key from the upper left, a ring of
 * candle flames around the table (they are what gold and brass reflect), a
 * cool Cherenkov rim from behind. `flare` (0..1+) is the AND YET candle flare:
 * the key and the candle ring jump with it. `blue` (0..1) is the ch3 drain:
 * the key cools and the candle ring dies toward the new player's light.
 */

export const CARDS_LIGHT = {
  uniforms: {
    uKeyDir: { value: new THREE.Vector3(-0.45, 0.8, 0.4).normalize() },
    uKeyCol: { value: new THREE.Vector3(2.6, 2.05, 1.45) },
    uRimDir: { value: new THREE.Vector3(0.55, 0.35, -0.75).normalize() },
    uRimCol: { value: new THREE.Vector3(0.35, 0.65, 1.6) },
    uFillCol: { value: new THREE.Vector3(0.018, 0.016, 0.02) },
    /** candle ring: count, elevation (radians above horizon), brightness */
    uCandle: { value: new THREE.Vector3(12, 0.16, 1) },
    uCandleCol: { value: new THREE.Vector3(3.2, 1.9, 0.8) },
    uFlare: { value: 0 },
    uBlue: { value: 0 },
    uLTime: { value: 0 },
  },
  /**
   * Set any part of the rig (call once per sub-frame before rendering, or
   * once per shot). Vectors are world space; colours are linear HDR.
   */
  set(o: {
    keyDir?: THREE.Vector3Like;
    keyCol?: [number, number, number];
    rimDir?: THREE.Vector3Like;
    rimCol?: [number, number, number];
    fillCol?: [number, number, number];
    candles?: number;
    candleElev?: number;
    candleAmt?: number;
    candleCol?: [number, number, number];
    flare?: number;
    blue?: number;
    time?: number;
  }) {
    const u = CARDS_LIGHT.uniforms;
    if (o.keyDir) u.uKeyDir.value.set(o.keyDir.x, o.keyDir.y, o.keyDir.z).normalize();
    if (o.keyCol) u.uKeyCol.value.set(...o.keyCol);
    if (o.rimDir) u.uRimDir.value.set(o.rimDir.x, o.rimDir.y, o.rimDir.z).normalize();
    if (o.rimCol) u.uRimCol.value.set(...o.rimCol);
    if (o.fillCol) u.uFillCol.value.set(...o.fillCol);
    if (o.candles !== undefined) u.uCandle.value.x = o.candles;
    if (o.candleElev !== undefined) u.uCandle.value.y = o.candleElev;
    if (o.candleAmt !== undefined) u.uCandle.value.z = o.candleAmt;
    if (o.candleCol) u.uCandleCol.value.set(...o.candleCol);
    if (o.flare !== undefined) u.uFlare.value = o.flare;
    if (o.blue !== undefined) u.uBlue.value = o.blue;
    if (o.time !== undefined) u.uLTime.value = o.time;
  },
  /** back to the default candlelit rig */
  reset() {
    CARDS_LIGHT.set({
      keyDir: { x: -0.45, y: 0.8, z: 0.4 },
      keyCol: [2.6, 2.05, 1.45],
      rimDir: { x: 0.55, y: 0.35, z: -0.75 },
      rimCol: [0.35, 0.65, 1.6],
      fillCol: [0.018, 0.016, 0.02],
      candles: 12,
      candleElev: 0.16,
      candleAmt: 1,
      candleCol: [3.2, 1.9, 0.8],
      flare: 0,
      blue: 0,
    });
  },
};

/** GLSL: the rig's uniforms, the key colour after flare/blue, and an environment for reflections */
export const LIGHT_GLSL = /* glsl */ `
uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uFillCol, uCandle, uCandleCol;
uniform float uFlare, uBlue, uLTime;
vec3 keyCol(){
  // the flare is the candles' (they jump); the key only lifts a little, so props never wash out
  vec3 k = uKeyCol * (1.0 + 0.45*uFlare);
  // the ch3 drain: gold leaves the key, the new player's blue takes over
  return mix(k, vec3(0.75, 1.05, 1.9) * length(uKeyCol) * 0.62, uBlue);
}
vec3 candleCol(){ return mix(uCandleCol * (1.0 + 2.2*uFlare), vec3(0.3, 0.6, 1.6), uBlue) * uCandle.z; }
/** what shiny things reflect: a dark vault, a warm key softbox, the ring of candle flames, a cool rim strip */
vec3 cardsEnv(vec3 d){
  vec3 c = mix(vec3(0.004, 0.0035, 0.003), vec3(0.012, 0.009, 0.006), smoothstep(-0.4, 0.6, d.y));
  vec3 k = keyCol();
  float kd = dot(d, uKeyDir);
  if(kd > 0.0){
    vec3 kx = normalize(cross(uKeyDir, vec3(0.0, 1.0, 0.0)));
    vec3 ky = cross(kx, uKeyDir);
    vec2 uv = vec2(dot(d, kx), dot(d, ky)) / kd;
    c += k * 0.4 * smoothstep(0.26, 0.17, length(uv * vec2(0.8, 1.2)));
    c += k * 0.03 * pow(kd, 6.0);
  }
  // candle flames on a ring around the table, just above the horizon
  float n = uCandle.x;
  float az = atan(d.z, d.x);
  float cell = floor(az / 6.2831853 * n + 0.5);
  float a0 = cell / n * 6.2831853;
  vec3 cd = normalize(vec3(cos(a0) * cos(uCandle.y), sin(uCandle.y), sin(a0) * cos(uCandle.y)));
  float fl = dot(d, cd);
  float flick = 0.85 + 0.15*sin(uLTime*7.0 + cell*3.7) * sin(uLTime*11.3 + cell*1.3);
  c += candleCol() * (pow(max(fl, 0.0), 4000.0) * 7.0 + pow(max(fl, 0.0), 400.0) * 0.035) * flick;
  // the board's warm glow from below the horizon (the map lit from within)
  c += vec3(0.05, 0.03, 0.012) * smoothstep(0.05, -0.5, d.y) * (1.0 + uFlare);
  // the cool rim strip behind
  float rd = dot(d, uRimDir);
  if(rd > 0.0){
    vec3 rx = normalize(cross(uRimDir, vec3(0.0, 1.0, 0.0)));
    vec3 ry = cross(rx, uRimDir);
    vec2 uv = vec2(dot(d, rx), dot(d, ry)) / rd;
    c += uRimCol * 0.35 * smoothstep(0.09, 0.04, abs(uv.x)) * smoothstep(1.2, 0.8, abs(uv.y));
  }
  return c;
}
`;
