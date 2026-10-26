import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { createHomeFamily } from './family.ts';
import { settledFamilyPerformanceTime } from './family-performance-model.ts';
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
    const initializationStart = performance.now();
    // The composer draws offscreen. Canvas antialiasing cannot smooth those
    // targets, so use bounded MSAA on the actual scene buffers below.
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
    own(() => { renderer.dispose(); renderer.forceContextLoss(); });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    own(() => disposeScene(scene));
    scene.background = new THREE.Color('#9eb6c8');
    scene.fog = new THREE.FogExp2('#8fa5b6', .012);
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
    scene.environmentIntensity = .16;
    releaseEnvironment();
    releasePMREM();

    // A warm, shaped pool holds the family against the cooler window. Its
    // smaller side source leaves a readable cheek/nose shadow; the window
    // describes the far hair edge instead of illuminating every surface alike.
    // LTC tables belong to Three's shared light library, not to this scene.
    if (!('LTC_FLOAT_1' in THREE.UniformsLib)) RectAreaLightUniformsLib.init();
    const fill = new THREE.HemisphereLight('#a9c0e4', '#513b3f', .12);
    // Keep the source beside and only a little above the eye line. A steep
    // top key left the parent's mouth/chin behind an artificial dark band;
    // this forward return wraps that same skin while keeping a far-cheek side.
    // Neutral peach light preserves the skin's own rose and umber colours.
    const key = new THREE.RectAreaLight('#ffdbb6', 8.8, 1.8, 1.85);
    key.position.set(-2.1, 2.95, 2.65);
    key.lookAt(-.1, 1.75, .55);
    const windowBounce = new THREE.RectAreaLight('#94b8ed', 2.0, 5.7, 2.6);
    windowBounce.position.set(.45, 3.35, -2.5);
    windowBounce.lookAt(0, 1.9, .8);
    // The existing single shadow map also supplies warm sunlight across the
    // faces and hands. This gives real contact/self-shadowing without adding
    // another shadow pass or a screen-space occlusion buffer.
    const sun = new THREE.DirectionalLight('#ffe0bd', 1.55);
    own(() => sun.shadow.dispose());
    // A low breakfast-sun angle lets the nose shadow end on the cheek rather
    // than crossing the whole mouth. The softer area key lifts that terminator.
    sun.position.set(-3.2, 4.1, 5.0);
    sun.target.position.set(0, 1.4, .45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -6; sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 6.5; sun.shadow.camera.bottom = -4.5;
    sun.shadow.camera.near = .5; sun.shadow.camera.far = 29;
    sun.shadow.bias = -.00015;
    sun.shadow.normalBias = .015;
    sun.shadow.radius = 4;
    // The visible bulb motivates the pool, while the area key supplies most
    // of its illumination instead of a small, hard highlight on the hair.
    const practical = new THREE.PointLight('#ffddb9', 2.3, 7, 2);
    practical.position.set(-.9, 3.43, .9);
    const rim = new THREE.DirectionalLight('#91b7f0', 1.05);
    rim.position.set(3.5, 3.5, -3.2);
    scene.add(fill, key, windowBounce, sun, sun.target, practical, rim);

    const context = renderer.getContext() as WebGL2RenderingContext;
    const parallelShaderCompileSupported = renderer.extensions.has('KHR_parallel_shader_compile');
    canvas.dataset.shaderCompileAsyncSupported = String(parallelShaderCompileSupported);
    canvas.dataset.shaderCompileAsyncUsed = 'false';
    canvas.dataset.shaderCompileAsyncMs = '0.0';
    const supportedSamples = context.getInternalformatParameter(context.RENDERBUFFER, context.RGBA16F, context.SAMPLES) as Int32Array | null;
    const samples = Math.max(0, ...Array.from(supportedSamples ?? []).filter(value => value <= 4 && value <= renderer.capabilities.maxSamples));
    const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
    // Transfer ownership only after the composer has successfully cloned it.
    let targetOwnedByComposer = false;
    own(() => { if (!targetOwnedByComposer) sceneTarget.dispose(); });
    const composer = new EffectComposer(renderer, sceneTarget);
    own(() => composer.dispose());
    targetOwnedByComposer = true;
    const renderPass = new RenderPass(scene, camera);
    own(() => renderPass.dispose());
    const focus = new BokehPass(scene, camera, { focus: 4.5, aperture: .00145, maxblur: .0065 });
    own(() => focus.dispose());
    // Restrained lens falloff leaves faces, the drawing and the window legible.
    const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 p=(vUv-.5)*vec2(1.,.8);
        // A gentle blue shadow bias removes the olive cast from ambient
        // light; warm highlights still come from the actual table lights.
        float luminance=dot(c,vec3(.2126,.7152,.0722));
        float shadow=1.-smoothstep(.035,.5,luminance);
        c*=mix(vec3(1.),vec3(.89,.96,1.14),shadow*.65);
        float edge=smoothstep(.22,.7,length(p)); c*=1.-edge*.18;
        gl_FragColor=vec4(c,1.);}`,
    });
    own(() => grade.dispose());
    const output = new OutputPass();
    own(() => output.dispose());
    composer.addPass(renderPass); composer.addPass(focus); composer.addPass(grade); composer.addPass(output);
    // Some WebGL devices expose no multisampling for half-float color buffers.
    // A single edge pass is the local fallback, without downloads or new assets.
    const edgeAA = samples === 0 ? new ShaderPass(FXAAShader) : null;
    if (edgeAA) { own(() => edgeAA.dispose()); composer.addPass(edgeAA); }
    let state: CinemaState = { chapter: 0, motion: false, stopRequested: false };
    let lost = false, drawn = false, frame = 0, last = 0, time = 0, elapsed = 0, settle = 1;
    let requestStartedAt = 0;
    let familyPerformanceOffset = 0;
    let compiling = false, startupCompiled = false;
    let previousEye = new THREE.Vector3(...homeShot(0, 0).eye);
    let previousTarget = new THREE.Vector3(...homeShot(0, 0).target);
    let target = previousTarget.clone();
    const currentEye = previousEye.clone(), desiredEye = previousEye.clone(), desiredTarget = previousTarget.clone();
    const focusTarget = new THREE.Vector3(), focusInView = new THREE.Vector3();
    let previousLens: number = homeShot(0, 0).lens;
    camera.position.copy(previousEye);
    camera.lookAt(target);
    let width = 0, height = 0;

    function prepareFrame() {
      const shot = homeShot(state.chapter, elapsed);
      desiredEye.set(...shot.eye); desiredTarget.set(...shot.target);
      currentEye.lerpVectors(previousEye, desiredEye, cinemaEase(settle));
      target.lerpVectors(previousTarget, desiredTarget, cinemaEase(settle));
      camera.position.copy(currentEye);
      camera.lookAt(target);
      camera.fov = THREE.MathUtils.lerp(previousLens, shot.lens, cinemaEase(settle));
      camera.updateProjectionMatrix();
      // The family shares this clock and visibility lifecycle. A late request
      // gets its own elapsed offset without another timer or animation loop.
      const pose = { chapter: state.chapter, time, elapsed, settle, motion: state.motion,
        requestElapsed: state.stopRequested ? Math.max(0, elapsed - requestStartedAt) : 0,
        stopRequested: state.stopRequested };
      family.update({ ...pose, elapsed: elapsed + familyPerformanceOffset }); world.update(pose);
      const daylight = [1.55, 1.6, 1.12, .88, .12][state.chapter];
      sun.intensity = daylight;
      key.intensity = state.chapter < 2 ? 8.8 : state.chapter === 4 ? .8 : 9.1;
      key.color.set(state.chapter === 4 ? '#a9c3e8' : '#ffdbb6');
      practical.intensity = state.chapter === 4 ? 0 : 2.3;
      windowBounce.intensity = state.chapter < 2 ? 2.0 : state.chapter === 4 ? .7 : 1.75;
      rim.intensity = state.chapter < 2 ? 1.05 : state.chapter === 4 ? .4 : .9;
      fill.intensity = state.chapter === 4 ? .13 : .12;
      scene.environmentIntensity = state.chapter === 4 ? .075 : .085;
      focusTarget.set(...shot.focus);
      // Bokeh uses camera-space depth, rather than radial camera distance.
      camera.updateMatrixWorld();
      focusInView.copy(focusTarget).applyMatrix4(camera.matrixWorldInverse);
      focus.materialBokeh.uniforms.focus.value = Math.max(camera.near, -focusInView.z);
      // Only the opening gives the far village a stronger lens falloff. The
      // useful solar arm, later takeover and foreground request stay readable.
      focus.materialBokeh.uniforms.aperture.value = state.chapter === 0 ? .00145 : state.chapter === 4 ? .00055 : .00035;
      focus.materialBokeh.uniforms.maxblur.value = state.chapter === 0 ? .0065 : .004;
    }

    function compileVisibleStartup() {
      compiling = true;
      const proxies = new THREE.Group();
      // Three's compile() traverses hidden children too. A temporary flat group
      // limits this one startup compile to the currently visible shot instead
      // of prewarming all later industrial chapters. Proxies borrow resources.
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      scene.updateMatrixWorld();
      scene.traverseVisible(object => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points)) return;
        if (!object.layers.test(camera.layers) || (object.frustumCulled && !frustum.intersectsObject(object))) return;
        proxies.add(object.clone(false));
      });
      // Clearing proxies never disposes their shared geometry or materials.
      const releaseProxies = own(() => proxies.clear());
      const compileStart = performance.now();
      canvas.dataset.shaderCompileAsyncUsed = 'true';
      const previousRenderTarget = renderer.getRenderTarget();
      let pending: Promise<THREE.Object3D>;
      try {
        // Match RenderPass's linear offscreen output shader variants.
        renderer.setRenderTarget(composer.readBuffer);
        pending = renderer.compileAsync(proxies, camera, scene);
      } finally {
        renderer.setRenderTarget(previousRenderTarget);
      }
      void pending.then(() => {
        releaseProxies();
        if (disposed || lost) return;
        // Elapsed async preparation time; this is not a GPU timing query.
        canvas.dataset.shaderCompileAsyncMs = (performance.now() - compileStart).toFixed(1);
        compiling = false;
        startupCompiled = true;
        // update() remains synchronous and may have changed the chapter while
        // preparing. Draw the latest state; only that real frame can call ready.
        try { draw(); } catch { lose(); return; }
        schedule();
      }).catch(() => { releaseProxies(); compiling = false; lose(); });
    }

    function draw() {
      if (disposed || lost || compiling || width <= 0 || height <= 0) return;
      prepareFrame();
      if (!startupCompiled) {
        if (parallelShaderCompileSupported) { compileVisibleStartup(); return; }
        // Without parallel compilation, preserve the existing first-render path.
        startupCompiled = true;
      }
      renderer.info.reset();
      const renderStart = performance.now();
      composer.render();
      const renderSubmissionMs = performance.now() - renderStart;
      canvas.dataset.renderMs = renderSubmissionMs.toFixed(1);
      canvas.dataset.chapter = String(state.chapter);
      canvas.dataset.elapsed = elapsed.toFixed(3);
      canvas.dataset.familyElapsed = (elapsed + familyPerformanceOffset).toFixed(3);
      canvas.dataset.requestElapsed = (state.stopRequested ? Math.max(0, elapsed - requestStartedAt) : 0).toFixed(3);
      canvas.dataset.time = time.toFixed(3);
      canvas.dataset.settle = settle.toFixed(3);
      canvas.dataset.running = String(state.motion);
      canvas.dataset.drawCalls = String(renderer.info.render.calls);
      canvas.dataset.antialias = samples > 0 ? `msaa-${samples}` : 'fxaa';
      canvas.dataset.pixelRatio = renderer.getPixelRatio().toFixed(3);
      if (!drawn) {
        // CPU submission and time to the first submitted frame, not GPU time
        // or a frame-rate measurement. Later draws leave both values intact.
        canvas.dataset.firstRenderMs = renderSubmissionMs.toFixed(1);
        canvas.dataset.readyAfterMs = (performance.now() - initializationStart).toFixed(1);
        drawn = true;
        ready();
      }
    }
    function tick(now: number) {
      frame = 0;
      if (disposed || lost || !state.motion || width <= 0 || height <= 0) { last = 0; return; }
      if (last) { const dt = Math.min(.06, (now - last) / 1000); time += dt; elapsed += dt; settle = Math.min(1, settle + dt / 2.2); }
      last = now;
      try { draw(); } catch { lose(); return; }
      schedule();
    }
    function schedule() { if (!disposed && !lost && startupCompiled && state.motion && width > 0 && height > 0 && !frame) frame = requestAnimationFrame(tick); }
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
      // A modest 1.25× floor also resolves fine facial silhouettes on DPR-1
      // displays. The pixel and MSAA caps keep the live scene's cost finite.
      const ratio = Math.min(Math.max(devicePixelRatio || 1, 1.25), 1.75, Math.sqrt(1_100_000 / (width * height)));
      try {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        composer.setPixelRatio(ratio); composer.setSize(width, height);
        edgeAA?.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio));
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
          previousLens = camera.fov;
          elapsed = 0;
          requestStartedAt = 0;
          // An actual selection while paused shows its complete human pose.
          // Retain this family-only offset on resume; the world/camera clock
          // still starts at zero and no motion toggle can change a face.
          familyPerformanceOffset = next.motion ? 0 : settledFamilyPerformanceTime(next.chapter);
          // A cut to the empty chairs, not a ghostly disappearance of the people.
          settle = next.motion && next.chapter !== 4 ? 0 : 1;
        }
        if (next.stopRequested && !state.stopRequested) requestStartedAt = elapsed;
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
