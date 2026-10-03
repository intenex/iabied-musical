import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { springStep, wobble } from '../../../kit/motion.ts';
import { CF } from '../../../heroes/ic-studio.ts';
import { QZ } from '../palette.ts';
import { V1 } from '../copy.ts';
import { phys, brassM, chromeM, blackPlasticM, canvas, tex, rr, rbox, brassTag, fontsReady } from './v1-props.ts';

/**
 * EXHIBIT 1 · THE PHONE, THE SPEAKER AND ITS POWER LIGHT (builder B, verse 1).
 * Book Q1 (Ch. 6): a key was stolen "off a phone connected to a USB hub
 * connected to a computer speaker that had a power light", filmed with a video
 * camera pointed at the light (footnote i; note 6: Nassi et al. 2023).
 *
 * Under the show's bell jar on the turntable (heroes/qz-studio.ts plinthTop):
 *   - the PHONE on a little brass easel, its lock screen showing a padlock and SECRET CODE ••••••••;
 *   - its cable to a small USB hub, and the hub's cable to a small desk SPEAKER;
 *   - on the speaker's front, the tiny green POWER LIGHT in a chrome bezel;
 *   - three engraved brass museum tags on stems that spring up on their words (PHONE, SPEAKER, POWER LIGHT);
 *   - the RESEARCHERS' PHONE on a mini tripod (it pops up on "humans"), its camera on the light, its
 *     screen showing only the green dot.
 * No brand marks anywhere.
 *
 * Units: metres; origin = the turntable's top centre (plinthTop); +z toward the audience.
 *
 *   const ex = await Exhibit.create(env);  plinthTop.add(ex.group)
 *   ex.update(t, { tags: [tPhone, tSpeaker, tLight], led, screen, rigAt, rigScreen })   every sub-frame
 *   ex.anchor('led' | 'phone' | 'phoneScreen' | 'speaker' | 'hub' | 'rig' | 'rigScreen' | 'tag0'..'tag2', out?)
 *   ledSignal(t) → 0..1   the light's true brightness (dips a tiny bit while the phone works with its code)
 */

// ---------------------------------------------------------------- layout (turntable-local, metres)
/** the exhibit is a little larger than life so it reads under the jar (the turntable is 0.92 m across) */
export const EX_SCALE = 1.45;
export const EX = {
  phone: { pos: new THREE.Vector3(-0.155, 0, 0.03), yaw: 0.32, tilt: 0.22, w: 0.072, h: 0.15, d: 0.0085 },
  speaker: { pos: new THREE.Vector3(0.155, 0, -0.035), yaw: -0.42, w: 0.1, h: 0.165, d: 0.105 },
  /** the power light on the speaker's front (speaker-local): x, y */
  led: { x: 0.026, y: 0.022, r: 0.0017 },
  hub: { pos: new THREE.Vector3(0.0, 0, -0.1), yaw: 0.15 },
  rig: { pos: new THREE.Vector3(-0.03, 0, 0.255), h: 0.085 },
  /** the tags: where they stand, their size */
  tags: [new THREE.Vector3(-0.2, 0, 0.21), new THREE.Vector3(0.235, 0, 0.13), new THREE.Vector3(0.075, 0, 0.215)],
  tagSize: { w: 0.12, h: 0.046, stem: 0.06 },
};

/** the light's true brightness at t: steady, dipping by a few percent in the pattern of the phone's work */
export function ledSignal(t: number) {
  // the phone signs over and over: each bit of its secret is a burst of work; a 1 costs a second burst
  const bits = codeBits();
  const T = 0.06; // seconds per bit in film time (a stand-in for microseconds)
  const k = Math.floor(t / T);
  const f = t / T - k;
  const b = bits[((k % bits.length) + bits.length) % bits.length];
  let dip = f > 0.08 && f < 0.36 ? 1 : 0;
  if (b && f > 0.5 && f < 0.82) dip = 1;
  return 1 - 0.035 * dip - 0.004 * Math.sin(t * 377);
}

let bitsCache: number[] | null = null;
/** the secret's bits (the decoded bytes shown on screen, V1.decode.bytes) */
export function codeBits() {
  if (!bitsCache) bitsCache = V1.decode.bytes.flatMap((h) => [...parseInt(h, 16).toString(2).padStart(8, '0')].map(Number));
  return bitsCache;
}

// ---------------------------------------------------------------- canvases
function lockScreen() {
  const W = 600;
  const H = 1250;
  const [cv, c] = canvas(W, H);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0B1630');
  g.addColorStop(1, '#03060E');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // the padlock
  const cx = W / 2;
  const cy = 430;
  c.strokeStyle = '#E8ECF4';
  c.lineWidth = 26;
  c.beginPath();
  c.arc(cx, cy - 40, 80, Math.PI, 0);
  c.lineTo(cx + 80, cy + 10);
  c.moveTo(cx - 80, cy - 40);
  c.lineTo(cx - 80, cy + 10);
  c.stroke();
  c.fillStyle = '#E8ECF4';
  rr(c, cx - 130, cy, 260, 210, 28);
  c.fill();
  c.fillStyle = '#0B1630';
  c.beginPath();
  c.arc(cx, cy + 90, 26, 0, Math.PI * 2);
  c.fill();
  c.fillRect(cx - 10, cy + 100, 20, 60);
  // the words
  c.fillStyle = '#E8ECF4';
  drawFitted(c, fitText(c, V1.phone.label, { x: 50, y: 720, w: W - 100, h: 110 }, { id: 'quiz/v1/lock-label', family: CF.sansBlack, weight: 800, maxSize: 86, upper: true, tracking: 0.06 }));
  // the dots
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.arc(W / 2 + (i - 3.5) * 58, 900, 18, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(232,236,244,0.6)';
  drawFitted(c, fitText(c, V1.phone.locked, { x: 120, y: 1010, w: W - 240, h: 70 }, { id: 'quiz/v1/lock-locked', family: CF.mono, weight: 500, maxSize: 44, upper: true, tracking: 0.3 }));
  return tex(cv);
}

/** the researchers' phone screen: a camera view of the dark with the one green dot, a red record dot */
function rigScreen() {
  const W = 1000;
  const H = 480;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#020403';
  c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 120);
  g.addColorStop(0, 'rgba(160,255,170,1)');
  g.addColorStop(0.12, 'rgba(60,255,110,0.9)');
  g.addColorStop(0.4, 'rgba(20,120,50,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // a framing box round the dot, a record dot
  c.strokeStyle = 'rgba(255,255,255,0.7)';
  c.lineWidth = 4;
  const b = 70;
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    c.beginPath();
    c.moveTo(W / 2 + sx * b, H / 2 + sy * (b - 24));
    c.lineTo(W / 2 + sx * b, H / 2 + sy * b);
    c.lineTo(W / 2 + sx * (b - 24), H / 2 + sy * b);
    c.stroke();
  }
  c.fillStyle = '#FF2A1E';
  c.beginPath();
  c.arc(70, 60, 16, 0, Math.PI * 2);
  c.fill();
  return tex(cv);
}

/** a woven speaker-grille cloth */
function grilleCloth() {
  const S = 256;
  const [cv, c] = canvas(S, S);
  c.fillStyle = '#26272A';
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 4) {
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(i, 0, 1.5, S);
    c.fillRect(0, i, S, 1.5);
    c.fillStyle = 'rgba(255,255,255,0.05)';
    c.fillRect(i + 2, 0, 1, S);
  }
  const t = tex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 5);
  return t;
}

// ---------------------------------------------------------------- the exhibit
export class Exhibit {
  readonly group = new THREE.Group();
  private ledMat!: THREE.MeshStandardMaterial;
  private ledLight!: THREE.PointLight;
  private screenMat!: THREE.MeshStandardMaterial;
  private rigScreenMat!: THREE.MeshStandardMaterial;
  private rig = new THREE.Group();
  private tags: THREE.Group[] = [];
  private anchors: Record<string, THREE.Object3D> = {};

  static async create(env: THREE.Texture) {
    await fontsReady();
    const e = new Exhibit();
    e.build(env);
    e.group.scale.setScalar(EX_SCALE);
    return e;
  }

  private mark(name: string, parent: THREE.Object3D, x: number, y: number, z: number) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    this.anchors[name] = o;
    return o;
  }

  private build(env: THREE.Texture) {
    const G = this.group;
    const brass = brassM(env, 0.3);
    const chrome = chromeM(env);
    const black = blackPlasticM(env, 0.4);
    const rubber = phys(env, { color: 0x0c0c0d, roughness: 0.55, env: 0.25 });
    // ---- the phone on its brass easel
    {
      const P = EX.phone;
      const root = new THREE.Group();
      root.position.copy(P.pos);
      root.rotation.y = P.yaw;
      G.add(root);
      // the easel: a ledge, two front feet, a back strut
      const ledge = new THREE.Mesh(rbox(0.09, 0.006, 0.022, 0.002), brass);
      ledge.position.set(0, 0.018, 0.01);
      root.add(ledge);
      const lip = new THREE.Mesh(rbox(0.09, 0.008, 0.003, 0.0012), brass);
      lip.position.set(0, 0.024, 0.02);
      root.add(lip);
      for (const s of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0028, 0.02, 10), brass);
        foot.position.set(s * 0.035, 0.009, 0.012);
        root.add(foot);
      }
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.0026, 0.12, 10), brass);
      strut.position.set(0, 0.055, -0.04);
      strut.rotation.x = -0.6;
      root.add(strut);
      // the phone, leaning back on the strut, resting on the ledge
      const body = new THREE.Group();
      body.position.set(0, 0.021, 0.008);
      body.rotation.x = -P.tilt;
      root.add(body);
      const shell = new THREE.Mesh(rbox(P.w, P.h, P.d, 0.0085, 5), phys(env, { color: 0x1a1b1e, roughness: 0.25, metalness: 0.6, env: 0.9, clearcoat: 0.6 }));
      shell.position.y = P.h / 2;
      body.add(shell);
      this.screenMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: lockScreen(), emissiveIntensity: 1, roughness: 0.08, envMap: env, envMapIntensity: 0.9 });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(P.w * 0.9, P.h * 0.93), this.screenMat);
      screen.position.set(0, P.h / 2, P.d / 2 + 0.0004);
      body.add(screen);
      // the camera bump on the back (no logo)
      const bump = new THREE.Mesh(rbox(0.026, 0.026, 0.003, 0.004), shell.material as THREE.Material);
      bump.position.set(-0.016, P.h - 0.022, -P.d / 2 - 0.0012);
      body.add(bump);
      this.mark('phone', body, 0, P.h * 0.5, 0);
      this.mark('phoneScreen', body, 0, P.h * 0.55, P.d / 2 + 0.001);
      this.mark('phonePort', body, 0, 0.002, 0);
    }
    // ---- the speaker and its power light
    {
      const S = EX.speaker;
      const root = new THREE.Group();
      root.position.copy(S.pos);
      root.rotation.y = S.yaw;
      G.add(root);
      const box = new THREE.Mesh(rbox(S.w, S.h, S.d, 0.012, 5), phys(env, { color: 0x2b2c30, roughness: 0.62, env: 0.3, clearcoat: 0.1 }));
      box.position.y = S.h / 2;
      root.add(box);
      // the cloth grille over the upper front, the cone's ring showing through
      const cloth = new THREE.Mesh(rbox(S.w * 0.86, S.h * 0.66, 0.004, 0.006), phys(env, { map: grilleCloth(), roughness: 0.95, env: 0.1 }));
      cloth.position.set(0, S.h * 0.6, S.d / 2 + 0.001);
      root.add(cloth);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0035, 10, 40), phys(env, { color: 0x1e1f22, roughness: 0.8, env: 0.1 }));
      ring.position.set(0, S.h * 0.6, S.d / 2 + 0.002);
      root.add(ring);
      // the volume knob and the power light on the lower strip
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.009, 0.007, 24), chrome);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(-0.024, EX.led.y, S.d / 2 + 0.003);
      root.add(knob);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(EX.led.r * 1.55, EX.led.r * 0.45, 10, 28), chrome);
      bezel.position.set(EX.led.x, EX.led.y, S.d / 2 + 0.0008);
      root.add(bezel);
      this.ledMat = new THREE.MeshStandardMaterial({ color: 0x0a2a10, emissive: new THREE.Color(QZ.led), emissiveIntensity: 6, roughness: 0.1, envMap: env, envMapIntensity: 0.6 });
      const led = new THREE.Mesh(new THREE.SphereGeometry(EX.led.r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.ledMat);
      led.rotation.x = Math.PI / 2;
      led.position.set(EX.led.x, EX.led.y, S.d / 2 + 0.0005);
      root.add(led);
      this.ledLight = new THREE.PointLight(new THREE.Color(QZ.led), 0.002, 0.25, 2);
      this.ledLight.position.set(EX.led.x, EX.led.y, S.d / 2 + 0.01);
      root.add(this.ledLight);
      this.mark('led', root, EX.led.x, EX.led.y, S.d / 2 + 0.002);
      this.mark('speaker', root, 0, S.h * 0.55, 0);
      this.mark('speakerBack', root, 0.02, 0.02, -S.d / 2);
    }
    // ---- the hub, and the cables phone → hub → speaker
    {
      const Hb = EX.hub;
      const root = new THREE.Group();
      root.position.copy(Hb.pos);
      root.rotation.y = Hb.yaw;
      G.add(root);
      const box = new THREE.Mesh(rbox(0.06, 0.016, 0.03, 0.004), black);
      box.position.y = 0.008;
      root.add(box);
      for (let i = 0; i < 4; i++) {
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.004, 0.002), phys(env, { color: 0x000000, roughness: 0.9 }));
        port.position.set(-0.02 + i * 0.0133, 0.009, 0.0152);
        root.add(port);
      }
      this.mark('hub', root, 0, 0.012, 0);
      G.updateMatrixWorld(true);
      const inG = (name: string) => G.worldToLocal(this.anchors[name].getWorldPosition(new THREE.Vector3()));
      // (built before the group is scaled: worldToLocal is exact either way)
      const port = inG('phonePort');
      const hub = inG('hub');
      const back = inG('speakerBack');
      const cable = (pts: THREE.Vector3[]) => {
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.0021, 8, false), rubber);
        G.add(m);
      };
      cable([port, port.clone().add(new THREE.Vector3(0.0, -0.012, 0.01)), new THREE.Vector3(port.x + 0.03, 0.002, port.z - 0.02), new THREE.Vector3(hub.x - 0.06, 0.002, hub.z + 0.03), new THREE.Vector3(hub.x - 0.032, 0.006, hub.z + 0.005)]);
      cable([new THREE.Vector3(hub.x + 0.032, 0.006, hub.z - 0.004), new THREE.Vector3(hub.x + 0.07, 0.002, hub.z - 0.02), new THREE.Vector3(back.x - 0.03, 0.002, back.z - 0.03), back.clone().add(new THREE.Vector3(0, 0.0, -0.004))]);
    }
    // ---- the brass tags on stems (they spring up on their words)
    const T = EX.tagSize;
    const words = [V1.tags.phone, V1.tags.speaker, V1.tags.light];
    EX.tags.forEach((p, i) => {
      const g = new THREE.Group();
      g.position.copy(p);
      g.rotation.y = -p.x * 1.2;
      G.add(g);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, T.stem, 10), brass);
      stem.position.y = T.stem / 2;
      g.add(stem);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.004, 20), brass);
      foot.position.y = 0.002;
      g.add(foot);
      const tag = brassTag(env, { id: `quiz/v1/tag-${i}`, title: words[i].title, sub: words[i].sub, w: T.w, h: T.h });
      tag.mesh.position.set(0, T.stem + T.h / 2 - 0.004, 0.004);
      tag.mesh.rotation.x = -0.3;
      g.add(tag.mesh);
      this.mark(`tag${i}`, tag.mesh, 0, 0, 0.002);
      this.tags.push(g);
    });
    // ---- the researchers' phone on a mini tripod, its camera on the power light
    {
      const R = EX.rig;
      this.rig.position.copy(R.pos);
      G.add(this.rig);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0024, R.h * 0.95, 8), chrome);
        leg.position.set(Math.cos(a) * 0.018, R.h * 0.45, Math.sin(a) * 0.018);
        leg.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
        this.rig.add(leg);
      }
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 16, 12), black);
      head.position.y = R.h;
      this.rig.add(head);
      // the phone, landscape, its back (camera) toward the light, its screen toward us
      G.updateMatrixWorld(true);
      const ledG = G.worldToLocal(this.anchors.led.getWorldPosition(new THREE.Vector3()));
      const holder = new THREE.Group();
      holder.position.set(0, R.h + 0.012, 0);
      this.rig.add(holder);
      const dir = ledG.clone().sub(R.pos.clone().setY(R.h + 0.012));
      holder.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
      holder.rotation.x = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.5;
      const shell = new THREE.Mesh(rbox(0.14, 0.068, 0.008, 0.008, 5), phys(env, { color: 0x202227, roughness: 0.3, metalness: 0.5, env: 0.8, clearcoat: 0.5 }));
      shell.position.y = 0.034;
      holder.add(shell);
      this.rigScreenMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: rigScreen(), emissiveIntensity: 1, roughness: 0.08, envMap: env, envMapIntensity: 0.9 });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.06), this.rigScreenMat);
      scr.position.set(0, 0.034, 0.0045);
      holder.add(scr);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 20), chrome);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0.05, 0.05, -0.006);
      holder.add(lens);
      this.mark('rig', holder, 0, 0.034, 0);
      this.mark('rigScreen', holder, 0, 0.034, 0.006);
      this.mark('rigLens', holder, 0.05, 0.05, -0.008);
    }
  }

  update(t: number, s: { tags?: number[]; led?: number; screen?: number; rigAt?: number; rigScreen?: number } = {}) {
    // tags: each springs up out of the velvet, overshoots, wobbles to rest
    const T = s.tags ?? [];
    this.tags.forEach((g, i) => {
      const t0 = T[i] ?? Infinity;
      const u = springStep(t, t0 - 0.1, 2.6, 0.42);
      g.visible = u > 0.002;
      g.scale.set(1, Math.max(0.001, u), 1);
      g.rotation.z = 0.06 * wobble(t, t0, 3.2, 0.25);
    });
    const led = s.led ?? 1;
    this.ledMat.emissiveIntensity = 6 * led;
    this.ledLight.intensity = 0.002 * led;
    this.screenMat.emissiveIntensity = 0.9 * (s.screen ?? 1);
    // the researchers' phone pops up on its tripod
    const ru = springStep(t, s.rigAt ?? Infinity, 2.4, 0.5);
    this.rig.visible = ru > 0.002;
    this.rig.scale.setScalar(Math.max(0.001, ru));
    this.rigScreenMat.emissiveIntensity = 1.1 * (s.rigScreen ?? 1) * (0.94 + 0.06 * led);
  }

  anchor(name: string, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.anchors[name].getWorldPosition(out);
  }
}
