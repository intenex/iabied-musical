import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { lamp, LAMP_GLSL } from './intro-look.ts';

/**
 * Material for hero extruded type (title, the verse's digits, the b, ∇).
 * Front faces: bone, engraved with fine horizontal hatching whose weight
 * follows the key light (the look of a banknote plate). Sides: obsidian with
 * engraved lines running back along the extrusion. Bevels catch a sharp
 * highlight. Cherenkov can breathe out of the seams; signal red can take
 * over (uRed) with cracks (uCrack). uReveal dissolves the solid in.
 */
export function typeMaterial(o: { hatch?: number; faceGain?: number } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lamp,
      uKeyDir: { value: new THREE.Vector3(-0.55, 0.65, 0.52).normalize() },
      /** optional point key (w > 0: range): gives gradients across flat faces */
      uKeyPos: { value: new THREE.Vector4(0, 0, 0, 0) },
      uKeyCol: { value: new THREE.Vector3(1.0, 0.9, 0.76).multiplyScalar(1.6) },
      uLampAmt: { value: 0 },
      uHatch: { value: o.hatch ?? 26 },
      uFace: { value: o.faceGain ?? 1 },
      uGlow: { value: 0 },
      uRed: { value: 0 },
      uCrack: { value: 0 },
      uCrackO: { value: new THREE.Vector3() },
      uReveal: { value: 1 },
      uRevealT: { value: 0 },
      uRevealSpan: { value: new THREE.Vector4(0, 1, 0, 0) },
      uEmissive: { value: 0 },
      uEmisCol: { value: new THREE.Vector3(0.24, 0.48, 1.0) },
      uOpacity: { value: 1 },
      uSolid: { value: 0 },
      /** a backlight: direction toward it (world) and colour; rims the silhouette */
      uBackDir: { value: new THREE.Vector3(0, 1, -1).normalize() },
      uBackCol: { value: new THREE.Vector3(0, 0, 0) },
      /** the reveal seam: width, intensity */
      uSeam: { value: new THREE.Vector2(0.06, 3.0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON;
      void main(){
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
        M = M * instanceMatrix;
        #endif
        vec4 w = M * vec4(position, 1.0);
        vW = w.xyz; vO = position; vON = normal;
        vN = normalize(mat3(M) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKeyDir, uKeyCol, uCrackO, uEmisCol;
      uniform vec4 uKeyPos;
      uniform float uLampAmt, uHatch, uFace, uGlow, uRed, uCrack, uReveal, uRevealT, uEmissive, uOpacity, uSolid;
      uniform vec3 uBackDir, uBackCol; uniform vec2 uSeam;
      uniform vec4 uRevealSpan;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON;
      ${NOISE}
      ${LAMP_GLSL}
      // 3D voronoi edge distance for cracks
      float crackField(vec3 p){
        vec3 i = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        for(int z=-1; z<=1; z++) for(int y=-1; y<=1; y++) for(int x=-1; x<=1; x++){
          vec3 g = vec3(float(x), float(y), float(z));
          vec3 o = vec3(hash13(i+g), hash13(i+g+17.3), hash13(i+g+41.7));
          float d = length(g + o - f);
          if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
        }
        return d2 - d1;
      }
      void main(){
        // dissolve in: ordered by the reveal span (world x range) with noise
        float span = clamp((vW.x - uRevealSpan.x) / max(1e-3, uRevealSpan.y - uRevealSpan.x), 0.0, 1.0);
        float nz = vnoise(vW * 0.35 + 3.0) * 0.35 + vnoise(vW * 2.1) * 0.15;
        float thr = span * 0.7 + nz;
        // at uReveal = 1 every fragment is past the seam and its afterglow
        float rev = uReveal * (1.25 + 5.0 * uSeam.x) - thr;
        if (rev < 0.0) discard;
        float seam = 1.0 - smoothstep(0.0, uSeam.x, rev);
        float after = 1.0 - smoothstep(0.0, uSeam.x * 5.0, rev);

        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vW);
        vec3 on = normalize(vON);
        float face = smoothstep(0.85, 0.97, abs(on.z));
        vec3 kd = uKeyDir; float katt = 1.0;
        if (uKeyPos.w > 0.0) { vec3 d = uKeyPos.xyz - vW; float r = length(d); kd = d / r; katt = 1.0 / (1.0 + r*r / (uKeyPos.w*uKeyPos.w)); }
        float key = max(dot(n, kd), 0.0) * katt;
        vec3 Ll; vec3 El = lampAt(vW, Ll);
        float kl = max(dot(n, Ll), 0.0);
        vec3 light = uKeyCol * key + El * kl * uLampAmt;
        float lit = clamp(key * length(uKeyCol) / 1.4 + kl * length(El) * uLampAmt / 3.0, 0.0, 1.0);
        vec3 bone = vec3(0.93, 0.89, 0.82);
        vec3 red = vec3(1.0, 0.23, 0.18);
        // face: engraved hatching, bone lines on black, weight follows the light
        float fh = engraveL(vO.y * uHatch + 0.25 * vnoise(vO * 0.8), lit, 0.08, 1.05);
        fh = mix(fh, 1.0, uSolid);
        vec3 faceCol = mix(vec3(0.008, 0.008, 0.01), bone * (light * 1.1 + 0.03) * uFace, fh);
        // sides: obsidian, lines running back along the extrusion
        float sl = engraveL(vO.z * uHatch * 1.4, lit, 0.03, 0.6);
        vec3 sideCol = mix(vec3(0.004, 0.005, 0.008), bone * light * 0.45, sl);
        vec3 col = mix(sideCol, faceCol, face);
        vec3 H = normalize(kd + V);
        float bevel = (1.0 - face) * smoothstep(0.2, 0.7, abs(on.z));
        col += uKeyCol * pow(max(dot(n, H), 0.0), 60.0) * (0.3 + 1.6 * bevel);
        float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
        col += uRimCol * rim * 0.45;
        // the backlight: a hard rim on every edge that turns toward it, a wash on the sides
        float bk = clamp(dot(n, uBackDir), 0.0, 1.0);
        float edgeRim = pow(1.0 - max(dot(n, V), 0.0), 1.6) * (0.25 + 0.75 * bk);
        col += uBackCol * (edgeRim * (0.6 + 1.4 * bevel) + bk * (1.0 - face) * 0.35);
        // Cherenkov from within the seams and behind the reveal front
        col += uEmisCol * (uGlow * (1.0 - face) * 0.4 + seam * uSeam.y + after * uSeam.y * 0.12 + uEmissive);
        // red takeover + cracks
        if (uRed > 0.0) {
          col = mix(col, red * (0.05 + 0.9 * light.r * (0.2 + 0.8 * fh * face) + rim * 0.5), uRed * 0.85);
        }
        if (uCrack > 0.0) {
          float cf = crackField(vO * 3.2);
          float front = smoothstep(uCrack * 3.0, uCrack * 3.0 - 0.6, length(vO - uCrackO));
          float cr = (1.0 - smoothstep(0.0, 0.045, cf)) * front;
          col = mix(col, red * 6.0, cr);
          col *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.12, cf)) * front;
        }
        col += glowAt(vW, n) * bone * 0.5;
        gl_FragColor = vec4(fogMix(col, vW), uOpacity);
      }`,
  });
}
