import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { blockFont } from '../../../heroes/blocktype.ts';
import { hash } from '../../../kit/anim.ts';
import { IC } from '../palette.ts';

/**
 * THE DIVE (verse 1, builder B): "Walk into the supermarket". Today's town from
 * the air, where the camera falls out of the clouds onto a candy-coloured
 * supermarket, drops through its skylight and lands at the mouth of builder
 * A's freezer aisle (heroes/ic-aisle.ts), on ch1's first frame.
 *
 * Units: metres, town at the world origin so builder A's Aisle sits at its own
 * origin (the aisle runs from z = 0.3 toward -z, floor y = 0, ceiling 3.4).
 *   const town = await Town.build(env, { sign })   group.add(town.group)
 *   town.update(t, { clouds: 0..1 (cloud layer opacity), sun: 0..1 })
 *   TOWN.skylight     the skylight's centre (the camera drops through here)
 *   town.sunLight     the day sun (off inside the store)
 */

export const TOWN = {
  /** roof top height */
  roofY: 4.9,
  /** the skylight over the aisle mouth (centre, size) */
  skylight: new THREE.Vector3(0.15, 4.9, 0.9),
  skyW: 2.4,
  skyD: 2.2,
  /** the store's footprint */
  x0: -22,
  x1: 22,
  z0: -36,
  z1: 6,
  /** the cloud deck the camera falls through */
  cloudY0: 24,
  cloudY1: 40,
};

/** the lot: the bay rows (y in its texture) and the planted islands between them (world z) */
const TOWN_LOT = { rows: [830, 1000, 1230, 1400, 1630], islands: [38.5, 61.8, 78] };
/** THE LYRIC'S LANE (the store from the air, 28.2-29.2; sweep 10 round 8). The read-along row lies on the lot through
 *  this shot, so the lot keeps one plain drive lane under it, as a real car park has in front of its store: the bay
 *  rows in `dropRows` (indices into TOWN_LOT.rows) are not painted and hold no cars, and the islands in `islands`
 *  (world z) keep only their trees farther than `treeX` m from the middle. The rows left can be slid (`shift`, texture
 *  px per row index; 17 px = 1 m) to seat the lane under the words in both aspects. `&lane=0` shows the old lot. */
export const TOWN_LANE = { dropRows: [1], islands: [38.5], treeX: 20, shift: [0, 0, 0, 0, 0] };
const LANE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('lane') !== '0';
/** the bay rows that are built: [the row's y in the lot's texture, its index in TOWN_LOT.rows (the cars' seed)] */
const lotRows = (): [number, number][] =>
  TOWN_LOT.rows.map((row, r) => [row + (LANE_ON ? TOWN_LANE.shift[r] ?? 0 : 0), r] as [number, number]).filter(([, r]) => !(LANE_ON && TOWN_LANE.dropRows.includes(r)));
/** the roof: HVAC units and the roof glass (x, z), all behind the painted sign */
const TOWN_ROOF = {
  plant: [
    [-17, -26],
    [-13, -30],
    [-17, -32],
    [15, -27],
    [18, -31],
    [12, -32],
  ],
  glass: [
    [-8, -22],
    [0, -22],
    [8, -22],
    [-4, -29],
    [4, -29],
  ],
} as { plant: [number, number][]; glass: [number, number][] };
/** the sign painted on the roof: its width (m) and where it sits (z) */
const TOWN_SIGN = { width: 38, z: -9.5, capH: 6.6 };
/** THE EXTERIOR'S LIGHT (the town from the air, 27.4-29.2; sweep 10 round 3): late afternoon. A low warm sun from the
 *  left, behind the store, so the store, cars, trees and houses throw long soft shadows toward the lens; a cool sky
 *  fill; the storefront and the houses' windows lit; the asphalt worn, with a sheen of sky on it; warm haze with
 *  distance. `&dusk=0` shows the old flat noon. Inside the store (`outside: false`) nothing changes. */
export const TOWN_DUSK = {
  /** the sun: where it stands (m, from the lot), its colour and power (the old: [-78, 62, 46], #FFF0DC, 3.2) */
  sun: { from: [-88, 31, -34] as [number, number, number], color: '#FFD9B4', power: 5.0 },
  /** the fill: the sky's colour from above, the ground's bounce from below, its power (the old: 1.1) */
  fill: { sky: '#B9C9FF', ground: '#D8B8A8', power: 0.76 },
  /** lit glass: the storefront's glow (the old: 0.28), the houses' windows (colour, power, size m) */
  windows: { store: 1.25, color: '#FFD49A', power: 2.1, w: 1.15, h: 1.25 },
  /** the asphalt: its roughness (the old: 0.9), the sheen of sky on it at a glancing view (colour, strength) */
  lot: { rough: 0.5, sheen: '#C8D2FF', sheenK: 0.34 },
  /** warm haze with distance: its colour, how much at most, from and to (m from the lens) */
  haze: { color: '#FFE2D4', amt: 0.3, from: 115, to: 420 },
  /** the roof sign's letters stand this tall (m) and throw their own shadow (the old: 0.075, none) */
  lettersH: 0.55,
};
const DUSK_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('dusk') !== '0';

export class Town {
  readonly group = new THREE.Group();
  readonly sunLight: THREE.DirectionalLight;
  readonly skyLight: THREE.HemisphereLight;
  private sky: THREE.Mesh;
  /** the lot, the road and the pavement: hidden inside the store (the pavement's pale top, 0.14 m up, covered the
   *  aisle's glossy floor in the dive's inside shot, so the floor popped from matte to gloss at ch1's first frame, 31.06) */
  private ground: THREE.Object3D[] = [];
  private clouds: THREE.InstancedMesh;
  private cloudMat: THREE.ShaderMaterial;
  /** TOWN_DUSK's switches: 1 outside, 0 inside the store */
  private duskU = { uDusk: { value: 0 } };
  private frontM!: THREE.MeshStandardMaterial;
  private houseWin: THREE.InstancedMesh | null = null;
  /** haze with distance (and, for the asphalt, the sky's sheen) on one of the board's materials */
  private duskMat<T extends THREE.MeshStandardMaterial>(m: T, sheen = false): T {
    if (!DUSK_ON) return m;
    const hz = TOWN_DUSK.haze;
    const hc = new THREE.Color(hz.color);
    const sc = new THREE.Color(TOWN_DUSK.lot.sheen);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDusk = this.duskU.uDusk;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDusk;')
        .replace(
          '#include <emissivemap_fragment>',
          sheen
            ? `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(${sc.r.toFixed(3)}, ${sc.g.toFixed(3)}, ${sc.b.toFixed(3)}) * uDusk * ${TOWN_DUSK.lot.sheenK.toFixed(3)} * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);`
            : '#include <emissivemap_fragment>',
        )
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${hc.r.toFixed(3)}, ${hc.g.toFixed(3)}, ${hc.b.toFixed(3)}), uDusk * ${hz.amt.toFixed(3)} * smoothstep(${hz.from.toFixed(1)}, ${hz.to.toFixed(1)}, length(vViewPosition)));`,
        );
    };
    return m;
  }
  private constructor() {
    const g = this.group;
    // ---- daylight sky dome
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
        fragmentShader: /* glsl */ `varying vec3 vD; void main(){ float y = vD.y; vec3 c = mix(vec3(0.85, 0.92, 1.0), vec3(0.22, 0.48, 0.95), smoothstep(-0.05, 0.6, y)); c = mix(vec3(0.75, 0.82, 0.86), c, smoothstep(-0.2, 0.0, y)); gl_FragColor = vec4(c * 1.2, 1.0); }`,
      }),
    );
    this.sky.renderOrder = -1;
    g.add(this.sky);
    // ---- the toy town, as a model maker would build it for this one shot: painted board and lacquered blocks in the film's
    // candy colours, a low sun with long soft shadows, seen from the air down a long lens (v1.ts DIVE_TOWN). (Sweep 8: it was a
    // flat-lit grey roof filling the frame, the sign behind vents, cut off in 9:16)
    const candy = [IC.pink, IC.mint, IC.butter, IC.cream, IC.lilac, '#8FB4D8', '#F2B8A0'];
    const shadow = <T extends THREE.Object3D>(o: T, cast = true, receive = true) => {
      o.castShadow = cast;
      o.receiveShadow = receive;
      return o;
    };
    // ---- the board: mown grass, a road round the block
    const grassC = document.createElement('canvas');
    grassC.width = 1024;
    grassC.height = 1024;
    const gc = grassC.getContext('2d')!;
    gc.fillStyle = '#8BBF72';
    gc.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 400; i++) {
      const r = 30 + hash(i * 3.1) * 90;
      const gr = gc.createRadialGradient(0, 0, 0, 0, 0, r);
      const c = hash(i * 7.7) > 0.5 ? '120,178,96' : '160,206,132';
      gr.addColorStop(0, `rgba(${c},0.22)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      gc.save();
      gc.translate(hash(i * 1.3) * 1024, hash(i * 2.7) * 1024);
      gc.fillStyle = gr;
      gc.fillRect(-r, -r, 2 * r, 2 * r);
      gc.restore();
    }
    const grassTex = new THREE.CanvasTexture(grassC);
    grassTex.colorSpace = THREE.SRGBColorSpace;
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(5, 5);
    const grass = shadow(new THREE.Mesh(new THREE.PlaneGeometry(800, 800), this.duskMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }))), false);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.03;
    g.add(grass);
    // ---- the lot: asphalt with painted bays
    const lotC = document.createElement('canvas');
    lotC.width = 2048;
    lotC.height = 2048;
    const lc = lotC.getContext('2d')!;
    lc.fillStyle = '#54565E';
    lc.fillRect(0, 0, 2048, 2048);
    for (let i = 0; i < 40000; i++) {
      lc.fillStyle = `rgba(${hash(i) > 0.5 ? 255 : 0},${hash(i) > 0.5 ? 255 : 0},${hash(i) > 0.5 ? 255 : 0},0.05)`;
      lc.fillRect(hash(i * 1.1) * 2048, hash(i * 2.3) * 2048, 2, 2);
    }
    if (DUSK_ON) {
      // wear: soft darker and paler patches, oil spots in the bays, the lanes rubbed darker by tyres
      for (let i = 0; i < 260; i++) {
        const r = 40 + hash(i * 5.3) * 150;
        const x = hash(i * 1.9 + 4) * 2048;
        const y = hash(i * 3.7 + 9) * 2048;
        const gr = lc.createRadialGradient(x, y, 0, x, y, r);
        const dark = hash(i * 7.1) > 0.45;
        gr.addColorStop(0, dark ? 'rgba(20,20,26,0.16)' : 'rgba(190,190,200,0.10)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        lc.fillStyle = gr;
        lc.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (const [row] of lotRows()) {
        lc.fillStyle = 'rgba(18,18,24,0.10)';
        lc.fillRect(100, row + 122, 1850, 46);
        for (let k = 0; k < 40; k++) {
          if (hash(k * 3.3 + row) < 0.55) continue;
          const x = 143 + k * 46;
          const y = row + 40 + hash(k + row) * 40;
          const r = 5 + hash(k * 2.1 + row) * 8;
          const gr = lc.createRadialGradient(x, y, 0, x, y, r);
          gr.addColorStop(0, 'rgba(10,10,14,0.4)');
          gr.addColorStop(1, 'rgba(10,10,14,0)');
          lc.fillStyle = gr;
          lc.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
      }
    }
    lc.strokeStyle = 'rgba(255,255,255,0.9)';
    lc.lineWidth = 5;
    for (const [row] of lotRows()) {
      for (let k = 0; k < 40; k++) {
        const x = 120 + k * 46;
        lc.beginPath();
        lc.moveTo(x, row);
        lc.lineTo(x, row + 110);
        lc.stroke();
      }
    }
    const lotTex = new THREE.CanvasTexture(lotC);
    lotTex.colorSpace = THREE.SRGBColorSpace;
    lotTex.anisotropy = 8;
    const lot = shadow(new THREE.Mesh(new THREE.PlaneGeometry(120, 120), this.duskMat(new THREE.MeshStandardMaterial({ map: lotTex, roughness: DUSK_ON ? TOWN_DUSK.lot.rough : 0.9 }), true)), false);
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(0, 0, 30);
    g.add(lot);
    // the road along the lot's far side and a pale pavement round the store
    const roadM = this.duskMat(new THREE.MeshStandardMaterial({ color: 0x4b4d55, roughness: DUSK_ON ? TOWN_DUSK.lot.rough + 0.1 : 0.95 }), true);
    const road = shadow(new THREE.Mesh(new THREE.PlaneGeometry(800, 11), roadM), false);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.002, 98);
    g.add(road);
    const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 0.28), new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.8 }), 60);
    const m0 = new THREE.Matrix4();
    const qF = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    for (let i = 0; i < 60; i++) dash.setMatrixAt(i, m0.compose(new THREE.Vector3(-210 + i * 7, 0.01, 98), qF, new THREE.Vector3(1, 1, 1)));
    g.add(dash);
    const paveM = this.duskMat(new THREE.MeshStandardMaterial({ color: new THREE.Color('#EFE6DA'), roughness: 0.9 }));
    const pave = shadow(new THREE.Mesh(new THREE.BoxGeometry(TOWN.x1 - TOWN.x0 + 7, 0.14, TOWN.z1 - TOWN.z0 + 9), paveM), false);
    pave.position.set((TOWN.x0 + TOWN.x1) / 2, 0.07, (TOWN.z0 + TOWN.z1) / 2 + 2);
    g.add(pave);
    // a zebra crossing from the doors out into the lot
    const zebra = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 4.4), new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.7 }), 7);
    for (let i = 0; i < 7; i++) zebra.setMatrixAt(i, m0.compose(new THREE.Vector3(-5.4 + i * 1.8, 0.012, TOWN.z1 + 8.2), qF, new THREE.Vector3(1, 1, 1)));
    g.add(zebra);
    this.ground.push(lot, road, dash, pave, zebra);
    // ---- the cars in the bays: lacquered toys with dark glass, each parked square in its bay
    const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.15, metalness: 0.4 });
    const carBody = new RoundedBoxGeometry(1.9, 0.72, 4.3, 3, 0.32);
    const carCab = new RoundedBoxGeometry(1.62, 0.58, 2.2, 3, 0.26);
    const carM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
    const NCAR = 60;
    const bodies = shadow(new THREE.InstancedMesh(carBody, carM, NCAR), true, false);
    const cabs = shadow(new THREE.InstancedMesh(carCab, glassM, NCAR), true, false);
    let nCar = 0;
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    const qC = new THREE.Quaternion();
    lotRows().forEach(([row, r]) => {
      for (let k = 0; k < 38 && nCar < NCAR; k++) {
        if (hash(r * 31.7 + k * 4.4) < 0.72) continue;
        const x = -60 + 120 * ((120 + k * 46 + 23) / 2048);
        const z = 30 - 60 + 120 * ((row + 55) / 2048);
        if (Math.abs(x) > 42) continue;
        qC.setFromAxisAngle(up, (hash(k * 9.1 + r) - 0.5) * 0.06 + (hash(k * 2.1 + r) > 0.5 ? Math.PI : 0));
        bodies.setMatrixAt(nCar, m0.compose(new THREE.Vector3(x, 0.55, z), qC, new THREE.Vector3(1, 1, 1)));
        cabs.setMatrixAt(nCar, m0.compose(new THREE.Vector3(x, 1.08, z).add(new THREE.Vector3(0, 0, -0.2).applyQuaternion(qC)), qC, new THREE.Vector3(1, 1, 1)));
        bodies.setColorAt(nCar, col.set(candy[Math.floor(hash(k * 5.3 + r * 2.2) * candy.length)]));
        nCar++;
      }
    });
    bodies.count = nCar;
    cabs.count = nCar;
    g.add(bodies, cabs);
    // ---- lollipop trees: round lacquered crowns on sticks, along the lot's islands and edges and through the town
    const treePts: [number, number, number][] = [];
    for (let i = 0; i < 18; i++) treePts.push([-44 + i * 5.2, 90.5, 1 + hash(i) * 0.4]);
    for (const z of [18, 38, 58, 78]) {
      treePts.push([-50, z, 1.1], [50, z, 1.2]);
    }
    TOWN_LOT.islands.forEach((z) => {
      for (const x of [-32, -14, 14, 32]) {
        if (LANE_ON && TOWN_LANE.islands.includes(z) && Math.abs(x) < TOWN_LANE.treeX) continue;
        treePts.push([x, z, 0.8 + hash(x + z) * 0.25]);
      }
    });
    for (let i = 0; i < 90; i++) {
      const a = hash(i * 3.3) * Math.PI * 2;
      const r = 75 + hash(i * 7.1) * 110;
      const x = Math.cos(a) * r;
      const z = 20 + Math.sin(a) * r;
      if (Math.abs(z - 98) < 9) continue;
      if (Math.abs(x) < 56 && z > -44 && z < 92) continue;
      treePts.push([x, z, 0.9 + hash(i * 1.7) * 0.6]);
    }
    const stick = shadow(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.8 }), treePts.length), true, false);
    const crown = shadow(new THREE.InstancedMesh(new THREE.SphereGeometry(1.9, 24, 16), this.duskMat(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 })), treePts.length), true, false);
    const greens = ['#6FBF8F', '#8FD6A8', '#58AD86', '#A8DDA0'];
    treePts.forEach(([x, z, k], i) => {
      stick.setMatrixAt(i, m0.makeScale(k, k, k).setPosition(x, 1.3 * k, z));
      crown.setMatrixAt(i, m0.makeScale(k, k * 1.05, k).setPosition(x, 3.7 * k, z));
      crown.setColorAt(i, col.set(greens[i % greens.length]));
    });
    g.add(stick, crown);
    // ---- the town: pastel houses with pitched roofs beyond the road and behind the store
    const houses: [number, number, number][] = [];
    for (let i = 0; i < 26; i++) houses.push([-130 + i * 10.4, 112 + hash(i * 1.9) * 3, i]);
    for (let i = 0; i < 26; i++) houses.push([-130 + i * 10.4, -62 - hash(i * 2.9) * 3, i + 30]);
    for (let i = 0; i < 12; i++) {
      houses.push([-72 - hash(i) * 3, -40 + i * 11, i + 60], [72 + hash(i + 40) * 3, -40 + i * 11, i + 80]);
    }
    const hBody = new THREE.BoxGeometry(6.6, 3.2, 5.6);
    const hRoof = new THREE.ConeGeometry(5.4, 2.6, 4, 1);
    hRoof.rotateY(Math.PI / 4);
    hRoof.scale(1.0, 1, 0.82);
    const bodyM = this.duskMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
    const roofH = this.duskMat(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, clearcoat: 0.5 }));
    const hb = shadow(new THREE.InstancedMesh(hBody, bodyM, houses.length), true, false);
    const hr = shadow(new THREE.InstancedMesh(hRoof, roofH, houses.length), true, false);
    houses.forEach(([x, z, k], i) => {
      hb.setMatrixAt(i, m0.makeTranslation(x, 1.6, z));
      hr.setMatrixAt(i, m0.makeTranslation(x, 4.5, z));
      hb.setColorAt(i, col.set(candy[k % candy.length]).lerp(new THREE.Color('#FFFFFF'), 0.35));
      hr.setColorAt(i, col.set(candy[(k * 3 + 2) % candy.length]).multiplyScalar(0.82));
    });
    g.add(hb, hr);
    if (DUSK_ON) {
      // lit windows: two on each house's face toward the lens (+z)
      const wd = TOWN_DUSK.windows;
      const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(wd.w, wd.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(wd.color).multiplyScalar(wd.power) }), houses.length * 2);
      houses.forEach(([x, z], i) => {
        win.setMatrixAt(i * 2, m0.makeTranslation(x - 1.55, 1.75, z + 2.82));
        win.setMatrixAt(i * 2 + 1, m0.makeTranslation(x + 1.55, 1.75, z + 2.82));
      });
      win.visible = false;
      this.houseWin = win;
      g.add(win);
    }
    // ---- the store: a big candy box (cream walls, a pink band, a mint awning), a flat roof
    const S = TOWN;
    const W = S.x1 - S.x0;
    const D = S.z1 - S.z0;
    const wallM = new THREE.MeshStandardMaterial({ color: new THREE.Color(IC.cream), roughness: 0.7 });
    const pinkM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(IC.pinkDeep), roughness: 0.35, clearcoat: 0.7 });
    const mintM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(IC.mint), roughness: 0.35, clearcoat: 0.7 });
    const roofC = document.createElement('canvas');
    roofC.width = 1024;
    roofC.height = 1024;
    const rc = roofC.getContext('2d')!;
    rc.fillStyle = '#F1EAEC';
    rc.fillRect(0, 0, 1024, 1024);
    rc.strokeStyle = 'rgba(120,96,110,0.14)';
    rc.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      rc.beginPath();
      rc.moveTo(i * 64, 0);
      rc.lineTo(i * 64, 1024);
      rc.stroke();
    }
    for (let i = 0; i < 26000; i++) {
      rc.fillStyle = `rgba(90,70,80,${0.02 + hash(i * 3.7) * 0.03})`;
      rc.fillRect(hash(i * 1.7) * 1024, hash(i * 2.9) * 1024, 2, 2);
    }
    const roofTex = new THREE.CanvasTexture(roofC);
    roofTex.colorSpace = THREE.SRGBColorSpace;
    const roofM = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 });
    const wall = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const mesh = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m));
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    const H = S.roofY;
    wall(W, H, 0.3, (S.x0 + S.x1) / 2, H / 2, S.z1, wallM);
    wall(W, H, 0.3, (S.x0 + S.x1) / 2, H / 2, S.z0, wallM);
    wall(0.3, H, D, S.x0, H / 2, (S.z0 + S.z1) / 2, wallM);
    wall(0.3, H, D, S.x1, H / 2, (S.z0 + S.z1) / 2, wallM);
    // the shop front: big lit windows full of shelves either side of the doors, under a striped mint awning
    const shopC = document.createElement('canvas');
    shopC.width = 2048;
    shopC.height = 128;
    const sf = shopC.getContext('2d')!;
    sf.fillStyle = '#2C2F3C';
    sf.fillRect(0, 0, 2048, 128);
    for (let i = 0; i < 16; i++) {
      const x0 = i * 128 + 6;
      sf.fillStyle = '#FFE9C8';
      sf.fillRect(x0, 8, 116, 112);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 9; c++) {
          sf.fillStyle = candy[Math.floor(hash(i * 13 + r * 7 + c) * candy.length)];
          sf.fillRect(x0 + 5 + c * 12, 14 + r * 36, 9, 26);
        }
      }
    }
    const shopT = new THREE.CanvasTexture(shopC);
    shopT.colorSpace = THREE.SRGBColorSpace;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 3, 2.5), new THREE.MeshStandardMaterial({ map: shopT, emissive: 0xffffff, emissiveMap: shopT, emissiveIntensity: 0.28, roughness: 0.25 }));
    this.frontM = front.material;
    front.position.set(0, 1.55, S.z1 + 0.17);
    g.add(front);
    const awC = document.createElement('canvas');
    awC.width = 512;
    awC.height = 64;
    const ac = awC.getContext('2d')!;
    for (let i = 0; i < 16; i++) {
      ac.fillStyle = i % 2 ? IC.cream : IC.mint;
      ac.fillRect(i * 32, 0, 32, 64);
    }
    const awT = new THREE.CanvasTexture(awC);
    awT.colorSpace = THREE.SRGBColorSpace;
    const awn = shadow(new THREE.Mesh(new THREE.BoxGeometry(16, 0.14, 2.8), new THREE.MeshStandardMaterial({ map: awT, roughness: 0.5 })));
    awn.position.set(0, 3.1, S.z1 + 1.35);
    awn.rotation.x = 0.16;
    g.add(awn);
    // glass doors at the front (dark)
    wall(6, 2.6, 0.1, 0, 1.3, S.z1 + 0.2, glassM);
    // a pink parapet with a mint cap round the whole roof, so the roof reads as a lidded box
    for (const [w, d, x, z] of [
      [W + 0.8, 0.5, 0, S.z1 + 0.1],
      [W + 0.8, 0.5, 0, S.z0],
      [0.5, D, S.x0, (S.z0 + S.z1) / 2],
      [0.5, D, S.x1, (S.z0 + S.z1) / 2],
    ] as const) {
      wall(w, 0.95, d, x, H + 0.28, z, pinkM);
      wall(w + 0.16, 0.16, d + 0.16, x, H + 0.82, z, mintM);
    }
    // the roof, in four slabs round the skylight opening
    const sk = S.skylight;
    const rx0 = sk.x - S.skyW / 2;
    const rx1 = sk.x + S.skyW / 2;
    const rz0 = sk.z - S.skyD / 2;
    const rz1 = sk.z + S.skyD / 2;
    const slab = (x0: number, x1: number, z0: number, z1: number) => wall(x1 - x0, 0.25, z1 - z0, (x0 + x1) / 2, H - 0.12, (z0 + z1) / 2, roofM);
    slab(S.x0, S.x1, S.z0, rz0);
    slab(S.x0, S.x1, rz1, S.z1);
    slab(S.x0, rx0, rz0, rz1);
    slab(rx1, S.x1, rz0, rz1);
    // the plant and the roof glass, all behind the painted sign, so nothing stands on its letters
    const hvacM = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.5, metalness: 0.3 });
    const fanM = new THREE.MeshStandardMaterial({ color: 0x40444a, roughness: 0.6 });
    for (const [x, z] of TOWN_ROOF.plant) {
      const b = shadow(new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.15, 1.7, 2, 0.08), hvacM));
      b.position.set(x, H + 0.57, z);
      g.add(b);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), fanM);
      fan.position.set(x, H + 1.17, z);
      g.add(fan);
    }
    const frameM = new THREE.MeshStandardMaterial({ color: 0xf2f2f4, roughness: 0.4, metalness: 0.2 });
    for (const [x, z] of TOWN_ROOF.glass) {
      const pane = shadow(new THREE.Mesh(new THREE.BoxGeometry(S.skyW, 0.12, S.skyD), new THREE.MeshPhysicalMaterial({ color: 0x9fc6e8, roughness: 0.05, metalness: 0.1, clearcoat: 1 })), false);
      pane.position.set(x, H + 0.1, z);
      g.add(pane);
      const fr = shadow(new THREE.Mesh(new THREE.BoxGeometry(S.skyW + 0.4, 0.1, S.skyD + 0.4), frameM), false);
      fr.position.set(x, H + 0.03, z);
      g.add(fr);
    }
    // the one we'd drop through: open (no glass) with a bright frame
    for (const [w, d, x, z] of [
      [S.skyW + 0.3, 0.15, sk.x, rz0],
      [S.skyW + 0.3, 0.15, sk.x, rz1],
      [0.15, S.skyD + 0.3, rx0, sk.z],
      [0.15, S.skyD + 0.3, rx1, sk.z],
    ] as const)
      wall(w, 0.35, d, x, H + 0.1, z, frameM);
    // lights: a low afternoon sun from the left, long soft shadows across the lot and the roof
    this.sunLight = new THREE.DirectionalLight(0xfff0dc, 3.2);
    this.sunLight.position.set(-78, 62, 46);
    this.sunLight.target.position.set(0, 0, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(4096, 4096);
    const sc0 = this.sunLight.shadow.camera;
    sc0.left = -120;
    sc0.right = 120;
    sc0.top = 120;
    sc0.bottom = -120;
    sc0.near = 10;
    sc0.far = 300;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.radius = 4;
    g.add(this.sunLight, this.sunLight.target);
    this.skyLight = new THREE.HemisphereLight(0xcfe2ff, 0x7a8a60, 1.25);
    g.add(this.skyLight);
    // ---- the cloud deck: big soft billboards (fbm puffs), lit from the sun side
    this.cloudMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 1 } },
      vertexShader: /* glsl */ `attribute float aSeed; varying vec2 vUv; varying float vSeed;
        void main(){ vUv = uv; vSeed = aSeed;
          vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          c.xy += position.xy * s;
          gl_Position = projectionMatrix * c; }`,
      fragmentShader: /* glsl */ `uniform float uA; varying vec2 vUv; varying float vSeed;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*n(p); p *= 2.07; a *= 0.5; } return s; }
        void main(){
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float d = fbm(p*3.0 + vSeed*17.0) - r*0.75;
          float a = smoothstep(0.0, 0.35, d) * uA;
          if (a < 0.003) discard;
          float lit = 0.82 + 0.25 * smoothstep(-0.4, 0.4, p.y + fbm(p*5.0 + vSeed)*0.3);
          gl_FragColor = vec4(vec3(1.0, 0.99, 0.97) * lit * 1.25, a);
        }`,
      transparent: true,
      depthWrite: false,
    });
    const NC = 220;
    const cg = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(NC);
    this.clouds = new THREE.InstancedMesh(cg, this.cloudMat, NC);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < NC; i++) {
      const x = (hash(i * 1.9) - 0.5) * 160;
      const z = (hash(i * 3.7) - 0.5) * 160 + 10;
      const y = S.cloudY0 + hash(i * 5.3) * (S.cloudY1 - S.cloudY0);
      const s = 14 + hash(i * 7.7) * 22;
      m4.makeScale(s, s * 0.7, 1).setPosition(x, y, z);
      this.clouds.setMatrixAt(i, m4);
      seeds[i] = hash(i * 9.9);
    }
    cg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.clouds.frustumCulled = false;
    g.add(this.clouds);
  }
  static async build(sign: string) {
    const t = new Town();
    // the store's sign along the front parapet: big 3D letters
    const font = await blockFont({ depth: 0.25, bevel: 0.03 }, '/fonts/static/BigShoulders-900.ttf');
    const { geometry, width } = font.word(sign, { tracking: 0.06, anchor: 0.5 });
    const letters = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(IC.pinkDeep), roughness: 0.4, clearcoat: 0.6 }));
    // painted big on the roof, readable from the air (the camera comes in from the south, +z)
    const fit = Math.min(TOWN_SIGN.capH, TOWN_SIGN.width / width);
    letters.scale.set(fit, fit, DUSK_ON ? TOWN_DUSK.lettersH / 0.25 : 0.3);
    letters.castShadow = DUSK_ON;
    letters.position.set(0, TOWN.roofY + 0.02, TOWN_SIGN.z);
    letters.rotation.x = -Math.PI / 2;
    letters.receiveShadow = true;
    t.group.add(letters);
    // and a pink band with a candy-stripe awning edge along the front
    const stripeC = document.createElement('canvas');
    stripeC.width = 512;
    stripeC.height = 64;
    const sc = stripeC.getContext('2d')!;
    for (let i = 0; i < 16; i++) {
      sc.fillStyle = i % 2 ? IC.cream : IC.pink;
      sc.fillRect(i * 32, 0, 32, 64);
    }
    const stripeT = new THREE.CanvasTexture(stripeC);
    stripeT.colorSpace = THREE.SRGBColorSpace;
    stripeT.wrapS = THREE.RepeatWrapping;
    stripeT.repeat.set(6, 1);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(44, 1.2), new THREE.MeshStandardMaterial({ map: stripeT, roughness: 0.6 }));
    stripe.position.set(0, TOWN.roofY - 1.1, TOWN.z1 + 0.17);
    t.group.add(stripe);
    return t;
  }
  setEnv(env: THREE.Texture, k = 0.6) {
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        m.envMap = env;
        m.envMapIntensity = k;
      }
    });
  }
  update(_t: number, o: { clouds: number; sun: number; outside: boolean }) {
    this.cloudMat.uniforms.uA.value = o.clouds;
    this.clouds.visible = o.clouds > 0.001;
    this.sunLight.intensity = 3.2 * o.sun;
    this.skyLight.intensity = 1.1 * o.sun;
    // TOWN_DUSK: the late-afternoon light, outside only (inside, the old sun and fill as they were)
    const dusk = DUSK_ON && o.outside;
    const D = TOWN_DUSK;
    this.duskU.uDusk.value = dusk ? 1 : 0;
    this.sunLight.position.set(...(dusk ? D.sun.from : ([-78, 62, 46] as [number, number, number])));
    this.sunLight.color.set(dusk ? D.sun.color : 0xfff0dc);
    this.sunLight.shadow.normalBias = dusk ? 0.08 : 0;
    this.skyLight.color.set(dusk ? D.fill.sky : 0xcfe2ff);
    this.skyLight.groundColor.set(dusk ? D.fill.ground : 0x7a8a60);
    if (dusk) {
      this.sunLight.intensity = D.sun.power * o.sun;
      this.skyLight.intensity = D.fill.power * o.sun;
    }
    this.frontM.emissiveIntensity = dusk ? D.windows.store : 0.28;
    if (this.houseWin) this.houseWin.visible = dusk;
    this.sky.visible = o.outside;
    for (const m of this.ground) m.visible = o.outside;
  }
}
