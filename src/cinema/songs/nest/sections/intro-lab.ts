import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { CnWorld } from '../../../heroes/cn-world.ts';
import { groundY } from '../../../heroes/cn-world.ts';
import { FOLD, JAWS, DOVE, profileShot, type Bird, type BirdAction } from '../../../heroes/cn-birds.ts';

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
  if (q.get('cnjaw')) JAWS[(q.get('cnmodel') as 'bird' | 'dove') ?? 'dove'].close = Number(q.get('cnjaw'));
  if (q.get('cnjaw') && !q.get('cnmodel')) JAWS.dove.close = Number(q.get('cnjaw'));
  // ?cndove=key:v1|v2|v3;key2:v  overrides DOVE posture values (look-dev)
  const dv = q.get('cndove');
  if (dv) for (const kv of dv.split(';')) {
    const [k, v] = kv.split(':');
    const nums = v.split('|').map(Number);
    (DOVE as Record<string, unknown>)[k] = nums.length > 1 ? nums : nums[0];
  }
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
  const clipT = q.get('cnclipT') ? Number(q.get('cnclipT')) : undefined;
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
  // with yaw ≈ π (facing -z) the bird on -x has its LEFT (+x local → -x world)… pick the inner side per yaw
  const flip = Math.cos(yaw) < 0;
  const inHim = flip ? 'L' : 'R';
  const inHer = flip ? 'R' : 'L';
  him.pose({ t, pos: solo ? G(0, 0) : G(-sep, 0), yaw, action: act, u, look, clipT, side: act === 'point' ? 'L' : inHim, wing: 1, aim: new THREE.Vector3(-1, 0.6, -0.3) });
  if (!solo) her.pose({ t, pos: G(sep, 0), yaw, action: act, u, look, side: inHer, wing: 1 });
  if (q.get('cnprof')) {
    const cam = profileShot(cin, solo ? [him] : [him, her], { az: Number(q.get('cnprof')) });
    cin.shot(cam.pos, cam.target, cam);
    w.update(cin, { t, sub, grassAt: { x: cam.pos.x * 0.5, z: cam.pos.z * 0.5 }, grassHeight: 0.6, clear: [{ x: 0, z: 0, r: 0.35 }, ...cam.clear], shadowAt: { x: 0, z: 0 }, shadowSize: 1 });
  }
}
