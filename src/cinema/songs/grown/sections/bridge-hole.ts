import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { Singularity } from '../../../heroes/singularity.ts';
import { blockFont, blockMaterial, type BlockFont, type BlockMaterial } from '../../../heroes/blocktype.ts';
import { Dust } from '../../../dust.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hash, lerp, noise1, seg, smooth, spring } from '../../../kit/anim.ts';
import { HUD, frameMarks } from '../../../hud.ts';
import { fitText, drawFitted, type FitBox } from '../../../kit/fit.ts';
import { Threads } from './bridge-threads.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE, part 1: "It gathers its thoughts on the period / Builds a world on
 * the dot at the end / The quick brown fox…"
 *
 * The sentence floats over an engraved grid; every word, as it is sung, sends
 * arcs of attention to the period, which brightens as it gathers them. On
 * "period" the dot collapses into a black hole: space dips into a well, an
 * accretion disk ignites, and the sentence's words are captured into orbit.
 * The next line rises as a ring of monumental type around the hole; the fox
 * pangram streams in and is torn into the disk.
 * The 3D words are the sung words (from the score).
 */

// ---------------------------------------------------------------- timing & tuning
/** the bridge fades in from black over these seconds (the section starts at 148.47) */
const FADE_IN_FROM = 148.47;
const FADE_IN_TO = 149.1;
/** the HUD fades in from here (seconds) */
const HUD_IN = 148.9;
/**
 * 9:16, a soft dark pool under the read-along row (round 9; as the sea's `SEA_LYRIC_SHADE`): there the row sits on the bent
 * floor's white grid, lines through its baseline (158.0), the unsung words grey on grey-white; in 16:9 the row sits on
 * the floor's dark far end and needs none. Fixed to the frame (nothing moves), in and out with the HUD. `y`, `rx`, `ry`:
 * fractions of the frame (rx of its width); `a`: its centre's darkness. `?holeshade=0` = before.
 */
const HOLE_LYRIC_SHADE = { a: 0.82, y: 0.838, rx: 0.68, ry: 0.085 };
const HOLE_SHADE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('holeshade') !== '0';
/** the dot collapses into the black hole this long after "period" */
const COLLAPSE_AFTER_PERIOD = 0.36;
/**
 * THE FINDING (sweep 9: a viewer saw a stunning black hole and no idea why): a calm mono plate says what the hole is,
 * what researchers found inside a small AI, in three pages keyed to sung words (copy.ts BRIDGE.hole):
 *  1. from "It" + `in`: who looked and what they found;
 *  2. from "world": UNDERSTOOD 0.000% (verse 2's verdict) ticks to 0.001% on "dot", ONE DOT · ONE SMALL MODEL over it;
 *  3. from "The" (the pangram, sung with no period): what a missing period does to a small AI, until "(Stop.)".
 * A page swap is a dip (the old row fades out, then the new one in), so two texts never print over each other.
 * 16:9: right-aligned to `l.right` px from the right edge, in the band above the ring of type (its top is ~170 px);
 * 9:16: centred in the empty top of the frame. `y1`/`y2`: each row's cap centre; `h1`/`h2`: the rows' boxes (row 2
 * wraps to two lines in 9:16); `s1`/`s2`/`sU`: the largest sizes (px). `scrim`: a soft dark behind the plate that only
 * shows where the disk's haze reaches it (the push-in on "dog").
 */
const FINDING = {
  in: 0.3,
  fadeIn: 0.3,
  fadeOut: 0.18,
  l: { right: 96, w: 1100, y1: 92, h1: 30, y2: 140, h2: 50, s1: 18, s2: 30, sU: 44 },
  p: { side: 64, y1: 236, h1: 40, y2: 330, h2: 120, s1: 24, s2: 42, sU: 64 },
  /** the 0.001 lights blue on "dot" and settles to bone over this many seconds */
  tickSettle: 0.8,
  scrim: 0.75,
};
/** the grade: monochrome night (the collapse flash adds aberration in update) */
const GRADE = {
  exposure: 1.0,
  bloom: 0.22,
  bloomRadius: 0.6,
  halation: 0.12,
  vignette: 0.5,
  aberration: 0.7,
  grain: 0.065,
  saturation: 0.8,
  contrast: 1.08,
  lift: [-0.012, -0.012, -0.01] as [number, number, number],
};

type Glyph = { mesh: THREE.Mesh; mat: BlockMaterial; home: THREE.Vector3; ch: string };
interface Word {
  text: string;
  t0: number;
  t1: number;
  group: THREE.Group;
  glyphs: Glyph[];
  width: number;
  /** sentence-space centre */
  home: THREE.Vector3;
}

const C = new THREE.Vector3(0, 0, 0);
const RS = 0.3;
/** 9:16 only: the ring of "BUILDS A WORLD ON THE DOT AT THE END" is set this much smaller (type, spacing and so its
 *  arc), so the line arches over the far side of the hole inside the narrow frame instead of running off both edges
 *  (No. 03 r3, 150-159). The radius stays clear of the accretion disk; 16:9 is unchanged */
const RING_PORTRAIT_SCALE = 0.55;
/** 9:16 only: the ring is turned this far (radians) toward the frame's right, so the slow drift that carries the line
 *  left keeps its first word ("BUILDS") inside the frame when the line completes on "end" */
const RING_PORTRAIT_PHASE = 0.2;

function buildWord(font: BlockFont, text: string, size: number, mode: number, o: { lineFreq?: number } = {}) {
  const group = new THREE.Group();
  const { xs, width } = font.layout(text, 0.03);
  const glyphs: Glyph[] = [];
  [...text].forEach((ch, i) => {
    if (ch === ' ') return;
    const mat = blockMaterial({ mode, lineFreq: o.lineFreq ?? 22, fogDensity: 0.03, rimAmt: 0.8 });
    const mesh = new THREE.Mesh(font.glyph(ch), mat);
    mesh.frustumCulled = false;
    mesh.scale.setScalar(size);
    const home = new THREE.Vector3((xs[i] - width / 2) * size, 0, 0);
    mesh.position.copy(home);
    group.add(mesh);
    glyphs.push({ mesh, mat, home, ch });
  });
  return { group, glyphs, width: width * size };
}

export class HoleShot {
  readonly group = new THREE.Group();
  sing = new Singularity();
  threads = new Threads(160, 48);
  dust!: Dust;
  s1: Word[] = [];
  s2: Word[] = [];
  s3: Word[] = [];
  /** fallbacks ("period", the collapse, line 2, line 3, "(Stop.)"); all set from the clock in setup */
  tPeriod = 151.94;
  tCollapse = 152.3;
  t2 = 153.12;
  t3 = 156.14;
  tStop = 159.58;
  /** the plate's pages (FINDING): line 1's "It", line 2's "world" and "dot" (fallbacks; set from the clock in setup) */
  tIt = 149.22;
  tWorld = 153.8;
  tDot = 154.74;
  size1 = 0.3;

  async setup(ctx: SectionCtx) {
    const serif = await blockFont({ depth: 0.22, bevel: 0.02, curveSegments: 7, bevelSegments: 2 }, '/fonts/static/Fraunces-300.ttf');
    const serifI = await blockFont({ depth: 0.22, bevel: 0.02, curveSegments: 7, bevelSegments: 2 }, '/fonts/static/Fraunces-300i.ttf');
    const display = await blockFont({ depth: 0.34, bevel: 0.03, curveSegments: 6, bevelSegments: 2 });
    this.group.add(this.sing.mesh);
    this.group.add(this.threads.mesh);
    this.dust = new Dust(ctx.cin.lensUniforms, 1400, new THREE.Vector3(18, 7, 18), new THREE.Color(0.75, 0.8, 1.0));
    this.dust.mat.uniforms.uAmt.value = 0.35;
    this.group.add(this.dust.points);
    const lines = ctx.clock.linesIn('bridge');
    const [L1, L2, L3] = lines;
    // sentence 1 laid out along -x, ending at the period (the hole's centre)
    const words1 = L1.words;
    let x = 0;
    const built1 = words1.map((w) => {
      const b = buildWord(serif, w.text, this.size1, 0, { lineFreq: 26 });
      return { w, b };
    });
    const gap = 0.16;
    const total = built1.reduce((s, { b }) => s + b.width, 0) + gap * (built1.length - 1);
    x = -total - 0.18;
    for (const { w, b } of built1) {
      const home = new THREE.Vector3(x + b.width / 2, 0, 0);
      x += b.width + gap;
      b.group.position.copy(home);
      this.group.add(b.group);
      this.s1.push({ text: w.text, t0: w.t0, t1: w.t1, group: b.group, glyphs: b.glyphs, width: b.width, home });
    }
    this.tPeriod = words1[words1.length - 1].t0;
    this.tCollapse = this.tPeriod + COLLAPSE_AFTER_PERIOD;
    // line 2: monumental ring type
    for (const w of L2.words) {
      const b = buildWord(display, w.text.toUpperCase(), 0.62, 0, { lineFreq: 16 });
      this.group.add(b.group);
      this.s2.push({ text: w.text, t0: w.t0, t1: w.t1, group: b.group, glyphs: b.glyphs, width: b.width, home: new THREE.Vector3() });
    }
    this.t2 = L2.t0;
    // line 3: the pangram, italic, torn into the disk
    for (const w of L3.words) {
      const b = buildWord(serifI, w.text, 0.42, 0, { lineFreq: 26 });
      this.group.add(b.group);
      this.s3.push({ text: w.text, t0: w.t0, t1: w.t1, group: b.group, glyphs: b.glyphs, width: b.width, home: new THREE.Vector3() });
    }
    this.t3 = L3.t0;
    this.tStop = lines[3]?.t0 ?? this.tStop;
    const word = (l: typeof L2, re: RegExp, d: number) => l.words.find((w) => re.test(w.text))?.t0 ?? d;
    this.tIt = L1.t0;
    this.tWorld = word(L2, /^world/i, this.tWorld);
    this.tDot = word(L2, /^dot/i, this.tDot);
  }

  /** camera orbit angle (radians) around the hole at time t */
  camAngle(t: number) {
    return -1.35 + 0.16 * (t - this.t2) + 0.11 * Math.max(0, t - this.t3) ** 1.6;
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const portrait = cin.portrait;
    const tp = this.tPeriod;
    const tc = this.tCollapse;
    // collapse progress
    const col = easeInOutCubic(seg(t, tc, tc + 0.9));
    const diskOn = smooth(seg(t, tc + 0.35, tc + 1.4));
    const rs = lerp(0.0015, RS, col);
    // how much the dot has gathered: one step per word as its threads land
    let gathered = 0;
    let arrive = 0;
    this.s1.forEach((w) => {
      const land = w.t0 + 0.38;
      gathered += smooth(seg(t, land - 0.1, land + 0.2));
      arrive += Math.exp(-Math.max(0, t - land) / 0.12) * (t >= land ? 1 : 0);
    });
    const g01 = gathered / this.s1.length;
    const invert = seg(t, tc - 0.05, tc + 0.15);
    const flash = Math.exp(-Math.max(0, t - tc) / 0.09) * (t >= tc ? 1 : 0);
    const dotGlow = (1.2 + 2.2 * g01 + 1.6 * arrive) * (1 - invert) + 4 * flash;
    const dotR = 0.05 * (1 + 0.5 * g01 + 0.15 * arrive) * (1 - easeInOutCubic(seg(t, tc - 0.02, tc + 0.14)));
    const late = seg(t, this.t3, this.tStop);
    this.sing.update({
      center: C,
      rs,
      disk: diskOn * (1 + 0.35 * late),
      rin: 3.0,
      rout: 10.5,
      spin: 1 + 1.4 * late * late,
      gridY: -1.25,
      gridDepth: lerp(0, 2.6, col),
      gridWidth: 1.7,
      gridStep: 0.62,
      grid: 0.85 + 0.15 * col,
      swirl: lerp(0, 1.5, col) + 1.2 * late * late,
      dotGlow,
      dotR,
      ring: 1,
      stars: 0.6,
      fog: 0.06,
      t,
    });
    // ---------------------------------------------------------- camera
    const k0 = this.s1[0];
    let pos: THREE.Vector3;
    let look: THREE.Vector3;
    let fov = portrait ? 48 : 34;
    let focus = 3;
    let aperture = 0.05;
    let roll = 0;
    // B1: a 3/4 view down the sentence toward the glowing dot; rack focus onto each new word
    let cur = k0.home.clone();
    let prog = 0;
    this.s1.forEach((w, i) => {
      const u = smooth(seg(t, w.t0 - 0.15, w.t0 + 0.35));
      cur.lerp(w.home, u);
      prog = Math.max(prog, (i + u) / this.s1.length);
    });
    const pv = portrait ? 1 : 0;
    const b1Pos = new THREE.Vector3(lerp(-8.4, -6.2, smooth(prog)) + pv * 1.2, 0.62 + 0.04 * Math.sin(t * 0.7), lerp(3.1, 3.4, prog) + pv * 2.2);
    const b1Look = new THREE.Vector3(lerp(-3.4, -2.2, smooth(prog)) + pv * lerp(1.2, 1.6, smooth(prog)), 0.25, 0);
    const b1Focus = b1Pos.distanceTo(cur);
    // B2/B3: orbit the hole
    const ang = this.camAngle(t);
    const orbR = (lerp(8.2, 5.4, late) - 0.8 * smooth(seg(t, this.tStop - 0.8, this.tStop)) * 3) * (portrait ? 1.3 : 1);
    const orbH = lerp(2.6, 0.75, smooth(late));
    const b2Pos = new THREE.Vector3(C.x + orbR * Math.cos(ang), orbH, C.z + orbR * Math.sin(ang));
    const b2Look = new THREE.Vector3(C.x, lerp(-0.1, 0.1, late), C.z);
    const tr = easeInOutCubic(seg(t, tc - 0.15, tc + 1.45));
    pos = b1Pos.clone().lerp(b2Pos, tr);
    look = b1Look.clone().lerp(b2Look, tr);
    // the crane-up arcs over rather than cutting through
    pos.y += Math.sin(tr * Math.PI) * 3.2;
    fov = lerp(portrait ? 52 : 32, portrait ? 58 : 40, tr);
    focus = lerp(b1Focus, pos.distanceTo(C) - 2.2, tr);
    aperture = lerp(0.035, 0.028, tr);
    roll = noise1(t * 0.3, 4) * 0.03 + late * late * 0.12 * Math.sin(t * 0.8);
    const sh = new THREE.Vector3(noise1(t * 7, 1), noise1(t * 6.3, 2), 0).multiplyScalar(0.004 + 0.03 * flash + 0.02 * late * late);
    pos.add(sh);
    cin.shot(pos, look, { fov, focus, aperture, roll });
    // ---------------------------------------------------------- sentence 1
    this.threads.clear();
    let ti = 0;
    const warm = new THREE.Vector3();
    this.s1.forEach((w, wi) => {
      // capture into orbit
      const tcap = tc + 0.05 + wi * 0.07;
      const cap = easeInOutCubic(seg(t, tcap, tcap + 1.25));
      const R = 1.25 + 0.3 * ((wi * 3) % 7);
      const phi0 = this.camAngle(tcap) + Math.PI * 0.35 + wi * (Math.PI * 2 / 7) * 1.0;
      const om = 1.55 / Math.pow(R / 1.5, 1.5);
      const phiOrb = phi0 + (t - tcap) * om * (1 + 0.5 * late);
      const orbit = new THREE.Vector3(C.x + R * Math.cos(phiOrb), 0.05 + 0.05 * Math.sin(wi * 2.3), C.z + R * Math.sin(phiOrb));
      // spiral path between home and orbit
      const pos = w.home.clone().lerp(orbit, cap);
      pos.y += Math.sin(cap * Math.PI) * 0.6;
      w.group.position.copy(pos);
      // orientation: faces +z at home; faces outward along the orbit
      const toCam = (pos.x - orbit.x) * Math.cos(phiOrb) + (pos.z - orbit.z) * Math.sin(phiOrb);
      const face = toCam >= 0 ? 0 : Math.PI;
      let thT = Math.PI / 2 - phiOrb + face;
      thT = Math.atan2(Math.sin(thT), Math.cos(thT));
      const th = lerp(0, thT, cap);
      w.group.rotation.set(0, th, 0);
      const stretch = 1 + 0.6 * late * late * (1 - R / 3);
      w.group.scale.set(stretch, 1, 1);
      // parked when the pangram arrives: each word sinks flat into the disk and dissolves
      const park = smooth(seg(t, this.t3 - 0.2 + wi * 0.04, this.t3 + 0.55 + wi * 0.04));
      if (park > 0) {
        w.group.position.y = lerp(w.group.position.y, 0.0, park);
        w.group.scale.set(stretch * (1 + 0.8 * park), 1 - 0.85 * park, 1);
      }
      const fall = park;
      w.group.visible = t > w.t0 - 0.2 && park < 0.98;
      w.glyphs.forEach((g, gi) => {
        const a = w.t0 - 0.04 + gi * 0.028;
        const u = easeOutExpo(clamp01((t - a) / 0.45));
        g.mesh.position.set(g.home.x, g.home.y - 0.22 * (1 - u), g.home.z + 0.15 * (1 - u));
        g.mesh.rotation.x = (1 - u) * 0.6;
        g.mat.uniforms.uOpacity.value = u * (1 - fall);
        g.mat.transparent = u * (1 - fall) < 1;
        const hot = Math.exp(-Math.max(0, t - a) / 0.25) * (t >= a ? 1 : 0);
        g.mat.uniforms.uHot.value = hot * 1.4;
        g.mat.uniforms.uHotCol.value.setRGB(0.5, 0.75, 1.4);
        // lit by the dot / disk
        g.mat.uniforms.uPtPos.value.copy(C);
        const pl = 0.25 + 1.4 * g01 * (1 - invert) + 2.6 * diskOn;
        g.mat.uniforms.uPtCol.value.setRGB(0.95 * pl, 0.9 * pl, 0.85 * pl);
        g.mat.uniforms.uPtRange.value = 3.5;
        g.mat.uniforms.uEmit.value = 0.6 * diskOn;
        g.mat.uniforms.uKeyAmt.value = 0.85;
        g.mat.uniforms.uFogD.value = 0.03;
      });
      // attention threads: arcs from each letter up and over into the period
      const reveal = easeOutExpo(clamp01((t - (w.t0 + 0.02)) / 0.42));
      const fade = 1 - smooth(seg(t, tc - 0.05, tc + 0.5));
      if (t > w.t0 && fade > 0) {
        w.glyphs.forEach((g, gi) => {
          for (let k = 0; k < 2; k++) {
            if (ti >= this.threads.n) return;
            if (k === 1 && hash(gi * 7.7 + wi) > 0.45) continue;
            const p0 = g.mesh.getWorldPosition(warm).clone();
            p0.x += 0.05;
            p0.y += this.size1 * 1.05;
            const d = C.x - p0.x;
            const hgt = 0.18 + 0.2 * Math.abs(d) * (0.6 + 0.5 * hash(gi * 3.3 + wi * 11 + k));
            const zoff = (hash(gi + wi * 7 + k * 13) - 0.5) * 0.5 * Math.abs(d) * 0.35;
            const p1 = new THREE.Vector3(p0.x + d * 0.1, p0.y + hgt, p0.z + zoff);
            const p2 = new THREE.Vector3(C.x - d * 0.18, C.y + hgt * 0.85, C.z + zoff * 0.6);
            const p3 = new THREE.Vector3(C.x, C.y + 0.02, C.z);
            this.threads.set(ti++, p0, p1, p2, p3, {
              alpha: (0.5 + 0.5 * hash(gi * 1.7 + wi)) * fade * (k === 0 ? 1 : 0.45),
              width: k === 0 ? 2.2 : 1.3,
              reveal,
              phase: hash(gi * 5.1 + wi * 2.3 + k),
              hue: hash(gi + wi * 3 + k * 5) > 0.7 ? 0.8 : 0.1,
              pulse: 0.7,
              speed: 0.9,
              taper: 1,
            });
          }
        });
      }
    });
    // ---------------------------------------------------------- line 2: the ring
    // "BUILDS A WORLD" arches over the hole on the far side (facing inward);
    // "ON THE DOT AT THE END" curves under it on the near side (facing out)
    const ringA = this.camAngle(t) - 0.12 * (t - this.t2) + (cin.portrait ? RING_PORTRAIT_PHASE : 0);
    const split = this.s2.length; // the whole line arches over the far side (the lyric lives below)
    const far = this.s2.slice(0, split);
    const nearW = this.s2.slice(split);
    const ringK = cin.portrait ? RING_PORTRAIT_SCALE : 1;
    const gapW = 0.3 * ringK;
    const arcLen = (ws: Word[]) => ws.reduce((s, w) => s + w.width * ringK, 0) + gapW * (ws.length - 1);
    let letterIndex = 0;
    const place = (ws: Word[], isFar: boolean) => {
      letterIndex = 0;
      const R = isFar ? 4.7 : 3.0;
      const span = arcLen(ws) / R;
      let s0 = 0;
      ws.forEach((w, wi) => {
        w.group.visible = t > w.t0 - 0.15;
        w.group.position.copy(C);
        w.group.rotation.set(0, 0, 0);
        w.glyphs.forEach((g, gi) => {
          const sLetter = s0 + (g.home.x + w.width / 2) * ringK;
          let phi = isFar ? ringA + Math.PI - span / 2 + sLetter / R : ringA + span / 2 - sLetter / R;
          const a = w.t0 - 0.05 + gi * 0.03;
          const u = spring(t, a, 2.4, 0.5);
          const baseY = isFar ? 1.05 : -0.78;
          let y = lerp(baseY - 1.6, baseY, u);
          // parked as the pangram arrives: letters sink back under the grid, staggered
          const order = (isFar ? 0 : 14) + letterIndex++;
          const pk = easeInOutCubic(seg(t, this.t3 - 0.25 + order * 0.018, this.t3 + 0.35 + order * 0.018));
          y = lerp(y, baseY - 2.2, pk);
          const cu = pk;
          const ce = 0;
          const Rr = R;
          g.mesh.position.set(Math.cos(phi) * Rr, y, Math.sin(phi) * Rr);
          const faceIn = isFar;
          g.mesh.rotation.set(0, faceIn ? -Math.PI / 2 - phi : Math.PI / 2 - phi, 0);
          g.mat.uniforms.uOpacity.value = clamp01((t - a) / 0.12) * (1 - smooth(seg(cu, 0.5, 1)));
          g.mat.transparent = g.mat.uniforms.uOpacity.value < 1;
          const hot = Math.exp(-Math.max(0, t - a) / 0.3) * (t >= a ? 1 : 0);
          g.mat.uniforms.uHot.value = hot * 1.6;
          g.mat.uniforms.uHotCol.value.setRGB(0.6, 0.8, 1.4);
          g.mat.uniforms.uPtPos.value.copy(C);
          const pl = isFar ? 3.2 : 1.2;
          g.mat.uniforms.uPtCol.value.setRGB(pl * diskOn, 0.96 * pl * diskOn, 0.92 * pl * diskOn);
          g.mat.uniforms.uPtRange.value = 6;
          g.mat.uniforms.uKeyAmt.value = isFar ? 0.35 : 1.0;
          const sz = (isFar ? 0.62 : 0.4) * ringK;
          g.mesh.scale.set(sz * (1 + 3.5 * ce * ce), sz * (1 - 0.6 * ce), sz);
          g.mesh.visible = cu < 1;
          void wi;
        });
        s0 += w.width * ringK + gapW;
      });
    };
    place(far, true);
    place(nearW, false);
    // ---------------------------------------------------------- line 3: the pangram
    this.s3.forEach((w, wi) => {
      const life = (t - (w.t0 - 0.1)) / 2.0;
      w.group.visible = life > 0 && life < 1;
      if (!w.group.visible) return;
      const u = clamp01(life);
      // enter at the side of the hole (readable), swing across the near side, dive in
      const ca = this.camAngle(t);
      const side = wi % 2 === 0 ? 1 : -1;
      const phi = ca + side * lerp(1.55, 0.2, Math.pow(u, 0.9));
      const R = lerp(3.7, 0.35, Math.pow(u, 1.8));
      const y = lerp(1.0 - (wi % 3) * 0.3, 0.04, Math.pow(u, 1.2));
      w.group.position.set(C.x + R * Math.cos(phi), y, C.z + R * Math.sin(phi));
      // readable: faces the camera, leaning into its orbit as it is pulled in
      w.group.quaternion.copy(cin.camera.quaternion);
      w.group.rotateZ(side * 0.45 * u * u);
      const st = 1 + 4 * Math.pow(u, 3.5);
      w.group.scale.set(st, 1 - 0.6 * Math.pow(u, 3), 1);
      w.glyphs.forEach((g, gi) => {
        const a = w.t0 - 0.06 + gi * 0.025;
        g.mat.uniforms.uOpacity.value = clamp01((t - a) / 0.1) * (1 - smooth(seg(u, 0.85, 1)));
        g.mat.transparent = true;
        g.mat.uniforms.uHot.value = Math.pow(u, 2.5) * 3.0 + Math.exp(-Math.max(0, t - a) / 0.2) * (t >= a ? 1.2 : 0);
        g.mat.uniforms.uEmit.value = 0.25;
        g.mat.uniforms.uHotCol.value.setRGB(0.4, 0.65, 1.3);
        g.mat.uniforms.uPtPos.value.copy(C);
        g.mat.uniforms.uPtCol.value.setRGB(2.4, 2.3, 2.2);
        g.mat.uniforms.uPtRange.value = 4;
        g.mat.uniforms.uKeyAmt.value = 0.5;
      });
    });
    this.threads.commit(t);
    this.dust.update(t);
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.bloomRadius = GRADE.bloomRadius;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.aberration = GRADE.aberration + 2 * flash;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.lift = [...GRADE.lift];
    G.fade = 1 - smooth(seg(t, FADE_IN_FROM, FADE_IN_TO));
    cin.scene.background = new THREE.Color(0x000000);
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const a = clamp01((t - HUD_IN) / 0.5) * (1 - seg(t, this.tStop - 0.15, this.tStop));
    frameMarks(cin.hud, cin.W, cin.H, 0.6 * a);
    if (cin.portrait && HOLE_SHADE_ON && a > 0) {
      const S = HOLE_LYRIC_SHADE;
      const c = cin.hud;
      const rx = cin.W * S.rx;
      const sa = S.a * a;
      c.save();
      c.translate(cin.W / 2, cin.H * S.y);
      c.scale(1, (cin.H * S.ry) / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(2,3,6,${sa})`);
      g.addColorStop(0.55, `rgba(2,3,6,${sa * 0.6})`);
      g.addColorStop(1, 'rgba(2,3,6,0)');
      c.fillStyle = g;
      c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
      c.restore();
    }
    this.finding(ctx, t, a);
  }

  /** the plate that says what the hole is (FINDING, copy.ts BRIDGE.hole) */
  finding(ctx: SectionCtx, t: number, a: number) {
    const { cin } = ctx;
    const c = cin.hud;
    const F = FINDING;
    const P = cin.portrait;
    const L = F.l;
    const Pp = F.p;
    const H = BRIDGE.hole;
    const t1 = this.tIt + F.in;
    const t2 = this.tWorld;
    const t3 = this.t3;
    // a row's alpha over its page [from, to): fades in after the previous text has faded out (a dip, never a crossfade)
    const page = (from: number, to: number, dipIn = true) =>
      smooth(seg(t, from + (dipIn ? F.fadeOut : 0), from + (dipIn ? F.fadeOut : 0) + F.fadeIn)) * (1 - smooth(seg(t, to, to + F.fadeOut)));
    const tick = t >= this.tDot;
    // row 1: the header (page 1 and the start of page 2), the tag from "dot", the no-period line on page 3
    const rows1: [string, number, string][] = [
      [H.found, page(t1, this.tDot, false), HUD.dim],
      [H.tag, page(this.tDot, t3), HUD.blue],
      [H.noPeriod, page(t3, this.tStop - 0.15), HUD.dim],
    ];
    // row 2: the finding, then UNDERSTOOD (0.000 -> 0.001 on "dot"), then what a missing period does
    const settle = smooth(seg(t, this.tDot, this.tDot + F.tickSettle));
    const rows2: [string, number, string, boolean][] = [
      [H.finding, page(t1, t2, false), HUD.bone, false],
      [H.understood(tick ? '0.001' : '0.000'), page(t2, t3), tick ? mixHex(HUD.blue, HUD.bone, settle) : HUD.bone, true],
      [H.worse, page(t3, this.tStop - 0.15), HUD.bone, false],
    ];
    const vis = Math.max(...rows1.map((r) => r[1]), ...rows2.map((r) => r[1])) * a;
    if (vis <= 0.01) return;
    const W = cin.W;
    const box1: FitBox = P ? { x: Pp.side, y: Pp.y1 - Pp.h1 / 2, w: W - 2 * Pp.side, h: Pp.h1 } : { x: W - L.right - L.w, y: L.y1 - L.h1 / 2, w: L.w, h: L.h1 };
    const box2: FitBox = P ? { x: Pp.side, y: Pp.y2 - Pp.h2 / 2, w: W - 2 * Pp.side, h: Pp.h2 } : { x: W - L.right - L.w, y: L.y2 - L.h2 / 2, w: L.w, h: L.h2 };
    const align = P ? 'center' : 'right';
    // the scrim: only as the camera pushes into the disk's haze on "lazy dog" (before that the plate sits on black, and
    // a scrim would only dim the ring's type), centred on the plate, soft-edged
    const scrim = F.scrim * a * rows2[2][1] * smooth(seg(t, this.tStop - 1.6, this.tStop - 1.0));
    if (scrim > 0.01) {
      const cx = P ? W / 2 : W - L.right - 460;
      const cy = P ? (Pp.y1 + Pp.y2) / 2 : (L.y1 + L.y2) / 2;
      const rx = P ? W * 0.55 : 720;
      const ry = P ? 230 : 120;
      c.save();
      c.translate(cx, cy);
      c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx);
      g.addColorStop(0, `rgba(2,3,6,${scrim})`);
      g.addColorStop(1, 'rgba(2,3,6,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, rx, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    for (const [s, k, col] of rows1) {
      if (k * a <= 0.01) continue;
      c.save();
      c.globalAlpha = k * a;
      c.fillStyle = col;
      const r = fitText(c, s, box1, { id: 'grown/bridge/finding-1', family: 'Martian Mono', weight: 500, maxSize: P ? Pp.s1 : L.s1, minSize: 12, align, upper: true, tracking: 0.04, padding: 0, maxLines: 1 });
      drawFitted(c, r);
      c.restore();
    }
    for (const [s, k, col, big] of rows2) {
      if (k * a <= 0.01) continue;
      c.save();
      c.globalAlpha = k * a;
      c.fillStyle = col;
      const r = fitText(c, s, box2, {
        id: big ? 'grown/bridge/finding-understood' : 'grown/bridge/finding-2',
        family: 'Martian Mono',
        weight: big ? 300 : 400,
        maxSize: big ? (P ? Pp.sU : L.sU) : P ? Pp.s2 : L.s2,
        minSize: 14,
        align,
        upper: true,
        padding: 0,
        lineHeight: 1.3,
        maxLines: big || !P ? 1 : 2,
      });
      drawFitted(c, r);
      c.restore();
    }
  }
}

/** a colour between two '#rrggbb' colours */
function mixHex(a: string, b: string, k: number) {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const ch = (i: number) => Math.round(lerp(p(a, i), p(b, i), clamp01(k)));
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}
