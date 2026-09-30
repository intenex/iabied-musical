import * as THREE from 'three';
import { lamp } from './intro-look.ts';
import { metalMaterial } from './intro-typewriter.ts';
import { enamelMaterial } from './intro-body.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { LAMP_GLSL } from './intro-look.ts';

/**
 * The one lamp, as an object: an enamel cone shade on a jointed chrome arm,
 * a filament bulb that glows warm and dies orange when the lamp goes out.
 * Plus the desk it stands on: near-black felt that holds the pool of light.
 */
export class DeskLamp {
  readonly group = new THREE.Group();
  readonly head = new THREE.Group();
  readonly bulbMat: THREE.ShaderMaterial;
  readonly beam: THREE.Mesh;
  readonly beamMat: THREE.ShaderMaterial;
  readonly innerMat: THREE.ShaderMaterial;
  ventMat!: THREE.MeshBasicMaterial;
  haloMat!: THREE.SpriteMaterial;

  constructor() {
    const enamel = enamelMaterial();
    const chrome = metalMaterial({ axis: new THREE.Vector3(0, 1, 0), freq: 60 });
    // shade: a lathe profile, opening along -y in head space
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const r = 0.9 + 3.6 * Math.pow(u, 1.6);
      prof.push(new THREE.Vector2(r, 3.4 - u * 5.2));
    }
    // points ordered bottom-up so the lathe's normals face outward
    const shadeGeo = new THREE.LatheGeometry(prof.reverse(), 64);
    const shade = new THREE.Mesh(shadeGeo, enamel);
    // the inside of the shade, lit hot by the bulb
    this.innerMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uHeat: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vO; void main(){ vO = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uHeat; varying vec3 vO;
        void main(){
          float k = smoothstep(3.4, -1.0, vO.y);
          vec3 c = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.82, 0.6), clamp(uHeat, 0.0, 1.0)) * (0.2 + 1.6 * k) * uHeat * 1.4;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const inner = new THREE.Mesh(shadeGeo, this.innerMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.09, 8, 96), chrome);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -1.8;
    this.bulbMat = new THREE.ShaderMaterial({
      uniforms: { uHeat: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uHeat; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float f = pow(max(dot(normalize(vN), V), 0.0), 1.5);
          // filament colour: white-warm when hot, deep orange as it cools
          vec3 hot = vec3(1.0, 0.82, 0.6);
          vec3 cool = vec3(1.0, 0.32, 0.06);
          vec3 c = mix(cool, hot, clamp(uHeat, 0.0, 1.0)) * (0.4 + 0.6 * f) * (uHeat * 14.0 + 0.0);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 16), this.bulbMat);
    bulb.position.y = -0.9;
    // vents: a thin ring of light leaking from the top of the shade
    this.ventMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.75, 0.45) });
    const vent = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.07, 8, 64), this.ventMat);
    vent.rotation.x = Math.PI / 2;
    vent.position.y = 3.25;
    // a halo in the haze just under the lip
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d')!;
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.35)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.08)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);
    this.haloMat = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(1.0, 0.78, 0.5) });
    const halo = new THREE.Sprite(this.haloMat);
    halo.scale.set(16, 16, 1);
    halo.position.y = -3.2;
    this.head.add(shade, inner, rim, bulb, vent, halo);
    // the lamp's light in the haze: a soft additive cone from the bulb down
    const cone = new THREE.CylinderGeometry(0.9, 11, 30, 64, 24, true);
    cone.translate(0, -15 - 0.9, 0);
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uAmt: { value: 0 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vO; varying vec3 vN; varying vec3 vW;
        void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uAmt, uTime; varying vec3 vO; varying vec3 vN; varying vec3 vW;
        ${NOISE}
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          // brighter where we look through more of the cone (edge-on = thin)
          float thick = pow(abs(dot(normalize(vN), V)), 4.0);
          float along = clamp(-vO.y / 30.0, 0.0, 1.0);
          float fall = (1.0 - along) * (1.0 - along) * smoothstep(0.0, 0.05, along);
          float haze = 0.6 + 0.4 * fbm3(vW * 0.15 + vec3(0.0, -uTime * 0.1, uTime * 0.05));
          vec3 c = vec3(1.0, 0.8, 0.55) * thick * fall * haze * uAmt * 0.045;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.beam = new THREE.Mesh(cone, this.beamMat);
    this.beam.renderOrder = 8;
    this.head.add(this.beam);
    // arm: two chrome segments down to the desk
    const armA = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 16), chrome);
    const armB = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 16), chrome);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.2, 1.4, 64), enamel);
    this.group.add(this.head, armA, armB, base);
    (this.group as any).arms = { armA, armB, base };
  }

  /** place the head at `pos` aimed at `aim`, the base on the desk at `baseP` */
  place(pos: THREE.Vector3, aim: THREE.Vector3, baseP: THREE.Vector3, heat: number) {
    this.head.position.copy(pos);
    const dir = aim.clone().sub(pos).normalize();
    this.head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    const { armA, armB, base } = (this.group as any).arms as Record<string, THREE.Mesh>;
    base.position.copy(baseP);
    const elbow = baseP.clone().lerp(pos, 0.5).add(new THREE.Vector3(-8, 6, -4));
    const seg = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
      const d = b.clone().sub(a);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.scale.set(1, d.length(), 1);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    seg(armA, baseP.clone().add(new THREE.Vector3(0, 0.7, 0)), elbow);
    seg(armB, elbow, pos.clone().addScaledVector(dir, -3.2));
    this.bulbMat.uniforms.uHeat.value = heat;
    this.beamMat.uniforms.uAmt.value = heat;
    this.innerMat.uniforms.uHeat.value = heat;
    this.ventMat.color.setRGB(1.0, 0.72, 0.4).multiplyScalar(2.2 * heat);
    this.haloMat.color.setRGB(1.0, 0.78, 0.5).multiplyScalar(0.22 * heat);
  }
}

export function deskMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...lamp },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      ${NOISE}
      ${LAMP_GLSL}
      void main(){
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 L; vec3 E = lampAt(vW, L);
        float dif = max(dot(n, L), 0.0);
        // black felt: a little tooth and a whisper of warmth in the pool
        float fw = length(fwidth(vW));
        float g = vnoise(vW * vec3(3.0, 1.0, 3.0)) * 0.5 + mix(0.5, vnoise(vW * 18.0), 1.0 - smoothstep(0.015, 0.05, fw)) * 0.5;
        vec3 alb = vec3(0.05, 0.046, 0.043) * (0.85 + 0.3 * g);
        vec3 col = alb * E * dif + alb * uAmb + alb * glowAt(vW, n) * 2.0;
        gl_FragColor = vec4(fogMix(col, vW), 1.0);
      }`,
  });
}
