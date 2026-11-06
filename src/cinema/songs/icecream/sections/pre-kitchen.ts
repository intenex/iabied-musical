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
    const wallM = satin(0xffffff, env, { roughness: 0.4, env: 0.3 });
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
      labelTexture(1024, 512, (c, w, h) => {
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
        wallM.map = tex;
        wallM.needsUpdate = true;
      }),
    ]).then(() => applyStudioEnv(this.group, env));
  }
  update(t: number) {
    this.dust.update(t);
  }
}

export { ellipsoid };
