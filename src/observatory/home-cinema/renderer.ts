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
import { createHomeResourceClock } from './world-resource-clock.ts';
import { cinemaEase, homeManufactureReveal, homeResourceReveal, homeShot } from './camera.ts';
import { createHomeTabletLight, homeLightingCue } from './lighting.ts';
import { advanceChapterElapsed, chapterEntrySettle, createRenderedChapterCompletion, renderedFrameDelta, type ChapterCompletion } from '../human-future-tour-clock.ts';

export type CinemaState = { chapter: number; motion: boolean; stopRequested: boolean; revision?: number; tour?: boolean };
export type HomeCinema = { update: (state: CinemaState) => void; dispose: () => void };

/** This renderer has its own clock; no musical player, audio, network or learner state. */
export function createHomeCinema(canvas: HTMLCanvasElement, failed: () => void, ready: () => void = () => {}, completed: (scene: ChapterCompletion) => boolean = () => true): HomeCinema {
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
    renderer.toneMappingExposure = 1.02;
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    own(() => disposeScene(scene));
    scene.background = new THREE.Color('#9cb3c5');
    scene.fog = new THREE.FogExp2('#819aad', .012);
    const camera = new THREE.PerspectiveCamera(38, 680 / 410, .1, 100);
    const family = createHomeFamily();
    scene.add(family.group);
    const world = createHomeWorld();
    const resourceClock = createHomeResourceClock();
    scene.add(world.group);
    const environment = new RoomEnvironment();
    const releaseEnvironment = own(() => environment.dispose());
    const pmrem = new THREE.PMREMGenerator(renderer);
    const releasePMREM = own(() => pmrem.dispose());
    const env = pmrem.fromScene(environment, .06);
    own(() => env.dispose());
    scene.environment = env.texture;
    scene.environmentIntensity = .045;
    releaseEnvironment();
    releasePMREM();

    // A close breakfast source gives each head a warm cheek and a quieter
    // shadow cheek. Its lower, forward placement still reaches the turned
    // mouth and jaw; the broad surface feathers that turn through the embrace.
    // The room's returns stay below that key rather than relighting the same
    // planes from the front and flattening the face into its base skin color.
    // LTC tables belong to Three's shared light library, not to this scene.
    if (!('LTC_FLOAT_1' in THREE.UniformsLib)) RectAreaLightUniformsLib.init();
    const fill = new THREE.HemisphereLight('#9bb6de', '#493d48', .045);
    const key = new THREE.RectAreaLight('#ffe0c4', 12.6, 1.9, 2.05);
    key.position.set(-2.2, 2.50, 2.15);
    key.lookAt(-.1, 1.9, .3);
    const windowBounce = new THREE.RectAreaLight('#9cb8e2', 1.35, 3.8, 1.75);
    windowBounce.position.set(.9, 3.05, -2.8);
    windowBounce.lookAt(0, 2.0, .3);
    // One retained shadow map, with a close room-sized frustum. PCF's disk
    // radius gives a soft penumbra; lower normal bias keeps fingers, noses and
    // cups attached to their receivers instead of floating off their shadows.
    const sun = new THREE.DirectionalLight('#ffdfc0', .20);
    own(() => sun.shadow.dispose());
    // A low breakfast-sun angle lets the nose shadow end on the cheek rather
    // than crossing the whole mouth. The softer area key lifts that terminator.
    sun.position.set(-4.0, 4.1, 3.8);
    sun.target.position.set(0, 1.4, .45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -4.8; sun.shadow.camera.right = 4.8;
    sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -2.8;
    sun.shadow.camera.near = .5; sun.shadow.camera.far = 25;
    sun.shadow.bias = -.0001;
    sun.shadow.normalBias = .004;
    sun.shadow.radius = 9;
    // The visible bulb motivates the pool, while the area key supplies most
    // of its illumination instead of a small, hard highlight on the hair.
    const practical = new THREE.PointLight('#ffd9b6', .5, 5, 2);
    practical.position.set(-.9, 3.43, .9);
    const rim = new THREE.DirectionalLight('#abc8ed', .85);
    rim.position.set(2.8, 3.6, -2.1);
    // The parent's face turns away from the warm source to receive the child.
    // A smaller warm return reaches that opposing cheek, mouth and jaw.
    // Keep the one-sided emitter outside both heads' full acting envelope.
    // A plane through the child clips LTC lighting to zero along a hard line;
    // The farther forward source also limits the child's near-field hotspot;
    // its broader surface feathers the return across both curved heads.
    const portraitReturn = new THREE.RectAreaLight('#ffe4d1', 22.5, 1.2, 1.5);
    portraitReturn.position.set(1.05, 2.05, 3);
    portraitReturn.lookAt(-.56, 1.98, .526);
    const tabletSource = createHomeTabletLight(family.group);
    scene.add(fill, key, windowBounce, portraitReturn, sun, sun.target, practical, rim, tabletSource.light);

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
    const focus = new BokehPass(scene, camera, { focus: 4.5, aperture: .0021, maxblur: .009 });
    own(() => focus.dispose());
    // Bokeh already owns and renders a packed depth texture. Reuse that public
    // shader uniform for short-range contact shading in this existing pass:
    // no second geometry draw, normal buffer, render target or pass lifetime.
    const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null },
        tSceneDepth: { value: null },
        inverseProjection: { value: new THREE.Matrix4() },
        worldFromView: { value: new THREE.Matrix4() },
        projectionScale: { value: new THREE.Vector2() },
        depthTexel: { value: new THREE.Vector2(1, 1) },
        nearClip: { value: camera.near }, farClip: { value: camera.far },
        exteriorSeparation: { value: .72 },
        workshopFocus: { value: 0 },
        contactRadius: { value: .085 }, contactStrength: { value: 1.7 } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse, tSceneDepth; varying vec2 vUv;
        uniform mat4 inverseProjection, worldFromView;
        uniform vec2 projectionScale, depthTexel;
        uniform float nearClip, farClip, contactRadius, contactStrength, exteriorSeparation, workshopFocus;
        #include <packing>
        float depthAt(vec2 uv){return unpackRGBAToDepth(texture2D(tSceneDepth,uv));}
        vec3 viewAt(vec2 uv,float depth){
          vec4 p=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
          return p.xyz/p.w;
        }
        float contact(float depth,float viewDepth,vec3 p){
          // The clear sky has no surface, and distant factory rails should
          // never gain a dark outline from this intimate, room-sized effect.
          if(depth>=.99999)return 1.;
          if(viewDepth>7.5)return 1.;
          // Taper out before the distant-depth early exit so a camera move
          // cannot draw an AO boundary across a continuous room surface.
          float contactFade=1.-smoothstep(6.5,7.5,viewDepth);
          vec2 leftUv=max(vUv-vec2(depthTexel.x,0.),vec2(0.));
          vec2 rightUv=min(vUv+vec2(depthTexel.x,0.),vec2(1.));
          vec2 downUv=max(vUv-vec2(0.,depthTexel.y),vec2(0.));
          vec2 upUv=min(vUv+vec2(0.,depthTexel.y),vec2(1.));
          vec3 left=p-viewAt(leftUv,depthAt(leftUv)), right=viewAt(rightUv,depthAt(rightUv))-p;
          vec3 down=p-viewAt(downUv,depthAt(downUv)), up=viewAt(upUv,depthAt(upUv))-p;
          // Choose the continuous side of a depth edge. Skip thin silhouettes
          // with no reliable tangent rather than turning them into AO halos.
          vec3 dx=abs(left.z)<abs(right.z)?left:right;
          vec3 dy=abs(down.z)<abs(up.z)?down:up;
          if(max(length(dx),length(dy))>.075)return 1.;
          vec3 crossed=cross(dx,dy);
          if(dot(crossed,crossed)<1.e-14)return 1.;
          vec3 normal=normalize(crossed);
          if(dot(normal,-p)<0.)normal=-normal;
          vec2 uvRadius=projectionScale*contactRadius/max(viewDepth,.1);
          float obstruction=0.;
          // Twelve directions at two distances, fixed in space: no temporal
          // noise, history buffer or motion-dependent shimmer while paused.
          for(int i=0;i<12;i++){
            float angle=float(i)*2.39996323;
            float reach=(i<6?.38:.86);
            vec2 sampleUv=vUv+vec2(cos(angle),sin(angle))*uvRadius*reach;
            if(any(lessThan(sampleUv,vec2(0.)))||any(greaterThan(sampleUv,vec2(1.))))continue;
            float sampleDepth=depthAt(sampleUv);
            if(sampleDepth>=.99999)continue;
            vec3 delta=viewAt(sampleUv,sampleDepth)-p;
            float distance=length(delta);
            // A 3 mm bias and an 8.5 cm bound keep this in the lip/nostril and
            // object-contact scale, below a broad nose-to-jaw shadow patch.
            float horizon=max(dot(normal,delta)-.003,0.)/max(distance,.001);
            obstruction+=horizon*(1.-smoothstep(.025,contactRadius,distance));
          }
          return 1.-min(.34,obstruction*(contactStrength/12.))*contactFade;
        }
        void main(){vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 p=(vUv-.5)*vec2(1.,.8);
        float depth=depthAt(vUv);
        float viewDepth=-perspectiveDepthToViewZ(depth,nearClip,farClip);
        vec3 surface=viewAt(vUv,depth);
        c*=contact(depth,viewDepth,surface);
        // The open window separates two light environments. Reconstruct its
        // real world depth so the cooler air belongs behind the sill through
        // every camera move, never to a cheek, the tablet or a foreground hand.
        // Compress around a cool midtone instead of simply darkening: bright
        // rails recede and their black recesses open up, retaining the working
        // silhouette without its contrast cutting across the family's embrace.
        vec3 worldPosition=(worldFromView*vec4(surface,1.)).xyz;
        float worldZ=worldPosition.z;
        float exterior=smoothstep(3.05,3.85,-worldZ);
        float outsideLuminance=dot(c,vec3(.2126,.7152,.0722));
        vec3 exteriorAir=mix(vec3(outsideLuminance),c,.52)*vec3(.83,.94,1.04);
        exteriorAir=exteriorAir*.46+vec3(.022,.032,.046);
        c=mix(c,exteriorAir,exterior*exteriorSeparation);
        // A close working plane and a quiet receiver behind it. This is tied
        // to real exterior depth, not a screen vignette over the mechanism:
        // tool, fins, bore and outgoing product retain their local highlights.
        float workshopBackdrop=smoothstep(4.30,4.85,-worldZ);
        c*=1.-workshopFocus*workshopBackdrop*.38;
        // The back wall and sill form one quiet room mass behind the heads.
        // This belongs to actual room depth, so neither a moving face nor a
        // raised hand can drift into a screen-space spotlight or dark band.
        float backRoom=smoothstep(.8,2.5,-worldZ)*(1.-exterior);
        c*=mix(vec3(1.),vec3(.73,.78,.86),backRoom);
        // A gentle blue shadow bias removes the olive cast from ambient
        // light; warm highlights still come from the actual table lights.
        float luminance=dot(c,vec3(.2126,.7152,.0722));
        float shadow=1.-smoothstep(.035,.5,luminance);
        c*=mix(vec3(1.),vec3(.88,.95,1.14),shadow*.7);
        float edge=smoothstep(.22,.7,length(p)); c*=1.-edge*.22;
        gl_FragColor=vec4(c,1.);}`,
    });
    // Assign after ShaderPass clones its uniforms: render-target textures must
    // remain borrowed, and UniformsUtils intentionally will not clone them.
    grade.uniforms.tSceneDepth.value = focus.materialBokeh.uniforms.tDepth.value;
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
    const completeFrame = createRenderedChapterCompletion();
    let familyPerformanceOffset = 0;
    let currentResourceElapsed = 0;
    let returningFromResourceInsert = false;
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
      // Paused chapter selections show the camera and acting at the same
      // authored moment; retaining this offset prevents a replayed approach.
      const requestElapsed = state.stopRequested ? Math.max(0, elapsed - requestStartedAt) : 0;
      const shot = homeShot(state.chapter, elapsed + familyPerformanceOffset, {
        stopRequested: state.stopRequested, requestElapsed, scriptedRequest: state.tour === true,
      });
      desiredEye.set(...shot.eye); desiredTarget.set(...shot.target);
      // The resource event begins with an authored cut above the sill. The
      // world's own assembly clock still starts at zero; a chapter blend must
      // not spend the event travelling up from the previous table portrait.
      const cameraSettle = state.chapter === 2 || returningFromResourceInsert ? 1 : cinemaEase(settle);
      currentEye.lerpVectors(previousEye, desiredEye, cameraSettle);
      target.lerpVectors(previousTarget, desiredTarget, cameraSettle);
      camera.position.copy(currentEye);
      camera.lookAt(target);
      camera.fov = THREE.MathUtils.lerp(previousLens, shot.lens, cameraSettle);
      camera.updateProjectionMatrix();
      grade.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
      grade.uniforms.projectionScale.value.set(camera.projectionMatrix.elements[0] * .5, camera.projectionMatrix.elements[5] * .5);
      grade.uniforms.nearClip.value = camera.near; grade.uniforms.farClip.value = camera.far;
      // The family shares this clock and visibility lifecycle. A late request
      // gets its own elapsed offset without another timer or animation loop.
      const pose = { chapter: state.chapter, time, elapsed, settle, motion: state.motion,
        requestElapsed,
        stopRequested: state.stopRequested };
      family.update({ ...pose, elapsed: elapsed + familyPerformanceOffset });
      currentResourceElapsed = resourceClock.sample({ chapter: state.chapter, worldTime: time, authoredElapsed: elapsed + familyPerformanceOffset });
      world.update({ ...pose, resourceElapsed: currentResourceElapsed });
      // Lighting follows the same retained authored time as faces/camera.
      // A paused chapter selection therefore shows its held light immediately.
      const lighting = homeLightingCue({ chapter: state.chapter, elapsed: elapsed + familyPerformanceOffset });
      tabletSource.update(lighting);
      const daylight = [.20, .30, .17, .14, .09][state.chapter];
      const resourceReveal = homeResourceReveal(state.chapter, elapsed + familyPerformanceOffset);
      const manufactureReveal = homeManufactureReveal(state.chapter, elapsed + familyPerformanceOffset, { stopRequested: state.stopRequested, requestElapsed, scriptedRequest: state.tour === true });
      grade.uniforms.workshopFocus.value = manufactureReveal;
      sun.intensity = THREE.MathUtils.lerp(daylight, .72, resourceReveal);
      if (manufactureReveal) sun.intensity = .92;
      // Reuse the one existing shadow map for the shot's actual subject. The
      // close breakfast frustum excludes the river intake entirely.
      sun.position.set(resourceReveal ? -4 : -4.0, resourceReveal ? 9 : 4.1, resourceReveal ? -3 : 3.8);
      sun.target.position.set(resourceReveal ? 1.4 : 0, resourceReveal ? .1 : 1.4, resourceReveal ? -8 : .45);
      sun.shadow.camera.left = resourceReveal ? -8 : -4.8; sun.shadow.camera.right = resourceReveal ? 8 : 4.8;
      sun.shadow.camera.top = resourceReveal ? 8 : 5; sun.shadow.camera.bottom = resourceReveal ? -4 : -2.8;
      sun.shadow.camera.far = resourceReveal ? 30 : 25;
      sun.shadow.camera.updateProjectionMatrix();
      if (manufactureReveal) {
        // The exterior operation receives the existing single shadow source.
        // Its die, casting and carriage share one close working light volume;
        // no new pass, light lifetime, texture or independent timer is added.
        sun.position.set(-3.0, 7.4, -.8); sun.target.position.set(1.2, 2.9, -4.1);
        sun.shadow.camera.left = -4; sun.shadow.camera.right = 4;
        sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -3;
        sun.shadow.camera.far = 22; sun.shadow.camera.updateProjectionMatrix();
      }
      portraitReturn.intensity = lighting.portraitReturn;
      portraitReturn.color.set(state.chapter === 4 ? '#bbcce1' : '#ffe4d1');
      // When the places are empty the same source becomes the pendant's
      // small remaining pool. The drawing retains warmth while the chairs
      // and exterior recede into the cool window light; no extra light/pass.
      const empty = state.chapter === 4;
      portraitReturn.position.set(empty ? -.25 : 1.05, empty ? 1.24 : 2.05, empty ? 1.6 : 3);
      portraitReturn.width = empty ? 2.4 : 1.2; portraitReturn.height = empty ? 1.4 : 1.5;
      portraitReturn.lookAt(empty ? -.25 : -.56, empty ? 1.9 : 1.98, empty ? .35 : .526);
      grade.uniforms.contactRadius.value = empty ? .14 : .085;
      key.position.set(empty ? .26 : -2.2, empty ? 1.85 : 2.50, empty ? 1.63 : 2.15);
      // As the cool intrusion arrives, retain the warm cheek/drawing source
      // but narrow its spread. The cups and wide table stop sharing the same
      // broad foreground light; the familiar family drawing retains its warmth.
      key.width = empty ? .65 : THREE.MathUtils.lerp(1.9, 1.7, lighting.intrusion);
      key.height = empty ? .45 : THREE.MathUtils.lerp(2.05, 1.9, lighting.intrusion);
      key.lookAt(empty ? .3 : -.1, empty ? 1.2 : 1.9, empty ? 1.65 : .3);
      key.intensity = empty ? 1 : THREE.MathUtils.lerp(12.6, 13.6, lighting.intrusion);
      key.color.set(empty ? '#f5d7b3' : '#ffe0c4');
      practical.intensity = state.chapter === 4 ? 0 : .5;
      windowBounce.intensity = state.chapter < 2 ? 1.35 : state.chapter === 4 ? .65 : 1.1;
      // The same broad window source becomes a grazing workshop reflection
      // in the macro. Its long, cool highlight describes the circular bore,
      // the silver fin edges and the tool's bevel against recessed blue cast
      // metal. Restoring every property keeps a seek back to faces unchanged.
      windowBounce.position.set(manufactureReveal ? 3.3 : .9, manufactureReveal ? 4.6 : 3.05, manufactureReveal ? -2.0 : -2.8);
      windowBounce.lookAt(manufactureReveal ? 1.2 : 0, manufactureReveal ? 2.9 : 2.0, manufactureReveal ? -4.1 : .3);
      windowBounce.width = manufactureReveal ? .95 : 3.8; windowBounce.height = manufactureReveal ? 2.15 : 1.75;
      windowBounce.color.set(manufactureReveal ? '#d6e9ee' : '#9cb8e2');
      if (manufactureReveal) windowBounce.intensity = 8.2;
      rim.intensity = state.chapter < 2 ? .85 : state.chapter === 4 ? .36 : .72;
      scene.environmentIntensity = state.chapter === 4 ? .075 : .045;
      if (manufactureReveal) scene.environmentIntensity = .12;
      grade.uniforms.exteriorSeparation.value = THREE.MathUtils.lerp(state.chapter < 2 ? .72 : 1, .16, resourceReveal);
      if (manufactureReveal) grade.uniforms.exteriorSeparation.value = .08;
      focusTarget.set(...shot.focus);
      // Bokeh uses camera-space depth, rather than radial camera distance.
      camera.updateMatrixWorld();
      grade.uniforms.worldFromView.value.copy(camera.matrixWorld);
      focusInView.copy(focusTarget).applyMatrix4(camera.matrixWorldInverse);
      focus.materialBokeh.uniforms.focus.value = Math.max(camera.near, -focusInView.z);
      // The useful arm keeps its establishing clarity. Once attention comes
      // inside, a restrained falloff takes the dense rails behind the faces
      // out of the same sharpness plane while fingers and glass stay readable.
      // Let the exterior soften only once attention has returned to the people.
      // Reuse the authored clock/focus solution so a paused seek and a late
      // stop request keep the same rack, including the hand's contact beat.
      const intimacy = state.chapter === 2
        ? cinemaEase((elapsed + familyPerformanceOffset - 1.40) / 1.25)
        : state.chapter === 3 ? cinemaEase((shot.focus[1] - 1.37) / .47) : 0;
      focus.materialBokeh.uniforms.aperture.value = state.chapter === 0 ? .0021 : state.chapter === 4 || state.chapter === 1 ? .00055 : THREE.MathUtils.lerp(.0019, .0032, intimacy);
      focus.materialBokeh.uniforms.aperture.value *= THREE.MathUtils.lerp(1, .08, resourceReveal);
      focus.materialBokeh.uniforms.maxblur.value = state.chapter === 0 ? .009 : state.chapter === 2 || state.chapter === 3 ? THREE.MathUtils.lerp(.008, .016, intimacy) : .004;
      if (manufactureReveal) {
        // The tool, receiving lower carriage and departing product all need
        // to describe this operation; the preceding portrait keeps its rack.
        focus.materialBokeh.uniforms.aperture.value = .00012;
        focus.materialBokeh.uniforms.maxblur.value = .0025;
      }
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
      canvas.dataset.revision = String(state.revision ?? 0);
      canvas.dataset.tour = String(state.tour === true);
      canvas.dataset.elapsed = elapsed.toFixed(3);
      canvas.dataset.familyElapsed = (elapsed + familyPerformanceOffset).toFixed(3);
      canvas.dataset.cameraElapsed = (elapsed + familyPerformanceOffset).toFixed(3);
      canvas.dataset.resourceElapsed = currentResourceElapsed.toFixed(3);
      canvas.dataset.requestElapsed = (state.stopRequested ? Math.max(0, elapsed - requestStartedAt) : 0).toFixed(3);
      canvas.dataset.manufactureInsert = String(homeManufactureReveal(state.chapter, elapsed + familyPerformanceOffset, { stopRequested: state.stopRequested, requestElapsed: state.stopRequested ? Math.max(0, elapsed - requestStartedAt) : 0, scriptedRequest: state.tour === true }) === 1);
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
      // A submitted authored endpoint, rather than a wall-clock timeout,
      // advances the WebGL tour. The receiver also guards chapter/revision.
      completeFrame({ chapter: state.chapter, revision: state.revision ?? 0 }, elapsed, state.motion && state.tour === true, completed);
    }
    function tick(now: number) {
      frame = 0;
      if (disposed || lost || !state.motion || width <= 0 || height <= 0) { last = 0; return; }
      const dt = renderedFrameDelta(last, now);
      time += dt;
      elapsed = advanceChapterElapsed(state.chapter, elapsed, dt, state.tour === true);
      settle = Math.min(1, settle + dt / 2.2);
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
        grade.uniforms.depthTexel.value.set(1 / Math.max(1, Math.floor(composer.readBuffer.width)), 1 / Math.max(1, Math.floor(composer.readBuffer.height)));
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
        const changed = next.chapter !== state.chapter || (next.revision ?? 0) !== (state.revision ?? 0);
        if (changed) {
          // Return from the held exterior insert directly to the existing
          // hand/glass composition before its contact clock starts. Other
          // chapter transitions retain their established interpolation.
          returningFromResourceInsert = state.chapter === 2 && next.chapter === 3;
          previousEye.copy(camera.position); previousTarget.copy(target);
          previousLens = camera.fov;
          elapsed = 0;
          requestStartedAt = 0;
          // An actual selection while paused shows its complete human pose.
          // Retain this family-and-camera offset on resume. The world clock
          // still starts at zero and no motion toggle changes the composition.
          // A hidden/reduced-motion replay still starts the full tour at zero.
          // Only a manual still selection receives the canonical pose offset.
          familyPerformanceOffset = next.motion || next.tour ? 0 : settledFamilyPerformanceTime(next.chapter);
          resourceClock.select({ chapter: next.chapter, worldTime: time, authoredElapsed: familyPerformanceOffset,
            continueFromResource: state.chapter === 2 && next.chapter === 3 && (next.stopRequested || next.tour === true) });
          // Cut to the opening/replay, to absence and back from absence. The
          // empty-room or close tablet camera cannot frame a reset family.
          settle = chapterEntrySettle(next.chapter, next.motion, state.chapter);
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
