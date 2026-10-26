import * as THREE from 'three';

/** Small, deterministic surface studies. These remain local: no remote assets. */
function canvasTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function familyMaterials() {
  // Rounded yarn catches soft light without engraving large scallops into cloth.
  // Fine random fibers are omitted to avoid shimmer during a pose.
  const knit = (ctx: CanvasRenderingContext2D, relief: boolean) => {
    ctx.fillStyle = relief ? '#888888' : '#f6f3ed'; ctx.fillRect(0, 0, 256, 256);
    for (let y = -16; y < 272; y += 16) {
      for (let x = -16; x < 272; x += 16) {
        const offset = (y / 16 % 2) * 8;
        const stitch = (dx: number, color: string, width: number) => {
          ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x + offset + dx, y + 1);
          ctx.bezierCurveTo(x + offset + dx - 6, y + 6, x + offset + dx - 3, y + 11, x + offset + dx + 5, y + 15); ctx.stroke();
        };
        stitch(0, relief ? '#717171' : '#ede9e1', relief ? 5 : 4);
        stitch(1.4, relief ? '#a9a9a9' : '#f9f6f0', relief ? 3.2 : 2.4);
        // A softer returning strand keeps the knit rounded rather than engraved.
        ctx.strokeStyle = relief ? '#979797' : '#f1ede5'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + offset + 9, y + 1);
        ctx.bezierCurveTo(x + offset + 14, y + 6, x + offset + 11, y + 11, x + offset + 5, y + 15); ctx.stroke();
      }
    }
  };
  const weave = canvasTexture(256, 256, ctx => knit(ctx, true));
  weave.colorSpace = THREE.NoColorSpace;
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(2, 2.8);
  const yarn = canvasTexture(256, 256, ctx => knit(ctx, false));
  yarn.wrapS = yarn.wrapT = THREE.RepeatWrapping;
  yarn.repeat.copy(weave.repeat);
  const yarnRoughness = canvasTexture(128, 128, ctx => {
    ctx.fillStyle = '#eeeeee'; ctx.fillRect(0, 0, 128, 128);
    for (let x = -8; x < 136; x += 8) {
      const ridge = ctx.createLinearGradient(x, 0, x + 8, 0);
      ridge.addColorStop(0, '#eeeeee'); ridge.addColorStop(.45, '#d2d2d2'); ridge.addColorStop(1, '#eeeeee');
      ctx.fillStyle = ridge; ctx.fillRect(x, 0, 8, 128);
    }
  });
  yarnRoughness.colorSpace = THREE.NoColorSpace;
  yarnRoughness.wrapS = yarnRoughness.wrapT = THREE.RepeatWrapping;
  yarnRoughness.repeat.copy(weave.repeat);
  const hairFlow = canvasTexture(512, 512, ctx => {
    ctx.fillStyle = '#818181'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 220; i++) {
      const x = i / 220 * 512, shift = noise(i + 71) * 3;
      ctx.strokeStyle = i % 4 ? `rgba(210,210,210,${.12 + noise(i) * .15})` : 'rgba(35,35,35,.25)';
      ctx.lineWidth = .5 + noise(i + 42) * .9;
      ctx.beginPath(); ctx.moveTo(x + shift, 0);
      ctx.bezierCurveTo(x - 15 + shift, 150, x + 12 + shift, 355, x + shift, 512); ctx.stroke();
    }
  });
  hairFlow.colorSpace = THREE.NoColorSpace; hairFlow.wrapS = hairFlow.wrapT = THREE.RepeatWrapping;
  // Skin has broad changes in oil/roughness rather than visible stippled pores.
  // The low contrast survives minification without sparkling as the head turns.
  const skinRoughness = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#ededed'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) {
      const x = noise(i + 241) * 256, y = noise(i + 349) * 256;
      const radius = 35 + noise(i + 417) * 48;
      const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
      patch.addColorStop(0, 'rgba(150,150,150,.15)'); patch.addColorStop(1, 'rgba(150,150,150,0)');
      ctx.fillStyle = patch; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  });
  skinRoughness.colorSpace = THREE.NoColorSpace;
  skinRoughness.wrapS = skinRoughness.wrapT = THREE.RepeatWrapping;
  const wood = canvasTexture(1024, 256, ctx => {
    ctx.fillStyle = '#886042'; ctx.fillRect(0, 0, 1024, 256);
    for (let j = 0; j < 450; j++) {
      const y = noise(j + 1) * 256;
      ctx.strokeStyle = j % 4 === 0 ? 'rgba(43,24,13,.16)' : 'rgba(224,173,112,.12)';
      ctx.lineWidth = .35 + noise(j + 7) * 1.15;
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 12) {
        const wave = Math.sin(x * .012 + j) * (1.5 + Math.sin(j) * .8) + Math.sin(x * .003 + j * .4) * 7;
        if (!x) ctx.moveTo(x, y + wave); else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = 93 + noise(i + 66) * 830, y = 24 + noise(i + 71) * 207;
      for (let k = 0; k < 10; k++) {
        ctx.strokeStyle = `rgba(50,30,17,${.13 - k * .009})`;
        ctx.lineWidth = .75;
        ctx.beginPath(); ctx.ellipse(x, y, 4 + k * 4.2, .7 + k * .7, -.04, 0, Math.PI * 2); ctx.stroke();
      }
    }
  });
  const clayNoise = canvasTexture(128, 128, ctx => {
    ctx.fillStyle = '#b6b6b6'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2800; i++) {
      const a = 120 + Math.floor(noise(i * 7) * 120);
      ctx.fillStyle = `rgb(${a},${a},${a})`;
      ctx.fillRect(noise(i + 1) * 128, noise(i + 4) * 128, .6, .6);
    }
  });
  clayNoise.wrapS = clayNoise.wrapT = THREE.RepeatWrapping;
  clayNoise.colorSpace = THREE.NoColorSpace;
  const glaze = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#e8e4d7'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = `rgba(75,64,44,${.08 + noise(i) * .14})`;
      ctx.beginPath(); ctx.arc(noise(i + 1) * 256, noise(i + 2) * 256, .25 + noise(i + 5) * .7, 0, Math.PI * 2); ctx.fill();
    }
  });
  const standard = (color: string, roughness = .68) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  const fabric = (color: string) => new THREE.MeshPhysicalMaterial({ color, map: yarn, roughness: .97, roughnessMap: yarnRoughness, specularIntensity: .32, sheen: .48, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#f7ead7'), .28), sheenRoughness: .92, bumpMap: weave, bumpScale: .003 });
  return {
    skin: new THREE.MeshPhysicalMaterial({ color: '#d4a18d', roughness: .73, roughnessMap: skinRoughness, bumpMap: clayNoise, bumpScale: .00025, specularIntensity: .34, clearcoat: 0 }),
    childSkin: new THREE.MeshPhysicalMaterial({ color: '#deb098', roughness: .75, roughnessMap: skinRoughness, bumpMap: clayNoise, bumpScale: .00022, specularIntensity: .32, clearcoat: 0 }),
    skinShade: standard('#ad7966', .79),
    childSkinShade: standard('#be8972', .79),
    lips: standard('#b97d75', .65),
    childLips: standard('#c58c7d', .65),
    mouth: standard('#69413b', .84),
    teeth: standard('#eee2c9', .45),
    parentHair: new THREE.MeshPhysicalMaterial({ color: '#30251f', roughness: .48, specularIntensity: .42, sheen: .28, sheenColor: new THREE.Color('#5f4836'), sheenRoughness: .74, clearcoat: .018, clearcoatRoughness: .64, bumpMap: hairFlow, bumpScale: .00045, anisotropy: .28 }),
    parentHairLight: standard('#413226', .58),
    childHair: new THREE.MeshPhysicalMaterial({ color: '#493122', roughness: .50, specularIntensity: .40, sheen: .27, sheenColor: new THREE.Color('#805a3a'), sheenRoughness: .76, clearcoat: .015, clearcoatRoughness: .66, bumpMap: hairFlow, bumpScale: .00045, anisotropy: .26 }),
    childHairLight: standard('#5b422e', .58),
    eye: new THREE.MeshPhysicalMaterial({ color: '#f0e6d9', roughness: .29, specularIntensity: .28, clearcoat: .16, clearcoatRoughness: .26 }),
    iris: new THREE.MeshPhysicalMaterial({ color: '#6c6045', roughness: .4, clearcoat: .4, clearcoatRoughness: .2 }),
    pupil: standard('#242b28', .27),
    highlight: new THREE.MeshBasicMaterial({ color: '#fff4dd' }),
    sweater: fabric('#cdbb9f'),
    rib: fabric('#b5a081'),
    shirt: fabric('#849e9e'),
    childSweater: fabric('#73999a'),
    childRib: fabric('#5f8387'),
    trouser: fabric('#394854'),
    childTrouser: fabric('#58666d'),
    sock: fabric('#d1c4a5'),
    shoe: standard('#423e33', .83),
    sole: standard('#9b8b6b', .94),
    wood: new THREE.MeshStandardMaterial({ color: '#d1b28a', map: wood, bumpMap: wood, bumpScale: .006, roughness: .72 }),
    woodEdge: standard('#715036', .79),
    chair: new THREE.MeshStandardMaterial({ color: '#78958b', roughness: .75, bumpMap: clayNoise, bumpScale: .004 }),
    chairWorn: standard('#a5aa8b', .8),
    seat: fabric('#8b8c6a'),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#b9c8b2', map: glaze, roughness: .29, clearcoat: .55, clearcoatRoughness: .32 }),
    childCeramic: new THREE.MeshPhysicalMaterial({ color: '#cfaa70', map: glaze, roughness: .34, clearcoat: .5, clearcoatRoughness: .32 }),
    plate: new THREE.MeshPhysicalMaterial({ color: '#e0d4b6', map: glaze, roughness: .38, clearcoat: .4 }),
    coffee: new THREE.MeshPhysicalMaterial({ color: '#4e3526', roughness: .24, clearcoat: .7 }),
    milk: standard('#dfd3ab', .39),
    breadCrust: standard('#946037', .93),
    bread: new THREE.MeshStandardMaterial({ color: '#d8b678', roughness: .95, bumpMap: clayNoise, bumpScale: .014 }),
    butter: standard('#e9cb73', .55),
    fruit: new THREE.MeshPhysicalMaterial({ color: '#9e593e', roughness: .48, clearcoat: .2 }),
    leaf: standard('#667456', .9),
    brass: new THREE.MeshStandardMaterial({ color: '#c7a775', roughness: .45, metalness: .56 }),
    tablet: new THREE.MeshStandardMaterial({ color: '#233b42', roughness: .37, metalness: .28 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#7daba9', roughness: .22, clearcoat: .85, clearcoatRoughness: .17 }),
    screenInk: new THREE.MeshStandardMaterial({ color: '#b9d0b6', emissive: '#719789', emissiveIntensity: .22, roughness: .65 }),
    screenReply: new THREE.MeshStandardMaterial({ color: '#dac8a0', emissive: '#a18c68', emissiveIntensity: .25, roughness: .65 }),
    pencil: standard('#c79c4e', .71),
    pencilWood: standard('#d9bc80', .84),
    graphite: standard('#3b4037', .82),
    paperEdge: standard('#cfc09d', .95),
  };
}

/** One eye owns this texture. Its iris moves within the fixed almond geometry,
 * so a downward glance cannot put a separate iris mesh on the cheek. The generous
 * white border permits every gaze offset without wrapping or edge smearing. */
export function familyEyeTexture(child: boolean) {
  return canvasTexture(256, 256, ctx => {
    const sclera = ctx.createRadialGradient(128, 128, 35, 128, 128, 138);
    sclera.addColorStop(0, '#f5eee4'); sclera.addColorStop(.65, '#eee4d9'); sclera.addColorStop(1, '#ddc2b3');
    ctx.fillStyle = sclera; ctx.fillRect(0, 0, 256, 256);
    const radius = child ? 48 : 47;
    const iris = ctx.createRadialGradient(128, 133, 12, 128, 128, radius);
    // One coherent dark iris remains legible at the delivered thumbnail size.
    // Tiny radial strokes and multiple pinprick highlights read as eye noise.
    iris.addColorStop(0, child ? '#8d6645' : '#82704b'); iris.addColorStop(.61, child ? '#715238' : '#66573c'); iris.addColorStop(.86, '#493c2d'); iris.addColorStop(1, '#303027');
    ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(128, 128, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20241f'; ctx.beginPath(); ctx.arc(128, 128, child ? 26 : 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,.92)'; ctx.beginPath(); ctx.ellipse(116, 113, 6.6, 7.6, -.22, 0, Math.PI * 2); ctx.fill();
  });
}

export function familyDrawingTexture() {
  return canvasTexture(1024, 768, ctx => {
    ctx.fillStyle = '#e9ddbd'; ctx.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 37000; i++) {
      const v = noise(i * 19);
      ctx.fillStyle = v < .5 ? 'rgba(110,91,63,.035)' : 'rgba(255,251,231,.11)';
      ctx.fillRect(noise(i + 31) * 1024, noise(i + 71) * 768, 1 + v, 1 + v);
    }
    function crayon(points: number[][], color: string, width = 10, closed = false) {
      for (let pass = 0; pass < 3; pass++) {
        ctx.strokeStyle = color; ctx.globalAlpha = pass === 0 ? .63 : .2; ctx.lineWidth = width * (pass ? .33 : 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        points.forEach(([x, y], index) => { const px = x + (noise(index + pass * 17) - .5) * 6, py = y + (noise(index * 11 + pass) - .5) * 6; if (!index) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
        if (closed) ctx.closePath(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function circle(x: number, y: number, radius: number, color: string, width = 9) {
      const points = Array.from({ length: 35 }, (_, i) => { const angle = i / 34 * Math.PI * 2; return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]; });
      crayon(points, color, width);
    }
    crayon([[45, 644], [163, 625], [253, 647], [375, 624], [470, 642], [580, 628], [742, 648], [953, 625]], '#7c9b66', 13);
    crayon([[668, 373], [782, 286], [912, 373]], '#788e87', 11);
    crayon([[690, 359], [691, 560], [889, 554], [887, 358]], '#a47851', 10);
    crayon([[763, 552], [766, 461], [815, 462], [816, 554]], '#9b7657', 9);
    crayon([[716, 391], [752, 390], [753, 425], [718, 424], [716, 391]], '#7d9ca1', 8);
    crayon([[834, 391], [870, 391], [871, 426], [833, 425], [834, 391]], '#7d9ca1', 8);
    circle(227, 263, 62, '#aa7558', 12);
    crayon([[166, 252], [171, 224], [193, 203], [237, 196], [267, 216], [283, 247]], '#65533d', 18);
    crayon([[227, 326], [230, 488], [153, 578]], '#b18b51', 18);
    crayon([[231, 486], [295, 576]], '#b18b51', 18);
    crayon([[228, 365], [141, 411]], '#b18b51', 15);
    crayon([[230, 365], [324, 416], [400, 446]], '#b18b51', 15);
    circle(454, 383, 43, '#ab795b', 11);
    crayon([[416, 364], [429, 344], [461, 340], [485, 358]], '#6c573c', 16);
    crayon([[454, 427], [455, 527], [414, 590]], '#698f87', 16);
    crayon([[454, 526], [500, 590]], '#698f87', 16);
    crayon([[453, 454], [401, 446]], '#698f87', 13);
    crayon([[454, 454], [510, 422]], '#698f87', 13);
    circle(209, 259, 3.5, '#65533d', 6); circle(246, 259, 3.5, '#65533d', 6);
    crayon([[207, 287], [222, 295], [241, 286]], '#aa7558', 6);
    circle(441, 381, 3, '#65533d', 5); circle(467, 381, 3, '#65533d', 5);
    crayon([[439, 402], [453, 408], [468, 399]], '#aa7558', 5);
    crayon([[424, 235], [384, 198], [387, 170], [411, 163], [434, 184], [454, 162], [478, 166], [488, 188], [479, 206], [424, 250]], '#b47868', 10);
    circle(829, 140, 43, '#d0ac52', 11);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; crayon([[829 + Math.cos(a) * 62, 140 + Math.sin(a) * 62], [829 + Math.cos(a) * 88, 140 + Math.sin(a) * 88]], '#d0ac52', 8); }
    crayon([[75, 100], [136, 86], [200, 97]], '#87a6a5', 8);
    crayon([[541, 77], [594, 66], [650, 76]], '#87a6a5', 8);
  });
}
