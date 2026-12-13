import * as THREE from 'three';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { CHORUS } from '../copy.ts';
import { TAGS_ON } from './tags.ts';

/**
 * "We know how to make it": a clean, cold instrument panel in the space: the
 * whole recipe from verse 1 as a checklist, every step ticked. A slab of dark
 * glass with hairline bone rules; the tick boxes fill with Cherenkov on the
 * sung words. What it learned is not on the list.
 */

/** the checklist rows (copy.ts CHORUS.panel.rows); each ticks on one sung word */
export const RECIPE = CHORUS.panel.rows;

const GLASS_FRAG = /* glsl */ `
  uniform vec2 uSize; uniform float uAmt, uScan;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  float rule(float d, float w){ float aa = fwidth(d)*1.2; return 1.0 - smoothstep(w - aa, w + aa, abs(d)); }
  void main(){
    vec2 p = (vUv - 0.5) * uSize;
    vec2 e = uSize*0.5 - abs(p);
    vec3 v = normalize(cameraPosition - vW);
    float fres = pow(max(1.0 - abs(dot(normalize(vN), v)), 0.0), 3.0);
    vec3 col = vec3(0.006, 0.008, 0.013) + vec3(0.05, 0.09, 0.2) * fres;
    // hairline border + inner rule + corner ticks
    float b = max(rule(e.x, 0.006), rule(e.y, 0.006)) * step(0.0, min(e.x, e.y));
    float inner = max(rule(e.x - 0.12, 0.003), rule(e.y - 0.12, 0.003)) * step(0.12, min(e.x, e.y) + 0.004) * 0.35;
    float header = rule(p.y - (uSize.y*0.5 - 0.62), 0.003) * step(0.12, e.x);
    col += vec3(0.93, 0.9, 0.84) * (b*1.4 + inner + header*0.6);
    // faint dot grid
    vec2 g = fract(p * 5.0) - 0.5; float dotg = (1.0 - smoothstep(0.02, 0.05, length(g))) * 0.06;
    col += vec3(0.5, 0.6, 0.8) * dotg;
    // scan line sweeping down
    col += vec3(0.25, 0.45, 1.0) * exp(-abs(p.y - uScan) * 18.0) * 0.12;
    gl_FragColor = vec4(col * uAmt, 0.72 * uAmt);
  }`;

export interface PanelSet {
  group: THREE.Group;
  glass: THREE.Mesh;
  rows: Text3D[];
  nums: Text3D[];
  boxes: THREE.Mesh[];
  checks: THREE.Group[];
  title: Text3D;
  footer: Text3D;
  /** the punchline in its lit colour (FOOTER); null with `?tags=0` */
  footerLit: Text3D | null;
  stamp: Text3D;
  w: number;
  h: number;
}

/**
 * The punchline row, WHAT IT LEARNED: NOT IN RECIPE (sweep 10 round 4). It was small print (0.73 of a list row, dim grey),
 * smaller and dimmer than the rows above it. Now it is set at `size` x a list row's size and turns to `lit` (the rows'
 * bone) `litAfter` seconds after the last box ticks, over `litOver` seconds. `?tags=0` = the old small print.
 */
export const FOOTER = { size: 1.0, lit: 0xece6d8, litAfter: 0.0, litOver: 0.25 };

/** `rowTrack`: the rows' letter spacing (em; 0 is the font's own) */
export function buildPanel(w = 6.4, h = 4.3, ts = 0.165, gap = 0.62, rowTrack = 0): PanelSet {
  const group = new THREE.Group();
  const k = ts / 0.165;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.ShaderMaterial({
      uniforms: { uSize: { value: new THREE.Vector2(w, h) }, uAmt: { value: 1 }, uScan: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; varying vec3 vN; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: GLASS_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  group.add(glass);
  const bone = new THREE.Color(0xece6d8);
  const title = text3d(CHORUS.panel.title, { font: 'monoMed', size: 0.2 * k, color: bone, anchorX: 'left', anchorY: 'middle', letterSpacing: 0.25 });
  title.position.set(-w / 2 + 0.3 * k, h / 2 - 0.36 * k, 0.01);
  group.add(title);
  const rows: Text3D[] = [];
  const nums: Text3D[] = [];
  const boxes: THREE.Mesh[] = [];
  const checks: THREE.Group[] = [];
  const boxMat = () =>
    new THREE.ShaderMaterial({
      uniforms: { uFill: { value: 0 }, uHot: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `uniform float uFill, uHot; varying vec2 vUv;
        void main(){ vec2 d = abs(vUv - 0.5); float edge = step(0.43, max(d.x, d.y));
          vec3 c = vec3(0.93,0.9,0.84)*edge*(0.5+0.5*uFill) + vec3(0.24,0.48,1.0)*(1.0-edge)*uFill*(1.2 + 6.0*uHot);
          gl_FragColor = vec4(c, max(edge, uFill)); }`,
      transparent: true,
      depthWrite: false,
    });
  RECIPE.forEach((r, i) => {
    const y = h / 2 - 1.05 * k - i * gap;
    const n = text3d(String(i + 1).padStart(2, '0'), { font: 'mono', size: 0.13 * k, color: new THREE.Color(0.45, 0.5, 0.58), anchorX: 'left', anchorY: 'middle' });
    n.position.set(-w / 2 + 0.32 * k, y, 0.01);
    const t = text3d(r, { font: 'mono', size: ts, color: bone, anchorX: 'left', anchorY: 'middle', ...(rowTrack ? { letterSpacing: rowTrack } : {}) });
    t.position.set(-w / 2 + 0.8 * k, y, 0.01);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.3 * k, 0.3 * k), boxMat());
    b.position.set(w / 2 - 0.55 * k, y, 0.012);
    // the tick: two thin bars
    const ck = new THREE.Group();
    const barM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(2.5), toneMapped: false, transparent: true });
    const b1 = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.035), barM);
    b1.position.set(-0.05, -0.03, 0);
    b1.rotation.z = -0.8;
    const b2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.035), barM);
    b2.position.set(0.055, 0.03, 0);
    b2.rotation.z = 0.9;
    ck.add(b1, b2);
    ck.position.set(w / 2 - 0.55 * k, y, 0.02);
    ck.scale.setScalar(k);
    group.add(n, t, b, ck);
    rows.push(t);
    nums.push(n);
    boxes.push(b);
    checks.push(ck);
  });
  const footSize = TAGS_ON ? ts * FOOTER.size : 0.12 * k;
  const footer = text3d(CHORUS.panel.footer, { font: 'mono', size: footSize, color: new THREE.Color(0.5, 0.54, 0.6), anchorX: 'left', anchorY: 'middle' });
  footer.position.set(-w / 2 + 0.32 * k, -h / 2 + 0.32 * k, 0.01);
  let footerLit: Text3D | null = null;
  if (TAGS_ON) {
    footerLit = text3d(CHORUS.panel.footer, { font: 'mono', size: footSize, color: new THREE.Color(FOOTER.lit), anchorX: 'left', anchorY: 'middle' });
    footerLit.position.copy(footer.position);
    footerLit.fillOpacity = 0;
    group.add(footerLit);
  }
  const stamp = text3d(CHORUS.panel.stamp, { font: 'monoMed', size: 0.16 * k, color: new THREE.Color(0.35, 0.6, 1.4).multiplyScalar(2), anchorX: 'right', anchorY: 'middle', letterSpacing: 0.3 });
  stamp.position.set(w / 2 - 0.3 * k, -h / 2 + 0.32 * k + (w < 5 ? 0.3 : 0), 0.01);
  group.add(footer, stamp);
  return { group, glass, rows, nums, boxes, checks, title, footer, footerLit, stamp, w, h };
}
