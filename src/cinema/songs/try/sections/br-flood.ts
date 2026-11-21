import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { seg, smooth, noise1 } from '../../../kit/anim.ts';
import { FtPage, PAGE, deskGrade, warpZ, FT_CAM } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { FT } from '../palette.ts';
import { region, blend, apply } from './a-cam.ts';
import { satinCounters } from './final-set.ts';

/**
 * THE FLOOD (builder E; the end of the bridge, ≈141.9–144.2): back on the
 * notebook page under the lamp, both counters at its top, and THE GAP's red
 * ink bleeds out of the line into the paper's fibre, both ways, faster and
 * faster, until the whole frame is red: the book is about to shout. The red
 * sits IN the paper (the grid prints through it darker); its front is fibrous
 * and wet (a darker rim that dries behind). The camera pushes down toward the
 * line so the last frame is all page, all red (the final's poster takes over).
 *
 *   const F = await BrFlood.create(cin, { t0, t1, leftBase, T })   t0 → t1: the cut-in and the flood's end
 *   F.update(cin, t, frameT)    poses page, flood and camera (and the grade)
 */

/** the flood's front: page cm from the line at u (0..1 of the flood's time); it accelerates */
const FRONT_MAX = 26;
const frontAt = (u: number) => FRONT_MAX * Math.pow(u, 1.7);
/** the camera: from the page's middle third down to a frame wholly inside the page (page cm; 16:9 / 9:16) */
const CAM = {
  l: { a: { cx: 0, cy: -3.5, w: 30, h: 26, tilt: 0.3 }, b: { cx: 0, cy: -4.5, w: 19, h: 12, tilt: 0.12 } },
  p: { a: { cx: 0, cy: -1.5, w: 24, h: 40, tilt: 0.3 }, b: { cx: 0, cy: -6.5, w: 13, h: 23, tilt: 0.12 } },
};

/**
 * Sweep 10, round 3 (the look's row 6; the brief's class 7): the red frame at the flood's end was flat red with the
 * grid through it, nothing to look at for half a second. The ink is wet: where the flood has reached, the paper's
 * roughness drops (most just behind the front, where it has not dried) and the fibres stand up a little, so the
 * lamp lays a soft sheen across the red that breaks up along the fibre and follows the page's cockle.
 * Before frame: `&floodwet=0`.
 */
export const FLOOD_WET = {
  /** false = flat ink (`&floodwet=0`) */
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('floodwet') === '0'),
  /** the wet ink's roughness (the paper's is 0.85); lower = a tighter, brighter glint */
  rough: 0.38,
  /** how wet the ink stays far behind the front (0..1 of `rough`'s drop), and how far behind the front it is fully wet (cm) */
  base: 0.55,
  zone: 9,
  /** the fibres' relief under the sheen (0 = a smooth film) */
  fibre: 0.3,
};

export class BrFlood {
  group = new THREE.Group();
  page!: FtPage;
  gap!: FtGap;
  mat!: THREE.MeshStandardMaterial;
  u!: { uFront: { value: number }; uTime: { value: number } };
  t0 = 0;
  t1 = 1;

  static async create(cin: Cinema, o: { t0: number; t1: number; leftBase: number; T: { start: number; end: number } }) {
    const F = new BrFlood();
    F.t0 = o.t0;
    F.t1 = o.t1;
    F.page = await FtPage.create(cin, {});
    F.page.writeHeader(-20, -10);
    F.group.add(F.page.group);
    F.gap = await FtGap.create(cin);
    F.gap.placeOn(F.page);
    satinCounters(F.gap, cin);
    F.gap.left.click(o.T.start - 1, o.leftBase);
    // the overlay: the page's own print, multiplied by red ink where the flood has reached
    const art = F.page.artTexture(o.t0, { skip: ['counters'] });
    const geo = new THREE.PlaneGeometry(PAGE.w, PAGE.h, 150, 190);
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, warpZ(p.getX(i), p.getY(i)) + 0.012);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: art, roughness: 0.85, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    mat.envMap = cin.envMap;
    mat.envMapIntensity = 0.03;
    const u = { uFront: { value: 0 }, uTime: { value: 0 }, uRed: { value: new THREE.Color(FT.gap) }, uWet: { value: new THREE.Color(FT.gapDeep) } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uFront, uTime; uniform vec3 uRed, uWet;\nfloat floodWet = 0.0; float floodH = 0.0;\n${NOISE}
          vec3 floodBump(vec3 pos, vec3 n, vec2 dH, float face) {
            vec3 sx = normalize(dFdx(pos)), sy = normalize(dFdy(pos));
            vec3 r1 = cross(sy, n), r2 = cross(n, sx);
            float det = dot(sx, r1) * face;
            return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
          }`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            vec2 pc = vec2((vMapUv.x - 0.5) * ${PAGE.w.toFixed(1)}, (vMapUv.y - 0.5) * ${PAGE.h.toFixed(1)});
            // capillary feathering: big lobes, fibre streaks, a fine fringe
            float lob = fbm3(vec3(pc * 0.18, 1.3)) - 0.5;
            float fib = vnoise(vec3(pc.x * 2.4, pc.y * 0.35, 4.0)) - 0.5;
            float fr = vnoise(vec3(pc * 7.0, 9.0)) - 0.5;
            float reach = uFront * (1.0 + 0.35 * lob) + 1.4 * fib + 0.35 * fr;
            float d = abs(pc.x);
            float m = 1.0 - smoothstep(reach - 0.25, reach + 0.08, d);
            m *= step(0.001, uFront);
            // the wet rim: darker just inside the front, drying behind it
            float rim = smoothstep(reach - 1.6, reach - 0.1, d) * m;
            vec3 ink = mix(uRed, uWet, 0.55 * rim);
            // ink in the fibre: deeper where the fibres drank more
            ink *= 0.92 + 0.16 * vnoise(vec3(pc.x * 9.0, pc.y * 1.3, 2.0));
            diffuseColor.rgb *= mix(vec3(1.0), ink * 1.08, m);
            diffuseColor.a = m;
            // wet ink (FLOOD_WET): wettest just behind the front, the fibres standing up under the film
            floodWet = ${FLOOD_WET.on ? '1.0' : '0.0'} * m * mix(${FLOOD_WET.base.toFixed(2)}, 1.0, smoothstep(reach - ${FLOOD_WET.zone.toFixed(1)}, reach - 0.1, d));
            floodH = vnoise(vec3(pc.x * 5.0, pc.y * 0.9, 6.0)) + 0.5 * vnoise(vec3(pc * 2.2, 3.0));
          }`,
        )
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, ${FLOOD_WET.rough.toFixed(2)}, floodWet);`)
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>\nnormal = floodBump(-vViewPosition, normal, vec2(dFdx(floodH), dFdy(floodH)) * ${(FLOOD_WET.fibre * 0.5).toFixed(3)} * floodWet, faceDirection);`,
        );
    };
    F.mat = mat;
    F.u = u;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    F.page.sheet.add(mesh);
    return F;
  }

  update(cin: Cinema, t: number, frameT: number) {
    void frameT;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    this.page.update(t);
    this.gap.update(t);
    const u = seg(t, this.t0, this.t1);
    this.u.uFront.value = frontAt(u);
    this.u.uTime.value = t;
    const C = CAM[cin.portrait ? 'p' : 'l'];
    const a = region(this.page, cin, C.a.cx, C.a.cy, C.a.w, C.a.h, { tilt: C.a.tilt, low: 0.2, fovL: 30, fovP: 46 });
    const b = region(this.page, cin, C.b.cx, C.b.cy, C.b.w, C.b.h, { tilt: C.b.tilt, low: 0, fovL: 30, fovP: 46 });
    const v = blend(a, b, t, this.t0, this.t1 + 0.2);
    // a slow handheld breath
    v.pos.x += noise1(t * 0.8, 2) * 0.12;
    v.pos.y += noise1(t * 0.7, 4) * 0.12;
    apply(cin, v, { aperture: 0.08 });
    deskGrade(cin.grade, 1);
    // as the red takes the frame, the grade leans into it (the poster's red follows)
    const k = smooth(seg(u, 0.5, 1));
    cin.grade.saturation = 1 + 0.15 * k;
    cin.grade.vignette = 0.4 + 0.15 * k;
  }
}
