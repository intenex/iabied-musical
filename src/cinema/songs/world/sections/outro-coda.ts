import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { fitText, drawFitted, fontString } from '../../../kit/fit.ts';
import { mono, CALLOUT_SAFE } from '../../../hud.ts';
import {
  buildWatershed,
  terrainMaterial,
  terrainMesh,
  ribbonGeometry,
  ribbonMaterial,
  seaMaterial,
  seaMesh,
  WsSky,
  fogUniforms,
  SEA_C,
  type Watershed,
  type Polyline,
  type FogU,
} from '../../../heroes/terrain.ts';
import { SHARED, E_OUTRO } from '../copy.ts';
import { frame, darkSheetPaper, slip } from '../../../heroes/wd-print.ts';
import type { OutroTimes } from './bd-time.ts';

/**
 * THE CODA (No. 12 outro, builder E): the swell after the last word (≈270.1 → 295.1), the book's Coda set over
 * No. 01's watershed, the land where every road runs downhill to one sea ("ends are easier to call than
 * pathways"). It's the same land No. 01's pre-choruses flew over (heroes/terrain.ts, built from the same seed),
 * engraved in light: bone contour lines on black, roads of Cherenkov light.
 *
 *   swell              looking straight down on the black: ONE road lights from a far ridge down to the sea
 *                      ("THIS WAS ONE PATH."; tag THE STORY YOU JUST HEARD)
 *   2 bars on          every other road lights, hundreds of them, all different ("NOBODY KNOWS THE PATH, OR
 *                      WHEN."), and the camera cranes down out of the sky
 *   4 bars on          the sea flares as all the light arrives ("ONLY THE ENDING IS THE PREDICTION,"; tag THE ENDING)
 *   5 bars on          the light drains back up every road to its source, leaving one spark on the ridge where
 *                      the story would start ("AND ONLY IF THE STORY IS ALLOWED TO BEGIN."; tag NOT YET BEGUN)
 *   drop               it all fades to black (the colophon follows: outro-colophon.ts)
 *
 * The watershed takes a few seconds to grow, so it's built lazily (the first time a Coda frame is prepared),
 * never in setup: the rest of the film loads without it.
 *
 *   const coda = new Coda(group)       in setup
 *   await coda.ensure()                in prepare() when the Coda is near
 *   coda.update(cin, t, T)             per sub-frame while on screen (poses the camera, sets the grade)
 *   coda.hud(cin, t, T)                the Coda's lines and tags
 * Words: SHARED.coda, E_OUTRO (copy.ts).
 */

// ---------------------------------------------------------------- tweakables
/** the Coda's lines arrive this many bars after the swell's hit (the hit is a downbeat; line 1 rides the hit itself) */
const LINE_BARS = [0, 2, 4, 5];
/** line 1 lands this long after the swell's hit */
const LINE1_LAG = 0.7;
/** THE STORY YOU JUST HEARD prints this long after line 1 (once the last sung line, which holds about 2 s past its
 * end, has left the bottom of the frame: r1 printed it while that line was still there) */
const TAG1_IN = 1.25;
/** 9:16: THE STORY YOU JUST HEARD's leader (design px from the road) and its type's scale (the other tags: 2.1; 16:9's: 1.9 on a
 * frame 1.8x as wide) */
const TAG1_PORT = { dx: 48, dy: -80, k: 1.2 };
/** each line is engraved letter by letter over this long (s) */
const ENGRAVE = 1.1;
/** a tag's label box is opaque from this share of its fade on, and wipes open from its leader over the fade
 * (hud callout() faded the pale box in under dark type, so for a few frames it read as a blank grey bar) */
const TAG_OPAQUE = 0.3;
/**
 * The tags as the film's own label slips (sweep 10, round 8): cream paper, the cartouche's serif caps, a double keyline
 * (wd-print slip()), laid on from the leader's side like the atlas's slips. They were blue screen chips in a mono face,
 * and in 9:16 their letters were about 18 px high on the 1080-wide master: a phone could not read the Coda's key.
 * `size`: the serif caps' size (design px) per aspect; `lead`: the ring and leader's colour. `?wdtags=0` shows the chips.
 */
const TAG_PAPER = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdtags') === '0'),
  size: { l: 30, p: 40 },
  lead: '#E9DFC6',
  /** 9:16: THE STORY YOU JUST HEARD in two rows (broken at the space nearest the middle), a little smaller and on a shorter
   * leader, so its slip fits to the right of the road (in one row at `size.p` it was pushed across the road) */
  tag1Port: { rows: 2, size: 34, dx: 12 },
};
/** the land while the one road runs (0..1 of its full engraving) */
const LAND_GHOST = 0.22;
/** …and a low moon on it over the same span (the watershed's own low key, ws.sun): its contour lines thicken on the
 *  lit slopes and thin in the shade, so the massif reads as ridges and valleys; it hands over to the roads' light from
 *  line 2 to line 3 (`key` adds to the key's strength, `amb` to the ambient) */
const OPEN_KEY = { key: 0.5, amb: 0.02 };
/** the story's road lights from its source to the sea over this long after the swell (s) */
const STORY_RUN = 2.6;
/** all the other roads light over this long from line 2 (s) */
const ALL_RUN = 4.2;
/** the rivulets (the small tributaries) start lighting this long after the rivers (s) */
const RIVULET_LAG = 1.4;
/** the light drains back up the roads over this long from line 4 (s) */
const DRAIN = 4.5;
/**
 * The camera: straight down over the story's road (its source at the bottom of the frame, the sea at the top;
 * `h` = height as a multiple of the road's length), then craned down to an oblique view from behind the road's
 * source, looking down it to the sea (`back` = how far behind the source, `h` its height, `aim` how far past
 * the sea's centre it looks). Sweep 7: the first view leans back over the source by `tilt` x its height (it was
 * straight down: the land read as a flat splat of ink round the sea until the crane), so the ridges and valleys stand
 * in perspective from the first frame; 9:16 leans back further (0.55: at 0.25 the tall frame still looked nearly straight
 * down and the sea read as a jagged blue blot at its top; now it lies foreshortened in its valley).
 */
const CAM = {
  top: { l: { h: 1.5, fov: 40, f: 0.1, tilt: 0.3 }, p: { h: 1.45, fov: 58, f: 0.35, tilt: 0.55 } },
  low: { l: { along: 1.4, h: 30, fov: 46, aim: 0.42, side: 6 }, p: { along: 1.45, h: 36, fov: 64, aim: 0.45, side: 4 } },
  /** the camera may stand this far out (the land is ±90; keep it over land so the rim never shows) */
  clamp: 84,
  /** the crane runs from the swell + a to line 3 + b (s) */
  crane: [1.4, 0.6],
};
/** the grade (the house look: bloom on the light, a soft vignette, a little grain) */
const GRADE = { bloom: 0.45, bloomRadius: 0.85, vignette: 0.5, contrast: 1.12, grain: 0.05, halation: 0.3 };
/**
 * THE CODA ON VIEW 7'S BLACK SHEET (sweep 10, round 3). The Coda was a glowing screen with no paper; the shot before it
 * is View 7, the sheet inked black. Now the Coda's light is engraved on that same sheet: View 7's night frame stays
 * (16:9 keeps its cartouche and seal; 9:16 drops them, where the Coda's lines run the frame's full width), and the
 * sheet's paper lies under the lamp inside it (wd-print `DARK_SHEET`). `vignette`, `halation`: the picture's, lower
 * than a screen's (the lamp's falloff does the vignette's work). `?wdcoda=0` shows the screen as it was.
 */
const CODA_SHEET = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdcoda') === '0'),
  vignette: 0.3,
  halation: 0.2,
};
const LIFT: [number, number, number] = [0.0008, 0.001, 0.0018];
/** the Coda's type: bone caps, the heading a little smaller; box as fractions of the frame (l 16:9, p 9:16) */
const TYPE = { l: { x: 0.12, y: 0.07, w: 0.76, h: 0.3 }, p: { x: 0.08, y: 0.07, w: 0.84, h: 0.34 } };
const BONE = '#ECE6D8';
/** OTHER WAYS IT COULD GO (sweep 7: the canyon showed hundreds of lit roads with nothing saying what they are): a tag on
 * another river, a point beside the story's road at `at` of its length, `side` units away (the nearest river vertex
 * to that), shown from line 2 + `in` (its roads lit that far) until line 3 - `out` (before THE ENDING); its leader
 * goes out toward the frame's nearer side, `dx`/`dy` design px per aspect */
const OTHER_TAG = { at: 0.3, side: 14, in: 2.6, out: 0.5, l: { dx: 60, dy: -60 }, p: { dx: 60, dy: -80 } };
/** the story's road: the longest river whose source lies at least this far from the sea's centre */
const STORY_MIN_R = 45;
/** …and inside this square (|x|, |z|), so the low camera can stand behind it over land (the land is ±90) */
const STORY_MAX_XZ = 60;

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface CodaTimes {
  /** when each of the four lines starts to engrave */
  lines: number[];
  swell: number;
  drop: number;
}

/**
 * The Coda's beats: whole bars after the swell's hit (the hit lands on a downbeat; the snares after it fall
 * every two beats at the song's 68 BPM). `bar` = one bar in seconds (4 × the clock's seconds per beat).
 */
export function codaTimes(T: OutroTimes, bar: number): CodaTimes {
  const lines = LINE_BARS.map((b, i) => (i === 0 ? T.swell + LINE1_LAG : T.swell + b * bar));
  return { lines, swell: T.swell, drop: T.drop };
}

export class Coda {
  readonly root = new THREE.Group();
  private ws: Watershed | null = null;
  private building: Promise<void> | null = null;
  private fog!: FogU;
  private sky!: WsSky;
  private tmat!: THREE.ShaderMaterial;
  private rivers!: THREE.Mesh;
  private rivulets!: THREE.Mesh;
  private story!: THREE.Mesh;
  private sea!: THREE.Mesh;
  /** the story's road (xz), its source, a point along it for the tag, its mouth */
  private path: THREE.Vector2[] = [];
  private pathLen = 1;
  private maxRiver = 1;
  /** OTHER WAYS IT COULD GO's anchor: a point on another river beside the story's road */
  private other: THREE.Vector3 | null = null;

  constructor(group: THREE.Group) {
    this.root.visible = false;
    group.add(this.root);
  }

  get ready() {
    return !!this.ws;
  }

  /** build the watershed once (a few seconds); safe to call every frame */
  ensure(): Promise<void> {
    if (!this.building) this.building = this.build();
    return this.building;
  }

  private async build() {
    const ws = await buildWatershed();
    const fog = fogUniforms();
    const sky = new WsSky(fog);
    this.root.add(sky.mesh);
    const tmat = terrainMaterial(ws, fog);
    this.root.add(terrainMesh(tmat, 180, 760));
    const sea = seaMesh(seaMaterial(ws, fog));
    this.root.add(sea);
    const rivers = new THREE.Mesh(ribbonGeometry(ws.rivers), ribbonMaterial(ws, fog));
    const rivulets = new THREE.Mesh(ribbonGeometry(ws.rivulets), ribbonMaterial(ws, fog));
    rivers.frustumCulled = rivulets.frustumCulled = false;
    this.root.add(rivers, rivulets);
    this.maxRiver = Math.max(...ws.rivers.map((r) => polyLen(r)), ...ws.rivulets.map((r) => polyLen(r)));
    // the story's road: the longest river from the far rim, on into the sea (the camera ends behind its source)
    const kids = new Uint8Array(ws.nodes.length);
    for (const n of ws.nodes) if (n.parent >= 0) kids[n.parent] = 1;
    const leaves = ws.nodes.map((n, i) => ({ n, i })).filter(({ n, i }) => n.parent >= 0 && !kids[i]);
    const far = leaves.filter(({ n }) => Math.hypot(n.x - SEA_C.x, n.z - SEA_C.z) > STORY_MIN_R && Math.max(Math.abs(n.x), Math.abs(n.z)) < STORY_MAX_XZ);
    far.sort((a, b) => b.n.fd - a.n.fd);
    const leaf = (far[0] ?? leaves.sort((a, b) => b.n.fd - a.n.fd)[0]).i;
    const rp = ws.riverPath(ws.chainToSea(leaf), 0.25, 6);
    this.path = rp.p;
    this.pathLen = rp.s[rp.s.length - 1];
    const story = new THREE.Mesh(ribbonGeometry([toPoly(rp.p, rp.s, 99)]), ribbonMaterial(ws, fog));
    story.frustumCulled = false;
    story.renderOrder = 2;
    this.root.add(story);
    this.other = this.otherAnchor(ws);
    Object.assign(this, { ws, fog, sky, tmat, rivers, rivulets, story, sea });
  }

  /** OTHER_TAG's anchor: the river vertex nearest a point `side` units off the story's road (either side), keeping
   * clear of the story's own road (its river and the ones that join it share its lower course), and in plain sight
   * from the crane's low end in both aspects (a vertex behind a ridge put the ring on dark rock) */
  private otherAnchor(ws: Watershed) {
    const p = this.path;
    const src = p[0];
    const dx0 = src.x - SEA_C.x;
    const dz0 = src.y - SEA_C.z;
    const L = Math.hypot(dx0, dz0);
    const eyes = [CAM.low.l, CAM.low.p].map((low) => {
      const ux = dx0 / L;
      const uz = dz0 / L;
      const x = Math.max(-CAM.clamp, Math.min(CAM.clamp, SEA_C.x + ux * L * low.along - uz * low.side));
      const z = Math.max(-CAM.clamp, Math.min(CAM.clamp, SEA_C.z + uz * L * low.along + ux * low.side));
      return v3(x, low.h, z);
    });
    const seen = (x: number, z: number) =>
      eyes.every((e) => {
        const y0 = Math.max(0, ws.height(x, z)) + 0.4;
        const d = Math.hypot(e.x - x, e.z - z);
        for (let s = 1; s < d; s += 0.5) {
          const f = s / d;
          if (ws.height(x + (e.x - x) * f, z + (e.z - z) * f) > y0 + (e.y - y0) * f) return false;
        }
        return true;
      });
    const i = Math.round((p.length - 1) * OTHER_TAG.at);
    const a = p[Math.max(0, i - 1)];
    const b = p[Math.min(p.length - 1, i + 1)];
    const nx = -(b.y - a.y);
    const nz = b.x - a.x;
    const nl = Math.hypot(nx, nz) || 1;
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (const sgn of [1, -1]) {
      const tx = p[i].x + (sgn * OTHER_TAG.side * nx) / nl;
      const tz = p[i].y + (sgn * OTHER_TAG.side * nz) / nl;
      for (const r of ws.rivers) {
        for (let k = 0; k < r.p.length; k += 2) {
          const x = r.p[k];
          const z = r.p[k + 1];
          let near = Infinity;
          for (const q of p) near = Math.min(near, Math.hypot(q.x - x, q.y - z));
          if (near < OTHER_TAG.side * 0.5) continue;
          const d = Math.hypot(x - tx, z - tz);
          if (d < bestD && seen(x, z)) {
            bestD = d;
            best = [x, z];
          }
        }
      }
    }
    return best ? v3(best[0], Math.max(0, ws.height(best[0], best[1])) + 0.1, best[1]) : null;
  }

  /** a point on the story's road at s (0 = its source) */
  private pathAt(s: number) {
    const p = this.path;
    const ds = this.pathLen / (p.length - 1);
    const f = Math.min(p.length - 1.001, Math.max(0, s / ds));
    const i = Math.floor(f);
    const q = p[i].clone().lerp(p[i + 1], f - i);
    return v3(q.x, Math.max(0, this.ws!.height(q.x, q.y)) + 0.1, q.y);
  }

  update(cin: Cinema, t: number, C: CodaTimes, frameT: number) {
    this.root.visible = !!this.ws;
    if (!this.ws) {
      cin.scene.background = new THREE.Color(0, 0, 0);
      cin.shot(v3(0, 10, 10), v3(0, 0, 0), { fov: 40 });
      return;
    }
    const P = cin.portrait;
    const [l1, l2, l3, l4] = C.lines;
    // ---- the look: night, the land coming up out of the black as the light arrives
    const F = this.fog;
    const su = this.sky.mat.uniforms;
    F.uFogT.value = t;
    F.uFogCol.value.setRGB(0.006, 0.008, 0.015);
    F.uFogSun.value.setRGB(0.008, 0.01, 0.016);
    F.uFogA.value = 0.03;
    F.uFogH.value = 4.5;
    F.uSeaFogCol.value.setRGB(0.05, 0.14, 0.5);
    F.uSeaFog.value = 1.4 * smooth(seg(t, l2, l3));
    F.uDeckA.value = 0.1;
    F.uDeckY.value = 4.5;
    F.uDeckW.value = 1.4;
    F.uDeckN.value = 1;
    F.uDeckR.value = 0;
    su.uZen.value.setRGB(0.002, 0.003, 0.006);
    su.uHor.value.setRGB(0.012, 0.016, 0.028);
    su.uSunI.value = 0;
    su.uStars.value = smooth(seg(t, l2, l3 + 2));
    su.uTime.value = t;
    // the land: a ghost of contours while the one road runs, up with the other roads
    const land = LAND_GHOST * smooth(seg(t, C.swell + 0.3, C.swell + 2)) + (1 - LAND_GHOST) * smooth(seg(t, l2, l3));
    const drain = smooth(seg(t, l4, l4 + DRAIN));
    const u = this.tmat.uniforms;
    u.uTime.value = t;
    u.uKeyCol.value.setRGB(0.7, 0.8, 1.0);
    // while the one road runs, a low moon on the massif (OPEN_KEY), handing over to the roads' own light as they come up
    const moon = smooth(seg(t, C.swell + 0.3, C.swell + 2)) * (1 - smooth(seg(t, l2 + 0.5, l3)));
    u.uKeyI.value = 0.32 * land * (1 - 0.45 * drain) + OPEN_KEY.key * moon;
    u.uAmb.value = 0.012 * land + OPEN_KEY.amb * moon;
    u.uSpill.value = 2.0 * smooth(seg(t, l2 + 0.5, l2 + ALL_RUN)) * (1 - 0.85 * drain);
    u.uBaseLit.value = 0;
    u.uSkyFill.value.setRGB(0, 0, 0);
    // ---- the roads of light
    const rm = this.rivers.material as THREE.ShaderMaterial;
    const lm = this.rivulets.material as THREE.ShaderMaterial;
    const sm = this.story.material as THREE.ShaderMaterial;
    const pxA = (fov: number) => (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / cin.pxH;
    for (const m of [rm, lm, sm]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uFront.value = -100;
      m.uniforms.uFrontAmt.value = 0;
    }
    // every road lights from its source downhill (the head runs down each line), then drains back up
    // the rivers first, the rivulets (their thousands of tributaries) RIVULET_LAG s behind them, with no
    // glowing heads (thousands of glowing heads read as a field of specks, not roads). As the light drains, the
    // heads glow briefly and then go out entirely: only the story's spark is left at the end.
    const all = easeInOutCubic(seg(t, l2, l2 + ALL_RUN));
    const allL = easeInOutCubic(seg(t, l2 + RIVULET_LAG, l2 + ALL_RUN + RIVULET_LAG));
    const out = 1 - smooth(seg(t, l4 + DRAIN * 0.55, l4 + DRAIN));
    rm.uniforms.uHead.value = t < l2 ? -1 : (this.maxRiver * all * (1 - drain) + 0.25) * (out > 0.01 ? 1 : -1);
    lm.uniforms.uHead.value = t < l2 + RIVULET_LAG ? -1 : (this.maxRiver * allL * (1 - drain) + 0.25) * (out > 0.01 ? 1 : -1);
    rm.uniforms.uHeadGlow.value = (0.25 * (1 - seg(t, l2 + ALL_RUN, l2 + ALL_RUN + 1)) + 1.2 * drain) * out;
    lm.uniforms.uHeadGlow.value = 0;
    rm.uniforms.uAmt.value = 1.6 * out;
    // the rivulets' sparse vertices float as straight streaks over the ridges once the camera is low: they only
    // show while it looks straight down
    lm.uniforms.uAmt.value = 1.0 * out * (1 - smooth(seg(kcOf(t, C), 0.15, 0.5)));
    rm.uniforms.uWidth.value = 0.032;
    rm.uniforms.uLift.value = 0.04;
    lm.uniforms.uWidth.value = 0.02;
    lm.uniforms.uLift.value = 0.03;
    // the story's road: first, alone, white-hot; it drains last, to its spark at the source
    const sRun = easeInOutCubic(seg(t, C.swell, C.swell + STORY_RUN));
    const sDrain = smooth(seg(t, l4 + 0.6, l4 + DRAIN + 0.6));
    sm.uniforms.uHead.value = this.pathLen * sRun * (1 - sDrain) + 0.35;
    sm.uniforms.uHeadGlow.value = 1.4 * (1 - seg(t, C.swell + STORY_RUN, C.swell + STORY_RUN + 0.8)) + 1.6 * sDrain;
    sm.uniforms.uWidth.value = lerp(0.42, 0.1, kcOf(t, C));
    sm.uniforms.uAmt.value = 3.4 * (1 - 0.15 * all * (1 - drain));
    sm.uniforms.uLift.value = 0.06;
    (sm.uniforms.uHot.value as THREE.Color).setRGB(1.0, 0.97, 0.9);
    // ---- the sea: dark until the light arrives; flares for the ending; dims as it drains
    const ss = this.sea.material as THREE.ShaderMaterial;
    ss.uniforms.uTime.value = t;
    ss.uniforms.uSeaI.value = (0.03 + 0.25 * smooth(seg(t, C.swell + STORY_RUN * 0.8, C.swell + STORY_RUN + 0.6)) + 0.72 * smooth(seg(t, l2 + 1, l3))) * (1 - 0.8 * drain);
    ss.uniforms.uFlare.value = (1.3 * Math.exp(-Math.max(0, t - l3) / 0.9) * (t >= l3 ? 1 : 0) + 0.35 * seg(t, l3, l3 + 0.4)) * (1 - drain);
    ss.uniforms.uRings.value = smooth(seg(t, l3, l3 + 1)) * (1 - drain);
    ss.uniforms.uSky.value.setRGB(0.01, 0.015, 0.03);
    // ---- the camera: straight down on the road, then craned down behind its source, looking down it to the sea
    const top = P ? CAM.top.p : CAM.top.l;
    const low = P ? CAM.low.p : CAM.low.l;
    const kc = kcOf(t, C);
    // after the crane, one slow push in toward the sea until the drop (eased: r1's was linear, so it started and
    // stopped on a corner)
    const drift = minJerk(seg(t, l3, C.drop + 1));
    const sea = v3(SEA_C.x, 0, SEA_C.z);
    const src = this.path[0];
    const dir = new THREE.Vector2(src.x - sea.x, src.y - sea.z);
    const L = dir.length();
    dir.normalize();
    const side = new THREE.Vector2(-dir.y, dir.x);
    const mid = v3((src.x + sea.x) / 2, 0, (src.y + sea.z) / 2);
    // straight down (a hair toward the source, so the sea is at the top of the frame; f slides the frame's centre
    // from the road's middle toward the sea, to keep the sea clear of the Coda's lines)
    const ctr = mid.clone().lerp(sea, top.f);
    const topPos = ctr.clone().add(v3(dir.x * (2 + top.tilt * top.h * L), top.h * L, dir.y * (2 + top.tilt * top.h * L)));
    const topTgt = ctr.clone();
    // the oblique view: above the road near its source, a little to the side, looking down it to the sea
    const along = L * (low.along - 0.05 * drift);
    const lowPos = v3(sea.x + dir.x * along + side.x * low.side, low.h - 3 * drift, sea.z + dir.y * along + side.y * low.side);
    lowPos.x = Math.max(-CAM.clamp, Math.min(CAM.clamp, lowPos.x));
    lowPos.z = Math.max(-CAM.clamp, Math.min(CAM.clamp, lowPos.z));
    const lowTgt = v3(sea.x + dir.x * L * low.aim, 1.5, sea.z + dir.y * L * low.aim);
    const pos = topPos.clone().lerp(lowPos, kc);
    pos.y = lerp(topPos.y, lowPos.y, Math.pow(kc, 0.7));
    const tgt = topTgt.clone().lerp(lowTgt, kc);
    const fov = lerp(top.fov, low.fov, kc);
    // no handheld shake: r1 shook the camera all through the Coda (and hard on the swell, under the fade from black)
    cin.shot(pos, tgt, { fov, aperture: 0, focus: pos.distanceTo(tgt) });
    for (const m of [rm, lm, sm]) m.uniforms.uPx.value = pxA(fov) * (m === sm ? 1.6 : m === rm ? 1.15 : 0.9);
    // ---- the grade: fade up from the black on the swell, down to black at the drop
    const G = cin.grade;
    G.bloom = GRADE.bloom;
    G.bloomRadius = GRADE.bloomRadius;
    G.vignette = CODA_SHEET.on ? CODA_SHEET.vignette : GRADE.vignette;
    G.contrast = GRADE.contrast;
    G.grain = GRADE.grain;
    G.halation = CODA_SHEET.on ? CODA_SHEET.halation : GRADE.halation;
    G.lift = LIFT;
    G.flash = 0.05 * Math.exp(-Math.max(0, t - C.swell) / 0.12) * (t >= C.swell ? 1 : 0);
    G.flashColor = [0.7, 0.8, 1.0];
    G.fade = smooth(seg(t, C.drop - 0.2, C.drop + 1.1));
    cin.scene.background = new THREE.Color(0, 0, 0);
    void frameT;
  }

  /** the Coda's lines (engraved one by one) and its three tags */
  hud(cin: Cinema, t: number, C: CodaTimes) {
    const c = cin.hud;
    const out = 1 - smooth(seg(t, C.drop - 0.2, C.drop + 1.0));
    if (out <= 0) return;
    // CODA_SHEET: View 7's black sheet stays under the Coda (the frame and the paper first, the words over them)
    if (CODA_SHEET.on) {
      darkSheetPaper(cin, { alpha: out });
      frame(cin, { view: 7, night: true, alpha: out, parts: cin.portrait ? { cartouche: false, seal: false } : {} });
    }
    const B = cin.portrait ? TYPE.p : TYPE.l;
    const box = { x: B.x * cin.W, y: B.y * cin.H, w: B.w * cin.W, h: B.h * cin.H };
    // the heading: CODA between two rules
    const head = smooth(seg(t, C.lines[0] - 0.5, C.lines[0] + 0.3)) * out;
    c.save();
    const hs = cin.portrait ? 30 : 26;
    c.font = fontString({ family: 'Fraunces', weight: 600 }, hs);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${hs * 0.5}px`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = BONE;
    c.globalAlpha = head * 0.8;
    const hy = box.y;
    c.fillText(E_OUTRO.coda, cin.cx + hs * 0.25, hy);
    c.strokeStyle = BONE;
    c.lineWidth = 1.2;
    const rw = box.w * 0.18 * head;
    c.beginPath();
    c.moveTo(cin.cx - hs * 2.4, hy);
    c.lineTo(cin.cx - hs * 2.4 - rw, hy);
    c.moveTo(cin.cx + hs * 2.4, hy);
    c.lineTo(cin.cx + hs * 2.4 + rw, hy);
    c.stroke();
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.restore();
    // the four lines: one shared size (the longest fits), each engraved left to right as it arrives
    const lines = SHARED.coda;
    const top = box.y + hs * 1.4;
    const lh = (box.h - hs * 1.4) / lines.length;
    const fits = lines.map((s, i) =>
      fitText(c, s, { x: box.x, y: top + i * lh, w: box.w, h: lh }, { id: `world/outro/coda-${i}`, family: 'Fraunces', weight: 560, maxSize: cin.portrait ? 64 : 58, minSize: 16, upper: true, tracking: 0.06, align: 'center', valign: 'middle', padding: 2 }),
    );
    const size = Math.min(...fits.map((f) => f.size));
    lines.forEach((s, i) => {
      const k = seg(t, C.lines[i], C.lines[i] + ENGRAVE);
      if (k <= 0) return;
      const r = fitText(c, s, { x: box.x, y: top + i * lh, w: box.w, h: lh }, { id: `world/outro/coda-${i}`, family: 'Fraunces', weight: 560, maxSize: size, minSize: 16, upper: true, tracking: 0.06, align: 'center', valign: 'middle', padding: 2 });
      c.save();
      c.globalAlpha = out;
      // the engraving: the letters appear behind a bright cutting point
      const L = r.lines;
      const x0 = Math.min(...L.map((l) => l.x));
      const x1 = Math.max(...L.map((l) => l.x + l.w));
      const cut = x0 + (x1 - x0) * easeInOutCubic(k);
      c.beginPath();
      c.rect(0, 0, cut, cin.H);
      c.clip();
      c.fillStyle = BONE;
      c.shadowColor = 'rgba(120,160,255,0.55)';
      c.shadowBlur = size * 0.5;
      drawFitted(c, r);
      c.restore();
      if (k < 1) {
        const y = L[L.length - 1].y - size * 0.35;
        const g = cin.glow;
        g.save();
        g.globalCompositeOperation = 'lighter';
        const R = size * 0.32;
        const rg = g.createRadialGradient(cut, y, 0, cut, y, R);
        rg.addColorStop(0, 'rgba(255,255,255,0.7)');
        rg.addColorStop(0.35, 'rgba(150,185,255,0.25)');
        rg.addColorStop(1, 'rgba(60,120,255,0)');
        g.fillStyle = rg;
        g.fillRect(cut - R, y - R, R * 2, R * 2);
        g.restore();
      }
    });
    // the tags (projected from fixed points on the land)
    if (!this.ws) return;
    const [l1, l2, l3, l4] = C.lines;
    const k1 = cin.portrait ? 2.1 : 1.9;
    const tag = (p: THREE.Vector3, label: string, a: number, dx: number, dy: number, k = k1) => {
      if (a <= 0.01) return;
      const q = cin.project(p);
      const one = cin.portrait && label === E_OUTRO.onePath;
      if (TAG_PAPER.on) paperTag(c, q.x, q.y, 9, q.x + (one ? TAG_PAPER.tag1Port.dx : dx), q.y + dy, label, a * out, one ? TAG_PAPER.tag1Port.size : cin.portrait ? TAG_PAPER.size.p : TAG_PAPER.size.l, one ? TAG_PAPER.tag1Port.rows : 1);
      else codaTag(c, q.x, q.y, 9, q.x + dx, q.y + dy, label, a * out, '#9DBBFF', k);
    };
    // 9:16: the first tag's type is smaller (TAG1_PORT, about 16:9's share of the frame's width), so its box fits to the
    // right of the road (at 2.1 it didn't fit the frame and was pushed back across the road)
    tag(this.pathAt(this.pathLen * 0.45), E_OUTRO.onePath, smooth(seg(t, l1 + TAG1_IN, l1 + TAG1_IN + 0.5)) * (1 - smooth(seg(t, l2 + 0.6, l2 + 1.2))), cin.portrait ? TAG1_PORT.dx : 120, cin.portrait ? TAG1_PORT.dy : -70, cin.portrait ? TAG1_PORT.k : k1);
    if (this.other) {
      // its leader goes out toward the frame's nearer side, so the box never lies across the story's road (mid-frame)
      const o = cin.portrait ? OTHER_TAG.p : OTHER_TAG.l;
      const away = cin.project(this.other).x < cin.W / 2 ? -1 : 1;
      tag(this.other, E_OUTRO.otherPaths, smooth(seg(t, l2 + OTHER_TAG.in, l2 + OTHER_TAG.in + 0.5)) * (1 - smooth(seg(t, l3 - OTHER_TAG.out - 0.5, l3 - OTHER_TAG.out))), away * o.dx, o.dy);
    }
    tag(v3(SEA_C.x, 0.2, SEA_C.z), E_OUTRO.ending, smooth(seg(t, l3 + 0.2, l3 + 0.7)) * (1 - smooth(seg(t, l4 + 1, l4 + 1.8))), cin.portrait ? 80 : 160, 60);
    tag(this.pathAt(0.3), E_OUTRO.begin, smooth(seg(t, l4 + DRAIN * 0.7, l4 + DRAIN * 0.7 + 0.6)), cin.portrait ? 70 : 140, -60);
    // the spark at the story's source: lit on the hit, before its light runs downhill; it waits there at the end
    const spark = (Math.exp(-Math.max(0, t - C.swell) / 0.9) * (t >= C.swell ? 1 : 0) + smooth(seg(t, l4 + DRAIN * 0.5, l4 + DRAIN))) * out;
    if (spark > 0.01) {
      const q = cin.project(this.pathAt(0.05));
      const g = cin.glow;
      const R = (cin.portrait ? 26 : 22) * (1 + 0.15 * Math.sin(t * 3.1));
      g.save();
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
      rg.addColorStop(0, `rgba(255,250,240,${0.95 * spark})`);
      rg.addColorStop(0.25, `rgba(200,215,255,${0.4 * spark})`);
      rg.addColorStop(1, 'rgba(80,130,255,0)');
      g.fillStyle = rg;
      g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
      g.restore();
    }
  }
}

/** the crane's progress, straight down (0) → the oblique view (1) */
function kcOf(t: number, C: CodaTimes) {
  return minJerk(seg(t, C.swell + CAM.crane[0], C.lines[2] + CAM.crane[1]));
}

function polyLen(l: Polyline) {
  let s = 0;
  for (let q = 1; q < l.p.length / 2; q++) s += Math.hypot(l.p[q * 2] - l.p[q * 2 - 2], l.p[q * 2 + 1] - l.p[q * 2 - 1]);
  return s;
}

function toPoly(pts: THREE.Vector2[], s: number[], id: number): Polyline {
  const n = pts.length;
  const p = new Float32Array(n * 2);
  const fd = new Float32Array(n);
  const w = new Float32Array(n);
  const b = new Float32Array(n);
  const L = s[n - 1];
  for (let q = 0; q < n; q++) {
    p[q * 2] = pts[q].x;
    p[q * 2 + 1] = pts[q].y;
    fd[q] = L - s[q];
    w[q] = 0.5 + 0.5 * Math.min(1, s[q] / 2);
    b[q] = 1.2;
  }
  return { p, fd, w, b, id };
}

/**
 * The Coda's tags: hud.ts callout()'s ring, ticks, leader and label box (same geometry and safe area), but the box
 * wipes open from the leader with its label already crisp, opaque from TAG_OPAQUE of the fade (and wipes shut on
 * the way out). `a` 0..1: the tag's fade.
 */
function codaTag(c: CanvasRenderingContext2D, x: number, y: number, r: number, lx: number, ly: number, label: string, a: number, color: string, k: number) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.2 * Math.max(1, k * 0.8);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const th = (i * Math.PI) / 2 + Math.PI / 4;
    c.beginPath();
    c.moveTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    c.lineTo(x + Math.cos(th) * (r + 7), y + Math.sin(th) * (r + 7));
    c.stroke();
  }
  mono(c, Math.round(13 * k), 500);
  const tw = c.measureText(label).width;
  const pd = 8 * k;
  const boxW = tw + pd * 2;
  // the safe area in design units (as callout())
  const tf = c.getTransform();
  const Wc = c.canvas.width / (Math.abs(tf.a) || 1);
  const Hc = c.canvas.height / (Math.abs(tf.d) || 1);
  const m = Math.round(Math.min(Wc, Hc) * CALLOUT_SAFE);
  let right = lx > x;
  const fits = (rt: boolean) => (rt ? lx + 28 + boxW <= Wc - m : lx - 28 - boxW >= m);
  if (!fits(right) && fits(!right)) right = !right;
  ly = Math.min(Math.max(ly, m + 11 * k), Hc - m - 26 * k);
  const ex = x + Math.sign(lx - x) * r * 0.72;
  const ey = y + Math.sign(ly - y) * r * 0.72;
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(lx, ly);
  c.lineTo(lx + (right ? 24 : -24), ly);
  c.stroke();
  let bx = right ? lx + 28 : lx - 28 - boxW;
  bx = Math.min(Math.max(bx, m), Wc - m - boxW);
  // the box wipes open from the leader's side, opaque, the label crisp inside it
  const open = smooth(a);
  const w = boxW * open;
  c.globalAlpha = Math.min(1, a / TAG_OPAQUE);
  c.beginPath();
  c.rect(right ? bx : bx + boxW - w, ly - 11 * k, w, 19 * k);
  c.clip();
  c.fillStyle = color;
  c.fillRect(bx, ly - 11 * k, boxW, 19 * k);
  c.fillStyle = '#05070b';
  c.fillText(label, bx + pd, ly + 3.5 * k);
  c.restore();
}

/**
 * TAG_PAPER's tag: codaTag()'s ring, ticks and leader (in TAG_PAPER.lead), and a label slip (wd-print slip(), serif caps)
 * sized to its words, kept in the safe area, wiped open from the leader's side, opaque from TAG_OPAQUE of the fade.
 */
function paperTag(c: CanvasRenderingContext2D, x: number, y: number, r: number, lx: number, ly: number, label: string, a: number, size: number, rows = 1) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = TAG_PAPER.lead;
  c.lineWidth = Math.max(1.6, size * 0.06);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const th = (i * Math.PI) / 2 + Math.PI / 4;
    c.beginPath();
    c.moveTo(x + Math.cos(th) * r, y + Math.sin(th) * r);
    c.lineTo(x + Math.cos(th) * (r + 7), y + Math.sin(th) * (r + 7));
    c.stroke();
  }
  c.font = fontString({ family: 'Fraunces', weight: 680 }, size);
  // two rows: the box is as wide as the longer half (split at the space nearest the middle)
  const U = label.toUpperCase();
  const mid = U.length / 2;
  let cut = -1;
  for (let i = 0; i < U.length; i++) if (U[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  const two = rows > 1 && cut > 0;
  // the slip's serif caps are tracked 0.05 em
  const wOf = (u: string) => c.measureText(u).width + u.length * size * 0.05;
  const tw = (two ? Math.max(wOf(U.slice(0, cut)), wOf(U.slice(cut + 1))) : wOf(U)) * 1.03;
  const h = Math.round(size * (rows > 1 ? 2.9 : 1.75));
  // slip()'s keyline and padding grow with the box's short side (pad = 6 x 0.035 x h)
  const boxW = Math.round(tw + h * 0.21 * 2 + size * 0.5);
  const tf = c.getTransform();
  const Wc = c.canvas.width / (Math.abs(tf.a) || 1);
  const Hc = c.canvas.height / (Math.abs(tf.d) || 1);
  const m = Math.round(Math.min(Wc, Hc) * CALLOUT_SAFE);
  let right = lx > x;
  const fits = (rt: boolean) => (rt ? lx + 28 + boxW <= Wc - m : lx - 28 - boxW >= m);
  if (!fits(right) && fits(!right)) right = !right;
  ly = Math.min(Math.max(ly, m + h / 2), Hc - m - h / 2);
  const ex = x + Math.sign(lx - x) * r * 0.72;
  const ey = y + Math.sign(ly - y) * r * 0.72;
  c.beginPath();
  c.moveTo(ex, ey);
  c.lineTo(lx, ly);
  c.lineTo(lx + (right ? 24 : -24), ly);
  c.stroke();
  let bx = right ? lx + 28 : lx - 28 - boxW;
  bx = Math.min(Math.max(bx, m), Wc - m - boxW);
  const w = boxW * smooth(a);
  c.globalAlpha = Math.min(1, a / TAG_OPAQUE);
  c.beginPath();
  c.rect(right ? bx - 1 : bx + boxW - w - 1, ly - h / 2 - 2, w + 2, h + 4);
  c.clip();
  slip(c, { x: bx, y: ly - h / 2, w: boxW, h }, two ? `${label.slice(0, cut)}\n${label.slice(cut + 1)}` : label, { id: `world/coda/tag/${label}`, voice: 'title', size, maxLines: rows, paper: '#EFE6D2' });
  c.restore();
}
