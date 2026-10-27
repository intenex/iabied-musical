import * as THREE from 'three';

type LightingFrame = { chapter: number; elapsed: number };
export type HomeLightingCue = {
  intrusion: number;
  tabletRadiance: number;
  screenEmission: number;
  portraitReturn: number;
};

const ease = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

/** One finite source change leads the already-authored recognition and reach.
 * It never pulses on a timer or replays when a settled chapter is resumed.
 */
export function homeLightingCue({ chapter, elapsed }: LightingFrame): HomeLightingCue {
  const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const recognition = chapter === 2 ? ease(time / .42) : chapter === 3 ? 1 : 0;
  // The screen first attracts attention, then gives the held faces priority.
  const firstNotice = chapter === 2 ? recognition * (1 - ease((time - 1.15) / 1.65)) : 0;
  return {
    intrusion: recognition,
    tabletRadiance: recognition * 4.8 + firstNotice * 7.2,
    screenEmission: recognition * .42 + firstNotice * .24,
    // The return opens the turned oral plane without competing with the key.
    // Its quieter concern level leaves broad cheek and nasal half-tones.
    portraitReturn: chapter === 4 ? .045 : 9 - recognition * 3.5,
  };
}

/** The rectangle is the actual glass's size and follows its world transform.
 * Keep the light at scene level, including while dark: hiding it with the
 * tablet would change the area-light shader count at the intrusion cut.
 * Its upward normal, not a camera-facing wash, sends cool light toward the
 * nearest lower face and the hand as it approaches the screen. No shadow map.
 */
export function createHomeTabletLight(family: THREE.Object3D) {
  const glass = family.getObjectByName('Recessed tablet glass');
  if (!(glass instanceof THREE.Mesh) || !(glass.material instanceof THREE.MeshStandardMaterial)) {
    throw new Error('The home tablet light requires its physical glass surface');
  }
  const surface: THREE.Mesh = glass;
  const material = glass.material;
  material.emissive.set('#8bb6d5');
  material.emissiveIntensity = 0;
  const light = new THREE.RectAreaLight('#afd6f2', 0, .537, .325);
  light.name = 'Tablet glass · local cool source';
  const faceUp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const scale = new THREE.Vector3();

  function update(cue: HomeLightingCue) {
    surface.updateWorldMatrix(true, false);
    // Glass top is local y=.003; this leaves a submillimetre emitter offset.
    light.position.set(0, .0035, 0).applyMatrix4(surface.matrixWorld);
    surface.getWorldQuaternion(light.quaternion); light.quaternion.multiply(faceUp);
    surface.getWorldScale(scale);
    light.width = .537 * Math.abs(scale.x); light.height = .325 * Math.abs(scale.z);
    light.intensity = cue.tabletRadiance;
    material.emissiveIntensity = cue.screenEmission;
  }

  return { light, update };
}
