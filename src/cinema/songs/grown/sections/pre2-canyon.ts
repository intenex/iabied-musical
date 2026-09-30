import * as THREE from 'three';
import { loadFont } from './v2-atlas.ts';

/**
 * THE CANYON OF CODE: two walls of slabs, each face printed with monospace
 * source (world-mapped, so lines run continuously across slabs), receding
 * into fog. A red search band sweeps down the canyon; a morph front turns the
 * code into what it really is, rows of weights. Everything is instanced and
 * posed in the vertex shader (the walls can also fall away).
 */

const CODE = `def forward(self, tokens):
    h = self.embed(tokens)
    for block in self.blocks:
        h = h + block.attn(self.norm1(h))
        h = h + block.mlp(self.norm2(h))
    return self.unembed(self.norm_f(h))

class Attention(Module):
    def __init__(self, d_model, n_heads):
        self.qkv = Linear(d_model, 3 * d_model)
        self.out = Linear(d_model, d_model)

    def forward(self, x):
        q, k, v = self.qkv(x).chunk(3, dim=-1)
        att = (q @ k.transpose(-2, -1)) / sqrt(d_head)
        att = att.masked_fill(self.mask, -inf)
        return self.out(softmax(att) @ v)

class MLP(Module):
    def forward(self, x):
        return self.down(gelu(self.up(x)))

for step, batch in enumerate(loader):
    logits = model(batch.inputs)
    loss = cross_entropy(logits, batch.targets)
    loss.backward()
    optimizer.step()
    optimizer.zero_grad()
    if step % 1000 == 0:
        log(step, loss.item())

# that's it. that's the whole recipe.
# everything else is 1,760,000,000,000 numbers
# nobody wrote.
def sample(model, prompt, temperature=0.7):
    ids = tokenize(prompt)
    while True:
        p = softmax(model(ids)[-1] / temperature)
        nxt = multinomial(p)
        ids.append(nxt)
        if nxt == EOS: break
    return detokenize(ids)
`;

function numbersText(lines: number, cols: number) {
  let out = '';
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < lines; i++) {
    const row: string[] = [];
    for (let j = 0; j < cols; j++) {
      const v = (rnd() - 0.5) * 2.4;
      row.push((v < 0 ? '-' : ' ') + Math.abs(v).toFixed(4));
    }
    out += row.join('  ') + '\n';
  }
  return out;
}

async function textTexture(src: string, cols: number, rows: number, cell = 26) {
  await loadFont('V2Mono', '/fonts/static/MartianMono-500.ttf');
  await document.fonts.load('300 32px "V2Mono"');
  const cv = document.createElement('canvas');
  cv.width = Math.min(4096, Math.ceil(cols * cell * 0.62));
  cv.height = Math.min(4096, rows * cell);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fff';
  c.font = `400 ${Math.round(cell * 0.72)}px "V2Mono"`;
  c.textBaseline = 'middle';
  const lines = src.split('\n');
  for (let i = 0; i < rows; i++) c.fillText(lines[i % lines.length], 6, i * cell + cell / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return { tex, aspect: cv.width / cv.height, cols, rows };
}

export interface CanyonParams {
  time: number;
  scanZ: number;
  scan: number;
  morphZ: number;
  fall: number;
  bright: number;
  red: number;
}

export class Canyon {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  static async create(length = 140) {
    const lines = CODE.split('\n');
    const code = await textTexture(lines.concat(lines).join('\n'), 64, lines.length * 2);
    const nums = await textTexture(numbersText(96, 8), 92, 96);
    return new Canyon(code, nums, length);
  }
  constructor(code: { tex: THREE.Texture; aspect: number; cols: number; rows: number }, nums: { tex: THREE.Texture; aspect: number; cols: number; rows: number }, length: number) {
    const LH = 0.17, CW = 0.1;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const per = Math.ceil(length / 2.2);
    const ROWS = 4;
    const n = per * 2 * ROWS;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uCode: { value: code.tex },
        uNums: { value: nums.tex },
        uCodeS: { value: new THREE.Vector2(1 / (code.cols * CW), 1 / (code.rows * LH)) },
        uNumsS: { value: new THREE.Vector2(1 / (nums.cols * CW), 1 / (nums.rows * LH)) },
        uTime: { value: 0 },
        uScanZ: { value: 0 },
        uScan: { value: 0 },
        uMorphZ: { value: 10 },
        uFall: { value: 0 },
        uBright: { value: 1 },
        uRed: { value: 0 },
        uFog: { value: new THREE.Color(0.002, 0.0015, 0.002) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSlab; // side, seed, height, zpos
        uniform float uFall, uTime;
        varying vec3 vW; varying vec3 vN; varying float vSide; varying float vSeed; varying vec3 vL;
        void main(){
          vec3 p = position;
          vec4 w = instanceMatrix * vec4(p, 1.0);
          // falling away: slabs drop and tilt outward, far ones first
          float delay = clamp((-aSlab.w) / 140.0, 0.0, 1.0) * 0.35;
          float f = clamp(uFall * 1.5 - delay, 0.0, 1.0);
          f = f*f;
          w.y -= f * (14.0 + 10.0*aSlab.y);
          w.x += aSlab.x * f * 4.0 * (p.y);
          vW = w.xyz; vL = p;
          vN = normalize(mat3(instanceMatrix) * normal);
          vSide = aSlab.x; vSeed = aSlab.y;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uCode, uNums; uniform vec2 uCodeS, uNumsS; uniform float uTime, uScanZ, uScan, uMorphZ, uBright, uRed;
        uniform vec3 uFog;
        varying vec3 vW; varying vec3 vN; varying float vSide; varying float vSeed; varying vec3 vL;
        void main(){
          vec3 n = normalize(vN);
          // faces toward the canyon carry the text strongly; tops and the rest faintly
          float inward = step(0.5, -n.x * vSide) + 0.55 * step(0.5, n.y) + 0.35 * step(0.5, abs(n.x)) * step(-0.5, n.x * vSide) + 0.3 * step(0.5, abs(n.z));
          // world-mapped monospace: u along the canyon, v up the wall (each slab offset)
          vec2 wp = abs(n.y) > 0.5 ? vec2(vW.x, -vW.z) : abs(n.z) > 0.5 ? vec2(vW.x, vW.y) : vec2(vW.z * vSide, vW.y);
          float code = texture2D(uCode, wp * uCodeS + vec2(floor(vSeed*7.0)/7.0, floor(vSeed*13.0)/13.0)).a;
          float nums = texture2D(uNums, wp * uNumsS + vec2(vSeed, vSeed*3.0)).a;
          float m = smoothstep(uMorphZ - 1.5, uMorphZ + 1.5, vW.z);
          float txt = mix(code, nums, m);
          float d = length(cameraPosition - vW);
          // search band: a red wall of light sweeping down the canyon
          float band = exp(-pow((vW.z - uScanZ) * 0.7, 2.0)) * uScan;
          float bandLine = exp(-pow((vW.z - uScanZ) * 8.0, 2.0)) * uScan;
          vec3 bone = vec3(0.86, 0.83, 0.76);
          vec3 red = vec3(1.0, 0.23, 0.18);
          vec3 base = vec3(0.008, 0.008, 0.01);
          float lit = (0.35 + 0.65 * smoothstep(-10.0, 4.0, vW.y)) * (1.0 + 0.6 * step(0.5, n.y));
          vec3 ink = mix(bone * 0.55, red * 1.6, clamp(band*1.4 + uRed, 0.0, 1.0));
          vec3 col = base + ink * txt * inward * lit * uBright * (1.0 + 2.5*band);
          // the morph front itself glows
          col += vec3(0.3, 0.55, 1.4) * exp(-pow((vW.z - uMorphZ) * 1.2, 2.0)) * txt * inward * 2.0 * step(uMorphZ, 5.0);
          // the scan line itself: a thin red plane of light across every face
          col += red * bandLine * 1.4 * (0.4 + 0.6*step(0.5, inward));
          // edges of the slabs catch a little light
          vec3 e = abs(vL - vec3(0.0, 0.5, 0.0));
          float edge = step(0.485, max(e.x, e.z)) * step(0.5, n.y);
          col += mix(bone, red, 0.5) * 0.12 * edge;
          col = mix(col, uFog, 1.0 - exp(-d * 0.028));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(box, this.mat, n);
    const slab = new Float32Array(n * 4);
    const m4 = new THREE.Matrix4();
    const hash = (x: number) => {
      const v = Math.sin(x * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    let i = 0;
    for (let row = 0; row < ROWS; row++)
    for (const side of [-1, 1])
      for (let k = 0; k < per; k++) {
        const h1 = hash(k * 3.1 + (side > 0 ? 50 : 0) + row * 131);
        const h2 = hash(k * 5.7 + (side > 0 ? 90 : 0) + row * 71);
        const w = 1.6 + 1.2 * h1;
        const z = -k * 2.2 + 6 + (row % 2) * 1.1;
        const height = (7 + 11 * h2 + (k % 7 === 0 ? 6 : 0)) * (1 - 0.18 * row) + (row > 0 ? 4 * hash(k + row) : 0);
        const depth = 3 + 2 * h1;
        const x = side * (2.0 + 1.1 * hash(k * 9.1 + side) + depth / 2 + row * 5.6);
        m4.compose(new THREE.Vector3(x, -3, z), new THREE.Quaternion(), new THREE.Vector3(depth, height, w));
        this.mesh.setMatrixAt(i, m4);
        slab[i * 4] = side;
        slab[i * 4 + 1] = hash(k * 1.3 + side * 7);
        slab[i * 4 + 2] = height;
        slab[i * 4 + 3] = z;
        i++;
      }
    this.mesh.geometry.setAttribute('aSlab', new THREE.InstancedBufferAttribute(slab, 4));
    this.mesh.frustumCulled = false;
  }
  update(p: Partial<CanyonParams>) {
    const u = this.mat.uniforms;
    if (p.time !== undefined) u.uTime.value = p.time;
    if (p.scanZ !== undefined) u.uScanZ.value = p.scanZ;
    if (p.scan !== undefined) u.uScan.value = p.scan;
    if (p.morphZ !== undefined) u.uMorphZ.value = p.morphZ;
    if (p.fall !== undefined) u.uFall.value = p.fall;
    if (p.bright !== undefined) u.uBright.value = p.bright;
    if (p.red !== undefined) u.uRed.value = p.red;
  }
}
