/** Wu et al., arXiv:2401.12631v1, §§2–3. No model, network or stored state. */
export type ReplyVector = readonly [number, number, number];
export type ReplyConvention = 'published' | 'normalized';
export const REPLY_SOURCE = 'https://arxiv.org/html/2401.12631v1#S3.SS2';
export const REPLY_DEFINITION = 'https://arxiv.org/html/2401.12631v1#S2';
export const REPLY_CRITIQUE = 'https://arxiv.org/html/2311.17030v2#S3.SS4';
export const REPLY_WEIGHTS: ReplyVector = [0, 2, 1];
export const REPLY_H3: ReplyVector = [0, 0, 1];

export function replyDot(a: ReplyVector, b: ReplyVector) {
 return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function vector(values: number[]): ReplyVector {
 if (values.length !== 3 || !values.every(Number.isFinite)) throw new RangeError('Three finite hidden values are required.');
 return [values[0], values[1], values[2]];
}

/** The literal Eq. 1 update. A non-unit component is NOT silently normalized. */
export function replyIntervention(original: ReplyVector, donor: ReplyVector, direction: ReplyVector) {
 vector([...original]); vector([...donor]); vector([...direction]);
 const difference = vector(donor.map((value, i) => value - original[i]));
 const amount = replyDot(difference, direction);
 const change = vector(direction.map(value => value * amount));
 const hidden = vector(original.map((value, i) => value + change[i]));
 const contributions = vector(hidden.map((value, i) => value * REPLY_WEIGHTS[i]));
 const output = contributions.reduce((sum, value) => sum + value, 0);
 if (!Number.isFinite(amount) || !Number.isFinite(output)) throw new RangeError('The calculation must remain finite.');
 return {direction, amount, change, hidden, contributions, output};
}

export function replyToy(base: number, donor: number, convention: ReplyConvention = 'published') {
 if (![base, donor].every(Number.isFinite)) throw new RangeError('Finite inputs are required.');
 if (convention !== 'published' && convention !== 'normalized') throw new RangeError('Choose a supported row-component convention.');
 const original: ReplyVector = [base, 0, base], source: ReplyVector = [donor, 0, donor];
 const delta = donor - base;
 // Orthogonal projection of H3 onto span(W); this derives [0, .4, .2].
 const rowScale = replyDot(REPLY_H3, REPLY_WEIGHTS) / replyDot(REPLY_WEIGHTS, REPLY_WEIGHTS);
 const rowComponent = vector(REPLY_WEIGHTS.map(value => value * rowScale));
 const nullComponent = vector(REPLY_H3.map((value, i) => value - rowComponent[i]));
 const rowNormSquared = replyDot(rowComponent, rowComponent);
 const normalizedRow = vector(rowComponent.map(value => value / Math.sqrt(rowNormSquared)));
 const full = replyIntervention(original, source, REPLY_H3);
 const publishedRow = replyIntervention(original, source, rowComponent);
 const unitRow = replyIntervention(original, source, normalizedRow);
 const nullOnly = replyIntervention(original, source, nullComponent);
 const row = convention === 'published' ? publishedRow : unitRow;
 const difference = vector(source.map((value, i) => value - original[i]));
 const rowRead = replyDot(difference, rowComponent), nullRead = replyDot(difference, nullComponent);
 const rowWrite = replyDot(rowComponent, REPLY_WEIGHTS), nullWrite = replyDot(nullComponent, REPLY_WEIGHTS);
 return {base, donor, delta, convention, original, source, rowComponent, nullComponent, normalizedRow, rowNormSquared,
  full, row, publishedRow, unitRow, nullOnly, rowRead, nullRead, rowWrite, nullWrite,
  gap: full.output - row.output,
  crossEffect: nullRead * rowWrite,
  retainedFraction: convention === 'published' ? rowNormSquared : 1};
}

/** Five finite trace legs: read the difference, H1, H2, H3, add the terms.
 * The trace highlights a completed calculation; it never invents transient outputs. */
export function replyTrace(progress: number) {
 if (!Number.isFinite(progress)) throw new RangeError('Finite trace progress is required.');
 const bounded = Math.max(0, Math.min(1, progress));
 const leg = Math.min(4, Math.floor(bounded * 5));
 return {progress: bounded, leg, fraction: bounded === 1 ? 1 : bounded * 5 - leg, complete: bounded === 1};
}

export function replyNumber(value: number) {
 if (!Number.isFinite(value)) throw new RangeError('A finite number is required.');
 return (Math.abs(value) < .0005 ? 0 : value).toFixed(3).replace(/\.?0+$/, '');
}
