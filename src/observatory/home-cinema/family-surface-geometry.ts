/** Return the facial grid to its authored perimeter without folding a row.
 * The old spatial smoothstep could pull an outer column past its neighbour.
 * Keep the crown/chin's central linear scale, then reduce the lateral slope
 * continuously to zero at the exact perimeter. This quadratic return is
 * monotone; it does not clamp a folded vertex onto the side of the head. */
export function familySurfaceX(logicalX: number, radius: number, width: number, centralCompression: number) {
  if (width <= 0) return 0;
  const lateral = (x: number) => { const t = Math.max(0, Math.min(1, (Math.abs(x) - .186) / .09)); return t * t * (3 - 2 * t); };
  // A small cheek expansion already has positive slope everywhere. Preserve
  // that authored bulge, including its exact central and perimeter positions.
  if (width >= radius) {
    return logicalX * (1 + (width / radius - 1) * Math.max(lateral(logicalX), centralCompression));
  }
  // The child's original outer column ends just before the old smoothstep's
  // endpoint. Retain that actual perimeter, rather than moving its silhouette
  // by the remaining fraction of a millimetre while repairing interior folds.
  const perimeter = radius + (width - radius) * Math.max(lateral(radius), centralCompression);
  const scale = Math.min(1 + (width / radius - 1) * centralCompression, 2 * perimeter / radius);
  const straightEnd = Math.max(0, 2 * perimeter / scale - radius);
  const x = Math.abs(logicalX), span = radius - straightEnd;
  if (span < 1e-12 || x <= straightEnd) return logicalX * scale;
  const returnDistance = x - straightEnd;
  return Math.sign(logicalX) * scale * (straightEnd + returnDistance - returnDistance ** 2 / (2 * span));
}
