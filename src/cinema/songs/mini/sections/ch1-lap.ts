import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';

/**
 * YOUR LAP (ch1/ch2 ORB, sweep 7): the jeans under the phone in your hand, far out of focus. The orb shrinks into
 * the screen and the camera pulls out to the phone; it used to end on a small phone in a black void. Now your lap is
 * behind it: two thighs in indigo twill, the window's cool light raking down them from the top of the frame, the
 * right front pocket's mouth (its worn hem and double amber topstitching) curving up from under your hand to the
 * side seam. The next shot drops the phone into that pocket.
 *
 * Like the bedroom window (one-window.ts), the lap defocuses itself: one plate drawn from the un-jittered camera,
 * every edge and line blurred analytically by its circle of confusion (2·A·|1 − z/f| world units at depth z, A =
 * LAP.aperture), so the cinema's 8 lens samples can't smear its stitches into ghosts. It writes depth, so the dark
 * bed under it stays hidden.
 *
 * Units: the phone's (1 = 10 cm). The plate lies level, `height` above the bed's sheet (y = 0), where the thighs' tops
 * are as you sit up in bed: x = the end camera's right, y = forward along the floor of the view (+y = toward your
 * knees, the top of the frame; -y = toward your waist), its origin where the end camera's line of sight meets it.
 *
 * API
 *   const lap = new Lap(cin)                          add lap.group to the scene (hidden until placed)
 *   lap.place(camEnd, targetEnd, height)              lay it under the shot's END line of sight, `height` above
 *                                                     the sheet (world y)
 *   lap.update({ amt })                               per sub-frame, after cin.shot(): the camera and focus feed the
 *                                                     self-defocus; amt 0..1 dims it
 * Used by: ch1-hook.ts (ORB, ch1 and ch2). Edit map: ../EDIT.md (B, the lap).
 */
export const LAP = {
  /** the twill's colours (sRGB; the pocket's, ch1-pocket.ts) and the thread and the bed beyond the thighs */
  indigo: '#1d2c52',
  weft: '#c9c3b4',
  thread: '#c98a35',
  bed: [0.0016, 0.0015, 0.0024] as [number, number, number],
  /** the two thighs: centre x at the plate's origin and how it leans toward the knees (units per unit of y; they
   *  converge forward), half width at the origin and its taper (units per unit of y) */
  thighs: { left: -1.05, right: 1.25, lean: 0.12, half: 0.98, taper: 0.06 },
  /** the window's cool light: direction in the plate's frame (x right, y forward = from beyond the knees, where the
   *  window is; z up), colour (linear) and strength; how much reaches the side of a thigh turned away from it; how
   *  much brighter it is toward the knees (per unit of y) */
  key: { dir: [-0.35, 0.6, 0.7] as [number, number, number], color: [0.5, 0.6, 0.85] as [number, number, number], amt: 0.65, floor: 0.16, toward: 0.12 },
  /** the right front pocket's mouth: from the waistband (inner end, below the frame) out to the side seam (outer
   *  end), y = a + (b − a)·u^bend; the hem's width, the two stitch rows' distances from the edge and their width */
  mouth: { a: [0.75, -2.6] as [number, number], b: [2.25, -0.5] as [number, number], bend: 0.6, hem: 0.05, rows: [0.07, 0.14] as [number, number], stitch: 0.011 },
  /** wear: the ring-dyed indigo lifts toward the weft (base, more along the thighs' lit tops), the whiskers across
   *  the lap's crease at the hips; how much weft shows in the twill's average at no wear and at full wear */
  wear: { base: 0.3, top: 0.25, whisker: 0.3, mix: [0.06, 0.34] as [number, number] },
  /** the warp's slubs: streaks along the legs (across, along: their frequency per unit) and their depth */
  slub: { across: 9, along: 0.8, depth: 0.22 },
  /** the pocket's hem (how much weft shows in it) and the thread's brightness */
  hemWeft: 0.28,
  threadGain: 3.5,
  /** the plate's own lens: aperture radius (world units) */
  aperture: 0.06,
  /** THE BED AROUND THE THIGHS (sweep 10: they lay in a black void). You sit up in bed, so the thighs lie on the duvet:
   *  - `duvet`: its colour (sRGB; dark bedding, so the lyric and the phone keep their contrast), how brightly the
   *    window's light shows on it (x the thighs' key), its folds: long soft ridges (how many across a unit, how
   *    many along one, the angle they run at from the legs' line in radians, how steep) and how far the light wraps
   *    round a fold (`wrap`: 0 = a fold's far slope goes dark, 1 = barely shaded: soft cloth in a soft light);
   *  - `pool`: the window's light lies on the bed toward your knees and fades toward your waist (the bottom of the
   *    frame, where the read-along sits): full from y = `to` up, down to `floor` of it at y = `from`;
   *  - `press`: the thighs sink into it: the crease's level right beside a thigh and how far it reaches (units), the
   *    cloth bunched up along them (`bunch`: how deep its light and dark go, `bunchReach`: how far from the thigh,
   *    `bunchFreq`: wrinkles per unit along the leg), and the thighs' shadow thrown away from the window: its offset
   *    on the duvet (units, toward the light), its softness (units) and its depth;
   *  - `edge`: the bed's edge on your right: its x at the plate's origin, its lean (x per unit of y), how much the
   *    duvet's roll over the edge catches the light and how wide the roll is (units);
   *  - `floor`: the boards beside the bed: colour (sRGB), their level in the night's cool light, a board's width
   *    (units), how much softer the floor is than the lap (it lies half a metre lower);
   *  - `street`: the streetlight through the side window, as on the bedroom wall (one-window.ts): a slanted patch of
   *    sodium light across the boards: colour (linear) and level, where it crosses the edge (y), its slant (y per
   *    unit of x), its half width, and the window bar's shadow in it (offset from its centre, depth).
   *  `?mnlap=0` on the URL shows the old void, to compare. */
  ground: {
    duvet: { color: '#6b5f58', amt: 0.6, folds: [1.1, 0.16] as [number, number], run: 0.5, steep: 3.4, wrap: 0.6 },
    pool: { from: -2.2, to: 0.6, floor: 0.2 },
    press: { crease: 0.25, reach: 0.45, bunch: 0.7, bunchReach: 0.7, bunchFreq: 1.7, offset: [-0.3, 0.6] as [number, number], soft: 0.3, depth: 0.6 },
    edge: { x: 2.8, lean: -0.18, roll: 0.35, width: 0.18 },
    floor: { color: '#5a4a3c', amb: 0.3, board: 0.9, soft: 1.8 },
    street: { color: [1.0, 0.72, 0.45] as [number, number, number], amt: 0.55, y: 0.5, slant: 0.7, half: 0.7, bar: [0.15, 0.6] as [number, number] },
  },
};

export class Lap {
  readonly group = new THREE.Group();
  private plate: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(private cin: Cinema) {
    const T = LAP.thighs;
    const M = LAP.mouth;
    const G = LAP.ground;
    const kd = new THREE.Vector3(...LAP.key.dir).normalize();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...cin.lensUniforms,
        uWc: { value: new THREE.Vector3() },
        uWX: { value: new THREE.Vector3(1, 0, 0) },
        uWY: { value: new THREE.Vector3(0, 1, 0) },
        uCam: { value: new THREE.Vector3() },
        uAp: { value: LAP.aperture },
        uAmt: { value: 1 },
        uIndigo: { value: new THREE.Color(LAP.indigo) },
        uWeft: { value: new THREE.Color(LAP.weft) },
        uThread: { value: new THREE.Color(LAP.thread) },
        uBed: { value: new THREE.Vector3(...LAP.bed) },
        uGround: { value: typeof location !== 'undefined' && location.search.includes('mnlap=0') ? 0 : 1 },
        uDuvet: { value: new THREE.Color(LAP.ground.duvet.color).multiplyScalar(LAP.ground.duvet.amt) },
        uBoards: { value: new THREE.Color(LAP.ground.floor.color) },
        uStreet: { value: new THREE.Vector3(...LAP.ground.street.color).multiplyScalar(LAP.ground.street.amt) },
        uKeyDir: { value: kd },
        uKeyCol: { value: new THREE.Vector3(...LAP.key.color).multiplyScalar(LAP.key.amt) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uBaseView, uBaseProj; varying vec3 vW;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = uBaseProj * uBaseView * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uFocus, uAp, uAmt, uGround;
        uniform vec3 uWc, uWX, uWY, uCam, uIndigo, uWeft, uThread, uBed, uKeyDir, uKeyCol, uDuvet, uBoards, uStreet;
        varying vec3 vW;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }
        // a line of width w at distance d, seen through a blur b: wider and fainter as the blur grows (same light)
        float line(float d, float w, float b){ float s = sqrt(w*w + 0.25*b*b); return (w/s) * exp(-(d*d)/(s*s)); }
        // one thigh: x across from its centre / its half width -> coverage, lit share, the crease's occlusion
        vec3 thigh(vec2 p, float cx, float r, float b){
          float s = (p.x - cx) / r;
          float bb = b / r;
          float cover = 1.0 - smoothstep(0.9 - 0.5*bb, 1.0 + 0.5*bb, abs(s));
          float sc = clamp(s, -0.999, 0.999);
          vec3 N = vec3(sc, 0.0, sqrt(1.0 - sc*sc));
          float lit = ${LAP.key.floor.toFixed(3)} + (1.0 - ${LAP.key.floor.toFixed(3)}) * max(0.0, dot(N, uKeyDir));
          lit *= max(0.3, 1.0 + ${LAP.key.toward.toFixed(3)} * p.y);
          float ao = mix(1.0, 0.35, smoothstep(0.55, 1.0, abs(s)));
          return vec3(cover, lit * ao, s);
        }
        float mouthY(float x){
          float u = clamp((x - ${M.a[0].toFixed(3)}) / ${(M.b[0] - M.a[0]).toFixed(3)}, 0.0, 1.0);
          return ${M.a[1].toFixed(3)} + ${(M.b[1] - M.a[1]).toFixed(3)} * pow(u, ${M.bend.toFixed(3)});
        }
        // the duvet's folds: a soft height field of long ridges (a = across them, l = along them), gently bent
        float duvet(vec2 p){
          float a = p.x * ${Math.cos(G.duvet.run).toFixed(4)} - p.y * ${Math.sin(G.duvet.run).toFixed(4)};
          float l = p.x * ${Math.sin(G.duvet.run).toFixed(4)} + p.y * ${Math.cos(G.duvet.run).toFixed(4)};
          return fbm(vec2(a * ${G.duvet.folds[0].toFixed(3)} + 0.6 * vn(vec2(l * 0.5, a * 0.3)), l * ${G.duvet.folds[1].toFixed(3)}) + 7.3);
        }
        // the bed around the thighs (LAP.ground): the duvet with the thighs pressed into it, the bed's edge, the floor
        vec3 ground(vec2 p, float b, float sL, float sR, float r){
          float e = 0.3 + 0.5*b;
          vec3 N = normalize(vec3(-${G.duvet.steep.toFixed(3)} * (duvet(p + vec2(e, 0.0)) - duvet(p - vec2(e, 0.0))) / (2.0*e), -${G.duvet.steep.toFixed(3)} * (duvet(p + vec2(0.0, e)) - duvet(p - vec2(0.0, e))) / (2.0*e), 1.0));
          float lit = ${LAP.key.floor.toFixed(3)} + (1.0 - ${LAP.key.floor.toFixed(3)}) * max(0.0, (dot(N, uKeyDir) + ${G.duvet.wrap.toFixed(3)}) / ${(1 + G.duvet.wrap).toFixed(3)});
          lit *= max(0.3, 1.0 + ${LAP.key.toward.toFixed(3)} * p.y);
          lit *= mix(${G.pool.floor.toFixed(3)}, 1.0, smoothstep(${G.pool.from.toFixed(3)}, ${G.pool.to.toFixed(3)}, p.y));
          // the thighs sink into it (a dark crease beside each, the cloth bunched up along them) and throw their
          // shadow away from the window
          float dEdge = min(abs(sL) - 1.0, abs(sR) - 1.0) * r;
          float side = abs(sL) < abs(sR) ? 0.0 : 5.0;
          lit *= 1.0 + ${G.press.bunch.toFixed(3)} * (vn(vec2(p.y * ${G.press.bunchFreq.toFixed(3)} + 0.35 * dEdge + side, side + 2.0)) - 0.5) * exp(-max(dEdge, 0.0) / ${G.press.bunchReach.toFixed(3)});
          lit *= mix(${G.press.crease.toFixed(3)}, 1.0, smoothstep(0.0, ${G.press.reach.toFixed(3)} + b, dEdge));
          vec2 q = p + vec2(${G.press.offset[0].toFixed(3)}, ${G.press.offset[1].toFixed(3)});
          float rq = ${T.half.toFixed(3)} - ${T.taper.toFixed(3)} * q.y;
          float bs = b + ${G.press.soft.toFixed(3)};
          float sh = max(thigh(q, ${T.left.toFixed(3)} + ${T.lean.toFixed(3)} * q.y, rq, bs).x, thigh(q, ${T.right.toFixed(3)} - ${T.lean.toFixed(3)} * q.y, rq, bs).x);
          lit *= 1.0 - ${G.press.depth.toFixed(3)} * sh;
          // the bed's edge: the duvet rolls over it and catches the light, then the floor, half a metre lower
          float de = p.x - (${G.edge.x.toFixed(3)} + ${G.edge.lean.toFixed(3)} * p.y);
          float rw = ${G.edge.width.toFixed(3)} + 0.5*b;
          lit *= 1.0 + ${G.edge.roll.toFixed(3)} * exp(-((de + rw) * (de + rw)) / (rw * rw));
          vec3 col = uDuvet * uKeyCol * lit;
          float bf = b * ${G.floor.soft.toFixed(3)};
          float bx = abs(fract(p.x / ${G.floor.board.toFixed(3)} + 0.37) - 0.5) * ${G.floor.board.toFixed(3)};
          float seam = 1.0 - 0.5 * line(bx, 0.012, bf);
          float tone = 0.8 + 0.4 * h21(vec2(floor(p.x / ${G.floor.board.toFixed(3)} + 0.87), 3.0));
          float v = (p.y - ${G.street.y.toFixed(3)}) - ${G.street.slant.toFixed(3)} * de;
          float sw = 0.12 + 0.5*bf;
          float pool = smoothstep(-${G.street.half.toFixed(3)} - sw, -${G.street.half.toFixed(3)} + sw, v) * (1.0 - smoothstep(${G.street.half.toFixed(3)} - sw, ${G.street.half.toFixed(3)} + sw, v));
          pool *= 1.0 - ${G.street.bar[1].toFixed(3)} * line(v - ${G.street.bar[0].toFixed(3)}, 0.07, bf);
          // the bed's own shadow lies on the boards right beside it
          float bedSh = 1.0 - 0.7 * exp(-max(de, 0.0) / 0.5);
          vec3 fl = uBoards * seam * tone * (uKeyCol * ${G.floor.amb.toFixed(3)} * bedSh + uStreet * pool * mix(0.4, 1.0, bedSh));
          return mix(col, fl, smoothstep(-0.5*b, 0.5*b, de));
        }
        void main(){
          vec3 dd = vW - uWc;
          vec2 p = vec2(dot(dd, uWX), dot(dd, uWY));
          float z = length(vW - uCam);
          float b = max(2.0*uAp*abs(1.0 - z/uFocus), 0.004);
          // ---- the thighs (they converge toward the knees and taper)
          float r = ${T.half.toFixed(3)} - ${T.taper.toFixed(3)} * p.y;
          vec3 L = thigh(p, ${T.left.toFixed(3)} + ${T.lean.toFixed(3)} * p.y, r, b);
          vec3 R = thigh(p, ${T.right.toFixed(3)} - ${T.lean.toFixed(3)} * p.y, r, b);
          float cover = max(L.x, R.x);
          float lit = R.x > L.x ? R.y : L.y;
          float sTop = R.x > L.x ? R.z : L.z;
          // ---- the twill, below the blur: its average colour, mottled; worn lighter along the thighs' lit tops
          float mott = fbm(p * 1.7 + 3.1);
          float whisk = 0.0;
          for (int i = 0; i < 4; i++){
            float fi = float(i);
            float yy = -1.45 - fi*0.16 + 0.18*abs(p.x) + 0.05*sin(p.x*3.0 + fi);
            whisk += line(p.y - yy, 0.035, b) * (0.5 + 0.5*vn(vec2(p.x*2.0, fi*7.0)));
          }
          float wear = clamp(${LAP.wear.base.toFixed(3)} + 0.25*(mott - 0.5) + ${LAP.wear.top.toFixed(3)} * exp(-pow((sTop + 0.15)/0.45, 2.0)) + ${LAP.wear.whisker.toFixed(3)} * whisk, 0.0, 1.0);
          vec3 alb = mix(uIndigo * 0.95, uWeft * 0.7, mix(${LAP.wear.mix[0].toFixed(3)}, ${LAP.wear.mix[1].toFixed(3)}, wear));
          alb *= 1.0 - ${(LAP.slub.depth / 2).toFixed(3)} + ${LAP.slub.depth.toFixed(3)} * vn(vec2(p.x * ${LAP.slub.across.toFixed(2)}, p.y * ${LAP.slub.along.toFixed(2)} + 5.0));
          // ---- the right pocket's mouth: signed distance (+ toward the knee: the front panel; - the facing below)
          float x0 = clamp(p.x, ${M.a[0].toFixed(3)}, ${M.b[0].toFixed(3)});
          float eps = 0.01;
          float slope = (mouthY(x0 + eps) - mouthY(x0 - eps)) / (2.0*eps);
          float d = (p.y - mouthY(p.x)) / sqrt(1.0 + slope*slope);
          float onR = R.x * step(${M.a[0].toFixed(3)} - 0.2, p.x);
          float edge = smoothstep(-0.5*b, 0.5*b, d);
          float hem = edge * exp(-max(d, 0.0) / (${M.hem.toFixed(3)} + 0.5*b));
          float shade = (1.0 - edge) * exp(min(d, 0.0) / (0.06 + 0.5*b));
          float stitch = (line(d - ${M.rows[0].toFixed(3)}, ${M.stitch.toFixed(3)}, b) + line(d - ${M.rows[1].toFixed(3)}, ${M.stitch.toFixed(3)}, b)) * 0.6;
          alb = mix(alb, uWeft * 0.7, ${LAP.hemWeft.toFixed(3)} * hem * onR);
          alb *= 1.0 - 0.65 * shade * onR;
          // ---- light
          vec3 key = uKeyCol * lit;
          vec3 col = alb * key;
          col += uThread * stitch * onR * key * ${LAP.threadGain.toFixed(2)};
          col = mix(mix(uBed, ground(p, b, L.z, R.z, r), uGround), col, cover);
          gl_FragColor = vec4(col * uAmt, 1.0);
        }`,
      depthWrite: true,
    });
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.plate.frustumCulled = false;
    this.plate.renderOrder = -10;
    this.plate.matrixAutoUpdate = false;
    this.group.add(this.plate);
    this.group.visible = false;
  }

  /** lay the lap under the phone for a shot whose END camera is at camEnd looking (down) at targetEnd */
  place(camEnd: THREE.Vector3, targetEnd: THREE.Vector3, height: number) {
    const d = targetEnd.clone().sub(camEnd).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    // the line of sight meets the lap's level plane here (the view looks down: d.y < 0)
    const c = camEnd.clone().addScaledVector(d, (height - camEnd.y) / Math.min(-0.05, d.y));
    const fwd = new THREE.Vector3(d.x, 0, d.z).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
    const S = 60;
    const m = new THREE.Matrix4().makeBasis(right, fwd, up).scale(new THREE.Vector3(S, S, 1)).setPosition(c);
    this.plate.matrix.copy(m);
    this.plate.matrixWorldNeedsUpdate = true;
    this.mat.uniforms.uWc.value.copy(c);
    this.mat.uniforms.uWX.value.copy(right);
    this.mat.uniforms.uWY.value.copy(fwd);
    this.group.visible = true;
  }

  /** per sub-frame, after cin.shot(): the camera's position feeds the self-defocus */
  update(o: { amt?: number; aperture?: number } = {}) {
    this.mat.uniforms.uCam.value.copy(this.cin.camera.position);
    this.mat.uniforms.uAmt.value = o.amt ?? 1;
    this.mat.uniforms.uAp.value = o.aperture ?? LAP.aperture;
  }
}
