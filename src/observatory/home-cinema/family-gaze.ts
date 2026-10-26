import * as THREE from 'three';
import type { FacePerformance, FamilyPerformanceFrame } from './family-performance-model.ts';

/** Borrowed eye resources remain owned and disposed by the face rig. */
export type FamilyGazeEye = {
  group: THREE.Group;
  globe: THREE.Group;
  sphere: THREE.Mesh;
  gaze: THREE.Texture;
  center: THREE.Vector3;
  radius: number;
  ocularScale: number;
  irisRadius: number;
};
export type FamilyAttention = { partner: number; drawing: number; tablet: number; window: number; hand: number; support: number; head: number };
const clamp = THREE.MathUtils.clamp;
const between = (time: number, start: number, end: number) => { const t = clamp((time - start) / (end - start), 0, 1); return t * t * (3 - 2 * t); };
const pulse = (time: number, a: number, b: number, c: number, d: number) => between(time, a, b) * (1 - between(time, c, d));

export function createFamilyAttention(): FamilyAttention {
  return { partner: 0, drawing: 0, tablet: 0, window: 0, hand: 0, support: 0, head: 0 };
}

/** Attention follows the existing finite actions; the clock never integrates.
 * The same target survives a pause, seek, late click and reconstructed replay. */
export function sampleFamilyAttention(frame: FamilyPerformanceFrame, response: number, child: boolean, out: FamilyAttention) {
  const t = Math.max(0, Number.isFinite(frame.elapsed) ? frame.elapsed : 0);
  const chapter = clamp(Math.trunc(Number.isFinite(frame.chapter) ? frame.chapter : 0), 0, 4);
  response = Math.max(0, Number.isFinite(response) ? response : 0);
  sampleAttention(chapter, t, 0, false, child, out);
  if (chapter !== 3 || !frame.stopRequested || response <= 0) return;
  // Preserve the COMPLETE waiting thought at a late click, including its
  // quiet-phase target. No prior mutable snapshot or frame allocation is used.
  const partner = out.partner, drawing = out.drawing, tablet = out.tablet, window = out.window, hand = out.hand, support = out.support, head = out.head;
  sampleAttention(chapter, t, response, true, child, out);
  const handoff = between(response, 0, child ? .75 : .55);
  out.partner = THREE.MathUtils.lerp(partner, out.partner, handoff);
  out.drawing = THREE.MathUtils.lerp(drawing, out.drawing, handoff);
  out.tablet = THREE.MathUtils.lerp(tablet, out.tablet, handoff);
  out.window = THREE.MathUtils.lerp(window, out.window, handoff);
  out.hand = THREE.MathUtils.lerp(hand, out.hand, handoff);
  out.support = THREE.MathUtils.lerp(support, out.support, handoff);
  out.head = THREE.MathUtils.lerp(head, out.head, handoff);
}

function sampleAttention(chapter: number, t: number, response: number, requested: boolean, child: boolean, out: FamilyAttention) {
  out.partner = 1; out.drawing = 0; out.tablet = 0; out.window = 0; out.hand = 0; out.support = 0; out.head = 0;
  if (chapter === 0) {
    const firstLook = between(t, child ? 1.65 : 2.00, child ? 1.88 : 2.20);
    const paper = child ? pulse(t, 6.00, 6.35, 7.35, 7.95) : pulse(t, 5.60, 5.95, 6.65, 7.25);
    out.partner = firstLook * (1 - paper); out.drawing = 1 - out.partner;
    out.head = between(t, child ? 1.90 : 2.20, child ? 2.55 : 2.90) * (1 - paper);
  } else if (chapter === 1) {
    const tablet = pulse(t, child ? .28 : .10, child ? .65 : .45, child ? .94 : .72, child ? 1.22 : 1.00);
    const shared = pulse(t, child ? 4.85 : 5.40, child ? 5.45 : 5.95, child ? 6.15 : 6.75, child ? 7.25 : 8.00);
    const outside = between(t, child ? 1.22 : 1.00, child ? 1.95 : 1.75) * (1 - shared);
    const paper = child ? pulse(t, 9.70, 10.25, 11.15, 12.60) : pulse(t, 9.10, 9.70, 10.75, 12.05);
    out.drawing = paper; out.tablet = tablet * (1 - paper); out.window = outside * (1 - tablet) * (1 - paper);
    out.partner = 1 - out.drawing - out.tablet - out.window;
    out.head = out.partner;
  } else if (chapter === 2) {
    out.window = 1 - between(t, child ? 1.55 : 1.13, child ? 1.82 : 1.38);
    out.hand = child ? pulse(t, 1.82, 2.10, 2.24, 2.92) * (1 - out.window) : 0;
    out.support = child ? between(t, 3.52, 4.78) * (1 - pulse(t, 6.10, 6.30, 7.95, 8.75)) : 0;
    out.partner = 1 - out.window - out.hand - out.support;
  } else if (chapter === 3) {
    const tablet = between(t, child ? .42 : .12, child ? .70 : .34);
    const waitingOutside = pulse(t, 6.15, 6.75, 7.40, 8.95) + pulse(t, 9.90, 10.60, 11.55, 12.95);
    out.window = waitingOutside; out.tablet = tablet * (1 - waitingOutside); out.partner = 1 - out.tablet - out.window;
    if (child) { out.support = out.partner; out.partner = 0; }
    if (requested) {
      const outside = pulse(response, child ? .75 : .12, child ? .99 : .30, child ? 1.40 : .98, child ? 1.85 : 1.64);
      const received = between(response, child ? 1.00 : 1.40, child ? 1.64 : 2.36);
      const responseTablet = tablet * (1 - Math.max(outside, received));
      out.tablet = responseTablet;
      out.window = outside;
      out.partner = 1 - out.tablet - out.window;
      out.support = child ? out.partner * between(response, 2.70, 3.64) * (1 - pulse(response, 4.40, 4.65, 6.25, 7.05)) : 0;
      out.partner -= out.support;
    }
  }
  // Retained later thoughts use the same actual paper/outside target rather
  // than adding a repeating eye tremor to the actor's held emotion.
  const quietStart = requested ? 14 : 17;
  const quietTime = requested ? response : t;
  if (quietTime > quietStart) {
    let local = (quietTime - quietStart) % 62.2, thought = 0;
    while (local >= (thought === 0 ? 13.7 : thought === 1 ? 16.2 : thought === 2 ? 14.9 : 17.4)) {
      local -= thought === 0 ? 13.7 : thought === 1 ? 16.2 : thought === 2 ? 14.9 : 17.4; thought++;
    }
    const delay = child === (thought % 2 !== 0) ? 0 : .72;
    const look = pulse(local, .68 + delay, 1.53 + delay, 3.03 + delay, 4.88 + delay);
    if (chapter < 2 && (thought === 0 || thought === 3)) {
      out.drawing = look; out.partner = chapter === 0 ? 1 - look : 0; out.tablet = 0; out.window = chapter === 1 ? 1 - look : 0; out.head = chapter === 0 ? 1 - look : 0;
    } else if (chapter >= 2 && thought === 2) {
      out.partner *= 1 - look; out.drawing *= 1 - look; out.tablet *= 1 - look; out.hand *= 1 - look; out.support *= 1 - look;
      out.window = THREE.MathUtils.lerp(out.window, 1, look);
    }
  }
}

/** A full globe rotates about its fitted center, so the skin aperture keeps
 * the same spherical receiving surface. No iris mesh or texture is added. */
export function createFamilyGaze(face: THREE.Group, eyes: readonly FamilyGazeEye[], aperture: { eyeWidth: number; eyeY: number; top: number; bottom: number }) {
  const inverse = new THREE.Matrix4(), target = new THREE.Vector3(), direction = new THREE.Vector3();
  const midpoint = new THREE.Vector3(), forward = new THREE.Vector3(0, 0, 1);
  const states = eyes.map(eye => {
    const offset = eye.center.clone().sub(eye.group.position);
    const normal = new THREE.Vector3(-offset.x, -offset.y, Math.sqrt(Math.max(0, eye.radius * eye.radius - offset.x * offset.x - offset.y * offset.y))).normalize();
    midpoint.addScaledVector(normal, eye.radius / eyes.length).addScaledVector(eye.center, 1 / eyes.length);
    eye.globe.position.copy(offset); eye.sphere.position.copy(offset).multiplyScalar(-1);
    return { eye, normal, rotation: new THREE.Quaternion(), correction: new THREE.Quaternion(), iris: new THREE.Vector3(), surface: new THREE.Vector3(), desired: new THREE.Vector3(), actual: new THREE.Vector3(), residual: 0 };
  });
  return {
    states,
    point(out: THREE.Vector3) { return out.copy(midpoint).applyMatrix4(face.matrixWorld); },
    deviation(worldTarget: THREE.Vector3, out: THREE.Vector3) {
      target.copy(worldTarget).applyMatrix4(inverse.copy(face.matrixWorld).invert()).sub(midpoint);
      return out.set(-Math.atan2(target.y, Math.hypot(target.x, target.z)), Math.atan2(target.x, target.z), 0);
    },
    look(worldTarget: THREE.Vector3, pose: FacePerformance) {
      inverse.copy(face.matrixWorld).invert(); target.copy(worldTarget).applyMatrix4(inverse);
      for (const state of states) {
        const { eye } = state;
        direction.copy(target).sub(eye.center);
        if (direction.lengthSq() < 1e-12) direction.copy(state.normal);
        direction.normalize(); state.desired.copy(direction);
        // The centered painted iris defines face-forward visual attention.
        // Its radial normal differs because the stylized orbital sphere was
        // fitted medial/below the opening. Preserve that authored calibration;
        // aiming its raw surface normal would cross the eyes even at rest.
        state.rotation.setFromUnitVectors(forward, direction);
        state.surface.copy(state.normal).applyQuaternion(state.rotation);
        state.iris.copy(state.surface).multiplyScalar(eye.radius).add(eye.center);
        // Keep the pupil inside the open almond. At an unreachable target the
        // eye honestly reaches its limit; head/contact choreography is not
        // silently replaced to make the numerical target residual disappear.
        const halfWidth = aperture.eyeWidth * .80;
        const cheek = pose.cheekRaise * .006;
        const lower = Math.max(.004, (aperture.bottom * pose.lids - cheek * .35) * .85);
        const upper = Math.max(.006, (aperture.top * pose.lids - cheek) * .85);
        let x = state.iris.x - eye.group.position.x;
        let y = state.iris.y - aperture.eyeY;
        const height = y < 0 ? lower : upper;
        const ellipse = Math.hypot(x / halfWidth, y / height);
        if (ellipse > 1) { x /= ellipse; y /= ellipse; }
        if (ellipse > 1 || state.iris.z <= eye.center.z) {
          state.iris.set(eye.group.position.x + x, aperture.eyeY + y, 0);
          const dx = state.iris.x - eye.center.x, dy = state.iris.y - eye.center.y;
          state.iris.z = eye.center.z + Math.sqrt(Math.max(0, eye.radius * eye.radius - dx * dx - dy * dy));
          state.actual.copy(state.iris).sub(eye.center).normalize();
          // Correct the ideal rotation in its current radial frame. This
          // correction becomes identity at the aperture boundary, preserving
          // torsion as well as pupil position when the limit engages.
          state.correction.setFromUnitVectors(state.surface, state.actual);
          state.rotation.premultiply(state.correction);
        }
        state.actual.copy(forward).applyQuaternion(state.rotation);
        state.residual = Math.acos(clamp(state.actual.dot(state.desired), -1, 1));
        eye.globe.quaternion.copy(state.rotation);
        // rig.pose still serves direct authored-pose callers. The physical
        // controller owns these eyes after that call and cancels its UV slide.
        eye.gaze.offset.set(0, 0); eye.gaze.updateMatrix();
      }
    },
  };
}
