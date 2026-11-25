import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { CrackingShoggoth } from './bridge-shog.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { blockFont, blockMaterial, type BlockFont, type BlockMaterial } from '../../../heroes/blocktype.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hash, lerp, noise1, seg, smooth, spring } from '../../../kit/anim.ts';
import { HUD, callout, frameMarks } from '../../../hud.ts';
import { SHARED, TOWER } from '../copy.ts';
import { eyeTag, tagK } from './tags.ts';

/**
 * drop3: THE TOWER. "We don't know what we made", chanted once a bar, builds
 * a tower of the phrase: each repetition is a ring of extruded letters that
 * slams down onto the last, word by word on the sung onsets, each ring bigger
 * and brighter, the rings turning against each other like the tumblers of a
 * lock nobody has the key to. Behind it the shoggoth rises, colossal, one eye
 * opening per chant. In the tail the letters shake loose, turn into DNA
 * (A C G T) and fall like sparks into the dark.
 *
 * Lyrics: "We don't know what we made" ×9: tier 0 is the last ch3 line (it
 * slams in on the drop's downbeat), then every sung drop3 line (198.55 …
 * 212.52). The tail (215 s on) is the backing chant under the DNA rain.
 * On-screen words: copy.ts TOWER (+ SHARED.eyeLabels). Edit map: ../EDIT.md.
 */

/** the phrase each ring spells, and the letters they turn into (copy.ts) */
const PHRASE = TOWER.phrase;
const DNA = TOWER.dna;

// ---------------------------------------------------------------- timing & tuning
/** the tower is complete this long after the last chant line ends */
const FULL_AFTER_LAST = 0.1;
/** the letters start to shake loose this long after the tower is complete, but never before SPILL_NOT_BEFORE */
const SPILL_AFTER_FULL = 0.5;
const SPILL_NOT_BEFORE = 215.0;
/**
 * How a letter falls into its ring (sweep 7, contact). It tips back (its top away from the
 * tower, about its own baseline) and barely rolls: a ring's letters sit only the tracking apart,
 * so the old free tumble (big rolls about the world axes) swung falling letters through their
 * neighbours ("'T K", "WHAT" tangled mid-air), and the landing dip (0.25 below rest) sank each
 * new ring into the one under it. Now it lands on the ring and rebounds up instead.
 */
const FALL_TIP = [0.45, 0.9]; // radians at the top of the fall (min, + hash x range), outward only
const FALL_ROLL = 0.06; // radians either way at the top of the fall
const LAND_REBOUND = 0.25; // the spring's overshoot, kept only above the rest line
/** the tail: a letter shakes along its own radius, pops up and out, tips outward as it falls */
const SPILL_POP = [0.9, 1.2]; // upward speed (min, + hash x range)
const SPILL_OUT = [2.0, 2.5]; // outward speed (min, + hash x range)
/** `?towerkeep=0` on the studio URL (or `--q '&towerkeep=0'` on a render) shows the fall as it was: letters drop through the read-along row */
const CAPTION_KEEPOUT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('towerkeep') !== '0';
/**
 * The read-along row's keep-out (sweep 10 round 4). A letter falls into its ring from far above, and in the tall frame the
 * camera looks up from the floor, so that fall crossed the caption row: a blurred "DE" sat on the row's "WE" (199.9), blocks
 * touched "MADE" (200.45, 207.2). Now a falling letter stays in the dark while any of it is above `bottom` (a fraction of the
 * frame's height, just under the row) and comes out of the dark over the next `soft` of the frame as it falls clear. Landed
 * letters are never touched, and the last `landBy` of the fall is always fully drawn, so nothing can land unseen.
 * `portrait` / `wide` switch it per aspect (16:9's row is narrower and the letters pass beside it: off).
 */
const CAPTION_KEEPOUT = { portrait: true, wide: false, bottom: 0.175, soft: 0.07, landBy: 0.2, radius: 0.75 };
/** which shoggoth eye opens on each chant, in order (eye 0, the big one, last) */
const EYE_ORDER = [1, 2, 4, 3, 5, 6, 7, 8, 0];
/** the storm grade; kick, snare and the entrance hit ride on it in update */
const GRADE = {
  exposure: 1.0,
  bloom: 0.32,
  bloomRadius: 0.9,
  halation: 0.2,
  vignette: 0.5,
  aberration: 0.8,
  grain: 0.075,
  saturation: 0.95,
  contrast: 1.1,
  flashColor: [0.8, 0.88, 1.0] as [number, number, number],
};

interface TLetter {
  mesh: THREE.Mesh;
  mat: BlockMaterial;
  tier: number;
  word: number;
  /** arc position of the letter's centre (cap units, unscaled) and width */
  s: number;
  w: number;
  tLand: number;
  tDrop: number;
  dna: THREE.BufferGeometry;
  geo: THREE.BufferGeometry;
  seed: number;
}

interface Tier {
  i: number;
  h: number;
  R: number;
  y: number;
  t0: number;
  t1: number;
  words: number[];
  emit: number;
  dir: number;
}

interface Spark {
  t0: number;
  p0: THREE.Vector3;
  v0: THREE.Vector3;
  life: number;
  size: number;
  spin: THREE.Vector3;
  kind: number;
}

export class Tower {
  group = new THREE.Group();
  atmo = new Atmosphere();
  dust!: Dust;
  shog = new CrackingShoggoth();
  core!: THREE.Mesh;
  floor!: THREE.Mesh;
  font!: BlockFont;
  tiers: Tier[] = [];
  letters: TLetter[] = [];
  sparks: Spark[] = [];
  sparkMeshes: THREE.InstancedMesh[] = [];
  sparkMat!: BlockMaterial;
  sparkAttr: THREE.InstancedBufferAttribute[] = [];
  /** fallbacks (section range, tower complete, spill start); all set from the clock in setup */
  t0 = 198.31;
  t1 = 218.53;
  tFull = 214.4;
  tSpill = 215.0;
  width = 1;
  topY = 0;

  async setup(ctx: SectionCtx) {
    const g = ctx.group;
    g.add(this.group);
    this.font = await blockFont({ depth: 0.5, bevel: 0.03, curveSegments: 5, bevelSegments: 1 });
    const dnaFont = this.font;
    this.group.add(this.atmo.mesh);
    this.dust = new Dust(ctx.cin.lensUniforms, 2200, new THREE.Vector3(60, 40, 60), new THREE.Color(0.45, 0.65, 1.0));
    this.dust.mat.uniforms.uAmt.value = 0.6;
    this.group.add(this.dust.points);
    this.group.add(this.shog.mesh);
    this.shog.fogK = 0.006;
    [this.t0, this.t1] = ctx.clock.range(ctx.id);
    // a column of Cherenkov light up the tower's core, seen through the letters
    const coreMat = new THREE.ShaderMaterial({
      uniforms: { uH: { value: 1 }, uAmt: { value: 1 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vN; varying vec3 vW; void main(){ vL = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */ `
        uniform float uH, uAmt, uTime; varying vec3 vL; varying vec3 vN; varying vec3 vW;
        ${NOISE}
        void main(){
          vec3 v = normalize(cameraPosition - vW);
          float edge = pow(abs(dot(normalize(vN), v)), 2.0);
          float y = vL.y;
          float top = 1.0 - smoothstep(uH - 1.0, uH + 0.5, y);
          float flow = 0.6 + 0.4*fbm3(vec3(vL.x*2.0, y*0.8 - uTime*3.0, vL.z*2.0));
          vec3 col = vec3(0.3, 0.55, 1.2) * edge * top * flow * uAmt;
          gl_FragColor = vec4(col, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cg = new THREE.CylinderGeometry(0.7, 0.9, 40, 24, 1, true);
    cg.translate(0, 20, 0);
    this.core = new THREE.Mesh(cg, coreMat);
    this.core.frustumCulled = false;
    this.group.add(this.core);
    // the ground: an engraved grid fading into the storm
    const floorMat = new THREE.ShaderMaterial({
      uniforms: { uGlow: { value: 1 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */ `
        uniform float uGlow, uTime; varying vec3 vW;
        float gl(float x, float w){ float f = abs(fract(x) - 0.5); float aa = fwidth(x)*1.2; return 1.0 - smoothstep(w - aa, w + aa, f); }
        void main(){
          vec2 p = vW.xz;
          float r = length(p);
          // polar grid centred on the tower: rings + spokes
          float ring = gl(r * 0.5, 0.012);
          float spoke = gl(atan(p.y, p.x) / 6.2831 * 72.0, 0.02) * smoothstep(3.0, 6.0, r);
          float L = max(ring, spoke*0.6);
          if(r > 44.0) discard;
          float fall = exp(-r*0.035) * (1.0 - smoothstep(30.0, 44.0, r));
          float near = smoothstep(2.0, 9.0, length(cameraPosition.xz - p));
          vec3 col = vec3(0.93, 0.89, 0.82) * L * 0.3 * fall * near + vec3(0.24, 0.48, 1.0) * uGlow * 0.5 * exp(-r*0.25);
          float d = length(cameraPosition - vW);
          col *= exp(-d*0.012);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), floorMat);
    this.floor.position.y = -0.05;
    this.floor.frustumCulled = false;
    floorMat.depthWrite = false;
    this.floor.renderOrder = -5;
    this.group.add(this.floor);
    // the chant: the last ch3 line (tier 0, already sung) + every sung drop3 line
    const ch3 = ctx.clock.linesIn('ch3');
    const pre = ch3[ch3.length - 1];
    const lines = [pre, ...ctx.clock.linesIn(ctx.id).filter((l) => l.detected !== false)].filter(Boolean);
    const { xs, width } = this.font.layout(PHRASE, 0.06);
    this.width = width;
    // word index per character
    const wordOf: number[] = [];
    let wi = 0;
    for (let i = 0; i < PHRASE.length; i++) {
      if (PHRASE[i] === ' ') wi++;
      wordOf.push(wi);
    }
    let y = 0;
    lines.forEach((l, i) => {
      const h = 1.0 + 0.13 * i;
      const R = (width * h * 1.18) / (Math.PI * 2);
      const words = l.words.map((w) => w.t0);
      // tier 0 was sung in the chorus: it slams in on the drop's downbeat
      const t0 = i === 0 ? this.t0 : l.t0;
      const tier: Tier = { i, h, R, y, t0, t1: l.t1, words: i === 0 ? words.map(() => this.t0) : words, emit: i / Math.max(1, lines.length - 1), dir: i % 2 ? -1 : 1 };
      this.tiers.push(tier);
      y += h * 1.12;
      [...PHRASE].forEach((ch, ci) => {
        if (ch === ' ') return;
        const w = this.font.adv(ch);
        const geo = this.font.glyph(ch);
        const mode = i < 3 ? 1 : i < 7 ? 0 : 2;
        const mat = blockMaterial({ mode, lineFreq: 16, fogDensity: 0.01, rimAmt: 0.9 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        this.group.add(mesh);
        const word = wordOf[ci];
        const wt = tier.words[Math.min(word, tier.words.length - 1)];
        const seed = i * 57 + ci;
        this.letters.push({
          mesh,
          mat,
          tier: i,
          word,
          s: xs[ci] + w / 2,
          w,
          tLand: wt + ci * 0.004,
          tDrop: 0,
          dna: dnaFont.glyph(DNA[Math.floor(hash(seed * 1.7) * 4)]),
          geo,
          seed,
        });
      });
    });
    this.topY = y;
    this.tFull = lines[lines.length - 1].t1 + FULL_AFTER_LAST;
    this.tSpill = Math.max(this.tFull + SPILL_AFTER_FULL, SPILL_NOT_BEFORE);
    // detach times: top tiers first, a cascade down the tower
    for (const L of this.letters) {
      const T = this.tiers[L.tier];
      const k = 1 - T.y / this.topY;
      L.tDrop = this.tSpill + k * 1.7 + hash(L.seed * 3.3) * 0.35;
    }
    // sparks: small DNA letters, bursts on each landing + a rain in the tail
    const sparks: Spark[] = [];
    for (const L of this.letters) {
      if (hash(L.seed * 9.1) > 0.35) continue;
      const T = this.tiers[L.tier];
      for (let k = 0; k < 2; k++) {
        const sd = L.seed * 13 + k;
        // born at the landing letter's foot (where the ring has turned to when it lands)
        const phi = this.rotAt(T, L.tLand) - (L.s * T.h) / T.R;
        const p0 = new THREE.Vector3(Math.cos(phi) * T.R, T.y + 0.1, Math.sin(phi) * T.R);
        const out = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
        const v0 = out.multiplyScalar(2 + 4 * hash(sd)).add(new THREE.Vector3((hash(sd + 1) - 0.5) * 3, 1.5 + 4 * hash(sd + 2), (hash(sd + 3) - 0.5) * 3));
        sparks.push({ t0: L.tLand, p0, v0, life: 1.2 + hash(sd + 4), size: 0.12 + 0.12 * hash(sd + 5), spin: new THREE.Vector3(hash(sd + 6) * 8, hash(sd + 7) * 8, hash(sd + 8) * 8), kind: Math.floor(hash(sd + 9) * 4) });
      }
    }
    for (let i = 0; i < 700; i++) {
      const sd = 9000 + i * 7;
      const tier = this.tiers[Math.floor(hash(sd) * this.tiers.length)];
      const phi = hash(sd + 1) * Math.PI * 2;
      const p0 = new THREE.Vector3(Math.cos(phi) * tier.R, tier.y + tier.h * hash(sd + 2), Math.sin(phi) * tier.R);
      const out = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
      const v0 = out.multiplyScalar(0.5 + 3 * hash(sd + 3)).add(new THREE.Vector3(0, 0.5 + 2 * hash(sd + 4), 0));
      const t0 = this.tSpill + (1 - tier.y / this.topY) * 1.7 + hash(sd + 5) * 1.6;
      sparks.push({ t0, p0, v0, life: 2.5 + 1.5 * hash(sd + 6), size: 0.14 + 0.22 * hash(sd + 7), spin: new THREE.Vector3(hash(sd + 8) * 6, hash(sd + 9) * 6, hash(sd + 10) * 6), kind: Math.floor(hash(sd + 11) * 4) });
    }
    this.sparks = sparks;
    this.sparkMat = blockMaterial({ mode: 2, instanced: true, rimAmt: 0.5, fogDensity: 0.01 });
    this.sparkMat.uniforms.uHotCol.value.setRGB(0.3, 0.6, 1.4);
    DNA.forEach((ch, k) => {
      const n = sparks.filter((s) => s.kind === k).length;
      const im = new THREE.InstancedMesh(this.font.glyph(ch), this.sparkMat, Math.max(1, n));
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 4), 4);
      im.geometry = im.geometry.clone();
      im.geometry.setAttribute('aInst', attr);
      im.frustumCulled = false;
      im.count = n;
      this.group.add(im);
      this.sparkMeshes.push(im);
      this.sparkAttr.push(attr);
    });
  }

  prepare(ctx: SectionCtx, t: number) {
    void ctx;
    void t;
  }

  /** per-tier rotation: each ring turns, alternating, faster once complete */
  rotAt(T: Tier, t: number) {
    return T.dir * (0.05 * (t - this.t0) + 0.12 * Math.max(0, t - this.tFull) ** 1.5) + T.i * 0.7;
  }

  /** the tower's live height (top of the highest landed tier) */
  builtY(t: number) {
    let y = this.tiers[0].h;
    for (const T of this.tiers) {
      const land = smooth(seg(t, T.words[0] - 0.1, T.words[T.words.length - 1] + 0.3));
      if (land > 0) y = lerp(y, T.y + T.h, land);
    }
    return y;
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin, clock } = ctx;
    const t = sub.t;
    const portrait = cin.portrait;
    const kick = clock.audio.kickP(t, 0.12);
    const snare = clock.audio.snareP(t, 0.1);
    const entry = easeOutExpo(seg(t, this.t0, this.t0 + 0.6));
    const full = smooth(seg(t, this.tFull - 0.2, this.tFull + 1.2));
    const tail = seg(t, this.tSpill, this.t1);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const tierRot = (T: Tier) => this.rotAt(T, t);
    // ---- letters
    let landingFlash = 0;
    /** letters still in the air this sub-frame (for the caption row's keep-out, applied once the camera is set) */
    const falling: { L: TLetter; c: THREE.Vector3; rad: number; fall: number }[] = [];
    for (const L of this.letters) {
      const T = this.tiers[L.tier];
      const s = T.h;
      const a = L.tLand;
      const fall = seg(t, a - 0.22, a);
      if (t < a - 0.22) {
        L.mesh.visible = false;
        continue;
      }
      L.mesh.visible = true;
      const settle = spring(t, a, 3.4, 0.38);
      const phi = tierRot(T) - L.s * s / T.R;
      // drop in from above, spinning into place
      const dropH = (1 - fall * fall) * (6 + 4 * hash(L.seed));
      let px = Math.cos(phi) * T.R;
      let pz = Math.sin(phi) * T.R;
      // lands on the ring below and rebounds up (never sinks into it)
      let py = T.y + dropH + (t >= a ? Math.max(0, (settle - 1) * LAND_REBOUND) : 0);
      // YXZ: x tips the letter about its own baseline (top outward), z rolls it in its own plane
      let tip = (1 - fall) * (FALL_TIP[0] + FALL_TIP[1] * hash(L.seed * 2.1));
      let roll = (1 - fall) * (hash(L.seed * 4.7) - 0.5) * 2 * FALL_ROLL;
      let sc = s;
      // tail: shake loose, turn into DNA, fall like a spark
      const dt = t - L.tDrop;
      let geo = L.geo;
      let hot = Math.exp(-Math.max(0, t - a) / 0.22) * (t >= a ? 1 : 0);
      if (t >= a && t < a + 0.05) landingFlash += 1;
      if (dt > -0.35) {
        // shaken along its own radius and up, never sideways into its neighbours
        const shake = clamp01((dt + 0.35) / 0.35) * 0.05 * T.h;
        const sr = noise1(t * 30 + L.seed, 1) * shake;
        px += Math.cos(phi) * sr;
        pz += Math.sin(phi) * sr;
        py += Math.abs(noise1(t * 27 + L.seed, 2)) * shake;
      }
      if (dt > 0) {
        geo = L.dna;
        const out = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
        const vv = SPILL_OUT[0] + SPILL_OUT[1] * hash(L.seed * 5.5);
        px += out.x * vv * dt;
        pz += out.z * vv * dt;
        // pops up and out first, so it clears the ring below before it falls past it
        py += (SPILL_POP[0] + SPILL_POP[1] * hash(L.seed * 6.6)) * dt - 4.9 * dt * dt;
        tip += dt * (2 + 4 * hash(L.seed * 7.7));
        roll += dt * (hash(L.seed * 8.8) - 0.5) * 2 * (1 + 2 * clamp01(dt / 0.3));
        sc = s * lerp(1, 0.45, clamp01(dt / 0.6));
        hot = Math.max(hot, Math.exp(-dt / 0.5) * 2.2);
      }
      L.mesh.geometry = geo;
      q.setFromEuler(e.set(tip, Math.PI / 2 - phi, roll, 'YXZ'));
      // letter origin is its left baseline: shift so the centre sits on the ring
      const center = new THREE.Vector3(px, py, pz);
      if (t < a) falling.push({ L, c: new THREE.Vector3(px, py + 0.5 * sc, pz), rad: CAPTION_KEEPOUT.radius * sc * Math.max(1, L.w), fall });
      v.set(-L.w * sc * 0.5, 0, 0).applyQuaternion(q);
      m.compose(center.add(v), q, new THREE.Vector3(sc, sc, sc));
      L.mesh.matrix.copy(m);
      L.mesh.matrixWorldNeedsUpdate = true;
      const U = L.mat.uniforms;
      U.uHot.value = hot * 1.6 + T.emit * 0.12 * kick;
      U.uHotCol.value.setRGB(0.3, 0.6, 1.4);
      U.uEmit.value = T.i >= 7 ? -0.35 + 0.25 * kick + 0.15 * full : T.emit * 0.1 * kick;
      U.uPtPos.value.set(0, this.builtY(t) + 3, 0);
      const early = Math.exp(-Math.max(0, t - this.t0) / 1.5) * (T.i < 2 ? 1 : 0);
      const pl = 0.6 + 1.2 * kick + 0.5 * full + 2.5 * early;
      if (T.i < 2) U.uEmit.value += 0.5 * early + 0.15;
      U.uPtCol.value.setRGB(0.5 * pl, 0.7 * pl, 1.3 * pl);
      U.uPtRange.value = 14;
      U.uKeyAmt.value = 0.8;
      U.uRim.value.setRGB(0.24, 0.48, 1.0);
      U.uRimAmt.value = 1.2;
      U.uOpacity.value = dt > 0 ? 1 - clamp01((dt - 1.6) / 0.6) : 1;
      L.mat.transparent = U.uOpacity.value < 1;
      L.mat.depthWrite = !L.mat.transparent;
    }
    // ---- sparks
    const counters = [0, 0, 0, 0];
    const sm = new THREE.Matrix4();
    for (const S of this.sparks) {
      const k = S.kind;
      const idx = counters[k]++;
      const im = this.sparkMeshes[k];
      const attr = this.sparkAttr[k];
      const age = t - S.t0;
      if (age < 0 || age > S.life) {
        sm.makeScale(0, 0, 0);
        im.setMatrixAt(idx, sm);
        attr.setXYZW(idx, 0, 0, 0, 0);
        continue;
      }
      const p = S.p0.clone().addScaledVector(S.v0, age);
      p.y -= 4.9 * age * age * 0.8;
      q.setFromEuler(e.set(S.spin.x * age, S.spin.y * age, S.spin.z * age, 'XYZ'));
      const sz = S.size * (1 - 0.5 * age / S.life);
      sm.compose(p, q, new THREE.Vector3(sz, sz, sz));
      im.setMatrixAt(idx, sm);
      const fade = 1 - age / S.life;
      attr.setXYZW(idx, 1.5 + 3 * fade, Math.min(1, fade * 2), 0, 1.5 * fade);
    }
    for (let k = 0; k < 4; k++) {
      this.sparkMeshes[k].instanceMatrix.needsUpdate = true;
      this.sparkAttr[k].needsUpdate = true;
    }
    // ---- the shoggoth rising behind
    const nChant = this.tiers.filter((T) => t >= T.words[0]).length;
    const rise = easeInOutCubic(seg(t, this.t0, this.tFull));
    const sink = smooth(seg(t, this.tSpill + 1.2, this.t1));
    const S = 12 + 3.5 * full;
    const A0 = 1.0;
    const D = 58;
    this.shog.noiseK = 1 / S;
    this.shog.update(t, {
      grow: 0.8 + 0.2 * rise,
      agitation: 0.65, // constant: the rig's tentacle phase is t*agitation
      pulse: kick,
      eyesOpen: 1,
      gaze: cin.camera.position,
      mask: 0,
      maskLift: 0,
      crack: 0,
      glow: 1.0 + 1.2 * kick + 0.8 * full,
      lines: 0.8,
      pos: { x: -Math.sin(A0) * D, y: lerp(-30, 13, rise) - 16 * sink, z: -Math.cos(A0) * D },
      scale: S,
      yaw: A0 + 0.15 * Math.sin(t * 0.2),
    });
    // one eye opens per chant (eye 0 last: the big one)
    const order = EYE_ORDER;
    const eu = this.shog.mat.uniforms.uEyeG.value as THREE.Vector4[];
    order.forEach((ei, k) => {
      const T = this.tiers[Math.min(k, this.tiers.length - 1)];
      const open = k < nChant ? easeOutExpo(seg(t, T.words[0], T.words[0] + 0.35)) : 0;
      eu[ei].w *= open * (1 - sink);
    });
    for (let ei = 9; ei < eu.length; ei++) eu[ei].w *= full * (1 - sink);
    this.dust.update(t);
    this.dust.mat.uniforms.uRise.value = 0.4 - 1.2 * tail;
    const A = this.atmo.mat.uniforms;
    A.uGlowDir.value.set(0, 0.35, -1).normalize();
    A.uGlowCol.value.setRGB(0.008 + 0.02 * kick, 0.016 + 0.04 * kick, 0.04 + 0.08 * kick).multiplyScalar(1 - 0.8 * tail);
    A.uTop.value.setRGB(0.003, 0.004, 0.008);
    A.uBottom.value.setRGB(0.0006, 0.0008, 0.0015);
    A.uMurk.value = 1.5;
    this.atmo.update(t);
    // ---- camera: cranes up with the tower, orbits; pulls back for the full reveal
    const by = this.builtY(t);
    const ang = 0.15 + 0.045 * (t - this.t0) + 0.2 * full;
    const r = lerp(portrait ? 14 : 10.5, portrait ? 46 : 38, full) + 0.45 * by;
    // low worm's-eye: the camera starts near the floor looking up at the first rings, and cranes with the tower
    const low = 1 - smooth(seg(t, this.t0 + 1.0, this.t0 + 6.0));
    const camY = lerp(lerp(Math.max(0.6, by - 3.2), 0.35, low) + 0.5 * Math.sin(t * 0.5) * (1 - low), this.topY * 0.35, full) - 5 * tail;
    const lookY = lerp(lerp(by - 0.2, by + 2.2, low), this.topY * 0.62, full) - 7 * tail * tail;
    const sh = new THREE.Vector3(noise1(t * 9, 1), noise1(t * 8.3, 2), noise1(t * 7.7, 3)).multiplyScalar(0.02 + 0.1 * kick + 0.2 * Math.min(1, landingFlash * 0.02));
    const pos = new THREE.Vector3(Math.sin(ang) * r, camY, Math.cos(ang) * r).add(sh);
    const look = new THREE.Vector3(0, lookY, 0);
    const roll = noise1(t * 0.35, 7) * 0.04 + (1 - entry) * 0.15;
    cin.shot(pos, look, { fov: (portrait ? 60 : 44) + 4 * kick + 10 * (1 - entry), focus: pos.distanceTo(new THREE.Vector3(0, lookY, 0)) - 2, aperture: lerp(0.06, 0.1, full), roll });
    // ---- the caption row's keep-out: a letter in the air is unseen until it has fallen clear of the read-along row
    if (CAPTION_KEEPOUT_ON && (portrait ? CAPTION_KEEPOUT.portrait : CAPTION_KEEPOUT.wide)) {
      const K = CAPTION_KEEPOUT;
      const tanHalf = Math.tan((cin.lens.fov * Math.PI) / 360);
      for (const F of falling) {
        const P = cin.project(F.c);
        if (!P.visible) continue;
        const radPx = (F.rad / (Math.max(0.5, cin.camera.position.distanceTo(F.c)) * tanHalf)) * cin.H * 0.5;
        const top = (P.y - radPx) / cin.H;
        const clear = smooth(seg(top, K.bottom, K.bottom + K.soft));
        const op = Math.max(clear, smooth(seg(F.fall, 1 - K.landBy, 1)));
        F.L.mat.uniforms.uOpacity.value = op;
        F.L.mat.transparent = op < 1;
        F.L.mat.depthWrite = !F.L.mat.transparent;
        F.L.mesh.visible = op > 0.002;
      }
    }
    ;(this.core.material as THREE.ShaderMaterial).uniforms.uH.value = by;
    ;(this.core.material as THREE.ShaderMaterial).uniforms.uAmt.value = (0.6 + 0.9 * kick + 0.5 * full) * (1 - tail);
    ;(this.core.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
    ;(this.floor.material as THREE.ShaderMaterial).uniforms.uGlow.value = (0.5 + 0.8 * kick) * (1 - tail);
    // ---- grade: the full blue storm
    const G = cin.grade;
    G.exposure = GRADE.exposure + 0.2 * kick;
    G.bloom = GRADE.bloom + 0.2 * kick;
    G.bloomRadius = GRADE.bloomRadius;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.aberration = GRADE.aberration + 2 * kick;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    // entrance: a hard white-blue hit on the downbeat, then the ring blazes
    const hitK = t >= this.t0 ? Math.exp(-(t - this.t0) / 0.12) : 0;
    G.flash = hitK * 0.6 + 0.05 * snare * (1 - tail);
    G.flashColor = [...GRADE.flashColor];
    G.exposure += 0.45 * Math.exp(-Math.max(0, t - this.t0) / 0.45);
    G.bloom += 0.4 * Math.exp(-Math.max(0, t - this.t0) / 0.6);
    G.fade = smooth(seg(t, this.t1 - 0.6, this.t1));
    cin.scene.background = new THREE.Color(0x010204);
  }

  /** does the line from the lens to `p` cross the wall of one of the first `n` rings? */
  behindRings(from: THREE.Vector3, p: THREE.Vector3, n: number) {
    for (let k = 1; k < 32; k++) {
      const u = k / 32;
      const x = from.x + (p.x - from.x) * u;
      const y = from.y + (p.y - from.y) * u;
      const z = from.z + (p.z - from.z) * u;
      for (const T of this.tiers.slice(0, n)) if (y >= T.y && y < T.y + T.h * 1.12 && x * x + z * z < T.R * T.R) return true;
    }
    return false;
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const c = cin.hud;
    frameMarks(c, cin.W, cin.H, 0.6);
    const n = this.tiers.filter((T) => t >= T.words[0]).length;
    const tail = seg(t, this.tSpill, this.t1);
    // eye callouts: one per chant, on the eyes that have a label
    const eyes = this.shog.eyesOnScreen(cin);
    EYE_ORDER.slice(0, n).forEach((ei, k) => {
      const E = eyes[ei];
      const lab = SHARED.eyeLabels[ei];
      if (!lab || !E || !E.visible || E.open < 0.2 || E.y > cin.H * 0.88 || E.y < 60 || E.x < 60 || E.x > cin.W - 60) return;
      // never circle an eye the rings stand in front of: the callout would point at letters
      if (this.behindRings(cin.camera.position, this.shog.last.eyes[ei].c, n)) return;
      const T = this.tiers[k];
      const a = clamp01((t - T.words[0] - 0.1) / 0.2) * clamp01(1 - (t - T.words[0] - 1.5) / 0.4);
      const right = E.x > cin.cx;
      // labels stay out of the lyric zone at the top
      eyeTag(c, cin.W, cin.H, E.x, E.y, 14 + E.r * 12, E.x + (right ? 140 : -140), Math.max(E.y - 60, cin.H * 0.34), lab, a * (1 - tail), ei === 0 ? HUD.red : HUD.blue, tagK(cin.portrait), cin.H * 0.3);
    });
  }
}
