import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, easeOutBack, clamp01 } from '../../../kit/anim.ts';
import { V1 } from '../copy.ts';
import { CodexCard, glyphCard, CODEX, P, cr, rrect, circle, type Pen } from '../../../heroes/ps-codex.ts';
import { readout, caption } from './intro-hud.ts';
import type { V1Times } from './intro-time.ts';
import { r8On } from '../look.ts';

/**
 * V1 helper (builder A): THE SKEPTIC'S TALLY. An amate board on two stakes by the fire. Row 1 (THEIR
 * WARRIORS): five flags pop up on "warriors it could carry" (5 × 20 = 100). Row 2 (OUR WARRIORS): two feathers
 * and ten flags on "we have more upon the sand" (400 + 400 + 10 × 20 = 1,000). HUD: the sums, the numeral key and the
 * verdict THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN (illustrative numbers: right arithmetic, wrong game).
 * Words: copy.ts V1.tally. Timing: v1Times (intro-time.ts).
 */

/** 16:9, the verdict's stamp (round 8; `&r8verdict=0` shows the before: centred at 0.5, 0.7, across the front warrior's
 *  shins): its centre (fractions of the frame), on the sand under the board's foot, right of his feet. 9:16 keeps
 *  its place (0.5, 0.72: on the sand under the board, clear of him) */
const VERDICT_L = { x: 0.69, y: 0.735 };
const R8_VERDICT = r8On('verdict');
/** board layout (cm, the board's drawing space: bottom centre at 0,0) */
export const TALLY = {
  box: [-100, 0, 100, 112] as [number, number, number, number],
  /** the board's bottom edge above the sand (m) and the stakes' height */
  y: 0.5,
  stakeH: 1.72,
  /** row 1: five flags (scale), x positions, baseline y */
  row1: { y: 66, x0: -58, dx: 26, scale: 1.0 },
  /** row 2: two feathers then ten flags */
  row2: { y: 12, x0: -68, dx: 14.2, scale: 0.72 },
  /** the flags pop up this long before their word; each takes POP s */
  lead: 0.08,
  pop: 0.28,
};

function drawBoard(pen: Pen) {
  const [x0, y0, x1, y1] = TALLY.box;
  const sheet = cr([[x0 + 2, y0 + 2], [0, y0 + 1], [x1 - 2, y0 + 2], [x1 - 1, (y0 + y1) / 2], [x1 - 2, y1 - 2], [0, y1 - 1], [x0 + 2, y1 - 2], [x0 + 1, (y0 + y1) / 2]]);
  pen.fill(sheet, CODEX.amateLight);
  pen.ink(sheet, 1.0, true);
  // a red ruled divider between the two rows (painted, as codex pages divide their registers)
  pen.fill(rrect(x0 + 6, 56, x1 - 6, 58.5, 0.6), CODEX.red);
}

export function tallyBoard(cin: Cinema) {
  const group = new THREE.Group();
  const board = new CodexCard(cin, { box: TALLY.box, res: 5, seed: 71, paint: drawBoard });
  board.root.position.y = TALLY.y;
  group.add(board.root);
  const stakeM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6B4A2A'), roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.02 });
  for (const x of [-1.03, 1.03]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, TALLY.stakeH, 0.03), stakeM);
    st.position.set(x, TALLY.stakeH / 2, -0.012);
    st.castShadow = true;
    group.add(st);
  }
  const row1 = Array.from({ length: 5 }, (_, i) => glyphCard(cin, 'flag', 100 + i));
  const row2 = [glyphCard(cin, 'feather', 120), glyphCard(cin, 'feather', 121), ...Array.from({ length: 10 }, (_, i) => glyphCard(cin, 'flag', 130 + i))];
  for (const g of [...row1, ...row2]) group.add(g.root);
  const times = tallyTimes;
  const pos = (row: 1 | 2, i: number) => {
    const R = row === 1 ? TALLY.row1 : TALLY.row2;
    // feathers are narrower than flags: the second row packs them a little tighter
    return new THREE.Vector3((R.x0 + i * R.dx) * 0.01, TALLY.y + R.y * 0.01, 0.012);
  };
  return {
    group,
    board,
    set(t: number, T: V1Times, show: boolean) {
      group.visible = show;
      if (!show) return;
      board.set({ pos: { x: 0, y: TALLY.y, z: 0 } });
      const tt = times(T);
      const pop = (g: CodexCard, t0: number, p: THREE.Vector3, sc: number) => {
        const u = easeOutBack(seg(t, t0 - TALLY.lead, t0 - TALLY.lead + TALLY.pop), 1.6);
        g.set({ pos: p, tilt: (1 - clamp01(u)) * -1.3 + (u > 1 ? (u - 1) * -0.3 : 0), scale: sc * (0.3 + 0.7 * Math.min(1.1, u)), draw: smooth(seg(t, t0 - TALLY.lead, t0 + 0.25)), show: u > 0.001 ? 1 : 0 });
      };
      row1.forEach((g, i) => pop(g, tt.r1[i], pos(1, i), TALLY.row1.scale));
      row2.forEach((g, i) => pop(g, tt.r2[i], pos(2, i), TALLY.row2.scale));
    },
    /** the two counts and the verdict (HUD) */
    hud(cin: Cinema, t: number, T: V1Times, shot: string) {
      if (shot !== 'S5') return;
      const P = cin.portrait;
      const w = (x: number, y: number) => board.world(x, y);
      const a1 = smooth(seg(t, T.carryEnd - 0.1, T.carryEnd + 0.25));
      const a2 = smooth(seg(t, T.sand, T.sand + 0.3));
      caption(cin, w(70, 82), { title: `${V1.tally.theirs} ${V1.tally.theirsN}`, a: a1, dx: P ? -20 : 40, dy: P ? -210 : -70, k: 0.62 });
      caption(cin, w(80, 26), { title: `${V1.tally.ours} ${V1.tally.oursN}`, a: a2, dx: P ? -20 : 40, dy: P ? 190 : 60, k: 0.62 });
      const av = smooth(seg(t, T.sandEnd + 0.1, T.sandEnd + 0.35));
      const at = P || !R8_VERDICT ? { x: 0.5, y: P ? 0.72 : 0.7 } : VERDICT_L;
      readout(cin, cin.W * at.x, cin.H * at.y, V1.tally.verdict, { a: av, style: 'stamp', k: P ? 2.0 : 2.1 });
    },
  };
}

/** when each glyph pops (each starts TALLY.lead s before its time; the skeptic's hand taps on row 1's, v1.ts) */
export const tallyTimes = (T: V1Times) => ({
  r1: [T.warriors, T.warriors + 0.42, T.could - 0.1, T.could + 0.12, T.carry],
  r2: [T.we, T.we + 0.14, ...Array.from({ length: 10 }, (_, i) => T.more + (i * (T.sand - 0.12 - T.more)) / 9)],
});

