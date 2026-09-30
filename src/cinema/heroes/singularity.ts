import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE SINGULARITY: a Schwarzschild black hole, its accretion disk, and the
 * engraved spacetime grid beneath it, all in one raymarch so the lensing is
 * consistent: light rays are bent (null-geodesic acceleration -1.5 h² x/r^5)
 * as they pass the hole, so the disk's far side arcs over the shadow, a
 * photon ring hugs it, and the grid's lines warp into an Einstein ring.
 *
 * Full-screen quad (like the shoggoth): reads the jittered camera matrices,
 * writes gl_FragDepth for the grid and the horizon, so meshes composite with
 * it and everything gets motion blur and depth of field.
 *
 * Colour: bone and black with a little Cherenkov at the hot inner edge.
 */

export interface SingularityParams {
  /** centre (world) */
  center: THREE.Vector3;
  /** Schwarzschild radius (world); 0 = no hole */
  rs: number;
  /** 0..1 accretion disk brightness */
  disk: number;
  /** disk inner / outer radius in rs */
  rin: number;
  rout: number;
  /** disk rotation phase speed */
  spin: number;
  /** grid: plane height (world y), funnel depth (world), funnel width (world), line spacing (world) */
  gridY: number;
  gridDepth: number;
  gridWidth: number;
  gridStep: number;
  /** 0..1 grid visibility */
  grid: number;
  /** swirl of the grid lines around the hole (radians at the throat) */
  swirl: number;
  /** a pale glow of the dot before it collapses (0 = none) */
  dotGlow: number;
  /** radius (world) of the glowing period before the collapse */
  dotR: number;
  /** extra photon ring brightness */
  ring: number;
  /** star field */
  stars: number;
  /** grid fog density */
  fog: number;
  t: number;
}

export const defaultSingularity = (): SingularityParams => ({
  center: new THREE.Vector3(0, 0, 0),
  rs: 0.4,
  disk: 1,
  rin: 2.6,
  rout: 9,
  spin: 1,
  gridY: -1.4,
  gridDepth: 2.2,
  gridWidth: 1.6,
  gridStep: 0.5,
  grid: 1,
  swirl: 0.8,
  dotGlow: 0,
  dotR: 0,
  ring: 1,
  stars: 1,
  fog: 0.035,
  t: 0,
});

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform vec3 uC; uniform float uRs, uDisk, uRin, uRout, uSpin, uTime;
uniform float uGridY, uGridDepth, uGridW, uGridStep, uGrid, uSwirl, uDotGlow, uDotR, uRing, uStars, uFog, uPix;
varying vec2 vUv;
${NOISE}

const vec3 BONE = vec3(0.93, 0.89, 0.82);
const vec3 CHER = vec3(0.24, 0.48, 1.0);

// grid surface height (world) at horizontal distance r (world) from the centre
float gridH(float r){ return uGridY - uGridDepth / (1.0 + (r*r)/(uGridW*uGridW)); }

vec3 shadeGrid(vec3 P, vec3 rd, float dist, float cosI){
  vec2 q = P.xz - uC.xz;
  float rr = length(q);
  // frame-dragging swirl: lines twist toward the throat
  float th = atan(q.y, q.x) + uSwirl / (1.0 + rr*rr/(uGridW*uGridW*0.6));
  vec2 qs = rr * vec2(cos(th), sin(th));
  float fw = max(1e-4, dist * uPix / max(0.1, cosI));
  vec2 gd = abs(fract(qs / uGridStep) - 0.5) * uGridStep;   // distance to a major line (world)
  float lw = uGridStep * 0.006;
  float dmin = min(gd.x, gd.y);
  // coverage of a thin line of half-width lw, box-filtered by the pixel footprint
  float major = clamp((lw + fw*0.5 - dmin) / fw, 0.0, 1.0) * clamp(2.0*lw / fw + 0.35, 0.0, 1.0);
  vec2 gd2 = abs(fract(qs / (uGridStep*0.5)) - 0.5) * uGridStep*0.5;
  float d2 = min(gd2.x, gd2.y);
  float minor = clamp((lw*0.6 + fw*0.5 - d2) / fw, 0.0, 1.0) * clamp(1.2*lw / fw, 0.0, 1.0) * 0.18;
  // far away the grid dissolves (cells smaller than a few pixels)
  float keep = 1.0 - smoothstep(uGridStep*0.08, uGridStep*0.35, fw);
  float near = exp(-rr / (uGridW*1.6));
  vec3 col = BONE * (major*(0.75 + 2.2*near) + minor*(0.6 + near)) * (0.35 + 0.65*keep);
  // the disk lights the well
  col += BONE * 0.02 * uDisk / (1.0 + rr*rr*0.8) + CHER * 0.012 * uDisk * near;
  col *= uGrid;
  col *= exp(-dist * uFog) * (0.35 + 0.65*exp(-rr*0.06));
  return col;
}

vec3 stars(vec3 d){
  vec3 q = d * 180.0;
  vec3 id = floor(q);
  float h = hash13(id);
  vec3 f = fract(q) - 0.5 - (vec3(hash13(id+1.3), hash13(id+2.7), hash13(id+5.1)) - 0.5)*0.7;
  float s = smoothstep(0.12, 0.0, length(f)) * step(0.985, h);
  return vec3(0.8, 0.85, 1.0) * s * (0.4 + 2.0*fract(h*91.7)) * uStars * 0.5;
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  vec3 col = vec3(0.0);
  float alpha = 0.0;           // disk opacity accumulated
  float depthT = -1.0;         // world distance of the opaque hit (grid / horizon)
  vec3 hitP = vec3(0.0);
  float rs = max(uRs, 1e-4);
  bool hole = uRs > 1e-4;
  // ray in hole units
  vec3 x = (ro - uC) / rs;
  vec3 v = rd;
  vec3 hv = cross(x, v); float h2 = dot(hv, hv);
  float Rb = max(60.0, 12.0*uGridW/rs);
  float travelled = 0.0;       // world distance along the (bent) ray
  float minR = 1e9;
  bool done = false;
  bool horizon = false;
  float r = length(x);
  bool march = hole;
  if(hole && r > Rb){
    float b = dot(x, v); float c = dot(x, x) - Rb*Rb; float disc = b*b - c;
    if(disc < 0.0 || b > 0.0) march = false;
    else { float t0 = -b - sqrt(disc); x += v*t0; travelled += t0*rs; }
  }
  if(march){
    vec3 xp = x;
    for(int i = 0; i < 260; i++){
      r = length(x);
      minR = min(minR, r);
      float dt = max(min(max(0.045*r, 0.012*r*r), 0.6/rs), 0.01);
      vec3 a = -1.5 * h2 * x / pow(r, 5.0);
      xp = x;
      v = normalize(v + a*dt);
      x += v*dt;
      travelled += dt * rs;
      float rn = length(x);
      // accretion disk crossing (plane y = 0 in hole space)
      if(xp.y * x.y < 0.0 && uDisk > 0.001){
        vec3 p = mix(xp, x, xp.y / (xp.y - x.y));
        float rc = length(p.xz);
        if(rc > uRin && rc < uRout){
          float phi = atan(p.z, p.x);
          float om = uSpin / pow(rc, 1.5);
          float ang = phi - om * uTime * 6.0;
          vec2 cs = vec2(cos(ang), sin(ang));
          // thin orbiting filaments: fast in radius, slow around
          float n1 = vnoise(vec3(rc*9.0, cs*2.2));
          float n2 = vnoise(vec3(rc*23.0 + 3.1, cs*4.0));
          float n3 = fbm3(vec3(rc*1.4, cs*1.3) + 7.0);
          float streak = pow(n1, 3.0)*1.4 + pow(n2, 4.0)*1.1;
          streak *= 0.4 + 1.2*smoothstep(0.3, 0.7, n3);
          float edge = smoothstep(uRin, uRin*1.06, rc) * (1.0 - smoothstep(uRout*0.35, uRout, rc));
          float dens = edge * (0.12 + streak);
          float T = pow(uRin / rc, 2.2);
          vec3 vel = normalize(vec3(-p.z, 0.0, p.x));
          float beam = pow(clamp(1.0 + 0.6*dot(vel, -v), 0.15, 2.2), 3.0);
          vec3 ec = mix(BONE, mix(BONE, CHER, 0.6), smoothstep(uRin*1.7, uRin, rc)) * T * beam * 2.6;
          col += (1.0 - alpha) * ec * dens * uDisk;
          alpha += (1.0 - alpha) * clamp(dens * 0.45 * uDisk, 0.0, 0.85);
        }
      }
      if(rn < 1.0){ horizon = true; done = true; depthT = travelled; hitP = uC + x*rs; break; }
      // grid surface
      vec3 Pw = uC + x*rs;
      float gh = gridH(length(Pw.xz - uC.xz));
      if(Pw.y < gh && uGrid > 0.001){
        // refine
        vec3 lo = xp, hi = x;
        for(int k=0;k<6;k++){
          vec3 m = (lo + hi)*0.5; vec3 Pm = uC + m*rs;
          if(Pm.y < gridH(length(Pm.xz - uC.xz))) hi = m; else lo = m;
        }
        vec3 Ph = uC + hi*rs;
        float back = length(x - hi) * rs;
        depthT = travelled - back;
        // approximate surface normal from the height field gradient
        float rr = length(Ph.xz - uC.xz);
        float dh = (gridH(rr + 0.01) - gridH(rr)) / 0.01;
        vec2 dir = rr > 1e-4 ? (Ph.xz - uC.xz)/rr : vec2(1.0, 0.0);
        vec3 nrm = normalize(vec3(-dh*dir.x, 1.0, -dh*dir.y));
        vec3 gcol = shadeGrid(Ph, v, depthT, abs(dot(nrm, v)));
        col += (1.0 - alpha) * gcol;
        hitP = Ph; done = true; break;
      }
      if(rn > Rb && dot(x, v) > 0.0) break;
    }
  }
  if(!done){
    // escaped (or never bent): straight line to the grid plane, else the sky
    vec3 P0 = uC + x*rs;
    if(v.y < -1e-4 && uGrid > 0.001){
      float tt = (uGridY - P0.y) / v.y;
      if(tt > 0.0){
        vec3 Ph = P0 + v*tt;
        depthT = travelled + tt;
        vec3 gcol = shadeGrid(Ph, v, depthT, abs(v.y));
        col += (1.0 - alpha) * gcol;
        hitP = Ph; done = true;
      }
    }
    if(!done) col += (1.0 - alpha) * stars(v);
  }
  // photon ring glow
  if(hole){
    float pr = exp(-pow((minR - 1.5) / 0.06, 2.0)) * 0.25 * uRing;
    col += BONE * pr * (horizon ? 0.0 : 1.0);
  }
  // the period before it collapses: a small glowing sphere (straight rays; lensing is negligible then)
  if(uDotR > 1e-4){
    vec3 oc = ro - uC; float b = dot(oc, rd); float c = dot(oc, oc) - uDotR*uDotR; float disc = b*b - c;
    float tt = -b - sqrt(max(disc, 0.0));
    float closest = sqrt(max(dot(oc, oc) - b*b, 0.0));
    float halo = exp(-max(closest - uDotR, 0.0) / (uDotR*0.9)) * uDotGlow * 0.5;
    if(disc > 0.0 && tt > 0.0 && (depthT < 0.0 || tt < depthT)){
      vec3 n = normalize(oc + rd*tt);
      float lim = pow(clamp(dot(n, -rd), 0.0, 1.0), 0.6);
      col = BONE * uDotGlow * (0.6 + 0.9*lim) + CHER * uDotGlow * 0.15 * (1.0 - lim);
      depthT = tt; hitP = ro + rd*tt;
    }
    col += BONE * halo;
  }
  if(depthT < 0.0){
    gl_FragDepth = 0.99999;
  } else {
    vec4 clip = uPV * vec4(hitP, 1.0);
    gl_FragDepth = clamp((clip.z / clip.w) * 0.5 + 0.5, 0.0, 0.99999);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export class Singularity {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  P: SingularityParams = defaultSingularity();

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uC: { value: new THREE.Vector3() },
        uRs: { value: 0.4 },
        uDisk: { value: 1 },
        uRin: { value: 2.6 },
        uRout: { value: 9 },
        uSpin: { value: 1 },
        uTime: { value: 0 },
        uGridY: { value: -1.4 },
        uGridDepth: { value: 2.2 },
        uGridW: { value: 1.6 },
        uGridStep: { value: 0.5 },
        uGrid: { value: 1 },
        uSwirl: { value: 0.8 },
        uDotGlow: { value: 0 },
        uDotR: { value: 0 },
        uRing: { value: 1 },
        uStars: { value: 1 },
        uFog: { value: 0.035 },
        uPix: { value: 0.001 },
      },
      depthTest: true,
      depthWrite: true,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      u.uInvPV.value.copy(pv).invert();
      // angular size of a pixel (for analytic line anti-aliasing)
      const cam = camera as THREE.PerspectiveCamera;
      const size = r.getDrawingBufferSize(new THREE.Vector2());
      u.uPix.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / Math.max(1, size.y);
    };
  }

  update(P: Partial<SingularityParams>) {
    Object.assign(this.P, P);
    const u = this.mat.uniforms;
    const p = this.P;
    u.uC.value.copy(p.center);
    u.uRs.value = p.rs;
    u.uDisk.value = p.disk;
    u.uRin.value = p.rin;
    u.uRout.value = p.rout;
    u.uSpin.value = p.spin;
    u.uTime.value = p.t;
    u.uGridY.value = p.gridY;
    u.uGridDepth.value = p.gridDepth;
    u.uGridW.value = p.gridWidth;
    u.uGridStep.value = p.gridStep;
    u.uGrid.value = p.grid;
    u.uSwirl.value = p.swirl;
    u.uDotGlow.value = p.dotGlow;
    u.uDotR.value = p.dotR;
    u.uRing.value = p.ring;
    u.uStars.value = p.stars;
    u.uFog.value = p.fog;
  }
}
