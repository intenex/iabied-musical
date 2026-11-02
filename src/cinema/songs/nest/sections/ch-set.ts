import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { compassReady, MindInstrument, MindTrail, CompassFlock, WarmStar, GlowPoints, moonEnv, COMPASS_TINT } from '../../../heroes/cn-compass.ts';
import { CnSky, CnWorld, groundY, SKY } from '../../../heroes/cn-world.ts';
import { Bird } from '../../../heroes/cn-birds.ts';
import { Nest } from '../../../heroes/cn-nest.ts';
import { CityConstellation, MindPattern } from './bridge-city.ts';
import { DrawnNest, Habitat } from './ch-light.ts';

/**
 * THE CHORUS SET (builder C): one world shared by ch1, ch2 and ch3, built once.
 * The choruses happen out among the minds (A's sky in space mode), then pull
 * back to the birds' hill.
 *   heroes   three mind-instruments (alien, birds, grown) from heroes/cn-compass.ts
 *   flock    many small alien instruments (ch2's sky full of minds)
 *   trails   the hero's trail, the pen, the two arrows, a pool of sky trails
 *   drawings the birds' nest drawn in light (DrawnNest) and the minds' own structures (Habitat), ch-light.ts
 *   warm     the birds' warm star (OUR NEST) and E's human constellation (ch3)
 *   lights   a cool moon key (shadows), a cool rim, a warm kicker, a faint fill
 */

export const SKY_TRAILS = 26;
/** the birds' nest on the hill (world x, z; near the crest) */
export const HOME = { x: 0.35, z: 0.2 };
export const FLOCK_N = 28;

export interface World {
  root: THREE.Group;
  sky: CnSky;
  alien: MindInstrument;
  birds: MindInstrument;
  grown: MindInstrument;
  /** a second alien instrument (ch2's / the arrows' partner) */
  alien2: MindInstrument;
  flock: CompassFlock;
  steer: MindTrail;
  pen: MindTrail;
  arrows: [MindTrail, MindTrail];
  skyTrails: MindTrail[];
  heads: GlowPoints;
  /** the hero mind's drawn nest and its own structure (= nests[0], habitats[0]) */
  nest: DrawnNest;
  habitat: Habitat;
  /** ch2: three minds draw the nest at once and build three structures (index 0 = the hero's) */
  nests: DrawnNest[];
  pens: MindTrail[];
  habitats: Habitat[];
  /** ch3: the grown mind's own blue pattern (builder E's MindPattern) */
  pattern: MindPattern;
  star: WarmStar;
  city: CityConstellation;
  /** the birds' hill (builder A's world), the two birds and their eleven-stone nest (HERE) */
  hill: CnWorld;
  him: Bird;
  her: Bird;
  home: Nest;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  warm: THREE.PointLight;
  /** ARROWS (ch1, ch2): the launch's light, riding the arrows' shared head (off in every other shot) */
  launch: THREE.PointLight;
  fill: THREE.HemisphereLight;
}

let built: Promise<World> | null = null;

export function chorusWorld(cin: Cinema): Promise<World> {
  if (!built)
    built = (async () => {
      await compassReady();
      cin.renderer.shadowMap.enabled = true;
      const env = moonEnv(cin.renderer);
      const root = new THREE.Group();
      root.name = 'chorus-world';
      const sky = new CnSky(cin);
      sky.mesh.renderOrder = -10;
      root.add(sky.mesh);
      const mk = (variant: 'alien' | 'birds' | 'grown') => {
        const m = new MindInstrument({ variant });
        m.setEnv(env, 1);
        root.add(m.group);
        return m;
      };
      const alien = mk('alien');
      const birds = mk('birds');
      const grown = mk('grown');
      const alien2 = mk('alien');
      await Promise.all([alien.ready, birds.ready, grown.ready, alien2.ready]);
      const flock = new CompassFlock(FLOCK_N, { variant: 'alien' });
      await flock.ready;
      flock.setEnv(env, 1);
      root.add(flock.group);
      const L = cin.lensUniforms;
      const steer = new MindTrail(L, { color: COMPASS_TINT.alien, width: 6, n: 220 });
      const pen = new MindTrail(L, { color: '#FFE2B0', width: 4, n: 520, head: 1 });
      const arrows: [MindTrail, MindTrail] = [new MindTrail(L, { color: COMPASS_TINT.alien, width: 6, n: 220 }), new MindTrail(L, { color: COMPASS_TINT.alien, width: 6, n: 220 })];
      const skyTrails = Array.from({ length: SKY_TRAILS }, () => new MindTrail(L, { color: COMPASS_TINT.alien, width: 3, n: 120, defocus: 0.2 }));
      const heads = new GlowPoints(L, 64, { defocus: 0.25 });
      // the far warm point on the crest must read over the grass tips in front of it
      heads.mat.depthTest = false;
      root.add(steer.mesh, pen.mesh, ...arrows.map((a) => a.mesh), ...skyTrails.map((s) => s.mesh), heads.mesh);
      const nests = [new DrawnNest(L, 6), new DrawnNest(L, 9), new DrawnNest(L, 12)];
      const nest = nests[0];
      for (const n of nests) root.add(n.group);
      const pens = [pen, new MindTrail(L, { color: '#EEF2FF', width: 3, n: 520, head: 1 }), new MindTrail(L, { color: '#EEF2FF', width: 3, n: 520, head: 1 })];
      root.add(pens[1].mesh, pens[2].mesh);
      const habitats = [new Habitat(L, 'ring'), new Habitat(L, 'lattice'), new Habitat(L, 'ring', '#D8E4FF')];
      const habitat = habitats[0];
      for (const h of habitats) root.add(h.group);
      const pattern = new MindPattern(L);
      root.add(pattern.group);
      const star = new WarmStar(L);
      root.add(star.mesh);
      const city = new CityConstellation(L);
      root.add(city.group);
      // the hill: A's world (its own sky and moon rig), the two birds lying by their warm nest
      const hill = new CnWorld(cin, { dew: 3000, fireflies: 90, stones: 24 });
      const him = new Bird('him', { env: cin.envMap });
      const her = new Bird('her', { env: cin.envMap });
      const home = new Nest({ n: 11, env: cin.envMap, seed: 6 });
      await Promise.all([hill.ready, him.ready, her.ready, home.ready]);
      home.group.position.set(HOME.x, groundY(HOME.x, HOME.z), HOME.z);
      hill.group.add(him.group, her.group, home.group);
      root.add(hill.group);
      const key = new THREE.DirectionalLight(0xc9d6ee, 3.2);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      const sc = key.shadow.camera;
      sc.left = sc.bottom = -1.4;
      sc.right = sc.top = 1.4;
      sc.near = 0.1;
      sc.far = 12;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.01;
      const rim = new THREE.DirectionalLight(0xaebfe6, 5);
      const warm = new THREE.PointLight(0xffa860, 1.2, 0, 2);
      const fill = new THREE.HemisphereLight(0x22304a, 0x0a0806, 0.25);
      const launch = new THREE.PointLight(0xeef2ff, 0, 3, 2);
      root.add(key, key.target, rim, rim.target, warm, launch, fill);
      return { root, sky, alien, birds, grown, alien2, flock, steer, pen, arrows, skyTrails, heads, nest, habitat, nests, pens, habitats, pattern, star, city, hill, him, her, home, key, rim, warm, launch, fill };
    })();
  return built;
}

/** hide every piece (each shot turns on what it uses) */
export function hideAll(W: World) {
  for (const o of [W.alien.group, W.birds.group, W.grown.group, W.alien2.group, W.flock.group, W.steer.mesh, W.arrows[0].mesh, W.arrows[1].mesh, W.heads.mesh, W.star.mesh, W.city.group, W.pattern.group, W.hill.group]) o.visible = false;
  for (const o of [...W.nests.map((n) => n.group), ...W.pens.map((p) => p.mesh), ...W.habitats.map((h) => h.group)]) o.visible = false;
  W.sky.mesh.visible = true;
  for (const s of W.skyTrails) s.mesh.visible = false;
  W.launch.intensity = 0;
  // the Milky Way's band where it belongs (ARROWS turns it, ch-shots.ts ARROWS_BAND)
  W.sky.mat.uniforms.uPole.value.copy(SKY.bandPole);
  W.sky.mat.uniforms.uCore.value.copy(SKY.core);
}
