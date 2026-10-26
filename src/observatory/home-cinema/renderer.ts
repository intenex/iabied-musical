import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHomeFamily } from './family.ts';
import { createHomeWorld } from './world.ts';
import { cinemaEase, homeShot } from './camera.ts';

export type CinemaState = { chapter: number; motion: boolean; stopRequested: boolean };
export type HomeCinema = { update: (state: CinemaState) => void; dispose: () => void };

/** This renderer has its own clock; no musical player, audio, network or learner state. */
export function createHomeCinema(canvas: HTMLCanvasElement, failed: () => void, ready: () => void = () => {}): HomeCinema {
  let disposed = false;
  const cleanups: (() => void)[] = [];
  function own(cleanup: () => void) {
    let active = true;
    const release = () => { if (active) { active = false; cleanup(); } };
    cleanups.push(release);
    return release;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    // A partial initialization owns the same resources as a completed renderer.
    for (const cleanup of cleanups.reverse()) { try { cleanup(); } catch { /* Continue releasing the remaining resources. */ } }
    cleanups.length = 0;
  }
  try { return initialize(); } catch (error) { dispose(); throw error; }

  function initialize(): HomeCinema {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
    own(() => { renderer.dispose(); renderer.forceContextLoss(); });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    own(() => disposeScene(scene));
    scene.background = new THREE.Color('#a1bbb4');
    scene.fog = new THREE.FogExp2('#9aaea6', .017);
    const camera = new THREE.PerspectiveCamera(38, 680 / 410, .1, 100);
    const family = createHomeFamily();
    scene.add(family.group);
    const world = createHomeWorld();
    scene.add(world.group);
    const environment = new RoomEnvironment();
    const releaseEnvironment = own(() => environment.dispose());
    const pmrem = new THREE.PMREMGenerator(renderer);
    const releasePMREM = own(() => pmrem.dispose());
    const env = pmrem.fromScene(environment, .06);
    own(() => env.dispose());
    scene.environment = env.texture;
    scene.environmentIntensity = .28;
    releaseEnvironment();
    releasePMREM();

    const fill = new THREE.HemisphereLight('#d3e6ed', '#544031', .6);
    const front = new THREE.DirectionalLight('#e8d4b8', 1.7);
    front.position.set(-3, 3.6, 5);
    const sun = new THREE.DirectionalLight('#ffe0ac', 3.8);
    own(() => sun.shadow.dispose());
    sun.position.set(-3, 7, -6);
    sun.target.position.set(0, .7, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -7; sun.shadow.camera.right = 7;
    sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -5;
    sun.shadow.camera.near = .5; sun.shadow.camera.far = 32;
    sun.shadow.bias = -.00025;
    sun.shadow.normalBias = .025;
    sun.shadow.radius = 3;
    const practical = new THREE.PointLight('#ffbf80', 16, 9, 2);
    practical.position.set(-.9, 3.43, .9);
    const rim = new THREE.DirectionalLight('#91cbd2', .4);
    rim.position.set(4, 4, -4);
    scene.add(fill, front, sun, sun.target, practical, rim);

    const composer = new EffectComposer(renderer);
    own(() => composer.dispose());
    const renderPass = new RenderPass(scene, camera);
    own(() => renderPass.dispose());
    const focus = new BokehPass(scene, camera, { focus: 8.5, aperture: .00018, maxblur: .004 });
    own(() => focus.dispose());
    // Very restrained lens falloff. Grain is fixed in place, avoiding noisy flicker.
    const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 p=(vUv-.5)*vec2(1.,.8);
        float edge=smoothstep(.18,.7,length(p)); c*=1.-edge*.2;
        gl_FragColor=vec4(c,1.);}`,
    });
    own(() => grade.dispose());
    const output = new OutputPass();
    own(() => output.dispose());
    composer.addPass(renderPass); composer.addPass(focus); composer.addPass(grade); composer.addPass(output);
    let state: CinemaState = { chapter: 0, motion: false, stopRequested: false };
    let lost = false, drawn = false, frame = 0, last = 0, time = 0, elapsed = 0, settle = 1;
    let previousEye = new THREE.Vector3(...homeShot(0, 0).eye);
    let previousTarget = new THREE.Vector3(...homeShot(0, 0).target);
    let target = previousTarget.clone();
    const currentEye = previousEye.clone(), desiredEye = previousEye.clone(), desiredTarget = previousTarget.clone();
    const focusTarget = new THREE.Vector3(0, 1.6, .3);
    camera.position.copy(previousEye);
    camera.lookAt(target);
    let width = 0, height = 0;

    function draw() {
      if (disposed || lost || width <= 0 || height <= 0) return;
      const shot = homeShot(state.chapter, elapsed);
      desiredEye.set(...shot.eye); desiredTarget.set(...shot.target);
      currentEye.lerpVectors(previousEye, desiredEye, cinemaEase(settle));
      target.lerpVectors(previousTarget, desiredTarget, cinemaEase(settle));
      camera.position.copy(currentEye);
      camera.lookAt(target);
      camera.fov = shot.lens;
      camera.updateProjectionMatrix();
      const pose = { chapter: state.chapter, time, settle, stopRequested: state.stopRequested };
      family.update(pose); world.update(pose);
      const daylight = [4.2, 4.2, 1.4, .35, .08][state.chapter];
      sun.intensity = daylight;
      front.intensity = state.chapter < 2 ? 1.0 : state.chapter === 4 ? .3 : .65;
      practical.intensity = state.chapter === 4 ? 0 : 22;
      rim.intensity = state.chapter < 2 ? .4 : .9;
      scene.environmentIntensity = state.chapter === 4 ? .09 : .2;
      focus.materialBokeh.uniforms.focus.value = camera.position.distanceTo(focusTarget);
      renderer.info.reset();
      const renderStart = performance.now();
      composer.render();
      canvas.dataset.renderMs = (performance.now() - renderStart).toFixed(1);
      canvas.dataset.chapter = String(state.chapter);
      canvas.dataset.elapsed = elapsed.toFixed(3);
      canvas.dataset.time = time.toFixed(3);
      canvas.dataset.settle = settle.toFixed(3);
      canvas.dataset.running = String(state.motion);
      canvas.dataset.drawCalls = String(renderer.info.render.calls);
      if (!drawn) { drawn = true; ready(); }
    }
    function tick(now: number) {
      frame = 0;
      if (disposed || lost || !state.motion || width <= 0 || height <= 0) { last = 0; return; }
      if (last) { const dt = Math.min(.06, (now - last) / 1000); time += dt; elapsed += dt; settle = Math.min(1, settle + dt / 2.2); }
      last = now;
      try { draw(); } catch { lose(); return; }
      schedule();
    }
    function schedule() { if (!disposed && !lost && state.motion && width > 0 && height > 0 && !frame) frame = requestAnimationFrame(tick); }
    function stop() { cancelAnimationFrame(frame); frame = 0; last = 0; }
    own(stop);
    function lose() { if (disposed || lost) return; lost = true; stop(); failed(); }
    function contextLost(event: Event) { event.preventDefault(); lose(); }
    canvas.addEventListener('webglcontextlost', contextLost);
    own(() => canvas.removeEventListener('webglcontextlost', contextLost));
    const resize = new ResizeObserver(entries => {
      if (disposed || lost) return;
      const box = entries[0]?.contentRect;
      if (!box) return;
      if (box.width <= 0 || box.height <= 0) { width = 0; height = 0; stop(); return; }
      width = box.width; height = box.height;
      // Native-resolution detail with a bounded drawing buffer on high-DPI displays.
      const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1_800_000 / (width * height)));
      try {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        composer.setPixelRatio(ratio); composer.setSize(width, height);
        camera.aspect = width / height;
        draw();
      } catch { lose(); return; }
      schedule();
    });
    own(() => resize.disconnect());
    resize.observe(canvas);

    return {
      update(next) {
        if (disposed || lost) return;
        const changed = next.chapter !== state.chapter;
        if (changed) {
          previousEye.copy(camera.position); previousTarget.copy(target);
          elapsed = 0;
          // A cut to the empty chairs, not a ghostly disappearance of the people.
          settle = next.motion && next.chapter !== 4 ? 0 : 1;
        }
        state = next;
        if (!state.motion) stop();
        try { draw(); } catch { lose(); return; }
        schedule();
      },
      dispose,
    };
  }
}

function disposeScene(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points)) return;
    if (object instanceof THREE.InstancedMesh) object.dispose();
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  geometries.forEach(value => value.dispose()); materials.forEach(value => value.dispose()); textures.forEach(value => value.dispose());
}
