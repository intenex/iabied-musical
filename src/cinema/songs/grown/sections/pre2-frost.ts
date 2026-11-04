import * as THREE from 'three';

/**
 * Thick frosted glass with a real bevel, shaded as a controlled fake (no
 * transmission pass): every slab is an extruded rounded rectangle with a
 * rounded bevel whose faces catch the light like cut glass. The front face
 * shows lights that sit behind the glass (in the parent "frame" space),
 * found by refracting the view ray through the (bevel-tilted) surface and
 * blurring by distance behind the frost, with a little dispersion, so they
 * swim with parallax as the camera moves. Panes, bubbles and the ghost
 * windows all share it.
 */

export function frostGeometry(w: number, h: number, r: number, thick: number, bevel = thick * 0.45) {
  const s = new THREE.Shape();
  const W = w / 2 - bevel, H = h / 2 - bevel, R = Math.max(0.001, Math.min(r - bevel * 0.5, W, H));
  s.moveTo(-W + R, -H);
  s.lineTo(W - R, -H);
  s.absarc(W - R, -H + R, R, -Math.PI / 2, 0, false);
  s.lineTo(W, H - R);
  s.absarc(W - R, H - R, R, 0, Math.PI / 2, false);
  s.lineTo(-W + R, H);
  s.absarc(-W + R, H - R, R, Math.PI / 2, Math.PI, false);
  s.lineTo(-W, -H + R);
  s.absarc(-W + R, -H + R, R, Math.PI, 1.5 * Math.PI, false);
  const depth = Math.max(0.0005, thick - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
    steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

export interface FrostOpts {
  w: number;
  h: number;
  r: number;
  tint?: THREE.ColorRepresentation;
  alpha?: number;
  /** how strongly lights behind show through */
  glowGain?: number;
  /** frost blur growth per unit of distance behind the glass */
  frost?: number;
  edge?: THREE.ColorRepresentation;
}

const MAXB = 6;

export function frostMaterial(o: FrostOpts) {
  const blobs = Array.from({ length: MAXB }, () => new THREE.Vector4(0, 0, -1, 0));
  const cols = Array.from({ length: MAXB }, () => new THREE.Color(0.3, 0.55, 1.6));
  return new THREE.ShaderMaterial({
    uniforms: {
      uSize: { value: new THREE.Vector3(o.w, o.h, o.r) },
      uFrameInv: { value: new THREE.Matrix4() },
      uLit: { value: 1 },
      // lights behind the glass, in frame space: xyz = position, w = intensity; radius in uBlobR
      uBlob: { value: blobs },
      uBlobR: { value: [0.45, 0.55, 0.4, 0.5, 0.5, 0.5] },
      uBlobCol: { value: cols },
      uRedGlow: { value: new THREE.Vector4(0, 0, 1, 0) },
      uRim: { value: new THREE.Color(o.edge ?? 0x7fa6ff) },
      uRedRim: { value: 0 },
      uTint: { value: new THREE.Color(o.tint ?? new THREE.Color(0.05, 0.06, 0.085)) },
      uAlpha: { value: o.alpha ?? 0.86 },
      uGain: { value: o.glowGain ?? 1 },
      uFrost: { value: o.frost ?? 0.55 },
      uKey: { value: new THREE.Vector3(-0.35, 0.8, 0.45).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uFrameInv;
      varying vec3 vL; varying vec3 vF; varying vec3 vFN; varying vec3 vLN; varying vec3 vCamF; varying vec3 vW;
      void main(){
        vL = position; vLN = normal;
        mat4 toF = uFrameInv * modelMatrix;
        vF = (toF * vec4(position, 1.0)).xyz;
        vFN = normalize(mat3(toF) * normal);
        vCamF = (uFrameInv * vec4(cameraPosition, 1.0)).xyz;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSize, uRim, uTint, uKey; uniform float uLit, uRedRim, uAlpha, uGain, uFrost;
      uniform vec4 uBlob[${MAXB}]; uniform float uBlobR[${MAXB}]; uniform vec3 uBlobCol[${MAXB}]; uniform vec4 uRedGlow;
      varying vec3 vL; varying vec3 vF; varying vec3 vFN; varying vec3 vLN; varying vec3 vCamF; varying vec3 vW;
      float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
      float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      // light arriving through the glass along ray (o, d) from the lights behind it
      vec3 behind(vec3 o, vec3 d){
        vec3 acc = vec3(0.0);
        for(int i=0;i<${MAXB};i++){
          vec4 B = uBlob[i];
          if(B.w <= 0.0) continue;
          float tz = (B.z - o.z) / min(d.z, -1e-3);
          vec3 q = o + d * max(tz, 0.0);
          float rad = uBlobR[i] + uFrost * max(0.0, -B.z + o.z);
          vec2 k = (q.xy - B.xy) / rad;
          acc += uBlobCol[i] * B.w * exp(-dot(k, k));
        }
        vec2 rq = (o.xy - uRedGlow.xy) / uRedGlow.z;
        acc += vec3(1.0, 0.044, 0.028) * uRedGlow.w * exp(-dot(rq*vec2(0.55, 1.4), rq*vec2(0.55, 1.4)));
        return acc;
      }
      void main(){
        vec3 nL = normalize(vLN);
        vec3 nF = normalize(vFN);
        vec3 V = normalize(vCamF - vF);
        if(dot(nF, V) < 0.0) { nF = -nF; nL = -nL; }
        float nv = clamp(dot(nF, V), 0.0, 1.0);
        float F = 0.04 + 0.96 * pow(max(1.0 - nv, 0.0), 5.0);
        float faceT = smoothstep(0.75, 0.98, abs(nL.z));   // 1 on the flat faces, 0 on bevel/sides
        vec2 p = vL.xy;
        float d = sdRR(p, uSize.xy*0.5, uSize.z);
        // refract the view ray through the surface (dispersion: three iors)
        vec3 I = -V;
        vec3 col = vec3(0.0);
        vec3 th;
        th.r = behind(vF, refract(I, nF, 1.0/1.44)).r;
        th.g = behind(vF, refract(I, nF, 1.0/1.45)).g;
        th.b = behind(vF, refract(I, nF, 1.0/1.465)).b;
        float frost = 0.86 + 0.28 * vn(p * 95.0) * vn(p * 21.0 + 7.0);
        vec3 body = uTint * (0.05 + 0.95*uLit) * frost;
        body += vec3(0.025, 0.035, 0.06) * uLit * smoothstep(-uSize.y*0.5, uSize.y*0.5, p.y) * faceT;
        col = body + th * uGain * frost * mix(1.4, 1.0, faceT);
        // reflections: a dark studio with a soft overhead strip, strongest on the bevels
        vec3 r = reflect(I, nF);
        vec3 env = vec3(0.55, 0.62, 0.8) * smoothstep(0.45, 0.95, r.y) * (0.6 + 0.4*smoothstep(0.8, 0.1, abs(r.x)))
                 + vec3(0.05, 0.07, 0.12) * smoothstep(0.3, -0.2, abs(r.y));
        col += env * F * mix(1.6, 0.5, faceT) * (0.015 + 0.985*uLit);
        // the bevel catches the key light like cut glass; the edge glows like a light pipe
        vec3 hv = normalize(uKey + V);
        float spec = pow(clamp(dot(nF, hv), 0.0, 1.0), 90.0);
        col += vec3(1.0, 0.97, 0.92) * spec * (1.0 - faceT) * 2.2 * uLit + vec3(1.0, 0.12, 0.08) * spec * (1.0 - faceT) * uRedRim * 0.6;
        float pipe = (1.0 - faceT);
        col += (uRim * 0.55 * uLit + vec3(1.0, 0.1, 0.07) * uRedRim) * pipe * (0.35 + 0.65 * smoothstep(-0.2, 0.9, (p.y + 0.3*p.x) / uSize.y + 0.5));
        // sheen band across the face
        float band = exp(-pow((p.x*0.5 + p.y - 0.2 + (vCamF.x - vF.x)*0.1) * 2.6, 2.0));
        col += vec3(0.04, 0.05, 0.07) * band * uLit * faceT;
        float a = mix(uAlpha, 1.0, (1.0 - faceT) * 0.8);
        a = clamp(a + 0.1*F, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true,
    depthWrite: true,
  });
}

/** set the frame-space transform (call each update with the pane group whose space the lights live in) */
export function setFrame(mat: THREE.ShaderMaterial, frame: THREE.Object3D) {
  frame.updateWorldMatrix(true, false);
  (mat.uniforms.uFrameInv.value as THREE.Matrix4).copy(frame.matrixWorld).invert();
}
