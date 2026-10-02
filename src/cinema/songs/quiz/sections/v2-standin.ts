import * as THREE from 'three';
import { QZ } from '../palette.ts';
import { brass, chrome, lacquer, satin, canvas, canvasTex, rrPath } from './v2-props.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';

/**
 * ============================================================ STAND-IN ONLY
 * A crude local stand-in for builder A's Studio Nine (heroes/qz-studio.ts) and
 * builder B's puppets (heroes/qz-puppets.ts), so builder C's v2/v3 can be
 * built and reviewed before those heroes land. DELETE / bypass once they do:
 * the sections talk to the set only through the small adapter below
 * (StandinSet), mirroring the real heroes' calls.
 * ===========================================================================
 */

export const STANDIN = {
  plinth: { r: 0.42, h: 0.92, x: 0, z: 0 },
  dome: { r: 0.4, h: 0.62 },
  floorY: 0,
};

export class StandinSet {
  readonly group = new THREE.Group();
  private turntable = new THREE.Group();
  private dome: THREE.Mesh;
  private plinthCol = new THREE.Group();
  private boardTex: THREE.CanvasTexture;
  private boardCv: HTMLCanvasElement;
  private boardCtx: CanvasRenderingContext2D;
  private boardKey = '';
  private oooh: THREE.MeshBasicMaterial;
  private door: THREE.Mesh;
  private bulbs: THREE.InstancedMesh;
  constructor(env: THREE.Texture) {
    const g = this.group;
    // a glossy black stage floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshPhysicalMaterial({ color: 0x07080b, roughness: 0.12, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 0.6 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    // the back wall: a sequin-ish dark curtain with a turquoise band, 6 m upstage
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 9), satin(0x0d1114, env, { roughness: 0.9, env: 0.2 }));
    wall.position.set(0, 4.5, -6);
    g.add(wall);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(20, 0.5), lacquer(QZ.turquoise, env));
    band.position.set(0, 0.25, -5.98);
    g.add(band);
    // a roll-up door in the back wall (v3: daylight beyond)
    this.door = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.2), satin(0x16191c, env, { roughness: 0.6, env: 0.3 }));
    this.door.position.set(0, 2.1, -5.95);
    g.add(this.door);
    // marquee bulbs along the proscenium edges (bokeh)
    const N = 120;
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.bulb).multiplyScalar(4) }), N);
    const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const u = i / N;
      let p: THREE.Vector3;
      if (u < 0.3) p = new THREE.Vector3(-4.6, 0.3 + (u / 0.3) * 5, -4.5);
      else if (u < 0.7) p = new THREE.Vector3(-4.6 + ((u - 0.3) / 0.4) * 9.2, 5.3, -4.5);
      else p = new THREE.Vector3(4.6, 5.3 - ((u - 0.7) / 0.3) * 5, -4.5);
      m.makeTranslation(p.x, p.y, p.z);
      this.bulbs.setMatrixAt(i, m);
    }
    g.add(this.bulbs);
    // the tote board (a dark lacquer cabinet with one printed face) upstage left
    ;[this.boardCv, this.boardCtx] = canvas(1400, 900);
    this.boardTex = canvasTex(this.boardCv);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.7), new THREE.MeshBasicMaterial({ map: this.boardTex }));
    board.position.set(-2.6, 3.2, -4.4);
    board.rotation.y = 0.25;
    board.name = 'board';
    g.add(board);
    // the OOOH! light box, high right
    this.oooh = new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.gold) });
    const [ocv, oc] = canvas(1024, 400);
    oc.fillStyle = '#000';
    oc.fillRect(0, 0, 1024, 400);
    oc.fillStyle = '#fff';
    const r = fitText(oc, 'OOOH!', { x: 40, y: 30, w: 944, h: 340 }, { id: 'quiz/standin/oooh', family: 'Big Shoulders Display', weight: 900, maxSize: 300 });
    drawFitted(oc, r);
    this.oooh.map = canvasTex(ocv);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.78), this.oooh);
    sign.position.set(2.8, 4.4, -4.3);
    sign.rotation.y = -0.25;
    g.add(sign);
    // the plinth: a turquoise lacquer drum with brass bands, a turntable top, a glass dome
    const P = STANDIN.plinth;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(P.r, P.r * 1.08, P.h, 64), lacquer(QZ.turquoise, env));
    col.position.y = P.h / 2;
    this.plinthCol.add(col);
    for (const y of [0.04, P.h - 0.04]) {
      const b = new THREE.Mesh(new THREE.TorusGeometry(P.r * (y < 0.5 ? 1.075 : 1.0), 0.016, 10, 64), brass(env));
      b.rotation.x = Math.PI / 2;
      b.position.y = y;
      this.plinthCol.add(b);
    }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(P.r * 0.98, P.r * 0.98, 0.04, 64), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.9, envMap: env, envMapIntensity: 0.1 }));
    top.position.y = 0.02;
    this.turntable.add(top);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(P.r * 0.98, 0.012, 8, 64), chrome(env));
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.04;
    this.turntable.add(trim);
    this.turntable.position.y = P.h;
    this.plinthCol.add(this.turntable);
    const D = STANDIN.dome;
    const prof: THREE.Vector2[] = [];
    for (let k = 0; k <= 10; k++) prof.push(new THREE.Vector2(D.r, (D.h - D.r) * (k / 10)));
    for (let k = 1; k <= 16; k++) {
      const a = (k / 16) * (Math.PI / 2);
      prof.push(new THREE.Vector2(Math.max(0.001, D.r * Math.cos(a)), D.h - D.r + D.r * Math.sin(a)));
    }
    this.dome = new THREE.Mesh(
      new THREE.LatheGeometry(prof, 64),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, envMap: env, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.dome.renderOrder = 4;
    this.plinthCol.add(this.dome);
    this.plinthCol.position.set(P.x, 0, P.z);
    this.plinthCol.traverse((o) => ((o as THREE.Mesh).receiveShadow = true));
    g.add(this.plinthCol);
  }

  /** world point and frame at the turntable's centre (put the exhibit here) */
  get anchor(): THREE.Object3D {
    return this.turntable;
  }

  /** rise 0..1 (out of the floor), turn (rad), dome 0 (down) .. 1 (lifted away) */
  plinth(rise: number, turn: number, dome: number) {
    const P = STANDIN.plinth;
    this.plinthCol.position.y = -(1 - clamp01(rise)) * (P.h + 0.7);
    this.turntable.rotation.y = turn;
    const d = smooth(dome);
    this.dome.position.y = P.h + 0.045 + d * 1.6;
    this.dome.visible = d < 0.98;
  }

  /** the headline on the board (prepare only) */
  board(head: string, rows: string[] = []) {
    const key = head + '|' + rows.join('|');
    if (key === this.boardKey) return;
    this.boardKey = key;
    const c = this.boardCtx;
    const W = this.boardCv.width;
    const H = this.boardCv.height;
    c.fillStyle = '#0F4F55';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = QZ.gold;
    c.lineWidth = 16;
    rrPath(c, 20, 20, W - 40, H - 40, 40);
    c.stroke();
    c.fillStyle = '#0a0b0d';
    c.fillRect(70, 70, W - 140, 220);
    c.fillStyle = QZ.cream;
    drawFitted(c, fitText(c, head, { x: 80, y: 80, w: W - 160, h: 200 }, { id: 'quiz/standin/board-head', family: 'Big Shoulders Display', weight: 800, maxSize: 180, upper: true }));
    rows.forEach((r, i) => {
      c.fillStyle = '#0a0b0d';
      c.fillRect(70, 330 + i * 170, W - 140, 140);
      c.fillStyle = QZ.cream;
      drawFitted(c, fitText(c, r, { x: 80, y: 335 + i * 170, w: W - 160, h: 130 }, { id: `quiz/standin/board-row${i}`, family: 'Big Shoulders Display', weight: 800, maxSize: 120, upper: true }));
    });
    this.boardTex.needsUpdate = true;
  }

  /** the OOOH! sign 0..1 and the door 0 (shut) .. 1 (rolled up) */
  signs(oooh: number, door = 0) {
    this.oooh.color.set(QZ.gold).multiplyScalar(0.08 + 3.2 * clamp01(oooh));
    this.door.scale.y = 1 - clamp01(door) * 0.98;
    this.door.position.y = 2.1 + (4.2 * clamp01(door) * 0.98) / 2;
  }
}

/** a stand-in puppet: a lacquered pawn with a head (hostess gold, skeptic tweed) */
export class StandinPuppet {
  readonly group = new THREE.Group();
  private head: THREE.Mesh;
  constructor(kind: 'hostess' | 'skeptic', env: THREE.Texture) {
    const body = new THREE.Mesh(
      kind === 'hostess' ? new THREE.ConeGeometry(0.34, 1.45, 32) : new THREE.CylinderGeometry(0.24, 0.27, 1.3, 32),
      kind === 'hostess' ? brass(env, { color: QZ.gold, roughness: 0.25 }) : satin(QZ.tweed, env),
    );
    body.position.y = kind === 'hostess' ? 0.72 : 0.65;
    this.group.add(body);
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), satin(0xe8c7a8, env));
    this.head.position.y = kind === 'hostess' ? 1.58 : 1.45;
    this.group.add(this.head);
    if (kind === 'hostess') {
      const hive = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), satin(0xf2ead2, env));
      hive.scale.set(1, 1.6, 1);
      hive.position.y = 1.78;
      this.group.add(hive);
    } else {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.03), satin(QZ.bowtie, env));
      tie.position.set(0, 1.3, 0.25);
      this.group.add(tie);
    }
  }
  update(_t: number, p: { pos?: THREE.Vector3Like; yaw?: number }) {
    if (p.pos) this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.y = p.yaw ?? 0;
  }
  anchor(name: string, out = new THREE.Vector3()) {
    this.head.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(this.head.matrixWorld);
    if (name === 'mouth') out.y -= 0.04;
    return out;
  }
}
