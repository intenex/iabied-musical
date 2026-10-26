import * as THREE from 'three';

/** Small, deterministic surface maps: no asset requests and no generated caches. */
function surfaceMap(kind: 'plaster' | 'oak' | 'cloth' | 'metal', size = 128) {
  const pixels = new Uint8Array(size * size * 4);
  let seed = 173;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const noise = random() - .5;
      let value = .94 + noise * .055;
      if (kind === 'plaster') value = .975 + .008 * Math.sin(x * .072) * Math.cos(y * .053) + noise * .018;
      if (kind === 'oak') {
        const grain = Math.sin(x * .47 + Math.sin(y * .036) * 1.8 + Math.sin(x * .09) * 2.1);
        value = .84 + grain * .028 + noise * .026 + .022 * Math.sin(x * .12);
        if (Math.sin(x * .47 + Math.sin(y * .036) * 1.8) > .96) value -= .025;
      }
      if (kind === 'cloth') value = .9 + noise * .075 + ((x + y) % 2 ? .025 : -.025);
      if (kind === 'metal') value = .9 + noise * .025 + Math.sin(y * 4) * .02;
      const offset = (y * size + x) * 4;
      const sample = Math.round(THREE.MathUtils.clamp(value, 0, 1) * 255);
      pixels[offset] = sample;
      pixels[offset + 1] = sample;
      pixels[offset + 2] = sample;
      pixels[offset + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createHomeMaterials() {
  const plaster = surfaceMap('plaster');
  const oak = surfaceMap('oak', 256);
  const cloth = surfaceMap('cloth');
  const metal = surfaceMap('metal');
  const standard = (color: number, roughness = .65, metalness = 0, map?: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
  return {
    wall: standard(0x42636a, .96, 0, plaster),
    wallInset: standard(0x29484f, .98, 0, plaster),
    cream: standard(0xe6d8ba, .84, 0, plaster),
    oak: standard(0xb88c5c, .58, 0, oak),
    oakDark: standard(0x71513e, .64, 0, oak),
    trim: standard(0x344b48, .49),
    linen: standard(0xe5d5ad, .98, 0, cloth),
    brass: standard(0xb39962, .32, .66, metal),
    ceramic: standard(0xb7c4ae, .35),
    terracotta: standard(0xa16c50, .91, 0, plaster),
    soil: standard(0x3b3c2e, 1),
    leaf: standard(0x527c56, .73),
    leafLight: standard(0x7f9c63, .8),
    bark: standard(0x74614b, .95, 0, oak),
    grass: standard(0x81947a, 1, 0, plaster),
    grassNear: standard(0x8e9c76, 1, 0, plaster),
    path: standard(0xc7b596, .96, 0, plaster),
    house: standard(0xdccdb0, .94, 0, plaster),
    houseSecond: standard(0xadc1ac, .92, 0, plaster),
    roof: standard(0x5d7976, .7, .08),
    window: standard(0x8baead, .24, .3),
    water: standard(0x7faaa8, .25, .35),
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
