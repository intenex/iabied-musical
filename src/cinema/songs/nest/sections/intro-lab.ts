import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { CnWorld } from '../../../heroes/cn-world.ts';
import { groundY } from '../../../heroes/cn-world.ts';
import { FOLD, JAW, type Bird, type BirdAction } from '../../../heroes/cn-birds.ts';

/**
 * LOOK-DEV ONLY (builder A): `?cnlab=<action>` turns the intro into a bird turntable on the crest,
 * for checking the heroes at full size. Never active in a normal render.
 *   cnlab=idle|sit|lie|point|peck|...  cnorbit=<rad>  cndist=<m>  cnh=<m>  cnfov=<deg>  cnyaw=<rad>  cnu=<0..1>
 */
export function labParams(): URLSearchParams | null {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams(location.search);
  return q.get('cnlab') ? q : null;
}

export function labUpdate(cin: Cinema, t: number, sub: { k: number; n: number }, w: CnWorld, him: Bird, her: Bird, q: URLSearchParams) {
  const act = q.get('cnlab') as BirdAction;
  if (q.get('cnjaw')) JAW.close = Number(q.get('cnjaw'));
  const fo = q.get('cnfold');
  if (fo) {
    const v = fo.split(',').map(Number);
    Object.assign(FOLD, { back: v[0], down: v[1], out: v[2], roll: v[3], len: v[4], elbow: v[5] ?? 0 });
  }
  const orbit = Number(q.get('cnorbit') ?? 0.6);
  const dist = Number(q.get('cndist') ?? 0.9);
  const h = Number(q.get('cnh') ?? 0.2);
  const fov = Number(q.get('cnfov') ?? 28);
  const yaw = Number(q.get('cnyaw') ?? 0);
  const u = Number(q.get('cnu') ?? (t % 2) / 2);
  const solo = q.get('cnsolo') === '1';
  const G = (x: number, z: number) => new THREE.Vector3(x, groundY(x, z), z);
  const c = G(0, 0).add(new THREE.Vector3(Number(q.get('cntx') ?? 0), Number(q.get('cnty') ?? 0.1), Number(q.get('cntz') ?? 0)));
  const pos = c.clone().add(new THREE.Vector3(Math.sin(orbit) * dist, h, Math.cos(orbit) * dist));
  cin.shot(pos, c, { fov, focus: dist, aperture: 0.002 });
  w.update(cin, { t, sub, grassAt: { x: 0, z: 0 }, grassHeight: 0.5, clear: [{ x: 0, z: 0, r: 0.5 }], shadowAt: { x: 0, z: 0 }, shadowSize: 1 });
  const sep = act === 'lie' ? 0.11 : 0.2;
  him.group.visible = true;
  her.group.visible = !solo;
  const look = q.get('cnlook') ? new THREE.Vector3(...(q.get('cnlook')!.split(',').map(Number) as [number, number, number])) : null;
  him.pose({ t, pos: solo ? G(0, 0) : G(-sep, 0), yaw, action: act, u, look, side: 'L', wing: act === 'point' ? 1 : 0, aim: new THREE.Vector3(-1, 0.6, -0.3) });
  if (!solo) her.pose({ t, pos: G(sep, 0), yaw, action: act, u, look, side: 'R', wing: 0 });
}
