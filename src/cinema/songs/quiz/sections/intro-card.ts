import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { CF, loadCanvasFonts } from '../../../heroes/ic-studio.ts';
import { qzLacquer, qzChrome, qzSatin } from '../../../heroes/qz-rig.ts';
import { INTRO } from '../copy.ts';

/**
 * INTRO · the studio monitor with the 1960s colour test card (builder A).
 * An ORIGINAL card (never a network's): faded EIA-style colour bars, a grey
 * grid, a big ringed circle with resolution wedges and a grey-scale strip, a
 * huge condensed 9 in the middle, STUDIO NINE above it and PLEASE STAND BY on
 * a black banner, small resolution targets in the corners. Shown on a curved
 * phosphor tube (scanlines, a slow hum bar, bloom) in a two-tone monitor
 * cabinet hung from the lighting bridge over the house. Words: copy.ts INTRO.
 */

function testCard() {
  const W = 1024;
  const H = 768;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // ground: a mid grey with a white grid
  c.fillStyle = '#7d7b78';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(245,245,240,0.85)';
  c.lineWidth = 3;
  for (let x = 32; x < W; x += 64) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y < H; y += 64) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  // colour bars along the top (period-faded)
  const bars = ['#C9C6BE', '#C8C13A', '#3DB3B0', '#3FA043', '#B0459C', '#B83A30', '#3442A8'];
  bars.forEach((col, i) => {
    c.fillStyle = col;
    c.fillRect((i * W) / 7, 0, W / 7 + 1, 118);
  });
  // corner resolution targets
  for (const [x, y] of [
    [96, 210],
    [W - 96, 210],
    [96, H - 96],
    [W - 96, H - 96],
  ]) {
    c.fillStyle = '#111';
    c.beginPath();
    c.arc(x, y, 58, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#eee';
    c.lineWidth = 3;
    for (let r = 12; r < 58; r += 11) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    }
  }
  // the big circle: white ring, black field, concentric rings, resolution wedges
  const cx = W / 2;
  const cy = 440;
  const R = 300;
  c.fillStyle = '#151515';
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 10;
  c.strokeStyle = '#f2f0ea';
  c.stroke();
  c.lineWidth = 2;
  for (let r = 60; r < R; r += 40) {
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
  }
  // wedges: fans of converging lines left, right, top, bottom
  c.strokeStyle = '#e8e6e0';
  c.lineWidth = 2;
  for (const [ax, ay] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    for (let k = -6; k <= 6; k++) {
      const px = -ay;
      const py = ax;
      c.beginPath();
      c.moveTo(cx + ax * 150 + px * k * 3, cy + ay * 150 + py * k * 3);
      c.lineTo(cx + ax * 290 + px * k * 9, cy + ay * 290 + py * k * 9);
      c.stroke();
    }
  }
  // the grey scale under the 9
  for (let i = 0; i < 6; i++) {
    const v = Math.round(20 + (i / 5) * 225);
    c.fillStyle = `rgb(${v},${v},${v * 0.97})`;
    c.fillRect(cx - 150 + i * 50, cy + 128, 50, 40);
  }
  // the 9 in a centre disc
  c.fillStyle = '#ece8de';
  c.beginPath();
  c.arc(cx, cy - 16, 126, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#151515';
  drawFitted(c, fitText(c, INTRO.testCard.big, { x: cx - 100, y: cy - 136, w: 200, h: 240 }, { id: 'quiz/intro/testcard-9', family: CF.display, weight: 900, maxSize: 260, minSize: 80, align: 'center', valign: 'middle', maxLines: 1 }));
  // STUDIO NINE plate above the circle
  c.fillStyle = '#151515';
  c.fillRect(cx - 220, 128, 440, 64);
  c.fillStyle = '#f2f0ea';
  drawFitted(c, fitText(c, INTRO.testCard.top, { x: cx - 210, y: 132, w: 420, h: 56 }, { id: 'quiz/intro/testcard-top', family: CF.display, weight: 900, maxSize: 56, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.18 }));
  // PLEASE STAND BY on a black banner across the lower circle
  c.fillStyle = '#0d0d0d';
  c.fillRect(120, 640, W - 240, 92);
  c.strokeStyle = '#f2f0ea';
  c.lineWidth = 3;
  c.strokeRect(128, 648, W - 256, 76);
  c.fillStyle = '#f2f0ea';
  drawFitted(c, fitText(c, INTRO.testCard.standBy, { x: 140, y: 652, w: W - 280, h: 68 }, { id: 'quiz/intro/testcard-standby', family: CF.display, weight: 900, maxSize: 64, minSize: 24, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.22 }));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const SCREEN_FRAG = /* glsl */ `
  uniform sampler2D uCard; uniform float uOn, uT, uRoll;
  varying vec2 vUv;
  void main(){
    // the tube's bulge: barrel distortion and a rounded-rect mask
    vec2 q = vUv * 2.0 - 1.0;
    q *= 1.0 + 0.06 * dot(q, q);
    vec2 uv = q * 0.5 + 0.5;
    vec2 e = abs(q) - vec2(0.9);
    float mask = 1.0 - smoothstep(0.0, 0.03, length(max(e + 0.1, 0.0)) - 0.1);
    vec3 c = texture2D(uCard, uv).rgb;
    c = pow(c, vec3(2.2));
    // scanlines and a slow hum bar rolling up the tube
    float sl = 0.78 + 0.22 * sin(uv.y * 768.0 * 3.14159);
    float hum = 1.0 - 0.12 * smoothstep(0.0, 0.2, sin((uv.y + uT * uRoll) * 6.2832) * 0.5 + 0.5);
    float vig = 1.0 - 0.35 * dot(q, q);
    vec3 col = c * sl * hum * vig * uOn * 2.2;
    // the phosphor's faint grey when blank
    col += vec3(0.01, 0.012, 0.011) * mask;
    gl_FragColor = vec4(col * mask, 1.0);
  }`;

export class Monitor {
  readonly group = new THREE.Group();
  readonly screen: THREE.ShaderMaterial;
  static async create(env: THREE.Texture) {
    await loadCanvasFonts();
    return new Monitor(env);
  }
  private constructor(env: THREE.Texture) {
    const shell = qzLacquer('#6C7470', env, { roughness: 0.4, env: 0.7, clearcoat: 0.6 });
    const trim = qzLacquer('#E9DEC6', env, { roughness: 0.4, env: 0.6, clearcoat: 0.5 });
    const chrome = qzChrome(env, { roughness: 0.12 });
    const black = qzSatin('#0C0C0D', env, { roughness: 0.6, env: 0.3 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.78, 0.6, 5, 0.09), shell);
    body.position.z = -0.3;
    this.group.add(body);
    const face = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.8, 0.06, 4, 0.04), trim);
    face.position.z = 0.0;
    this.group.add(face);
    // the tube face, slightly bulged
    const g = new THREE.PlaneGeometry(0.68, 0.51, 24, 18);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.34;
      const y = p.getY(i) / 0.255;
      p.setZ(i, 0.04 * (1 - 0.5 * (x * x + y * y)));
    }
    g.computeVertexNormals();
    this.screen = new THREE.ShaderMaterial({
      uniforms: { uCard: { value: testCard() }, uOn: { value: 1 }, uT: { value: 0 }, uRoll: { value: 0.12 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SCREEN_FRAG,
    });
    const scr = new THREE.Mesh(g, this.screen);
    scr.position.set(0, 0.05, 0.02);
    this.group.add(scr);
    // a glass sheen over the tube
    const sheen = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, clearcoat: 1, envMap: env, envMapIntensity: 1.2, transparent: true, opacity: 0.25, depthWrite: false }));
    sheen.position.set(0, 0.05, 0.026);
    this.group.add(sheen);
    // knobs and a speaker grille below the tube
    for (const x of [0.22, 0.32]) {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.03, 16), chrome);
      k.rotation.x = Math.PI / 2;
      k.position.set(x, -0.3, 0.04);
      this.group.add(k);
    }
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.01), black);
      s.position.set(-0.22, -0.27 - i * 0.014, 0.035);
      this.group.add(s);
    }
    // the hanging yoke
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.02, 8, 24, Math.PI), chrome);
    yoke.position.set(0, 0.05, -0.3);
    yoke.rotation.y = Math.PI / 2;
    this.group.add(yoke);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 8), chrome);
    rod.position.set(0, 1.75, -0.3);
    this.group.add(rod);
  }
  update(t: number, on: number) {
    this.screen.uniforms.uT.value = t;
    this.screen.uniforms.uOn.value = on;
  }
}
