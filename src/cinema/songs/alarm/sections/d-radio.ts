import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silverMat, silver } from '../../../heroes/al-film.ts';
import { AlGauge } from '../../../heroes/al-gauge.ts';
import { PrintedCard, mkCanvas } from '../../../heroes/al-press.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01, seg, hash } from '../../../kit/anim.ts';
import { minJerk, move } from '../../../kit/motion.ts';
import { D_V3 } from '../copy.ts';

/**
 * REEL 4 · TODAY, on the air (builder D, v3 shots STUDIO and RADIO).
 *
 *   STUDIO  an empty broadcasting studio, amber lamplight: walls hung with pleated drapes, a carbon microphone
 *           (a marble block slung on springs inside a brass ring, on a floor stand), the ON AIR lamp over the
 *           door (it strikes and glows), a programme board on an easel: TONIGHT ON THE AIR · THE “GODFATHER OF
 *           AI” · a Nobel Prize winner. NOBODY at the microphone, ever (the brief: no figure, no silhouette).
 *   RADIO   a parlour radio on a side table (B's gauge 'radio' face: the radio's own tuning dial, red THE READING,
 *           black SAID ALOUD), a paper doily under it, a table lamp; the black hand sits on AT LEAST 10% (said
 *           aloud), the red needle swings to MORE THAN 50% on "more"; on "said" the black hand rises to meet it
 *           (he did say so) and the TRANSCRIPT card slides in; on the aside the ALARM knob turns itself down and
 *           the black hand drops back to AT LEAST 10% on "down".
 *
 *   const st = new Studio(cin); await st.ready; st.update(t, { lampOn })      group at STUDIO_AT; STUDIO_CAM
 *   const rd = new Radio(cin);  await rd.ready; rd.setTimeline(T); rd.update(t)   group at RADIO_AT; RADIO_CAM
 */

export const STUDIO_AT = new THREE.Vector3(0, 0, 600);
export const RADIO_AT = new THREE.Vector3(0, 0, -600);

export const STUDIO_CAM = {
  land: { pos: new THREE.Vector3(0.3, 1.42, 2.05), look: new THREE.Vector3(0.12, 1.22, -0.6), fov: 42, push: 0.35 },
  port: { pos: new THREE.Vector3(-0.2, 1.5, 2.9), look: new THREE.Vector3(-0.16, 1.38, -0.6), fov: 62, push: 0.4 },
};
export const RADIO_CAM = {
  land: { pos: new THREE.Vector3(0.18, 1.08, 1.25), look: new THREE.Vector3(0.12, 0.98, 0), fov: 34, push: 0.12 },
  port: { pos: new THREE.Vector3(0.02, 1.02, 1.55), look: new THREE.Vector3(0.0, 0.93, 0), fov: 48, push: 0.12 },
  /** the aside: closer on the dial */
  dial: { pos: new THREE.Vector3(-0.08, 1.02, 0.72), look: new THREE.Vector3(-0.1, 1.0, 0), fov: 32 },
};

/** a pleated drape: a plane folded by sines (w × h m), its pleats running vertically */
function drape(cin: Cinema, w: number, h: number, tone: number, k = 16) {
  const geo = new THREE.PlaneGeometry(w, h, Math.round(w * 60), 2);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin(x * k) * 0.045 + Math.sin(x * k * 0.37 + 1.3) * 0.02);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, silverMat(cin, tone, { rough: 0.85, sheen: 0.7, env: 0.02 }));
}

// ================================================================ THE STUDIO
export class Studio {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  board!: PrintedCard;
  private lampMat: THREE.MeshBasicMaterial;
  private lampLight: THREE.PointLight;
  private lampTex: THREE.CanvasTexture;

  constructor(private cin: Cinema) {
    const g = this.group;
    g.position.copy(STUDIO_AT);
    // the room: drapes on three walls, a carpet, a dark ceiling
    const back = drape(cin, 7, 3.4, 0.42);
    back.position.set(0, 1.7, -1.8);
    g.add(back);
    for (const s of [-1, 1]) {
      const side = drape(cin, 5, 3.4, 0.36, 13);
      side.rotation.y = -s * Math.PI / 2;
      side.position.set(s * 3.0, 1.7, 0.4);
      g.add(side);
    }
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), silverMat(cin, 0.2, { rough: 1, env: 0.01 }));
    carpet.rotation.x = -Math.PI / 2;
    g.add(carpet);
    // a rug with a border under the microphone
    const rug = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), silverMat(cin, 0.32, { rough: 1, env: 0.01 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.1, 0.004, -0.2);
    g.add(rug);
    // the door at the back right, with the ON AIR lamp over it
    const doorMat = silverMat(cin, 0.26, { rough: 0.4, clearcoat: 0.5, env: 0.05 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.06), doorMat);
    door.position.set(1.05, 1.05, -1.72);
    g.add(door);
    for (const [x, y] of [[1.05, 1.55], [1.05, 0.6]] as const) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.02), silverMat(cin, 0.3, { rough: 0.4, clearcoat: 0.5, env: 0.05 }));
      panel.position.set(x, y, -1.68);
      g.add(panel);
    }
    const knobD = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), silverMat(cin, 0.8, { metal: 0.9, rough: 0.25, env: 0.5 }));
    knobD.position.set(0.68, 1.0, -1.66);
    g.add(knobD);
    // the ON AIR lamp: a box with a glass front lettered ON AIR
    const [lcv, lc] = mkCanvas(512, 160);
    lc.fillStyle = '#000';
    lc.fillRect(0, 0, 512, 160);
    lc.fillStyle = '#fff';
    const r = fitText(lc, D_V3.studio.onAir, { x: 20, y: 14, w: 472, h: 132 }, { id: 'alarm/v3/onair', family: 'Big Shoulders Display', weight: 900, maxSize: 130, minSize: 30, upper: true, align: 'center', maxLines: 1, tracking: 0.14 });
    drawFitted(lc, r);
    this.lampTex = new THREE.CanvasTexture(lcv);
    this.lampTex.colorSpace = THREE.SRGBColorSpace;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.12), silverMat(cin, 0.15, { rough: 0.4, metal: 0.4, env: 0.2 }));
    box.position.set(1.05, 2.3, -1.68);
    g.add(box);
    this.lampMat = new THREE.MeshBasicMaterial({ map: this.lampTex, color: silver(1).multiplyScalar(0.05) });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.175), this.lampMat);
    glass.position.set(1.05, 2.3, -1.618);
    g.add(glass);
    this.lampLight = new THREE.PointLight(0xffffff, 0, 3, 1.5);
    this.lampLight.position.set(1.05, 2.2, -1.4);
    g.add(this.lampLight);
    // THE MICROPHONE: a marble block on springs inside a brass ring, on a floor stand
    const mic = new THREE.Group();
    const marble = silverMat(cin, 0.78, { rough: 0.25, clearcoat: 0.8, env: 0.15 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.075), marble);
    mic.add(block);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.135), silverMat(cin, 0.55, { rough: 0.9, sheen: 0.4, env: 0.01 }));
    face.position.z = 0.0385;
    mic.add(face);
    // the face's fine gauze: a few thin horizontal threads
    for (let k = 0; k < 9; k++) {
      const th = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.0015, 0.001), silverMat(cin, 0.75, { rough: 0.5, env: 0.05 }));
      th.position.set(0, -0.06 + k * 0.015, 0.039);
      mic.add(th);
    }
    const brass = silverMat(cin, 0.72, { rough: 0.28, metal: 0.85, env: 0.5 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.011, 10, 64), brass);
    mic.add(ring);
    // eight springs from the block's edge to the ring
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const p0 = new THREE.Vector3(Math.cos(a) * 0.075, Math.sin(a) * 0.09, 0);
      const p1 = new THREE.Vector3(Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0);
      const dir = p1.clone().sub(p0);
      const len = dir.length();
      dir.normalize();
      const side = new THREE.Vector3(-dir.y, dir.x, 0);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        const ph = u * Math.PI * 2 * 9;
        pts.push(p0.clone().addScaledVector(dir, u * len).addScaledVector(side, Math.sin(ph) * 0.006).add(new THREE.Vector3(0, 0, Math.cos(ph) * 0.006)));
      }
      const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.0012, 5), brass);
      mic.add(spring);
    }
    // the yoke and the stand
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.008, 8, 32, Math.PI), brass);
    yoke.rotation.z = Math.PI;
    mic.add(yoke);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.25, 12), brass);
    pole.position.y = -0.21 - 0.62;
    mic.add(pole);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.42, 8), brass);
      leg.position.set(Math.cos(a) * 0.17, -1.44 + 0.04, Math.sin(a) * 0.17);
      leg.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
      mic.add(leg);
    }
    mic.position.set(-0.05, 1.47, -0.25);
    mic.rotation.y = 0.12;
    g.add(mic);
    this.mic = mic;
    // the light: a hanging pendant over the microphone (the key), a warm fill, a rim on the ring
    const pend = new THREE.SpotLight(0xffffff, 22, 6, 0.55, 0.55, 1.4);
    pend.position.set(-0.6, 3.0, 0.6);
    pend.target.position.set(-0.05, 1.3, -0.3);
    g.add(pend, pend.target);
    const rim = new THREE.SpotLight(0xffffff, 14, 6, 0.45, 0.5, 1.4);
    rim.position.set(0.9, 2.6, -1.4);
    rim.target.position.set(-0.05, 1.45, -0.25);
    g.add(rim, rim.target);
    const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.12);
    g.add(fill);
    this.ready = this.build();
  }
  private mic: THREE.Group;

  private async build() {
    const S = D_V3.studio.board;
    this.board = await PrintedCard.create(this.cin, {
      id: 'alarm/v3/board', kind: 'card', w: 0.5, h: 0.66,
      draw: (c, W, H) => {
        // a sign-writer's board: a ruled border, three lines
        c.fillStyle = '#000';
        c.lineWidth = W * 0.012;
        c.strokeRect(W * 0.05, H * 0.04, W * 0.9, H * 0.92);
        c.lineWidth = W * 0.004;
        c.strokeRect(W * 0.075, H * 0.06, W * 0.85, H * 0.88);
        const a = fitText(c, S[0], { x: W * 0.12, y: H * 0.1, w: W * 0.76, h: H * 0.12 }, { id: 'alarm/v3/board0', family: 'Big Shoulders Display', weight: 800, maxSize: H * 0.08, minSize: 10, upper: true, align: 'center', maxLines: 1, tracking: 0.12 });
        drawFitted(c, a);
        c.fillRect(W * 0.3, H * 0.25, W * 0.4, H * 0.006);
        const b = fitText(c, S[1], { x: W * 0.1, y: H * 0.29, w: W * 0.8, h: H * 0.38 }, { id: 'alarm/v3/board1', family: 'Big Shoulders Display', weight: 900, maxSize: H * 0.16, minSize: 12, upper: true, align: 'center', maxLines: 3, lineHeight: 0.95 });
        drawFitted(c, b);
        const d = fitText(c, S[2], { x: W * 0.1, y: H * 0.7, w: W * 0.8, h: H * 0.16 }, { id: 'alarm/v3/board2', family: 'Fraunces', weight: 600, italic: true, maxSize: H * 0.08, minSize: 10, align: 'center', maxLines: 2 });
        drawFitted(c, d);
      },
    }, { mode: 'film', stock: 'card' });
    // the easel: three legs and a ledge
    const wood = silverMat(this.cin, 0.4, { rough: 0.6, env: 0.03 });
    const easel = new THREE.Group();
    for (const [x, z, rz, rx] of [[-0.22, 0, 0.12, -0.05], [0.22, 0, -0.12, -0.05], [0, -0.35, 0, 0.32]] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.7, 0.03), wood);
      leg.position.set(x, 0.85, z);
      leg.rotation.set(rx, 0, rz);
      easel.add(leg);
    }
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.06), wood);
    ledge.position.set(0, 0.78, 0.03);
    easel.add(ledge);
    this.board.group.position.set(0, 0.78 + 0.33, 0.02);
    this.board.group.rotation.x = -0.08;
    easel.add(this.board.group);
    easel.position.set(-0.78, 0, -0.42);
    easel.rotation.y = 0.32;
    this.group.add(easel);
  }

  /** lampOn: seconds since the ON AIR lamp was switched on (< 0 = off): it strikes with a flicker, then glows */
  update(t: number, o: { lampOn: number }) {
    const u = o.lampOn;
    let k = 0;
    if (u >= 0) {
      const flick = u < 0.18 ? (hash(Math.floor(u * 40)) > 0.45 ? 1 : 0.15) : 1;
      k = flick * (0.6 + 0.4 * clamp01(u / 0.4));
    }
    this.lampMat.color.setScalar(0.05 + 3.2 * k);
    this.lampLight.intensity = 1.6 * k;
    // the microphone hangs dead still on its springs; a hair of sway
    this.mic.rotation.z = Math.sin(t * 1.3) * 0.002;
  }
}

// ================================================================ THE RADIO
export class Radio {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  gauge!: AlGauge;
  card!: PrintedCard;
  private doily!: PrintedCard;
  private T = { said: 0, down: 0 };

  constructor(private cin: Cinema) {
    const g = this.group;
    g.position.copy(RADIO_AT);
    // the parlour wall: striped wallpaper (vertical bands), a dado rail, the floor
    const [wcv, wc] = mkCanvas(1024, 512);
    for (let x = 0; x < 1024; x += 64) {
      wc.fillStyle = '#9a9a9a';
      wc.fillRect(x, 0, 32, 512);
      wc.fillStyle = '#b4b4b4';
      wc.fillRect(x + 32, 0, 32, 512);
      wc.fillStyle = '#8a8a8a';
      for (let y = 20; y < 512; y += 60) {
        wc.beginPath();
        wc.arc(x + 48, y, 5, 0, Math.PI * 2);
        wc.fill();
      }
    }
    const wt = new THREE.CanvasTexture(wcv);
    wt.colorSpace = THREE.SRGBColorSpace;
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    wt.repeat.set(4, 2);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), silverMat(cin, 0.3, { rough: 0.9, env: 0.005, map: wt }));
    wall.position.set(0, 1.5, -0.45);
    g.add(wall);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6, 0.05, 0.03), silverMat(cin, 0.3, { rough: 0.4, clearcoat: 0.5, env: 0.05 }));
    rail.position.set(0, 0.9, -0.43);
    g.add(rail);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), silverMat(cin, 0.12, { rough: 0.6, env: 0.03 }));
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);
    // the side table: a round top on a turned pedestal
    const wood = silverMat(cin, 0.24, { rough: 0.35, clearcoat: 0.7, env: 0.08 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 48), wood);
    top.position.set(0, 0.7, -0.08);
    g.add(top);
    const ped = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.2, 0), new THREE.Vector2(0.05, 0.08), new THREE.Vector2(0.035, 0.3), new THREE.Vector2(0.06, 0.45), new THREE.Vector2(0.03, 0.6), new THREE.Vector2(0.08, 0.69)], 24), wood);
    g.add(ped);
    ped.position.set(0, 0, -0.08);
    // a table lamp at the right with a fabric shade: the key (warm, amber on the print)
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.17, 32, 1, true), silverMat(cin, 0.8, { rough: 0.9, env: 0.01, side: THREE.DoubleSide, emissive: 0.25 }));
    shade.position.set(0.33, 1.08, -0.2);
    g.add(shade);
    const lampBase = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.07, 0), new THREE.Vector2(0.08, 0.02), new THREE.Vector2(0.03, 0.06), new THREE.Vector2(0.055, 0.18), new THREE.Vector2(0.012, 0.3)], 20), silverMat(cin, 0.7, { rough: 0.25, metal: 0.8, env: 0.4 }));
    lampBase.position.set(0.33, 0.715, -0.2);
    g.add(lampBase);
    const key = new THREE.PointLight(0xffffff, 0.9, 3, 1.8);
    key.position.set(0.33, 1.02, -0.12);
    g.add(key);
    const front = new THREE.SpotLight(0xffffff, 4, 5, 0.45, 0.6, 1.5);
    front.position.set(-0.9, 1.9, 1.4);
    front.target.position.set(0, 0.95, -0.1);
    g.add(front, front.target);
    const rim = new THREE.SpotLight(0xffffff, 5, 4, 0.5, 0.6, 1.5);
    rim.position.set(-0.6, 1.6, -0.4);
    rim.target.position.set(0, 1.0, -0.1);
    g.add(rim, rim.target);
    this.ready = this.build();
  }

  private async build() {
    const cin = this.cin;
    this.gauge = await AlGauge.create(cin, { face: 'radio', mode: 'film' });
    const s = this.gauge.size;
    this.gauge.group.position.set(-0.1, 0.715 + s.h / 2, -0.12 - s.d / 2);
    this.gauge.group.rotation.y = 0.12;
    this.group.add(this.gauge.group);
    // the doily under the radio (a paper lace, flat on the table)
    this.doily = await PrintedCard.create(cin, { id: 'alarm/v3/radio-doily', kind: 'doily', w: 0.5, h: 0.5, lines: [] });
    this.doily.group.rotation.x = -Math.PI / 2;
    this.doily.group.position.set(-0.08, 0.7155, -0.1);
    this.group.add(this.doily.group);
    // the transcript card
    const L = D_V3.transcript;
    this.card = await PrintedCard.create(cin, { id: 'alarm/v3/transcript', kind: 'transcript', lines: L }, { mode: 'film' });
    this.group.add(this.card.group);
  }

  /** the timeline from word times (call once after ready) */
  setTimeline(T: { start: number; ten: number; more: number; said: number; down: number; downEnd: number }) {
    const g = this.gauge;
    const F = { polite: 'AT LEAST 10%', reading: 'MORE THAN 50%' };
    g.set('black', -1, F.polite);
    g.set('red', -1, F.polite);
    g.ease('red', T.more - 0.12, T.more + 0.5, F.reading, { over: 0.06, settle: 0.5 });
    g.tremble('red', T.more + 0.9, Infinity, 0.004);
    g.knob(T.said - 0.05, T.said + 0.5, F.reading, { lag: 0.08, over: 0.02 });
    g.knob(T.down - 0.3, T.down + 0.12, F.polite, { lag: 0.06, over: 0.04 });
    this.T.said = T.said;
    this.T.down = T.down;
  }

  /** the dial's centre (world) */
  dialWorld() {
    this.group.updateMatrixWorld();
    return this.gauge.group.localToWorld(this.gauge.anchor('face'));
  }

  update(t: number, portrait = false) {
    this.gauge.update(t);
    // the transcript card slides in from the right on "said" and lands propped against the radio's foot
    const u = move(t, this.T.said - 0.1, this.T.said + 0.35, { over: 0.04, settle: 0.3 });
    const k = clamp01(u);
    // 16:9: beside the radio's foot; 9:16: propped in front of it, below the dial
    const x = (portrait ? -0.06 : 0.24) + (1 - k) * 0.7 + (u - k) * 0.4;
    this.card.group.position.set(x, 0.72 + 0.127 / 2 * Math.cos(portrait ? 0.7 : 0.42) + 0.002, portrait ? 0.34 : 0.16);
    this.card.group.rotation.set(portrait ? -0.7 : -0.42, -0.18 + (1 - k) * 0.3, 0.02);
    // 9:16: the card is lowered out of the way as the camera moves in on the dial for the aside
    const out = portrait ? minJerk(seg(t, this.T.down - 1.1, this.T.down - 0.5)) : 0;
    this.card.group.position.y -= out * 0.25;
    this.card.group.visible = t > this.T.said - 0.12 && out < 0.999;
  }
}

export { minJerk, seg };
