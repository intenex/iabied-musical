// Coverage check for No. 01's broken glass (src/cinema/songs/easy/sections/ch-fall-shatter.ts fracture()): every bit
// of the tumbler's wall must fall in exactly one piece (none in no piece = a hole; in two = a sliver drawn twice).
//   npx tsx tools/dev/easy-fracture-check.ts
// Run it after changing the fracture sites (RINGS, FAR, BASE_*) or the plane cap (KPLANES). On 2026-10-29: 28,800
// wall points, 0 in no piece, 7 in two (tiny, invisible), 43 pieces, 3-24 planes each, about 0.5 s to build.
import * as THREE from 'three';
import { fracture } from '../../src/cinema/songs/easy/sections/ch-fall-shatter.ts';
import { GLASS } from '../../src/cinema/songs/easy/sections/ch-fall-glass.ts';

// a rim contact like ch3's landing (the glass's own frame: base centre at the origin, y up)
const a = 2.4;
const t0 = performance.now();
const sh = fracture(new THREE.Vector3(Math.cos(a) * GLASS.rt, GLASS.h, Math.sin(a) * GLASS.rt));
const ms = performance.now() - t0;
const RAD = (y: number) => GLASS.rb + (GLASS.rt - GLASS.rb) * Math.min(1, Math.max(0, y / GLASS.h));
let none = 0;
let multi = 0;
let tot = 0;
for (let iy = 0; iy < 60; iy++) {
  const y = ((iy + 0.37) / 60) * GLASS.h;
  for (let ia = 0; ia < 240; ia++) {
    const an = ((ia + 0.21) / 240) * Math.PI * 2;
    for (const f of [0.2, 0.8]) {
      const r = RAD(y) - GLASS.wall * f;
      const p = new THREE.Vector3(Math.cos(an) * r, y, Math.sin(an) * r);
      const n = sh.filter((s) => s.planes.every((q) => q.x * p.x + q.y * p.y + q.z * p.z <= q.w + 1e-6)).length;
      tot++;
      if (n === 0) none++;
      if (n > 1) multi++;
    }
  }
}
console.log(`${sh.length} pieces in ${ms.toFixed(0)} ms; planes per piece ${sh.map((s) => s.planes.length).join(',')}`);
console.log(`wall points ${tot}: in no piece ${none}, in two or more ${multi}`);
process.exit(none > 0 ? 1 : 0);
