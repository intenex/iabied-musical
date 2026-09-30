// CHERENKOV: the show's visual language.
// Two materials, PAPER (humanity) and GLOW (the grown mind), plus two
// rationed accents: SIGNAL RED (warning ink only) and DAWN (finale only).

export const C = {
  // paper
  bone: '#ECE6D8',
  boneDeep: '#E2DACA',
  ink: '#16140F',
  inkSoft: '#3B372F',
  graphite: '#7C766A',
  hair: '#A69F90',
  // night paper (Act II), a sheet of black stock, not a screen
  night: '#06080D',
  nightLift: '#0C111B',
  nightInk: '#E7E2D5',
  nightDim: '#5D6472',
  // glow
  cherenkov: '#3D7BFF',
  cherenkovDeep: '#1B46E0',
  cherenkovHot: '#CFE0FF',
  cherenkovMist: '#7FA8FF',
  // accents
  red: '#FF3B2F',
  dawn: '#FFB35C',
} as const;

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex: string, a = 1): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const r = Math.round(A[0] + (B[0] - A[0]) * t);
  const g = Math.round(A[1] + (B[1] - A[1]) * t);
  const bl = Math.round(A[2] + (B[2] - A[2]) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

/** 0..1 float triple for shaders */
export function rgbf(hex: string): RGB {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

export const FONTS = {
  serif: 'Fraunces',
  mono: 'Martian Mono',
  sans: 'Inter Tight',
  display: 'Big Shoulders Display',
} as const;
