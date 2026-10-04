import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { AlGauge, type GaugeFace } from '../../../heroes/al-gauge.ts';
import { FilmStock } from '../../../heroes/al-film.ts';

/**
 * THE GAUGE LAB (builder B; look-dev only, never in the film): with `?gaugelab=1` in the render URL, ch1 shows
 * every face of al-gauge instead of the parlour, so the six faces can be judged side by side.
 *
 *   npx tsx render/frames.ts --video alarm-3d --q "&gaugelab=1" --at 42.5,43.5,44.5,45.5,46.5,47.5,48.5,49.5,50.5,… --out …
 *
 *   42–43  the six in film mode, in a row (AlGauge.row)         43–44  the six in live mode, in a row
 *   44+k   face k close (film), k = 0..5 (lead, ship, dose, radio, today, parlour)
 *   50+k   face k close (live)
 * The red needles sit on each face's reading, the black hands on its polite word (row.settle at 41.5).
 */
export const GAUGE_LAB = typeof location !== 'undefined' && new URLSearchParams(location.search).has('gaugelab');

const FACES: GaugeFace[] = ['lead', 'ship', 'dose', 'radio', 'today', 'parlour'];
let film: Awaited<ReturnType<typeof AlGauge.row>>;
let live: Awaited<ReturnType<typeof AlGauge.row>>;
let stock: FilmStock;

export async function labSetup(ctx: SectionCtx) {
  const { cin, group } = ctx;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ color: '#6E6A64', roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.05 }));
  wall.position.set(0, 1.5, -0.01);
  group.add(wall);
  film = await AlGauge.row(cin, { mode: 'film', height: 0.5, gap: 0.14, faces: FACES });
  film.group.position.set(0, 0.2, 0);
  live = await AlGauge.row(cin, { mode: 'live', height: 0.5, gap: 0.14, faces: FACES });
  live.group.position.set(0, 1.4, 0);
  group.add(film.group, live.group);
  film.settle(41.5, 0.1);
  live.settle(41.5, 0.1);
  for (const g of [...Object.values(film.gauges), ...Object.values(live.gauges)]) g.tremble('red', 42, 999, 0.004);
  const key = new THREE.SpotLight('#ffffff', 60, 12, 0.7, 0.5, 1.6);
  key.position.set(-1.8, 3.2, 3.2);
  key.target.position.set(0, 1.0, 0);
  group.add(key, key.target, new THREE.HemisphereLight('#ffffff', '#333333', 0.5));
  stock = new FilmStock(group, { seed: 9 });
}

export function labUpdate(ctx: SectionCtx, sub: SubFrame) {
  const cin = ctx.cin;
  const t = sub.t;
  film.update(t);
  live.update(t);
  cin.scene.background = new THREE.Color(0x111111);
  const ft = sub.frameT;
  const isLive = ft >= 43 && ft < 44 ? true : ft >= 50 ? true : false;
  if (ft < 44) {
    const y = isLive ? 1.65 : 0.45;
    cin.shot(new THREE.Vector3(0, y, cin.portrait ? 5.2 : 2.9), new THREE.Vector3(0, y, 0), { fov: 34 });
  } else {
    const k = Math.min(5, Math.floor(ft - (isLive ? 50 : 44)));
    const row = isLive ? live : film;
    const f = FACES[k];
    const g = row.gauges[f];
    const s = g.group.scale.x;
    const c = new THREE.Vector3(row.x[f], (isLive ? 1.4 : 0.2) + 0.25, 0);
    const d = (g.size.h * s) / (2 * Math.tan((17 * Math.PI) / 180)) * (cin.portrait ? 1.25 : 1.1);
    cin.shot(c.clone().add(new THREE.Vector3(0, 0, d)), c, { fov: 34 });
  }
  if (!isLive) stock.look(cin, sub, { tint: 'amber', tintAmt: 0.7 });
}
