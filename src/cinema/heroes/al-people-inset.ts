import * as THREE from 'three';
import type { Cinema, SubFrame } from '../cinema.ts';
import { AlQuartet, type QuartetPose, type SpokenLine } from './al-people.ts';
import { silver } from './al-film.ts';
import type { Mode } from './al-people-parts.ts';

/**
 * THE QUARTET'S IRIS INSET (No. 16, builder C; part of THE PEOPLE). Silent-era films opened a small iris in a
 * corner of the frame to show someone else at the same moment: here the barbershop quartet, singing an aside
 * ("(Then he got lead poisoning… for the second time!)", "(He rounds it down 'cause others say it's less!)")
 * over any shot. The quartet stands in its own little studio (a dark velvet drape, a key from above, a rim)
 * rendered into a texture every sub-frame (so it gets the shot's motion blur), shown in a soft-edged circle
 * that irises open and shut, drawn under A's film overlay (the grain, tint and wear go over it too).
 *
 *   import { QuartetInset } from '../../../heroes/al-people-inset.ts';
 *   const inset = new QuartetInset(ctx.cin, ctx.group, { mode: 'film', corner: 'tr' });   // setup
 *   await inset.ready;
 *   inset.quartet.asides(ctx.clock.linesIn('v1').filter((l) => l.voice === 'backing'));
 *   // update(ctx, sub), BEFORE film.look():
 *   inset.update(ctx.cin, sub, { open: irisOpen0to1, pose: { pop: 1 } });
 *
 *   options: corner 'tl' | 'tr' | 'bl' | 'br' (default 'tr'); size: the circle's diameter as a fraction of the
 *   frame's short side (default 0.36); margin: from the frame edges (fraction of the short side, default 0.05);
 *   ring: a thin keyline round the circle (default true); px: the texture's size (default 768)
 *   update(cin, sub, { open, pose, corner?, size?, look? }): open 0..1 irises the circle open; pose passes to the
 *   quartet (QuartetPose: spread, tilt, smile …; pos/yaw are the inset studio's); look = 'front' | 'three-quarter'
 *   inset.center(cin) → { x, y, r } in design units (where the circle is, e.g. to keep a lyric clear of it)
 * Everything is a pure function of sub.t (the iris and the pose come from the caller).
 */
export interface InsetOpts {
  mode?: Mode;
  env?: THREE.Texture;
  corner?: 'tl' | 'tr' | 'bl' | 'br';
  size?: number;
  margin?: number;
  ring?: boolean;
  px?: number;
}

export class QuartetInset {
  readonly quartet: AlQuartet;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  readonly ready: Promise<void>;
  private rt: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private o: Required<Omit<InsetOpts, 'env' | 'mode'>>;

  constructor(cin: Cinema, parent: THREE.Object3D, o: InsetOpts = {}) {
    this.o = { corner: o.corner ?? 'tr', size: o.size ?? 0.36, margin: o.margin ?? 0.05, ring: o.ring ?? true, px: o.px ?? 768 };
    const env = o.env ?? cin.envMap;
    this.quartet = new AlQuartet({ mode: o.mode ?? 'film', env });
    this.scene.add(this.quartet.group);
    this.scene.background = silver(0.02);
    // the little studio: a dark velvet drape in folds behind them, a key from above front, a rim from behind
    const drape = new THREE.Mesh(
      (() => {
        const g = new THREE.PlaneGeometry(8, 5, 160, 1);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, 0.08 * Math.sin(p.getX(i) * 9) + 0.03 * Math.sin(p.getX(i) * 23));
        g.computeVertexNormals();
        return g;
      })(),
      new THREE.MeshStandardMaterial({ color: silver(0.12), roughness: 0.85, envMap: env, envMapIntensity: 0.02 }),
    );
    drape.position.set(0, 2, -1.4);
    this.scene.add(drape);
    const key = new THREE.SpotLight(0xffffff, 60, 14, 0.5, 0.6, 1.3);
    key.position.set(-1.8, 4.2, 4.5);
    key.target.position.set(0, 1.5, 0);
    const rim = new THREE.DirectionalLight(0xffffff, 1.4);
    rim.position.set(2, 3, -4);
    this.scene.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xffffff, 0x111111, 0.25));
    this.rt = new THREE.WebGLRenderTarget(this.o.px, this.o.px, { type: THREE.HalfFloatType, samples: 4 });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: this.rt.texture }, uC: { value: new THREE.Vector2(0.8, 0.8) }, uR: { value: 0.1 }, uRes: { value: new THREE.Vector2(1920, 1080) }, uOpen: { value: 1 }, uRing: { value: this.o.ring ? 1 : 0 } },
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap; uniform vec2 uC; uniform float uR; uniform vec2 uRes; uniform float uOpen; uniform float uRing;
        void main(){
          vec2 p = gl_FragCoord.xy / uRes.y;           // in frame heights (y up)
          vec2 d = p - uC;
          float r = length(d);
          float R = uR * uOpen;
          float soft = 0.012;
          float a = 1.0 - smoothstep(R - soft, R + 0.002, r);
          if (a <= 0.0 && (uRing < 0.5 || uOpen < 0.98)) discard;
          vec2 uv = d / max(uR, 1e-4) * 0.5 + 0.5;
          vec3 c = texture2D(tMap, uv).rgb;
          // a thin cream keyline just outside the opened circle (the title cards' line)
          float ring = uRing * step(0.98, uOpen) * (smoothstep(uR + 0.004, uR + 0.007, r) - smoothstep(uR + 0.009, uR + 0.012, r));
          if (a <= 0.0 && ring <= 0.0) discard;
          gl_FragColor = vec4(mix(vec3(0.0), c, a) + vec3(0.86, 0.82, 0.74) * ring, max(a, ring));
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.quad.renderOrder = 1e8;
    parent.add(this.quad);
    this.ready = this.quartet.ready;
  }

  /** the circle's centre and radius in design units */
  center(cin: Cinema, o: { corner?: InsetOpts['corner']; size?: number; margin?: number } = {}) {
    const corner = o.corner ?? this.o.corner;
    const mn = Math.min(cin.W, cin.H);
    const r = (mn * (o.size ?? this.o.size)) / 2;
    const m = mn * (o.margin ?? this.o.margin);
    const x = corner.endsWith('l') ? m + r : cin.W - m - r;
    const y = corner.startsWith('t') ? m + r : cin.H - m - r;
    return { x, y, r };
  }

  /** pose the quartet, render it, place and open the iris (call before film.look) */
  /** `margin` (optional) overrides the constructor's margin for this frame (e.g. per aspect) */
  update(cin: Cinema, sub: SubFrame, o: { open?: number; pose?: QuartetPose; corner?: InsetOpts['corner']; size?: number; margin?: number; look?: 'front' | 'three-quarter' } = {}) {
    const open = Math.max(0, Math.min(1, o.open ?? 1));
    this.quad.visible = open > 0.002;
    if (!this.quad.visible) return;
    this.quartet.update(sub.t, { spread: 0.43, frameT: sub.frameT, sub: { k: sub.k, n: sub.n }, ...o.pose, pos: { x: 0, y: 0, z: 0 } });
    const tq = o.look === 'three-quarter';
    this.camera.position.set(tq ? 1.0 : 0, 1.66, tq ? 2.55 : 2.75);
    this.camera.lookAt(0, 1.56, 0);
    this.camera.updateMatrixWorld();
    const r = cin.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.setClearColor(0x050505, 1);
    r.clear();
    r.render(this.scene, this.camera);
    r.setRenderTarget(prev);
    // the circle, in frame heights from the bottom-left (gl_FragCoord space)
    const c = this.center(cin, o);
    const H = cin.H;
    this.mat.uniforms.uC.value.set(c.x / H, (H - c.y) / H);
    this.mat.uniforms.uR.value = c.r / H;
    this.mat.uniforms.uOpen.value = open;
    this.mat.uniforms.uRes.value.set(r.domElement.width, r.domElement.height);
  }

  /** the quartet's asides (mouths and "no, no" tilts) */
  asides(lines: SpokenLine[]) {
    this.quartet.asides(lines);
  }
}
