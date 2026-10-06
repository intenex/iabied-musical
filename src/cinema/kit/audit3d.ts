import * as THREE from 'three';
import { reportOverflow } from './fit.ts';

/**
 * 3D TEXT AUDIT (QA only; the studio runs it after every frame with ?qafit=1,
 * which render/qa-fit.ts passes). The canvas audit in fit.ts can't see 3D type
 * (kit/text3d.ts) printed on a tile, plate, card or sign, so this finds the
 * surface each visible 3D text lies on and checks its inked glyphs stay on it:
 *
 *   1. a ray from the text's centre, straight down its back, finds the plate:
 *      the first opaque, non-text mesh within half a letter height, facing
 *      the same way as the text (glows, beams and glass don't count);
 *   2. rays from the corners of its ink box, pushed out by MARGIN of the
 *      letter height, must all land on that same plate (same instance).
 *
 * A corner that misses means the words run off (or right up to) the plate's
 * edge: reported as an overflow with the text and the plate's name. Text with
 * nothing behind it (titles in the air, the read-along) isn't bounded and is
 * skipped. Fix: fit3d() from kit/text3d.ts with the plate's inner box.
 */

/** breathing room the ink must keep from the plate's edge, as a fraction of the ink box's height */
const MARGIN = 0.12;
/** how far behind the text the plate may be, in ink heights: printed type lies ON its plate (a floating label in front of a wall isn't bounded by the wall) */
const REACH = 0.5;
/** the plate must face the same way as the text (cosine) */
const FACING = 0.85;

type TextLike = THREE.Mesh & { textRenderInfo?: { visibleBounds?: number[]; blockBounds?: number[] } | null; text?: string; fillOpacity?: number };

const isText = (o: THREE.Object3D): o is TextLike => 'textRenderInfo' in o && typeof (o as TextLike).text === 'string';

function shown(o: THREE.Object3D | null): boolean {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function solid(o: THREE.Object3D) {
  const ms = ([] as THREE.Material[]).concat((o as THREE.Mesh).material ?? []);
  return ms.some((m) => m.visible && !(m.transparent && (m.blending === THREE.AdditiveBlending || !m.depthWrite || m.opacity < 0.9)));
}

const nm = new THREE.Matrix3();
function facing(h: THREE.Intersection, n: THREE.Vector3) {
  if (!h.face) return true;
  const fn = h.face.normal.clone().applyMatrix3(nm.getNormalMatrix(h.object.matrixWorld)).normalize();
  // double-sided planes may face either way
  return Math.abs(fn.dot(n)) >= FACING;
}

const ray = new THREE.Raycaster();
const v = new THREE.Vector3();

export function audit3dText(scene: THREE.Scene) {
  scene.updateMatrixWorld(true);
  const texts: TextLike[] = [];
  const plates: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (isText(o)) texts.push(o);
    else if ((o as THREE.Mesh).isMesh) plates.push(o);
  });
  for (const t of texts) {
    if (!t.text || !t.text.trim() || !shown(t) || t.fillOpacity === 0) continue;
    const b = t.textRenderInfo?.visibleBounds ?? t.textRenderInfo?.blockBounds;
    if (!b) continue;
    const [x0, y0, x1, y1] = b;
    const m = t.matrixWorld;
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m);
    const inkH = new THREE.Vector3(0, y1 - y0, 0).applyMatrix3(new THREE.Matrix3().setFromMatrix4(m)).length();
    if (!(inkH > 0)) continue;
    const reach = inkH * REACH;
    const cast = (lx: number, ly: number, targets: THREE.Object3D[]) => {
      const o = new THREE.Vector3(lx, ly, 0).applyMatrix4(m).addScaledVector(n, inkH * 0.05);
      ray.set(o, v.copy(n).negate());
      ray.far = reach;
      return ray.intersectObjects(targets, false).find((h) => !isText(h.object) && shown(h.object) && solid(h.object) && facing(h, n));
    };
    const c = cast((x0 + x1) / 2, (y0 + y1) / 2, plates);
    if (!c) continue;
    // the margin, in the text's local units
    const mx = (y1 - y0) * MARGIN;
    const corners: [number, number][] = [
      [x0 - mx, y0 - mx],
      [x1 + mx, y0 - mx],
      [x0 - mx, y1 + mx],
      [x1 + mx, y1 + mx],
    ];
    const miss = corners.find(([lx, ly]) => {
      const h = cast(lx, ly, [c.object]);
      return !h || h.instanceId !== c.instanceId;
    });
    if (!miss) continue;
    const name = c.object.name || c.object.parent?.name || (c.object as THREE.Mesh).geometry?.type || 'mesh';
    reportOverflow({
      id: `3d text on ${name}${c.instanceId != null ? `#${c.instanceId}` : ''}`,
      text: t.text.replace(/\n/g, ' / '),
      need: `its ink (+${Math.round(MARGIN * 100)}% margin) runs off the plate at the ${miss[1] > (y0 + y1) / 2 ? 'top' : 'bottom'}-${miss[0] > (x0 + x1) / 2 ? 'right' : 'left'} corner`,
    });
  }
}
