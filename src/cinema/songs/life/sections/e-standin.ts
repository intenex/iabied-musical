import * as THREE from 'three';
import { surface, setFrameLight } from '../../../heroes/wl-frame.ts';
import { WL } from '../palette.ts';

/**
 * STAND-IN HALL (builder E, temporary): the east end of the hall, only so the frame can be judged before wl-a's
 * wl-hall.ts lands. A floor, the east wall with its great window (a sky gradient and the sun's disc behind the
 * glazing bars), the north and south walls. Replaced by A's hall (and its dawn) as soon as it's committed.
 */
export class StandInHall {
  readonly group = new THREE.Group();
  private sky: THREE.ShaderMaterial;
  constructor() {
    const g = this.group;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), surface({ color: WL.oak, rough: 0.6, kind: 'oak', grain: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(41, 0, 5.5);
    g.add(floor);
    const wallMat = surface({ color: WL.limewash, rough: 0.95, side: THREE.DoubleSide });
    // the east wall with a 3.6 × 5.8 m opening (sill 0.6)
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(11, 0);
    shape.lineTo(11, 8);
    shape.lineTo(0, 8);
    shape.lineTo(0, 0);
    const hole = new THREE.Path();
    hole.moveTo(3.7, 0.6);
    hole.lineTo(7.3, 0.6);
    hole.lineTo(7.3, 6.4);
    hole.lineTo(3.7, 6.4);
    hole.lineTo(3.7, 0.6);
    shape.holes.push(hole);
    const east = new THREE.Mesh(new THREE.ShapeGeometry(shape), wallMat);
    east.rotation.y = -Math.PI / 2;
    east.position.set(48, 0, 0);
    g.add(east);
    for (const z of [0, 11]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), wallMat);
      w.position.set(41, 4, z);
      w.rotation.y = z === 0 ? 0 : Math.PI;
      g.add(w);
    }
    // the glazing bars
    const barMat = surface({ color: '#3A3530', rough: 0.7 });
    for (let i = 1; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.8, 0.06), barMat);
      b.position.set(48.1, 3.5, 3.7 + i * 0.9);
      g.add(b);
    }
    for (let i = 1; i < 8; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 3.6), barMat);
      b.position.set(48.1, 0.6 + i * 0.725, 5.5);
      g.add(b);
    }
    // the sky beyond the window
    this.sky = new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: new THREE.Vector3(1, 0, 0) }, uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uSun: { value: 0 } },
      vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uSunDir, uHor, uZen; uniform float uSun; varying vec3 vP;
        void main(){ vec3 d = normalize(vP - cameraPosition); float h = clamp(d.y * 3.0 + 0.1, 0.0, 1.0);
          vec3 c = mix(uHor, uZen, pow(h, 0.7));
          float s = dot(d, normalize(uSunDir));
          c += vec3(1.0, 0.8, 0.55) * uSun * (smoothstep(0.99985, 0.99992, s) * 40.0 + pow(max(s, 0.0), 300.0) * 3.0 + pow(max(s,0.0), 12.0) * 0.4);
          // land below the horizon
          if (d.y < -0.01) c = mix(c, vec3(0.08, 0.075, 0.07), smoothstep(-0.01, -0.03, d.y));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const skyM = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), this.sky);
    skyM.rotation.y = -Math.PI / 2;
    skyM.position.set(150, 0, 5.5);
    g.add(skyM);
  }

  /** a stand-in dawn: 0 = grey pre-dawn with a warm line, 1 = full morning, the sun climbing */
  light(m: number) {
    const alt = THREE.MathUtils.degToRad(-2 + m * 11);
    const az = THREE.MathUtils.degToRad(-4 + m * 32);
    const dir = new THREE.Vector3(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az));
    const sunK = THREE.MathUtils.smoothstep(m, 0.12, 0.35) * 4;
    setFrameLight({
      sunDir: dir,
      sun: [1.0 * sunK, 0.78 * sunK, 0.5 * sunK],
      sky: [0.35 + 0.4 * m, 0.36 + 0.42 * m, 0.42 + 0.42 * m],
      east: [0.2 + 0.3 * m, 0.13 + 0.25 * m, 0.08 + 0.2 * m],
    });
    const u = this.sky.uniforms;
    u.uSunDir.value.copy(dir);
    u.uHor.value.setRGB(0.7 + 0.9 * m, 0.45 + 0.8 * m, 0.4 + 0.6 * m);
    u.uZen.value.setRGB(0.12 + 0.4 * m, 0.14 + 0.5 * m, 0.22 + 0.6 * m);
    u.uSun.value = sunK;
  }
}
