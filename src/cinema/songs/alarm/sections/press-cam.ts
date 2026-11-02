import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silverMat } from '../../../heroes/al-film.ts';
import type { AlPerson } from '../../../heroes/al-people.ts';
import { contactCheck, boxOf } from '../../../kit/contact.ts';

/**
 * (mv7 w11) THE PRESS PHOTOGRAPHERS' CAMERA (No. 16: v1's two at the basin, the wedding's one): a folding press
 * camera held under the left palm of al-people's 'flash' pose (it grips the camera's handle while the right hand
 * raises the flash pan), its lens and bellows facing where the photographer faces. Before it, the 'flash' left hand
 * gripped nothing, and with only the pan raised the pose read as a salute.
 *
 *   const cam = pressCamera(cin); parent.add(cam);
 *   posePressCamera(cam, person, yaw, raise, parentOffset?)   after person.update(); raise 0..1 = the 'flash' mix
 *   checkPressCamera(label, t, cam, person)                   the qa-contact check (render/qa-contact.ts)
 */
export const PRESS_CAM = {
  /** the body [w, h, d] (m) and the bellows' length */
  size: [0.13, 0.15, 0.1] as [number, number, number],
  bellows: 0.09,
  /** how far below the palm the body's centre hangs: the curled fingers reach ~5.5 cm below the palm, so the body's
   *  top sits under them (qa-contact) and the leather handle (its height) fills the fist */
  below: 0.135,
  handle: 0.06,
  /** how far out from the photographer's side it hangs while his arms rest (so it clears his leg) */
  side: 0.075,
  /** the body's film tone (leather black) */
  tone: 0.12,
};

export function pressCamera(cin: Cinema) {
  const [cw, ch, cd] = PRESS_CAM.size;
  const body = silverMat(cin, PRESS_CAM.tone, { rough: 0.55, env: 0.08 });
  const chrome = silverMat(cin, 0.8, { rough: 0.2, env: 0.5 });
  const cam = new THREE.Group();
  cam.add(new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), body));
  const handle = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.55, PRESS_CAM.handle, 0.014), body);
  handle.position.set(0, ch / 2 + PRESS_CAM.handle / 2, 0);
  cam.add(handle);
  const lensY = -ch * 0.05;
  const bel = new THREE.Mesh(new THREE.CylinderGeometry(ch * 0.3, ch * 0.42, PRESS_CAM.bellows, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2), body);
  bel.position.set(0, lensY, cd / 2 + PRESS_CAM.bellows / 2);
  cam.add(bel);
  const board = new THREE.Mesh(new THREE.BoxGeometry(ch * 0.46, ch * 0.46, 0.012), chrome);
  board.position.set(0, lensY, cd / 2 + PRESS_CAM.bellows + 0.006);
  cam.add(board);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.03, 20).rotateX(Math.PI / 2), body);
  lens.position.set(0, lensY, cd / 2 + PRESS_CAM.bellows + 0.027);
  cam.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.018, 20), silverMat(cin, 0.05, { rough: 0.05, env: 1.0 }));
  glass.position.set(0, lensY, cd / 2 + PRESS_CAM.bellows + 0.0425);
  cam.add(glass);
  const finder = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.04), chrome);
  finder.position.set(cw * 0.3, ch / 2 + 0.013, cd * 0.15);
  cam.add(finder);
  return cam;
}

/** pose the camera under the person's left palm, facing yaw (the person's, in the camera's parent frame: the parent
 *  shares the person's up) */
export function posePressCamera(cam: THREE.Object3D, person: AlPerson, yaw: number, raise: number) {
  const p = person.anchor('handL');
  if (cam.parent) {
    cam.parent.updateWorldMatrix(true, false);
    cam.parent.worldToLocal(p);
  }
  p.y -= PRESS_CAM.below;
  p.addScaledVector(new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), PRESS_CAM.side * (1 - raise));
  cam.position.copy(p);
  cam.rotation.set(0, yaw, 0);
}

/** QA: the left hand holds the camera's handle (may press the body's top a little); the right stays clear of it */
export function checkPressCamera(label: string, t: number, cam: THREE.Object3D, person: AlPerson) {
  const [cw, ch, cd] = PRESS_CAM.size;
  contactCheck(label, t, () => person.spheres().map((q) => ({ c: q.c, r: q.r, part: q.name })), () => [boxOf(cam, { x: cw, y: ch, z: cd }, 'camera')], { allow: [{ box: 'camera', parts: ['L.'], depth: 0.015 }] });
}
