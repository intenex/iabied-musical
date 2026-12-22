import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';

/**
 * CUTOUTS: people of June and Felix's world standing in a three.js shot.
 *
 * The performers are filmed natively from this shot's own camera (render/lens.ts writes it down, show/numbers/cutout.hpp
 * films from it) and come here as pictures with a matte:
 *
 *   out/plates/<show>/<look>/<frame>.png      look = wide | tall; made by CUT=1 show/numbers/plates.sh
 *   out/plates/<show>/<look>/near.txt         how far off the nearest bit of them is in each frame (m)
 *
 * Each picture hangs in the scene on a card that fills the lens, at the focus distance, so the film's own grade, bloom,
 * lyrics and grain treat the people like everything else in the shot. Their focus and motion blur are already in the picture.
 * The colours are scene light (square-rooted, full scale 4), so `gain` is a plain exposure.
 *
 * A film with a material of its own can have them drawn in it: `ink` is GLSL for `vec3 ink(vec3 light, vec4 p, vec2 uv)`
 * (their light, the raw picture and where in it), `inks` its uniforms (No. 03's engraved actor: bridge-theatre.ts).
 *
 *   const who = new Cutout('sixteen-results');
 *   prepare:  await who.load(cin, t)            (only while the shot is on)
 *   update:   cin.shot(...); who.place(cin, { on, gain })
 */
export interface CutoutLook {
  on: boolean;
  /** exposure of the people against the scene */
  gain?: number;
  /** tint, linear */
  tint?: [number, number, number];
  /** where the card hangs, m from the lens (default: the focus distance; with `behind`, as far off as they are) */
  depth?: number;
  /** let whatever stands nearer than the people cover them: the seats in front of a row, a desk, a wall once they are past it */
  behind?: boolean;
  /** they are behind glass: drawn before it, so the pane's shine lies over them */
  glass?: boolean;
}

/** `cutouts=0` in the page's address shows the shot without its people: to write its camera down, or to light the set */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cutouts') === '0';

export class Cutout {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private tex = new THREE.Texture();
  private at = -1;
  private ahead = new Map<number, Promise<ImageBitmap>>();
  private near: Promise<Map<number, number>> | null = null;
  private off?: number;

  constructor(
    readonly show: string,
    readonly fps = 30,
    ink = '',
    readonly inks: Record<string, THREE.IUniform> = {},
  ) {
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    this.tex.flipY = false;
    const mat = new THREE.ShaderMaterial({
      uniforms: { tPicture: { value: this.tex }, uGain: { value: new THREE.Vector3(1, 1, 1) }, ...inks },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tPicture;
        uniform vec3 uGain;
        varying vec2 vUv;
        ${ink || 'vec3 ink(vec3 light, vec4 p, vec2 uv) { return light; }'}
        void main() {
          vec4 p = texture2D(tPicture, vec2(vUv.x, 1.0 - vUv.y));
          if (p.a < 0.01) discard;
          gl_FragColor = vec4(ink(p.rgb * p.rgb * 4.0 * uGain, p, vUv), p.a);
        }`,
      transparent: true,
      // over everything in the shot, and into its depth too, so the grade's contact shadows don't draw the room's lines on them
      depthFunc: THREE.AlwaysDepth,
      depthWrite: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 50;
  }

  private get(cin: Cinema, i: number): Promise<ImageBitmap> {
    let p = this.ahead.get(i);
    if (!p) {
      const url = `/plates/${this.show}/${cin.H > cin.W ? 'tall' : 'wide'}/${String(i).padStart(5, '0')}.png`;
      p = fetch(url).then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`no cutout for frame ${i} (${url}): run CUT=1 show/numbers/plates.sh`);
        return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      });
      p.catch(() => this.ahead.delete(i));
      this.ahead.set(i, p);
    }
    return p;
  }

  /** in a section's prepare(), while the shot is on: fetch the picture for time t */
  async load(cin: Cinema, t: number) {
    if (OFF) return;
    const i = Math.max(0, Math.round(t * this.fps));
    if (i === this.at) return;
    this.near ??= fetch(`/plates/${this.show}/${cin.H > cin.W ? 'tall' : 'wide'}/near.txt`).then(async (r) => new Map(r.ok ? (await r.text()).trim().split('\n').map((l) => l.split(' ').map(Number) as [number, number]) : []));
    const [next, near] = await Promise.all([this.get(cin, i), this.near]);
    this.off = near.get(i);
    const old = this.tex.image as ImageBitmap | null;
    if (old && (old.width !== next.width || old.height !== next.height)) this.tex.dispose();
    this.tex.image = next;
    this.tex.needsUpdate = true;
    this.at = i;
    for (const k of this.ahead.keys())
      if (k < i || k > i + 4) {
        const gone = this.ahead.get(k)!;
        this.ahead.delete(k);
        void gone.then((b) => b !== this.tex.image && b.close(), () => {});
      }
    void this.get(cin, i + 1).catch(() => {});
  }

  /** in a section's update(), after cin.shot(): hang the card in front of the lens as it stands this sub-frame */
  place(cin: Cinema, look: CutoutLook) {
    this.mesh.visible = look.on && !OFF;
    if (!this.mesh.visible) return;
    // a hand's breadth nearer than they are, so the floor under their feet does not cover them
    const d = look.depth ?? (look.behind && this.off ? this.off - 0.05 : cin.lens.focus);
    const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(cin.lens.fov) / 2);
    const cam = cin.camera;
    this.mesh.quaternion.copy(cam.quaternion);
    this.mesh.position.set(0, 0, -d).applyQuaternion(cam.quaternion).add(cam.position);
    this.mesh.scale.set((h * cin.W) / cin.H, h, 1);
    const over = look.behind ? THREE.LessEqualDepth : THREE.AlwaysDepth;
    if (this.mesh.material.depthFunc !== over) this.mesh.material.depthFunc = over;
    this.mesh.renderOrder = look.glass ? -1 - d / 1000 : 50; // behind a pane, the farthest first
    const g = look.gain ?? 1;
    const c = look.tint ?? [1, 1, 1];
    this.mesh.material.uniforms.uGain.value.set(g * c[0], g * c[1], g * c[2]);
  }
}

/**
 * THEIR SHADOW. A spotlight in the scene throws the people's shadow on the set: a second show films them, black, from where
 * that lamp hangs (its lens is the lamp: place, aim, angle), and the pictures go in front of it as a slide.
 *
 *   out/plates/<show>/square/<frame>.png      made by CUT=1 show/numbers/plates.sh <show> square FROM TO
 *
 *   const shade = new CutoutShade('sixteen-shade', key);   the lamp's shadow map must be square
 *   prepare:  await shade.load(t)
 *   update:   shade.place(on)
 */
export class CutoutShade {
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private slides = new Map<number, Promise<ImageBitmap>>();
  private slide: ImageBitmap | null = null;
  private drawn: ImageBitmap | null | undefined;

  constructor(
    readonly show: string,
    readonly lamp: THREE.SpotLight,
    readonly fps = 30,
    size = 1024,
  ) {
    this.canvas.width = this.canvas.height = size;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.draw(null);
    lamp.map = this.tex;
  }

  private draw(b: ImageBitmap | null) {
    if (b === this.drawn) return;
    const g = this.canvas.getContext('2d', { willReadFrequently: true })!;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (b) g.drawImage(b, 0, 0, this.canvas.width, this.canvas.height);
    this.tex.needsUpdate = true;
    this.drawn = b;
  }

  async load(t: number) {
    if (OFF) return;
    const i = Math.max(0, Math.round(t * this.fps));
    let p = this.slides.get(i);
    if (!p) {
      const url = `/plates/${this.show}/square/${String(i).padStart(5, '0')}.png`;
      p = fetch(url).then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`no shadow for frame ${i} (${url}): run CUT=1 show/numbers/plates.sh`);
        return createImageBitmap(await r.blob());
      });
      this.slides.set(i, p);
    }
    this.slide = await p;
    for (const [k, old] of this.slides)
      if (k < i - 1 || k > i + 1) {
        this.slides.delete(k);
        void old.then((b) => b.close(), () => {});
      }
  }

  place(on: boolean) {
    this.draw(on && !OFF ? this.slide : null);
  }
}
