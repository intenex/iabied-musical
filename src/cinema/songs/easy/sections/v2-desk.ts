import * as THREE from 'three';

/**
 * The prints' drafting table (92.2-94.4 s, and the build after it): a dark
 * oiled-walnut board in one warm lamp's pool, the blueprints dealt onto it
 * casting soft shadows (sharp at contact, wider and paler while a sheet is in
 * the air) and a contact shade at their resting edges. A steel rule lies along
 * the far edge. The bridge's desk is the same walnut under the same kind of lamp.
 *
 * The shadows are analytic: each sheet is a rectangle (DESK_OCC of them); the
 * table and every sheet below it look up the lamp ray through the sheet's
 * plane (OCC_GLSL). v2.ts pose() feeds setOcc() every frame.
 *
 * Tweak here:
 * - DESK_LAMP: the lamp (position, aim, cone, intensity) shared by the table and the prints.
 * - DESK_SHADOW: how dark a shadow is, and its softness at contact / per unit of height.
 */

export const DESK_OCC = 4;

export const DESK_LAMP = {
  pos: new THREE.Vector3(-0.6, 3.2, 1.2),
  aim: new THREE.Vector3(0.15, 0, -0.1),
  /** cos of the inner and outer cone angles (radians 0.12 / 0.9): the pool holds the four prints and fades slowly to dark
   *  (0.24 / 0.66 drew a hard stage-spotlight circle when the camera starts high, 92.3) */
  cone: new THREE.Vector2(Math.cos(0.12), Math.cos(0.9)),
  intensity: 3.0,
  color: new THREE.Color(1.0, 0.86, 0.68),
};

export const DESK_SHADOW = { dark: 0.82, soft0: 0.012, softPerH: 0.32, contact: 0.5 };

/** occluder uniforms: per sheet (x, z, half w, half h) and (yaw, height, alpha, 0) */
export function occUniforms() {
  return {
    uOcc: { value: Array.from({ length: DESK_OCC }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uOccP: { value: Array.from({ length: DESK_OCC }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uOccLamp: { value: DESK_LAMP.pos.clone() },
    uSelf: { value: -1 },
    uShDark: { value: DESK_SHADOW.dark },
    uShSoft: { value: new THREE.Vector2(DESK_SHADOW.soft0, DESK_SHADOW.softPerH) },
    uShContact: { value: DESK_SHADOW.contact },
  };
}

/** the shadow lookups: occLit (the lamp blocked by the sheets above P), occAO (contact shade at resting sheets' edges) */
export const OCC_GLSL = /* glsl */ `
  uniform vec4 uOcc[${DESK_OCC}];
  uniform vec4 uOccP[${DESK_OCC}];
  uniform vec3 uOccLamp;
  uniform float uSelf, uShDark, uShContact;
  uniform vec2 uShSoft;
  float occSdf(vec2 p, vec4 o, float yaw){
    vec2 d = p - o.xy;
    float c = cos(yaw), s = sin(yaw);
    vec2 l = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
    vec2 e = abs(l) - o.zw;
    return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  }
  float occLit(vec3 P){
    float lit = 1.0;
    for(int i = 0; i < ${DESK_OCC}; i++){
      if(abs(float(i) - uSelf) < 0.5) continue;
      vec4 o = uOcc[i]; vec4 q = uOccP[i];
      float hy = q.y - P.y;
      if(q.z < 0.01 || hy < 0.0008) continue;
      vec3 Ld = uOccLamp - P;
      vec3 X = P + Ld * (hy / max(Ld.y, 1e-3));
      float pw = uShSoft.x + uShSoft.y * hy;
      float sh = 1.0 - smoothstep(-pw, pw, occSdf(X.xz, o, q.x));
      lit *= 1.0 - uShDark * sh * q.z * (1.0 - 0.45 * smoothstep(0.05, 0.6, hy));
    }
    return lit;
  }
  float occAO(vec3 P){
    float ao = 1.0;
    for(int i = 0; i < ${DESK_OCC}; i++){
      if(abs(float(i) - uSelf) < 0.5) continue;
      vec4 o = uOcc[i]; vec4 q = uOccP[i];
      float hy = q.y - P.y;
      if(q.z < 0.01 || hy < 0.0008) continue;
      float d = occSdf(P.xz, o, q.x);
      float rest = 1.0 - smoothstep(0.004, 0.05, hy);
      ao *= 1.0 - uShContact * q.z * rest * exp(-max(d, 0.0) / 0.016) * smoothstep(-0.01, 0.0, d);
    }
    return ao;
  }
`;

/** feed sheet i's rectangle (centre, size, yaw about world y, height of its plane, how present it is) */
export function setOcc(u: Record<string, THREE.IUniform>, i: number, pos: THREE.Vector3, w: number, h: number, yaw: number, alpha: number) {
  (u.uOcc.value as THREE.Vector4[])[i].set(pos.x, pos.z, w / 2, h / 2);
  (u.uOccP.value as THREE.Vector4[])[i].set(yaw, pos.y, alpha, 0);
}

/** copy one occluder set into another material's uniforms (the table and each print share the same rectangles) */
export function copyOcc(from: Record<string, THREE.IUniform>, to: Record<string, THREE.IUniform>) {
  for (let i = 0; i < DESK_OCC; i++) {
    (to.uOcc.value as THREE.Vector4[])[i].copy((from.uOcc.value as THREE.Vector4[])[i]);
    (to.uOccP.value as THREE.Vector4[])[i].copy((from.uOccP.value as THREE.Vector4[])[i]);
  }
}

/** the walnut drafting table in the lamp's pool */
export function deskMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...occUniforms(),
      uLamp: { value: DESK_LAMP.pos.clone() },
      uLampAim: { value: DESK_LAMP.aim.clone() },
      uLampCone: { value: DESK_LAMP.cone.clone() },
      uLampI: { value: DESK_LAMP.intensity },
      uLampCol: { value: DESK_LAMP.color.clone() },
      uAmb: { value: new THREE.Color(0.022, 0.022, 0.028) },
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLamp, uLampAim, uLampCol, uAmb; uniform vec2 uLampCone; uniform float uLampI;
      varying vec3 vW;
      ${OCC_GLSL}
      float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){
        vec2 p = vW.xz;
        // walnut: fine straight grain along x with a slow figure, open pores in streaks
        float warp = fbm(vec3(p.x * 0.18, p.y * 0.9, 3.0));
        float fine = fbm(vec3(p.x * 0.6, (p.y + warp * 0.35) * 42.0, 7.0));
        float figure = smoothstep(0.35, 0.75, fbm(vec3(p.x * 0.3, (p.y + warp * 0.5) * 6.0, 11.0)));
        float late = 0.55 * smoothstep(0.45, 0.75, fine) + 0.45 * figure;
        float pores = smoothstep(0.74, 0.92, vn(vec3(p.x * 6.0, p.y * 160.0, 1.0)));
        vec3 alb = mix(vec3(0.078, 0.047, 0.029), vec3(0.036, 0.021, 0.014), late) * (1.0 - 0.3 * pores);
        // the board's planks: a dark hairline seam every 0.62 across z
        float sd = abs(fract(p.y / 0.62 + 0.31) - 0.5) * 0.62;
        alb *= 1.0 - 0.7 * (1.0 - smoothstep(0.0015, 0.005, sd));
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 Ld = uLamp - vW; float ld = length(Ld); vec3 L = Ld / ld;
        float spot = smoothstep(uLampCone.y, uLampCone.x, dot(-L, normalize(uLampAim - uLamp)));
        spot = spot * spot * (0.35 + 0.65 * spot);
        float sh = occLit(vW);
        float ao = occAO(vW);
        vec3 E = uLampCol * uLampI * spot / (1.0 + 0.08 * ld * ld);
        vec3 V = normalize(cameraPosition - vW);
        vec3 H = normalize(L + V);
        vec3 col = alb * E * max(dot(n, L), 0.0) * sh;
        // oiled finish: a soft broad sheen, broken by the pores
        col += E * sh * (pow(max(dot(n, H), 0.0), 50.0) * 0.07 + pow(max(dot(n, H), 0.0), 8.0) * 0.01) * (1.0 - 0.6 * pores);
        col += alb * uAmb * 6.0;
        col *= ao;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** a steel rule lying along the far edge of the work: brushed steel, engraved ticks, a bevelled edge catching the lamp */
export function steelRule(len = 2.6, wid = 0.1) {
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 80;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 80);
  g.addColorStop(0, '#9aa0a6');
  g.addColorStop(0.5, '#c4c8cc');
  g.addColorStop(1, '#8a9096');
  c.fillStyle = g;
  c.fillRect(0, 0, 2048, 80);
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '40,44,50'},${0.05 * r()})`;
    c.fillRect(r() * 2048, r() * 80, 20 + r() * 200, 1);
  }
  c.fillStyle = '#25282c';
  for (let i = 0; i <= 260; i++) {
    const x = 12 + i * ((2048 - 24) / 260);
    const h = i % 10 === 0 ? 34 : i % 5 === 0 ? 24 : 14;
    c.fillRect(x, 0, 2, h);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...occUniforms(),
      tMap: { value: tex },
      uLamp: { value: DESK_LAMP.pos.clone() },
      uLampAim: { value: DESK_LAMP.aim.clone() },
      uLampCone: { value: DESK_LAMP.cone.clone() },
      uLampI: { value: DESK_LAMP.intensity },
      uLampCol: { value: DESK_LAMP.color.clone() },
    },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap; uniform vec3 uLamp, uLampAim, uLampCol; uniform vec2 uLampCone; uniform float uLampI;
      varying vec3 vW; varying vec3 vN; varying vec2 vUv;
      ${OCC_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 alb = texture2D(tMap, vUv).rgb;
        if(abs(n.y) < 0.5) alb = vec3(0.5, 0.52, 0.55);
        vec3 Ld = uLamp - vW; float ld = length(Ld); vec3 L = Ld / ld;
        float spot = smoothstep(uLampCone.y, uLampCone.x, dot(-L, normalize(uLampAim - uLamp)));
        vec3 E = uLampCol * uLampI * spot / (1.0 + 0.08 * ld * ld) * occLit(vW);
        vec3 V = normalize(cameraPosition - vW);
        vec3 H = normalize(L + V);
        vec3 col = alb * E * max(dot(n, L), 0.0) * 0.4;
        col += E * (pow(max(dot(n, H), 0.0), 90.0) * 0.6 + pow(max(dot(n, H), 0.0), 12.0) * 0.06);
        col += alb * 0.012;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const geo = new THREE.BoxGeometry(len, 0.006, wid);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
