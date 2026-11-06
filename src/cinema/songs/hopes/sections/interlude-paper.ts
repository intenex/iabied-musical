import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { hash } from '../../../kit/anim.ts';
import { canvas, texture, laidPaper, inkText, font, ruleBorder, deckleMask, paperTone } from '../../../heroes/hc-art.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { HC } from '../palette.ts';

/**
 * THE HOPES BROWN AND CURL (interlude, builder D): a few of the hundred letters
 * left lying on the desk, each a letterpress hope on laid paper. As the room
 * runs hot they brown from the edges in (toast, then a dark scorch line; never
 * a flame: this is heat, not fire) and their edges curl up off the desk.
 *
 *   const sheets = new HotSheets(cin, hopes: string[], kicker: (i) => string)
 *   group.add(sheets.group)
 *   sheets.place(i, { pos, yaw })     // once (setup), on the desk
 *   sheets.update(t, { brown, curl }) // 0..1 each, per sub-frame (each sheet lags a little)
 */

const SW = 0.17;
const SH = 0.12;

function sheetTexture(kicker: string, hope: string, seed: number) {
  const W = 1024;
  const H = Math.round((W * SH) / SW);
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed });
  ruleBorder(c, W, H, 34, HC.ink, 1.4);
  inkText(c, kicker, W / 2, H * 0.3, { font: font('serif', 600, 44), align: 'center', track: 6, seed: seed + 1 });
  inkText(c, hope, W / 2, H * 0.6, { font: font('display', 900, 96), align: 'center', track: 3, seed: seed + 2, maxW: W - 160 });
  // the deckle edge into alpha
  const mask = deckleMask(W, H, 14, seed);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0);
  c.globalCompositeOperation = 'source-over';
  return texture(cv);
}

export class HotSheets {
  readonly group = new THREE.Group();
  private sheets: { mesh: THREE.Mesh; u: { uBrown: { value: number }; uCurl: { value: number }; uSeed: { value: number } }; lag: number }[] = [];

  constructor(cin: Cinema, hopes: string[], kicker: (i: number) => string) {
    hopes.forEach((hope, i) => {
      const u = { uBrown: { value: 0 }, uCurl: { value: 0 }, uSeed: { value: hash(i * 3.7) * 10 } };
      const mat = new THREE.MeshStandardMaterial({ map: sheetTexture(kicker(i), hope, 11 + i * 7), color: paperTone(), roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide });
      mat.envMap = cin.envMap;
      mat.envMapIntensity = 0.05;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>\nuniform float uCurl, uSeed; varying vec2 vP;\n${NOISE}`)
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vP = position.xy;
            {
              float hw = ${(SW / 2).toFixed(4)}, hh = ${(SH / 2).toFixed(4)};
              float ex = hw - abs(position.x), ey = hh - abs(position.y);
              float e = min(ex, ey * 1.25);
              float R = 0.05 * (0.75 + 0.5 * vnoise(vec3(position.xy * 18.0, uSeed)));
              float k = clamp(1.0 - e / R, 0.0, 1.0);
              // edges roll up toward the face (+z) and draw in a little
              float lift = uCurl * k * k * R * 0.9;
              transformed.z += lift;
              transformed.xy -= sign(position.xy) * vec2(ex < ey * 1.25 ? 1.0 : 0.0, ex < ey * 1.25 ? 0.0 : 1.0) * uCurl * k * k * k * R * 0.35;
            }`,
          );
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nuniform float uBrown, uSeed; varying vec2 vP;\n${NOISE}`)
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            {
              float hw = ${(SW / 2).toFixed(4)}, hh = ${(SH / 2).toFixed(4)};
              float e = min(hw - abs(vP.x), (hh - abs(vP.y)) * 1.25) / hh;
              float n = fbm3(vec3(vP * 40.0, uSeed)) * 0.55 + vnoise(vec3(vP * 160.0, uSeed + 3.0)) * 0.15;
              float front = uBrown * 1.25 - e - n * 0.5;
              float toast = smoothstep(-0.6, 0.15, front);
              float scorch = smoothstep(0.12, 0.32, front);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.55, 0.3), toast * 0.85);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.035, 0.015), scorch);
            }`,
          );
      };
      mat.customProgramCacheKey = () => 'hc-hot-sheet';
      const geo = new THREE.PlaneGeometry(SW, SH, 40, 28);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.sheets.push({ mesh, u, lag: hash(i * 5.1) * 0.25 });
    });
  }

  place(i: number, o: { pos: THREE.Vector3; yaw: number }) {
    const s = this.sheets[i];
    if (!s) return;
    s.mesh.position.copy(o.pos).add(new THREE.Vector3(0, 0.0008 + i * 0.0006, 0));
    s.mesh.rotation.set(-Math.PI / 2, 0, o.yaw);
  }

  get count() {
    return this.sheets.length;
  }

  update(_t: number, o: { brown: number; curl: number }) {
    for (const s of this.sheets) {
      s.u.uBrown.value = Math.max(0, o.brown - s.lag);
      s.u.uCurl.value = Math.max(0, o.curl - s.lag * 0.8);
    }
  }
}
