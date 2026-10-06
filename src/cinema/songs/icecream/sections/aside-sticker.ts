import * as THREE from 'three';
import { drawMinkFace } from '../../../heroes/ic-mink.ts';
import { IC } from '../palette.ts';
import { ASIDE } from '../copy.ts';
import { withoutTextAudit } from '../../../kit/fit.ts';

/**
 * THE STICKER (spoken aside, shot A0; builder D). v3's last frame, frozen
 * into a glossy vinyl sticker with a white die-cut border, lying on the real
 * desk's printed report. On "Sound made-up?" the camera lifts off it and it
 * peels away from its bottom-right corner (a page-curl in the vertex shader:
 * the peeled part rolls round a cylinder and folds back over itself), showing
 * its liner printed IMAGINARY, then flies off.
 *
 * Local space: the sticker lies in its XY plane, +z up out of the surface;
 * (0, 0) is its centre. `imageSize` is the printed image (the frame's aspect),
 * the border is added round it.
 */

export const STICKER = {
  /** image height (world units) and the white border round it */
  imageH: 1.0,
  border: 0.06,
  /** the curl's radius (world units) */
  curl: 0.07,
};

function linerCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#DCD3E6';
  c.fillRect(0, 0, 1024, 1024);
  c.save();
  c.translate(512, 512);
  c.rotate(-0.5);
  c.fillStyle = 'rgba(96,74,128,0.7)';
  c.font = '800 96px "Martian Mono"';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '10px';
  for (let y = -900; y < 900; y += 190) {
    const off = (Math.abs(Math.round(y / 190)) % 2) * 380;
    // a repeating pattern, cut by the sticker's edge on purpose (not a label): outside the text-fit audit
    for (let x = -1300; x < 1300; x += 760) withoutTextAudit(() => c.fillText(ASIDE.liner, x + off, y));
  }
  c.restore();
  return cv;
}

/** a pastel stand-in if v3's still can't be rendered (v3 failed to load) */
export function fallbackStill(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3A1650');
  g.addColorStop(1, '#E77AAE');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  drawMinkFace(c, w / 2, h * 0.55, Math.min(w, h) * 0.22, { expr: 'happy' });
  void IC;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Sticker {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly size: THREE.Vector2;
  readonly imageSize: THREE.Vector2;

  constructor(aspect: number) {
    const ih = STICKER.imageH;
    const iw = ih * aspect;
    this.imageSize = new THREE.Vector2(iw, ih);
    this.size = new THREE.Vector2(iw + 2 * STICKER.border, ih + 2 * STICKER.border);
    const liner = new THREE.CanvasTexture(linerCanvas());
    liner.colorSpace = THREE.SRGBColorSpace;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uImg: { value: null as THREE.Texture | null },
        uLiner: { value: liner },
        uPeel: { value: 0 },
        uR: { value: STICKER.curl },
        uSize: { value: this.size },
        uBorder: { value: STICKER.border },
        uShade: { value: 0 },
        uLight: { value: new THREE.Vector3(0.3, 0.5, 0.8).normalize() },
        uImgGain: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform float uPeel, uR; uniform vec2 uSize;
        varying vec2 vP; varying vec3 vN; varying vec3 vW;
        const float PI = 3.14159265;
        void main(){
          vec2 p = position.xy;
          vP = p;
          vec2 d = normalize(vec2(-1.0, 1.0));
          vec2 e = vec2(-d.y, d.x);
          vec2 corner = vec2(uSize.x * 0.5, -uSize.y * 0.5);
          float s = dot(p - corner, d);
          float w = dot(p - corner, e);
          float total = dot(vec2(-uSize.x * 0.5, uSize.y * 0.5) - corner, d);
          float s0 = uPeel * (total + PI * uR);
          vec3 pos = vec3(p, 0.0);
          vec3 n = vec3(0.0, 0.0, 1.0);
          if (s < s0) {
            float u = s0 - s;
            float th = u / uR;
            float sn; float z; float ns; float nz;
            if (th < PI) { sn = s0 - uR * sin(th); z = uR * (1.0 - cos(th)); ns = -sin(th); nz = cos(th); }
            else { sn = s0 + (u - PI * uR); z = 2.0 * uR; ns = 0.0; nz = -1.0; }
            vec2 q = corner + d * sn + e * w;
            pos = vec3(q, z);
            n = vec3(d * ns, nz);
          }
          vN = normalize(normalMatrix * n);
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uImg, uLiner; uniform vec2 uSize; uniform float uBorder, uShade, uImgGain; uniform vec3 uLight;
        varying vec2 vP; varying vec3 vN; varying vec3 vW;
        void main(){
          // die-cut rounded corners
          float rr = 0.07 * min(uSize.x, uSize.y);
          vec2 q = abs(vP) - (uSize * 0.5 - rr);
          float sd = length(max(q, 0.0)) - rr + min(max(q.x, q.y), 0.0);
          if (sd > 0.0) discard;
          vec2 uv = vP / uSize + 0.5;
          vec2 inner = abs(vP) - (uSize * 0.5 - uBorder);
          bool inImg = max(inner.x, inner.y) < 0.0;
          vec3 col;
          vec3 N = normalize(vN);
          if (gl_FrontFacing) {
            if (inImg) col = texture2D(uImg, (vP + uSize * 0.5 - uBorder) / (uSize - 2.0 * uBorder)).rgb * uImgGain;
            else col = vec3(0.93, 0.92, 0.9);
          } else {
            col = texture2D(uLiner, vec2(1.0 - uv.x, uv.y)).rgb * 0.9;
            N = -N;
          }
          vec3 V = normalize(cameraPosition - vW);
          float lam = 0.72 + 0.32 * max(dot(N, normalize(uLight)), 0.0);
          float spec = pow(max(dot(reflect(-normalize(uLight), N), V), 0.0), 60.0) * 0.6;
          vec3 lit = col * lam + vec3(spec);
          gl_FragColor = vec4(mix(col, lit, uShade), 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.size.x, this.size.y, 96, 64), this.mat);
    this.mesh.frustumCulled = false;
  }
}
