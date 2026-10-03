import * as THREE from 'three';
import { fitText, drawFitted, fitWidth } from '../../../kit/fit.ts';
import { CF } from '../../../heroes/ic-studio.ts';
import { QZ } from '../palette.ts';
import { V1 } from '../copy.ts';
import { phys, chromeM, canvas, tex, rr, rbox, fontsReady } from './v1-props.ts';
import { codeBits } from './v1-exhibit.ts';

/**
 * THE OSCILLOSCOPE (builder B, verse 1 shots S8–S9 "It flickers with the secret,
 * and some humans read it with a phone!"): the film's motivated medium switch
 * for v1 (docs/storyboard-09.md › Style fidelity). A 1960s dual-trace lab
 * oscilloscope on a chrome cart beside the plinth (generic: no brand), rendered
 * as the real instrument:
 *   - the CRT: green P31 phosphor, a bright beam core with its bloom, PERSISTENCE (the trace's last
 *     sweeps fading behind it), an etched graticule on the faceplate in front of the phosphor (8 × 10
 *     divisions, minor ticks on the centre lines), curved glass catching the studio;
 *   - CH 1: the power light's brightness (magnified): a steady line that dips each time the phone works
 *     with its code (a second dip for every 1), the dips the book describes;
 *   - CH 2: the bits read off those dips, a square wave that builds once someone reads it;
 *   - a rear-projection readout strip under the screen (the period's display that could show letters)
 *     spelling SECRET CODE: 3F 9A C1 … byte by byte;
 *   - the panel's engraved labels in the instrument's own voice (V1.scope).
 *
 *   const sc = await Scope.create(env);  stage.add(sc.group); sc.group.position/rotation = SCOPE.at/yaw
 *   sc.draw(t, { decoded, ch2, trace })   per FRAME (prepare): repaints the CRT and the readout
 *       decoded: how many bytes the readout shows (0..8); ch2: 0..1 the bits trace drawn so far;
 *       trace: 0..1 the beam's brightness (0 = off)
 *   sc.anchor('screen' | 'readout' | 'plate' | 'top', out?)   world points
 */

export const SCOPE = {
  /** stage-local placement beside the plinth, heading (0 faces the audience) */
  at: new THREE.Vector3(1.2, 0, 1.25),
  yaw: -0.62,
  /** body size; the CRT's visible screen (w × h) and its centre on the front panel */
  body: { w: 0.44, h: 0.31, d: 0.5 },
  screen: { w: 0.17, h: 0.136, x: -0.075, y: 0.035 },
  /** the cart: top height */
  cartH: 0.72,
  /** the trace: bits shown across the screen, the window's drift (bits per second of film time) */
  bitsAcross: 8,
  drift: 1.1,
};

const PH = '#5DFF9A';

export class Scope {
  readonly group = new THREE.Group();
  private crt!: { cv: HTMLCanvasElement; c: CanvasRenderingContext2D; tex: THREE.CanvasTexture };
  private ro!: { cv: HTMLCanvasElement; c: CanvasRenderingContext2D; tex: THREE.CanvasTexture };
  private anchors: Record<string, THREE.Object3D> = {};
  private roShown = -1;

  static async create(env: THREE.Texture) {
    await fontsReady();
    const s = new Scope();
    s.build(env);
    return s;
  }

  private mark(name: string, parent: THREE.Object3D, x: number, y: number, z: number) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    this.anchors[name] = o;
  }

  private build(env: THREE.Texture) {
    const G = this.group;
    const chrome = chromeM(env, 0.14);
    const B = SCOPE.body;
    const H0 = SCOPE.cartH;
    // ---- the cart: a chrome frame on casters, two black shelves
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, H0, 12), chrome);
        leg.position.set(sx * 0.24, H0 / 2 + 0.04, sz * 0.26);
        G.add(leg);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 18), phys(env, { color: 0x111111, roughness: 0.6 }));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx * 0.24, 0.026, sz * 0.26);
        G.add(wheel);
      }
    for (const y of [0.22, H0]) {
      const shelf = new THREE.Mesh(rbox(0.52, 0.022, 0.58, 0.008), phys(env, { color: 0x15161a, roughness: 0.35, env: 0.4, clearcoat: 0.4 }));
      shelf.position.y = y + 0.03;
      G.add(shelf);
    }
    // ---- the scope's case (period blue-grey) and its front panel
    const body = new THREE.Group();
    body.position.set(0, H0 + 0.04 + B.h / 2, -0.02);
    G.add(body);
    const caseM = phys(env, { color: 0x5f6f78, roughness: 0.55, env: 0.45, clearcoat: 0.25 });
    const shell = new THREE.Mesh(rbox(B.w, B.h, B.d, 0.018, 4), caseM);
    body.add(shell);
    // the panel: a brushed light grey plate with the engraved labels (one canvas)
    const PW = 1600;
    const PHt = Math.round((PW * (B.h - 0.03)) / (B.w - 0.03));
    const [pcv, pc] = canvas(PW, PHt);
    const pg = pc.createLinearGradient(0, 0, PW, 0);
    pg.addColorStop(0, '#C9CCC8');
    pg.addColorStop(1, '#B9BDB9');
    pc.fillStyle = pg;
    pc.fillRect(0, 0, PW, PHt);
    pc.globalAlpha = 0.06;
    for (let x = 0; x < PW; x += 3) {
      pc.fillStyle = (x * 13) % 7 < 3 ? '#FFFFFF' : '#5A5E5A';
      pc.fillRect(x, 0, 1, PHt);
    }
    pc.globalAlpha = 1;
    const px = (m: number) => ((m + (B.w - 0.03) / 2) / (B.w - 0.03)) * PW;
    const py = (m: number) => (1 - (m + (B.h - 0.03) / 2) / (B.h - 0.03)) * PHt;
    const S = SCOPE.screen;
    pc.fillStyle = '#232628';
    // the plate (name) over the right-hand controls, the channel labels by their knobs
    const lab = (text: string, x0: number, y0: number, w: number, h: number, size: number, id: string, fam: string = CF.monoLight) => {
      pc.fillStyle = '#26292B';
      drawFitted(pc, fitText(pc, text, { x: px(x0), y: py(y0), w: (w / (B.w - 0.03)) * PW, h: (h / (B.h - 0.03)) * PHt }, { id: `quiz/v1/scope-${id}`, family: fam, weight: 500, maxSize: size, minSize: 10, upper: true, tracking: 0.08, align: 'left', padding: 2 }));
    };
    lab(V1.scope.plate, 0.04, 0.125, 0.15, 0.026, 60, 'plate', CF.display7);
    lab(V1.scope.channel, 0.04, 0.09, 0.15, 0.02, 30, 'ch1');
    lab(V1.scope.time, 0.04, -0.03, 0.15, 0.018, 30, 'time');
    lab(V1.scope.ch2, 0.04, 0.025, 0.15, 0.018, 30, 'ch2');
    lab(V1.scope.zoom, 0.04, 0.06, 0.15, 0.018, 30, 'zoom');
    // the knob dials' engraved ticks
    const knobs: [number, number, number][] = [
      [0.07, 0.042, 0.016],
      [0.13, 0.042, 0.016],
      [0.07, -0.005, 0.016],
      [0.13, -0.005, 0.016],
      [0.07, -0.06, 0.02],
      [0.14, -0.06, 0.012],
    ];
    pc.strokeStyle = '#2A2D2F';
    pc.lineWidth = 3;
    for (const [kx, ky, kr] of knobs) {
      const cx = px(kx);
      const cy = py(ky);
      const r = (kr / (B.w - 0.03)) * PW;
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.75 + (i / 10) * 1.5);
        pc.beginPath();
        pc.moveTo(cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r * 1.25);
        pc.lineTo(cx + Math.cos(a) * r * 1.45, cy + Math.sin(a) * r * 1.45);
        pc.stroke();
      }
    }
    // the bezel's dark surround drawn on the panel
    pc.fillStyle = '#121314';
    rr(pc, px(S.x - S.w / 2 - 0.016), py(S.y + S.h / 2 + 0.016), (S.w + 0.032) / (B.w - 0.03) * PW, (S.h + 0.032) / (B.h - 0.03) * PHt, 30);
    pc.fill();
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(B.w - 0.03, B.h - 0.03), phys(env, { map: tex(pcv), roughness: 0.42, metalness: 0.35, env: 0.7 }));
    panel.position.z = B.d / 2 + 0.0015;
    body.add(panel);
    // knobs: black bakelite caps on chrome skirts
    const bake = phys(env, { color: 0x0e0e10, roughness: 0.3, env: 0.5, clearcoat: 0.6 });
    for (const [kx, ky, kr] of knobs) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(kr * 1.15, kr * 1.2, 0.006, 32), chrome);
      skirt.rotation.x = Math.PI / 2;
      skirt.position.set(kx, ky, B.d / 2 + 0.004);
      body.add(skirt);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(kr * 0.75, kr * 0.85, 0.016, 28), bake);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(kx, ky, B.d / 2 + 0.014);
      body.add(cap);
    }
    // the CRT: a hood, the phosphor, the graticule, the glass
    // the hood: a black rubber frame round the screen (hollow: the phosphor shows through it)
    const hs = new THREE.Shape();
    const hw = S.w / 2 + 0.016;
    const hh = S.h / 2 + 0.016;
    hs.moveTo(-hw, -hh);
    hs.lineTo(hw, -hh);
    hs.lineTo(hw, hh);
    hs.lineTo(-hw, hh);
    const hole = new THREE.Path();
    const iw = S.w / 2;
    const ih = S.h / 2;
    const ir = 0.012;
    hole.moveTo(-iw + ir, -ih);
    hole.lineTo(iw - ir, -ih);
    hole.quadraticCurveTo(iw, -ih, iw, -ih + ir);
    hole.lineTo(iw, ih - ir);
    hole.quadraticCurveTo(iw, ih, iw - ir, ih);
    hole.lineTo(-iw + ir, ih);
    hole.quadraticCurveTo(-iw, ih, -iw, ih - ir);
    hole.lineTo(-iw, -ih + ir);
    hole.quadraticCurveTo(-iw, -ih, -iw + ir, -ih);
    hs.holes.push(hole);
    const hood = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 }), phys(env, { color: 0x0b0b0c, roughness: 0.75, env: 0.2 }));
    hood.position.set(S.x, S.y, B.d / 2 - 0.004);
    body.add(hood);
    const [ccv, cc] = canvas(1024, Math.round((1024 * S.h) / S.w));
    this.crt = { cv: ccv, c: cc, tex: tex(ccv) };
    const phosphor = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshBasicMaterial({ map: this.crt.tex, toneMapped: false }));
    phosphor.position.set(S.x, S.y, B.d / 2 + 0.016);
    body.add(phosphor);
    // the graticule: etched into the faceplate just in front of the phosphor (it catches light; it doesn't glow)
    const [gcv, gc] = canvas(1024, Math.round((1024 * S.h) / S.w));
    const GW = gcv.width;
    const GH = gcv.height;
    gc.clearRect(0, 0, GW, GH);
    gc.strokeStyle = 'rgba(210,230,220,0.55)';
    gc.lineWidth = 2;
    for (let i = 0; i <= 10; i++) {
      gc.beginPath();
      gc.moveTo((i / 10) * GW, 0);
      gc.lineTo((i / 10) * GW, GH);
      gc.stroke();
    }
    for (let j = 0; j <= 8; j++) {
      gc.beginPath();
      gc.moveTo(0, (j / 8) * GH);
      gc.lineTo(GW, (j / 8) * GH);
      gc.stroke();
    }
    gc.lineWidth = 2;
    for (let i = 0; i <= 50; i++) {
      const x = (i / 50) * GW;
      gc.beginPath();
      gc.moveTo(x, GH / 2 - 7);
      gc.lineTo(x, GH / 2 + 7);
      gc.stroke();
    }
    for (let j = 0; j <= 40; j++) {
      const y = (j / 40) * GH;
      gc.beginPath();
      gc.moveTo(GW / 2 - 7, y);
      gc.lineTo(GW / 2 + 7, y);
      gc.stroke();
    }
    const grat = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h), new THREE.MeshStandardMaterial({ map: tex(gcv), transparent: true, roughness: 0.6, emissive: 0x0a140e, depthWrite: false }));
    grat.position.set(S.x, S.y, B.d / 2 + 0.0175);
    grat.renderOrder = 3;
    body.add(grat);
    const glassG = new THREE.PlaneGeometry(S.w + 0.01, S.h + 0.01, 12, 10);
    const gp = glassG.getAttribute('position');
    for (let i = 0; i < gp.count; i++) gp.setZ(i, 0.004 * (1 - (gp.getX(i) / (S.w / 2)) ** 2 * 0.5 - (gp.getY(i) / (S.h / 2)) ** 2 * 0.5));
    glassG.computeVertexNormals();
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    glassM.envMap = env;
    glassM.envMapIntensity = 1.2;
    const glass = new THREE.Mesh(glassG, glassM);
    glass.position.set(S.x, S.y, B.d / 2 + 0.019);
    glass.renderOrder = 4;
    body.add(glass);
    // the readout strip under the screen: 16 rear-projection cells behind a smoked window
    const [rcv, rcc] = canvas(1600, 200);
    this.ro = { cv: rcv, c: rcc, tex: tex(rcv) };
    const roW = S.w + 0.02;
    const roH = 0.022;
    const roMesh = new THREE.Mesh(new THREE.PlaneGeometry(roW, roH), new THREE.MeshBasicMaterial({ map: this.ro.tex, toneMapped: false }));
    roMesh.position.set(S.x, S.y - S.h / 2 - 0.032, B.d / 2 + 0.006);
    body.add(roMesh);
    const roFrame = new THREE.Mesh(rbox(roW + 0.012, roH + 0.01, 0.006, 0.003), chrome);
    roFrame.position.set(S.x, S.y - S.h / 2 - 0.032, B.d / 2 + 0.002);
    body.add(roFrame);
    // a coiled cable out of the side toward the plinth (the phone camera's feed)
    const coil: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const u = i / 160;
      const a = u * Math.PI * 2 * 18;
      coil.push(new THREE.Vector3(-B.w / 2 - 0.02 - u * 0.5, -B.h / 2 + 0.04 - u * 0.2 + Math.sin(a) * 0.012, 0.1 + Math.cos(a) * 0.012 - u * 0.1));
    }
    body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 600, 0.0028, 6, false), phys(env, { color: 0x101010, roughness: 0.4, env: 0.4 })));
    this.mark('screen', body, S.x, S.y, B.d / 2 + 0.02);
    this.mark('readout', body, S.x, S.y - S.h / 2 - 0.032, B.d / 2 + 0.008);
    this.mark('plate', body, 0.11, 0.115, B.d / 2 + 0.002);
    this.mark('top', body, 0, B.h / 2, 0);
    this.draw(0, { decoded: 0, ch2: 0, trace: 1 });
  }

  /** repaint the CRT and the readout for frame time t (call from prepare) */
  draw(t: number, s: { decoded: number; ch2: number; trace: number; readout?: boolean }) {
    const { c, cv } = this.crt;
    const W = cv.width;
    const H = cv.height;
    c.globalCompositeOperation = 'source-over';
    // the phosphor's own faint glow and grain
    const bg = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.7);
    bg.addColorStop(0, '#071a10');
    bg.addColorStop(1, '#020604');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    const bits = codeBits();
    const N = SCOPE.bitsAcross;
    const start = t * SCOPE.drift;
    const y1 = H * 0.3;
    const amp = H * 0.13;
    const y2 = H * 0.74;
    const sig = (b0: number, x: number) => {
      // brightness at screen x (0..1) for a window starting at bit b0: a dip per bit, a second for a 1
      const bt = b0 + x * N;
      const k = Math.floor(bt);
      const f = bt - k;
      const b = bits[((k % bits.length) + bits.length) % bits.length];
      const d = (a: number, w: number) => Math.exp(-(((f - a) / w) ** 2) * 2.2);
      return d(0.24, 0.07) + (b ? 1.1 * d(0.62, 0.075) : 0);
    };
    const tr = s.trace;
    if (tr > 0) {
      c.globalCompositeOperation = 'lighter';
      // persistence: the last sweeps, fading, each drawn a little behind the beam
      const echoes = 7;
      for (let e = echoes; e >= 0; e--) {
        const b0 = start - e * 0.035;
        const a = (e === 0 ? 1 : 0.5 * Math.pow(0.62, e)) * tr;
        c.beginPath();
        for (let i = 0; i <= 600; i++) {
          const x = i / 600;
          const y = y1 + sig(b0, x) * amp + (Math.sin(x * 900 + e * 2.3 + t * 40) * 0.6 + Math.sin(x * 2300 + t * 70) * 0.4) * 1.6;
          if (i === 0) c.moveTo(x * W, y);
          else c.lineTo(x * W, y);
        }
        c.strokeStyle = `rgba(93,255,154,${0.16 * a})`;
        c.lineWidth = 16;
        c.stroke();
        c.strokeStyle = `rgba(120,255,170,${0.5 * a})`;
        c.lineWidth = 5;
        c.stroke();
        c.strokeStyle = `rgba(225,255,235,${0.9 * a})`;
        c.lineWidth = 1.8;
        c.stroke();
      }
      // CH 2: the bits read off the dips (a square wave), built left to right as it's read
      if (s.ch2 > 0) {
        const xs = Math.min(1, s.ch2);
        c.beginPath();
        let prev = -1;
        for (let i = 0; i <= 600 * xs; i++) {
          const x = i / 600;
          const bt = start + x * N;
          const k = Math.floor(bt);
          const b = bits[((k % bits.length) + bits.length) % bits.length];
          const y = y2 - (b ? amp * 0.8 : 0);
          if (i === 0) c.moveTo(x * W, y);
          else {
            if (b !== prev) c.lineTo(x * W, y2 - (prev ? amp * 0.8 : 0));
            c.lineTo(x * W, y);
          }
          prev = b;
        }
        c.strokeStyle = 'rgba(93,255,154,0.22)';
        c.lineWidth = 14;
        c.stroke();
        c.strokeStyle = 'rgba(225,255,235,0.85)';
        c.lineWidth = 2.2;
        c.stroke();
        // the beam's bright spot at the writing end
        c.fillStyle = 'rgba(235,255,240,0.95)';
        c.beginPath();
        c.arc(xs * W, y2 - amp * 0.4, 6, 0, Math.PI * 2);
        c.fill();
      }
    }
    // the CRT's edge falls off (the phosphor dims toward the corners)
    c.globalCompositeOperation = 'source-over';
    const vg = c.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, W * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = vg;
    c.fillRect(0, 0, W, H);
    this.crt.tex.needsUpdate = true;
    // the readout: SECRET CODE: and the bytes decoded so far (warm white rear-projection characters)
    const n = s.readout === false ? -2 : Math.max(0, Math.min(V1.decode.bytes.length, Math.floor(s.decoded)));
    if (n !== this.roShown && n === -2) {
      // the readout's window dark until someone reads the light
      this.roShown = n;
      this.ro.c.fillStyle = '#0a0806';
      this.ro.c.fillRect(0, 0, this.ro.cv.width, this.ro.cv.height);
      this.ro.tex.needsUpdate = true;
    } else if (n !== this.roShown) {
      this.roShown = n;
      const r = this.ro.c;
      const RW = this.ro.cv.width;
      const RH = this.ro.cv.height;
      r.fillStyle = '#0a0806';
      r.fillRect(0, 0, RW, RH);
      const text = `${V1.decode.label} ${V1.decode.bytes.map((b, i) => (i < n ? b : '··')).join(' ')}`;
      r.fillStyle = '#FFE6B0';
      r.shadowColor = 'rgba(255,200,120,0.8)';
      r.shadowBlur = 18;
      const size = fitWidth(r, text, RW - 80, { id: 'quiz/v1/scope-readout', family: CF.mono, weight: 500, maxSize: 110, minSize: 20, tracking: 0.04 });
      r.font = `500 ${size}px "${CF.mono}"`;
      r.textBaseline = 'middle';
      r.fillText(text, 40, RH / 2);
      r.shadowBlur = 0;
      this.ro.tex.needsUpdate = true;
    }
    void QZ;
    void PH;
  }

  anchor(name: string, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.anchors[name].getWorldPosition(out);
  }
}
