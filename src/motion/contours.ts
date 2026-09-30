// Marching-squares contour extraction over a height function.
// Used for engraved topographic maps (the loss landscape), terrain in 3D, and
// hatching fields.

export interface ContourSet {
  level: number;
  /** flat list of segments: x0,y0,x1,y1,... in field coords (0..cols-1, 0..rows-1) */
  segs: Float32Array;
}

export function sampleField(cols: number, rows: number, fn: (u: number, v: number) => number): Float32Array {
  const f = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) f[j * cols + i] = fn(i / (cols - 1), j / (rows - 1));
  return f;
}

export function contours(field: Float32Array, cols: number, rows: number, levels: number[]): ContourSet[] {
  const out: ContourSet[] = [];
  for (const L of levels) {
    const segs: number[] = [];
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = field[j * cols + i];
        const b = field[j * cols + i + 1];
        const c = field[(j + 1) * cols + i + 1];
        const d = field[(j + 1) * cols + i];
        let idx = 0;
        if (a > L) idx |= 8;
        if (b > L) idx |= 4;
        if (c > L) idx |= 2;
        if (d > L) idx |= 1;
        if (idx === 0 || idx === 15) continue;
        const t = (p: number, q: number) => (L - p) / (q - p || 1e-9);
        // edge points
        const top = () => [i + t(a, b), j];
        const right = () => [i + 1, j + t(b, c)];
        const bottom = () => [i + t(d, c), j + 1];
        const left = () => [i, j + t(a, d)];
        const push = (p: number[], q: number[]) => segs.push(p[0], p[1], q[0], q[1]);
        switch (idx) {
          case 1:
          case 14:
            push(left(), bottom());
            break;
          case 2:
          case 13:
            push(bottom(), right());
            break;
          case 3:
          case 12:
            push(left(), right());
            break;
          case 4:
          case 11:
            push(top(), right());
            break;
          case 5:
            push(left(), top());
            push(bottom(), right());
            break;
          case 6:
          case 9:
            push(top(), bottom());
            break;
          case 7:
          case 8:
            push(left(), top());
            break;
          case 10:
            push(left(), bottom());
            push(top(), right());
            break;
        }
      }
    }
    out.push({ level: L, segs: new Float32Array(segs) });
  }
  return out;
}
