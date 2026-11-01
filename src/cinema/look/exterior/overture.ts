import * as THREE from 'three';
import { vinyl } from '../toy/materials.ts';
import { minJerk } from '../../kit/motion.ts';
import { OVERTURE } from './copy.ts';

/**
 * THE OVERTURE (book-00, r8): the fine print. It happens in the prologue's own kitchen, in the prologue's first moment:
 * Felix at the table reading his offer letter, June just inside the door with her box. The camera starts so close to
 * the back of the letter that its fine print fills the frame, reads down the clauses (the last one is the show's title:
 * "If anyone builds it, everyone dies."), THE MUSICAL lands on the piano's bright run, and the camera pulls back off
 * the page to the prologue's frame 0 as Felix looks up at June. One unbroken shot; the prologue continues it.
 *
 * Everything is keyed to the medley's marks (tools/voice/medley.ts: `sting`, `piano`) and the scene's end, so a re-cut
 * of the music keeps the picture on it. The words are in copy.ts (OVERTURE.terms); the edit map is ./EDIT.md.
 */

// ════════════════════════════════════════════════════════════ tunables
/** up from black onto the page (s) */
export const OV_FADE_IN: [number, number] = [0.0, 0.7];
/** the read: the lens glides down the page from the first clause to the title clause (s), min-jerk */
export const OV_READ: [number, number] = [0.35, 4.2];
/**
 * the pull-back off the page to the prologue's frame 0: it starts this long after the bright run (the `sting` mark,
 * THE MUSICAL; negative: before it), so the page has just begun to drift away as the words land, and lands at the
 * scene's end. Long and steady: its fastest is about the QA's camera limit (1 rad/s apparent)
 */
export const OV_PULL_FROM_STING = -0.3;
/** THE MUSICAL: pops on the sting (as before), fades as the camera comes away: [start, end] from the pull's start (s) */
export const OV_MUSICAL_OUT: [number, number] = [1.5, 2.1];
/**
 * the pull's pace: eased in and out over this share of it at each end and steady between (a cosine ramp; its peak is
 * 1 / (1 − ease) of the mean, against min-jerk's 1.875)
 */
export const OV_PULL_EASE = 0.3;
/**
 * the fine print leaves the back of the letter (s from the scene's end) while the camera is well back and the eyes are on
 * Felix's face: the prologue's letter has a plain back (set-tex letterBack)
 */
export const OV_TERMS_OUT: [number, number] = [-2.3, -1.2];
/**
 * the macro: the share of the frame's width the clauses take (their numbers to the longest line's end) as the read
 * starts, and the title clause's share as it ends: the lens leans in on the title as it reads down (landscape, portrait)
 */
export const OV_FILL = { read: { land: 0.62, port: 0.88 }, title: { land: 0.6, port: 0.8 } };
/** and its vertical fov there (deg) */
export const OV_MACRO_FOV = { land: 30, port: 52 };
/** the macro's lens: aperture (the toy look's inside aperture is 0.0024; less here, so a whole clause stays sharp) */
export const OV_MACRO_APERTURE = 0.0011;
/**
 * the read: the lens starts this far up the page (mm from the page's bottom, the heading in frame) and glides down to
 * the title clause, which then sits this high in the frame (frame units above the centre: the frame is 10 tall), with
 * THE MUSICAL under it. Across, the lens centres the title clause (its number to its longest line's end)
 */
export const OV_LOOK = { yFrom: 222, titleAt: { land: 0.36, port: 0.3 } };
/** the pull-back's path: the target lags the position this share of the move (a crane that leaves before it looks up) */
export const OV_PULL_LAG = 0.12;
/**
 * and it goes in log distance from the page: off the letter slowly, faster once the room is far (a straight min-jerk ran
 * the lens past Felix's hand and face at 1.1 m/s, 135 deg/s across the frame at 8.5 s, QA cam-overspeed and strobe)
 */
export const OV_PULL_LOG = true;
/** the shutter's sub-frames during the pull-back, at least (the strobe's depth probes see the room, not the letter in front) */
export const OV_PULL_SAMPLES = 16;
/** THE MUSICAL's place under the title (frame units from the centre: the frame is 10 tall) */
export const OV_MUSICAL_Y = { land: -1.9, port: -1.05 };
/** the camera lands (and the cast has settled into the prologue's frame 0) this long before the clip's end (s): the
 * muxed film can end a frame or two short of the timing's duration */
export const OV_LAND_EARLY = 0.12;

// ════════════════════════════════════════════════════════════ the page (A4, as set-props.ts builds the letter)
const LW = 210;
const LH = 297;
/** canvas px per mm (the macro fills ~1080 px with ~90 mm of page) */
const K = 11.43;
/** layout in the page's reading frame (as read from the back): mm from the reading-left edge and up from the bottom */
const COL = { num: 22, text: 33 };
const SIZE = { head: 4.6, clause: 6.0, sign: 3.4 };
const PITCH = 8.6;
const Y = { head: 238, rule: 232, first: 214, gap: 9.0, sign: 104 };
const INK = 'rgba(29, 35, 51, 0.92)';
const FAINT = 'rgba(29, 35, 51, 0.55)';

let fontsP: Promise<void> | null = null;
const FAM = 'OvTerms';
const FAM_B = 'OvTermsB';
function fontsReady() {
  if (!fontsP)
    fontsP = Promise.all(
      [
        [FAM, '/fonts/static/InterTight-500.ttf'],
        [FAM_B, '/fonts/static/InterTight-800.ttf'],
      ].map(async ([fam, url]) => {
        const f = new FontFace(fam, `url(${url})`);
        document.fonts.add(await f.load());
      }),
    ).then(() => undefined);
  return fontsP;
}

/**
 * the fine print on the back of the offer letter: ink only (transparent paper), drawn mirrored so it reads the right way
 * round from behind the page (the page's front is +z; set-props draws the back BackSide). Returns the texture and where
 * the title clause sits (mm, reading frame).
 */
async function termsTexture() {
  await fontsReady();
  const W = Math.round(LW * K);
  const H = Math.round(LH * K);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // clean paper (the overlay covers the back's faint show-through while it's the picture, then fades back to it), with the
  // back's two fold lines (set-tex letterBack)
  g.fillStyle = '#f6f2e9';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0, 0, 0, 0.07)';
  g.fillRect(0, H / 3, W, (2 * H) / 594);
  g.fillRect(0, (2 * H) / 3, W, (2 * H) / 594);
  // reading frame: x mm from the reading-left edge, y mm up from the bottom → canvas px, mirrored for the back
  g.translate(W, 0);
  g.scale(-1, 1);
  const px = (x: number) => x * K;
  const py = (y: number) => (LH - y) * K;
  const T = OVERTURE.terms;
  g.textBaseline = 'alphabetic';
  // the heading and a rule
  g.fillStyle = INK;
  g.font = `800 ${SIZE.head * K}px ${FAM_B}`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${0.9 * K}px`;
  g.fillText(T.head, px(COL.num), py(Y.head));
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
  g.fillRect(px(COL.num), py(Y.rule), px(150), 0.35 * K);
  // the clauses, numbered, with a hanging indent; the last is the title
  let y = Y.first;
  const all = [...T.clauses, T.title];
  let titleY = 0;
  let titleW = 0;
  let blockW = 0;
  all.forEach((lines, i) => {
    const n = T.first + i;
    g.fillStyle = INK;
    g.font = `800 ${SIZE.clause * K}px ${FAM_B}`;
    g.fillText(`${n}.`, px(COL.num), py(y));
    // (the last clause, the title, in bold: the one line of the fine print that matters)
    const last = i === all.length - 1;
    g.font = last ? `800 ${SIZE.clause * K}px ${FAM_B}` : `500 ${SIZE.clause * K}px ${FAM}`;
    lines.forEach((l, k) => g.fillText(l, px(COL.text), py(y - k * PITCH)));
    blockW = Math.max(blockW, ...lines.map((l) => g.measureText(l).width / K));
    if (i === all.length - 1) {
      titleY = y - ((lines.length - 1) * PITCH) / 2;
      titleW = Math.max(...lines.map((l) => g.measureText(l).width)) / K;
    }
    y -= lines.length * PITCH + Y.gap;
  });
  // the line he hasn't signed
  g.fillStyle = FAINT;
  g.font = `500 ${SIZE.sign * K}px ${FAM}`;
  g.fillText(T.sign, px(COL.text + 46), py(Y.sign));
  g.fillRect(px(COL.text + 46 + 17), py(Y.sign) + 0.6 * K, px(62), 0.3 * K);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex: t, titleY, titleW: COL.text - COL.num + titleW, titleX: (COL.num + COL.text + titleW) / 2, blockW: COL.text - COL.num + blockW, blockX: (COL.num + COL.text + blockW) / 2 };
}

// ════════════════════════════════════════════════════════════ the shot
export interface OvPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  roll: number;
  focus: number;
  aperture: number;
}
type Land = { pos: THREE.Vector3; target: THREE.Vector3; fov: number };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, x: number) => minJerk(Math.min(1, Math.max(0, (x - a) / (b - a))));

export class OvertureShot {
  /** the letter's back face (set-props: BackSide), whose world matrix is the page's frame */
  private back?: THREE.Mesh;
  private overlay?: THREE.Mesh;
  private titleY = 150;
  /** the title clause's width on the page, its number to its longest line's end, and its centre across (mm) */
  private titleW = 88;
  private titleX = 66;
  /** and all the clauses' (mm) */
  private blockW = 110;
  private blockX = 75;

  /** put the fine print on the back of the letter (the toy look must be set up: it builds the prop) */
  async setup(toyGroup: THREE.Object3D) {
    const letter = toyGroup.getObjectByName('prop-letter');
    if (!letter) throw new Error('overture: no prop-letter in the toy set');
    letter.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !this.back && (m.material as THREE.Material).side === THREE.BackSide) this.back = m;
    });
    if (!this.back) throw new Error('overture: the letter has no back face');
    const bm = this.back.material as THREE.MeshPhysicalMaterial;
    const { tex, titleY, titleW, titleX, blockW, blockX } = await termsTexture();
    this.titleY = titleY;
    this.titleW = titleW;
    this.titleX = titleX;
    this.blockW = blockW;
    this.blockX = blockX;
    const mat = vinyl({ color: 0xffffff, map: tex, rough: 0.8, sheen: 0.1, coat: 0, wrap: 0.5, sss: [0.9, 0.85, 0.75], speckle: 0, env: bm.envMap ?? undefined, envI: bm.envMapIntensity, side: THREE.BackSide, transparent: true, opacity: 1 });
    // (no shadows on it: the page's back takes the lamp only through the wrap, and its own shadow test striped it in
    // bands a few mm apart at this distance (acne), invisible at the prologue's distance, loud in the macro)
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -1;
    this.overlay = new THREE.Mesh(this.back.geometry, mat);
    this.overlay.name = 'overture-terms';
    this.overlay.castShadow = false;
    this.overlay.receiveShadow = false;
    // a hair behind the back face (on the reader's side)
    this.overlay.position.z = -0.00025;
    this.overlay.renderOrder = 2;
    this.back.add(this.overlay);
  }

  /** the fine print's ink, 1 → 0 over OV_TERMS_OUT (the prologue's letter has a plain back) */
  terms(t: number, end: number) {
    if (!this.overlay || !this.back) return;
    const a = 1 - ss(end + OV_TERMS_OUT[0], end + OV_TERMS_OUT[1], t);
    const m = this.overlay.material as THREE.MeshPhysicalMaterial;
    m.opacity = a;
    this.overlay.visible = a > 0.002;
    m.envMapIntensity = (this.back.material as THREE.MeshPhysicalMaterial).envMapIntensity;
  }

  /** a point on the page in its reading frame (mm from the reading-left edge, mm up), in world space */
  pagePoint(xr: number, y: number) {
    const b = this.back!;
    b.updateWorldMatrix(true, false);
    // page-local metres: x is the front's right (reading x runs the other way), y up from the bottom edge
    return V((LW / 2 - xr) / 1000, y / 1000, 0).applyMatrix4(b.matrixWorld);
  }
  /** the page's frame in world space: the normal out of its back, its up, and the reading direction */
  pageAxes() {
    const b = this.back!;
    b.updateWorldMatrix(true, false);
    const e = b.matrixWorld.elements;
    const x = V(e[0], e[1], e[2]).normalize();
    const y = V(e[4], e[5], e[6]).normalize();
    const z = V(e[8], e[9], e[10]).normalize();
    return { out: z.clone().negate(), up: y, read: x.clone().negate() };
  }

  /** the macro pose at t: square on to the back of the page, the lens on the reading point, the page's up as the frame's */
  macro(t: number, P: boolean, aspect: number): OvPose {
    const fov = P ? OV_MACRO_FOV.port : OV_MACRO_FOV.land;
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * aspect);
    const k = P ? 'port' : 'land';
    const u = ss(OV_READ[0], OV_READ[1], t);
    // the frame's width on the page (mm): all the clauses at the start, the title clause at the end (in log, a steady lean)
    // (never narrower than all the clauses: in 9:16 the ones above the title stay in frame, and must not be cut)
    const w0 = this.blockW / OV_FILL.read[k];
    const w1 = Math.max(this.titleW / OV_FILL.title[k], this.blockW / OV_FILL.read[k]);
    const frameW = Math.exp(THREE.MathUtils.lerp(Math.log(w0), Math.log(w1), u));
    // the read ends with the title clause OV_LOOK.titleAt above the frame's centre
    const yTo = this.titleY - (OV_LOOK.titleAt[k] / 10) * (w1 / aspect);
    // (and starts with the heading in frame, the page's top edge never in it: a tall 9:16 frame starts lower)
    const yFrom = Math.min(OV_LOOK.yFrom, LH - w0 / aspect / 2 - 8);
    const yMm = THREE.MathUtils.lerp(yFrom, yTo, u);
    // (across: the title clause's centre in landscape, where it's alone; all the clauses' in 9:16, where they're all in)
    const xTo = w1 > this.titleW / OV_FILL.title[k] + 1e-6 ? this.blockX : this.titleX;
    const target = this.pagePoint(THREE.MathUtils.lerp(this.blockX, xTo, u), yMm);
    const ax = this.pageAxes();
    const d = frameW / 1000 / (2 * Math.tan(hfov / 2));
    const pos = target.clone().addScaledVector(ax.out, d);
    return { pos, target, fov, roll: rollFor(pos, target, ax.up), focus: d, aperture: OV_MACRO_APERTURE };
  }

  /**
   * the overture's camera at t: the macro (reading, then holding on the title), then the pull-back to `land` (the
   * prologue's frame 0) from `pull` to `end`, all smooth; `lens` is the toy look's own focus and aperture for that frame
   */
  cam(t: number, P: boolean, aspect: number, pull: number, end: number, land: Land, lens: { focus: number; aperture: number }): OvPose {
    const m = this.macro(Math.min(t, pull), P, aspect);
    // (the letter moves a little as Felix breathes: the macro stays on it while it's the picture)
    if (t <= pull) return m;
    const mNow = this.macro(t, P, aspect);
    const u = cruise((t - pull) / (end - pull), OV_PULL_EASE);
    const uT = cruise((t - pull - OV_PULL_LAG * (end - pull)) / ((1 - OV_PULL_LAG) * (end - pull)), OV_PULL_EASE);
    // (the share of the way in log distance from the page: the lens's distance to it grows by the same factor each moment)
    const d0 = mNow.pos.distanceTo(mNow.target);
    const d1 = Math.max(d0 * 1.01, land.pos.distanceTo(mNow.target));
    const uP = OV_PULL_LOG ? (Math.exp(u * Math.log(d1 / d0)) - 1) / (d1 / d0 - 1) : u;
    const pos = mNow.pos.clone().lerp(land.pos, uP);
    const target = mNow.target.clone().lerp(land.target, uT);
    const fov = THREE.MathUtils.lerp(m.fov, land.fov, u);
    // focus in log distance from the page to the room; the roll unwinds to level
    const focus = Math.exp(THREE.MathUtils.lerp(Math.log(mNow.focus), Math.log(lens.focus), u));
    const aperture = THREE.MathUtils.lerp(m.aperture, lens.aperture, u);
    return { pos, target, fov, roll: mNow.roll * (1 - u), focus, aperture };
  }

  /** where the title clause is on the page (mm up), for the type under it */
  get title() {
    return this.titleY;
  }
}

/**
 * a steady move with eased ends: 0..1 over u in 0..1, its speed rising on a cosine over the first `a`, flat, and falling
 * over the last `a` (no jump in speed or acceleration)
 */
function cruise(u: number, a: number) {
  const x = Math.min(1, Math.max(0, u));
  const V = 1 / (1 - a);
  const head = (v: number) => V * (v / 2 - (a / (2 * Math.PI)) * Math.sin((Math.PI * v) / a));
  if (x < a) return head(x);
  if (x > 1 - a) return 1 - head(1 - x);
  return V * (a / 2 + (x - a));
}

/** the roll (rad, as Cinema.shot applies it: rotateZ after lookAt with world up) that makes `up` the frame's up */
function rollFor(pos: THREE.Vector3, target: THREE.Vector3, up: THREE.Vector3) {
  const zc = pos.clone().sub(target).normalize();
  const xc = V(0, 1, 0).cross(zc).normalize();
  const yc = zc.clone().cross(xc);
  const ud = up.clone().addScaledVector(zc, -up.dot(zc)).normalize();
  return Math.atan2(-ud.dot(xc), ud.dot(yc));
}
