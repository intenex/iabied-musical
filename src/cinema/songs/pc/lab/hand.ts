// No. 14's HAND LAB: the operator's hand (the film's own: PcHand's skin, shape and sleeve) alone in a neutral studio, for
// look-dev on its anatomy. Driven from a script (page.evaluate(window.__shot, opts)); see EDIT.md › "The hand's look".
//   opts = { pose?: HandPose | name, cam: [x,y,z], tgt: [x,y,z], fov?, sleeve?, w?, h? }  (hand frame: fingers +x,
//   back of the hand +y, thumb −z, metres)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RH_POSES } from '../../../heroes/hand-real.ts';
import type { HandPose } from '../../../heroes/ay-hand.ts';
import { PcHand, POSES } from '../sections/v3-hand.ts';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 960), H = Number(q.get('h') ?? 540);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.setPixelRatio(1);
r.toneMapping = THREE.AgXToneMapping;
r.toneMappingExposure = 1.15;
r.shadowMap.enabled = true;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#3a3d42');
const pm = new THREE.PMREMGenerator(r);
const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env;
scene.environmentIntensity = 0.3;
const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
key.position.set(0.3, 1.0, 0.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
for (const k of ['left', 'bottom'] as const) key.shadow.camera[k] = -0.4;
for (const k of ['right', 'top'] as const) key.shadow.camera[k] = 0.4;
key.shadow.bias = -0.0004;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xc4d8ff, 0.7);
rim.position.set(-0.6, 0.4, -0.8);
scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.8 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.09;
floor.receiveShadow = true;
scene.add(floor);
const cam = new THREE.PerspectiveCamera(28, W / H, 0.01, 10);

const cin = { envMap: env } as unknown as ConstructorParameters<typeof Object>[0];
let hand: PcHand;

function named(n: string): HandPose {
  if (n in RH_POSES) return (RH_POSES as unknown as Record<string, () => HandPose>)[n]();
  return (POSES as unknown as Record<string, HandPose>)[n];
}

(window as any).__shot = async (o: { pose?: HandPose | string; cam: number[]; tgt: number[]; fov?: number; sleeve?: boolean; floor?: number }) => {
  if (!hand) {
    hand = await PcHand.create(cin as never);
    scene.add(hand.group);
  }
  const P = typeof o.pose === 'string' ? named(o.pose) : (o.pose ?? named('rest'));
  hand.pose(P, new THREE.Matrix4(), new THREE.Vector3(-1, 0, 0));
  hand.sleeve.visible = o.sleeve !== false;
  hand.bones[0].children.forEach((c) => (c.visible = o.sleeve !== false));
  floor.position.y = o.floor ?? -0.09;
  cam.fov = o.fov ?? 28;
  cam.position.set(o.cam[0], o.cam[1], o.cam[2]);
  cam.up.set(0, 1, 0);
  if (Math.abs(o.cam[0] - o.tgt[0]) < 1e-3 && Math.abs(o.cam[2] - o.tgt[2]) < 1e-3) cam.up.set(1, 0, 0);
  cam.lookAt(o.tgt[0], o.tgt[1], o.tgt[2]);
  cam.updateProjectionMatrix();
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
};
(window as any).__ready = true;
