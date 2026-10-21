import { useEffect, useRef, useState } from 'react';
import type * as Three from 'three';

type Material = 'gold' | 'teal';
type Props = { places: boolean; colors: boolean; onReady: (ready: boolean) => void };
const palette = {
  gold: { color: '#e6bd6c', pale: '#fff0c7', absorption: '#a65f0e' },
  teal: { color: '#1eaaa9', pale: '#d2fff9', absorption: '#116c7b' },
};

/** Decorative, demand-rendered optics. The sibling SVG remains the semantic and no-WebGL scene. */
export function SpecimenOptics({ places, colors, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ places, colors, onReady });
  latest.current = { places, colors, onReady };
  const draw = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState('waiting');
  useEffect(() => { draw.current?.(); }, [places, colors]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let cancelled = false, visible = false, initialized = false;
    let dispose: (() => void) | undefined;
    const initialize = async () => {
      if (initialized || cancelled || !visible || document.hidden) return;
      initialized = true;
      try {
        // Import only after the specimen enters view; no Three code blocks the entrance.
        const THREE = await import('three');
        if (cancelled) return;
        if (!visible || document.hidden) { initialized=false; return; }
        const renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: true, powerPreference: 'low-power' });
        const cleanup: (() => void)[] = []; let released = false;
        dispose = () => { if(released)return;released=true;draw.current=null;for(const release of cleanup.reverse()){try{release();}catch{/* Continue releasing independent resources. */}} };
        cleanup.push(()=>{renderer.dispose();renderer.forceContextLoss();});
        const geometries = new Set<Three.BufferGeometry>(), materials = new Set<Three.Material>();
        cleanup.push(()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());});
        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-270, 270, 172.5, -172.5, 1, 1500);
        camera.position.set(0, 0, 700);
        const room = new THREE.Scene(); room.background = new THREE.Color('#03070e');
        const panels: Three.Mesh[] = [];
        for(const [x,y,z,w,h,power] of [[-180,180,300,180,390,7],[250,90,240,55,440,8],[0,300,110,470,65,5],[-140,-170,220,65,280,4]]) {
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(power,power,power),side:THREE.DoubleSide}));
          panel.position.set(x,y,z);panel.lookAt(0,0,0);room.add(panel);panels.push(panel);
        }
        const pmrem = new THREE.PMREMGenerator(renderer);
        let environment: Three.WebGLRenderTarget;
        try { environment = pmrem.fromScene(room, .04, 1, 1000); }
        finally { panels.forEach(panel=>{panel.geometry.dispose();(panel.material as Three.Material).dispose();});pmrem.dispose(); }
        cleanup.push(()=>environment.dispose());
        scene.environment = environment.texture;
        scene.environmentIntensity = 1;
        const key = new THREE.DirectionalLight('#fff3d6', 3); key.position.set(-160, 220, 280); scene.add(key);
        const rim = new THREE.DirectionalLight('#a9f4ff', 2); rim.position.set(160, 50, -80); scene.add(rim);
        const fill = new THREE.DirectionalLight('#afcfff', .5); fill.position.set(50, -110, 250); scene.add(fill);
        const geometry = <T extends Three.BufferGeometry>(value: T) => { geometries.add(value); return value; };
        const material = <T extends Three.Material>(value: T) => { materials.add(value); return value; };
        function createSpecimen(shape: 'star' | 'circle') {
          const group = new THREE.Group();
          const glass = material(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: shape==='star'?.17:.065, metalness: shape==='star'?.92:.04, transmission: shape==='star'?0:.88, thickness: 12, ior: 1.46, attenuationDistance: 70, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1.5, dispersion: .35 }));
          const inner = material(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .15, metalness: shape==='star'?.82:.08, transmission: shape==='star'?0:.88, thickness: 4, transparent: true, opacity: 1, clearcoat: 1, envMapIntensity: 1.8 }));
          const luminous = material(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .13, roughness: .24, metalness: .65 }));
          if (shape === 'star') {
            const points=Array.from({length:10},(_,i)=>{const angle=(i*36+90)*Math.PI/180,r=i%2?23:53;return new THREE.Vector2(Math.cos(angle)*r,Math.sin(angle)*r);});
            const outline=new THREE.Shape(points);
            const body=geometry(new THREE.ExtrudeGeometry(outline,{depth:14,bevelEnabled:true,bevelSegments:5,steps:1,bevelSize:2.2,bevelThickness:2.8,curveSegments:12}));
            body.translate(0,0,-7);
            group.add(new THREE.Mesh(body,glass));
            const vertices:number[]=[];
            for(let i=0;i<10;i++){const a=points[i],b=points[(i+1)%10];vertices.push(a.x*.88,a.y*.88,9,b.x*.88,b.y*.88,9,-5,4,25);}
            const facets=geometry(new THREE.BufferGeometry());facets.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));facets.computeVertexNormals();
            group.add(new THREE.Mesh(facets,inner));
            group.rotation.set(.2, -.32, -.045);
          } else {
            // A biconvex optical lens, with physically separate internal rings and a cut core.
            const profile = [[0,-13],[15,-12],[30,-8],[40,-3],[44,0],[43.5,3],[37,7],[23,11],[0,13]].map(([radius,z])=>new THREE.Vector2(radius,z));
            const lens = new THREE.Mesh(geometry(new THREE.LatheGeometry(profile,96)),glass);lens.rotation.x=Math.PI/2;group.add(lens);
            const ringGeometry = geometry(new THREE.TorusGeometry(35.5,.7,8,96));
            for(const z of [-7,15]) { const ring = new THREE.Mesh(ringGeometry,luminous);ring.position.z=z;group.add(ring); }
            const innerRing = new THREE.Mesh(geometry(new THREE.TorusGeometry(26,.45,6,80)),inner);innerRing.position.z=17;group.add(innerRing);
            const core = new THREE.Mesh(geometry(new THREE.SphereGeometry(18,40,24)),inner);core.scale.z=.38;core.position.z=17;group.add(core);
            for(let i=0;i<16;i++){const angle=i*Math.PI/8;const tick=new THREE.Mesh(geometry(new THREE.BoxGeometry(i%4===0?1.3:.6,3,.6)),luminous);tick.position.set(Math.sin(angle)*39,Math.cos(angle)*39,9);tick.rotation.z=-angle;group.add(tick);}
            group.rotation.set(.18,.42,.04);
          }
          group.scale.setScalar(1.06);scene.add(group);
          return { group, setMaterial(name: Material) { const p=palette[name];glass.color.set(p.color);glass.attenuationColor.set(p.absorption);inner.color.set(shape==='star'?p.pale:p.color);luminous.color.set(p.pale);luminous.emissive.set(p.color); } };
        }
        const star=createSpecimen('star'),circle=createSpecimen('circle');
        let width=0,height=0;
        const render = () => {
          if(cancelled) return;
          const current=latest.current;
          star.group.position.set((current.places?374:166)-270,77.5,0);
          circle.group.position.set((current.places?166:374)-270,77.5,0);
          star.setMaterial(current.colors?'teal':'gold');circle.setMaterial(current.colors?'gold':'teal');
          if(!visible||document.hidden||renderer.getContext().isContextLost())return;
          const bounds=element.getBoundingClientRect();
          if(!bounds.width||!bounds.height)return;
          const nextWidth=Math.round(bounds.width),nextHeight=Math.round(bounds.height);
          if(width!==nextWidth||height!==nextHeight){width=nextWidth;height=nextHeight;renderer.setSize(width,height,false);}
          renderer.render(scene,camera);
          if(renderer.info.render.calls>0){setStatus('ready');current.onReady(true);}
        };
        draw.current=render;
        const resize=new ResizeObserver(render);cleanup.push(()=>resize.disconnect());resize.observe(element);
        const lost=(event:Event)=>{event.preventDefault();setStatus('unavailable');latest.current.onReady(false);};
        element.addEventListener('webglcontextlost',lost);
        element.addEventListener('webglcontextrestored',render);
        cleanup.push(()=>{element.removeEventListener('webglcontextlost',lost);element.removeEventListener('webglcontextrestored',render);});
        render();
      } catch {
        dispose?.();dispose=undefined;
        if(!cancelled){setStatus('unavailable');latest.current.onReady(false);}
      }
    };
    const resume=()=>{if(visible&&!document.hidden){void initialize();draw.current?.();}};
    document.addEventListener('visibilitychange',resume);
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){void initialize();draw.current?.();}});
    if(observer)observer.observe(element);else{visible=true;void initialize();}
    return()=>{cancelled=true;observer?.disconnect();document.removeEventListener('visibilitychange',resume);draw.current=null;dispose?.();};
  }, []);
  return <canvas ref={canvas} className="specimen-optics" aria-hidden="true" data-optics-state={status}/>;
}
