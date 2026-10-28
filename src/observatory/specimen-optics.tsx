import { useEffect, useRef, useState } from 'react';
import type * as Three from 'three';

type Material = 'gold' | 'teal';
type Props = { places: boolean; colors: boolean; paused: boolean; onReady: (ready: boolean) => void };
const palette = {
  gold: { color: '#e8be78', absorption: '#be7c32' },
  teal: { color: '#9ab5e9', absorption: '#526fa7' },
};

/** Live optical materials. Motion sleeps offscreen, in hidden tabs, and when paused or reduced. */
export function SpecimenOptics({ places, colors, paused, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ places, colors, paused, onReady });
  latest.current = { places, colors, paused, onReady };
  const draw = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState('waiting');
  useEffect(() => { draw.current?.(); }, [places, colors, paused]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let cancelled = false, visible = false, initialized = false;
    let dispose: (() => void) | undefined;
    const initialize = async () => {
      if (initialized || cancelled || !visible || document.hidden) return;
      initialized = true;
      try {
        const THREE = await import('three');
        if (cancelled) return;
        if (!visible || document.hidden) { initialized = false; return; }
        const renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: true, powerPreference: 'low-power' });
        const cleanup: (() => void)[] = [];
        let released = false, frame = 0;
        dispose = () => {
          if (released) return;
          released = true; draw.current = null; cancelAnimationFrame(frame);
          for (const release of cleanup.reverse()) { try { release(); } catch { /* Release independent resources. */ } }
        };
        cleanup.push(() => { renderer.dispose(); renderer.forceContextLoss(); });
        const geometries = new Set<Three.BufferGeometry>(), materials = new Set<Three.Material>();
        cleanup.push(() => { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); });
        const geometry = <T extends Three.BufferGeometry>(value: T) => { geometries.add(value); return value; };
        const material = <T extends Three.Material>(value: T) => { materials.add(value); return value; };
        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-270, 270, 178, -178, 1, 1500);
        camera.position.set(0, 0, 700);
        // Large softboxes create long, continuous reflections on the curved surfaces.
        const room = new THREE.Scene(); room.background = new THREE.Color('#060912');
        const panels: Three.Mesh[] = [];
        for (const [x, y, z, w, h, power] of [[-190, 170, 230, 32, 430, 6], [240, 90, 180, 14, 430, 9], [0, 300, 120, 480, 28, 7], [-60, -230, 260, 260, 28, 4]]) {
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
          panel.position.set(x, y, z); panel.lookAt(0, 0, 0); room.add(panel); panels.push(panel);
        }
        const pmrem = new THREE.PMREMGenerator(renderer);
        let environment: Three.WebGLRenderTarget;
        try { environment = pmrem.fromScene(room, .025, 1, 1000); }
        finally { panels.forEach(panel => { panel.geometry.dispose(); (panel.material as Three.Material).dispose(); }); pmrem.dispose(); }
        cleanup.push(() => environment.dispose());
        scene.environment = environment.texture; scene.environmentIntensity = 1.2;
        const key = new THREE.DirectionalLight('#fff1db', 2.7); key.position.set(-160, 240, 280); scene.add(key);
        const rim = new THREE.DirectionalLight('#d0e1ff', 2.3); rim.position.set(160, 70, -100); scene.add(rim);
        const fill = new THREE.DirectionalLight('#9cbeff', .8); fill.position.set(50, -180, 250); scene.add(fill);

        function starGeometry(rim = false) {
          // A closed, inflated surface with a rounded five-point silhouette, rather than a flat badge.
          const count = 360, rows = 48, depth = 20;
          const corners = Array.from({ length: 10 }, (_, i) => { const a = (i * 36 + 90) * Math.PI / 180, r = i % 2 ? 25 : 57; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
          let boundary = Array.from({ length: count }, (_, i) => {
            const angle = i / count * Math.PI * 2, dx = Math.cos(angle), dy = Math.sin(angle);
            let hit = Infinity;
            for (let j = 0; j < corners.length; j++) {
              const a = corners[j], b = corners[(j + 1) % corners.length], ex = b.x - a.x, ey = b.y - a.y;
              const cross = dx * ey - dy * ex;
              if (Math.abs(cross) < .0001) continue;
              const t = (a.x * ey - a.y * ex) / cross, u = (a.x * dy - a.y * dx) / cross;
              if (t > 0 && u >= 0 && u <= 1) hit = Math.min(hit, t);
            }
            return Number.isFinite(hit) ? hit : 25;
          });
          for (let pass = 0; pass < 4; pass++) boundary = boundary.map((r, i) => (boundary[(i + count - 1) % count] + r * 2 + boundary[(i + 1) % count]) / 4);
          if (rim) {
            const contour = boundary.map((radius, i) => { const angle = i / count * Math.PI * 2; return new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0); });
            return geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(contour, true, 'centripetal'), 720, 4.4, 24, true));
          }
          const vertices: number[] = [], indices: number[] = [];
          for (let row = 0; row <= rows; row++) {
            const phi = row / rows * Math.PI, spread = Math.sin(phi);
            for (let i = 0; i <= count; i++) {
              const angle = i / count * Math.PI * 2, radius = boundary[i % count] * spread;
              vertices.push(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.cos(phi) * depth);
              if (row < rows && i < count) { const a = row * (count + 1) + i, b = a + count + 1; indices.push(a, b, a + 1, b, b + 1, a + 1); }
            }
          }
          const value = new THREE.BufferGeometry(); value.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); value.setIndex(indices); value.computeVertexNormals();
          return geometry(value);
        }
        function createSpecimen(shape: 'star' | 'circle') {
          const group = new THREE.Group();
          const surface = material(new THREE.MeshPhysicalMaterial({
            color: '#ffffff', metalness: .66, roughness: .14, transmission: .16,
            thickness: 28, ior: 1.5, attenuationDistance: 75, clearcoat: 1,
            clearcoatRoughness: .05, envMapIntensity: 1.6, iridescence: .12,
            iridescenceIOR: 1.3, iridescenceThicknessRange: [160, 280],
          }));
          const mesh = new THREE.Mesh(shape === 'star' ? starGeometry(true) : geometry(new THREE.SphereGeometry(49, 96, 64)), surface);
          const inset = shape === 'star' ? material(new THREE.MeshPhysicalMaterial({ color: '#fff9ef', metalness: .1, roughness: .025, transparent: true, opacity: .17, transmission: .4, thickness: 7, ior: 1.3, attenuationDistance: 500, attenuationColor: '#d6b681', clearcoat: .5, iridescence: .12, iridescenceThicknessRange: [180, 360], envMapIntensity: .3 })) : null;
          if (inset) {
            const glass = new THREE.Mesh(starGeometry(), inset); glass.scale.set(.88, .88, .36); glass.position.z = 1; group.add(glass);
          }
          if (shape === 'circle') {
            mesh.scale.z = .7;
            const positions: number[] = [], indices: number[] = [];
            for (let row = 0; row <= 48; row++) {
              const t = row / 48 * 2 - 1, angle = t * 1.8;
              for (let col = 0; col <= 6; col++) {
                const across = (col / 6 * 2 - 1) * 12 * (1 - Math.pow(t, 4) * .55);
                positions.push(Math.sin(t * 2) * 8 + Math.cos(angle) * across, t * 37, Math.sin(angle) * across);
                if (row < 48 && col < 6) { const a = row * 7 + col, b = a + 7; indices.push(a, b, a + 1, b, b + 1, a + 1); }
              }
            }
            const film = geometry(new THREE.BufferGeometry()); film.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); film.setIndex(indices); film.computeVertexNormals();
            const silk = new THREE.Mesh(film, material(new THREE.MeshPhysicalMaterial({ color: '#d2dbec', metalness: .9, roughness: .13, iridescence: .9, iridescenceIOR: 1.4, side: THREE.DoubleSide, envMapIntensity: 1.3 })));
            silk.rotation.z = -.5; group.add(silk);
          }
          group.add(mesh); group.scale.setScalar(1.1); scene.add(group);
          return { group, surface, color: new THREE.Color(), setMaterial(name: Material) { const p = palette[name]; this.color.set(p.color); surface.attenuationColor.set(p.absorption); surface.metalness = shape === 'star' ? .92 : .025; surface.transmission = shape === 'star' ? 0 : .94; surface.roughness = shape === 'star' && name === 'gold' ? .11 : .035;
            if (inset) { inset.color.set(name === 'gold' ? '#fff9ef' : '#f1f6ff'); inset.attenuationColor.set(p.absorption); }
            if (shape === 'circle') this.color.set(name === 'gold' ? '#efd5a0' : '#ccdeff'); } };
        }
        const star = createSpecimen('star'), circle = createSpecimen('circle');
        star.group.rotation.set(-.13, -.28, -.08); circle.group.rotation.set(.08, .2, 0);
        star.group.position.set(-108, 67, 0); circle.group.position.set(108, 67, 0);
        star.setMaterial(latest.current.colors ? 'teal' : 'gold'); circle.setMaterial(latest.current.colors ? 'gold' : 'teal');
        star.surface.color.copy(star.color); circle.surface.color.copy(circle.color);
        let width = 0, height = 0, pixelRatio = 0, start = 0;
        let elapsed = 0, previousTime = 0, lastPaint = 0, ready = false;
        let previousPlaces = latest.current.places, previousColors = latest.current.colors;
        let fromStar = -108, fromCircle = 108, toStar = -108, toCircle = 108;
        if (previousPlaces) { fromStar = toStar = 108; fromCircle = toCircle = -108; }
        const fromGold = star.color.clone(), fromTeal = circle.color.clone();
        const properties = (surface: Three.MeshPhysicalMaterial) => ({ metalness: surface.metalness, transmission: surface.transmission, roughness: surface.roughness });
        const fromStarSurface = properties(star.surface), fromCircleSurface = properties(circle.surface);
        const toStarSurface = properties(star.surface), toCircleSurface = properties(circle.surface);
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        const paint = (now = performance.now()) => {
          frame = 0;
          const motion = document.hidden ? 'hidden' : !visible ? 'offscreen' : latest.current.paused ? 'paused' : reduced.matches ? 'reduced' : 'active';
          element.dataset.motionState = motion;
          if (cancelled || !visible || document.hidden || renderer.getContext().isContextLost()) { previousTime = 0; return; }
          const moving = motion === 'active';
          if (moving && previousTime) elapsed += Math.min(now - previousTime, 64);
          previousTime = moving ? now : 0;
          // Thirty optical frames a second are enough for this quiet material study.
          // The drawing buffer stays at device resolution; no blurred bitmap upscaling.
          if (moving && now - lastPaint < 1000 / 30) { frame = requestAnimationFrame(paint); return; }
          lastPaint = now;
          const bounds = element.getBoundingClientRect();
          if (!bounds.width || !bounds.height) return;
          const nextWidth = Math.round(bounds.width), nextHeight = Math.round(bounds.height);
          const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
          if (width !== nextWidth || height !== nextHeight || pixelRatio !== nextRatio) {
            width = nextWidth; height = nextHeight; pixelRatio = nextRatio;
            renderer.setPixelRatio(pixelRatio); renderer.setSize(width, height, false);
          }
          const progress = !moving ? 1 : Math.min(1, (now - start) / 850);
          const eased = 1 - Math.pow(1 - progress, 4), arch = Math.sin(progress * Math.PI);
          const t = elapsed / 1000;
          star.group.position.set(THREE.MathUtils.lerp(fromStar, toStar, eased) + Math.sin(t * .38) * 1.8, 67 + arch * 27 + Math.sin(t * .57) * 3, 0);
          circle.group.position.set(THREE.MathUtils.lerp(fromCircle, toCircle, eased) + Math.sin(t * .32 + 1) * 1.4, 67 - arch * 22 + Math.sin(t * .47 + 1.8) * 3, 0);
          star.group.rotation.set(-.13 + Math.sin(t * .31) * .07, -.28 + arch * .45 + Math.sin(t * .42) * .12, -.08 + Math.sin(t * .29) * .035);
          circle.group.rotation.set(.08 + Math.sin(t * .37) * .09, .2 - arch * .4 + Math.sin(t * .39) * .2, Math.sin(t * .28) * .07);
          // A slowly travelling softbox changes the reflections and refracted inner film.
          scene.environmentRotation.set(Math.sin(t * .17) * .035, Math.sin(t * .23) * .16, 0);
          key.position.x = -160 + Math.sin(t * .26) * 35;
          star.surface.color.lerpColors(fromGold, star.color, eased); circle.surface.color.lerpColors(fromTeal, circle.color, eased);
          for (const property of ['metalness', 'transmission', 'roughness'] as const) {
            star.surface[property] = THREE.MathUtils.lerp(fromStarSurface[property], toStarSurface[property], eased);
            circle.surface[property] = THREE.MathUtils.lerp(fromCircleSurface[property], toCircleSurface[property], eased);
          }
          renderer.render(scene, camera);
          if (!ready && renderer.info.render.calls > 0) { ready = true; setStatus('ready'); latest.current.onReady(true); }
          if (moving) frame = requestAnimationFrame(paint);
        };
        const render = () => {
          const current = latest.current;
          if (previousPlaces !== current.places || previousColors !== current.colors) {
            fromStar = star.group.position.x; fromCircle = circle.group.position.x;
            toStar = current.places ? 108 : -108; toCircle = -toStar;
            fromGold.copy(star.surface.color); fromTeal.copy(circle.surface.color);
            Object.assign(fromStarSurface, properties(star.surface)); Object.assign(fromCircleSurface, properties(circle.surface));
            star.setMaterial(current.colors ? 'teal' : 'gold'); circle.setMaterial(current.colors ? 'gold' : 'teal');
            Object.assign(toStarSurface, properties(star.surface)); Object.assign(toCircleSurface, properties(circle.surface));
            previousPlaces = current.places; previousColors = current.colors; start = performance.now();
          }
          cancelAnimationFrame(frame); lastPaint = 0; paint();
        };
        draw.current = render;
        const resize = new ResizeObserver(render); resize.observe(element); cleanup.push(() => resize.disconnect());
        const lost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); ready = false; element.dataset.motionState = 'unavailable'; setStatus('unavailable'); latest.current.onReady(false); };
        const restored = () => { start = 0; render(); };
        const motionChange = () => { start = 0; render(); };
        element.addEventListener('webglcontextlost', lost); element.addEventListener('webglcontextrestored', restored);
        reduced.addEventListener('change', motionChange);
        cleanup.push(() => { element.removeEventListener('webglcontextlost', lost); element.removeEventListener('webglcontextrestored', restored); reduced.removeEventListener('change', motionChange); });
        render();
      } catch {
        dispose?.(); dispose = undefined;
        if (!cancelled) { setStatus('unavailable'); latest.current.onReady(false); }
      }
    };
    const resume = () => { if (visible && !document.hidden) void initialize(); draw.current?.(); };
    document.addEventListener('visibilitychange', resume);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) void initialize(); draw.current?.(); });
    if (observer) observer.observe(element); else { visible = true; void initialize(); }
    return () => { cancelled = true; observer?.disconnect(); document.removeEventListener('visibilitychange', resume); draw.current = null; dispose?.(); };
  }, []);
  return <canvas ref={canvas} className="specimen-optics" aria-hidden="true" data-optics-state={status}/>;
}
