/** Exact linear construction in Makelov et al. (2023), section 3.3.
 * Slider values and presentation are authored; these are not GPT-2 measurements.
 */
export type IllusionPatch = 'none' | 'h3' | 'mixed';
export type IllusionVector = readonly [number, number, number];
export const ILLUSION_PAPER = 'https://arxiv.org/html/2311.17030v2#S3.SS3';
export const ILLUSION_REPLY = 'https://arxiv.org/html/2401.12631#S3';
export const ILLUSION_READOUT: IllusionVector = [0, 2, 1];

export function illusionPatch(base: number, donor: number, mode: IllusionPatch, angle = 45) {
 if (![base, donor, angle].every(Number.isFinite) || angle < 0 || angle > 90) throw new RangeError('Finite inputs and a direction between 0 and 90 degrees are required.');
 const radians = angle * Math.PI / 180;
 // Exact endpoints keep the disconnected and dormant controls exactly zero.
 const cosine = angle === 90 ? 0 : Math.cos(radians), sine = angle === 0 ? 0 : Math.sin(radians);
 const direction: IllusionVector = mode === 'h3' ? [0, 0, 1] : [cosine, sine, 0];
 const original: IllusionVector = [base, 0, base], source: IllusionVector = [donor, 0, donor];
 const projectedDifference = mode === 'none' ? 0 : source.reduce((sum, value, i) => sum + (value - original[i]) * direction[i], 0);
 const hidden = original.map((value, i) => value + projectedDifference * direction[i]) as unknown as IllusionVector;
 const contributions = hidden.map((value, i) => ILLUSION_READOUT[i] === 0 ? 0 : value * ILLUSION_READOUT[i]) as unknown as IllusionVector;
 const output = contributions.reduce((sum, value) => sum + value, 0);
 return {base, donor, mode, angle, original, source, direction, projectedDifference, hidden, contributions, output,
  matchesDonor: Math.abs(output - donor) < 1e-9,
  changed: Math.abs(output - base) > 1e-9};
}

/** A finite trace follows wires; it never creates intermediate activations. */
export function illusionTrace(progress: number) {
 if (!Number.isFinite(progress)) throw new RangeError('A finite trace position is required.');
 const bounded = Math.max(0, Math.min(1, progress));
 return {progress: bounded, fraction: bounded};
}

export function illusionNumber(value: number) {
 return (Math.abs(value) < .0005 ? 0 : value).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}
