import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import {
  chorusReady, Copier, ZineSheet, RansomWord, Stamper, StampMark, CassetteDeck, CopyPile,
  notebookArt, zineArt, xerox, contactShadow,
  type ZineMarks,
} from '../../../heroes/ft-chorus.ts';
import { FtPage } from '../../../heroes/ft-page.ts';
import { FtCounter } from '../../../heroes/ft-gap.ts';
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

/** the ransom hook's letter height (m), 16:9 / 9:16: smaller in 9:16 so FIRST TRY! fits the tall frame's width (at
 *  0.034 the F was cut at the left edge and the ! lost off the right in all three hook shots: ch1 37.5-39.3, ch2
 *  83.9-85.3, the final's F2 150.8-152.7) */
const HOOK_H = { l: 0.034, p: 0.03 };

export interface SetCfg {
  /** seed for the zine's xerox and the ransom cuts (ch1 1, ch2 2) */
  seed: number;
  /** ch2: the zine page carries the probe cards */
  cards?: boolean;
  /** the real page as an image (A's aPageArt for ch1, C's v2PageArt for ch2); the sheets take its shape */
  pageArt?: HTMLCanvasElement;
  /** where the zine's red marker goes on that page (fractions of the sheet; ft-chorus.ts › zineArt) */
  marks?: ZineMarks;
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
  counterL: new THREE.Vector3(-0.105, 0, 0.6),
  counterR: new THREE.Vector3(0.105, 0, 0.6),
  /** the under-glass page (S1) sits on the left copier's glass */
};

/** A's heroes are in centimetres; the chorus set is in metres */
const CM = 0.01;
/** the TRIES counters on the desk are drawn this much bigger than on the page, so they read at desk distance */
const COUNTER_SCALE = 2.2;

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
  counterL!: FtCounter;
  counterR!: FtCounter;
  page!: FtPage;
  /** THE GAP continued off the pad across the desk (a glowing red strip) */
  deskLine!: THREE.Mesh;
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
    // A's desk and pad (heroes/ft-page.ts, cm → m): the walnut desk, a fresh page on the pad between the copiers
    // (the page we copy was torn off it). Its lamp body would stand inside the left copier: hidden; we light the set
    S.page = await FtPage.create(cin, { lampBody: false, props: false });
    S.page.group.scale.setScalar(CM);
    R.add(S.page.group);
    // THE GAP continued off the pad across the desk (a strip of red), BEFORE / AFTER at its far end
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 3), new THREE.MeshStandardMaterial({ color: FT.gap, emissive: new THREE.Color(FT.gap), emissiveIntensity: 0.35, roughness: 0.5 }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.0006;
    R.add(line);
    S.deskLine = line;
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

    // the art: the real page (cfg.pageArt; the stand-in notebookArt without it) → the zine copy. The sheets take the
    // page's shape (30 × 38 for the notebook page; A4 for the stand-in and E's poster)
    S.pageArt = cfg.pageArt ?? notebookArt({ seed: cfg.seed, cards: cfg.cards });
    const sheetH = cfg.pageArt ? (0.21 * cfg.pageArt.height) / cfg.pageArt.width : 0.297;
    S.zineCanvas = zineArt(S.pageArt, { seed: cfg.seed, marks: cfg.marks });
    const echoCanvas = xerox(S.zineCanvas, { seed: cfg.seed + 9, gen: 2, surround: 0.03 });

    // the page on the left copier's glass, face down (S1's under-glass view)
    S.scanPage = await ZineSheet.create(cin, { art: S.pageArt, h: sheetH, curl: 0.2, staple: false });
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
    // (its lower-right corner lies flat: the echo copy lands over it, ch1-shots.ts)
    S.zine = await ZineSheet.create(cin, { art: S.zineCanvas, h: sheetH, flat: [1, 1] });
    S.zine.group.position.copy(PLACE.zine).setY(0.0008);
    S.zine.group.rotation.y = -0.06;
    R.add(S.zine.group);
    S.echoSheet = await ZineSheet.create(cin, { art: echoCanvas, h: sheetH });
    R.add(S.echoSheet.group);
    // the right copier's single sheet in its tray
    S.rightCopy = await ZineSheet.create(cin, { art: S.zineCanvas, w: 0.21, h: sheetH });
    S.rightCopy.group.position.set(PLACE.copierR.x - Copier.W / 2 - 0.12, 0.19, PLACE.copierR.z);
    S.rightCopy.group.rotation.set(0, Math.PI / 2, 0.12);
    R.add(S.rightCopy.group);

    // the ransom hook (twice: on "first try!" in line 1 and the later "First try!")
    S.hook = await RansomWord.create(cin, CHORUS_KIT.hook, { height: cin.portrait ? HOOK_H.p : HOOK_H.l, seed: cfg.seed });
    S.hookFt = await RansomWord.create(cin, CHORUS_KIT.hook, { height: 0.03, seed: cfg.seed + 5 });
    S.zine.group.add(S.hook.group, S.hookFt.group);
    S.hook.group.position.set(0, 0.0022, -0.06);
    S.hook.group.rotation.y = 0.05;
    S.hookFt.group.position.set(0.02, 0.0024, 0.035);
    S.hookFt.group.rotation.y = -0.07;

    // NOBODY stamps slammed diagonally across the right half of the zine page (the AFTER column), each bigger;
    // the last one is so big it crosses the red line
    // (the first lands below the marker scrawl, so it reads clean; every stamp is kept inside the sheet, STAMP_MARGIN
    // from its edges: a stamp never inks the desk)
    const STAMP_AT: [number, number, number][] = [[0.045, 0.078, 0.42], [0.036, 0.06, 0.22], [0.012, 0.036, 0.5]];
    const STAMP_MARGIN = 0.008;
    for (let i = 0; i < cfg.stamps.length; i++) {
      const [x0, z0, rot] = STAMP_AT[i % 3];
      const sw = cfg.stamps[i], sh = (sw * 360) / 1024;
      const ex = (sw / 2) * Math.abs(Math.cos(rot)) + (sh / 2) * Math.abs(Math.sin(rot)) + STAMP_MARGIN;
      const ez = (sw / 2) * Math.abs(Math.sin(rot)) + (sh / 2) * Math.abs(Math.cos(rot)) + STAMP_MARGIN;
      const x = Math.max(-0.105 + ex, Math.min(0.105 - ex, x0));
      const z = Math.max(-0.1485 + ez, Math.min(0.1485 - ez, z0));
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

    // the TRIES counters (A's heroes/ft-gap.ts): the left rolls every beat (the section schedules it), the right never moves
    S.counterL = new FtCounter({ digits: 6, plate: SHARED.tries.left, start: 0 });
    S.counterL.group.scale.setScalar(CM * COUNTER_SCALE);
    S.counterL.group.position.copy(PLACE.counterL);
    S.counterL.group.rotation.y = 0.12;
    S.counterR = new FtCounter({ digits: 4, plate: SHARED.tries.right, red: true, reset: false, start: 1 });
    S.counterR.group.scale.setScalar(CM * COUNTER_SCALE);
    S.counterR.group.position.copy(PLACE.counterR);
    S.counterR.group.rotation.y = -0.12;
    R.add(S.counterL.group, S.counterR.group);
    // their steel has no envMap of its own, so three would give it the room's full reflection (a milky glare in
    // this dark set): take control of it
    for (const g of [S.counterL.group, S.counterR.group])
      g.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && 'envMapIntensity' in m && !m.envMap) {
          m.envMap = cin.envMap;
          m.envMapIntensity = m.metalness > 0.5 ? 0.35 : 0.06;
          m.needsUpdate = true;
        }
      });
    for (const c of [S.counterL, S.counterR]) {
      const sh = contactShadow(0.075 * COUNTER_SCALE, 0.04 * COUNTER_SCALE, 0.5);
      sh.position.set(c.group.position.x, 0.0003, c.group.position.z);
      R.add(sh);
    }

    // light: the desk lamp (warm key, upper left), the copiers' cold fill, a cool rim from behind
    S.lamp = new THREE.SpotLight('#FFD8A8', 14, 6, 0.95, 0.6, 1.6);
    S.lamp.position.set(-1.0, 1.5, 0.15);
    S.lamp.target.position.set(-0.3, 0, 0.1);
    R.add(S.lamp, S.lamp.target);
    S.copierFill = new THREE.PointLight('#CFFFE6', 0.8, 3, 1.6);
    S.copierFill.position.set(-0.4, 0.7, 0.3);
    R.add(S.copierFill);
    S.rim = new THREE.DirectionalLight('#BFD0FF', 0.25);
    S.rim.position.set(0.5, 1.0, -2);
    R.add(S.rim);
    R.add(new THREE.AmbientLight('#FFFFFF', 0.06));
    return S;
  }

  /** pose A's page and counters at t (A's lamp light is set for cm; scaled to metres its falloff would blaze) */
  updateHeroes(t: number) {
    this.page.update(t);
    this.page.lampLight.intensity *= Math.pow(CM, 1.8);
    this.counterL.update(t);
    this.counterR.update(t);
  }

  /** a point on the zine page in world space (u, v in −0.5..0.5 across width and height) */
  zineWorld(u: number, v: number, y = 0, out = new THREE.Vector3()) {
    this.zine.group.updateWorldMatrix(true, false);
    return this.zine.group.localToWorld(out.set(u * 0.21, y, v * 0.297));
  }
}
