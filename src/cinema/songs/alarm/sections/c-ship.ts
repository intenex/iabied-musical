import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silver } from '../../../heroes/al-film.ts';

/**
 * THE SHIP AT NIGHT (v2, builder C): the unsinkable liner on a flat-calm, moonless, starry sea, ablaze with
 * light, modelled in code at true scale (metres) and authored in SILVER (A's film stock tints the print night
 * blue). Built to read in a wide newsreel shot: a black hull with a sheer and a raked stem, white upper works
 * with rows of lit windows, four raked funnels with black tops, two masts with stays and the wireless aerial,
 * sixteen lifeboats on their davits, three rows of lit portholes, deck lamps; the sea a black mirror (a dimmed
 * reflected copy under a dark glaze) and stars to the horizon. `list` tilts her bow down and to port.
 *
 *   const ship = new Ship(cin);  group.add(ship.group);
 *   ship.update({ list: 0..1, lights: 0..1, t })   per sub-frame (pure)
 *   ship.group: origin at the waterline amidships; bow toward +x, starboard toward +z
 *
 * Tweak here: SHIP (dimensions), TONES (silver tones), LIST (the angles at list = 1).
 */
export const SHIP = { length: 269, beam: 28, hullTop: 11.5, bDeck: 14.4, aDeck: 17.2, boatDeck: 19.6, funnelTop: 42 };
export const TONES = { hull: 0.1, upper: 0.78, funnel: 0.62, funnelTop: 0.05, deck: 0.45, boat: 0.86, mast: 0.35, sea: 0.03, boot: 0.3 };
/** (mv7 w13) the boot-topping: her red bottom paint, which the silver print shows as a band a little lighter than the
 *  black hull, from the keel up to `top` m above the waterline; as the bow goes down, the stern's band rises out of
 *  the sea (TONES.boot its tone) */
export const BOOT = { top: 1.4 };
/** the list at list = 1: bow-down pitch and roll to port (radians), the bow's sink (m) */
export const LIST = { pitch: 0.085, roll: 0.035, sink: 3.2 };
/** (mv7 w11) "they're lowering a boat": one boat on the near side swung out and halfway down the black hull on its
 *  falls (which boat in boatXs, how far below its chock, how far outboard of the hull's side, the falls' thickness) */
export const LOWERING = { x: -42, drop: 11, out: 1.7, fall: 0.09, glow: 0.35 };
/** how bright the lit windows and portholes burn (HDR: above 1 they bloom into the print's halation) */
export const GLOW = { windows: 2.6, lamps: 2.6 };
/** (mv7) her lights on the sea: only the lit windows and portholes are reflected (the rest of the mirrored copy is
 *  hidden), stretched down by `stretch` (a light on rippled water draws a long column, not a dot), and seen through
 *  the sea's glaze where its ripple bands open (`open` 0..1 at most; `bands`: how many bands per e-fold of the
 *  angle below the horizon, so they thin toward the horizon as ripples do; `along`: their length across the frame;
 *  `drift`: how fast they roll toward the lens; `fade`: the angle below the horizon (rad) over which the glints thin
 *  out, as steeper ripples are rarer). r3's sea was a still black glaze: her lights hung over a dead sea */
export const REFLECT = { stretch: 1.6, gain: 0.8, open: 0.85, bands: 16, along: 40, drift: 1.2, fade: 0.05 };

/**
 * (sweep 10, round 3) A SHIP UNDER THE LIGHTS. The wide read as a hovering grid of dots: the black hull stood on a black
 * sky and a black sea, and her reflection was a second grid of dots. Now (`?alship=0` on the studio URL, or
 * `--q '&alship=0'` on a render, is the film before):
 * Tones are silver tones (0..1 as the print shows them; the light is tone ^ 2.2).
 *   sky      the night sky's glow at the horizon (silver tone) and how fast it falls with elevation (per radian): the
 *            hull, the funnels and the masts stand dark against it
 *   seaFar   the far water's share of that glow (it fades over `seaFall` rad below the horizon): a horizon line
 *   streaks  her lights laid on the water as broken streaks that run from her side toward the lens: `gain` their
 *            brightness under the hull (silver tone), `pool` the soft unbroken glow under them, `reach` how far below
 *            her waterline they run (rad of the camera's depression: 0.03 is about 65 px at 1080p in the 16:9 lens),
 *            `every` one streak about every so many metres of her length, `x` the lit length (bow to stern, ship metres),
 *            `side` the hull's side (m off her centre line), `breaks` how many ripple breaks along a streak, `drift`
 *            how fast the breaks roll toward the lens (calm: under 1)
 *   boat     the lifeboat already afloat: where it lies (ship metres; nearer the liner than before, so the lens holds
 *            it as a boat with a lantern, dark against her light on the water) and its heading
 */
export const AL_SHIP = typeof location === 'undefined' || !/[?&]alship=0(&|$)/.test(location.search);
export const NIGHT = {
  sky: { horizon: 0.42, fall: 9 },
  seaFar: 0.36,
  seaFall: 0.012,
  streaks: { gain: 0.62, pool: 0.3, reach: 0.03, every: 3.5, x: [-112, 104] as [number, number], side: 14, breaks: 14, drift: 0.6 },
  boat: { pos: [-34, 1.0, 235] as [number, number, number], yaw: -0.3 },
};

/**
 * (sweep 10, round 6, second builder) HER LIGHTS AS LAMPS. At full size the wide showed a regular grid of equal dashes
 * over the same grid upside down in the sea. `?allamps=0` on the studio URL (or `--q '&allamps=0'` on a render) is the
 * wide before. Levels are print tones (0..1; the light is tone ^ 2.2). Nothing here moves.
 *   rooms   the windows burn unevenly, room by room: a room is `run` windows long (from, to) and is dark (`dark`, the
 *           share of rooms), dim behind its curtain (`dim` the share, `dimTo` the level, from and to) or fully lit;
 *           `out` is the share of single windows that are dark inside a lit room
 *   ports   the portholes: `r` their radius (m; 0.42 before, which the pan smeared into dashes), `lit` the share that
 *           burn (0.8 before), `lo` the dimmest one's level (each has its own, up to 1)
 *   water   the mirrored lights under the sea's glaze: `stretch` how long a light is drawn down the water (1.6 before:
 *           a second grid; a light on rippled water draws a long column), `gain` the mirrored windows' brightness and
 *           `ports` the mirrored portholes' (they were as bright as the lamps themselves: hard dashes on the water),
 *           `fade` the angle below the horizon (rad) over which the columns thin out (0.05 before), `reach` how far the
 *           soft streaks under her side run (rad; NIGHT.streaks.reach 0.03 before), `ends` how softly the lit water
 *           begins and ends off her bow and stern (m outside and inside the lit length; 10 and 6 before: at this size
 *           two straight vertical edges in the sea), `pool` the unbroken glow under the streaks (a print tone;
 *           NIGHT.streaks.pool 0.3 before: with the longer reach it lit a blue rectangle of sea), `ripple` the lines
 *           that break the streaks: `breaks` per e-fold of the angle below the horizon (14 before) and `across` how
 *           wide they run next to a streak's own width (0.8 before: square blocks; low = thin lines across several
 *           streaks, as ripples lie). A line finer than a pixel fades to its mean, so the far water cannot shimmer
 *   sky     the dome's rings from horizon to zenith (24 before: the horizon's glow fell off in three straight ramps),
 *           and a long faint `tail` to the glow (its share at the horizon; it falls by `tailFall` per radian, the
 *           rest by NIGHT.sky.fall): the glow ended a fifth of the tall frame above her, and its end read as the top
 *           edge of a wide picture set in a black phone frame
 * The lights stay the night print's own pale blue: the dye bath takes every white (a warm lamp would need another bath).
 */
export const AL_LAMPS = typeof location === 'undefined' || !/[?&]allamps=0(&|$)/.test(location.search);
export const LAMPS = {
  rooms: { run: [2, 7] as [number, number], dark: 0.07, dim: 0.3, dimTo: [0.5, 0.76] as [number, number], out: 0.04 },
  ports: { r: 0.3, lit: 0.64, lo: 0.45 },
  water: { stretch: 3.4, gain: 0.11, ports: 0.22, fade: 0.085, reach: 0.075, pool: 0.17, ends: [44, 30] as [number, number], ripple: { breaks: 24, across: 0.2 } },
  sky: { rings: 120, tail: 0.3, tailFall: 3 },
};
const WATER = AL_LAMPS ? LAMPS.water : { ...REFLECT, ports: 1, reach: NIGHT.streaks.reach, pool: NIGHT.streaks.pool, ends: [10, 6] as [number, number] };

/** a hash for deterministic lit/unlit windows */
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the deck plan's half-beam at x (pointed bow, rounded stern) */
export function halfBeam(x: number) {
  const L = SHIP.length / 2;
  const B = SHIP.beam / 2;
  if (x > L - 70) {
    const u = (x - (L - 70)) / 70;
    return B * Math.sqrt(Math.max(0, 1 - u * u * u));
  }
  if (x < -L + 30) {
    const u = (-L + 30 - x) / 30;
    return B * Math.sqrt(Math.max(0, 1 - u * u));
  }
  return B;
}
/** the sheer: the deck line rises toward the bow and stern (m) */
const sheer = (x: number) => 0.9 * Math.pow(Math.abs(x) / (SHIP.length / 2), 2.2) * (x > 0 ? 1.3 : 0.8);

function hullGeometry() {
  const L = SHIP.length / 2;
  const N = 160;
  const ys = [-4, 0, 3, 6, 9, SHIP.hullTop];
  const pos: number[] = [];
  const idx: number[] = [];
  // the sides: a ring per x station (z from −hb to +hb), each row a height; the bottom flattens below water
  const rows = ys.length;
  for (let i = 0; i <= N; i++) {
    const x = -L + 0.5 + ((2 * L - 1) * i) / N;
    const hb = halfBeam(x);
    for (const side of [1, -1])
      for (let r = 0; r < rows; r++) {
        const y = ys[r] + (r === rows - 1 ? sheer(x) : 0);
        // tumblehome below the waterline
        const k = y < 0 ? 0.85 : 1;
        pos.push(x, y, side * hb * k);
      }
  }
  const per = rows * 2;
  for (let i = 0; i < N; i++)
    for (let s = 0; s < 2; s++)
      for (let r = 0; r < rows - 1; r++) {
        const a = i * per + s * rows + r;
        const b = (i + 1) * per + s * rows + r;
        if (s === 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  // the deck lid
  const lidStart = pos.length / 3;
  for (let i = 0; i <= N; i++) {
    const x = -L + 0.5 + ((2 * L - 1) * i) / N;
    const hb = halfBeam(x);
    const y = SHIP.hullTop + sheer(x);
    pos.push(x, y, hb, x, y, -hb);
  }
  for (let i = 0; i < N; i++) {
    const a = lidStart + i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a wall texture: rows of windows on white plating (lit ones go in the emissive map) */
function windowsTexture(rows: number, cols: number, seed: number, lit = 0.78) {
  const W = 2048;
  const Hh = 64 * rows;
  const base = document.createElement('canvas');
  base.width = W;
  base.height = Hh;
  const emis = document.createElement('canvas');
  emis.width = W;
  emis.height = Hh;
  const b = base.getContext('2d')!;
  const e = emis.getContext('2d')!;
  b.fillStyle = '#d8d6d0';
  b.fillRect(0, 0, W, Hh);
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, Hh);
  // plating seams
  b.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 0; x < W; x += 48) b.fillRect(x, 0, 1, Hh);
  const cw = W / cols;
  for (let r = 0; r < rows; r++) {
    const y = r * 64 + 10;
    // (round 6, LAMPS.rooms) the room this window belongs to: how many windows are left in it, and its level
    let left = 0;
    let room = 1;
    for (let c = 0; c < cols; c++) {
      const w = Math.max(6, cw * 0.56);
      const x = (c + 0.5) * cw - w / 2;
      let on = h1(seed * 31 + r * 977 + c) < lit;
      let level = 0.78 + 0.22 * h1(c * 3.1 + r + seed);
      if (AL_LAMPS) {
        const R = LAMPS.rooms;
        if (left <= 0) {
          left = Math.round(R.run[0] + (R.run[1] - R.run[0]) * h1(seed * 17 + r * 131 + c * 5.3));
          const u = h1(seed * 53 + r * 71 + c * 9.7);
          room = u < R.dark ? 0 : u < R.dark + R.dim ? R.dimTo[0] + (R.dimTo[1] - R.dimTo[0]) * h1(seed * 3 + c * 1.9 + r) : 1;
        }
        left--;
        on = room > 0 && h1(seed * 31 + r * 977 + c) >= R.out;
        level = room * (0.82 + 0.18 * h1(c * 3.1 + r + seed));
      }
      b.fillStyle = '#1a1a1c';
      b.fillRect(x - 1, y - 1, w + 2, 44);
      if (on) {
        e.fillStyle = `rgba(255,255,255,${level})`;
        e.fillRect(x, y, w, 42);
        // the sash bar across the middle
        e.fillStyle = '#000';
        e.fillRect(x, y + 19, w, 3);
      }
    }
  }
  const tb = new THREE.CanvasTexture(base);
  tb.colorSpace = THREE.SRGBColorSpace;
  const te = new THREE.CanvasTexture(emis);
  te.colorSpace = THREE.SRGBColorSpace;
  for (const t of [tb, te]) {
    t.anisotropy = 8;
    t.wrapS = THREE.RepeatWrapping;
  }
  return { map: tb, emissive: te };
}

function mat(cin: Cinema, tone: number, o: THREE.MeshStandardMaterialParameters = {}) {
  const m = new THREE.MeshStandardMaterial({ color: silver(tone), roughness: 0.6, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.03, ...o });
  return m;
}

export class Ship {
  readonly group = new THREE.Group();
  /** the ship itself (tilts with the list) and its reflection (a mirrored copy under the glaze) */
  readonly body = new THREE.Group();
  private reflect = new THREE.Group();
  private refBody = new THREE.Group();
  private emissive: THREE.MeshStandardMaterial[] = [];
  private lamps: THREE.MeshBasicMaterial;
  private sea: THREE.Mesh;
  private seaMat!: THREE.ShaderMaterial;
  /** (round 6) the reflection's portholes (null with `?allamps=0`: they share the lamps' material) */
  private refLamps: THREE.MeshBasicMaterial | null = null;
  /** (mv7) the reflection's window glow (MeshBasic copies of the emissive maps) */
  private refGlow: THREE.MeshBasicMaterial[] = [];
  readonly stars: THREE.Points;

  constructor(cin: Cinema) {
    const L = SHIP.length / 2;
    const g = this.body;
    // ---- the hull
    g.add(new THREE.Mesh(hullGeometry(), mat(cin, TONES.hull, { roughness: 0.38, side: THREE.DoubleSide })));
    // the white band along the top of the hull (the shelter deck's plating)
    {
      const band = hullGeometry();
      const p = band.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y > SHIP.hullTop - 0.1) continue;
        p.setY(i, Math.max(y, SHIP.hullTop - 2.4 + sheer(p.getX(i))));
        p.setZ(i, p.getZ(i) * 1.004);
      }
      band.computeVertexNormals();
      g.add(new THREE.Mesh(band, mat(cin, 0.72, { roughness: 0.5, side: THREE.DoubleSide })));
    }
    // (mv7 w13) the boot-topping: the same hull, clamped to below BOOT.top and a hair outboard, in its own tone
    {
      const boot = hullGeometry();
      const p = boot.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        p.setY(i, Math.min(p.getY(i), BOOT.top));
        p.setZ(i, p.getZ(i) * 1.004);
      }
      boot.computeVertexNormals();
      g.add(new THREE.Mesh(boot, mat(cin, TONES.boot, { roughness: 0.45, side: THREE.DoubleSide })));
    }
    // ---- portholes: three rows down the hull side (both sides), mostly lit
    {
      const geo = new THREE.CircleGeometry(AL_LAMPS ? LAMPS.ports.r : 0.42, 12);
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(GLOW.lamps, GLOW.lamps, GLOW.lamps * 0.97) });
      this.lamps = m;
      const n = 3 * 2 * 88;
      const inst = new THREE.InstancedMesh(geo, m, n);
      const M = new THREE.Matrix4();
      let k = 0;
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 88; i++) {
          const x = -L + 22 + i * 2.6 + (row % 2) * 1.1;
          if (x > L - 18) continue;
          const y = 3.2 + row * 2.5 + sheer(x) * 0.6;
          for (const side of [1, -1]) {
            const on = h1(row * 1000 + i * 7 + side) < (AL_LAMPS ? LAMPS.ports.lit : 0.8);
            const z = side * (halfBeam(x) + 0.05);
            M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side > 0 ? 0 : Math.PI), new THREE.Vector3(on ? 1 : 0.0001, on ? 1 : 0.0001, 1));
            if (AL_LAMPS) {
              // each porthole's own level (a print tone; the light is tone ^ 2.2)
              const v = Math.pow(LAMPS.ports.lo + (1 - LAMPS.ports.lo) * h1(row * 311 + i * 13.7 + side * 5), 2.2);
              inst.setColorAt(k, new THREE.Color(v, v, v));
            }
            inst.setMatrixAt(k++, M);
          }
        }
      inst.count = k;
      g.add(inst);
    }
    // ---- the upper works: B deck, A deck (the promenade), deckhouses on the boat deck, all with lit windows
    const deckHouse = (x0: number, x1: number, y0: number, y1: number, inset: number, rows: number, seed: number) => {
      const len = x1 - x0;
      const hb = Math.min(halfBeam(x0), halfBeam(x1)) - inset;
      const tex = windowsTexture(rows, Math.round(len / 2.2), seed);
      tex.map.repeat.set(1, 1);
      const side = new THREE.MeshStandardMaterial({ color: silver(TONES.upper), map: tex.map, emissive: new THREE.Color(1, 1, 1), emissiveMap: tex.emissive, emissiveIntensity: 1.4, roughness: 0.55, envMap: cin.envMap, envMapIntensity: 0.03 });
      this.emissive.push(side);
      const plain = mat(cin, TONES.upper, { roughness: 0.55 });
      const box = new THREE.BoxGeometry(len, y1 - y0, hb * 2);
      // materials per face: +x, −x, +y, −y, +z, −z
      const m = new THREE.Mesh(box, [plain, plain, mat(cin, TONES.deck), plain, side, side]);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
      g.add(m);
    };
    deckHouse(-100, 88, SHIP.hullTop, SHIP.bDeck, 0.4, 1, 1);
    deckHouse(-94, 78, SHIP.bDeck, SHIP.aDeck, 1.2, 1, 2);
    deckHouse(-90, 72, SHIP.aDeck, SHIP.boatDeck, 1.6, 1, 3);
    // deckhouses on the boat deck (the officers' quarters forward, the gymnasium, the lounge roofs)
    for (const [a, b, w] of [
      [52, 74, 8],
      [-10, 40, 6],
      [-62, -18, 7],
    ] as const) {
      const hgt = 3;
      const tex = windowsTexture(1, Math.round((b - a) / 2.5), a);
      const side = new THREE.MeshStandardMaterial({ color: silver(TONES.upper), map: tex.map, emissive: new THREE.Color(1, 1, 1), emissiveMap: tex.emissive, emissiveIntensity: 1.2, roughness: 0.55, envMap: cin.envMap, envMapIntensity: 0.03 });
      this.emissive.push(side);
      const plain = mat(cin, TONES.upper);
      const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, hgt, w * 2), [plain, plain, mat(cin, TONES.deck), plain, side, side]);
      m.position.set((a + b) / 2, SHIP.boatDeck + hgt / 2, 0);
      g.add(m);
    }
    // the bridge wings across the front of the boat deck
    {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 27), mat(cin, TONES.upper));
      m.position.set(74, SHIP.boatDeck + 1.3, 0);
      g.add(m);
    }
    // ---- four raked funnels with black tops
    const funnelX = [47, 22, -3, -28];
    for (const fx of funnelX) {
      const f = new THREE.Group();
      const hgt = SHIP.funnelTop - SHIP.boatDeck;
      const body = new THREE.CylinderGeometry(3.6, 3.7, hgt, 32, 1, false);
      body.scale(1.25, 1, 1);
      f.add(new THREE.Mesh(body, mat(cin, TONES.funnel, { roughness: 0.5 })));
      const top = new THREE.CylinderGeometry(3.65, 3.65, 4.2, 32, 1, true);
      top.scale(1.25, 1, 1);
      const tm = new THREE.Mesh(top, mat(cin, TONES.funnelTop, { side: THREE.DoubleSide }));
      tm.position.y = hgt / 2 - 2.0;
      f.add(tm);
      // the rim and the funnel's guy wires
      const rim = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.18, 6, 32).rotateX(Math.PI / 2).scale(1.25, 1, 1), mat(cin, 0.08));
      rim.position.y = hgt / 2;
      f.add(rim);
      // the bands: a thin dark band below the black top, and the riveted seam rings down the funnel
      for (const [yy, rr, tn] of [
        [hgt / 2 - 4.6, 0.22, 0.12],
        [hgt / 2 - 9.5, 0.1, 0.4],
        [0, 0.1, 0.4],
        [-hgt / 2 + 3.5, 0.1, 0.4],
      ] as const) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(3.72, rr, 6, 40).rotateX(Math.PI / 2).scale(1.25, 1, 1), mat(cin, tn));
        band.position.y = yy;
        f.add(band);
      }
      // a ladder up the aft side (two rails, rungs)
      const lm = mat(cin, 0.3);
      for (const lz of [-0.32, 0.32]) {
        const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, hgt - 1, 4), lm);
        railL.position.set(-4.75, 0, lz);
        f.add(railL);
      }
      const rung = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.64, 4).rotateX(Math.PI / 2), lm, 18);
      for (let i = 0; i < 18; i++) rung.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-4.75, -hgt / 2 + 1 + (i * (hgt - 2)) / 17, 0));
      f.add(rung);
      // the whistle pipes up the forward side
      for (const pz of [-0.7, 0.7]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, hgt + 1.2, 8), mat(cin, 0.5));
        pipe.position.set(4.65, 0.6, pz);
        f.add(pipe);
      }
      f.position.set(fx, SHIP.boatDeck + hgt / 2, 0);
      f.rotation.z = 0.08;
      g.add(f);
      for (const [dx, dz] of [
        [-9, 8],
        [-9, -8],
        [7, 9],
        [7, -9],
      ]) g.add(wire(new THREE.Vector3(fx - 1.5, SHIP.funnelTop - 4, 0), new THREE.Vector3(fx + dx, SHIP.boatDeck + 0.5, dz), cin));
    }
    // ---- masts, stays, the wireless aerial between them, the crow's nest
    const fore = new THREE.Vector3(96, 60, 0);
    const main = new THREE.Vector3(-92, 56, 0);
    for (const [top, foot] of [
      [fore, new THREE.Vector3(96, SHIP.hullTop + sheer(96), 0)],
      [main, new THREE.Vector3(-92, SHIP.hullTop + sheer(-92), 0)],
    ] as const) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, top.y - foot.y, 10), mat(cin, TONES.mast));
      m.position.copy(top).add(foot).multiplyScalar(0.5);
      g.add(m);
    }
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 12), mat(cin, TONES.mast));
    nest.position.set(96, 34, 0);
    g.add(nest);
    g.add(wire(fore, new THREE.Vector3(L - 1, SHIP.hullTop + sheer(L - 1), 0), cin));
    g.add(wire(main, new THREE.Vector3(-L + 4, SHIP.hullTop + sheer(-L + 4), 0), cin));
    g.add(wire(fore.clone().add(new THREE.Vector3(0, -1, 0)), main.clone().add(new THREE.Vector3(0, -1, 0)), cin));
    g.add(wire(fore.clone().add(new THREE.Vector3(0, -2.5, 0)), main.clone().add(new THREE.Vector3(0, -2.5, 0)), cin));
    for (const s of [1, -1]) {
      g.add(wire(fore, new THREE.Vector3(80, SHIP.hullTop + 1, s * 13), cin));
      g.add(wire(main, new THREE.Vector3(-78, SHIP.hullTop + 1, s * 13), cin));
    }
    // ---- rails: the boat deck's edge, the promenade's (A deck), the forecastle and the poop; stanchions
    {
      const railMat = mat(cin, 0.72, { roughness: 0.4 });
      const runs: [number, number, number, number][] = [
        // x0, x1, deck y, inset from the side
        [-88, 72, SHIP.boatDeck, 0.6],
        [-92, 78, SHIP.aDeck, 1.2],
        [88, L - 4, SHIP.hullTop, 0.3],
        [-L + 3, -100, SHIP.hullTop, 0.3],
      ];
      const stan = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 4);
      const stanMesh = new THREE.InstancedMesh(stan, railMat, 2 * 200);
      let k = 0;
      for (const [x0, x1, yd, inset] of runs)
        for (const side of [1, -1]) {
          // the rail follows the sheer in 8 m segments
          for (let x = x0; x < x1 - 0.01; x += 8) {
            const xa = x;
            const xb = Math.min(x1, x + 8);
            const ya = yd + (yd === SHIP.hullTop ? sheer(xa) : 0) + 1.1;
            const yb = yd + (yd === SHIP.hullTop ? sheer(xb) : 0) + 1.1;
            const a = new THREE.Vector3(xa, ya, side * (halfBeam(xa) - inset));
            const bb = new THREE.Vector3(xb, yb, side * (halfBeam(xb) - inset));
            g.add(wire(a, bb, cin, 0.11, railMat));
          }
          for (let x = x0; x <= x1 && k < 400; x += 3.2) {
            const yy = yd + (yd === SHIP.hullTop ? sheer(x) : 0) + 0.55;
            stanMesh.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(x, yy, side * (halfBeam(x) - inset)));
          }
        }
      stanMesh.count = k;
      g.add(stanMesh);
    }
    // ---- lifeboats on their davits along the boat deck edges
    const boatGeo = lifeboatGeometry(9, 2.7, 1.2);
    const boatMat = mat(cin, TONES.boat, { roughness: 0.45 });
    const davitMat = mat(cin, 0.5);
    const boatXs = [66, 58, 50, 42, -42, -50, -58, -66];
    for (const bx of boatXs)
      for (const s of [1, -1]) {
        const b = new THREE.Mesh(boatGeo, boatMat);
        b.position.set(bx, SHIP.boatDeck + 1.6, s * (SHIP.beam / 2 - 1.4));
        g.add(b);
        if (bx === LOWERING.x && s === 1) {
          // swung out over the side and lowered on its falls: the davit heads reach out over the water, a fall from
          // each down to the boat's ends
          const z = halfBeam(bx) + LOWERING.out;
          b.position.set(bx, SHIP.boatDeck + 1.6 - LOWERING.drop, z);
          // lit by the windows it passes and the lantern its crew carries (`glow`): a pale boat on the black hull
          b.material = new THREE.MeshStandardMaterial({ color: silver(TONES.boat), emissive: silver(TONES.boat), emissiveIntensity: LOWERING.glow, roughness: 0.5 });
          const lan = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), this.lamps);
          lan.position.set(bx + 2.6, b.position.y + 0.9, z);
          g.add(lan);
          for (const dx of [-3.8, 3.8]) {
            const foot = new THREE.Vector3(bx + dx, SHIP.boatDeck + 0.2, SHIP.beam / 2 - 2.4);
            const head = new THREE.Vector3(bx + dx, SHIP.boatDeck + 3.2, z);
            g.add(wire(foot, foot.clone().setY(SHIP.boatDeck + 2.6).lerp(head, 0.5), cin, 0.16, davitMat), wire(foot.clone().setY(SHIP.boatDeck + 2.6).lerp(head, 0.5), head, cin, 0.16, davitMat));
            g.add(wire(head, new THREE.Vector3(bx + dx * 0.9, b.position.y + 0.4, z), cin, LOWERING.fall, davitMat));
          }
          continue;
        }
        for (const dx of [-3.8, 3.8]) {
          const d = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.12, 6, 12, Math.PI / 2), davitMat);
          d.position.set(bx + dx, SHIP.boatDeck + 1.4, s * (SHIP.beam / 2 - 2.4));
          d.rotation.set(0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
          g.add(d);
        }
      }
    // ---- deck lamps: a string along the boat deck rail, the promenade's lights
    {
      const geo = new THREE.SphereGeometry(0.28, 8, 6);
      const n = 2 * 60;
      const inst = new THREE.InstancedMesh(geo, this.lamps, n);
      const M = new THREE.Matrix4();
      let k = 0;
      for (let i = 0; i < 60; i++) {
        const x = -88 + i * 2.75;
        for (const s of [1, -1]) {
          M.makeTranslation(x, SHIP.boatDeck + 2.2, s * (halfBeam(x) - 1.7));
          inst.setMatrixAt(k++, M);
        }
      }
      g.add(inst);
    }
    // the masthead and stern lights
    for (const p of [new THREE.Vector3(96, 47, 0), new THREE.Vector3(-L + 2, SHIP.hullTop + 2, 0), new THREE.Vector3(-92, 50, 0)]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), this.lamps);
      s.position.copy(p);
      g.add(s);
    }
    this.group.add(g);
    // ---- the reflection: the same ship mirrored under the sea's glaze, (mv7) only her lights, stretched into columns
    this.refBody.copy(g, true);
    {
      const hidden = new THREE.MeshBasicMaterial({ visible: false });
      const glowFor = new Map<THREE.Material, THREE.MeshBasicMaterial>();
      for (const m of this.emissive) {
        const b = new THREE.MeshBasicMaterial({ map: m.emissiveMap, color: new THREE.Color().setScalar(GLOW.windows * WATER.gain) });
        glowFor.set(m, b);
        this.refGlow.push(b);
      }
      // (round 6, LAMPS.water.ports) the mirrored portholes and masthead lights, dimmer than the lamps themselves
      if (AL_LAMPS) this.refLamps = new THREE.MeshBasicMaterial({ color: this.lamps.color.clone().multiplyScalar(WATER.ports) });
      const swap = (m: THREE.Material) => (m === this.lamps ? (this.refLamps ?? m) : (glowFor.get(m) ?? hidden));
      this.refBody.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
      });
    }
    this.reflect.scale.y = -WATER.stretch;
    this.reflect.add(this.refBody);
    this.group.add(this.reflect);
    // ---- the sea: a black glaze over the reflection; (mv7) its ripple bands open and close on her light columns,
    //      breaking them into the dashes of light on a gently rippled sea (sized by the angle below the horizon, so
    //      they never thin below a few pixels and the far water doesn't shimmer)
    const seaMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        uTime: { value: 0 }, uTone: { value: silver(TONES.sea).r }, uOpen: { value: REFLECT.open }, uBands: { value: REFLECT.bands }, uAlong: { value: REFLECT.along },
        // (sweep 10, round 3) NIGHT: the far water's glow and her lights' streaks; uInv takes the world into the ship's metres
        uNight: { value: AL_SHIP ? 1 : 0 }, uInv: { value: new THREE.Matrix4() }, uLights: { value: 1 },
        uFar: { value: new THREE.Vector2(silver(NIGHT.seaFar).r, NIGHT.seaFall) },
        uStreak: { value: new THREE.Vector4(silver(NIGHT.streaks.gain).r, silver(WATER.pool).r, WATER.reach, 1 / NIGHT.streaks.every) },
        uLit: { value: new THREE.Vector4(NIGHT.streaks.x[0], NIGHT.streaks.x[1], NIGHT.streaks.side, NIGHT.streaks.breaks) },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uTone; uniform float uOpen; uniform float uBands; uniform float uAlong; varying vec3 vW;
        uniform float uNight, uLights; uniform mat4 uInv; uniform vec2 uFar; uniform vec4 uStreak, uLit;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){
          vec2 d = vW.xz - cameraPosition.xz;
          float dist = max(length(d), 1e-3);
          float below = max(cameraPosition.y - vW.y, 1e-4) / dist;
          vec2 q = vec2(atan(d.x, -d.y) * uAlong, log(below) * uBands + uTime * ${REFLECT.drift.toFixed(3)});
          float n = vn(q) * 0.6 + vn(q * vec2(2.7, 2.2) + 7.1) * 0.4;
          float open = smoothstep(0.5, 0.82, n) * uOpen * exp(-below / ${WATER.fade.toFixed(3)});
          float tone = uTone;
          if (uNight > 0.5) {
            // the far water takes the sky's glow: a horizon
            tone += uFar.x * exp(-below / uFar.y);
            // her lights on the water. In the ship's metres: the lens c, this point p; the sight line from the lens
            // through p meets her lit side at x = hit, so a streak runs from each light's foot straight toward the lens
            vec3 c = (uInv * vec4(cameraPosition, 1.0)).xyz;
            vec3 p = (uInv * vec4(vW, 1.0)).xyz;
            float off = p.z - uLit.z;
            float span = c.z - uLit.z;
            if (off > -1.0 && span > 1.0 && c.z - p.z > 0.5) {
              float k = span / max(c.z - p.z, 0.5);
              float hit = c.x + (p.x - c.x) * k;
              float along = smoothstep(uLit.x - ${WATER.ends[0].toFixed(1)}, uLit.x + ${WATER.ends[1].toFixed(1)}, hit) * (1.0 - smoothstep(uLit.y - ${WATER.ends[1].toFixed(1)}, uLit.y + ${WATER.ends[0].toFixed(1)}, hit));
              // the camera's depression at this point and at her waterline on the same sight line
              float bw = max(c.y, 0.1) / (length(vec2(hit - c.x, span)));
              float bp = max(c.y, 0.1) / max(length(p.xz - c.xz), 1e-3);
              float down = max(bp - bw, 0.0);
              float fall = exp(-down / uStreak.z) * smoothstep(-1.0, 0.5, off);
              float col = vn(vec2(hit * uStreak.w, 3.0)) * 0.6 + vn(vec2(hit * uStreak.w * 2.9, 9.0)) * 0.4;
              ${
                AL_LAMPS
                  ? /* (round 6, LAMPS.water.ripple) wide, thin ripple lines across the columns; a line finer than the pixel fades to its mean */ `
              float ph = log(max(bp, 1e-4)) * ${LAMPS.water.ripple.breaks.toFixed(1)} + uTime * ${NIGHT.streaks.drift.toFixed(3)};
              float brk = vn(vec2(hit * uStreak.w * ${LAMPS.water.ripple.across.toFixed(3)}, ph)) * 0.65 + vn(vec2(hit * uStreak.w * ${(LAMPS.water.ripple.across * 2.3).toFixed(3)} + 5.0, ph * 2.1 + 3.0)) * 0.35;
              float fineK = 1.0 - smoothstep(0.3, 0.7, fwidth(ph));
              float streak = smoothstep(0.25, 0.8, col) * (0.25 + 0.75 * mix(0.5, smoothstep(0.36, 0.64, brk), fineK));`
                  : `
              float brk = vn(vec2(hit * uStreak.w * 0.8, log(max(bp, 1e-4)) * uLit.w + uTime * ${NIGHT.streaks.drift.toFixed(3)}));
              float streak = smoothstep(0.25, 0.8, col) * (0.25 + 0.75 * smoothstep(0.3, 0.68, brk));`
              }
              tone += uLights * along * fall * (uStreak.y + uStreak.x * streak);
            }
          }
          gl_FragColor = vec4(vec3(tone), 1.0 - open);
        }`,
    });
    this.seaMat = seaMat;
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), seaMat);
    this.sea.rotation.x = -Math.PI / 2;
    this.sea.renderOrder = 2;
    this.group.add(this.sea);
    // ---- stars to the horizon (and their dim reflections)
    {
      const n = 2600;
      const p = new Float32Array(n * 3 * 2);
      const c = new Float32Array(n * 3 * 2);
      for (let i = 0; i < n; i++) {
        const az = h1(i * 3.1) * Math.PI * 2;
        const el = Math.pow(h1(i * 7.7 + 1), 1.6) * 1.3 + 0.004;
        const r = 1000;
        const x = Math.cos(el) * Math.cos(az) * r;
        const y = Math.sin(el) * r;
        const z = Math.cos(el) * Math.sin(az) * r;
        const b = 0.25 + 1.6 * Math.pow(h1(i * 13.3 + 2), 6);
        p.set([x, y, z], i * 6);
        p.set([x, -y, z], i * 6 + 3);
        c.set([b, b, b], i * 6);
        c.set([b * 0.25, b * 0.25, b * 0.25], i * 6 + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      this.stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
      this.stars.frustumCulled = false;
      this.group.add(this.stars);
    }
    // ---- the night sky: black overhead, a faint glow along the horizon so her silhouette and the sea's edge read
    {
      const dome = new THREE.SphereGeometry(1040, 48, AL_LAMPS ? LAMPS.sky.rings : 24);
      const col = new Float32Array(dome.getAttribute('position').count * 3);
      const pos = dome.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const el = Math.asin(Math.max(-1, Math.min(1, pos.getY(i) / 1040)));
        const glow = AL_LAMPS ? (1 - LAMPS.sky.tail) * Math.exp(-el * NIGHT.sky.fall) + LAMPS.sky.tail * Math.exp(-el * LAMPS.sky.tailFall) : Math.exp(-el * NIGHT.sky.fall);
        const v = el >= 0 ? (AL_SHIP ? 0.004 + silver(NIGHT.sky.horizon).r * glow : 0.004 + 0.05 * Math.exp(-el * 9)) : 0.004;
        col.set([v, v, v], i * 3);
      }
      dome.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const sky = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
      sky.renderOrder = -10;
      sky.frustumCulled = false;
      this.group.add(sky);
    }
    // ---- the other boats: one already afloat near the camera's side (dark, soft in the foreground), a lantern in its bow;
    //      two more far off on the black water, each a single light
    {
      const boatMat = mat(cin, 0.78, { roughness: 0.5, side: THREE.DoubleSide });
      const near = new THREE.Group();
      const hull = new THREE.Mesh(lifeboatGeometry(9, 2.7, 1.2), boatMat);
      near.add(hull);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 2.8) }));
      lantern.position.set(3.6, 0.7, 0);
      near.add(lantern);
      // the lantern lights its own boat (gunwale, thwarts) and a patch of the water round it
      const ll = new THREE.PointLight(0xffffff, 3.5, 4, 1.4);
      ll.position.set(3.4, 1.4, 0.6);
      near.add(ll);
      const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 6).rotateZ(Math.PI / 2 - 0.25), mat(cin, 0.4));
      oar.position.set(0.5, 0.1, 1.6);
      near.add(oar);
      near.position.set(-50, 1.0, 362);
      near.rotation.y = -0.5;
      if (AL_SHIP) {
        near.position.set(...NIGHT.boat.pos);
        near.rotation.y = NIGHT.boat.yaw;
      }
      this.floes.add(near);
      for (const [x, z] of [
        [70, 150],
        [-120, 120],
      ]) {
        const far = new THREE.Group();
        far.add(new THREE.Mesh(lifeboatGeometry(9, 2.7, 1.2), boatMat));
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.2) }));
        l.position.set(3.4, 0.9, 0);
        far.add(l);
        far.position.set(x, 1.0, z);
        far.rotation.y = 0.8;
        this.floes.add(far);
      }
      this.group.add(this.floes);
    }
  }
  /** the other boats on the water (foreground and far off) */
  readonly floes = new THREE.Group();

  /** pose (pure): list 0..1 (bow down, to port), lights 0..1 (the electric light's flicker as she lists) */
  update(o: { list?: number; lights?: number; t?: number } = {}) {
    const k = o.list ?? 0;
    this.body.rotation.set(-LIST.roll * k, 0, -LIST.pitch * k);
    this.body.position.y = -LIST.sink * k * 0.4;
    this.refBody.rotation.copy(this.body.rotation);
    this.refBody.position.copy(this.body.position);
    const li = o.lights ?? 1;
    for (const m of this.emissive) m.emissiveIntensity = GLOW.windows * li;
    for (const m of this.refGlow) m.color.setScalar(GLOW.windows * WATER.gain * li);
    this.lamps.color.setScalar(GLOW.lamps * li);
    this.refLamps?.color.setScalar(GLOW.lamps * li * WATER.ports);
    this.seaMat.uniforms.uTime.value = o.t ?? 0;
    this.seaMat.uniforms.uLights.value = li;
    this.group.updateWorldMatrix(true, false);
    (this.seaMat.uniforms.uInv.value as THREE.Matrix4).copy(this.group.matrixWorld).invert();
  }
}

/** a thin wire (a tube) between two points */
function wire(a: THREE.Vector3, b: THREE.Vector3, cin: Cinema, r = 0.13, material?: THREE.Material) {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 4), material ?? mat(cin, 0.55));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** a clinker lifeboat's hull (open, double-ended), length L along x, beam B, depth D; origin at the gunwale centre */
export function lifeboatGeometry(L: number, B: number, D: number, seg = 28) {
  const pos: number[] = [];
  const idx: number[] = [];
  const rows = 7;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const x = (u - 0.5) * L;
    const w = Math.pow(Math.sin(Math.PI * u), 0.62) * (B / 2);
    const sheerY = 0.18 * D * Math.pow(2 * Math.abs(u - 0.5), 2.2);
    for (let r = 0; r <= rows; r++) {
      const a = (r / rows) * Math.PI;
      // a U-section, the strakes stepping (clinker) as small steps in the radius
      const step = 1 + 0.025 * ((r % 2) - 0.5);
      const z = Math.cos(a) * w * step;
      const y = -Math.sin(a) * D * Math.pow(Math.sin(Math.PI * u), 0.25) + sheerY;
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < seg; i++)
    for (let r = 0; r < rows; r++) {
      const a = i * (rows + 1) + r;
      const b = (i + 1) * (rows + 1) + r;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
