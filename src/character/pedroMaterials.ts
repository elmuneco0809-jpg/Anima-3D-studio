import * as THREE from 'three';
import {
  createDenimBumpTexture,
  createDenimColorTexture,
  createEyeIrisTexture,
  createFabricBumpTexture,
  createHairBumpTexture,
  createLeatherBumpTexture,
  createLeatherColorTexture,
  createPoloBackTexture,
  createPoloFrontTexture,
  createPoloSleeveTexture,
} from './pedroTextures';

export interface PedroMaterials {
  skin: THREE.MeshStandardMaterial;
  skinBlush: THREE.MeshStandardMaterial;
  lip: THREE.MeshStandardMaterial;
  mouthInterior: THREE.MeshStandardMaterial;
  teeth: THREE.MeshStandardMaterial;
  tongue: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  eyebrow: THREE.MeshStandardMaterial;
  mustache: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshPhysicalMaterial;
  eyeIris: THREE.MeshPhysicalMaterial;
  eyelash: THREE.MeshStandardMaterial;
  poloFront: THREE.MeshStandardMaterial;
  poloBack: THREE.MeshStandardMaterial;
  poloSleeve: THREE.MeshStandardMaterial;
  poloTrimBlack: THREE.MeshStandardMaterial;
  button: THREE.MeshStandardMaterial;
  denim: THREE.MeshStandardMaterial;
  denimStitch: THREE.MeshStandardMaterial;
  beltLeather: THREE.MeshStandardMaterial;
  pouchLeather: THREE.MeshStandardMaterial;
  bootLeather: THREE.MeshStandardMaterial;
  bootSole: THREE.MeshStandardMaterial;
  bootLace: THREE.MeshStandardMaterial;
  metalBuckle: THREE.MeshStandardMaterial;
  toolSteel: THREE.MeshStandardMaterial;
  toolGripOrange: THREE.MeshStandardMaterial;
  toolGripYellow: THREE.MeshStandardMaterial;
  toolGripRed: THREE.MeshStandardMaterial;
  toolGripDark: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Creates the full calibrated PBR material library for Pedro.
 * Kept modular and self-contained so materials can be tuned independently
 * or exported/reused when moving Pedro into ANIMA.
 */
export function createPedroMaterials(maxAnisotropy = 4): PedroMaterials {
  const poloFrontMap = createPoloFrontTexture(maxAnisotropy);
  const poloBackMap = createPoloBackTexture(maxAnisotropy);
  const poloSleeveMap = createPoloSleeveTexture(maxAnisotropy);
  const fabricBump = createFabricBumpTexture(maxAnisotropy);

  const denimMap = createDenimColorTexture(maxAnisotropy);
  const denimBump = createDenimBumpTexture(maxAnisotropy);

  const beltLeatherMap = createLeatherColorTexture('#6B4024', '#3E2212', maxAnisotropy, 901);
  const pouchLeatherMap = createLeatherColorTexture('#8A5632', '#523018', maxAnisotropy, 902);
  const bootLeatherMap = createLeatherColorTexture('#5C3A28', '#362015', maxAnisotropy, 903);
  const leatherBump = createLeatherBumpTexture(maxAnisotropy);

  const hairBump = createHairBumpTexture(maxAnisotropy);
  const irisMap = createEyeIrisTexture(maxAnisotropy);

  const textures: THREE.Texture[] = [
    poloFrontMap,
    poloBackMap,
    poloSleeveMap,
    fabricBump,
    denimMap,
    denimBump,
    beltLeatherMap,
    pouchLeatherMap,
    bootLeatherMap,
    leatherBump,
    hairBump,
    irisMap,
  ];

  // Stylized Pixar/3D cartoon soft-matte PBR materials with deliberate roughness contrast
  const skin = new THREE.MeshStandardMaterial({
    color: 0xdca072,
    roughness: 0.56,
    metalness: 0.0,
  });

  const skinBlush = new THREE.MeshStandardMaterial({
    color: 0xd58f65,
    roughness: 0.6,
    metalness: 0.0,
  });

  const lip = new THREE.MeshStandardMaterial({
    color: 0xc57f5d,
    roughness: 0.52,
    metalness: 0.0,
  });

  const mouthInterior = new THREE.MeshStandardMaterial({
    color: 0x341317,
    roughness: 0.96,
    metalness: 0.0,
  });

  const teeth = new THREE.MeshStandardMaterial({
    color: 0xf4f1e8,
    roughness: 0.28,
    metalness: 0.0,
  });

  const tongue = new THREE.MeshStandardMaterial({
    color: 0xc56862,
    roughness: 0.66,
    metalness: 0.0,
  });

  const hair = new THREE.MeshStandardMaterial({
    color: 0x18191d,
    roughness: 0.44,
    metalness: 0.05,
    bumpMap: hairBump,
    bumpScale: 0.0028,
  });

  const eyebrow = new THREE.MeshStandardMaterial({
    color: 0x151619,
    roughness: 0.62,
    metalness: 0.0,
  });

  const mustache = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    roughness: 0.54,
    metalness: 0.02,
    bumpMap: hairBump,
    bumpScale: 0.0018,
  });

  const eyeSclera = new THREE.MeshPhysicalMaterial({
    color: 0xf9fafb,
    roughness: 0.1,
    metalness: 0.0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const eyeIris = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: irisMap,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const eyelash = new THREE.MeshStandardMaterial({
    color: 0x1d1714,
    roughness: 0.65,
    metalness: 0.0,
  });

  const poloFront = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: poloFrontMap,
    bumpMap: fabricBump,
    bumpScale: 0.0014,
    roughness: 0.84,
    metalness: 0.0,
  });

  const poloBack = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: poloBackMap,
    bumpMap: fabricBump,
    bumpScale: 0.0014,
    roughness: 0.84,
    metalness: 0.0,
  });

  const poloSleeve = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: poloSleeveMap,
    bumpMap: fabricBump,
    bumpScale: 0.0014,
    roughness: 0.84,
    metalness: 0.0,
  });

  const poloTrimBlack = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    bumpMap: fabricBump,
    bumpScale: 0.002,
    roughness: 0.88,
    metalness: 0.0,
  });

  const button = new THREE.MeshStandardMaterial({
    color: 0x4b515c,
    roughness: 0.32,
    metalness: 0.25,
  });

  const denim = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: denimMap,
    bumpMap: denimBump,
    bumpScale: 0.0022,
    roughness: 0.86,
    metalness: 0.0,
  });

  const denimStitch = new THREE.MeshStandardMaterial({
    color: 0xc87d3b,
    roughness: 0.78,
    metalness: 0.0,
  });

  const beltLeather = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: beltLeatherMap,
    bumpMap: leatherBump,
    bumpScale: 0.0022,
    roughness: 0.5,
    metalness: 0.04,
  });

  const pouchLeather = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pouchLeatherMap,
    bumpMap: leatherBump,
    bumpScale: 0.0025,
    roughness: 0.54,
    metalness: 0.04,
  });

  const bootLeather = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bootLeatherMap,
    bumpMap: leatherBump,
    bumpScale: 0.0022,
    roughness: 0.48,
    metalness: 0.05,
  });

  const bootSole = new THREE.MeshStandardMaterial({
    color: 0x1f1e1f,
    roughness: 0.92,
    metalness: 0.0,
  });

  const bootLace = new THREE.MeshStandardMaterial({
    color: 0x3b2418,
    roughness: 0.78,
    metalness: 0.0,
  });

  const metalBuckle = new THREE.MeshStandardMaterial({
    color: 0xcfd5de,
    roughness: 0.24,
    metalness: 0.88,
  });

  const toolSteel = new THREE.MeshStandardMaterial({
    color: 0xb9c0ca,
    roughness: 0.26,
    metalness: 0.86,
  });

  const toolGripOrange = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.36,
    metalness: 0.02,
  });

  const toolGripYellow = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.02,
  });

  const toolGripRed = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.02,
  });

  const toolGripDark = new THREE.MeshStandardMaterial({
    color: 0x2a2d34,
    roughness: 0.45,
    metalness: 0.08,
  });

  const allMaterials: THREE.Material[] = [
    skin,
    skinBlush,
    lip,
    mouthInterior,
    teeth,
    tongue,
    hair,
    eyebrow,
    mustache,
    eyeSclera,
    eyeIris,
    eyelash,
    poloFront,
    poloBack,
    poloSleeve,
    poloTrimBlack,
    button,
    denim,
    denimStitch,
    beltLeather,
    pouchLeather,
    bootLeather,
    bootSole,
    bootLace,
    metalBuckle,
    toolSteel,
    toolGripOrange,
    toolGripYellow,
    toolGripRed,
    toolGripDark,
  ];

  return {
    skin,
    skinBlush,
    lip,
    mouthInterior,
    teeth,
    tongue,
    hair,
    eyebrow,
    mustache,
    eyeSclera,
    eyeIris,
    eyelash,
    poloFront,
    poloBack,
    poloSleeve,
    poloTrimBlack,
    button,
    denim,
    denimStitch,
    beltLeather,
    pouchLeather,
    bootLeather,
    bootSole,
    bootLace,
    metalBuckle,
    toolSteel,
    toolGripOrange,
    toolGripYellow,
    toolGripRed,
    toolGripDark,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
