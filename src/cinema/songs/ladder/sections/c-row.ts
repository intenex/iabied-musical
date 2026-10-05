import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { Ladder } from '../../../heroes/ld-ladder.ts';
import { Figure, type PoseName, type Role } from '../../../heroes/ld-figures.ts';
import { CompanySign } from '../../../heroes/ld-signs.ts';
import type { Night, Tower } from '../../../heroes/ld-night.ts';

/**
 * Builder C's helpers for the row of sign towers (boss and v2): a tower of A's row with B's ladder in its
 * ladderFrame, a figure on it, D's company sign at its foot; and the rung-lighting rule every tower obeys:
 * A RUNG STRIKES WHEN A CLIMBER REACHES IT: the rung under the feet and the rungs up to the one the fists close
 * round (feet + `reach`, 2 on B's 1 m pitch) are lit; a rung's PAYOUT and TOP RUNG? plates strike when the feet
 * land on it; rungs at or below the climber's first reach are lit already; everything above is dark glass.
 */

export interface RowTower {
  i: number;
  tower: Tower;
  ladder: Ladder;
  fig: Figure;
  sign?: CompanySign;
}

export interface RowSpec {
  /** the row's tower index (0..7, left to right; x = −56 + 16·i) */
  i: number;
  role: Role;
  name?: string;
  seed: number;
  /** a company sign at the tower's foot (its name, and the small sign under it) */
  sign?: string;
  signSub?: string;
  poses?: PoseName[];
  /** the figure's light on THE NIGHT (default 1) */
  light?: number;
}

export function buildRow(cin: Cinema, night: Night, specs: RowSpec[]): RowTower[] {
  return specs.map((s) => {
    const tower = night.tower(s.i);
    const ladder = new Ladder({ env: cin.envMap, seed: s.seed, plates: 4 });
    tower.ladderFrame.add(ladder.group);
    const fig = new Figure({ role: s.role, name: s.name, ladder, seed: s.seed, poses: s.poses, light: s.light });
    // the figure is posed in world space every sub-frame: keep it out of the tower's transform
    let sign: CompanySign | undefined;
    if (s.sign) {
      sign = new CompanySign({ name: s.sign, sub: s.signSub, seed: s.seed, shape: 'box', env: cin.envMap });
      tower.footFrame.add(sign.group);
    }
    return { i: s.i, tower, ladder, fig, sign };
  });
}

/**
 * a climber's (time, rung) history → each rung's strike time (index 0 = rung 1; −1e9 = lit since before;
 * Infinity = dark). `reach` adds the rungs above the feet that the hands have reached (rungs only; plates use 0).
 */
export function rungTimes(hist: [number, number][], n = 14, reach = 0): number[] {
  const out: number[] = [];
  const startRung = (hist.length ? hist[0][1] : 0) + reach;
  for (let k = 1; k <= n; k++) {
    if (k <= startRung) {
      out.push(-1e9);
      continue;
    }
    const e = hist.find(([, r]) => r + reach >= k);
    out.push(e ? e[0] : Infinity);
  }
  return out;
}

/** the rung a history has reached at ft */
export function rungAt(hist: [number, number][], ft: number) {
  let r = hist.length ? hist[0][1] : 0;
  for (const [t, k] of hist) if (ft >= t) r = k;
  return r;
}

/** world point of a figure's slot, offset in the figure's own frame (x right, y up, z out of its face) */
export function offsetFrom(fig: Figure, slot: string, off: THREE.Vector3Like) {
  const p = fig.slot(slot);
  return p.add(new THREE.Vector3(off.x, off.y, off.z).applyQuaternion(fig.group.quaternion));
}
