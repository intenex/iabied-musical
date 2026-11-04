import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { BR } from '../copy.ts';
import { SH } from '../palette.ts';
import { canvasTexture } from './br-paper.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';

/**
 * The bridge's small props (builder E): THE DOOR's red seam (S1), THE PROOFS on
 * the darkroom line (S5), THE CALENDAR (S7), THE PLUG and its city (S8). Each
 * is a pure function of the times passed to update(). Words: copy.ts BR.
 */

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const std = (env: THREE.Texture, color: THREE.ColorRepresentation, rough = 0.7, metal = 0, envI = 0.05) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  m.envMap = env;
  m.envMapIntensity = envI;
  return m;
};

// ================================================================ S1 THE DOOR's seam
/**
 * The darkroom's safelight leaking under its door into the dark hall: a thin hot red line at the threshold and a
 * soft red pool on the floor. Origin = the door's centre at floor level (world: HALL.slots.darkroom.pos), +z = out
 * into the hall (−z world: rotate the group by π).
 */
/** the IN USE lamp's wash on the wall round the darkroom door (sweep 7): the patch's size (m), the light's falloff
 *  (1 / (1 + falloff r²)), its strength, and the concrete block (m) */
const WALL_WASH = { w: 5.2, h: 3.4, falloff: 1.6, gain: 0.16, block: [0.4, 0.2] as [number, number] };
/** the light leaking under the door onto the floor (its pool's strength). It fades out from the threshold (sweep 7:
 *  its uv ran the other way, so it was brightest 1.4 m out in the hall and cut off there in a hard red band, S1's
 *  frame bottom) */
const POOL_GAIN = 0.3;
/** the uplink switch: port columns (0..11, the uplink at 8) left unpatched besides the uplink's neighbours, so the 16:9
 *  read-along under S8's plug lies on bare ports and the dark shelf, not on the defocused yellow and green boots and
 *  their cables (thirteenth pass) */
const UPLINK_BARE_COLS = [4, 5, 6];
export class DoorSeam {
  readonly group = new THREE.Group();
  private line: THREE.MeshBasicMaterial;
  private pool: THREE.ShaderMaterial;
  private haze: THREE.ShaderMaterial;
  private wash: THREE.ShaderMaterial;
  constructor(w = 0.9, env?: THREE.Texture, h = 2.1) {
    this.line = new THREE.MeshBasicMaterial({ color: new THREE.Color(SH.safelight).multiplyScalar(6) });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.008), this.line);
    l.position.set(0, 0.006, 0.0);
    this.group.add(l);
    this.pool = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(SH.safelight) }, uK: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uK; varying vec2 vUv;
        void main(){ vec2 q = vec2((vUv.x - 0.5) * 2.0, 1.0 - vUv.y); float a = exp(-q.y * 5.0) * (1.0 - smoothstep(0.55, 1.0, abs(q.x))) * (0.6 + 0.4 * exp(-q.y * 30.0));
          gl_FragColor = vec4(uCol * a * ${POOL_GAIN.toFixed(3)} * uK, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, 1.4), this.pool);
    p.rotation.x = -Math.PI / 2;
    p.position.set(0, 0.002, 0.7);
    this.group.add(p);
    // the door's dressing (it faces +z here): a steel frame, a kick plate and a push bar that catch the red lamp
    if (env) {
      const steel = std(env, '#3a3b3d', 0.35, 0.9, 0.6);
      const dark = std(env, '#141414', 0.6, 0.2, 0.3);
      for (const [bw, bh, x, y] of [
        [0.07, h + 0.07, -w / 2 - 0.035, (h + 0.07) / 2],
        [0.07, h + 0.07, w / 2 + 0.035, (h + 0.07) / 2],
        [w + 0.14, 0.07, 0, h + 0.035],
      ] as const) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.06), steel);
        f.position.set(x, y, 0.03);
        this.group.add(f);
      }
      const kick = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.25, 0.004), steel);
      kick.position.set(0, 0.14, 0.012);
      this.group.add(kick);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, w * 0.7, 12), steel);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.02, 0.07);
      this.group.add(bar);
      for (const x of [-w * 0.33, w * 0.33]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.06), dark);
        post.position.set(x, 1.02, 0.04);
        this.group.add(post);
      }
      // a light-tight brush seal along the bottom (the red leaks under it)
      const brush = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, 0.012), dark);
      brush.position.set(0, 0.018, 0.012);
      this.group.add(brush);
    }
    // haze under the IN USE lamp: a soft red cone of lit air (a billboard that faces the camera about y)
    this.haze = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(SH.safelight) }, uK: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uK; varying vec2 vUv;
        void main(){ float y = vUv.y; float halfW = mix(0.5, 0.12, y); float x = abs(vUv.x - 0.5);
          float a = (1.0 - smoothstep(halfW * 0.4, halfW, x)) * smoothstep(0.0, 0.35, y) * (0.35 + 0.65 * y);
          gl_FragColor = vec4(uCol * a * 0.045 * uK, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const hz = new THREE.Mesh(new THREE.PlaneGeometry(1.6, h + 0.2), this.haze);
    hz.position.set(0, (h + 0.2) / 2, 0.45);
    this.group.add(hz);
    // (sweep 7) the IN USE lamp's wash on the painted block wall round the door: it fell on a near-black wall and the
    // door floated in a black frame (br S1, 178.9-182.6, the plainest shot of the bridge). A plane just off the wall
    // adds the lamp's light with its falloff, brighter under the lamp, the block courses and mortar joints catching it;
    // the door and its frame are cut out (they are lit by their own materials). WALL_WASH: size, strength, block size
    const W = WALL_WASH;
    this.wash = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(SH.safelight) }, uK: { value: 1 }, uLamp: { value: new THREE.Vector2(0, h + 0.12) }, uDoor: { value: new THREE.Vector2(w / 2 + 0.08, h + 0.08) } },
      vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uK; uniform vec2 uLamp, uDoor; varying vec2 vP;
        float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main(){
          vec2 p = vP + vec2(0.0, ${(W.h / 2).toFixed(3)});        // wall coords: x across, y up from the floor
          vec2 d = p - uLamp;
          float r2 = dot(d * vec2(1.0, 1.15), d * vec2(1.0, 1.15));
          float a = 1.0 / (1.0 + ${W.falloff.toFixed(2)} * r2);
          a *= mix(0.45, 1.0, smoothstep(0.35, -0.9, d.y));         // the lamp's hood throws it downward
          a *= smoothstep(${(W.w / 2).toFixed(2)}, ${(W.w / 2 - 0.9).toFixed(2)}, abs(p.x)) * smoothstep(${W.h.toFixed(2)}, ${(W.h - 0.7).toFixed(2)}, p.y);
          // painted concrete block: running bond, mortar joints a little darker, each block its own shade
          vec2 b = vec2(p.x / ${W.block[0].toFixed(2)} + 0.5 * step(0.5, fract(p.y / ${(W.block[1] * 2).toFixed(2)})), p.y / ${W.block[1].toFixed(2)});
          vec2 fb = fract(b);
          float joint = smoothstep(0.0, 0.035, min(fb.x, 1.0 - fb.x)) * smoothstep(0.0, 0.07, min(fb.y, 1.0 - fb.y));
          a *= (0.62 + 0.38 * joint) * (0.88 + 0.12 * h12(floor(b)));
          // not on the door and its frame
          a *= 1.0 - (1.0 - smoothstep(0.0, 0.03, abs(p.x) - uDoor.x)) * (1.0 - smoothstep(0.0, 0.03, p.y - uDoor.y));
          gl_FragColor = vec4(uCol * a * ${W.gain.toFixed(3)} * uK, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(W.w, W.h), this.wash);
    wash.position.set(0, W.h / 2, -0.06);
    this.group.add(wash);
  }
  update(level: number) {
    this.line.color.copy(new THREE.Color(SH.safelight)).multiplyScalar(6 * level);
    this.pool.uniforms.uK.value = level;
    this.wash.uniforms.uK.value = level;
    this.haze.uniforms.uK.value = level;
  }
}

// ================================================================ S5 THE PROOFS
/**
 * Three small proof prints pegged on the darkroom's drying line, each a photograph of one modest theorem (white
 * on the print's black, a white border), and on each border a grease-pencil tick that writes itself on its word. Origin = the line's point above the middle print (local to the darkroom group: put the group inside
 * dr.group), +z toward the room's front.
 */
export class ProofPrints {
  readonly group = new THREE.Group();
  private ticks: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  private prints: THREE.Group[] = [];
  /** the prints' spacing along the line (m) and size */
  static readonly STEP = 0.2;
  static readonly W = 0.11;
  static readonly H = 0.14;
  /** each print's hang from its peg (it swings about the print's top edge) */
  private swings: THREE.Group[] = [];
  constructor(env: THREE.Texture, lineY: (x: number) => number, x0: number) {
    BR.proofs.forEach((pf, i) => {
      const g = new THREE.Group();
      const x = x0 + (i - 1) * ProofPrints.STEP;
      g.position.set(x, lineY(x) - 0.03, 0);
      g.rotation.z = (h1(i * 3.1) - 0.5) * 0.05;
      g.rotation.y = (h1(i * 5.3) - 0.5) * 0.2;
      // the print: fibre paper, white border, the theorem as a photograph (white on black, a little glow)
      const tex = canvasTexture(440, 560, (c) => {
        c.fillStyle = '#ece8df';
        c.fillRect(0, 0, 440, 560);
        c.fillStyle = '#0b0b0b';
        c.fillRect(28, 28, 384, 384);
        const gr = c.createRadialGradient(220, 220, 20, 220, 220, 260);
        gr.addColorStop(0, 'rgba(60,60,60,0.5)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr;
        c.fillRect(28, 28, 384, 384);
        c.fillStyle = '#f2f2ee';
        const r = fitText(c, pf.formula, { x: 44, y: 120, w: 352, h: 130 }, { id: `sixteen/br/proof-${i}`, family: 'Fraunces', weight: 600, italic: true, maxSize: 90, minSize: 24, align: 'center', valign: 'middle', maxLines: 1 });
        drawFitted(c, r);
        c.fillStyle = 'rgba(242,242,238,0.75)';
        const n = fitText(c, pf.note, { x: 44, y: 260, w: 352, h: 60 }, { id: `sixteen/br/proof-note-${i}`, family: 'Fraunces', weight: 400, italic: true, maxSize: 44, minSize: 14, align: 'center', valign: 'middle', maxLines: 1 });
        drawFitted(c, n);
      });
      const m = std(env, '#ffffff', 0.6, 0, 0.6);
      m.map = tex;
      m.side = THREE.DoubleSide;
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(ProofPrints.W, ProofPrints.H), m);
      pm.position.y = -ProofPrints.H / 2;
      // (sweep 7) the print and its tick hang from the peg: they swing together about the print's top edge, in the
      // peg's jaws (they swung about the print's middle, so its top edge left the peg and the tick slid off the print)
      const swing = new THREE.Group();
      swing.add(pm);
      g.add(swing);
      this.swings.push(swing);
      // its peg
      const peg = new THREE.Mesh(new RoundedBoxGeometry(0.011, 0.07, 0.013, 2, 0.003), std(env, '#b08c5c', 0.7, 0, 0.5));
      peg.position.set(0, 0.0, 0.002);
      g.add(peg);
      // the grease-pencil tick (a waxy white stroke on the border), revealed along its length by a shader
      const tickMat = new THREE.ShaderMaterial({
        uniforms: { uU: { value: 0 }, uCol: { value: new THREE.Color(0.9, 0.9, 0.85) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform float uU; uniform vec3 uCol; varying vec2 vUv;
          float seg(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
          void main(){
            vec2 p = vUv;
            vec2 A = vec2(0.12, 0.5), B = vec2(0.38, 0.15), C = vec2(0.9, 0.9);
            float h1, h2;
            float d1 = seg(p, A, B, h1), d2 = seg(p, B, C, h2);
            float L1 = length(B - A), L2 = length(C - B);
            float s1 = h1 * L1 / (L1 + L2), s2 = (L1 + h2 * L2) / (L1 + L2);
            float w = 0.07;
            float m1 = (1.0 - smoothstep(w * 0.6, w, d1)) * step(s1, uU);
            float m2 = (1.0 - smoothstep(w * 0.6, w, d2)) * step(s2, uU);
            float m = max(m1, m2);
            // wax: broken where the pencil skipped over the paper's tooth
            float tooth = fract(sin(dot(floor(p * 90.0), vec2(12.9898, 78.233))) * 43758.5453);
            m *= 0.65 + 0.35 * step(0.25, tooth);
            if (m < 0.01) discard;
            gl_FragColor = vec4(uCol * m * 0.02, m);
          }`,
        transparent: true,
        depthWrite: false,
      });
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.035), tickMat);
      tick.position.set(ProofPrints.W * 0.3, -ProofPrints.H + 0.022, 0.0012);
      swing.add(tick);
      this.ticks.push({ mesh: tick, mat: tickMat });
      this.prints.push(g);
      this.group.add(g);
    });
  }
  /** show: each print's arrival on the line (0..1, it swings up into place); ticks: each tick's 0..1 */
  update(t: number, o: { show: number[]; ticks: number[] }) {
    this.prints.forEach((g, i) => {
      const s = clamp01(o.show[i] ?? 1);
      g.visible = s > 0.001;
      g.scale.setScalar(0.85 + 0.15 * sm(s));
      // a little swing as the peg lets go
      this.swings[i].rotation.x = (1 - sm(s)) * 0.6 + Math.sin(t * 5 + i) * 0.03 * Math.exp(-Math.max(0, s - 0.99) * 4);
      this.ticks[i].mat.uniforms.uU.value = clamp01(o.ticks[i] ?? 0);
    });
  }
  /** a print's centre in world space */
  printWorld(i: number, out = new THREE.Vector3()) {
    const g = this.prints[i];
    g.updateMatrixWorld(true);
    return out.set(0, -ProofPrints.H / 2, 0).applyMatrix4(g.matrixWorld);
  }
}

// ================================================================ S7 THE CALENDAR
/**
 * The flip desk calendar: THE SAME OBJECT as the outro's (sections/outro-sheet.ts DeskCalendar, builder A): a
 * portrait page 0.16 × 0.195 m of off-white paper with a red SPRINGTIME band, the day in big black type and a rule,
 * spiral holes along the top, the bottom corners curling up, leaning back on a dark stand with a back plate and a
 * soft shadow. Here the earlier days are still on the pad and flip over the top, one after another, to MONDAY (no
 * year, ever). Origin = its base centre on the desk, +z = its face. Fonts: ic-studio's canvas fonts (await
 * DeskCalendar.create).
 */
export class DeskCalendar {
  readonly group = new THREE.Group();
  private pages: THREE.Group[] = [];
  private circleMat: THREE.ShaderMaterial;
  /** page size (m), the page's lean (rad) and where its top (the binding) sits */
  static readonly W = 0.16;
  static readonly H = 0.195;
  static readonly LEAN = 0.18;
  static async create(env: THREE.Texture) {
    await loadCanvasFonts();
    return new DeskCalendar(env);
  }
  private constructor(env: THREE.Texture) {
    const W = DeskCalendar.W;
    const H = DeskCalendar.H;
    const paperTex = (day: string, i: number) =>
      canvasTexture(900, 1100, (c) => {
        c.fillStyle = '#F4F1EA';
        c.fillRect(0, 0, 900, 1100);
        // paper fibre and a faint yellowing toward the edges
        for (let k = 0; k < 900; k++) {
          c.fillStyle = `rgba(120,110,90,${0.025 + 0.03 * h1(k * 1.3 + i)})`;
          c.fillRect(h1(k * 2.7 + i) * 900, h1(k * 4.1 + i) * 1100, 2 + h1(k) * 10, 1);
        }
        c.fillStyle = '#C8281E';
        c.fillRect(0, 0, 900, 250);
        c.fillStyle = '#2a2a2a';
        for (let k = 0; k < 12; k++) c.fillRect(60 + k * 68, 22, 26, 26);
        c.fillStyle = '#FFFFFF';
        let r = fitText(c, BR.calendar.season, { x: 50, y: 70, w: 800, h: 160 }, { id: `sixteen/br/cal-season-${i}`, family: CF.display7, weight: 700, maxSize: 130, minSize: 40, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.08 });
        drawFitted(c, r);
        c.fillStyle = '#1A1A1A';
        r = fitText(c, day, { x: 50, y: 330, w: 800, h: 560 }, { id: `sixteen/br/cal-day-${i}`, family: CF.display, weight: 900, maxSize: 420, minSize: 100, align: 'center', valign: 'middle', maxLines: 1 });
        drawFitted(c, r);
        c.strokeStyle = 'rgba(0,0,0,0.12)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(60, 960);
        c.lineTo(840, 960);
        c.stroke();
      });
    // the page geometry: pivot at the top edge (the binding); the bottom corners curl toward the viewer
    const pageGeo = () => {
      const g = new THREE.PlaneGeometry(W, H, 16, 20);
      const pp = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pp.count; k++) {
        const x = pp.getX(k) / (W / 2);
        const y = (pp.getY(k) + H / 2) / H; // 0 bottom .. 1 top
        pp.setZ(k, 0.012 * Math.pow(1 - y, 3) * (0.6 + 0.4 * x * x) + 0.004 * Math.max(0, x) * Math.pow(1 - y, 2));
      }
      g.translate(0, -H / 2, 0);
      g.computeVertexNormals();
      return g;
    };
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.11), std(env, '#1c1d1f', 0.5, 0, 0.3));
    stand.position.set(0, 0.006, -0.02);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), std(env, '#2a2b2e', 0.6, 0, 0.3));
    (back.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    back.position.set(0, 0.1, -0.03);
    back.rotation.x = 0.25;
    // the soft contact shadow
    const scv = document.createElement('canvas');
    scv.width = scv.height = 128;
    const sc = scv.getContext('2d')!;
    const sg = sc.createRadialGradient(64, 64, 4, 64, 64, 64);
    sg.addColorStop(0, 'rgba(0,0,0,0.55)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    sc.fillStyle = sg;
    sc.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(scv), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(-0.06, 0.002, 0.03);
    this.group.add(shadow, stand, back);
    // the pad: pages hang from the binding at the top of the page (the outro's page centre is at y 0.105)
    const pad = new THREE.Group();
    pad.position.set(0, 0.105 + (H / 2) * Math.cos(DeskCalendar.LEAN), 0.012 - (H / 2) * Math.sin(DeskCalendar.LEAN));
    pad.rotation.x = -DeskCalendar.LEAN;
    this.group.add(pad);
    const days = BR.calendar.days;
    const geo = pageGeo();
    days.forEach((day, i) => {
      const m = std(env, '#ffffff', 0.85, 0, 0.3);
      m.map = paperTex(day, i);
      m.side = THREE.FrontSide;
      const rear = std(env, '#e6e2d8', 0.9, 0, 0.3);
      rear.side = THREE.BackSide;
      const pg = new THREE.Group();
      pg.add(new THREE.Mesh(geo, m), new THREE.Mesh(geo, rear));
      // stack: earlier days in front
      pg.position.z = (days.length - 1 - i) * 0.0008;
      pad.add(pg);
      this.pages.push(pg);
    });
    // the red marker loop drawn round MONDAY, written on
    this.circleMat = new THREE.ShaderMaterial({
      uniforms: { uU: { value: 0 }, uCol: { value: new THREE.Color('#d0201b') } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uU; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          vec2 q = (vUv - 0.5) * 2.0;
          float a = atan(q.y, q.x); float s = fract((a + 3.14159) / 6.28318 + 0.15);
          float r = length(q);
          float ring = 1.0 - smoothstep(0.035, 0.06, abs(r - 0.86 - 0.04 * sin(a * 2.0 + 1.0)));
          float m = ring * step(s, uU);
          if (m < 0.01) discard;
          gl_FragColor = vec4(uCol * 0.6 * m, m * 0.9);
        }`,
      transparent: true,
      depthWrite: false,
    });
    const circle = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.98, H * 0.5), this.circleMat);
    circle.position.set(0, -H * 0.56, 0.0035);
    pad.add(circle);
  }
  /** flips: the time each page flips over the binding (earliest page first); circle: 0..1 the marker loop */
  update(t: number, o: { flips: number[]; circle: number }) {
    const n = this.pages.length;
    this.pages.forEach((pg, i) => {
      const tf = i < n - 1 ? (o.flips[i] ?? Infinity) : Infinity;
      const u = clamp01((t - tf) / 0.24);
      const e = u * u * (3 - 2 * u);
      // up and over the binding to hang down the back, a little flutter as it goes
      pg.rotation.x = -e * (Math.PI * 0.97) + (u > 0 && u < 1 ? Math.sin(u * Math.PI) * 0.1 : 0);
      pg.visible = u < 1;
    });
    this.circleMat.uniforms.uU.value = clamp01(o.circle) * 1.15;
  }
}

// ================================================================ S8 THE PLUG
/**
 * A network switch on a shelf by a window at night: a row of ports with link lights, one taped UPLINK · THE WORLD.
 * A fat cable's plug slides in, clicks, and its link light comes on green; then every port's light wakes (the
 * world on the other end). Beyond the glass, the city's lights out of focus. Origin = the switch's front-centre,
 * +z = out of its face (toward the camera), +y up.
 */
export class Uplink {
  readonly group = new THREE.Group();
  private plug: THREE.Group;
  private leds: THREE.InstancedMesh;
  private ledMat: THREE.ShaderMaterial;
  private city: THREE.Points;
  private cityMat: THREE.ShaderMaterial;
  /** the port the plug goes into (local) */
  static readonly PORT = new THREE.Vector3(0.06, 0.012, 0);
  constructor(env: THREE.Texture, lens: Record<string, THREE.IUniform>) {
    const g = this.group;
    // the switch: a 1U steel box with a port field
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.044, 0.25, 2, 0.003), std(env, '#2b2e31', 0.45, 0.6, 0.5));
    body.position.set(0, 0, -0.125);
    g.add(body);
    const faceTex = canvasTexture(1760, 176, (c) => {
      c.fillStyle = '#1c1e20';
      c.fillRect(0, 0, 1760, 176);
      // 24 ports in two rows (sockets drawn as dark rectangles with gold contacts)
      for (let k = 0; k < 24; k++) {
        const col = Math.floor(k / 2);
        const row = k % 2;
        const x = 240 + col * 100;
        const y = 22 + row * 76;
        c.fillStyle = '#050505';
        c.fillRect(x, y, 70, 56);
        c.fillStyle = '#7a6a3a';
        for (let p = 0; p < 8; p++) c.fillRect(x + 8 + p * 7, y + 6, 4, 12);
      }
      c.fillStyle = '#9aa0a6';
      const r = fitText(c, 'SWITCH 24', { x: 20, y: 60, w: 190, h: 56 }, { id: 'sixteen/br/switch-name', family: 'Martian Mono', weight: 600, maxSize: 30, minSize: 10, upper: true, align: 'left', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.044), std(env, '#ffffff', 0.5, 0.2, 0.3));
    (face.material as THREE.MeshStandardMaterial).map = faceTex;
    face.position.z = 0.0002;
    g.add(face);
    // the UPLINK tape label above the port
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.016), std(env, '#ffffff', 0.85, 0, 0.2));
    (tape.material as THREE.MeshStandardMaterial).map = canvasTexture(600, 128, (c) => {
      c.fillStyle = '#e9e2c8';
      c.fillRect(0, 0, 600, 128);
      c.fillStyle = '#141414';
      const r = fitText(c, BR.jack, { x: 16, y: 10, w: 568, h: 108 }, { id: 'sixteen/br/jack', family: 'Martian Mono', weight: 700, maxSize: 64, minSize: 14, upper: true, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
    });
    tape.position.set(Uplink.PORT.x, 0.034, 0.003);
    tape.rotation.z = -0.03;
    g.add(tape);
    // the link lights: one beside each port (instanced), lit in the shader by a per-port wake time
    const ledGeo = new THREE.BoxGeometry(0.004, 0.003, 0.002);
    this.ledMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uWake: { value: 1e9 }, uLink: { value: 1e9 }, uCascade: { value: 0.06 } },
      vertexShader: /* glsl */ `attribute float aK; varying float vK; void main(){ vK = aK; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uT, uWake, uLink, uCascade; varying float vK;
        float hsh(float n){ return fract(sin(n * 91.7) * 43758.5); }
        void main(){
          // the uplink (k = 0) comes on at uLink; the others cascade on from uWake, then flicker with traffic
          float on = vK < 0.5 ? step(uLink, uT) : step(uWake + vK * uCascade, uT);
          float act = step(0.35, hsh(floor(uT * 18.0) + vK * 13.0));
          vec3 green = vec3(0.25, 2.6, 0.7);
          vec3 amber = vec3(2.2, 1.1, 0.15);
          vec3 c = mix(vec3(0.004), green * (0.55 + 0.45 * act), on);
          if (vK < 0.5 && uT > uLink + 0.35) c += amber * act * 0.5;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.leds = new THREE.InstancedMesh(ledGeo, this.ledMat, 24);
    const aK = new Float32Array(24);
    const m = new THREE.Matrix4();
    // index 0 = the uplink port's light; the rest cascade outward from it
    const ports: THREE.Vector3[] = [];
    for (let k = 0; k < 24; k++) {
      const col = Math.floor(k / 2);
      const row = k % 2;
      ports.push(new THREE.Vector3(-0.22 + (240 + col * 100 + 82) / 4000, 0.022 - (22 + row * 76 + 10) / 4000, 0.001));
    }
    const up = ports.findIndex((p) => Math.abs(p.x - Uplink.PORT.x) < 0.02 && p.y > 0);
    const orderIdx = ports.map((p, k) => ({ k, d: p.distanceTo(ports[up >= 0 ? up : 0]) })).sort((a, b) => a.d - b.d);
    orderIdx.forEach(({ k }, rank) => {
      m.makeTranslation(ports[k].x, ports[k].y, ports[k].z);
      this.leds.setMatrixAt(rank, m);
      aK[rank] = rank;
    });
    const uplinkPort = ports[up >= 0 ? up : 0];
    Uplink.PORT.set(uplinkPort.x - 0.012, uplinkPort.y - 0.004, 0);
    this.leds.geometry.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1));
    g.add(this.leds);
    // the plug and its fat cable (the cable curves back and away toward the window)
    this.plug = new THREE.Group();
    const housing = new THREE.Mesh(new RoundedBoxGeometry(0.0135, 0.011, 0.024, 2, 0.0015), new THREE.MeshPhysicalMaterial({ color: '#cfe0e8', roughness: 0.15, transmission: 0.6, thickness: 0.01, envMap: env, envMapIntensity: 0.6 }));
    housing.position.z = 0.012;
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.002, 0.018), housing.material);
    latch.position.set(0, 0.0065, 0.016);
    latch.rotation.x = -0.15;
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.016, 0.0135, 0.03, 2, 0.003), std(env, '#2a62c9', 0.5, 0, 0.3));
    boot.position.z = 0.037;
    const cablePts = [new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(0, -0.004, 0.12), new THREE.Vector3(0.05, -0.05, 0.28), new THREE.Vector3(0.2, -0.16, 0.42), new THREE.Vector3(0.45, -0.3, 0.5)];
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 48, 0.0042, 10), std(env, '#2a62c9', 0.55, 0, 0.3));
    this.plug.add(housing, latch, boot, cable);
    g.add(this.plug);
    // every other port is already patched: grey, yellow and white cables run out of the switch toward the camera and
    // drop off the shelf in loose loops (foreground depth, and the joke: one empty port left, taped THE WORLD)
    const cableCols = ['#8b8f94', '#c9a227', '#d9d9d4', '#8b8f94', '#4c7a3a', '#8b8f94'];
    ports.forEach((pt, k) => {
      if (k === (up >= 0 ? up : 0)) return;
      if (h1(k * 3.3) < 0.18) return; // a few ports stay empty
      if (Math.abs(pt.x - ports[up >= 0 ? up : 0].x) < 0.03) return; // the uplink's neighbours stay clear
      if (UPLINK_BARE_COLS.includes(Math.floor(k / 2))) return; // and a bare run under the read-along
      const col = cableCols[k % cableCols.length];
      const plugM = std(env, '#cfd6da', 0.25, 0, 0.4);
      const hp = new THREE.Mesh(new RoundedBoxGeometry(0.0135, 0.011, 0.022, 2, 0.0015), plugM);
      hp.position.set(pt.x - 0.012, pt.y - 0.004, 0.009);
      g.add(hp);
      const bootM = std(env, col, 0.55, 0, 0.3);
      const bt = new THREE.Mesh(new RoundedBoxGeometry(0.015, 0.0125, 0.026, 2, 0.003), bootM);
      bt.position.set(pt.x - 0.012, pt.y - 0.004, 0.032);
      g.add(bt);
      const sx = pt.x - 0.012;
      const sy = pt.y - 0.004;
      const fall = 0.12 + 0.2 * h1(k * 5.1);
      // out of the port, a short arc over the shelf's lip, then down in a loose hang below the switch
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, sy, 0.045),
        new THREE.Vector3(sx + (h1(k) - 0.5) * 0.01, sy - 0.006, 0.075),
        new THREE.Vector3(sx + (h1(k * 2.1) - 0.5) * 0.03, sy - 0.04, 0.105),
        new THREE.Vector3(sx + (h1(k * 4.3) - 0.5) * 0.06, sy - fall, 0.11 + 0.01 * h1(k * 8.8)),
        new THREE.Vector3(sx + (h1(k * 6.1) - 0.5) * 0.1, sy - fall - 0.3, 0.1),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.0032, 8), bootM));
    });
    // the raking light: a sodium streetlight through the window, low from the left, grazing the switch's face so
    // its ports, plugs and the tape catch hard edges; a cool hall-blue rim from the right
    const rake = new THREE.SpotLight(new THREE.Color(1.0, 0.62, 0.3), 3.2, 3, 0.35, 0.5, 2);
    rake.position.set(-0.75, 0.12, 0.05);
    rake.target.position.set(0.05, 0.0, 0.0);
    const rim = new THREE.SpotLight(new THREE.Color(0.45, 0.55, 1.0), 1.2, 3, 0.5, 0.6, 2);
    rim.position.set(0.7, 0.25, 0.25);
    rim.target.position.set(0.05, 0.0, 0.02);
    g.add(rake, rake.target, rim, rim.target);
    // the shelf it sits on
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 0.5), std(env, '#1f1d1b', 0.6, 0, 0.2));
    shelf.position.set(0, -0.032, -0.15);
    g.add(shelf);
    // the city beyond the window (points that defocus themselves, as dust.ts): warm windows, cool streetlights
    const N = 1400;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const d = 30 + 220 * h1(i * 1.7) ** 1.5;
      const ax = (h1(i * 2.3) - 0.5) * 1.6;
      pos.set([Math.sin(ax) * d, -2 + (h1(i * 3.1) ** 3) * 18 * (60 / d) - 0.02 * d, -Math.cos(ax) * d], i * 3);
      const warm = h1(i * 4.7) > 0.35;
      const c = warm ? [1.0, 0.72, 0.38] : [0.62, 0.78, 1.0];
      col.set(c, i * 3);
      seed[i] = h1(i * 5.9);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    cg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    cg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.cityMat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uT: { value: 0 }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed; attribute vec3 color; uniform float uFocus, uCoC, uPxH, uT;
        uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft; varying vec3 vC;
        void main(){
          vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.8 + 1.6 * seed) * uPxH * 0.06 / z;
          float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 70.0);
          float tw = 0.85 + 0.15 * sin(uT * (1.0 + seed * 3.0) + seed * 40.0);
          vA = (0.3 + 0.7 * fract(seed * 7.3)) * tw * clamp((core * core) / (size * size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vC = color;
        }`,
      fragmentShader: /* glsl */ `uniform float uAmt; varying float vA; varying float vSoft; varying vec3 vC;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c, c)) * 2.0; if (r > 1.0) discard;
          float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
          gl_FragColor = vec4(vC * vA * uAmt * fall * 1.6, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.city = new THREE.Points(cg, this.cityMat);
    this.city.frustumCulled = false;
    this.city.position.set(0, 0, -2.5);
    g.add(this.city);
    // the window frame between (a dark mullion, so the city reads as through glass)
    const mull = std(env, '#0c0c0c', 0.5, 0.3, 0.3);
    for (const [w, h, x, y] of [
      [0.05, 3, -0.7, 0.8],
      [0.05, 3, 0.9, 0.8],
      [3, 0.05, 0, 0.35],
    ] as const) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), mull);
      b.position.set(x, y, -1.2);
      g.add(b);
    }
  }
  /** plug 0..1 (0 = held 6 cm out, 1 = clicked home); link = when its light comes on; wake = when the rest cascade on */
  update(t: number, o: { plug: number; link: number; wake: number; city?: number }) {
    const u = clamp01(o.plug);
    // a slide with a firm last millimetre (the latch clicking)
    const d = 0.06 * (1 - sm(u)) + (u > 0.97 ? -0.0006 * Math.exp(-(t - o.link) * 30) : 0);
    this.plug.position.set(Uplink.PORT.x, Uplink.PORT.y, d - 0.008);
    this.ledMat.uniforms.uT.value = t;
    this.ledMat.uniforms.uLink.value = o.link;
    this.ledMat.uniforms.uWake.value = o.wake;
    this.cityMat.uniforms.uT.value = t;
    this.cityMat.uniforms.uAmt.value = o.city ?? 1;
  }
}

// ================================================================ the desk lamp (S2, S7)
/**
 * A swing-arm desk lamp left on at the end of the bench (the lab lights they left on): a weighted base, two arms,
 * a conical shade with a warm bulb, and the real light it throws (a spot down onto the bench). Origin = its base on
 * the desk; the shade reaches toward −x / +z by default (turn the group to aim it).
 */
export class DeskLamp {
  readonly group = new THREE.Group();
  readonly light: THREE.SpotLight;
  private bulb: THREE.MeshBasicMaterial;
  constructor(env: THREE.Texture, reach = new THREE.Vector3(-0.42, 0.42, 0.05)) {
    const metal = std(env, '#202326', 0.35, 0.8, 0.6);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.025, 28), metal);
    base.position.y = 0.0125;
    this.group.add(base);
    const elbow = new THREE.Vector3(0.02, 0.36, -0.05);
    const head = reach.clone();
    const rod = (a: THREE.Vector3, b: THREE.Vector3) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, a.distanceTo(b), 10), metal);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      this.group.add(m);
    };
    rod(new THREE.Vector3(0, 0.025, 0), elbow);
    rod(elbow, head);
    for (const p of [elbow, head]) {
      const j = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8), metal);
      j.position.copy(p);
      this.group.add(j);
    }
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.085, 0.13, 28, 1, true), std(env, '#1d3a2e', 0.4, 0.3, 0.6));
    shade.material.side = THREE.DoubleSide;
    shade.position.copy(head).add(new THREE.Vector3(-0.03, -0.05, 0));
    shade.rotation.z = -0.35;
    this.group.add(shade);
    this.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.8, 3.2) });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), this.bulb);
    b.position.copy(shade.position).add(new THREE.Vector3(-0.012, -0.035, 0));
    this.group.add(b);
    this.light = new THREE.SpotLight(new THREE.Color(1.0, 0.82, 0.62), 2.2, 4, 0.95, 0.6, 2);
    this.light.position.copy(b.position);
    this.light.target.position.copy(b.position).add(new THREE.Vector3(-0.35, -1, 0.05));
    this.group.add(this.light, this.light.target);
  }
  /** point the shade's light at a world point (call after the group is placed) */
  aimAt(world: THREE.Vector3) {
    this.group.updateMatrixWorld(true);
    this.light.target.position.copy(this.group.worldToLocal(world.clone()));
    this.light.target.updateMatrixWorld(true);
  }
  update(level: number) {
    this.light.intensity = 2.2 * level;
    this.bulb.color.setRGB(6 * level, 4.8 * level, 3.2 * level);
  }
}

// ================================================================ the door lamp's glow (S1)
/** the red IN USE lamp over the darkroom door actually lights the door and its sign (a dim red point light) */
export function doorLampLight() {
  const l = new THREE.PointLight(new THREE.Color(SH.safelight), 4.0, 8, 2);
  return l;
}
