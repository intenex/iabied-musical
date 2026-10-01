import type { Clock } from '../../../../motion/video.ts';

/**
 * Word times for the bridge, from the aligned take. Lines are matched by
 * their text (lowercase letters only), never by index; the three identical
 * "And the world was never the same" lines are told apart by order. The
 * numbers here are only fallbacks (the aligned take's own values).
 */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/**
 * The three page turns [start, end] in seconds. They fall in the music between
 * the sung lines, so they are set in seconds, not keyed to words. Used by the
 * book (bridge-book.ts) and the HUD's page counter (bridge.ts); the camera
 * beats around each turn are TURN1..3 at the top of bridge.ts.
 */
export const TURNS: [number, number][] = [
  [144.56, 146.12],
  [152.48, 153.66],
  [160.52, 161.22],
];

export interface Word {
  text: string;
  t0: number;
  t1: number;
}

function line(clock: Clock, id: string, txt: string, nth: number, fallback: [string, number, number][]): Word[] {
  const want = norm(txt);
  const hits = clock.linesIn(id).filter((l) => norm(l.text) === want);
  const l = hits[nth];
  if (l && l.words.length) return l.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 ?? w.t0 + 0.3 }));
  return fallback.map(([text, t0, t1]) => ({ text, t0, t1 }));
}

export function bridgeTimes(clock: Clock, id: string) {
  const l1 = line(clock, id, 'Once upon a time the air turned to poison', 0, [
    ['Once', 138.32, 138.59], ['upon', 138.6, 139.09], ['a', 139.1, 139.23], ['time', 139.24, 139.87], ['the', 139.88, 140.35], ['air', 140.36, 140.49], ['turned', 140.5, 141.03], ['to', 141.04, 141.21], ['poison', 141.22, 142.16],
  ]);
  const never = (n: number, f: number[]) =>
    line(clock, id, 'And the world was never the same', n, [
      ['And', f[0], f[0] + 0.13], ['the', f[1], f[1] + 0.25], ['world', f[2], f[2] + 0.57], ['was', f[3], f[3] + 0.25], ['never', f[4], f[4] + 0.47], ['the', f[5], f[5] + 0.21], ['same', f[6], f[6] + 0.56],
    ]);
  const n1 = never(0, [141.84, 141.98, 142.24, 143.0, 143.26, 143.74, 143.96]);
  const l2 = line(clock, id, 'Once upon a time the stone turned to forest', 0, [
    ['Once', 146.26, 146.55], ['upon', 146.56, 147.01], ['a', 147.02, 147.15], ['time', 147.16, 147.69], ['the', 147.7, 147.85], ['stone', 147.86, 148.43], ['turned', 148.44, 148.95], ['to', 148.96, 149.13], ['forest', 149.14, 150.08],
  ]);
  const n2 = never(1, [149.76, 149.92, 150.18, 150.92, 151.18, 151.66, 151.88]);
  const l3 = line(clock, id, 'Once upon a time we planted the barley', 0, [
    ['Once', 154.2, 154.49], ['upon', 154.5, 154.97], ['a', 154.98, 155.09], ['time', 155.1, 155.65], ['we', 155.66, 155.83], ['planted', 155.84, 156.85], ['the', 156.86, 157.07], ['barley', 157.08, 158.02],
  ]);
  const n3 = never(2, [157.73, 157.87, 158.13, 158.89, 159.15, 159.63, 159.85]);
  const l4 = line(clock, id, 'Once upon a time', 0, [
    ['Once', 162.16, 162.42], ['upon', 162.89, 163.19], ['a', 163.55, 163.85], ['time', 164.11, 164.21],
  ]);
  const sp = line(clock, id, 'Humanity was on the brink of building a mind smarter than itself.', 0, [
    ['Humanity', 166.26, 166.85], ['was', 167.64, 167.81], ['on', 167.82, 167.91], ['the', 167.92, 168.04], ['brink', 168.06, 168.35], ['of', 168.36, 168.48], ['building', 168.52, 168.91], ['a', 168.92, 168.99], ['mind', 169.0, 169.43], ['smarter', 169.44, 169.85], ['than', 169.86, 170.03], ['itself.', 170.04, 170.67],
  ]);
  const t = (ws: Word[], i: number) => ws[Math.min(i, ws.length - 1)].t0;
  return {
    l1, n1, l2, n2, l3, n3, l4, sp,
    once1: t(l1, 0), time1: t(l1, 3), air: t(l1, 5), poison: t(l1, 8),
    and1: t(n1, 0), world1: t(n1, 2), never1: t(n1, 4), same1: t(n1, 6),
    once2: t(l2, 0), stone: t(l2, 5), forest: t(l2, 8),
    and2: t(n2, 0), world2: t(n2, 2), never2: t(n2, 4), same2: t(n2, 6),
    once3: t(l3, 0), planted: t(l3, 5), barley: t(l3, 7),
    and3: t(n3, 0), world3: t(n3, 2), never3: t(n3, 4), same3: t(n3, 6),
    once4: t(l4, 0), upon4: t(l4, 1), a4: t(l4, 2), time4: t(l4, 3),
    humanity: t(sp, 0), was: t(sp, 1), brink: t(sp, 4), building: t(sp, 6), mind: t(sp, 8), smarter: t(sp, 9), than: t(sp, 10), itself: t(sp, 11),
    itselfEnd: sp[sp.length - 1].t1,
  };
}
export type BT = ReturnType<typeof bridgeTimes>;
