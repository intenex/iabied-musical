import * as THREE from 'three';

/**
 * THE MAP: a folded sheet of paper tumbling through the wind. The sheet is a
 * grid folded in JS every sub-frame (an accordion of four panels across, one
 * half-fold down the middle, a flutter wave), shaded as bone paper lit by the
 * key with light glowing through it from behind. Two printings:
 *  - 'map'     (pre1): an engraved route map whose every dashed route ends in the same lake
 *  - 'roadmap' (pre2): an "AI ROADMAP" whose phases all arrow into one box
 */

const PAPER = '#E9E2D1';
const INK = '#1E1A15';
const BLUE = '#1F3F99';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paperBase(c: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);
  const r = rng(seed);
  // fibres and mottling
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(90,70,40,${0.015 + r() * 0.03})`;
    c.fillRect(r() * W, r() * H, 1 + r() * 3, 1);
  }
  const g = c.createRadialGradient(W / 2, H / 2, W * 0.2, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(80,60,30,0.16)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

function creases(c: CanvasRenderingContext2D, W: number, H: number) {
  c.save();
  for (const u of [0.25, 0.5, 0.75]) {
    const g = c.createLinearGradient(u * W - 10, 0, u * W + 10, 0);
    g.addColorStop(0, 'rgba(60,45,25,0)');
    g.addColorStop(0.5, 'rgba(60,45,25,0.22)');
    g.addColorStop(1, 'rgba(60,45,25,0)');
    c.fillStyle = g;
    c.fillRect(u * W - 10, 0, 20, H);
  }
  const g = c.createLinearGradient(0, H / 2 - 10, 0, H / 2 + 10);
  g.addColorStop(0, 'rgba(60,45,25,0)');
  g.addColorStop(0.5, 'rgba(60,45,25,0.2)');
  g.addColorStop(1, 'rgba(60,45,25,0)');
  c.fillStyle = g;
  c.fillRect(0, H / 2 - 10, W, 20);
  c.restore();
}

function drawMap(c: CanvasRenderingContext2D, W: number, H: number) {
  paperBase(c, W, H, 7);
  const r = rng(11);
  // double border + graticule ticks
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.strokeRect(22, 22, W - 44, H - 44);
  c.lineWidth = 1;
  c.strokeRect(32, 32, W - 64, H - 64);
  for (let x = 32; x < W - 32; x += 40) {
    c.beginPath();
    c.moveTo(x, 32);
    c.lineTo(x, x % 200 < 40 ? 44 : 38);
    c.moveTo(x, H - 32);
    c.lineTo(x, H - (x % 200 < 40 ? 44 : 38));
    c.stroke();
  }
  // contour lines around a handful of peaks
  const peaks = [
    [0.2, 0.3, 9],
    [0.42, 0.72, 8],
    [0.66, 0.26, 10],
    [0.84, 0.66, 7],
    [0.3, 0.55, 6],
  ];
  c.strokeStyle = 'rgba(70,52,30,0.75)';
  for (const [px, py, n] of peaks) {
    for (let k = 1; k <= n; k++) {
      c.lineWidth = k % 5 === 0 ? 1.8 : 0.9;
      c.beginPath();
      const R = k * 17;
      const ph = r() * 6;
      for (let a = 0; a <= 64; a++) {
        const th = (a / 64) * Math.PI * 2;
        const rr = R * (1 + 0.18 * Math.sin(3 * th + ph) + 0.1 * Math.sin(5 * th + ph * 2) + 0.05 * Math.sin(9 * th));
        const x = px * W + Math.cos(th) * rr * 1.25;
        const y = py * H + Math.sin(th) * rr;
        if (a === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
  }
  // the lake, and rivers running into it
  const lx = W * 0.55;
  const ly = H * 0.47;
  c.fillStyle = 'rgba(31,63,153,0.35)';
  c.beginPath();
  for (let a = 0; a <= 48; a++) {
    const th = (a / 48) * Math.PI * 2;
    const rr = 46 * (1 + 0.2 * Math.sin(3 * th + 1) + 0.1 * Math.sin(7 * th));
    const x = lx + Math.cos(th) * rr * 1.3;
    const y = ly + Math.sin(th) * rr;
    if (a === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.fill();
  c.strokeStyle = BLUE;
  c.lineWidth = 2;
  c.stroke();
  // every route, however it wanders, ends in the lake
  const dashes = [[], [14, 8], [4, 6], [18, 5, 3, 5], [2, 4]];
  for (let k = 0; k < 9; k++) {
    const a0 = (k / 9) * Math.PI * 2 + r();
    let x = lx + Math.cos(a0) * W * 0.46;
    let y = ly + Math.sin(a0) * H * 0.46;
    x = Math.min(W - 50, Math.max(50, x));
    y = Math.min(H - 50, Math.max(50, y));
    c.setLineDash(dashes[k % dashes.length]);
    c.strokeStyle = k % 2 ? INK : BLUE;
    c.lineWidth = k % 2 ? 2.2 : 1.6;
    c.beginPath();
    c.moveTo(x, y);
    for (let s = 0; s < 40; s++) {
      const dx = lx - x;
      const dy = ly - y;
      const L = Math.hypot(dx, dy);
      if (L < 50) break;
      const wig = Math.sin(s * 0.7 + k) * 0.9;
      x += (dx / L) * 16 + (-dy / L) * 16 * wig;
      y += (dy / L) * 16 + (dx / L) * 16 * wig;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  c.setLineDash([]);
  // title block
  c.fillStyle = INK;
  c.font = '900 64px "Big Shoulders Display"';
  c.fillText('ROUTE MAP', 60, 104);
  c.font = '500 18px "Martian Mono"';
  c.fillText('SHEET 1 OF 1 · ALL ROUTES SHOWN', 62, 134);
  // legend
  c.strokeStyle = INK;
  c.lineWidth = 1.2;
  c.strokeRect(W - 300, H - 170, 250, 120);
  c.font = '500 15px "Martian Mono"';
  const items = ['ROUTE A', 'ROUTE B', 'ROUTE C', 'ROUTE D'];
  items.forEach((s, i) => {
    c.setLineDash(dashes[i + 1] ?? []);
    c.beginPath();
    c.moveTo(W - 285, H - 144 + i * 26);
    c.lineTo(W - 225, H - 144 + i * 26);
    c.stroke();
    c.setLineDash([]);
    c.fillText(s, W - 210, H - 139 + i * 26);
  });
  // compass rose
  const cx = 120;
  const cy = H - 120;
  c.beginPath();
  c.arc(cx, cy, 44, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(cx, cy - 60);
  c.lineTo(cx + 10, cy);
  c.lineTo(cx, cy + 60);
  c.lineTo(cx - 10, cy);
  c.closePath();
  c.fill();
  c.font = '700 20px "Martian Mono"';
  c.fillText('N', cx - 7, cy - 66);
  creases(c, W, H);
}

function drawRoadmap(c: CanvasRenderingContext2D, W: number, H: number) {
  paperBase(c, W, H, 23);
  c.fillStyle = INK;
  c.font = '900 110px "Big Shoulders Display"';
  c.fillText('AI ROADMAP', 56, 128);
  c.font = '500 20px "Martian Mono"';
  c.fillText('CONFIDENTIAL · DRAFT 14 · WHEN: TBD', 60, 164);
  c.fillRect(56, 186, W - 112, 3);
  // phases: every lane, however it starts, arrows into the same box
  const lanes = ['SCALE IT UP', 'NEW ARCHITECTURE', 'OPEN-SOURCE IT', 'BEAT THE RIVALS'];
  const bx = W - 300;
  const by = H * 0.56;
  lanes.forEach((s, i) => {
    const y = 240 + i * 92;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.strokeRect(60, y, 300, 60);
    c.font = '700 22px "Martian Mono"';
    c.fillText(s, 76, y + 38);
    c.beginPath();
    c.moveTo(362, y + 30);
    c.bezierCurveTo(520, y + 30, bx - 160, by, bx - 12, by);
    c.stroke();
    c.beginPath();
    c.moveTo(bx - 12, by);
    c.lineTo(bx - 30, by - 9);
    c.lineTo(bx - 30, by + 9);
    c.closePath();
    c.fill();
  });
  c.lineWidth = 4;
  c.strokeRect(bx, by - 50, 250, 100);
  c.font = '900 40px "Big Shoulders Display"';
  c.fillText('SUPER-', bx + 22, by - 6);
  c.fillText('INTELLIGENCE', bx + 22, by + 34);
  c.font = '500 16px "Martian Mono"';
  c.fillText('Q? · 20??', bx + 22, by + 76);
  // a margin scrawl
  c.save();
  c.translate(W - 330, 250);
  c.rotate(-0.08);
  c.strokeStyle = BLUE;
  c.fillStyle = BLUE;
  c.lineWidth = 2.5;
  c.font = 'italic 460 34px "Fraunces"';
  c.fillText('same place?', 0, 0);
  c.restore();
  creases(c, W, H);
}

export function paperTexture(kind: 'map' | 'roadmap') {
  const cv = document.createElement('canvas');
  cv.width = 1536;
  cv.height = 1024;
  const c = cv.getContext('2d')!;
  c.scale(1.5, 1.5);
  if (kind === 'map') drawMap(c, 1024, 683);
  else drawRoadmap(c, 1024, 683);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export interface PaperPose {
  /** 0 flat .. 1 fully folded (accordion) */
  fold: number;
  /** the half fold down the middle, radians */
  half: number;
  flutter: number;
  time: number;
}

export class FoldPaper {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private geo: THREE.PlaneGeometry;
  private uv0: Float32Array;
  constructor(tex: THREE.Texture, readonly w = 1.0, readonly h = 0.667, readonly nx = 64, readonly ny = 40) {
    this.geo = new THREE.PlaneGeometry(w, h, nx, ny);
    this.uv0 = (this.geo.getAttribute('uv').array as Float32Array).slice();
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        tMap: { value: tex },
        uKey: { value: new THREE.Vector3(-0.6, 0.6, 0.5).normalize() },
        uKeyCol: { value: new THREE.Color(1.0, 0.96, 0.9) },
        uKeyI: { value: 1.2 },
        uAmb: { value: new THREE.Color(0.06, 0.07, 0.09) },
        uBack: { value: 0.6 },
        uFade: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec3 uKey, uKeyCol, uAmb; uniform float uKeyI, uBack, uFade;
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 n = normalize(vN);
          vec3 v = normalize(cameraPosition - vW);
          bool front = gl_FrontFacing;
          if(!front) n = -n;
          vec3 ink = texture2D(tMap, vUv).rgb;
          // the back shows the print faintly through the paper
          vec3 through = mix(vec3(1.0), ink, 0.22);
          vec3 alb = front ? ink : vec3(0.91, 0.88, 0.8) * through;
          float ndl = dot(n, uKey);
          float dif = max(ndl, 0.0);
          float trans = max(-ndl, 0.0) * uBack;
          vec3 col = alb * (uAmb + uKeyCol * (dif * uKeyI));
          // light through the sheet (backlit): warm glow, the print shows as shadow
          col += vec3(0.9, 0.86, 0.78) * through * trans * 0.45 * (front ? 0.8 : 1.0);
          // a soft sheen at grazing angles
          col += vec3(0.25, 0.27, 0.3) * pow(1.0 - abs(dot(n, v)), 4.0) * 0.4;
          gl_FragColor = vec4(col * uFade, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
  }

  /** fold the sheet (local space: x across, y up the sheet, z its normal) */
  pose(p: PaperPose) {
    const { w, h, nx, ny } = this;
    const pos = this.geo.getAttribute('position') as THREE.BufferAttribute;
    // accordion: integrate the zig-zag angle along x (creases at 1/4, 1/2, 3/4)
    const th = p.fold * 1.25;
    const colX = new Float32Array(nx + 1);
    const colZ = new Float32Array(nx + 1);
    let X = 0;
    let Z = 0;
    const dx = w / nx;
    for (let i = 0; i <= nx; i++) {
      colX[i] = X;
      colZ[i] = Z;
      const u = (i + 0.5) / nx;
      const panel = Math.min(3, Math.floor(u * 4));
      // soft crease: blend the angle over a narrow band around each crease
      const fr = u * 4 - panel;
      const sgn = panel % 2 ? -1 : 1;
      let a = sgn * th;
      if (fr < 0.08 && panel > 0) a = THREE.MathUtils.lerp(-sgn * th, sgn * th, 0.5 + fr / 0.16);
      if (fr > 0.92 && panel < 3) a = THREE.MathUtils.lerp(sgn * th, -sgn * th, (fr - 0.92) / 0.16);
      X += Math.cos(a) * dx;
      Z += Math.sin(a) * dx;
    }
    const cxm = colX[nx] / 2;
    const czm = (colZ[0] + colZ[nx]) / 2;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny; // bottom 0 .. top 1 (PlaneGeometry rows go top to bottom)
      const y = (0.5 - v) * h;
      for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i;
        const u = i / nx;
        let px = colX[i] - cxm;
        let pz = colZ[i] - czm;
        let py = y;
        // half fold about the x axis (the top half swings toward +z)
        if (y > 0) {
          const a = p.half * Math.min(1, y / (h * 0.06));
          py = Math.cos(a) * y;
          pz += Math.sin(a) * y;
        }
        // flutter: a travelling wave through the sheet, strongest at the free corners
        const edge = Math.pow(Math.abs(u - 0.5) * 2, 1.5) * 0.7 + Math.abs(y / h) * 0.6;
        pz += p.flutter * edge * Math.sin(u * 7.0 + p.time * 11.0) * Math.cos(v * 4.0 - p.time * 7.0) * 0.06;
        px += p.flutter * edge * Math.sin(v * 5.0 + p.time * 9.0) * 0.012;
        pos.setXYZ(k, px, py, pz);
      }
    }
    pos.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
