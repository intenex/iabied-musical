import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, easeOutBack, clamp01 } from '../../../kit/anim.ts';
import { V1 } from '../copy.ts';
import { PS } from '../palette.ts';
import { CodexCard, glyphCard, CODEX, P, cr, rrect, circle, type Pen } from '../../../heroes/ps-codex.ts';
import { readout, caption } from './intro-hud.ts';
import type { V1Times } from './intro-time.ts';

/**
 * V1 helper (builder A): THE SKEPTIC'S TALLY. An amate board on two stakes by the fire. Row 1 (THEIR
 * WARRIORS): a codex canoe, which is how he draws the ship (the only boat he knows), then five flags pop up on
 * "warriors it could carry" (5 × 20 = 100). Row 2 (OUR WARRIORS): a warrior's head, then two feathers and ten
 * flags on "we have more upon the sand" (400 + 400 + 10 × 20 = 1,000). HUD: the sums, the numeral key and the
 * verdict THEIR WARRIORS: 100 · OURS: 1,000 → WE WIN (illustrative numbers: right arithmetic, wrong game).
 * Words: copy.ts V1.tally. Timing: v1Times (intro-time.ts).
 */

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
  // row 1's icon: the ship, drawn the only way he can: a big codex canoe
  const hull = cr([[-94, 78], [-90, 72], [-76, 70], [-72, 72], [-70, 78, 1], [-76, 76], [-88, 76]]);
  pen.fill(hull, CODEX.wood, 1.0);
  for (let i = 0; i < 3; i++) pen.blot(circle(-87 + i * 5.5, 80.5, 1.6, 14));
  // row 2's icon: a warrior's head with a feather
  pen.fill(circle(-83, 30, 6.5, 30), CODEX.skin, 1.0);
  pen.blot(cr([[-89.5, 31], [-86, 37.5], [-79, 36], [-82, 33], [-86, 27]]));
  pen.fill(cr([[-84, 36], [-88, 46], [-85.5, 46.5], [-82, 37]]), CODEX.quetzal, 0.6);
  pen.ink(P('M -77 29 L -79.5 28.6'), 0.5);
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
  /** when each glyph pops (filled in by set from the word times) */
  const times = (T: V1Times) => ({
    r1: [T.warriors, T.warriors + 0.42, T.could - 0.1, T.could + 0.12, T.carry],
    r2: [T.we, T.we + 0.14, ...Array.from({ length: 10 }, (_, i) => T.more + (i * (T.sand - 0.12 - T.more)) / 9)],
  });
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
    /** the sums, the key and the verdict (HUD) */
    hud(cin: Cinema, t: number, T: V1Times, shot: string) {
      if (shot !== 'S5') return;
      const P = cin.portrait;
      const w = (x: number, y: number) => board.world(x, y);
      const a1 = smooth(seg(t, T.carryEnd - 0.1, T.carryEnd + 0.25));
      const a2 = smooth(seg(t, T.sand, T.sand + 0.3));
      caption(cin, w(70, 82), { title: `${V1.tally.theirs} ${V1.tally.theirsN}`, sub: V1.tally.theirsSum, a: a1, dx: P ? -20 : 40, dy: P ? -210 : -70, k: 0.62 });
      caption(cin, w(80, 26), { title: `${V1.tally.ours} ${V1.tally.oursN}`, sub: V1.tally.oursSum, a: a2, dx: P ? -20 : 40, dy: P ? 190 : 60, k: 0.62 });
      // the key to the numerals, top left of the frame, from the first flag
      numeralKey(cin, P ? 70 : 90, P ? 170 : 110, smooth(seg(t, T.warriors - 0.1, T.warriors + 0.3)), P ? 1.9 : 1.7);
      const av = smooth(seg(t, T.sandEnd + 0.1, T.sandEnd + 0.35));
      readout(cin, cin.W / 2, P ? cin.H * 0.7 : cin.H * 0.7, V1.tally.verdict, { a: av, style: 'stamp', k: P ? 1.25 : 2.1 });
    },
  };
}

/** the key: a dot = 1, a flag = 20, a feather = 400, drawn as little codex icons */
export function numeralKey(cin: Cinema, x: number, y: number, a: number, k: number) {
  if (a <= 0.01) return;
  const c = cin.hud;
  c.save();
  c.globalAlpha = a;
  c.font = `500 ${Math.round(12 * k)}px "Martian Mono"`;
  c.fillStyle = 'rgba(246,231,196,0.85)';
  c.fillText(V1.tally.keyTitle, x, y);
  const row = y + 30 * k;
  let cx = x;
  const item = (draw: () => void, label: string) => {
    draw();
    c.font = `600 ${Math.round(16 * k)}px "Martian Mono"`;
    c.fillStyle = '#F6E7C4';
    c.fillText(label, cx + 22 * k, row + 6 * k);
    cx += (30 + c.measureText(label).width / k) * k + 18 * k;
  };
  item(() => {
    c.fillStyle = PS.cochineal;
    c.beginPath();
    c.arc(cx + 8 * k, row, 7 * k, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = PS.ink;
    c.lineWidth = 1.5 * k;
    c.stroke();
  }, V1.tally.key.dot);
  item(() => {
    c.strokeStyle = '#C8A47A';
    c.lineWidth = 2 * k;
    c.beginPath();
    c.moveTo(cx + 3 * k, row + 10 * k);
    c.lineTo(cx + 3 * k, row - 12 * k);
    c.stroke();
    c.fillStyle = PS.cotton;
    c.fillRect(cx + 4 * k, row - 12 * k, 13 * k, 9 * k);
    c.fillStyle = PS.cochineal;
    c.fillRect(cx + 4 * k, row - 6 * k, 13 * k, 3 * k);
  }, V1.tally.key.flag);
  item(() => {
    c.fillStyle = PS.jade;
    c.beginPath();
    c.ellipse(cx + 8 * k, row - 2 * k, 4.5 * k, 11 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PS.cotton;
    c.beginPath();
    c.ellipse(cx + 8 * k, row - 10 * k, 3.5 * k, 3.5 * k, 0, 0, Math.PI * 2);
    c.fill();
  }, V1.tally.key.feather);
  c.restore();
}
