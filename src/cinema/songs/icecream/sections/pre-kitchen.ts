import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../palette.ts';
import { candy, chrome, satin, jelly, labelTexture, applyStudioEnv } from '../../../heroes/ic-studio.ts';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, vnoise3 } from '../../../heroes/pieces-sculpt.ts';
import { Dust } from '../../../dust.ts';

/**
 * PRE-CHORUS set (builder C): a warm kitchen counter in soft window light.
 * A cream counter with a faint marble vein, pastel tiles and a bright window
 * behind (soft bokeh), an iced coffee in a tumbler (ice cubes, a striped
 * straw) the sweetener pours into, a little chrome cone stand for the two
 * cones, and a glossy heart balloon.
 *
 * Units: metres (real size). The counter top is y = 0; the camera looks at -z.
 *   const k = new Kitchen(env, lens, renderer); await k.ready; group.add(k.group)
 *   k.coffee: IcedCoffee (pose({ t, level, splash }))
 *   k.heart: Heart (pose({ t, pop, pos }))
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * THE KITCHEN AS A PHOTOGRAPHED SET (sweep 10 round 6; `&kitchen=0` on the studio URL shows the before).
 * The wall was a flat canvas of coloured squares in the rig's shade (a brown checker), the counter a cream slab
 * blown to blank pink-white, the jars plain cylinders, the window a bare light card. Now:
 *   tile      glazed wall tiles: `size` and `grout` (m), a pillowed `bevel` (m), each tile set `tilt` (rad) off
 *             the wall so it catches the light on its own, `accents` = the share of blush and mint tiles
 *   wash      the room's light on the wall (the rig's lamps are aimed at the counter): `amb` overall, `left` = how
 *             much stronger toward the window's side, `top` = how much dimmer up high, `sun` = a second window's patch of light at `sunAt` (wall x, y)
 *             of half-size `sunSize`, cut by its blind's `slats` (per metre), leaning `slope`
 *   gloss     the glaze's reflection of a big soft window behind the lens: its strength, the card's centre and
 *             half-size (m, on the plane z = `z`)
 *   counter   the stone's colour and `rough`; terrazzo chips of `chip` m in `chipShare` of the cells at `chipMix`
 *             strength; `speck` = the binder's fine grain; `contact` = the props' dark on the stone; `front` = the
 *             window's bounce on the stone toward the lens (the key's cone ends short of the front edge, and the
 *             read-along's pale scrim shows as an oval on stone darker than itself: this keeps the two alike)
 *   jars      lids, a label band and a stripe on the three jars; `window`: a frame and a sill
 *   exposure  x the section's exposure
 * Look-dev: `&kitchen=amb:0.4,sun:0.5,gloss:0.2,chipMix:0.3,counter:D9CBBB` tries values in one probe.
 */
const KIT_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('kitchen');
export const KITCHEN = {
  on: KIT_Q !== '0',
  tile: { size: 0.075, grout: 0.0045, bevel: 0.007, tilt: 0.022, rough: 0.2, accents: 0.14, base: '#F4E9DA', pink: '#F0CCD6', mint: '#CDE8DB', groutColor: '#B4A492' },
  wash: { amb: 0.12, left: 0.5, top: 0.38, sun: 0.36, sunAt: [0.34, 0.47], sunSize: [0.4, 0.27], slats: 12, slope: -0.16, edge: 0.07, color: '#FFE9CE' },
  gloss: { k: 0.1, at: [0.55, 0.75], size: [1.0, 0.5], z: 1.6, soft: 0.5 },
  counter: { color: '#C8BAAA', rough: 0.4, sheen: 0.4, front: 0.55, chip: 0.011, chipShare: 0.5, chipMix: 0.45, speck: 0.07, contact: 0.42 },
  /** x the pre-chorus's exposure (the tiled wall is lighter than the old one in shade: this keeps the frame's mean
   *  where it was, so the cut in from the dark capsule shelf at 70.37 is no bigger a jump) */
  exposure: 0.9,
  jars: true,
  window: true,
};
if (KIT_Q && KIT_Q.includes(':'))
  for (const kv of KIT_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'amb' || k === 'sun' || k === 'left' || k === 'top') KITCHEN.wash[k] = Number(v);
    else if (k === 'gloss') KITCHEN.gloss.k = Number(v);
    else if (k === 'exposure') KITCHEN.exposure = Number(v);
    else if (k === 'chipMix' || k === 'speck' || k === 'contact' || k === 'rough' || k === 'sheen' || k === 'chip' || k === 'front') KITCHEN.counter[k] = Number(v);
    else if (k === 'counter') KITCHEN.counter.color = '#' + v;
    else if (k === 'tilt' || k === 'accents') KITCHEN.tile[k] = Number(v);
  }
/** a prop's dark on the counter: its place (x, z), half-size (m) and strength 0..1 */
export interface Contact {
  x: number;
  z: number;
  rx: number;
  rz: number;
  a: number;
}
const CONTACTS = 6;

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the straw in the iced coffee: where it stands (glass-local x) and its lean (rad about z; positive leans its top
 *  to the left, clear of where the sweetener packet tips over the glass to pour: mv-05, the straw used to stand up
 *  into the packet's corner) */
const STRAW = { x: 0.012, lean: 0.22 };

/** the ice in the tumbler: each cube's edge, and its place (x, height off the surface, z) */
const ICE_SIZE = 0.021;
const ICE: [number, number, number][] = [
  [-0.021, -0.003, 0.012],
  [0.0185, -0.004, 0.016],
  [-0.004, -0.002, -0.0215],
  [0.002, -0.036, 0.002],
];
export class IcedCoffee {
  readonly group = new THREE.Group();
  private liquid: THREE.Mesh;
  private ice: THREE.Mesh[] = [];
  private ripple: THREE.Mesh;
  readonly mouth = new THREE.Vector3(0, 0.15, 0);
  constructor(env: THREE.Texture) {
    // the tumbler: an open glass with a thick base (additive shell so the drink inside reads)
    const R = 0.042;
    const H = 0.15;
    const prof = [V(0, 0, 0), V(R * 0.88, 0, 0), V(R * 0.9, 0.012, 0), V(R, H, 0), V(R - 0.003, H, 0), V(R * 0.86, 0.016, 0), V(0, 0.016, 0)].map((v) => new THREE.Vector2(v.x, v.y));
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, clearcoat: 1, envMap: env, envMapIntensity: 1.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glassM);
    glass.renderOrder = 3;
    // the coffee (milky iced coffee: caramel brown, a lighter cream swirl near the top)
    const coffeeM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#7A4A2A'), roughness: 0.15, clearcoat: 1, transmission: 0.25, thickness: 0.05, envMap: env, envMapIntensity: 0.6 });
    coffeeM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // milky iced coffee: darker at the bottom, a soft cream cloud swirling near the top
         float sw = 0.5 + 0.5*sin(atan(vObj.z, vObj.x)*2.0 + vObj.y*6.0);
         diffuseColor.rgb = mix(diffuseColor.rgb * 0.7, vec3(0.8, 0.6, 0.42), smoothstep(-0.3, 0.5, vObj.y) * (0.45 + 0.35*sw));`,
      );
    };
    this.liquid = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.93, R * 0.86, 1, 48), coffeeM);
    // ice cubes: rounded translucent cubes
    const iceM = jelly(0xeef6ff, env, { transmission: 0.9, thickness: 0.02, roughness: 0.08 });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new RoundedBoxGeometry(ICE_SIZE, ICE_SIZE * 0.92, ICE_SIZE, 3, 0.005), iceM);
      this.ice.push(c);
      this.group.add(c);
    }
    // the straw: pink and white stripes
    const strawM = candy(0xffffff, env, { roughness: 0.3 });
    strawM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb = mix(vec3(1.0), vec3(1.0, 0.45, 0.68), step(0.5, fract((vObj.y + atan(vObj.z, vObj.x)*0.004)*60.0)));`);
    };
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.22, 16, 1, true), strawM);
    straw.position.set(STRAW.x, 0.11, -0.01);
    straw.rotation.z = STRAW.lean;
    // the ripple on the surface where the grains land
    this.ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.003, 0.03, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.92, 0.8), transparent: true, opacity: 0, depthWrite: false }),
    );
    this.ripple.rotation.x = -Math.PI / 2;
    this.group.add(this.liquid, glass, straw, this.ripple);
    applyStudioEnv(this.group, env);
  }
  pose(p: { t: number; level?: number; splash?: number }) {
    const lv = 0.1 * (p.level ?? 1);
    this.liquid.scale.y = lv;
    this.liquid.position.y = 0.016 + lv / 2;
    // three cubes float apart at the surface (bobbing together, so they never drift into each other) and one sits under them
    // (they were placed 1.7 rad apart, 36 px through each other, seen through the glass)
    const bob = 0.0015 * Math.sin(p.t * 2);
    this.ice.forEach((c, i) => {
      const [ax, ay, az] = ICE[i];
      c.position.set(ax, 0.016 + lv + ay + bob, az);
      c.rotation.set(i * 0.5, i * 1.1 + 0.4, i * 0.3);
    });
    this.mouth.set(0, 0.016 + lv, 0);
    const sp = p.splash ?? 0;
    const rm = this.ripple.material as THREE.MeshBasicMaterial;
    rm.opacity = 0.35 * sp;
    this.ripple.position.set(-0.008, 0.016 + lv + 0.0008, 0.006);
    const s = 0.6 + 0.4 * Math.sin(p.t * 9);
    this.ripple.scale.setScalar(s);
  }
}

/** a glossy candy heart (a little foil balloon on a ribbon) */
export class Heart {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly knot = new THREE.Vector3();
  private body = new THREE.Group();
  constructor(env: THREE.Texture) {
    this.group.add(this.body);
    this.ready = (async () => {
      const S = new Sculpt();
      // two lobes and a point: a puffy foil heart
      S.add(sphere([-0.02, 0.0, 0], 0.023), 0, 0.006);
      S.add(sphere([0.02, 0.0, 0], 0.023), 0, 0.006);
      S.add(cone([-0.016, -0.008, 0], [0, -0.042, 0], 0.02, 0.003), 0, 0.01);
      S.add(cone([0.016, -0.008, 0], [0, -0.042, 0], 0.02, 0.003), 0, 0.01);
      // the dip between the lobes
      S.sub(sphere([0, 0.03, 0], 0.012), 0.008);
      S.noise((x, y, z) => 0.0003 * (vnoise3(x * 400, y * 400, z * 400) - 0.5), 0.0003);
      S.bounds([-0.05, -0.05, -0.03], [0.05, 0.03, 0.03]);
      const g = meshSculpt(S, 0.0012, 1, { aoScale: 0.004 }).geometry;
      g.scale(1, 1, 0.55);
      const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(IC.pinkDeep), metalness: 0.45, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 0.9 }); // (no iridescence: it painted orange continents on the foil)
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = true;
      this.body.add(mesh);
    })();
    this.knot.set(0, -0.048, 0);
  }
  pose(p: { t: number; pop: number; pos: THREE.Vector3 }) {
    const k = p.pop <= 0 ? 0 : 1 - Math.exp(-p.pop * 6) * Math.cos(p.pop * 10);
    this.group.position.copy(p.pos).add(V(0, 0.004 * Math.sin(p.t * 2.2), 0));
    this.group.scale.setScalar(Math.max(0.001, k));
    this.group.visible = p.pop > 0;
    this.body.rotation.set(0.06 * Math.sin(p.t * 1.6), 0.25 * Math.sin(p.t * 0.9), 0.08 * Math.sin(p.t * 1.3));
  }
}

export class Kitchen {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly coffee: IcedCoffee;
  readonly heart: Heart;
  readonly dust: Dust;
  readonly stand = new THREE.Group();
  constructor(env: THREE.Texture, lens: Record<string, THREE.IUniform>, renderer?: THREE.WebGLRenderer) {
    if (KITCHEN.on) this.buildSet(env);
    else this.buildOldSet(env);
    // the cone stand: a chrome wire rack with two rings (the cones sit in it)
    const cm = chrome(env);
    const base = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.008, 0.07, 2, 0.003), cm);
    base.position.y = 0.004;
    this.stand.add(base);
    for (const x of [-0.035, 0.035]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0018, 8, 32), cm);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.07, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.07, 8), cm);
      post.position.set(x + 0.02, 0.035, 0);
      this.stand.add(ring, post);
    }
    this.group.add(this.stand);
    this.coffee = new IcedCoffee(env);
    this.group.add(this.coffee.group);
    this.heart = new Heart(env);
    this.group.add(this.heart.group);
    // warm dust in the window light
    this.dust = new Dust(lens, 140, V(1.6, 0.8, 0.8), new THREE.Color(1.0, 0.85, 0.6));
    this.dust.points.position.set(-0.2, 0.4, -0.35);
    this.dust.mat.uniforms.uScale.value = 0.6;
    this.dust.mat.uniforms.uAmt.value = 0.5;
    this.group.add(this.dust.points);
    this.ready = Promise.all([
      this.heart.ready,
      KITCHEN.on || !this.oldWall ? Promise.resolve() : labelTexture(1024, 512, (c, w, h) => {
        // pastel tiles with cream grout
        c.fillStyle = '#F6E9DD';
        c.fillRect(0, 0, w, h);
        const n = 16;
        const s = w / n;
        for (let y = 0; y < h / s; y++)
          for (let x = 0; x < n; x++) {
            const k = h1(x * 7 + y * 31);
            c.fillStyle = k > 0.85 ? '#F6D3E0' : k > 0.7 ? '#D8EFE5' : '#FBF2E8';
            c.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
          }
      }, renderer).then((tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(5, 5);
        this.oldWall!.map = tex;
        this.oldWall!.needsUpdate = true;
      }),
    ]).then(() => applyStudioEnv(this.group, env));
  }
  update(t: number) {
    this.dust.update(t);
  }
  /** the props standing on the counter this frame (their soft dark on the stone); at most CONTACTS of them */
  contacts(list: Contact[]) {
    for (let i = 0; i < CONTACTS; i++) {
      const c = list[i];
      this.blob[i].set(c ? c.x : 0, c ? c.z : 0, c ? c.rx : 1, c ? c.rz : 1);
      this.blobA[i] = c ? c.a * KITCHEN.counter.contact : 0;
    }
  }
  private blob = Array.from({ length: CONTACTS }, () => new THREE.Vector4(0, 0, 1, 1));
  private blobA: number[] = new Array(CONTACTS).fill(0);
  private oldWall?: THREE.MeshPhysicalMaterial;

  /** the set before round 6 (`&kitchen=0`) */
  private buildOldSet(env: THREE.Texture) {
    // the counter: cream stone with a faint vein, a rounded front edge
    const counterM = satin(IC.cream, env, { roughness: 0.32, env: 0.5 });
    counterM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nfloat kh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }\nfloat kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(kh(i), kh(i+vec2(1,0)), f.x), mix(kh(i+vec2(0,1)), kh(i+vec2(1,1)), f.x), f.y); }').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float v = abs(sin(vW.x*9.0 + kn(vW.xz*6.0)*4.0 + kn(vW.xz*20.0)*1.2));
         diffuseColor.rgb *= 1.0 - 0.08*smoothstep(0.92, 1.0, 1.0 - v);`,
      );
    };
    const counter = new THREE.Mesh(new RoundedBoxGeometry(3, 0.06, 1.2, 4, 0.02), counterM);
    counter.position.set(0, -0.03, -0.2);
    counter.receiveShadow = true;
    // the back wall: pastel tiles (a canvas texture), and a bright window with a blind (pure light card: bokeh)
    const wallM = (this.oldWall = satin(0xffffff, env, { roughness: 0.4, env: 0.3 }));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), wallM);
    wall.position.set(0, 0.6, -0.8);
    wall.receiveShadow = true;
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.55),
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; void main(){ float slat = 0.75 + 0.25*smoothstep(0.3, 0.5, abs(fract(vUv.y*14.0) - 0.5)); vec3 c = mix(vec3(1.05, 0.92, 0.72), vec3(0.85, 0.9, 0.82), vUv.y) * slat; float mull = smoothstep(0.0, 0.01, abs(vUv.x - 0.5) - 0.006); gl_FragColor = vec4(c * mull, 1.0); }`,
      }),
    );
    win.position.set(-0.6, 0.5, -0.79);
    this.group.add(counter, wall, win);
    // a few pastel props far behind (jars, a cream milk bottle) as soft shapes
    const jarCols = [IC.mint, IC.butter, IC.lilac];
    for (let i = 0; i < 3; i++) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14 + i * 0.03, 32), candy(jarCols[i], env, { roughness: 0.3 }));
      jar.position.set(0.35 + i * 0.13, 0.07 + i * 0.015, -0.6);
      jar.castShadow = true;
      this.group.add(jar);
    }
  }

  /** round 6's set: see KITCHEN */
  private buildSet(env: THREE.Texture) {
    const K = KITCHEN;
    const lin = (c: string) => new THREE.Color(c);
    const VARY = `#include <common>\nvarying vec3 vW;`;
    const VARY_V = `#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;`;
    const HASH = /* glsl */ `
      float kh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      vec2 kh2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))))*43758.5453); }
      float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(kh(i), kh(i+vec2(1,0)), f.x), mix(kh(i+vec2(0,1)), kh(i+vec2(1,1)), f.x), f.y); }`;
    // ---- the counter: terrazzo (pastel stone chips in a cream binder), held below clipping; the props' contact
    const counterM = satin(K.counter.color, env, { roughness: K.counter.rough, env: 0.45 });
    counterM.sheen = K.counter.sheen;
    counterM.onBeforeCompile = (sh) => {
      sh.uniforms.uBlob = { value: this.blob };
      sh.uniforms.uBlobA = { value: this.blobA };
      sh.uniforms.uChip = { value: new THREE.Vector4(K.counter.chip, K.counter.chipShare, K.counter.chipMix, K.counter.speck) };
      sh.uniforms.uFront = { value: K.counter.front };
      sh.uniforms.uChipCol = { value: [lin('#E7B7C4'), lin('#B9DCCB'), lin('#EAD9A6'), lin('#A8907C')] };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VARY).replace('#include <begin_vertex>', VARY_V);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `${VARY}\nuniform vec4 uBlob[${CONTACTS}];\nuniform float uBlobA[${CONTACTS}];\nuniform vec4 uChip;\nuniform float uFront;\nuniform vec3 uChipCol[4];${HASH}`)
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
         vec2 cp = vW.xz;
         vec3 stone = diffuseColor.rgb;
         // chips at two sizes: each cell of a jittered grid holds one irregular chip, or none
         for (int L = 0; L < 2; L++) {
           float cs = L == 0 ? uChip.x : uChip.x * 0.42;
           vec2 g = cp / cs + float(L) * 17.3;
           vec2 gi = floor(g);
           float best = 1e3; vec2 bid = vec2(0.0); vec2 bd = vec2(0.0);
           for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
             vec2 o = vec2(float(i), float(j));
             vec2 d = o + 0.15 + 0.7 * kh2(gi + o) - fract(g);
             float dd = dot(d, d);
             if (dd < best) { best = dd; bid = gi + o; bd = d; }
           }
           float r = kh(bid + 3.7);
           float ang = atan(bd.y, bd.x);
           float rad = (0.16 + 0.2 * kh(bid + 1.3)) * (1.0 + 0.22 * sin(ang * 3.0 + r * 40.0) + 0.12 * sin(ang * 5.0 + r * 90.0));
           float aa = fwidth(g.x) + fwidth(g.y);
           float chip = step(r, uChip.y) * (1.0 - smoothstep(rad - aa, rad + aa, sqrt(best)));
           float pick = kh(bid + 8.1);
           vec3 cc = pick < 0.3 ? uChipCol[0] : pick < 0.58 ? uChipCol[1] : pick < 0.8 ? uChipCol[2] : uChipCol[3];
           stone = mix(stone, cc, chip * uChip.z * (L == 0 ? 1.0 : 0.8));
         }
         // the binder's grain (gone before it is finer than a pixel) and a slow cloud
         float fw = fwidth(cp.x) * 900.0 + fwidth(cp.y) * 900.0;
         stone *= 1.0 + uChip.w * (kn(cp * 900.0) - 0.5) * (1.0 - smoothstep(0.35, 1.0, fw)) + 0.05 * (kn(cp * 11.0) - 0.5);
         float occ = 0.0;
         for (int i = 0; i < ${CONTACTS}; i++) { vec2 d = (cp - uBlob[i].xy) / uBlob[i].zw; occ = max(occ, uBlobA[i] * exp(-dot(d, d))); }
         diffuseColor.rgb = stone;`,
        )
        // (the dark takes the stone's reflection with it: seen this low, the counter is mostly reflection)
        .replace('#include <opaque_fragment>', `outgoingLight += stone * uFront * smoothstep(-0.15, 0.36, vW.z);\noutgoingLight *= 1.0 - occ;\n#include <opaque_fragment>`);
    };
    const counter = new THREE.Mesh(new RoundedBoxGeometry(3, 0.06, 1.2, 4, 0.02), counterM);
    counter.position.set(0, -0.03, -0.2);
    counter.receiveShadow = true;
    // ---- the wall: glazed tiles, each a hair off the plane, in the room's own light
    const wallM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: K.tile.rough, metalness: 0, envMap: env, envMapIntensity: 0.35 });
    wallM.onBeforeCompile = (sh) => {
      const U = sh.uniforms;
      U.uTile = { value: new THREE.Vector4(K.tile.size, K.tile.grout, K.tile.bevel, K.tile.tilt) };
      U.uTileCol = { value: [lin(K.tile.base), lin(K.tile.pink), lin(K.tile.mint), lin(K.tile.groutColor)] };
      U.uAcc = { value: K.tile.accents };
      U.uWash = { value: new THREE.Vector4(K.wash.amb, K.wash.left, K.wash.sun, K.wash.edge) };
      U.uSun = { value: new THREE.Vector4(K.wash.sunAt[0], K.wash.sunAt[1], K.wash.sunSize[0], K.wash.sunSize[1]) };
      U.uSunB = { value: new THREE.Vector2(K.wash.slats, K.wash.slope) };
      U.uWashCol = { value: lin(K.wash.color) };
      U.uCard = { value: new THREE.Vector4(K.gloss.at[0], K.gloss.at[1], K.gloss.size[0], K.gloss.size[1]) };
      U.uTop = { value: K.wash.top };
      U.uCardB = { value: new THREE.Vector3(K.gloss.z, K.gloss.soft, K.gloss.k) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VARY).replace('#include <begin_vertex>', VARY_V);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `${VARY}\nuniform vec4 uTile; uniform vec3 uTileCol[4]; uniform float uAcc; uniform vec4 uWash; uniform vec4 uSun; uniform vec2 uSunB; uniform vec3 uWashCol; uniform vec4 uCard; uniform vec3 uCardB; uniform float uTop;${HASH}`)
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
         vec2 tq = vW.xy / uTile.x;
         vec2 tid = floor(tq);
         vec2 tf = fract(tq) - 0.5;
         float ted = 0.5 - max(abs(tf.x), abs(tf.y));
         float gw = 0.5 * uTile.y / uTile.x;
         float taa = fwidth(tq.x) + fwidth(tq.y);
         float grout = 1.0 - smoothstep(gw - taa, gw + taa, ted);
         float trnd = kh(tid);
         vec3 tcol = trnd > 1.0 - uAcc * 0.5 ? uTileCol[1] : trnd > 1.0 - uAcc ? uTileCol[2] : uTileCol[0];
         tcol *= 0.95 + 0.1 * kh(tid + 7.3);
         diffuseColor.rgb = mix(tcol, uTileCol[3], grout);
         // each tile's own lean and its pillowed edge (world space; the wall faces +z)
         float bz = uTile.z / uTile.x;
         vec2 pil = sign(tf) * smoothstep(0.5 - gw - bz, 0.5 - gw, abs(tf)) * 0.3;
         vec3 nTile = normalize(vec3((kh2(tid + 3.1) - 0.5) * 2.0 * uTile.w + pil, 1.0));
         nTile = normalize(mix(nTile, vec3(0.0, 0.0, 1.0), grout));`,
        )
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.95, grout);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(nTile, 0.0)).xyz);`)
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `
         // the room's light on the wall: stronger toward the window's side, dimmer up high
         float amb = uWash.x * (1.0 - 0.3 * smoothstep(0.35, 1.3, vW.y)) * (1.0 + uWash.y * smoothstep(1.0, -1.0, vW.x));
         // a second window's light across it: a soft-edged patch cut by the blind's slats
         vec2 sq = vec2(vW.x - uSun.x, vW.y - uSun.y - uSunB.y * (vW.x - uSun.x));
         float se = uWash.w;
         float sunPatch = smoothstep(-uSun.z - se, -uSun.z + se, sq.x) * (1.0 - smoothstep(uSun.z - se, uSun.z + se, sq.x)) * smoothstep(-uSun.w - se, -uSun.w + se, sq.y) * (1.0 - smoothstep(uSun.w - se, uSun.w + se, sq.y));
         float slat = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(sq.y * 6.2832 * uSunB.x));
         outgoingLight += diffuseColor.rgb * uWashCol * (amb + uWash.z * sunPatch * mix(0.3, 1.0, slat));
         // the glaze: a big soft window behind the lens, mirrored in every tile at its own lean
         vec3 vDir = normalize(cameraPosition - vW);
         vec3 rDir = reflect(-vDir, nTile);
         vec2 hp = vW.xy + rDir.xy * ((uCardB.x - vW.z) / max(rDir.z, 0.05)) - uCard.xy;
         float card = (1.0 - smoothstep(uCard.z - uCardB.y, uCard.z + uCardB.y, abs(hp.x))) * (1.0 - smoothstep(uCard.w - uCardB.y, uCard.w + uCardB.y, abs(hp.y)));
         outgoingLight += uWashCol * card * uCardB.z * (1.0 - grout);
         // the room is dimmer up high (the eye stays on the counter; 9:16 shows a lot of wall)
         outgoingLight *= 1.0 - uTop * smoothstep(0.28, 1.05, vW.y);
         #include <opaque_fragment>`,
        );
    };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), wallM);
    wall.position.set(0, 0.6, -0.8);
    wall.receiveShadow = true;
    // ---- the window: the same light card behind its blind, in a painted frame over a sill
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.55),
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; void main(){ float slat = 0.75 + 0.25*smoothstep(0.3, 0.5, abs(fract(vUv.y*14.0) - 0.5)); vec3 c = mix(vec3(1.05, 0.92, 0.72), vec3(0.85, 0.9, 0.82), vUv.y) * slat; float mull = smoothstep(0.0, 0.01, abs(vUv.x - 0.5) - 0.006); gl_FragColor = vec4(c * mull, 1.0); }`,
      }),
    );
    win.position.set(-0.6, 0.5, -0.79);
    this.group.add(counter, wall, win);
    if (K.window) {
      const frameM = candy('#F3E8DA', env, { roughness: 0.45, clearcoat: 0.3 });
      const bar = (w: number, h: number, x: number, y: number, d = 0.03) => {
        const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.004), frameM);
        m.position.set(-0.6 + x, 0.5 + y, -0.8 + d / 2);
        m.castShadow = true;
        this.group.add(m);
      };
      bar(0.88, 0.04, 0, 0.295);
      bar(0.88, 0.04, 0, -0.295);
      bar(0.04, 0.63, -0.42, 0);
      bar(0.04, 0.63, 0.42, 0);
      bar(0.96, 0.022, 0, -0.325, 0.08); // the sill
    }
    // ---- three canisters at the back: a lid with a knob, a label band with a stripe
    const jarCols = [IC.mint, IC.butter, IC.lilac];
    const lidM = candy('#F6EEE2', env, { roughness: 0.28 });
    // (the jars stand outside the key's cone, lit by the room alone: the paper needs the room's light at full strength)
    const labelM = satin('#FBF3E6', env, { roughness: 0.6, env: 1 });
    const stripeM = satin(IC.pink, env, { roughness: 0.5, env: 1 });
    for (let i = 0; i < 3; i++) {
      const r = 0.05;
      const h = 0.14 + i * 0.03;
      const jar = new THREE.Group();
      const v2 = (x: number, y: number) => new THREE.Vector2(x, y);
      const body = new THREE.Mesh(new THREE.LatheGeometry([v2(0, 0), v2(r * 0.9, 0), v2(r * 0.98, 0.004), v2(r, 0.012), v2(r, h - 0.012), v2(r * 0.97, h - 0.003), v2(r * 0.9, h), v2(0, h)], 40), candy(jarCols[i], env, { roughness: 0.3 }));
      body.castShadow = true;
      jar.add(body);
      if (K.jars) {
        const lid = new THREE.Mesh(new THREE.LatheGeometry([v2(0, h), v2(r * 1.03, h), v2(r * 1.05, h + 0.004), v2(r * 1.05, h + 0.014), v2(r * 0.98, h + 0.02), v2(r * 0.4, h + 0.025), v2(0, h + 0.026)], 40), lidM);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.013, 20, 14), lidM);
        knob.scale.y = 0.8;
        knob.position.y = h + 0.034;
        const label = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.0006, r + 0.0006, h * 0.36, 32, 1, true, -0.62, 1.24), labelM);
        label.position.y = h * 0.5;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.001, r + 0.001, 0.005, 32, 1, true, -0.5, 1.0), stripeM);
        stripe.position.y = h * 0.5 - h * 0.1;
        lid.castShadow = true;
        jar.add(lid, knob, label, stripe);
      }
      jar.position.set(0.35 + i * 0.13, 0, -0.6);
      this.group.add(jar);
    }
  }
}

export { ellipsoid };
