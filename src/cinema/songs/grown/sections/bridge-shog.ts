import { Shoggoth } from '../../../heroes/shoggoth.ts';

/**
 * The shared Shoggoth with a real fracture on its mask for the bridge.
 *
 * In the hero shader the crack pattern is the product of two noise
 * iso-lines (so it renders as scattered dots, not lines) and its region
 * shrinks as uCrack rises (the smoothstep edges run backwards), so crack = 1
 * shows nothing. This wrapper patches its own material's shader string with
 * a Voronoi-edge crack network radiating from an impact point on the brow,
 * spreading with uCrack, with Cherenkov light leaking through the fissures.
 * (Reported as a shared-file bug; heroes/shoggoth.ts is untouched.)
 */
const CRACK = /* glsl */ `
    // --- bridge: voronoi fracture network spreading from an impact on the brow
    vec2 imp = vec2(0.28, 0.42);
    vec2 cq = f2 - imp;
    float cd = length(cq);
    float ca = atan(cq.y, cq.x);
    // polar-warped voronoi so the shards radiate from the impact point
    vec2 wq = vec2(ca * 1.5, log(cd + 0.06) * 2.3) + 0.25*vec2(vnoise(vec3(f2*6.0, 2.0)), vnoise(vec3(f2*6.0, 5.0)));
    vec2 gi = floor(wq); vec2 gf = fract(wq);
    float F1 = 8.0, F2 = 8.0;
    for(int yy = -1; yy <= 1; yy++) for(int xx = -1; xx <= 1; xx++){
      vec2 o = vec2(float(xx), float(yy));
      vec2 h = vec2(hash12(gi + o), hash12(gi + o + 17.3));
      float dd = length(o + h - gf);
      if(dd < F1){ F2 = F1; F1 = dd; } else if(dd < F2){ F2 = dd; }
    }
    float edge = F2 - F1;
    float fw = fwidth(edge) * 1.2 + 1e-4;
    float reach = uCrack * 1.6;
    float grow = 1.0 - smoothstep(reach - 0.25, reach, cd);
    float wid = 0.035 * (1.0 - smoothstep(0.0, 1.2, cd)) + 0.008;
    float crack = (1.0 - smoothstep(wid - fw, wid + fw, edge)) * grow * step(0.001, uCrack);
    // a few long primary fissures straight from the impact
    float rays = 0.0;
    for(int k = 0; k < 5; k++){
      float ang = float(k) * 1.2566 + 0.4 + 0.3*sin(float(k)*3.7);
      vec2 dir = vec2(cos(ang), sin(ang));
      float along = dot(cq, dir);
      float perp = abs(dot(cq, vec2(-dir.y, dir.x)) + 0.03*sin(along*23.0 + float(k)));
      rays = max(rays, (1.0 - smoothstep(0.004, 0.012 + fw, perp)) * step(0.0, along) * (1.0 - smoothstep(reach*0.9 - 0.2, reach*0.9, along)));
    }
    crack = max(crack, rays * step(0.001, uCrack));
    vec3 leak = vec3(0.01, 0.012, 0.02) + cher * (0.9 + 2.0*uCrack) * (0.7 + 0.3*sin(uTime*9.0 + cd*20.0));
    porc = mix(porc, leak, crack);
    // shards tilt a little: shade each cell slightly differently once cracked
    porc *= 1.0 - 0.18*grow*uCrack*(hash12(gi) - 0.5);
`;

export class CrackingShoggoth extends Shoggoth {
  constructor() {
    super();
    let fs = this.mat.fragmentShader;
    // depth haze with a tunable density (uFogK), so a colossal creature far
    // away does not dissolve into the fog
    const fogA = 'col = mix(col, uFog, 1.0 - exp(-max(0.0, hit - 6.0) * 0.03));';
    if (fs.includes(fogA)) {
      fs = fs.replace(fogA, 'col = mix(col, uFog, 1.0 - exp(-max(0.0, hit - 6.0) * uFogK));').replace('uniform float uCrack;', 'uniform float uCrack; uniform float uFogK;');
      this.mat.uniforms.uFogK = { value: 0.03 };
      // world-space surface detail scaled with the creature (uNK = 1/scale)
      const subs: [string, string][] = [
        ['float disp = (vnoise(p*2.0 + vec3(0.0, uTime*0.25, 0.0)) - 0.5)*0.2;', 'float disp = (vnoise(p*2.0*uNK + vec3(0.0, uTime*0.25, 0.0)) - 0.5)*0.2/uNK;'],
        ['disp -= abs(vnoise(p*4.6 - uTime*0.12) - 0.5)*0.09;', 'disp -= abs(vnoise(p*4.6*uNK - uTime*0.12) - 0.5)*0.09/uNK;'],
        ['dt += (vnoise(p*6.0 + float(i)) - 0.5)*0.02;', 'dt += (vnoise(p*6.0*uNK + float(i)) - 0.5)*0.02/uNK;'],
        ['vec3 wq = p + 0.55*vec3(fbm3(p*0.55 + 3.1), fbm3(p*0.55 + 7.7), fbm3(p*0.55 + 1.3));', 'vec3 pk = p*uNK; vec3 wq = pk + 0.55*vec3(fbm3(pk*0.55 + 3.1), fbm3(pk*0.55 + 7.7), fbm3(pk*0.55 + 1.3));'],
      ];
      for (const [a, b] of subs) fs = fs.replace(a, b);
      fs = fs.replace('uniform float uFogK;', 'uniform float uFogK; uniform float uNK;');
      this.mat.uniforms.uNK = { value: 1 };
      this.mat.fragmentShader = fs;
      this.mat.needsUpdate = true;
    }
    const start = fs.indexOf('    float cr = abs(vnoise(vec3(f2*9.0');
    const endMarker = 'crack*uCrack);';
    const end = fs.indexOf(endMarker, start);
    if (start > 0 && end > start) {
      this.mat.fragmentShader = fs.slice(0, start) + CRACK + fs.slice(end + endMarker.length);
      this.mat.needsUpdate = true;
    }
  }
  set noiseK(v: number) {
    if (this.mat.uniforms.uNK) this.mat.uniforms.uNK.value = v;
  }
  set fogK(v: number) {
    if (this.mat.uniforms.uFogK) this.mat.uniforms.uFogK.value = v;
  }
}
