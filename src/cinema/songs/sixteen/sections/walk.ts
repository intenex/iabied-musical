import * as THREE from 'three';

/**
 * A way through the lab (S1 in v1.ts leaves the three's walk out as bands of light), and the switch for the light on the
 * two shots with people. The people themselves are our own company: show/numbers/sixteen.hpp.
 */

/** the light on the people (outro.ts O2_PEOPLE, v1.ts S1_FALLOFF); `&eng10=0` (or `&look10=0`) shows both shots as they were */
export function engLightOn() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return !(q && (q.get('eng10') === '0' || q.get('look10') === '0'));
}

/** a person's way along a line of points: its corners rounded (a Catmull-Rom through them), a bell of speed at the
 *  start and the stop, the body turning with the path. From `t0` at `speed` m/s; stands at the ends */
export function followPath(points: THREE.Vector3[], t0: number, speed: number, o: { ease?: number } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const total = curve.getLength();
  const ease = o.ease ?? 0.75;
  // distance over time for a trapezoid of speed with soft shoulders: `ease` s up and down
  const dur = total / speed + ease;
  const distAt = (tt: number) => {
    const u = tt - t0;
    if (u <= 0) return 0;
    if (u >= dur) return total;
    // integral of speed × smoothstep(x) over the ramp: speed × ease × (x³ − x⁴/2)
    const ramp = (x: number) => speed * ease * (x * x * x - (x * x * x * x) / 2);
    if (u < ease) return ramp(u / ease);
    if (u > dur - ease) return total - ramp((dur - u) / ease);
    return ramp(1) + speed * (u - ease);
  };
  return Object.assign(
    (tt: number) => {
      const d = distAt(tt);
      const s = Math.min(1, d / total);
      const pos = curve.getPointAt(s);
      const dir = curve.getTangentAt(Math.min(0.999, Math.max(0.001, s)));
      const u = tt - t0;
      const gait = u <= 0 || u >= dur ? 0 : Math.min(1, Math.min(u, dur - u) / ease);
      return { pos, yaw: Math.atan2(dir.x, dir.z), dist: d, gait: gait * gait * (3 - 2 * gait) };
    },
    { dur, total },
  );
}
