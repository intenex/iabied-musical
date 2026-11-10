import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { HC } from '../palette.ts';
import { INTRO } from '../copy.ts';
import { canvas, texture, laidPaper, deckleMask, inkText, font, measure, ruleBorder, fleuron, blurAlpha, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat } from '../../../heroes/hc-office.ts';

/**
 * Builder A's intro props (sections/intro.ts):
 *   Broadside  the title poster on the blotter: `No. 07`, then HOPES presses in
 *              letter by letter on "hopes", & COPES on "copes", then the
 *              dictionary footnote. Every printed element has an id; set({ press })
 *              takes one 0..1 value per id (PRESS_IDS), so each element can
 *              press in on its own word.
 *   CastCard   a little playbill card (THE DEBUNKER, THE CHORUS) that slides in.
 *   Match      a struck match: the flare, the small flame, its warm light.
 * All words: copy.ts INTRO / SHARED.
 */

/** the match's light: its steady flame, and the strike's flash (point-light power) */
const MATCH_GLOW = 0.025;
const MATCH_FLARE = 0.8;
const MAX_IDS = 16;
/** ids are stored as R = (id + 1) × ID_STEP so edge rounding never lands on a neighbour's id */
const ID_STEP = 14;
/** the red ink (linear rgb) of the asterisk and the footnote's headword: a solid vermilion-crimson. (Sweep 9: it was
 *  0.62/0.11/0.06, which the lamp lifted to a pale pink on the cream sheet, the faintest type in the film on its key word) */
const RED_INK = [0.24, 0.022, 0.012] as const;
/** the footnote that says what a "cope" is (the only place the film defines the title's word): its size (canvas px on a
 *  1540 px sheet), weight, line spacing and measure. Sweep 9: was 66 px, weight 500, 88, tw - 360: thin grey type */
const FOOT_TYPE = { size: 90, weight: 600, lead: 112, measure: 1100 };
/** printed elements of the broadside, in press order */
export const PRESS_IDS = { H: 0, O: 1, P: 2, E: 3, S: 4, amp: 5, copes: 6, star: 7, foot: 8, issue: 9, kicker: 10 } as const;

/** a sheet whose printed elements press in one by one (shared shader for Broadside and CastCard) */
function pressMaterial(cin: Cinema, map: THREE.Texture, ids: THREE.Texture, alpha: THREE.Texture, bump: THREE.Texture) {
  const mat = officeMat(cin, { map, color: paperTone(), alphaMap: alpha, alphaTest: 0.5, bumpMap: bump, bumpScale: -1.4, roughness: 0.82, side: THREE.DoubleSide, env: 0.05 });
  const u = {
    uIds: { value: ids },
    uPress: { value: new Array(MAX_IDS).fill(0) as number[] },
    uInk: { value: new THREE.Color(HC.ink) },
    uSlide: { value: 0 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uIds; uniform float uPress[${MAX_IDS}]; uniform vec3 uInk;`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec4 w = texture2D(uIds, vMapUv);
          int id = int(floor(w.r * 255.0 / ${ID_STEP.toFixed(1)} + 0.5)) - 1;
          float p = 0.0;
          for (int i = 0; i < ${MAX_IDS}; i++) if (i == id) p = uPress[i];
          // the forme kisses (a grey ghost), then the full black impression
          float k = w.a * smoothstep(0.0, 0.3, p) * (0.5 + 0.5 * smoothstep(0.2, 1.0, p));
          if (id < 0) k = 0.0;
          vec3 inkC = uInk;
          // id colour channel g carries a tint flag (the asterisk and the footnote headword in red)
          inkC = mix(uInk, vec3(${RED_INK.map((v) => v.toFixed(3)).join(', ')}), step(0.5, w.g));
          diffuseColor.rgb = mix(diffuseColor.rgb, inkC, k * 0.95);
        }`,
      );
  };
  return { mat, u };
}

export class Broadside {
  static readonly W = 0.22;
  static readonly H = 0.31;
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  private u: ReturnType<typeof pressMaterial>['u'];
  /** where the HOPES and & COPES lines sit (sheet-local, metres) for sparks/aim */
  readonly anchors: Record<'hopes' | 'copes' | 'foot', THREE.Vector3> = { hopes: new THREE.Vector3(), copes: new THREE.Vector3(), foot: new THREE.Vector3() };
  constructor(readonly cin: Cinema) {
    const W = Broadside.W;
    const H = Broadside.H;
    const tw = 1540;
    const th = Math.round((tw * H) / W);
    const B = INTRO.broadside;
    const [pc, p] = canvas(tw, th);
    laidPaper(p, tw, th, { seed: 70 });
    // the static ink: border, rules (printed already: the forme's furniture)
    const [sc, s] = canvas(tw, th);
    ruleBorder(s, tw, th, 54, HC.ink, 1.8);
    const toUv = (x: number, y: number) => new THREE.Vector3((x / tw - 0.5) * W, (0.5 - y / th) * H, 0);
    // the printed elements, each in its id colour (R = id + 1; G = 1 for red ink)
    const [ic, ix] = canvas(tw, th);
    const idCol = (id: number, red = false) => `rgb(${(id + 1) * ID_STEP},${red ? 255 : 0},0)`;
    // issue line + kicker
    inkText(ix, B.issue, tw / 2, 205, { font: font('display', 800, 70), color: idCol(PRESS_IDS.issue), align: 'center', track: 12, uneven: 0 });
    s.fillStyle = HC.ink;
    s.fillRect(150, 240, tw - 300, 5);
    s.fillRect(150, 254, tw - 300, 2);
    fleuron(s, tw / 2 - 210, 182, 40, HC.ink);
    fleuron(s, tw / 2 + 210, 182, 40, HC.ink, Math.PI);
    inkText(ix, B.kicker, tw / 2, 360, { font: font('display', 700, 64), color: idCol(PRESS_IDS.kicker), align: 'center', track: 22, uneven: 0 });
    // HOPES: five woodtype letters, each its own id (they press in one after another)
    const hf = font('display', 900, 520);
    const word = B.hopes.toUpperCase();
    const track = 8;
    const ww = measure(ix, word, hf, track);
    const scale = Math.min(1, (tw - 260) / ww);
    const hfs = font('display', 900, Math.floor(520 * scale));
    const ww2 = measure(ix, word, hfs, track);
    let x = (tw - ww2) / 2;
    const hy = 860;
    const letterIds = [PRESS_IDS.H, PRESS_IDS.O, PRESS_IDS.P, PRESS_IDS.E, PRESS_IDS.S];
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const cw = measure(ix, ch, hfs, track);
      inkText(ix, ch, x, hy, { font: hfs, color: idCol(letterIds[Math.min(i, 4)]), track, uneven: 0 });
      x += cw;
    }
    this.anchors.hopes.copy(toUv(tw / 2, hy - 200));
    s.fillRect(150, hy + 50, tw - 300, 6);
    // & COPES in a different fount (the serif italic), then the asterisk in red
    const cf = font('serifItalic', 700, 250);
    const cy = hy + 330;
    const cwid = measure(ix, B.copes, cf, 0);
    inkText(ix, B.copes, tw / 2 - 30, cy, { font: cf, color: idCol(PRESS_IDS.copes), align: 'center', uneven: 0 });
    inkText(ix, B.star, tw / 2 - 30 + cwid / 2 + 10, cy - 130, { font: font('display', 900, 170), color: idCol(PRESS_IDS.star, true), uneven: 0 });
    this.anchors.copes.copy(toUv(tw / 2, cy - 80));
    s.fillRect(150, cy + 70, tw - 300, 2);
    // the footnote: a dictionary entry, wrapped
    const F = INTRO.footnote;
    const fy = cy + 190;
    const ff = font('serif', FOOT_TYPE.weight, FOOT_TYPE.size);
    const fhead = font('serif', 800, FOOT_TYPE.size);
    const fpos = font('serifItalic', FOOT_TYPE.weight, FOOT_TYPE.size);
    const lines: { str: string; f: string; red?: boolean }[][] = [];
    const maxW = FOOT_TYPE.measure;
    let cur: { str: string; f: string; red?: boolean }[] = [
      { str: F.head + ' ', f: fhead, red: true },
      { str: F.pos + ' ', f: fpos },
    ];
    let curW = measure(ix, F.head + ' ', fhead) + measure(ix, F.pos + ' ', fpos);
    for (const wd of F.def.split(' ')) {
      const w = measure(ix, wd + ' ', ff);
      if (curW + w > maxW) {
        lines.push(cur);
        cur = [];
        curW = 0;
      }
      cur.push({ str: wd + ' ', f: ff });
      curW += w;
    }
    lines.push(cur);
    lines.forEach((ln, li) => {
      const total = ln.reduce((a, e) => a + measure(ix, e.str, e.f), 0);
      let lx = (tw - total) / 2;
      for (const e of ln) {
        inkText(ix, e.str, lx, fy + li * FOOT_TYPE.lead, { font: e.f, color: idCol(PRESS_IDS.foot, !!e.red), uneven: 0 });
        lx += measure(ix, e.str, e.f);
      }
    });
    this.anchors.foot.copy(toUv(tw / 2, fy + 40));
    p.drawImage(sc, 0, 0);
    // deboss height: the static rules plus the printed elements (all pressed: they dent as they ink)
    const [hc, hx] = canvas(tw, th);
    hx.drawImage(sc, 0, 0);
    hx.globalAlpha = 0.0; // the elements' dents are left out: an unprinted element must not show
    hx.drawImage(ic, 0, 0);
    const bump = texture(blurAlpha(hc, 3), false);
    const idsTex = texture(ic, false);
    idsTex.generateMipmaps = false;
    idsTex.minFilter = THREE.NearestFilter;
    idsTex.magFilter = THREE.NearestFilter;
    const alpha = texture(deckleMask(tw, th, 22, 70), false);
    const pm = pressMaterial(cin, texture(pc, true), idsTex, alpha, bump);
    this.u = pm.u;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), pm.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: alpha, alphaTest: 0.5 });
    this.group.add(this.mesh);
  }
  /** sheet-local anchor → world */
  world(local: THREE.Vector3): THREE.Vector3 {
    this.mesh.updateMatrixWorld(true);
    return local.clone().applyMatrix4(this.mesh.matrixWorld);
  }
  set(p: { pos: THREE.Vector3Like; yaw?: number; lift?: number; tiltX?: number; tiltZ?: number; press: Partial<Record<keyof typeof PRESS_IDS, number>>; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    this.group.position.set(p.pos.x, p.pos.y + (p.lift ?? 0), p.pos.z);
    this.group.rotation.set(p.tiltX ?? 0, p.yaw ?? 0, p.tiltZ ?? 0, 'YXZ');
    const arr = this.u.uPress.value;
    for (let i = 0; i < MAX_IDS; i++) arr[i] = 0;
    for (const [k, v] of Object.entries(p.press)) arr[PRESS_IDS[k as keyof typeof PRESS_IDS]] = clamp01(v ?? 0);
  }
}

/** a little playbill card: a role in display caps, a line in italic under it */
export class CastCard {
  static readonly W = 0.13;
  static readonly H = 0.07;
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  constructor(readonly cin: Cinema, role: string, sub: string, seed = 80, base = '#F1E8D4') {
    const W = CastCard.W;
    const H = CastCard.H;
    const tw = 1300;
    const th = 700;
    const [pc, p] = canvas(tw, th);
    laidPaper(p, tw, th, { seed, base });
    ruleBorder(p, tw, th, 34, HC.ink, 1.4);
    inkText(p, INTRO.castHead, tw / 2, 150, { font: font('display', 700, 46), color: HC.stampDeep, align: 'center', track: 14, uneven: 0.4, seed });
    inkText(p, role, tw / 2, 400, { font: font('display', 900, 210), color: HC.ink, align: 'center', track: 10, maxW: tw - 160, seed: seed + 1 });
    inkText(p, sub, tw / 2, 560, { font: font('serifItalic', 500, 92), color: HC.ink, align: 'center', maxW: tw - 160, seed: seed + 2, uneven: 0.5 });
    const alpha = texture(deckleMask(tw, th, 14, seed), false);
    const mat = officeMat(cin, { map: texture(pc, true), color: paperTone(), alphaMap: alpha, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide, env: 0.06 });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: alpha, alphaTest: 0.5 });
    this.group.add(this.mesh);
  }
  /** pos = centre; the card stands facing `face` (world point) unless flat */
  set(p: { pos: THREE.Vector3Like; quat?: THREE.Quaternion; show?: number; scale?: number }) {
    const show = p.show ?? 1;
    this.group.visible = show > 0.001;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    if (p.quat) this.group.quaternion.copy(p.quat);
    this.group.scale.setScalar(p.scale ?? 1);
  }
}

/** a struck match: stick, head, flame sprite and its warm point light */
export class Match {
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  private flame: THREE.Mesh;
  private flameMat: THREE.ShaderMaterial;
  private head: THREE.Mesh;
  constructor(readonly cin: Cinema) {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.05, 0.0022), officeMat(cin, { color: 0xd8b98a, roughness: 0.8 }));
    stick.position.y = -0.025;
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 12, 8), officeMat(cin, { color: 0x3a120a, roughness: 0.6 }));
    this.head.scale.set(1, 1.4, 1);
    this.flameMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uFlare: { value: 0 }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime, uFlare, uAmt;
        void main(){
          vec2 p = vUv - vec2(0.5, 0.22);
          // a teardrop: round at the bottom, drawn up to a flickering point
          float w = 0.16 * (1.0 - smoothstep(0.0, 0.75, p.y)) + 0.05;
          float sway = sin(uTime*13.0 + p.y*9.0) * 0.02 * p.y;
          float d = length(vec2((p.x - sway) / w, max(p.y, 0.0) * 1.1 + min(p.y, 0.0) * 3.0));
          float core = exp(-d*d*3.0);
          float blue = exp(-pow(length(vec2(p.x/0.06, (p.y + 0.02)/0.05)), 2.0)) * 0.6;
          vec3 c = vec3(1.0, 0.62, 0.22) * core * 3.0 + vec3(1.0, 0.9, 0.7) * pow(core, 4.0) * 6.0 + vec3(0.2, 0.35, 1.0) * blue;
          // the strike: a white sulphur burst
          float burst = exp(-dot(p, p) * 9.0) * uFlare * 18.0;
          c += vec3(1.0, 0.85, 0.6) * burst;
          float a = clamp(core * 1.4 + burst, 0.0, 1.0) * uAmt;
          gl_FragColor = vec4(c * uAmt, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.05), this.flameMat);
    this.flame.position.y = 0.017;
    this.light = new THREE.PointLight(0xffa64d, 0, 3, 2);
    this.light.position.y = 0.012;
    this.group.add(stick, this.head, this.flame, this.light);
  }
  /** flare: 0..1 strike burst; amt: the flame's size/brightness; face the flame plane at the camera */
  set(p: { pos: THREE.Vector3Like; tilt?: number; amt: number; flare: number; t: number; camPos: THREE.Vector3; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(0, 0, p.tilt ?? 0);
    this.flameMat.uniforms.uTime.value = p.t;
    this.flameMat.uniforms.uFlare.value = p.flare;
    this.flameMat.uniforms.uAmt.value = p.amt;
    this.flame.scale.setScalar(0.6 + 0.5 * p.amt + p.flare * 0.8);
    // billboard round y toward the camera
    const wp = new THREE.Vector3();
    this.flame.getWorldPosition(wp);
    this.flame.rotation.y = Math.atan2(p.camPos.x - wp.x, p.camPos.z - wp.z);
    const flick = 1 + 0.12 * Math.sin(p.t * 23) * Math.sin(p.t * 7.1);
    this.light.intensity = (p.amt * MATCH_GLOW + p.flare * MATCH_FLARE) * flick;
  }
}
