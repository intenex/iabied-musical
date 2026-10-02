import * as THREE from 'three';
import { clamp01, hash } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { V3 } from '../copy.ts';
import { brass, chrome, lacquer, canvas, canvasTex, plate } from './v2-props.ts';

/**
 * OUTSIDE (builder C, verse 3, shot D): what's behind Studio Nine's back
 * door: daylight and a lawn, the first sun in the film; and on the lawn,
 * exhibit 3: ONE BLADE OF GRASS under a big brass magnifier on an
 * articulated stand, with its enamel stake sign. Book: "A blade of grass is a
 * self-replicating solar-powered factory that builds a complete copy of
 * itself!" Through the lens: the blade's surface magnified, rows of cells each
 * packed with green chloroplasts (the factories), which the camera dives into
 * (v3.ts cuts to the textbook plate there).
 *
 * Coordinates: OUTSIDE-local (the group goes in studio.outside, whose origin is
 * the door opening's bottom centre, facing the audience): +z back toward the
 * studio, the lawn runs away toward -z.
 *
 *   const out = new Outside(env);  studio.outside.add(out.group)
 *   out.update(t, { sun 0..1, wind })      every sub-frame (the blades sway; the sun's power)
 *   out.blade(name) → world point: 'tip', 'mid', 'base', 'lens' (lens centre), 'lensN' (a point 1 m
 *                     out along the lens axis toward the viewer), 'sign'
 *   LAWN = { blade: Vector3 (outside-local root of the hero blade), bladeH, lensR }
 * Words: copy.ts V3.lawnSign.
 */

export const LAWN = { blade: new THREE.Vector3(0.0, 0, -1.5), bladeH: 0.5, lensR: 0.1, lensAt: new THREE.Vector3(-0.02, 0.2, -1.38) };

const GRASS_VS = /* glsl */ `
  attribute vec4 iBlade;   // x, z, height, phase
  attribute vec2 iLean;    // lean dir (x, z) * amount
  uniform float uTime;
  uniform float uWind;
  varying float vH;
  varying float vTone;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    float h = position.y;            // 0..1 along the blade
    float w = position.x;            // -1..1 across
    float H = iBlade.z;
    float bend = h * h;
    float sway = sin(uTime * 1.7 + iBlade.w * 6.2831 + iBlade.x * 0.6) * 0.06 * uWind;
    vec3 p = vec3(iBlade.x, 0.0, iBlade.y);
    float width = 0.0032 * (1.0 - h * 0.92);
    vec2 lean = iLean + vec2(sway, sway * 0.4);
    // the blade faces a hashed direction
    float a = iBlade.w * 6.2831;
    vec3 side = vec3(cos(a), 0.0, sin(a));
    p += side * w * width;
    p.y += h * H;
    p.xz += lean * bend * H;
    vH = h;
    vTone = fract(iBlade.w * 7.31);
    vN = normalize(vec3(-sin(a), 0.35, cos(a)));
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const GRASS_FS = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uSun;
  uniform vec3 uBase;
  uniform vec3 uTip;
  varying float vH;
  varying float vTone;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec3 col = mix(uBase, uTip, vH) * (0.75 + 0.5 * vTone);
    float lit = 0.45 + 0.55 * abs(dot(normalize(vN), uSunDir));
    // the sun through the blades (translucency toward the tips)
    float glow = pow(vH, 2.0) * 0.6;
    vec3 c = col * (lit * uSun * 1.6 + 0.12) + vec3(0.9, 1.0, 0.45) * glow * uSun * 0.35;
    gl_FragColor = vec4(c, 1.0);
  }
`;

function skyTexture() {
  const [cv, c] = canvas(1024, 512);
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#8FB9E8');
  g.addColorStop(0.55, '#D9E8F2');
  g.addColorStop(0.8, '#FFF4D6');
  g.addColorStop(1, '#FFF0CC');
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 512);
  // soft fair-weather clouds
  for (let i = 0; i < 18; i++) {
    const x = hash(i * 3.1) * 1024;
    const y = 120 + hash(i * 5.7) * 200;
    for (let k = 0; k < 7; k++) {
      const rx = 30 + hash(i * 9 + k) * 50;
      const rg = c.createRadialGradient(x + k * 22 - 70, y + Math.sin(k) * 8, 0, x + k * 22 - 70, y + Math.sin(k) * 8, rx);
      rg.addColorStop(0, 'rgba(255,255,255,0.55)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.fillRect(0, 0, 1024, 512);
    }
  }
  return canvasTex(cv);
}

export function lawnTexture() {
  const [cv, c] = canvas(1024, 1024);
  c.fillStyle = '#3F7E2E';
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 30000; i++) {
    const x = hash(i * 1.3) * 1024;
    const y = hash(i * 2.9 + 5) * 1024;
    const k = hash(i * 7.7);
    c.fillStyle = k < 0.3 ? 'rgba(30,70,20,0.5)' : k < 0.6 ? 'rgba(90,150,55,0.45)' : 'rgba(120,170,70,0.3)';
    c.fillRect(x, y, 2, 4);
  }
  const t = canvasTex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  return t;
}

/** the blade's own surface: parallel veins, a pale midrib */
function bladeTexture() {
  const [cv, c] = canvas(256, 1024);
  const g = c.createLinearGradient(0, 1024, 0, 0);
  g.addColorStop(0, '#2E6A22');
  g.addColorStop(0.6, '#4E9A3A');
  g.addColorStop(1, '#7DBA4E');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 16; i++) {
    const x = 8 + i * 15.5;
    c.strokeStyle = i === 8 ? 'rgba(220,240,170,0.65)' : 'rgba(30,70,20,0.35)';
    c.lineWidth = i === 8 ? 6 : 2;
    c.beginPath();
    c.moveTo(x, 1024);
    c.lineTo(128 + (x - 128) * 0.15, 0);
    c.stroke();
  }
  return canvasTex(cv);
}

/** the view through the lens: the blade's surface under magnification (cells packed with chloroplasts) */
function magnifiedTexture() {
  const S = 1024;
  const [cv, c] = canvas(S, S);
  c.fillStyle = '#B9D98A';
  c.fillRect(0, 0, S, S);
  // rows of long brick-laid cells
  const rowH = 70;
  for (let r = -1; r < S / rowH + 1; r++) {
    const off = (r % 2) * 90;
    for (let k = -1; k < 6; k++) {
      const x = k * 190 + off;
      const y = r * rowH;
      c.fillStyle = r % 4 === 1 ? '#C8E39E' : '#A9CF78';
      c.strokeStyle = '#4C7A2A';
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(x + 4, y + 4, 182, rowH - 8, 18);
      c.fill();
      c.stroke();
      // chloroplasts: green lozenges inside every cell
      for (let j = 0; j < 9; j++) {
        const cx = x + 22 + j * 18 + (hash(r * 31 + k * 7 + j) - 0.5) * 8;
        const cy = y + 18 + hash(r * 13 + k * 3 + j * 1.7) * (rowH - 36);
        c.fillStyle = hash(j + r) > 0.5 ? '#2F7A2E' : '#3E8C33';
        c.beginPath();
        c.ellipse(cx, cy, 7, 4.5, hash(j * 9 + k) * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    // a stoma every few cells
    if (r % 3 === 0) {
      const sx = ((r * 137) % S) + 60;
      c.fillStyle = '#6E9E48';
      c.beginPath();
      c.ellipse(sx, r * rowH + rowH / 2, 18, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#2C5A1A';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(sx - 12, r * rowH + rowH / 2);
      c.lineTo(sx + 12, r * rowH + rowH / 2);
      c.stroke();
    }
  }
  return canvasTex(cv);
}

export class Outside {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  private grassMat: THREE.ShaderMaterial;
  private bladeMesh: THREE.Mesh;
  private bladeMat: THREE.MeshStandardMaterial;
  private lens = new THREE.Group();
  private magMat!: THREE.MeshBasicMaterial;
  private signPlate?: THREE.Group;
  private skyMat: THREE.MeshBasicMaterial;

  constructor(readonly env: THREE.Texture) {
    const g = this.group;
    // the sky: a big dome, daylight warm at the horizon
    this.skyMat = new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24, Math.PI * 0.85, Math.PI * 1.3, 0, Math.PI * 0.55), this.skyMat);
    sky.position.set(0, -4, 0);
    g.add(sky);
    // the sun disc (HDR, blooms) low over the far lawn
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(QZ.daylight).multiplyScalar(14), fog: false }));
    sunDisc.position.set(-14, 22, -80);
    sunDisc.lookAt(0, 2, 0);
    g.add(sunDisc);
    // the ground
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), new THREE.MeshStandardMaterial({ map: lawnTexture(), roughness: 0.95, metalness: 0, envMap: env, envMapIntensity: 0.1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0.0, -45);
    ground.receiveShadow = true;
    g.add(ground);
    // a hedge and a row of round trees far off
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x2c5a26, roughness: 0.9, envMap: env, envMapIntensity: 0.1 });
    for (let i = 0; i < 26; i++) {
      const x = -40 + i * 3.3 + (hash(i * 2.1) - 0.5) * 2;
      const r = 1.4 + hash(i * 3.9) * 1.4;
      const tr = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), treeMat);
      tr.position.set(x, r * 0.9, -42 - hash(i) * 6);
      g.add(tr);
    }
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(90, 1.2, 1.4), treeMat);
    hedge.position.set(0, 0.6, -34);
    g.add(hedge);
    // the lawn: instanced blades, densest near the door and the exhibit
    const N = 46000;
    const base = new THREE.PlaneGeometry(2, 1, 1, 3);
    base.translate(0, 0.5, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    const ib = new Float32Array(N * 4);
    const il = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const u = hash(i * 1.17);
      const v = hash(i * 2.31 + 4);
      // radius-biased around the exhibit, spread over the near lawn
      const near = i < N * 0.45;
      const x = near ? (u - 0.5) * 3.2 + LAWN.blade.x : (u - 0.5) * 16;
      const z = near ? LAWN.blade.z + (v - 0.5) * 2.6 : -0.2 - v * 14;
      ib[i * 4] = x;
      ib[i * 4 + 1] = z;
      ib[i * 4 + 2] = 0.04 + hash(i * 5.3) * 0.045;
      ib[i * 4 + 3] = hash(i * 7.9);
      il[i * 2] = (hash(i * 11.1) - 0.5) * 0.5;
      il[i * 2 + 1] = (hash(i * 13.3) - 0.5) * 0.5;
    }
    geo.setAttribute('iBlade', new THREE.InstancedBufferAttribute(ib, 4));
    geo.setAttribute('iLean', new THREE.InstancedBufferAttribute(il, 2));
    geo.instanceCount = N;
    this.grassMat = new THREE.ShaderMaterial({
      vertexShader: GRASS_VS,
      fragmentShader: GRASS_FS,
      uniforms: { uTime: { value: 0 }, uWind: { value: 1 }, uSunDir: { value: new THREE.Vector3(-0.3, 0.6, -0.7).normalize() }, uSun: { value: 1 }, uBase: { value: new THREE.Color(0x24501a) }, uTip: { value: new THREE.Color(0x7fb54a) } },
      side: THREE.DoubleSide,
    });
    const grass = new THREE.Mesh(geo, this.grassMat);
    grass.frustumCulled = false;
    g.add(grass);
    // the hero blade: a folded ribbon with a midrib, tapering to a point, arching back
    this.bladeMat = new THREE.MeshStandardMaterial({ map: bladeTexture(), roughness: 0.5, metalness: 0, emissive: new THREE.Color(0x5a8a20), emissiveIntensity: 0.15, envMap: env, envMapIntensity: 0.3, side: THREE.DoubleSide });
    this.bladeMesh = new THREE.Mesh(this.bladeGeo(), this.bladeMat);
    this.bladeMesh.position.copy(LAWN.blade);
    this.bladeMesh.castShadow = true;
    g.add(this.bladeMesh);
    // a soil tuft at its foot
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 }));
    tuft.scale.set(1, 0.35, 1);
    tuft.position.copy(LAWN.blade);
    g.add(tuft);
    // the magnifier: a brass-rimmed lens on an articulated brass arm over a heavy lacquered base
    this.buildMagnifier();
    // the sun: a warm directional light from the far lawn (its power follows the door)
    this.sun = new THREE.DirectionalLight(new THREE.Color(QZ.daylight), 0);
    this.sun.position.set(-6, 12, -22);
    this.sun.target.position.set(0, 0, 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -6;
    this.sun.shadow.camera.right = 6;
    this.sun.shadow.camera.top = 6;
    this.sun.shadow.camera.bottom = -6;
    this.sun.shadow.camera.far = 50;
    this.sun.shadow.bias = -0.0005;
    g.add(this.sun, this.sun.target);
  }

  private bladeGeo() {
    const N = 40;
    const H = LAWN.bladeH;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const w = 0.0085 * Math.pow(1 - u, 0.6) * (u < 0.04 ? 0.7 + u * 7.5 : 1);
      const back = Math.pow(u, 2) * 0.09;
      const y = u * H - Math.pow(u, 3) * 0.025;
      const twist = u * 0.6;
      const fold = w * 0.35;
      // three points across: left edge, midrib (folded back), right edge
      for (const [s, f] of [
        [-1, 0],
        [0, 1],
        [1, 0],
      ] as const) {
        const x = s * w;
        const z = -back + f * -fold;
        pos.push(x * Math.cos(twist) - z * Math.sin(twist), y, x * Math.sin(twist) + z * Math.cos(twist));
        uv.push((s + 1) / 2, u);
      }
      if (i < N) {
        const a = i * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  private buildMagnifier() {
    const env = this.env;
    const L = this.lens;
    const R = LAWN.lensR;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.009, 16, 64), brass(env, { roughness: 0.22 }));
    L.add(rim);
    const rim2 = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 0.012, 64, 1, true), brass(env, { roughness: 0.3, side: THREE.DoubleSide }));
    rim2.rotation.x = Math.PI / 2;
    L.add(rim2);
    // the view through it (the blade magnified), just behind the glass
    this.magMat = new THREE.MeshBasicMaterial({ map: magnifiedTexture(), toneMapped: false });
    const mag = new THREE.Mesh(new THREE.CircleGeometry(R - 0.002, 64), this.magMat);
    mag.position.z = -0.004;
    L.add(mag);
    // the glass: a thin clearcoat skin that catches the sky
    const glass = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.12, envMap: env, envMapIntensity: 1.5 }));
    glass.position.z = 0.003;
    L.add(glass);
    // the handle: turned wood with a brass ferrule, sticking out to the side
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 20), brass(env));
    ferrule.rotation.z = Math.PI / 2;
    ferrule.position.set(R + 0.03, 0, 0);
    L.add(ferrule);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.13, 20), lacquer(0x3b2414, env, { roughness: 0.35 }));
    handle.rotation.z = Math.PI / 2;
    handle.position.set(R + 0.115, 0, 0);
    L.add(handle);
    L.position.copy(LAWN.lensAt);
    L.rotation.y = 0.1;
    this.group.add(L);
    // the stand: a knuckle on the ferrule, an arm down to a column, a heavy round base
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), brass(env));
    const kpos = new THREE.Vector3(R + 0.04, -0.04, 0).applyEuler(L.rotation).add(L.position);
    knuckle.position.copy(kpos);
    this.group.add(knuckle);
    const colBase = new THREE.Vector3(kpos.x + 0.07, 0, kpos.z - 0.05);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 12), brass(env));
    const top = new THREE.Vector3(colBase.x, kpos.y + 0.03, colBase.z);
    arm.position.copy(kpos).add(top).multiplyScalar(0.5);
    arm.scale.y = kpos.distanceTo(top);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(kpos).normalize());
    this.group.add(arm);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, top.y, 12), brass(env));
    col.position.set(colBase.x, top.y / 2, colBase.z);
    this.group.add(col);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 32), lacquer(0x101214, env));
    foot.position.set(colBase.x, 0.01, colBase.z);
    this.group.add(foot);
    const footRim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.004, 8, 32), brass(env));
    footRim.rotation.x = Math.PI / 2;
    footRim.position.set(colBase.x, 0.02, colBase.z);
    this.group.add(footRim);
    this.group.traverse((o) => ((o as THREE.Mesh).castShadow = true));
  }

  /** the stake sign by the exhibit (call after plateFonts()) */
  buildSign() {
    const p = plate(this.env, { id: 'quiz/v3/lawn-sign', title: V3.lawnSign.title, sub: V3.lawnSign.sub, w: 0.2, h: 0.09, style: 'enamel', split: 0.55 });
    p.group.position.set(-0.42, 0.17, LAWN.blade.z + 0.06);
    p.group.rotation.set(-0.25, 0.45, 0);
    this.group.add(p.group);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 8), chrome(this.env));
    stake.position.set(-0.42, 0.065, LAWN.blade.z + 0.05);
    this.group.add(stake);
    this.signPlate = p.group;
  }

  update(t: number, o: { sun: number; wind?: number }) {
    this.grassMat.uniforms.uTime.value = t;
    this.grassMat.uniforms.uWind.value = o.wind ?? 1;
    this.grassMat.uniforms.uSun.value = 0.25 + 0.75 * clamp01(o.sun);
    this.sun.intensity = 3.2 * clamp01(o.sun);
    // the hero blade sways a touch
    this.bladeMesh.rotation.z = Math.sin(t * 1.3) * 0.03 * (o.wind ?? 1);
    this.bladeMesh.rotation.x = Math.sin(t * 0.9 + 1) * 0.02 * (o.wind ?? 1);
    this.skyMat.color.setScalar(0.35 + 0.65 * clamp01(o.sun));
  }

  anchor(name: 'tip' | 'mid' | 'base' | 'lens' | 'lensN' | 'sign', out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    if (name === 'lens' || name === 'lensN') {
      this.lens.updateWorldMatrix(true, false);
      return out.set(0, 0, name === 'lensN' ? 1 : 0).applyMatrix4(this.lens.matrixWorld);
    }
    if (name === 'sign') return out.setFromMatrixPosition((this.signPlate ?? this.group).matrixWorld);
    const y = name === 'tip' ? LAWN.bladeH : name === 'mid' ? LAWN.bladeH * 0.55 : 0.0;
    return out.set(LAWN.blade.x, y, LAWN.blade.z - (name === 'tip' ? 0.08 : name === 'mid' ? 0.02 : 0)).applyMatrix4(this.group.matrixWorld);
  }
}
