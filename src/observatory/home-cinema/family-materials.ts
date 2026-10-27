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

/** A soft illustration response on the actual moving surface. The warm key
 * has one fixed room direction; normals and scene shadows still decide form.
 * Diffuse half-tones stay peach instead of being erased by the portrait return.
 * Indirect fill stays intact; specular, occlusion and the grade remain physical. */
export function familySkinResponse(material: THREE.MeshPhysicalMaterial, strength = 1) {
  material.userData.homeSkinResponse = { strength, keyDirection: [-.76, .24, .60] };
  material.onBeforeCompile = shader => {
    shader.uniforms.familySkinKey = { value: new THREE.Vector3(-.76, .24, .60).normalize() };
    shader.uniforms.familySkinStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 familySkinKey;\nuniform float familySkinStrength;')
      .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', `
        vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        vec3 familyKeyView = normalize((viewMatrix * vec4(familySkinKey, 0.0)).xyz);
        float familyFacing = dot(normalize(normal), familyKeyView);
        float familyHalf = smoothstep(-0.28, 0.40, familyFacing);
        float familyLight = smoothstep(0.32, 0.92, familyFacing);
        vec3 familyTurn = mix(vec3(0.76, 0.70, 0.67), vec3(0.92, 0.85, 0.79), familyHalf);
        familyTurn = mix(familyTurn, vec3(1.06, 1.02, 0.95), familyLight);
        totalDiffuse = reflectedLight.directDiffuse * mix(vec3(1.0), familyTurn, familySkinStrength) + reflectedLight.indirectDiffuse;
      `);
  };
  material.customProgramCacheKey = () => `home-family-soft-skin-response-v2-${strength}`;
  return material;
}

export function familyMaterials() {
  // A shallow cable construction carries interlocking yarn courses. Broad
  // rounded cables alone became smooth inflated tubes in the homepage shot;
  // these coherent, slanted yarn turns break that surface at the delivered size.
  // Warm low-contrast valleys remain useful as individual threads minify away.
  const knit = (ctx: CanvasRenderingContext2D, relief: boolean) => {
    const size = 256;
    const pixels = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const panel = u * 10, local = panel - Math.floor(panel);
      const strand = (center: number, width: number) => Math.exp(-(((local - center) / width) ** 2));
      const crossing = Math.sin(v * Math.PI * 6);
      const first = strand(.5 + crossing * .185, .105);
      const second = strand(.5 - crossing * .185, .105);
      // One strand passes above the other. The soft valley at the crossing
      // makes a cable, rather than a flat repeating diamond drawn on cloth.
      const upper = crossing >= 0 ? first : second, lower = crossing >= 0 ? second : first;
      const cable = Math.max(upper, lower * .72) * .13;
      const panelEase = Math.sin(local * Math.PI) ** 2;
      const purl = .022 * Math.cos(local * Math.PI * 8) * panelEase;
      const column = u * 25, stitchX = column - Math.floor(column) - .5;
      const course = v * 18 - Math.floor(v * 18);
      const turn = .35 - .55 * course;
      const leftYarn = Math.exp(-(((stitchX + turn) / .105) ** 2));
      const rightYarn = Math.exp(-(((stitchX - turn) / .105) ** 2));
      // A paired yarn turn has one upper leg and one softer return, with a
      // broad crown instead of a sharp dark V engraved into the garment.
      const yarnTurn = Math.max(leftYarn, rightYarn * .84) * (.16 + .025 * Math.sin(course * Math.PI));
      const height = yarnTurn + (Math.floor(panel) % 2 ? purl : cable) - .03;
      const value = relief ? Math.round(116 + height * 220) : Math.round(231 + height * 65);
      const index = (y * size + x) * 4;
      pixels.data[index] = value; pixels.data[index + 1] = relief ? value : value - 2;
      pixels.data[index + 2] = relief ? value : value - 6; pixels.data[index + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  };
  const weave = canvasTexture(256, 256, ctx => knit(ctx, true));
  weave.colorSpace = THREE.NoColorSpace;
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  const yarn = canvasTexture(256, 256, ctx => knit(ctx, false));
  yarn.wrapS = yarn.wrapT = THREE.RepeatWrapping;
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
  yarnRoughness.repeat.set(2, 2.8);
  const hairFlow = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#858585'; ctx.fillRect(0, 0, 256, 256);
    // Grouped lock valleys survive the small head; finer etched strands did
    // not. The shaped hair geometry supplies the larger silhouette breaks.
    for (let i = 0; i < 36; i++) {
      const x = i / 36 * 256, shift = noise(i + 71) * 1.8;
      ctx.strokeStyle = i % 3 ? 'rgba(211,211,211,.22)' : 'rgba(43,43,43,.32)';
      ctx.lineWidth = 1.2 + noise(i + 42) * 1.3;
      ctx.beginPath(); ctx.moveTo(x + shift, 0);
      ctx.bezierCurveTo(x - 8 + shift, 75, x + 6 + shift, 177, x + shift, 256); ctx.stroke();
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
    ctx.fillStyle = '#926b4b'; ctx.fillRect(0, 0, 1024, 256);
    // Broad growth bands and interrupted pores replace uniform high-contrast
    // stripes. This remains the same tabletop map and its existing UVs.
    for (let i = 0; i < 9; i++) {
      const x = noise(i + 811) * 1024, y = noise(i + 822) * 256;
      const patch = ctx.createRadialGradient(x, y, 0, x, y, 130 + noise(i + 837) * 170);
      patch.addColorStop(0, i % 2 ? 'rgba(213,166,111,.12)' : 'rgba(77,48,29,.08)'); patch.addColorStop(1, 'rgba(145,103,68,0)');
      ctx.fillStyle = patch; ctx.fillRect(0, 0, 1024, 256);
    }
    for (let j = 0; j < 285; j++) {
      const y = noise(j + 1) * 256;
      ctx.strokeStyle = j % 4 === 0 ? 'rgba(51,29,16,.09)' : 'rgba(224,179,124,.085)';
      ctx.lineWidth = .3 + noise(j + 7) * 1.0;
      ctx.beginPath();
      const start = j % 3 ? 0 : noise(j + 815) * 750, end = Math.min(1024, start + 180 + noise(j + 826) * 1024);
      for (let x = start; x <= end; x += 8) {
        const wave = Math.sin(x * .009 + j * .4) * (1.7 + Math.sin(j) * 1.1) + Math.sin(x * .003 + j * .17) * 9;
        if (x === start) ctx.moveTo(x, y + wave); else ctx.lineTo(x, y + wave);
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
  const fabric = (color: string, construction: 'cable' | 'rib' | 'plain' = 'plain') => new THREE.MeshPhysicalMaterial({
    color, map: construction === 'cable' ? yarn : null,
    roughness: 1, roughnessMap: yarnRoughness, specularIntensity: .18,
    sheen: construction === 'plain' ? .18 : .29,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color('#f7ead7'), .22), sheenRoughness: .96,
    bumpMap: construction === 'cable' ? weave : yarnRoughness,
    bumpScale: construction === 'cable' ? .014 : construction === 'rib' ? .0026 : .0008,
  });
  return {
    // The connected sculpt supplies the facial planes. Keep skin free of the
    // ceramic's isolated grit; broad roughness changes and a quieter, wider
    // dielectric lobe distinguish dry cheeks from the retained moist lips.
    skin: familySkinResponse(new THREE.MeshPhysicalMaterial({ color: '#c9937f', roughness: .72, roughnessMap: skinRoughness, specularIntensity: .28, specularColor: '#fff0e6', ior: 1.42, clearcoat: 0 })),
    childSkin: familySkinResponse(new THREE.MeshPhysicalMaterial({ color: '#d49e84', roughness: .74, roughnessMap: skinRoughness, specularIntensity: .27, specularColor: '#fff0e6', ior: 1.42, clearcoat: 0 })),
    skinShade: standard('#b58170', .79),
    childSkinShade: standard('#c7937d', .79),
    lips: new THREE.MeshPhysicalMaterial({ color: '#b5786b', roughness: .60, specularIntensity: .24, specularColor: '#ffe9df', ior: 1.36 }),
    childLips: new THREE.MeshPhysicalMaterial({ color: '#bd7d6c', roughness: .62, specularIntensity: .22, specularColor: '#ffe9df', ior: 1.36 }),
    mouth: standard('#69413b', .84),
    teeth: standard('#eee2c9', .45),
    parentHair: new THREE.MeshPhysicalMaterial({ color: '#30251f', roughness: .47, specularIntensity: .34, sheen: .28, sheenColor: new THREE.Color('#5f4836'), sheenRoughness: .78, clearcoat: 0, bumpMap: hairFlow, bumpScale: .0006, anisotropy: .34 }),
    parentHairLight: standard('#413226', .58),
    childHair: new THREE.MeshPhysicalMaterial({ color: '#493122', roughness: .49, specularIntensity: .34, sheen: .28, sheenColor: new THREE.Color('#805a3a'), sheenRoughness: .79, clearcoat: 0, bumpMap: hairFlow, bumpScale: .0006, anisotropy: .32 }),
    childHairLight: standard('#5b422e', .58),
    eye: new THREE.MeshPhysicalMaterial({ color: '#f0e6d9', roughness: .28, specularIntensity: .24, clearcoat: .12, clearcoatRoughness: .28 }),
    iris: new THREE.MeshPhysicalMaterial({ color: '#6c6045', roughness: .4, clearcoat: .4, clearcoatRoughness: .2 }),
    pupil: standard('#242b28', .27),
    highlight: new THREE.MeshBasicMaterial({ color: '#fff4dd' }),
    sweater: fabric('#bda687', 'cable'),
    rib: fabric('#b5a081', 'rib'),
    shirt: fabric('#849e9e'),
    childSweater: fabric('#6a8f93', 'cable'),
    childRib: fabric('#64878a', 'rib'),
    trouser: fabric('#394854'),
    childTrouser: fabric('#58666d'),
    sock: fabric('#d1c4a5'),
    shoe: standard('#423e33', .83),
    sole: standard('#9b8b6b', .94),
    // Oiled wood holds a broader reflection than glaze, with the existing fine
    // growth bands doing the work instead of a deeper embossed grain.
    wood: new THREE.MeshStandardMaterial({ color: '#b79c7e', map: wood, bumpMap: wood, bumpScale: .0045, roughness: .70 }),
    woodEdge: standard('#715036', .79),
    chair: new THREE.MeshStandardMaterial({ color: '#78958b', roughness: .75, bumpMap: clayNoise, bumpScale: .004 }),
    chairWorn: standard('#a5aa8b', .8),
    seat: fabric('#8b8c6a'),
    // Compact glaze highlights keep these small breakfast props distinct from
    // the broad cloth and wood response at the delivered homepage size.
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#b9c8b2', map: glaze, roughness: .25, clearcoat: .6, clearcoatRoughness: .24 }),
    childCeramic: new THREE.MeshPhysicalMaterial({ color: '#cfaa70', map: glaze, roughness: .28, clearcoat: .56, clearcoatRoughness: .26 }),
    plate: new THREE.MeshPhysicalMaterial({ color: '#e0d4b6', map: glaze, roughness: .35, clearcoat: .4, clearcoatRoughness: .3 }),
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

/** Painted iris radius in normalized UV space, shared with the physical rig. */
export const familyEyeIrisRadius = (child: boolean) => (child ? 70 : 67) / 256;

/** One eye owns this texture. Its iris moves within the fixed almond geometry,
 * so a downward glance cannot put a separate iris mesh on the cheek. The generous
 * white border permits every gaze offset without wrapping or edge smearing. */
export function familyEyeTexture(child: boolean) {
  return canvasTexture(256, 256, ctx => {
    const sclera = ctx.createRadialGradient(128, 128, 35, 128, 128, 138);
    // The warm wet corner is a gradual value turn, not a brown outline around
    // the almond. Keeping the clear center small preserves the dark gaze.
    sclera.addColorStop(0, '#e4d8c6'); sclera.addColorStop(.65, '#d9c9b4'); sclera.addColorStop(1, '#c8aa94');
    ctx.fillStyle = sclera; ctx.fillRect(0, 0, 256, 256);
    const radius = familyEyeIrisRadius(child) * 256;
    const iris = ctx.createRadialGradient(128, 133, 12, 128, 128, radius);
    // One coherent dark iris remains legible at the delivered thumbnail size.
    // Tiny radial strokes and multiple pinprick highlights read as eye noise.
    iris.addColorStop(0, child ? '#8d6645' : '#82704b'); iris.addColorStop(.61, child ? '#715238' : '#66573c'); iris.addColorStop(.86, '#493c2d'); iris.addColorStop(1, '#303027');
    ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(128, 128, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20241f'; ctx.beginPath(); ctx.arc(128, 128, child ? 33 : 31, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,.92)'; ctx.beginPath(); ctx.ellipse(114, 111, 7.4, 8.5, -.22, 0, Math.PI * 2); ctx.fill();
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
