import * as THREE from 'three';

type SurfaceKind = 'plaster' | 'oak' | 'cloth' | 'metal' | 'foliage' | 'meadow' | 'stone';

/** Small, deterministic finishes; colour and height are separate colour spaces. */
function surfaceMap(kind: SurfaceKind, size = 128, height = false) {
  const pixels = new Uint8Array(size * size * 4);
  let seed = 173;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const noise = random() - .5;
      const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
      // Large, quiet variation belongs to the finish itself. Fine noise alone
      // disappears at the 690 px shot, leaving every object uniformly plastic.
      const broad = Math.sin(u + Math.sin(v) * .4) * Math.cos(v * 2 + Math.sin(u) * .3);
      let value = .96 + noise * .025;
      if (kind === 'plaster') value = .955 + broad * .026 + Math.sin(u * 7 + Math.sin(v * 3)) * Math.cos(v * 5) * .005 + noise * .008;
      if (kind === 'oak') {
        // Grain follows the long axis of a board; broad earlywood stays quieter
        // than the old high-contrast stripes at the kitchen's small display size.
        const growth = v * 17 + Math.sin(u) * .7 + Math.sin(u * 3) * .2 + Math.sin(v * 3 + u) * .28;
        const grain = Math.sin(growth);
        const fibre = Math.sin(growth * 2 + Math.sin(u * 4) * .3);
        value = .945 + grain * .014 + fibre * .005 + broad * .014 + noise * .009;
        if (grain > .985) value -= .013;
      }
      if (kind === 'cloth') value = .95 + broad * .009 + noise * .018 + Math.sin(x * Math.PI / 2) * .008 + Math.sin(y * Math.PI / 2) * .008;
      if (kind === 'metal') value = .97 + broad * .008 + noise * .006 + Math.sin(y * 2.6) * .004;
      if (kind === 'foliage') value = .925 + broad * .026 + Math.sin(x * .17 + Math.sin(y * .11)) * Math.cos(y * .2) * .022 + noise * .012;
      if (kind === 'meadow') value = .935 + broad * .023 + Math.sin(x * .09 + Math.sin(y * .07) * 2) * .018 + Math.sin(y * .2 + x * .04) * .01 + noise * .016;
      if (kind === 'stone') value = .975 + broad * .007 + Math.sin(u * 3 + v * 2 + Math.sin(v * 3)) * .003 + noise * .008;
      if (height) value = .5 + (value - .94) * (kind === 'metal' ? 3 : 2);
      const offset = (y * size + x) * 4;
      const sample = Math.round(THREE.MathUtils.clamp(value, 0, 1) * 255);
      pixels[offset] = sample;
      pixels[offset + 1] = sample;
      pixels[offset + 2] = sample;
      pixels[offset + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  texture.colorSpace = height ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Surface-bound ambient contact; no light-direction or camera dependence. */
export function createHomeContactMaterial(shape: 'round' | 'rect' | 'edge', opacity = .3) {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / (size - 1), v = y / (size - 1);
    const distance = shape === 'round' ? Math.hypot((u - .5) * 2, (v - .5) * 2) : shape === 'rect' ? Math.max(Math.abs((u - .5) * 2), Math.abs((v - .5) * 2)) : 1 - v;
    const falloff = Math.min(1, Math.max(0, (1 - distance) / (shape === 'rect' ? .16 : 1)));
    const sample = Math.round(255 * falloff * falloff * (3 - 2 * falloff));
    pixels.set([sample, sample, sample, 255], (y * size + x) * 4);
  }
  const alphaMap = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  alphaMap.colorSpace = THREE.NoColorSpace;
  alphaMap.magFilter = alphaMap.minFilter = THREE.LinearFilter;
  alphaMap.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ color: 0x302c24, alphaMap, opacity, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

export function createHomeMaterials() {
  const plaster = surfaceMap('plaster');
  const oak = surfaceMap('oak', 256);
  const cloth = surfaceMap('cloth');
  const metal = surfaceMap('metal');
  const foliage = surfaceMap('foliage');
  const meadow = surfaceMap('meadow', 256);
  meadow.repeat.set(16, 12);
  const stone = surfaceMap('stone');
  const plasterHeight = surfaceMap('plaster', 128, true);
  const oakHeight = surfaceMap('oak', 256, true);
  const clothHeight = surfaceMap('cloth', 128, true);
  const metalHeight = surfaceMap('metal', 128, true);
  const foliageHeight = surfaceMap('foliage', 128, true);
  const standard = (color: number, roughness = .65, metalness = 0, map?: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(map ? { map } : {}) });
  const finished = (color: number, roughness: number, map: THREE.Texture, bumpMap: THREE.Texture, bumpScale: number, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map, bumpMap, bumpScale });
  const painted = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: .48, map: plaster, bumpMap: plasterHeight, bumpScale: .0035, clearcoat: .2, clearcoatRoughness: .56 });
  return {
    wall: finished(0x35575b, .94, plaster, plasterHeight, .012),
    wallInset: finished(0x29474c, .96, plaster, plasterHeight, .012),
    cream: standard(0xece3ce, .78, 0, plaster),
    cabinetPaint: painted(0xe5e4d7),
    cabinetInset: painted(0xd0d5c6),
    cabinetReveal: standard(0x79877a, .86),
    sillPaint: painted(0xd8d4c1),
    countertop: new THREE.MeshPhysicalMaterial({ color: 0xe9dfc9, roughness: .42, map: stone, bumpMap: plasterHeight, bumpScale: .003, clearcoat: .12, clearcoatRoughness: .5 }),
    oak: new THREE.MeshPhysicalMaterial({ color: 0xb9a078, roughness: .56, map: oak, bumpMap: oakHeight, bumpScale: .009, clearcoat: .12, clearcoatRoughness: .62 }),
    oakDark: finished(0x70513c, .64, oak, oakHeight, .008),
    trim: painted(0x344d49),
    linen: finished(0xe5d7b9, .98, cloth, clothHeight, .007),
    curtainTie: finished(0xc6b99d, .94, cloth, clothHeight, .006),
    brass: finished(0xa98c54, .39, metal, metalHeight, .002, .72),
    pendantOutside: new THREE.MeshPhysicalMaterial({ color: 0xc5b185, roughness: .43, metalness: .54, map: metal, bumpMap: metalHeight, bumpScale: .0015, clearcoat: .12, clearcoatRoughness: .52 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0xb3c2ae, roughness: .25, clearcoat: .4, clearcoatRoughness: .27 }),
    terracotta: finished(0xa66d51, .86, plaster, plasterHeight, .012),
    soil: standard(0x3b3c2e, 1),
    leaf: finished(0x4b7750, .71, foliage, foliageHeight, .019),
    leafLight: finished(0x89a969, .76, foliage, foliageHeight, .019),
    leafShade: finished(0x365c43, .8, foliage, foliageHeight, .019),
    bark: finished(0x705b43, .94, oak, oakHeight, .024),
    grass: standard(0x77936a, 1, 0, meadow),
    grassNear: standard(0x879e70, 1, 0, meadow),
    path: finished(0xc3b58f, .96, plaster, plasterHeight, .012),
    house: finished(0xe5dac1, .91, plaster, plasterHeight, .011),
    houseSecond: finished(0xb9cab0, .91, plaster, plasterHeight, .011),
    roof: finished(0x687f77, .82, plaster, plasterHeight, .006, .06),
    window: new THREE.MeshPhysicalMaterial({ color: 0x78a8a4, roughness: .21, metalness: .22, clearcoat: .4 }),
    water: standard(0x439da8, .19, .24),
    waterFoam: standard(0xd9e3c5, .46, .1),
    riverStone: finished(0xb9bcb0, .95, stone, plasterHeight, .014),
    // Satin, weathered metal keeps the exterior's mechanisms readable while
    // its rails and fins no longer compete with the family's eyes and glaze.
    // The small value compression also survives before the camera's depth grade.
    machine: standard(0x465e66, .52, .52, metal),
    machineLight: standard(0x7c8f91, .49, .58, metal),
    machineDark: standard(0x283d44, .65, .38, metal),
    // The close assembly shot separates a recessed painted casting from its
    // freshly machined mating surfaces. Broad emitter reflections roll over
    // these bevels; the finish does not glow or flatten into a uniform box.
    pressCasting: finished(0x30525e, .42, metal, metalHeight, .0017, .46),
    machinedAlloy: new THREE.MeshPhysicalMaterial({ color: 0xaebfbb, roughness: .26, metalness: .74, map: metal, bumpMap: metalHeight, bumpScale: .0007, clearcoat: .16, clearcoatRoughness: .34 }),
    rubber: standard(0x243333, .9),
    pipe: standard(0x92a4a0, .46, .68, metal),
    arm: standard(0xc0b18a, .51, .36, metal),
    solar: standard(0x294d62, .36, .52),
    solarLine: standard(0x94b2b3, .47, .48),
    amber: new THREE.MeshStandardMaterial({ color: 0xdbc18a, emissive: 0xc3913d, emissiveIntensity: .38, roughness: .5 }),
    signal: new THREE.MeshStandardMaterial({ color: 0xbfd2ae, emissive: 0x7baf88, emissiveIntensity: .32, roughness: .48 }),
    lampInside: new THREE.MeshStandardMaterial({ color: 0xffe4b0, emissive: 0xffcc7e, emissiveIntensity: .65, roughness: .7, side: THREE.DoubleSide }),
  };
}

export type HomeMaterials = ReturnType<typeof createHomeMaterials>;
