import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema/cinema.ts';
import { frameShot } from './camera.ts';
import type { Look, SceneInfo, StageFrame } from './look.ts';
import { OFFSTAGE } from './blocking.ts';

/**
 * THE BLOCKING PREVIEW: grey stand-ins in a grey room, for checking a scene's
 * staging, acting cues and shot list before (or without) the real looks:
 *   studio ?video=book-01&look=preview     ·     frames.ts … --q '&look=preview'
 * Capsules walk between the marks, sit and stand, turn to whoever they look
 * at, and nod; the HUD names everyone, shows the line, the shot and the props.
 */

/** mark positions (m) in the reference kitchen layout every look follows loosely */
export const PREVIEW_MARKS: Record<string, [number, number]> = {
  'chair-june': [-0.62, 0.05],
  'chair-felix': [0.62, 0.05],
  table: [0, 0.75],
  door: [2.3, 0.9],
  porch: [2.9, 0.9],
  outside: [3.4, 0.9],
  doorway: [-2.3, -0.4],
  'lamp-switch': [-1.95, -0.1],
  hall: [-3.4, -0.4],
  window: [0.2, -1.7],
  freezer: [-1.7, -1.5],
  fridge: [-1.7, -1.5],
  counter: [-1.0, -1.75],
  stove: [-0.35, -1.75],
  'door-handle': [2.0, 1.3],
  'window-handle': [0.85, -1.55],
  'freezer-handle': [-1.25, -1.25],
  'door-hold': [1.6, 1.6],
};

const SEAT = 0.46;
const HEAD_STAND = 1.62;
const HEAD_SIT = 1.2;

class PreviewLook implements Look {
  private actors = new Map<string, { root: THREE.Group; head: THREE.Mesh; body: THREE.Mesh }>();
  private lamp!: THREE.PointLight;
  private scene!: SceneInfo;

  async setup(_cin: Cinema, scene: SceneInfo, group: THREE.Group) {
    this.scene = scene;
    const grey = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), grey(0x555a60));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), grey(0x3a3f46));
    wall.position.set(0, 1.5, -2);
    group.add(wall);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.8), grey(0x8a7a66));
    table.position.set(0, 0.74, 0.05);
    group.add(table);
    for (const [name, [x, z]] of Object.entries(PREVIEW_MARKS)) {
      if (OFFSTAGE.has(name)) continue;
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: 0x3d7bff }));
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(x, 0.005, z);
      group.add(dot);
    }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshBasicMaterial({ color: 0x1b2a55 }));
    win.position.set(0.2, 1.55, -1.99);
    group.add(win);
    this.lamp = new THREE.PointLight(0xffd9a0, 6, 0, 2);
    this.lamp.position.set(0, 2.0, 0.05);
    group.add(this.lamp, new THREE.AmbientLight(0x8090b0, 0.6));
    const colors: Record<string, number> = { JUNE: 0x6f8fd8, FELIX: 0xd88a5a, OKAFOR: 0x9a9a7a, ADA: 0xd8c25a };
    for (const id of scene.cast) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.9, 4, 12), grey(colors[id] ?? 0xaaaaaa));
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), grey(colors[id] ?? 0xaaaaaa));
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 8), grey(0x222222));
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0, 0.13);
      head.add(nose);
      root.add(body, head);
      group.add(root);
      this.actors.set(id, { root, head, body });
    }
  }

  private pos(name: string): THREE.Vector3 {
    const p = PREVIEW_MARKS[name] ?? PREVIEW_MARKS.table;
    return new THREE.Vector3(p[0], 0, p[1]);
  }

  private headOf(id: string) {
    const a = this.actors.get(id)!;
    return a.head.getWorldPosition(new THREE.Vector3());
  }

  frame(cin: Cinema, f: StageFrame, _sub: SubFrame) {
    const heads: Record<string, THREE.Vector3> = {};
    for (const [id, a] of this.actors) {
      const st = f.state.actors[id];
      a.root.visible = !!st && (st.present || st.u < 1);
      if (!st) continue;
      const p = this.pos(st.from).lerp(this.pos(st.to), st.u);
      a.root.position.copy(p);
      const sit = st.posture === 'sit' ? st.postureU : 1 - st.postureU;
      const headY = THREE.MathUtils.lerp(HEAD_STAND, HEAD_SIT, sit);
      a.body.position.set(0, THREE.MathUtils.lerp(0.62, SEAT + 0.28, sit), 0);
      a.body.scale.y = THREE.MathUtils.lerp(1, 0.7, sit);
      const cue = f.cues[id];
      a.head.position.set(0, headY - cue.nod * 0.03, 0);
      heads[id] = new THREE.Vector3(p.x, headY, p.z);
    }
    for (const [id, a] of this.actors) {
      const st = f.state.actors[id];
      const cue = f.cues[id];
      const target = st?.look ?? cue.lookAt;
      const tp = target && heads[target] ? heads[target] : target && PREVIEW_MARKS[target] ? this.pos(target).setY(1.0) : null;
      if (tp) {
        const d = tp.clone().sub(a.root.position);
        a.root.rotation.y = Math.atan2(d.x, d.z);
      }
    }
    const lampOn = f.state.props.lamp?.value !== 'off';
    this.lamp.intensity = lampOn ? 6 : 0.4;
    const wide = { pos: new THREE.Vector3(0, 1.7, cin.portrait ? 5.2 : 4.0), target: new THREE.Vector3(0, 1.0, -0.4), fov: cin.portrait ? 62 : 45, focus: 4 };
    const c = frameShot(f.shot, Object.keys(heads).length ? heads : { X: new THREE.Vector3(0, 1.2, 0) }, { wide, portrait: cin.portrait, scale: 0.24, t: f.t });
    cin.shot(c.pos, c.target, { fov: c.fov, focus: c.focus, aperture: 0.01 });
    cin.scene.background = new THREE.Color(0x15181d);
    cin.grade.exposure = 1;
    cin.grade.bloom = 0.1;
  }

  hud(cin: Cinema, f: StageFrame) {
    const c = cin.hud;
    const s = cin.W / 1920;
    c.font = `${22 * s}px "Martian Mono"`;
    c.fillStyle = 'rgba(255,255,255,0.85)';
    const line = this.scene.director.line(f.t);
    c.fillText(`${this.scene.id} · ${f.t.toFixed(1)} s · shot ${f.shot.kind}${f.shot.subject ? ' ' + f.shot.subject : ''}`, 40 * s, 50 * s);
    const props = Object.entries(f.state.props).map(([k, v]) => `${k}:${v.value}`).join('  ');
    c.fillText(props, 40 * s, 84 * s);
    if (line) {
      c.font = `${34 * s}px "Fraunces"`;
      c.fillText(`${line.speaker}: ${line.text}`.slice(0, 90), 40 * s, cin.H - 60 * s);
    }
    for (const [id, a] of this.actors) {
      if (!a.root.visible) continue;
      const p = cin.project(this.headOf(id).add(new THREE.Vector3(0, 0.25, 0)));
      c.font = `${20 * s}px "Martian Mono"`;
      const st = f.state.actors[id];
      const tag = `${id}${st?.hold.R ? ' ✋' + st.hold.R : ''}${st?.gesture ? ' ·' + st.gesture.name : ''}${f.cues[id].speaking ? ' ◉' : ''}`;
      c.fillText(tag, p.x - 40 * s, p.y);
    }
  }
}

export function createLook(): Look {
  return new PreviewLook();
}
