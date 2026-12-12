import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { earth, MAP_W, MAP_H } from '../../../heroes/planet.ts';
import { fitText, drawFitted, fitWidth } from '../../../kit/fit.ts';
import { BR_ROUTES } from '../copy.ts';
import { seg, hash, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';

/**
 * THE IN-FLIGHT MAGAZINE'S ROUTE MAP (builder D; br's ROUTES shot): a printed
 * magazine spread lying open under a cabin reading light. The medium is real
 * offset print: an off-white coated paper with fibre, flat tints laid as
 * halftone dot screens at their own screen angles (cyan ocean, warm-grey land),
 * a fine keyline coast, route arcs as hairline spot-ink, the magazine's own
 * furniture (masthead, a deadpan headline, a standfirst, a legend, the folio
 * and the fine print), the gutter's shade and two staples. The SPREAD is an
 * overprint of the magazine's red spot ink running along the routes: from one
 * airport (the hub) to every direct destination, then to every connection.
 *
 *   const map = new RouteMap(cin)      in setup (builds the base print once, ~0.3 s)
 *   map.group                          add to your group (world units: the spread is SPREAD.w × SPREAD.h, lying in
 *                                      the XZ plane, print up (+y), the top of the page toward -z)
 *   map.prepare(t, { direct, connect })   per frame: draws the overprint (0..1 progress of each wave) and uploads
 *   map.update(t)                      per sub-frame: the reading light
 *   map.world(lon, lat)                the world point on the page above a map position (for cameras)
 *   map.hubWorld()                     the hub's world point
 *   SPREAD                             sizes
 * Words: copy.ts BR_ROUTES.
 */

export const SPREAD = { w: 4.2, h: 2.7, px: 3072 };

/** THE READING LIGHT (sweep 10 round 6; `?mnatlas=0` on the URL shows the old one, with the shot's old exposure in
 *  br.ts). The magazine is read at night: a warm cone from above and off to one side, its pool on the hub and a soft
 *  falloff to the page's edges (`angle` is the cone's half angle in radians, `penumbra` 1 = the falloff starts at the
 *  pool's centre), so the macro has a lit side and a shaded side and the whole spread sits in a pool. The old cone
 *  (0.55, penumbra 0.65) lit the whole spread evenly: a cream frame at 169 of 255 between night shots at 20, the
 *  brightest four seconds of the film. `power` is the lamp, `fill` the cool bounce from the room */
const ATLAS_OLD = typeof location !== 'undefined' && location.search.includes('mnatlas=0');
/** sweep 10 round 8 (critic 8's weakest cut): the lamp lower and the shot's exposure down, so the first frames after
 *  the cut from the night phone sit near the orb shots' level, and the read-along's pale ground there at `ATLAS_SCRIM`
 *  of its strength (the kit's `scrim`), so it no longer shows as a smudge on the shaded page. `?mnatlas2=0` shows round
 *  6's lamp */
const ATLAS2_OLD = typeof location !== 'undefined' && location.search.includes('mnatlas2=0');
export const ATLAS_DIM = ATLAS2_OLD ? { power: 50, exposure: 0.9 } : { power: 30, exposure: 0.74 };
export const ATLAS_SCRIM = ATLAS2_OLD ? undefined : 0.35;
export const READING_LIGHT = ATLAS_OLD
  ? { color: 0xffe2b8, power: 60, angle: 0.55, penumbra: 0.65, pos: [-1.6, 6.0, -1.2] as [number, number, number], aim: [0.2, 0, 0.2] as [number, number, number], fill: 1.2, exposure: 1.05 }
  : { color: 0xffe2b8, power: ATLAS_DIM.power, angle: 0.36, penumbra: 1.0, pos: [-1.6, 6.0, -1.2] as [number, number, number], aim: [0.2, 0, 0.75] as [number, number, number], fill: 1.2, exposure: ATLAS_DIM.exposure };

const PX_W = SPREAD.px;
const PX_H = Math.round((SPREAD.px * SPREAD.h) / SPREAD.w);
/** the map's frame on the spread (px): full bleed across, a band of latitude */
const MAP = { x0: 0, x1: PX_W, y0: PX_H * 0.27, y1: PX_H * 0.85, lonC: -110, lat0: 76, lat1: -56 };

/** the airline's network: the hub, its direct destinations, and the connections (lon, lat, label or '') */
const HUB = { lon: -122.4, lat: 37.6 };
/** `dy`: its label's nudge down from the usual spot above its dot (px; to clear a neighbour) */
type Ap = { lon: number; lat: number; name: string; dy?: number };
const DIRECT: Ap[] = [
  { lon: 139.8, lat: 35.6, name: 'TOKYO' },
  { lon: 126.4, lat: 37.5, name: 'SEOUL' },
  { lon: 113.9, lat: 22.3, name: 'HONG KONG' },
  { lon: 104.0, lat: 1.4, name: 'SINGAPORE' },
  { lon: 151.2, lat: -33.9, name: 'SYDNEY' },
  { lon: 174.8, lat: -37.0, name: 'AUCKLAND' },
  { lon: -157.9, lat: 21.3, name: 'HONOLULU', dy: 46 },
  { lon: -123.2, lat: 49.2, name: '' },
  { lon: -99.1, lat: 19.4, name: 'MEXICO CITY' },
  { lon: -73.8, lat: 40.6, name: 'NEW YORK' },
  { lon: -87.9, lat: 42.0, name: '' },
  { lon: -0.45, lat: 51.5, name: 'LONDON' },
  { lon: 8.6, lat: 50.0, name: '' },
  { lon: 55.4, lat: 25.3, name: 'DUBAI' },
  { lon: 77.1, lat: 28.6, name: 'DELHI' },
  { lon: -46.5, lat: -23.4, name: 'SÃO PAULO' },
  { lon: -74.1, lat: 4.7, name: '' },
];
const CONNECT: Ap[] = [
  { lon: 2.5, lat: 49.0, name: '' },
  { lon: -3.6, lat: 40.5, name: '' },
  { lon: 12.3, lat: 41.8, name: '' },
  { lon: 28.8, lat: 41.3, name: '' },
  { lon: 31.4, lat: 30.1, name: 'CAIRO' },
  { lon: 3.3, lat: 6.6, name: 'LAGOS' },
  { lon: 36.9, lat: -1.3, name: 'NAIROBI' },
  { lon: 28.2, lat: -26.1, name: 'JOHANNESBURG' },
  { lon: 38.8, lat: 9.0, name: '' },
  { lon: -7.6, lat: 33.4, name: '' },
  { lon: -0.2, lat: 5.6, name: '' },
  { lon: 46.7, lat: 25.0, name: '' },
  { lon: 72.9, lat: 19.1, name: '' },
  { lon: 67.2, lat: 24.9, name: '' },
  { lon: 90.4, lat: 23.8, name: '' },
  { lon: 100.7, lat: 13.7, name: 'BANGKOK' },
  { lon: 116.6, lat: 40.1, name: '' },
  { lon: 121.8, lat: 31.1, name: '' },
  { lon: 121.0, lat: 14.5, name: '' },
  { lon: 106.7, lat: -6.1, name: 'JAKARTA' },
  { lon: 116.0, lat: -31.9, name: '' },
  { lon: -77.1, lat: -12.0, name: 'LIMA' },
  { lon: -58.5, lat: -34.8, name: 'BUENOS AIRES' },
  { lon: -70.8, lat: -33.4, name: '' },
  { lon: -80.3, lat: 25.8, name: '' },
  { lon: -79.6, lat: 43.7, name: '' },
  { lon: -150.0, lat: 61.2, name: '' },
  { lon: -22.6, lat: 64.0, name: '' },
  { lon: 18.6, lat: -33.9, name: '' },
  { lon: 144.8, lat: -37.7, name: '' },
  { lon: -66.0, lat: 18.4, name: '' },
  { lon: 47.5, lat: -18.8, name: '' },
];

/** a map position → page px */
function toPx(lon: number, lat: number) {
  let d = lon - MAP.lonC;
  d = ((((d + 180) % 360) + 360) % 360) - 180;
  const x = MAP.x0 + ((d + 180) / 360) * (MAP.x1 - MAP.x0);
  const y = MAP.y0 + ((MAP.lat0 - lat) / (MAP.lat0 - MAP.lat1)) * (MAP.y1 - MAP.y0);
  return { x, y };
}

/** a route as a bowed curve on the flat map (quadratic: control point raised toward the pole) */
function routeCtl(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const nx = -dy / d;
  const ny = dx / d;
  const s = ny < 0 ? 1 : -1;
  return { x: (a.x + b.x) / 2 + nx * d * 0.2 * s, y: (a.y + b.y) / 2 + ny * d * 0.2 * s };
}
function qpt(a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, s: number) {
  const u = 1 - s;
  return { x: u * u * a.x + 2 * u * s * c.x + s * s * b.x, y: u * u * a.y + 2 * u * s * c.y + s * s * b.y };
}
function strokeRoute(g: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, k = 1) {
  const c = routeCtl(a, b);
  g.beginPath();
  const N = 48;
  for (let i = 0; i <= Math.ceil(N * k); i++) {
    const p = qpt(a, c, b, Math.min(k, i / N));
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  }
  g.stroke();
}

interface Route {
  a: { x: number; y: number };
  b: { x: number; y: number };
  /** 0 = direct (from the hub), 1 = connection */
  wave: number;
  /** stagger within its wave 0..1 */
  ord: number;
}

/** a dot screen tile for one ink: coverage 0..1, pitch px, angle deg */
function screenPattern(g: CanvasRenderingContext2D, ink: string, coverage: number, pitch: number, angle: number) {
  const tile = document.createElement('canvas');
  const n = Math.ceil(pitch * 8);
  tile.width = n;
  tile.height = n;
  const t = tile.getContext('2d')!;
  const r = pitch * Math.sqrt(coverage / Math.PI);
  t.fillStyle = ink;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      // a hair of irregularity: ink spread and plate wear
      const jr = r * (0.92 + 0.16 * hash(x * 7.1 + y * 13.3 + angle));
      t.beginPath();
      t.arc((x + 0.5) * pitch, (y + 0.5) * pitch, jr, 0, Math.PI * 2);
      t.fill();
      // wrap the dots that cross the tile's edges
      if (x === 0 || y === 0 || x === 7 || y === 7) {
        for (const [ox, oy] of [[n, 0], [-n, 0], [0, n], [0, -n]]) {
          t.beginPath();
          t.arc((x + 0.5) * pitch + ox, (y + 0.5) * pitch + oy, jr, 0, Math.PI * 2);
          t.fill();
        }
      }
    }
  const p = g.createPattern(tile, 'repeat')!;
  p.setTransform(new DOMMatrix().rotate(angle));
  return p;
}

/** lay a halftone tint of `ink` through `mask` (white where the tint goes) onto g, multiplied like ink on paper */
function halftone(g: CanvasRenderingContext2D, mask: HTMLCanvasElement, ink: string, coverage: number, pitch: number, angle: number, off = [0, 0]) {
  const tmp = document.createElement('canvas');
  tmp.width = PX_W;
  tmp.height = PX_H;
  const t = tmp.getContext('2d')!;
  t.fillStyle = screenPattern(t, ink, coverage, pitch, angle);
  t.fillRect(0, 0, PX_W, PX_H);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(mask, 0, 0);
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.drawImage(tmp, off[0], off[1]);
  g.restore();
}

/** the halo round the airports' names: the paper's colour */
const LABEL_HALO = 'rgba(232,226,208,0.92)';

export class RouteMap {
  readonly group = new THREE.Group();
  readonly page: THREE.Mesh;
  private base: HTMLCanvasElement;
  private out: HTMLCanvasElement;
  /** the airports' names, printed over the routes with a halo of the paper, as a map prints them (the red overprint ran through them) */
  private labels: HTMLCanvasElement;
  private tex: THREE.CanvasTexture;
  private routes: Route[] = [];
  private hubPx: { x: number; y: number };
  private ports: { p: { x: number; y: number }; wave: number; ord: number }[] = [];
  private light: THREE.SpotLight;
  private fill: THREE.PointLight;

  constructor(readonly cin: Cinema) {
    this.labels = document.createElement('canvas');
    this.labels.width = PX_W;
    this.labels.height = PX_H;
    this.base = document.createElement('canvas');
    this.base.width = PX_W;
    this.base.height = PX_H;
    this.out = document.createElement('canvas');
    this.out.width = PX_W;
    this.out.height = PX_H;
    this.hubPx = toPx(HUB.lon, HUB.lat);
    // the network: direct routes from the hub, connections from the nearest direct airport
    const dps = DIRECT.map((a) => toPx(a.lon, a.lat));
    DIRECT.forEach((a, i) => {
      this.routes.push({ a: this.hubPx, b: dps[i], wave: 0, ord: hash(i * 3.3 + 1) });
      this.ports.push({ p: dps[i], wave: 0, ord: this.routes[this.routes.length - 1].ord });
    });
    CONNECT.forEach((a, i) => {
      const p = toPx(a.lon, a.lat);
      let best = 0;
      let bd = 1e9;
      dps.forEach((q, j) => {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      const ord = hash(i * 5.7 + 2);
      this.routes.push({ a: dps[best], b: p, wave: 1, ord });
      this.ports.push({ p, wave: 1, ord });
    });
    this.printBase();
    this.tex = new THREE.CanvasTexture(this.out);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    // the spread lying open: the gutter dips, the pages rise and flatten, the outer edges curl a touch
    const geo = new THREE.PlaneGeometry(SPREAD.w, SPREAD.h, 220, 60);
    geo.rotateX(-Math.PI / 2);
    const pa = geo.getAttribute('position');
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i);
      const ax = Math.abs(x) / (SPREAD.w / 2);
      const y = 0.16 * (1 - Math.exp(-ax / 0.09)) - 0.16 + 0.05 * Math.pow(ax, 5) + 0.012 * Math.sin(pa.getZ(i) * 2.1 + x);
      pa.setY(i, y);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.78, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.025 });
    // coated paper: a faint fibre bump in the normal
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec2 q = vMapUv * vec2(${(PX_W / 3).toFixed(1)}, ${(PX_H / 3).toFixed(1)});
          float n1 = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453);
          float n2 = fract(sin(dot(floor(q * 0.37 + 3.1), vec2(39.3468, 11.135))) * 24634.6345);
          normal = normalize(normal + vec3(n1 - 0.5, n2 - 0.5, 0.0) * 0.035);
        }`,
      );
    };
    this.page = new THREE.Mesh(geo, mat);
    this.group.add(this.page);
    // the table under it (a dark laminate tray), so the page has something to lie on
    const tray = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ color: 0x141218, roughness: 0.55, envMap: cin.envMap, envMapIntensity: 0.02 }));
    tray.rotation.x = -Math.PI / 2;
    tray.position.y = -0.17;
    this.group.add(tray);
    // two staples in the gutter
    const stMat = new THREE.MeshStandardMaterial({ color: 0xb8b8c0, metalness: 1, roughness: 0.3, envMap: cin.envMap, envMapIntensity: 0.6 });
    for (const z of [-0.62, 0.62]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.13), stMat);
      s.position.set(0, -0.157, z);
      this.group.add(s);
    }
    // the reading light: a warm cone from above, off to one side
    const RL = READING_LIGHT;
    this.light = new THREE.SpotLight(RL.color, RL.power, 30, RL.angle, RL.penumbra, 1.6);
    this.light.position.set(...RL.pos);
    this.light.target.position.set(...RL.aim);
    this.group.add(this.light, this.light.target);
    this.fill = new THREE.PointLight(0x8090c0, RL.fill, 20, 2);
    this.fill.position.set(3, 2.5, 4);
    this.group.add(this.fill);
  }

  /** the base print: paper, tints, coast, graticule, routes, labels and the furniture (once) */
  private printBase() {
    const g = this.base.getContext('2d')!;
    // the paper: coated off-white, faint fibre and tone
    g.fillStyle = '#F2EEE5';
    g.fillRect(0, 0, PX_W, PX_H);
    const id = g.getImageData(0, 0, PX_W, PX_H);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (hash(i * 0.00131) - 0.5) * 7;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n * 0.8;
    }
    g.putImageData(id, 0, 0);
    for (let i = 0; i < 1400; i++) {
      g.strokeStyle = `rgba(120,110,95,${0.04 + 0.05 * hash(i * 2.1)})`;
      g.lineWidth = 0.6;
      const x = hash(i * 1.3) * PX_W;
      const y = hash(i * 4.7) * PX_H;
      const a = hash(i * 9.1) * Math.PI * 2;
      const l = 6 + 18 * hash(i * 3.9);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5 - 2, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    // the land mask from the Earth's coast distance field (smooth at any scale)
    const e = earth();
    const land = document.createElement('canvas');
    land.width = PX_W;
    land.height = PX_H;
    const lg = land.getContext('2d')!;
    const L = lg.createImageData(PX_W, PX_H);
    const coast = document.createElement('canvas');
    coast.width = PX_W;
    coast.height = PX_H;
    const cg = coast.getContext('2d')!;
    const C = cg.createImageData(PX_W, PX_H);
    const sea = document.createElement('canvas');
    sea.width = PX_W;
    sea.height = PX_H;
    const sg = sea.getContext('2d')!;
    const S = sg.createImageData(PX_W, PX_H);
    const y0 = Math.floor(MAP.y0);
    const y1 = Math.ceil(MAP.y1);
    for (let y = y0; y < y1; y++) {
      const lat = MAP.lat0 - ((y + 0.5 - MAP.y0) / (MAP.y1 - MAP.y0)) * (MAP.lat0 - MAP.lat1);
      const fy = ((90 - lat) / 180) * MAP_H - 0.5;
      const iy = Math.max(0, Math.min(MAP_H - 2, Math.floor(fy)));
      const ty = fy - iy;
      for (let x = 0; x < PX_W; x++) {
        let lon = MAP.lonC - 180 + ((x + 0.5) / PX_W) * 360;
        lon = ((((lon + 180) % 360) + 360) % 360) - 180;
        const fx = ((lon + 180) / 360) * MAP_W - 0.5;
        const ix = ((Math.floor(fx) % MAP_W) + MAP_W) % MAP_W;
        const ix1 = (ix + 1) % MAP_W;
        const tx = fx - Math.floor(fx);
        const r00 = e.data[(iy * MAP_W + ix) * 4];
        const r10 = e.data[(iy * MAP_W + ix1) * 4];
        const r01 = e.data[((iy + 1) * MAP_W + ix) * 4];
        const r11 = e.data[((iy + 1) * MAP_W + ix1) * 4];
        const r = (r00 * (1 - tx) + r10 * tx) * (1 - ty) + (r01 * (1 - tx) + r11 * tx) * ty;
        const k = (y * PX_W + x) * 4;
        const a = clamp01((r - 127.5) / 2.2 + 0.5);
        L.data[k] = L.data[k + 1] = L.data[k + 2] = 255;
        L.data[k + 3] = a * 255;
        S.data[k] = S.data[k + 1] = S.data[k + 2] = 255;
        S.data[k + 3] = (1 - a) * 255;
        const cl = clamp01(1 - Math.abs(r - 128) / 3.2);
        C.data[k] = 40;
        C.data[k + 1] = 58;
        C.data[k + 2] = 82;
        C.data[k + 3] = cl * 200;
      }
    }
    lg.putImageData(L, 0, 0);
    sg.putImageData(S, 0, 0);
    cg.putImageData(C, 0, 0);
    // the tints, each a dot screen at its own angle (with a hair of misregistration)
    const pitch = 6.5;
    halftone(g, sea, 'rgb(0,160,220)', 0.24, pitch, 15, [0.6, 0]);
    halftone(g, land, 'rgb(250,225,120)', 0.22, pitch, 0);
    halftone(g, land, 'rgb(40,36,34)', 0.1, pitch, 45, [0, 0.5]);
    g.drawImage(coast, 0, 0);
    // the graticule: hairlines every 30°
    g.strokeStyle = 'rgba(30,90,130,0.22)';
    g.lineWidth = 1.2;
    for (let lat = -30; lat <= 60; lat += 30) {
      const p = toPx(MAP.lonC, lat);
      g.beginPath();
      g.moveTo(0, p.y);
      g.lineTo(PX_W, p.y);
      g.stroke();
    }
    for (let k = 0; k < 12; k++) {
      const x = (k / 12) * PX_W;
      g.beginPath();
      g.moveTo(x, MAP.y0);
      g.lineTo(x, MAP.y1);
      g.stroke();
    }
    // the network, printed in the airline's navy hairline
    g.strokeStyle = 'rgba(28,46,98,0.75)';
    g.lineWidth = 2.0;
    g.setLineDash([]);
    for (const r of this.routes) {
      if (r.wave === 1) g.setLineDash([7, 6]);
      else g.setLineDash([]);
      strokeRoute(g, r.a, r.b);
    }
    g.setLineDash([]);
    // airports: small navy rings; the hub bigger
    for (const p of this.ports) {
      g.fillStyle = '#F2EEE5';
      g.strokeStyle = 'rgb(28,46,98)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(p.p.x, p.p.y, 6.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = 'rgb(28,46,98)';
    g.beginPath();
    g.arc(this.hubPx.x, this.hubPx.y, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#F2EEE5';
    g.beginPath();
    g.arc(this.hubPx.x, this.hubPx.y, 6, 0, Math.PI * 2);
    g.fill();
    // labels: the magazine's small caps, on their own layer (prepare() draws it over the routes)
    const lab = this.labels.getContext('2d')!;
    lab.lineJoin = 'round';
    const ink2 = 'rgb(20,34,78)';
    const halo = (text: string, x: number, y: number, w: number) => {
      lab.strokeStyle = LABEL_HALO;
      lab.lineWidth = w;
      lab.strokeText(text, x, y);
      lab.fillStyle = ink2;
      lab.fillText(text, x, y);
    };
    const label = (ap: Ap, i: number) => {
      if (!ap.name) return;
      const p = toPx(ap.lon, ap.lat);
      fitWidth(lab, ap.name, 300, { id: `mini/br/route-label-${i}`, family: 'Inter Tight', weight: 700, maxSize: 23, tracking: 0.08 });
      lab.textAlign = p.x > PX_W - 260 ? 'right' : 'left';
      halo(ap.name, p.x + (p.x > PX_W - 260 ? -22 : 22), p.y - 12 + (ap.dy ?? 0), 7);
      lab.textAlign = 'left';
    };
    DIRECT.forEach(label);
    CONNECT.forEach((a, i) => label(a, i + 100));
    fitWidth(lab, BR_ROUTES.hub, 420, { id: 'mini/br/route-hub', family: 'Inter Tight', weight: 800, maxSize: 34, tracking: 0.08 });
    halo(BR_ROUTES.hub, this.hubPx.x - 318, this.hubPx.y + 52, 9);
    fitWidth(lab, BR_ROUTES.hubCode, 200, { id: 'mini/br/route-hubcode', family: 'Martian Mono', weight: 600, maxSize: 26 });
    halo(BR_ROUTES.hubCode, this.hubPx.x - 318, this.hubPx.y + 86, 8);
    // ---- the furniture
    const ink = 'rgb(24,22,30)';
    // left page: masthead rule, the headline, the standfirst
    g.fillStyle = 'rgb(200,40,50)';
    g.fillRect(PX_W * 0.04, PX_H * 0.045, PX_W * 0.06, 10);
    g.fillStyle = ink;
    fitWidth(g, BR_ROUTES.magazine, PX_W * 0.2, { id: 'mini/br/route-mag', family: 'Inter Tight', weight: 800, maxSize: 34, tracking: 0.3 });
    g.fillText(BR_ROUTES.magazine, PX_W * 0.04, PX_H * 0.09);
    g.fillStyle = 'rgba(24,22,30,0.6)';
    fitWidth(g, BR_ROUTES.issue, PX_W * 0.3, { id: 'mini/br/route-issue', family: 'Inter Tight', weight: 600, maxSize: 20, tracking: 0.12 });
    g.fillText(BR_ROUTES.issue, PX_W * 0.04, PX_H * 0.115);
    g.fillStyle = ink;
    const ht = fitText(g, BR_ROUTES.title, { x: PX_W * 0.04, y: PX_H * 0.12, w: PX_W * 0.4, h: PX_H * 0.11 }, { id: 'mini/br/route-title', family: 'Fraunces', weight: 800, italic: true, maxSize: 190, minSize: 60, align: 'left', maxLines: 1, padding: 0 });
    drawFitted(g, ht);
    g.fillStyle = 'rgb(24,22,30)';
    const st = fitText(g, BR_ROUTES.standfirst, { x: PX_W * 0.53, y: PX_H * 0.12, w: PX_W * 0.42, h: PX_H * 0.1 }, { id: 'mini/br/route-stand', family: 'Fraunces', weight: 420, italic: true, maxSize: 56, minSize: 24, align: 'left', maxLines: 2, padding: 0, lineHeight: 1.15 });
    drawFitted(g, st);
    // the legend, bottom left
    const lx = PX_W * 0.04;
    const ly = PX_H * 0.9;
    g.strokeStyle = 'rgb(28,46,98)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 80, ly);
    g.stroke();
    g.setLineDash([7, 6]);
    g.beginPath();
    g.moveTo(lx + 420, ly);
    g.lineTo(lx + 500, ly);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = ink;
    fitWidth(g, BR_ROUTES.legend, 280, { id: 'mini/br/route-legend', family: 'Inter Tight', weight: 600, maxSize: 26 });
    g.fillText(BR_ROUTES.legend, lx + 100, ly + 9);
    fitWidth(g, BR_ROUTES.legend2, 280, { id: 'mini/br/route-legend2', family: 'Inter Tight', weight: 600, maxSize: 26 });
    g.fillText(BR_ROUTES.legend2, lx + 520, ly + 9);
    g.fillStyle = 'rgba(24,22,30,0.55)';
    fitWidth(g, BR_ROUTES.small, PX_W * 0.4, { id: 'mini/br/route-small', family: 'Inter Tight', weight: 500, maxSize: 18 });
    g.fillText(BR_ROUTES.small, lx, PX_H * 0.94);
    // folios at the outer corners
    g.fillStyle = ink;
    fitWidth(g, BR_ROUTES.folio, 120, { id: 'mini/br/route-folio', family: 'Inter Tight', weight: 700, maxSize: 26 });
    g.fillText(BR_ROUTES.folio, PX_W * 0.04, PX_H * 0.975);
    g.textAlign = 'right';
    g.fillText(String(Number(BR_ROUTES.folio) + 1), PX_W * 0.96, PX_H * 0.975);
    g.textAlign = 'left';
    // the gutter's shade (printed pages darken into the fold)
    const gut = g.createLinearGradient(PX_W * 0.44, 0, PX_W * 0.56, 0);
    gut.addColorStop(0, 'rgba(60,50,40,0)');
    gut.addColorStop(0.5, 'rgba(60,50,40,0.28)');
    gut.addColorStop(1, 'rgba(60,50,40,0)');
    g.fillStyle = gut;
    g.fillRect(PX_W * 0.44, 0, PX_W * 0.12, PX_H);
  }

  /** per frame: the red overprint running along the routes (direct, connect: 0..1 each wave's progress) */
  prepare(t: number, o: { direct: number; connect: number }) {
    const g = this.out.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(this.base, 0, 0);
    g.save();
    g.globalCompositeOperation = 'multiply';
    const red = 'rgb(214,38,44)';
    g.strokeStyle = red;
    g.lineCap = 'round';
    const prog = (r: { wave: number; ord: number }) => {
      const w = r.wave === 0 ? o.direct : o.connect;
      // each route starts within the first 55% of its wave and takes 45%
      return minJerk(seg(w, r.ord * 0.55, r.ord * 0.55 + 0.45));
    };
    for (const r of this.routes) {
      const k = prog(r);
      if (k <= 0) continue;
      g.lineWidth = r.wave === 0 ? 5.5 : 4;
      strokeRoute(g, r.a, r.b, k);
    }
    // each airport the spread reaches: a red ring, freshly struck (a printed bullseye)
    for (const p of this.ports) {
      const k = prog(p);
      if (k < 1) continue;
      g.fillStyle = red;
      g.beginPath();
      g.arc(p.p.x, p.p.y, 11, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = red;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(p.p.x, p.p.y, 20, 0, Math.PI * 2);
      g.stroke();
    }
    if (o.direct > 0) {
      g.fillStyle = red;
      g.beginPath();
      g.arc(this.hubPx.x, this.hubPx.y, 22, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = red;
      for (const rr of [36, 52]) {
        g.beginPath();
        g.arc(this.hubPx.x, this.hubPx.y, rr, 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.restore();
    g.drawImage(this.labels, 0, 0);
    this.tex.needsUpdate = true;
  }

  update(_t: number) {
    // (the light is static; kept as a hook for a flicker or a passing shadow)
  }

  /** the world point on the page above map px (x, y) */
  private pxWorld(x: number, y: number, out = new THREE.Vector3()) {
    const u = x / PX_W - 0.5;
    const v = y / PX_H - 0.5;
    const X = u * SPREAD.w;
    const ax = Math.abs(X) / (SPREAD.w / 2);
    const Y = 0.16 * (1 - Math.exp(-ax / 0.09)) - 0.16 + 0.05 * Math.pow(ax, 5);
    out.set(X, Y, v * SPREAD.h);
    return out.applyMatrix4(this.group.matrixWorld);
  }
  world(lon: number, lat: number, out = new THREE.Vector3()) {
    const p = toPx(lon, lat);
    return this.pxWorld(p.x, p.y, out);
  }
  hubWorld(out = new THREE.Vector3()) {
    return this.pxWorld(this.hubPx.x, this.hubPx.y, out);
  }
  /** a world point at page fractions (u right, v down) */
  pageWorld(u: number, v: number, out = new THREE.Vector3()) {
    return this.pxWorld(u * PX_W, v * PX_H, out);
  }
}
