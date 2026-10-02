import * as THREE from 'three';
import { hash, clamp01, smooth, seg, lerp, noise1 } from '../../../kit/anim.ts';
import { PS } from '../palette.ts';
import { text3d, whenSynced, type Text3D } from '../../../kit/text3d.ts';

/**
 * ============================ STAND-INS (builder D) ============================
 * Clearly marked local stand-ins for heroes owned by other builders, used by
 * final.ts and outro.ts (and ch2.ts's stick) ONLY until the real ones land:
 *   StandinShore   → builder A's heroes/ps-shore.ts (beach, paper sea, sky, fire, lit circle)
 *   StandinFigure  → builder A's heroes/ps-codex.ts (THE SKEPTIC, THE LOOKOUT, warriors, unInk)
 *   StandinMind    → builder B's heroes/ps-ship.ts at toMind = 1
 *   StandinStick   → builder B's heroes/ps-stick.ts
 * Delete this file once every section imports the real heroes.
 * World convention assumed here: metres, y up, the fire bowl at the origin,
 * the sea toward -z (waterline at z = WATERLINE), the horizon far down -z.
 */

export const WATERLINE = -7;
export const HORIZON_Z = -260;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** STAND-IN for ps-shore.ts */
export class StandinShore {
  readonly group = new THREE.Group();
  readonly fireLight: THREE.PointLight;
  private flames: THREE.Mesh[] = [];
  private moon: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private waves: { mesh: THREE.Mesh; z: number; ph: number }[] = [];
  private embers: THREE.Mesh;
  constructor(env: THREE.Texture) {
    const sandTex = canvasTex(1024, 1024, (c) => {
      c.fillStyle = PS.amate;
      c.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 9000; i++) {
        c.strokeStyle = hash(i) > 0.5 ? 'rgba(142,107,62,0.18)' : 'rgba(227,201,149,0.16)';
        c.lineWidth = 0.6 + hash(i * 3.1) * 1.4;
        const x = hash(i * 1.7) * 1024;
        const y = hash(i * 2.3) * 1024;
        const a = hash(i * 5.9) * Math.PI;
        const l = 6 + hash(i * 7.3) * 30;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
    });
    sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
    sandTex.repeat.set(60, 60);
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, metalness: 0, envMap: env, envMapIntensity: 0.02 }),
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0, 0);
    this.group.add(sand);
    // the sea: rows of paper wave cut-outs (vertical strips with a curled top edge)
    for (let r = 0; r < 70; r++) {
      const z = WATERLINE - 0.4 - Math.pow(r, 1.45) * 0.9;
      if (z < HORIZON_Z) break;
      const w = 40 + (WATERLINE - z) * 2.2;
      const amp = 0.35 + 0.02 * (WATERLINE - z);
      const s = new THREE.Shape();
      const n = 64;
      s.moveTo(-w / 2, -2);
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const x = -w / 2 + u * w;
        const k = (u * 10 + hash(r) * 3) % 1;
        const y = amp * (0.55 + 0.45 * Math.sin(k * Math.PI * 2) + 0.25 * Math.pow(Math.max(0, Math.sin(k * Math.PI * 2 - 0.6)), 6));
        s.lineTo(x, y);
      }
      s.lineTo(w / 2, -2);
      s.closePath();
      const col = new THREE.Color(PS.sea).lerp(new THREE.Color(PS.seaDeep), clamp01(r / 30));
      const mesh = new THREE.Mesh(
        new THREE.ShapeGeometry(s),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, envMap: env, envMapIntensity: 0.03, side: THREE.DoubleSide }),
      );
      mesh.position.set((hash(r * 3.3) - 0.5) * 4, 0, z);
      this.group.add(mesh);
      this.waves.push({ mesh, z, ph: hash(r * 9.1) * 6.28 });
      // foam lace on the near rows
      if (r < 6) {
        const foam = new THREE.Mesh(
          new THREE.PlaneGeometry(w, 0.08),
          new THREE.MeshStandardMaterial({ color: PS.cotton, roughness: 1, envMap: env, envMapIntensity: 0.05 }),
        );
        foam.position.set(0, amp * 1.05, 0.01);
        mesh.add(foam);
      }
    }
    // the night sky: an indigo dome with pin-prick stars
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTop: { value: new THREE.Color(PS.night).multiplyScalar(0.25) }, uHor: { value: new THREE.Color('#1c2a4a').multiplyScalar(0.5) } },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uTop, uHor; varying vec3 vP;
          float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
          void main(){ vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.5, vP.y));
            vec3 q = floor(vP*420.0); float s = step(0.9965, h(q)) * smoothstep(0.02, 0.2, vP.y);
            c += vec3(0.9,0.92,1.0) * s * 0.7; gl_FragColor = vec4(c,1.0); }`,
      }),
    );
    this.group.add(sky);
    // the fire bowl and the fire
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.3, 0.32, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: '#3b332c', roughness: 0.95, envMap: env, envMapIntensity: 0.02, side: THREE.DoubleSide }),
    );
    bowl.position.y = 0.16;
    this.group.add(bowl);
    this.embers = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(PS.ember).multiplyScalar(2) }));
    this.embers.rotation.x = -Math.PI / 2;
    this.embers.position.y = 0.28;
    this.group.add(this.embers);
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.2 - i * 0.025, 0.7 + i * 0.1, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(i < 2 ? PS.fireHot : PS.fire).multiplyScalar(3), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      f.position.set((hash(i) - 0.5) * 0.15, 0.6, (hash(i * 2) - 0.5) * 0.15);
      this.flames.push(f);
      this.group.add(f);
    }
    this.fireLight = new THREE.PointLight(PS.fire, 40, 0, 2);
    this.fireLight.position.set(0, 0.9, 0);
    this.group.add(this.fireLight);
    this.moon = new THREE.DirectionalLight(PS.moon, 0.12);
    this.moon.position.set(-30, 40, -80);
    this.group.add(this.moon);
    this.hemi = new THREE.HemisphereLight('#1a2850', '#0b0d14', 0.15);
    this.group.add(this.hemi);
  }
  /** fire 0..1 (0 = out), moon 0..1 */
  update(t: number, o: { fire?: number; moon?: number } = {}) {
    const fire = o.fire ?? 1;
    const flick = 0.85 + 0.1 * noise1(t * 7.3, 1) + 0.05 * noise1(t * 17.1, 2);
    this.fireLight.intensity = 46 * fire * flick;
    this.flames.forEach((f, i) => {
      const s = fire * (0.8 + 0.25 * noise1(t * 5 + i * 3, i));
      f.scale.set(s, Math.max(0.001, s * (0.9 + 0.3 * noise1(t * 9 + i, i + 7))), s);
      f.position.y = 0.3 + 0.35 * s;
      f.visible = fire > 0.02;
    });
    (this.embers.material as THREE.MeshBasicMaterial).color.set(PS.ember).multiplyScalar(0.3 + 2.2 * Math.max(fire, 0.15 * clamp01(fire * 8)));
    this.moon.intensity = 0.12 * (o.moon ?? 1);
    this.hemi.intensity = 0.15 * (o.moon ?? 1);
    for (const w of this.waves) {
      w.mesh.rotation.x = 0.06 * Math.sin(t * 0.9 + w.ph);
      w.mesh.position.y = 0.05 * Math.sin(t * 1.1 + w.ph * 1.3);
    }
  }
}

export type StandinKind = 'skeptic' | 'lookout' | 'warrior';

/** STAND-IN for a ps-codex.ts figure: a painted paper standee in profile */
export class StandinFigure {
  readonly group = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  private pivot = new THREE.Group();
  constructor(readonly kind: StandinKind, env: THREE.Texture, seed = 0, readonly height = 1.75) {
    const tex = canvasTex(256, 512, (c) => {
      const body = kind === 'skeptic' ? PS.cotton : kind === 'lookout' ? PS.turquoise : [PS.cochineal, PS.jade, PS.maize][seed % 3];
      c.lineJoin = 'round';
      c.lineWidth = 9;
      c.strokeStyle = PS.ink;
      // legs
      c.fillStyle = '#9a6a45';
      c.beginPath();
      c.rect(100, 340, 26, 160);
      c.rect(136, 340, 26, 160);
      c.fill();
      c.stroke();
      // tunic / armour
      c.fillStyle = body;
      c.beginPath();
      c.moveTo(80, 170);
      c.lineTo(180, 170);
      c.lineTo(196, 360);
      c.lineTo(64, 360);
      c.closePath();
      c.fill();
      c.stroke();
      // head in profile
      c.fillStyle = '#a8734a';
      c.beginPath();
      c.ellipse(132, 120, 42, 50, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // eye
      c.fillStyle = '#fff';
      c.beginPath();
      c.ellipse(152, 112, 9, 6, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // headdress feathers
      for (let i = 0; i < 5; i++) {
        c.fillStyle = [PS.jade, PS.maize, PS.cochineal, PS.turquoise, PS.jade][i];
        c.beginPath();
        c.ellipse(100 + i * 14, 52 - i * 2, 9, 34, -0.5 + i * 0.22, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      if (kind === 'skeptic') {
        // round shield
        c.fillStyle = PS.maize;
        c.beginPath();
        c.arc(92, 250, 46, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    });
    this.mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.95, envMap: env, envMapIntensity: 0.03, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(height * 0.5, height), this.mat);
    m.position.y = height / 2;
    this.pivot.add(m);
    this.group.add(this.pivot);
  }
  /** unInk 0..1: the colour drains to blank paper (0..0.7), then the shape tips (0.7..1) */
  update(t: number, o: { unInk?: number; sit?: boolean; facing?: number } = {}) {
    const u = o.unInk ?? 0;
    const drain = smooth(seg(u, 0, 0.7));
    this.mat.color.set('#ffffff').lerp(new THREE.Color(8, 7.2, 6), 0).multiplyScalar(1);
    this.mat.emissive.set(PS.cotton).multiplyScalar(drain * 0.35);
    this.mat.color.setScalar(1 - 0.6 * drain);
    const tip = smooth(seg(u, 0.7, 1));
    this.pivot.rotation.x = -tip * Math.PI * 0.5;
    this.pivot.scale.y = o.sit ? 0.62 : 1;
    this.group.rotation.y = o.facing ?? 0;
  }
}

/** STAND-IN for ps-ship.ts at toMind = 1: a lattice brain of straight light lines */
export class StandinMind {
  readonly group = new THREE.Group();
  private mat: THREE.LineBasicMaterial;
  constructor(seed = 3) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 420; i++) {
      const u = hash(i * 1.31 + seed);
      const v = hash(i * 2.77 + seed);
      const th = u * Math.PI * 2;
      const ph = Math.acos(2 * v - 1);
      const side = Math.cos(th) > 0 ? 1 : -1;
      const r = 1 + 0.12 * Math.sin(th * 7 + ph * 5);
      const p = V(Math.sin(ph) * Math.cos(th) * 1.25 * r + side * 0.06, Math.cos(ph) * 0.9 * r, Math.sin(ph) * Math.sin(th) * 0.95 * r);
      if (p.y < -0.45) p.y = -0.45 + (p.y + 0.45) * 0.3;
      pts.push(p);
    }
    const seg3: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const d = pts.map((q, j) => ({ j, d: q.distanceTo(pts[i]) })).sort((a, b) => a.d - b.d);
      for (let k = 1; k <= 3; k++) if (d[k].j > i) seg3.push(pts[i].x, pts[i].y, pts[i].z, pts[d[k].j].x, pts[d[k].j].y, pts[d[k].j].z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(seg3, 3));
    this.mat = new THREE.LineBasicMaterial({ color: new THREE.Color(PS.lattice).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.group.add(new THREE.LineSegments(g, this.mat));
  }
  update(t: number, o: { glow?: number } = {}) {
    const g = o.glow ?? 1;
    this.mat.color.set(PS.lattice).multiplyScalar(2.2 * g);
    this.group.rotation.y = 0.08 * Math.sin(t * 0.2);
    this.group.position.y += 0;
  }
}

/** STAND-IN for ps-stick.ts: a ruled line of light from `from` to `to`, extending over [t0, tArrive] */
export class StandinStick {
  readonly group = new THREE.Group();
  private line: THREE.Mesh;
  private mat: THREE.MeshBasicMaterial;
  private flash: THREE.Mesh;
  constructor(radius = 0.012) {
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PS.lattice).multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.CylinderGeometry(radius, radius, 1, 6, 1, true);
    g.translate(0, 0.5, 0);
    g.rotateX(Math.PI / 2);
    this.line = new THREE.Mesh(g, this.mat);
    this.group.add(this.line);
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(PS.lattice).multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.group.add(this.flash);
  }
  /** returns the arrival progress 0..1 */
  update(t: number, from: THREE.Vector3, to: THREE.Vector3, t0: number, tArrive: number, fade = 1) {
    const k = clamp01((t - t0) / Math.max(0.01, tArrive - t0));
    const len = from.distanceTo(to) * k;
    this.line.position.copy(from);
    this.line.lookAt(to);
    this.line.scale.set(1, 1, Math.max(1e-4, len));
    this.line.visible = t >= t0 && fade > 0.01;
    this.mat.opacity = fade;
    const f = t >= tArrive ? Math.exp(-(t - tArrive) / 0.25) : 0;
    this.flash.position.copy(to);
    this.flash.scale.setScalar(0.4 + 2.5 * f);
    (this.flash.material as THREE.MeshBasicMaterial).opacity = f * fade;
    this.flash.visible = f > 0.01;
    return k;
  }
}

/** STAND-IN for ps-stick.ts's HOW WAS THAT ALLOWED? type: words lying on a surface, each lit when its line strikes */
export class StandinHow {
  readonly group = new THREE.Group();
  readonly words: Text3D[] = [];
  readonly ready: Promise<void>;
  constructor(words: string[], size: number) {
    let x = 0;
    const gap = size * 0.35;
    const widths = words.map((w) => w.length * size * 0.5);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    x = -total / 2;
    words.forEach((w, i) => {
      const t = text3d(w, { font: 'display', size, color: PS.lattice, anchorX: 'left', anchorY: 'middle' });
      t.position.set(x, 0, 0);
      x += widths[i] + gap;
      this.words.push(t);
      this.group.add(t);
    });
    this.ready = Promise.all(this.words.map((t) => whenSynced(t))).then(() => undefined);
  }
  /** lit[i] 0..1 per word (0 = dark ink, 1 = struck and glowing) */
  update(lit: number[], show = 1) {
    this.words.forEach((t, i) => {
      const k = lit[i] ?? 0;
      const c = new THREE.Color(PS.amate).multiplyScalar(0.06).lerp(new THREE.Color(PS.lattice).multiplyScalar(2.2), k);
      (t as unknown as { color: THREE.Color }).color = c;
      t.visible = show > 0.01;
    });
  }
  /** world-space centre of word i */
  wordAt(i: number) {
    const t = this.words[i];
    const box = new THREE.Box3().setFromObject(t);
    return box.isEmpty() ? t.getWorldPosition(new THREE.Vector3()) : box.getCenter(new THREE.Vector3());
  }
}

export { lerp };
