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
      let value = .96 + noise * .025;
      if (kind === 'plaster') value = .975 + .008 * Math.sin(x * .072) * Math.cos(y * .053) + noise * .014;
      if (kind === 'oak') {
        // Grain follows the long axis of a board; broad earlywood stays quieter
        // than the old high-contrast stripes at the kitchen's small display size.
        const grain = Math.sin(y * .45 + Math.sin(x * .034) * 1.7 + Math.sin(x * .087) * .42);
        value = .935 + grain * .018 + noise * .014 + .014 * Math.sin(y * .11 + Math.sin(x * .019));
        if (grain > .985) value -= .025;
      }
      if (kind === 'cloth') value = .945 + noise * .025 + Math.sin(x * Math.PI / 2) * .014 + Math.sin(y * Math.PI / 2) * .014;
      if (kind === 'metal') value = .965 + noise * .009 + Math.sin(y * 2.6) * .009;
      if (kind === 'foliage') value = .93 + Math.sin(x * .17 + Math.sin(y * .11)) * Math.cos(y * .2) * .035 + noise * .018;
      if (kind === 'meadow') value = .94 + Math.sin(x * .09 + Math.sin(y * .07) * 2) * .023 + Math.sin(y * .2 + x * .04) * .014 + noise * .022;
      if (kind === 'stone') value = .97 + Math.sin(x * .041 + y * .037) * .009 + noise * .012;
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
  const painted = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: .46, map: plaster, bumpMap: plasterHeight, bumpScale: .004, clearcoat: .16, clearcoatRoughness: .58 });
  return {
    wall: finished(0x35575b, .94, plaster, plasterHeight, .012),
    wallInset: finished(0x29474c, .96, plaster, plasterHeight, .012),
    cream: standard(0xece3ce, .78, 0, plaster),
    cabinetPaint: painted(0xe5e4d7),
    cabinetInset: painted(0xd4d8ca),
    countertop: new THREE.MeshPhysicalMaterial({ color: 0xe9dfc9, roughness: .42, map: stone, bumpMap: plasterHeight, bumpScale: .003, clearcoat: .12, clearcoatRoughness: .5 }),
    oak: finished(0xb9a078, .55, oak, oakHeight, .012),
    oakDark: finished(0x70513c, .61, oak, oakHeight, .01),
    trim: painted(0x344d49),
    linen: finished(0xe5d7b9, .96, cloth, clothHeight, .009),
    brass: finished(0xa98c54, .36, metal, metalHeight, .003, .72),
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
    roof: standard(0x526d6b, .65, .12, metal),
    window: new THREE.MeshPhysicalMaterial({ color: 0x78a8a4, roughness: .21, metalness: .22, clearcoat: .4 }),
    water: standard(0x619e97, .22, .32),
    waterFoam: standard(0xd9e3c5, .46, .1),
    machine: standard(0x47616a, .4, .52, metal),
    machineLight: standard(0x809496, .36, .58, metal),
    machineDark: standard(0x243b43, .6, .38, metal),
    rubber: standard(0x243333, .9),
    pipe: standard(0x96aaa5, .3, .68, metal),
    arm: standard(0xc7b78a, .4, .36, metal),
    solar: standard(0x254d66, .25, .52),
    solarLine: standard(0x9ebfc0, .35, .48),
    amber: new THREE.MeshStandardMaterial({ color: 0xdbc18a, emissive: 0xc3913d, emissiveIntensity: .38, roughness: .5 }),
    signal: new THREE.MeshStandardMaterial({ color: 0xbfd2ae, emissive: 0x7baf88, emissiveIntensity: .32, roughness: .48 }),
    lampInside: new THREE.MeshStandardMaterial({ color: 0xffe4b0, emissive: 0xffcc7e, emissiveIntensity: .65, roughness: .7, side: THREE.DoubleSide }),
  };
}

export type HomeMaterials = ReturnType<typeof createHomeMaterials>;
