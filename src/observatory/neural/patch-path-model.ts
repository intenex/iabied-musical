/** A fully specified linear classroom network; no learned or pretrained weights. */
export type PatchVector = readonly [number, number, number];
export const PATCH_REFERENCE_INPUT = 1;
export const PATCH_ALTERED_INPUT = 0;
export const PATCH_A: PatchVector = [0, 0, 1];
export const PATCH_B: PatchVector = [1 / Math.SQRT2, 1 / Math.SQRT2, 0];
export const PATCH_OUTPUT_WEIGHTS: PatchVector = [0, 2, 1];

function finiteVector(vector: PatchVector) {
  if (!vector.every(Number.isFinite)) throw new RangeError('Three finite coordinates are required.');
}

/** Scaling first keeps normalization stable for very small or very large directions. */
export function normalizePatchDirection(vector: PatchVector): PatchVector {
  finiteVector(vector);
  const scale = Math.max(...vector.map(Math.abs));
  if (scale === 0) throw new RangeError('A patch direction cannot be zero.');
  const scaled = vector.map(value => value / scale);
  const length = Math.hypot(...scaled);
  return scaled.map(value => value / length) as unknown as PatchVector;
}

/** Unit directions rotate between two orthogonal endpoint directions, in degrees. */
export function patchDirection(degrees: number): PatchVector {
  if (!Number.isFinite(degrees) || degrees < 0 || degrees > 90) throw new RangeError('Choose an angle from 0 to 90 degrees.');
  if (degrees === 0) return PATCH_A;
  if (degrees === 90) return PATCH_B;
  const radians = degrees * Math.PI / 180;
  return [Math.sin(radians) / Math.SQRT2, Math.sin(radians) / Math.SQRT2, Math.cos(radians)];
}

export function projectPatch(reference: PatchVector, altered: PatchVector, direction: PatchVector, amount = 1): PatchVector {
  finiteVector(reference);
  finiteVector(altered);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1) throw new RangeError('Patch amount must be between 0 and 1.');
  const unit = normalizePatchDirection(direction);
  const differenceAlongDirection = reference.reduce((sum, value, index) => sum + (value - altered[index]) * unit[index], 0);
  return altered.map((value, index) => value + amount * unit[index] * differenceAlongDirection) as unknown as PatchVector;
}

export function describePatchState(hidden: PatchVector) {
  finiteVector(hidden);
  const contributions = hidden.map((value, index) => value * PATCH_OUTPUT_WEIGHTS[index]) as unknown as PatchVector;
  const output = contributions.reduce((sum, value) => sum + value, 0);
  // The ordinary states form the line (x, 0, x); this is its Euclidean distance.
  const ordinaryDistance = Math.hypot(hidden[1], (hidden[0] - hidden[2]) / Math.SQRT2);
  return { hidden, contributions, output, ordinaryDistance, outsideOrdinary: ordinaryDistance > 1e-9 };
}
export type PatchState = ReturnType<typeof describePatchState>;

export function ordinaryPatchRun(input: number): PatchState {
  if (!Number.isFinite(input)) throw new RangeError('A finite input is required.');
  return describePatchState([input, 0, input]);
}

export function runPatchPath(degrees = 0, amount = 1) {
  const reference = ordinaryPatchRun(PATCH_REFERENCE_INPUT);
  const altered = ordinaryPatchRun(PATCH_ALTERED_INPUT);
  const direction = patchDirection(degrees);
  const patched = describePatchState(projectPatch(reference.hidden, altered.hidden, direction, amount));
  return { reference, altered, patched, direction, degrees, amount };
}
