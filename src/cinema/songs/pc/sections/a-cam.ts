/** builder A's camera helpers (intro, v1) */

/** camera distance that fits a w × h subject (m) in frame with vertical fov (deg) at this aspect */
export function fitDist(w: number, h: number, fov: number, aspect: number) {
  const tv = Math.tan((fov * Math.PI) / 360);
  return Math.max(h / 2 / tv, w / 2 / (tv * aspect));
}
