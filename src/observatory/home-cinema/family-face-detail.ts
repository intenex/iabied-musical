/** Millimetre-scale detail belongs to the outside of the existing lid margin.
 * Distance is measured on the authored skin, so its pigment and relief travel
 * with the same vertices as the blink rather than sliding across the globe. */
export function familyLidDetail(distance: number, upper: boolean, taper: number) {
  const d = Math.max(0, distance), weight = Math.max(0, Math.min(1, taper));
  const rollWidth = upper ? .012 : .010;
  const roll = d < rollWidth ? Math.sin(d / rollWidth * Math.PI) ** 2 : 0;
  return {
    lift: (upper ? .0022 : .0015) * roll * weight,
    contact: (upper ? .80 : .30) * Math.exp(-((d / (upper ? .0019 : .0014)) ** 2)) * weight,
    warmth: (upper ? .25 : .46) * Math.exp(-(((d - .0045) / .0045) ** 2)) * weight,
    crease: upper ? .15 * Math.exp(-(((d - .016) / .0035) ** 2)) * weight : 0,
  };
}
