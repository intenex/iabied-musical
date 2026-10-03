import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { hash } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import {
  chorusReady, Copier, ZineSheet, RansomWord, Stamper, StampMark, CassetteDeck, CopyPile,
  notebookArt, zineArt, xerox, contactShadow,
} from '../../../heroes/ft-chorus.ts';
import { FT } from '../palette.ts';
import { SHARED, CHORUS_KIT } from '../copy.ts';

/**
 * THE CHORUS SET (builder B; ch1.ts and ch2.ts both build one): the desk under
 * the lamp, the red line running across it (THE GAP, continued off the page),
 * a copier on each side of the line (the left one spits copies, `COPIES: ∞`;
 * the right one holds one sheet, `COPIES: 1`), the pile of copies, the
 * cassette deck, the zine page on the right of the line with its ransom hook
 * and NOBODY stamps, and both TRIES counters.
 *
 * STAND-INS (until builder A lands heroes/ft-page.ts and ft-gap.ts): the desk,
 * the red line on the desk, BEFORE/AFTER, and the two counters below are
 * marked `STAND-IN`. Swap them for A's hero calls behind the same names.
 *
 * World: metres, y up, the desk top at y = 0. THE GAP runs along z at x = 0:
 * BEFORE is −x (screen left), AFTER is +x.
 */

export interface SetCfg {
  /** seed for the zine's xerox and the ransom cuts (ch1 1, ch2 2) */
  seed: number;
  /** ch2: the zine page carries the probe cards */
  cards?: boolean;
  /** copies already on the left pile when the section starts */
  pileBase: number;
  /** how many NOBODY stamps (one per tag) and their widths (m) */
  stamps: number[];
}

/** where things sit on the desk (named so a shot can find them) */
export const PLACE = {
  /** the left copier (its output slot faces −x, toward the pile) */
  copierL: new THREE.Vector3(-0.62, 0, -0.12),
  /** the right copier (after the line); it is turned round so its slot faces the line */
  copierR: new THREE.Vector3(0.78, 0, -0.12),
  /** the pile of copies on the desk past the end of the left copier's (overflowing) output tray */
  pile: new THREE.Vector3(-1.36, 0, 0.02),
  /** the cassette deck, before the line */
  deck: new THREE.Vector3(-0.32, 0, 0.36),
  /** the zine page (the one real copy), after the line */
  zine: new THREE.Vector3(0.3, 0, 0.3),
  /** the TRIES counters: left of the line and right of it, near the zine */
  counterL: new THREE.Vector3(-0.2, 0, 0.62),
  counterR: new THREE.Vector3(0.2, 0, 0.62),
  /** the under-glass page (S1) sits on the left copier's glass */
};

// ---------------------------------------------------------------- stand-ins
/** STAND-IN for A's desk (heroes/ft-page.ts): a dark oak desk top */
function deskCanvas() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3A2516';
  g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 260; i++) {
    const y = hash(i * 1.7) * 1024;
    g.strokeStyle = `rgba(${hash(i) < 0.5 ? '20,10,4' : '90,60,36'},${0.15 + hash(i * 3.1) * 0.25})`;
    g.lineWidth = 1 + hash(i * 5.3) * 5;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 2048; x += 64) g.lineTo(x, y + Math.sin(x * 0.004 + i) * 14 + Math.sin(x * 0.019 + i * 2) * 4);
    g.stroke();
  }
  return c;
}

/** STAND-IN for A's mechanical counter (heroes/ft-gap.ts): a steel box with six black wheels */
export class CounterStandIn {
  group = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private digitTex: THREE.Texture[] = [];
  static create(cin: Cinema, label: string) {
    const k = new CounterStandIn();
    const steel = new THREE.MeshStandardMaterial({ color: FT.steel, roughness: 0.35, metalness: 1 });
    steel.envMap = cin.envMap;
    steel.envMapIntensity = 0.7;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.07), steel);
    box.position.y = 0.03;
    k.group.add(box);
    for (let d = 0; d < 10; d++) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 96;
      const g = c.getContext('2d')!;
      g.fillStyle = '#0B0B0C';
      g.fillRect(0, 0, 64, 96);
      g.fillStyle = '#F4F2EC';
      g.font = '700 70px "Martian Mono"';
      g.textAlign = 'center';
      g.fillText(String(d), 32, 74);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      k.digitTex.push(t);
    }
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.034), new THREE.MeshStandardMaterial({ map: k.digitTex[0], roughness: 0.5 }));
      m.position.set(-0.07 + i * 0.028, 0.032, 0.0351);
      k.group.add(m);
      k.wheels.push(m);
    }
    const lc = document.createElement('canvas');
    lc.width = 512;
    lc.height = 64;
    const lg = lc.getContext('2d')!;
    lg.fillStyle = '#0E0E10';
    const r = fitText(lg, label, { x: 4, y: 4, w: 504, h: 56 }, { id: 'try/ch/counter-standin', family: 'Martian Mono', weight: 700, maxSize: 44, minSize: 12, upper: true, align: 'center', valign: 'middle' });
    drawFitted(lg, r);
    const lt = new THREE.CanvasTexture(lc);
    lt.colorSpace = THREE.SRGBColorSpace;
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.0225), new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.6 }));
    lm.position.set(0, 0.0605, 0.01);
    lm.rotation.x = -Math.PI / 2;
    k.group.add(lm);
    const sh = contactShadow(0.2, 0.07, 0.4);
    sh.position.y = 0.0004;
    k.group.add(sh);
    return k;
  }
  update(value: number) {
    const s = String(Math.max(0, Math.floor(value)) % 1000000).padStart(6, '0');
    this.wheels.forEach((w, i) => {
      (w.material as THREE.MeshStandardMaterial).map = this.digitTex[Number(s[i])];
    });
  }
}

// ---------------------------------------------------------------- the set
export class ChorusSet {
  root = new THREE.Group();
  copierL!: Copier;
  copierR!: Copier;
  deck!: CassetteDeck;
  pile!: CopyPile;
  zine!: ZineSheet;
  echoSheet!: ZineSheet;
  rightCopy!: ZineSheet;
  scanPage!: ZineSheet;
  interior = new THREE.Group();
  hook!: RansomWord;
  hookFt!: RansomWord;
  stamper!: Stamper;
  marks: StampMark[] = [];
  counterL!: CounterStandIn;
  counterR!: CounterStandIn;
  lamp!: THREE.SpotLight;
  copierFill!: THREE.PointLight;
  rim!: THREE.DirectionalLight;
  pageArt!: HTMLCanvasElement;
  zineCanvas!: HTMLCanvasElement;
  cfg!: SetCfg;

  static async create(cin: Cinema, cfg: SetCfg) {
    await chorusReady();
    const S = new ChorusSet();
    S.cfg = cfg;
    const R = S.root;
    // STAND-IN desk
    const deskTex = new THREE.CanvasTexture(deskCanvas());
    deskTex.colorSpace = THREE.SRGBColorSpace;
    deskTex.anisotropy = 8;
    const deskMat = new THREE.MeshStandardMaterial({ map: deskTex, roughness: 0.42, metalness: 0 });
    deskMat.envMap = cin.envMap;
    deskMat.envMapIntensity = 0.08;
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), deskMat);
    desk.rotation.x = -Math.PI / 2;
    R.add(desk);
    // STAND-IN: THE GAP continued across the desk (a strip of red), BEFORE / AFTER at its far end
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 3), new THREE.MeshStandardMaterial({ color: FT.gap, emissive: new THREE.Color(FT.gap), emissiveIntensity: 0.35, roughness: 0.5 }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.0006;
    R.add(line);
    const lab = (text: string, x: number, align: 'left' | 'right') => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 160;
      const g = c.getContext('2d')!;
      g.fillStyle = FT.gap;
      const r = fitText(g, text, { x: 8, y: 8, w: 496, h: 144 }, { id: 'try/ch/gap-label', family: 'Big Shoulders Display', weight: 900, maxSize: 140, minSize: 30, upper: true, align, valign: 'middle' });
      drawFitted(g, r);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.1), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.0007, -0.55);
      R.add(m);
    };
    lab(SHARED.gap.before, -0.18, 'right');
    lab(SHARED.gap.after, 0.18, 'left');

    // the copiers
    S.copierL = await Copier.create(cin);
    S.copierL.group.position.copy(PLACE.copierL);
    S.copierR = await Copier.create(cin);
    S.copierR.group.position.copy(PLACE.copierR);
    S.copierR.group.rotation.y = 0; // slot on −x faces the line
    R.add(S.copierL.group, S.copierR.group);
    for (const c of [S.copierL, S.copierR]) {
      const sh = contactShadow(Copier.W, Copier.D, 0.3);
      sh.position.set(c.group.position.x, 0.0003, c.group.position.z);
      R.add(sh);
    }

    // the art: the notebook page (STAND-IN for A's page canvas) → the zine copy
    S.pageArt = notebookArt({ seed: cfg.seed, cards: cfg.cards });
    S.zineCanvas = zineArt(S.pageArt, { seed: cfg.seed });
    const echoCanvas = xerox(S.zineCanvas, { seed: cfg.seed + 9, gen: 2, surround: 0.03 });

    // the page on the left copier's glass, face down (S1's under-glass view)
    S.scanPage = await ZineSheet.create(cin, { art: S.pageArt, curl: 0.2, staple: false });
    const gp = S.copierL.glassWorld(0.5, 0.5);
    S.scanPage.group.position.set(gp.x, gp.y + 0.0012, gp.z);
    S.scanPage.group.rotation.set(Math.PI, 0, 0); // face down, its top edge toward +z: from under the glass it reads upright, as the copier reads it
    R.add(S.scanPage.group);
    // the copier's insides, seen from under the glass: a dark shell, rails and the mirror carriage
    // a dark shell with no top face (BoxGeometry faces: +x, −x, +y, −y, +z, −z), so the glass shows above
    const shellMat = new THREE.MeshStandardMaterial({ color: '#0A0B0C', roughness: 0.8, side: THREE.BackSide });
    shellMat.envMap = cin.envMap;
    shellMat.envMapIntensity = 0.02;
    const noFace = new THREE.MeshBasicMaterial({ visible: false });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(Copier.W * 0.94, Copier.H * 0.9, Copier.D * 0.9), [shellMat, shellMat, noFace, shellMat, shellMat, shellMat]);
    shell.position.set(0, Copier.H * 0.45, 0);
    S.interior.add(shell);
    const railMat = new THREE.MeshStandardMaterial({ color: '#8E959C', metalness: 1, roughness: 0.25 });
    railMat.envMap = cin.envMap;
    railMat.envMapIntensity = 0.5;
    for (const z of [-0.17, 0.21]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, Copier.W * 0.8, 12), railMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(-0.03, Copier.H - 0.02, z);
      S.interior.add(rail);
    }
    S.copierL.group.add(S.interior);

    // the zine copy, after the line (the one real copy), and the echo copy that slides in
    S.zine = await ZineSheet.create(cin, { art: S.zineCanvas });
    S.zine.group.position.copy(PLACE.zine).setY(0.0008);
    S.zine.group.rotation.y = -0.06;
    R.add(S.zine.group);
    S.echoSheet = await ZineSheet.create(cin, { art: echoCanvas });
    R.add(S.echoSheet.group);
    // the right copier's single sheet in its tray
    S.rightCopy = await ZineSheet.create(cin, { art: S.zineCanvas, w: 0.21, h: 0.297 });
    S.rightCopy.group.position.set(PLACE.copierR.x - Copier.W / 2 - 0.12, 0.19, PLACE.copierR.z);
    S.rightCopy.group.rotation.set(0, Math.PI / 2, 0.12);
    R.add(S.rightCopy.group);

    // the ransom hook (twice: on "first try!" in line 1 and the later "First try!")
    S.hook = await RansomWord.create(cin, CHORUS_KIT.hook, { height: 0.034, seed: cfg.seed });
    S.hookFt = await RansomWord.create(cin, CHORUS_KIT.hook, { height: 0.03, seed: cfg.seed + 5 });
    S.zine.group.add(S.hook.group, S.hookFt.group);
    S.hook.group.position.set(0, 0.0022, -0.06);
    S.hook.group.rotation.y = 0.05;
    S.hookFt.group.position.set(0.02, 0.0024, 0.035);
    S.hookFt.group.rotation.y = -0.07;

    // NOBODY stamps slammed diagonally across the right half of the zine page (the AFTER column), each bigger;
    // the last one is so big it crosses the red line
    const STAMP_AT: [number, number, number][] = [[0.052, 0.0, 0.42], [0.05, 0.05, 0.22], [0.045, 0.022, 0.5]];
    for (let i = 0; i < cfg.stamps.length; i++) {
      const [x, z, rot] = STAMP_AT[i % 3];
      const m = await StampMark.create(cin, CHORUS_KIT.stamp, { width: cfg.stamps[i], seed: cfg.seed * 10 + i, rot });
      m.mesh.position.set(x, 0.0019 + i * 0.0001, z);
      S.zine.group.add(m.mesh);
      S.marks.push(m);
    }
    S.stamper = await Stamper.create(cin, CHORUS_KIT.stamp, { width: cfg.stamps[0], seed: cfg.seed });
    S.zine.group.add(S.stamper.group);

    // the cassette deck and the pile
    S.deck = await CassetteDeck.create(cin);
    S.deck.group.position.copy(PLACE.deck);
    S.deck.group.rotation.y = 0.18;
    R.add(S.deck.group);
    const dsh = contactShadow(CassetteDeck.W, CassetteDeck.D, 0.4);
    dsh.position.set(PLACE.deck.x, 0.0003, PLACE.deck.z);
    dsh.rotation.z = 0.18;
    R.add(dsh);
    S.pile = await CopyPile.create(cin, { max: 320, art: S.zineCanvas, seed: cfg.seed });
    S.pile.group.position.copy(PLACE.pile);
    S.pile.group.rotation.y = Math.PI / 2;
    R.add(S.pile.group);

    // STAND-IN counters
    S.counterL = CounterStandIn.create(cin, SHARED.tries.left);
    S.counterL.group.position.copy(PLACE.counterL);
    S.counterL.group.rotation.y = 0.1;
    S.counterR = CounterStandIn.create(cin, SHARED.tries.right);
    S.counterR.group.position.copy(PLACE.counterR);
    S.counterR.group.rotation.y = -0.1;
    R.add(S.counterL.group, S.counterR.group);

    // light: the desk lamp (warm key, upper left), the copiers' cold fill, a cool rim from behind
    S.lamp = new THREE.SpotLight('#FFD8A8', 14, 6, 0.95, 0.6, 1.6);
    S.lamp.position.set(-0.9, 1.6, 0.9);
    S.lamp.target.position.set(-0.3, 0, 0.1);
    R.add(S.lamp, S.lamp.target);
    S.copierFill = new THREE.PointLight('#CFFFE6', 0.8, 3, 1.6);
    S.copierFill.position.set(-0.4, 0.7, 0.3);
    R.add(S.copierFill);
    S.rim = new THREE.DirectionalLight('#BFD0FF', 0.6);
    S.rim.position.set(0.5, 1.0, -2);
    R.add(S.rim);
    R.add(new THREE.AmbientLight('#FFFFFF', 0.06));
    return S;
  }

  /** a point on the zine page in world space (u, v in −0.5..0.5 across width and height) */
  zineWorld(u: number, v: number, y = 0, out = new THREE.Vector3()) {
    this.zine.group.updateWorldMatrix(true, false);
    return this.zine.group.localToWorld(out.set(u * 0.21, y, v * 0.297));
  }
}
