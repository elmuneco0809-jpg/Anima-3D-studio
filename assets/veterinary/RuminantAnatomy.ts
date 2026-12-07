/**
 * RuminantAnatomy.ts
 * Differentiated 3D procedural anatomy for the adult cow (Bos taurus):
 * - Artiodactyl unguligrade skeleton (~1.48 m withers height, ~2.18 m length):
 *   broad horned bovine skull with upper dental pad (no upper incisors), wide barrel 13-rib cage,
 *   prominent lumbar transverse processes, cloven-hoofed limbs (paired digits III & IV / pezuñas hendidas).
 * - Robust bovine musculature (neck, back, deep abdominal support, hindquarters).
 * - Four-chamber ruminant stomach:
 *   1. Rumen (huge left dorsal/ventral fermentation chamber)
 *   2. Retículo (cranial sac coordinating regurgitation)
 *   3. Omaso (spherical laminated water-absorbing chamber)
 *   4. Abomaso (true glandular stomach)
 *   + Bidirectional esophageal rumination particle flow + liver/pancreas/intestines!
 * - Mammalian lungs + diaphragm, bovine heart, brain/spinal cord, lobulated bovine kidneys + bladder.
 */

import * as THREE from 'three';
import type { VeterinaryMaterialBank } from './VeterinaryMaterials';
import {
  addPartMesh,
  buildSculptedAnimalHeart,
  createFlowTrack,
  createTubeAlongPoints,
  registerOrganGroup,
  snapshotRestRotations,
  type LimbJointChain,
  type VeterinaryJointHierarchy,
  type VeterinarySpeciesBuild,
} from './VeterinaryTypes';

export function buildRuminantAnatomy(
  materials: VeterinaryMaterialBank,
  particleBudget: number,
): VeterinarySpeciesBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};
  const skinGroups: THREE.Group[] = [];
  const coatGroups: THREE.Group[] = [];
  const adiposeGroups: THREE.Group[] = [];
  const activeMuscleMeshes: THREE.Mesh[] = [];

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'ruminant_anatomy_root';

  const boneMat = materials.get('bone');
  const cartMat = materials.get('bone_cartilage');
  const toothMat = materials.get('tooth');
  const hoofMat = materials.get('hoof');
  const skinMat = materials.get('skin');
  const coatMat = materials.get('coat');
  const coatAccentMat = materials.get('coat_accent');
  const adiposeMat = materials.get('adipose');
  const muscleSupMat = materials.get('muscle_superficial');
  const muscleActMat = materials.get('muscle_active');
  const muscleDeepMat = materials.get('muscle_deep');

  // Heavy deep-chested cow trunk at y=1.18 (withers ~1.48m, hooves flush at y=0.0)
  const rootPivot = new THREE.Group();
  rootPivot.position.set(0, 1.18, -0.02);
  bodyRoot.add(rootPivot);

  const spineFrontPivot = new THREE.Group();
  spineFrontPivot.position.set(0, 0.02, 0.24);
  rootPivot.add(spineFrontPivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.04, 0.44);
  spineFrontPivot.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.14, 0.34);
  headPivot.rotation.x = 0.32;
  neckPivot.add(headPivot);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.085, 0.04);
  headPivot.add(jawPivot);

  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = rootPivot;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.06 : -0.15, i === 0 ? -0.66 : -0.02);
    seg.rotation.x = i === 0 ? -0.18 : -0.06;
    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  function buildClovenHoofGroup(): THREE.Group {
    const g = new THREE.Group();
    // Paired digits III & IV (artiodactyl pezuñas hendidas)
    for (const d of [-1, 1]) {
      addPartMesh(g, new THREE.CapsuleGeometry(0.015, 0.085, 5, 8), boneMat, [d * 0.024, -0.055, 0.024], [-0.4, 0, 0], undefined, disposables);
      addPartMesh(g, new THREE.CylinderGeometry(0.022, 0.032, 0.075, 10), hoofMat, [d * 0.026, -0.125, 0.055], [0.16, 0, 0], [0.85, 1, 1.25], disposables);
    }
    // Dewclaws (pezuñas accesorias caudales)
    for (const d of [-1, 1]) {
      addPartMesh(g, new THREE.ConeGeometry(0.012, 0.032, 6), hoofMat, [d * 0.022, -0.03, -0.035], [-2.5, 0, 0], undefined, disposables);
    }
    return g;
  }

  function buildBovineForelimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group();
    upper.position.set(side * 0.25, -0.06, 0.3);
    spineFrontPivot.add(upper);

    const mid = new THREE.Group();
    mid.position.set(0, -0.29, -0.1);
    upper.add(mid);

    const lower = new THREE.Group();
    lower.position.set(0, -0.37, 0.02);
    mid.add(lower);

    const distal = new THREE.Group();
    distal.position.set(0, -0.28, 0.0);
    lower.add(distal);

    const humG = new THREE.Group();
    addPartMesh(humG, new THREE.CapsuleGeometry(0.04, 0.25, 6, 10), boneMat, [0, -0.145, -0.048], [0.34, 0, 0], undefined, disposables);
    upper.add(humG);

    const radG = new THREE.Group();
    addPartMesh(radG, new THREE.CapsuleGeometry(0.032, 0.34, 6, 10), boneMat, [0, -0.185, 0.01], [-0.04, 0, 0], undefined, disposables);
    mid.add(radG);

    const canG = new THREE.Group();
    addPartMesh(canG, new THREE.BoxGeometry(0.072, 0.06, 0.06), boneMat, [0, 0, 0], undefined, undefined, disposables);
    addPartMesh(canG, new THREE.CylinderGeometry(0.026, 0.025, 0.25, 10), boneMat, [0, -0.14, 0], undefined, [1.15, 1, 0.9], disposables);
    lower.add(canG);

    const hoofG = buildClovenHoofGroup();
    distal.add(hoofG);

    registerOrganGroup(organGroups, 'extremidades_anteriores', humG);
    registerOrganGroup(organGroups, 'extremidades_anteriores', radG);
    registerOrganGroup(organGroups, 'extremidades_anteriores', canG);
    registerOrganGroup(organGroups, 'pezunas_hendidas', hoofG);

    const m1 = new THREE.Group();
    const tri = addPartMesh(m1, new THREE.CapsuleGeometry(0.078, 0.23, 6, 10), muscleActMat, [0, -0.13, -0.07], [0.32, 0, 0], undefined, disposables);
    activeMuscleMeshes.push(tri);
    upper.add(m1);
    registerOrganGroup(organGroups, 'musculos_extremidades', m1);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.014],
      [coatGroups, coatMat, 0.026],
    ] as const) {
      const s1 = new THREE.Group();
      addPartMesh(s1, new THREE.CapsuleGeometry(0.088 + bias, 0.24, 6, 10), mat, [0, -0.14, -0.045], [0.34, 0, 0], undefined, disposables);
      upper.add(s1);
      arr.push(s1);
      const s2 = new THREE.Group();
      addPartMesh(s2, new THREE.CapsuleGeometry(0.056 + bias * 0.8, 0.32, 6, 10), mat, [0, -0.18, 0.01], [-0.04, 0, 0], undefined, disposables);
      mid.add(s2);
      arr.push(s2);
      const s3 = new THREE.Group();
      addPartMesh(s3, new THREE.CylinderGeometry(0.04 + bias * 0.5, 0.036 + bias * 0.5, 0.25, 10), mat, [0, -0.14, 0], undefined, undefined, disposables);
      lower.add(s3);
      arr.push(s3);
    }

    return { upper, mid, lower, distal };
  }

  function buildBovineHindlimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group();
    upper.position.set(side * 0.24, -0.02, -0.5);
    rootPivot.add(upper);

    const mid = new THREE.Group();
    mid.position.set(0, -0.32, 0.12);
    upper.add(mid);

    const lower = new THREE.Group();
    lower.position.set(0, -0.36, -0.14);
    mid.add(lower);

    const distal = new THREE.Group();
    distal.position.set(0, -0.3, 0.02);
    lower.add(distal);

    const femG = new THREE.Group();
    addPartMesh(femG, new THREE.CapsuleGeometry(0.044, 0.3, 6, 10), boneMat, [0, -0.16, 0.06], [-0.35, 0, 0], undefined, disposables);
    upper.add(femG);

    const tibG = new THREE.Group();
    addPartMesh(tibG, new THREE.CapsuleGeometry(0.034, 0.34, 6, 10), boneMat, [0, -0.18, -0.068], [0.36, 0, 0], undefined, disposables);
    mid.add(tibG);

    const hockG = new THREE.Group();
    addPartMesh(hockG, new THREE.CapsuleGeometry(0.024, 0.09, 5, 8), boneMat, [0, 0.03, -0.042], [0.7, 0, 0], undefined, disposables);
    addPartMesh(hockG, new THREE.CylinderGeometry(0.026, 0.024, 0.27, 10), boneMat, [0, -0.15, 0.008], [-0.05, 0, 0], [1.15, 1, 0.9], disposables);
    lower.add(hockG);

    const hoofG = buildClovenHoofGroup();
    distal.add(hoofG);

    registerOrganGroup(organGroups, 'extremidades_posteriores', femG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', tibG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', hockG);
    registerOrganGroup(organGroups, 'pezunas_hendidas', hoofG);

    const mThigh = new THREE.Group();
    const glut = addPartMesh(mThigh, new THREE.SphereGeometry(0.15, 12, 10), muscleActMat, [side * 0.02, -0.08, -0.02], undefined, [0.9, 1.35, 1.3], disposables);
    activeMuscleMeshes.push(glut);
    upper.add(mThigh);
    registerOrganGroup(organGroups, 'musculos_extremidades', mThigh);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.014],
      [coatGroups, coatMat, 0.026],
    ] as const) {
      const s1 = new THREE.Group();
      addPartMesh(s1, new THREE.SphereGeometry(0.16 + bias, 12, 10), mat, [0, -0.11, 0.01], undefined, [0.9, 1.4, 1.25], disposables);
      upper.add(s1);
      arr.push(s1);
      const s2 = new THREE.Group();
      addPartMesh(s2, new THREE.CapsuleGeometry(0.058 + bias * 0.8, 0.3, 6, 10), mat, [0, -0.17, -0.068], [0.36, 0, 0], undefined, disposables);
      mid.add(s2);
      arr.push(s2);
      const s3 = new THREE.Group();
      addPartMesh(s3, new THREE.CylinderGeometry(0.04 + bias * 0.5, 0.036 + bias * 0.5, 0.27, 10), mat, [0, -0.15, 0.008], [-0.05, 0, 0], undefined, disposables);
      lower.add(s3);
      arr.push(s3);
    }

    return { upper, mid, lower, distal };
  }

  const frontLeft = buildBovineForelimb(1);
  const frontRight = buildBovineForelimb(-1);
  const backLeft = buildBovineHindlimb(1);
  const backRight = buildBovineHindlimb(-1);

  // Broad Bovine Skull with Horn Cores + Dental Pad (no upper incisors!) + Selenodont Molars
  const skullG = new THREE.Group();
  addPartMesh(skullG, new THREE.BoxGeometry(0.22, 0.19, 0.24), boneMat, [0, 0.05, -0.02], undefined, undefined, disposables);
  addPartMesh(skullG, new THREE.CylinderGeometry(0.088, 0.115, 0.26, 12), boneMat, [0, -0.01, 0.18], [Math.PI / 2, 0, 0], [1.05, 1, 0.82], disposables);
  // Curved horn cores
  for (const s of [-1, 1]) {
    const horn = createTubeAlongPoints(
      [
        [s * 0.1, 0.13, -0.06],
        [s * 0.2, 0.18, -0.04],
        [s * 0.24, 0.26, 0.04],
      ],
      0.024,
      10,
      8,
      hoofMat,
      disposables,
    );
    skullG.add(horn.mesh);
    // Upper molars (no upper incisors — dental pad anteriorly)
    addPartMesh(skullG, new THREE.BoxGeometry(0.028, 0.034, 0.13), toothMat, [s * 0.068, -0.058, 0.12], undefined, undefined, disposables);
  }
  headPivot.add(skullG);
  registerOrganGroup(organGroups, 'craneo', skullG);

  const jawG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(jawG, new THREE.CapsuleGeometry(0.026, 0.28, 5, 8), boneMat, [s * 0.062, -0.02, 0.14], [Math.PI / 2, 0, s * -0.08], undefined, disposables);
    addPartMesh(jawG, new THREE.BoxGeometry(0.026, 0.032, 0.13), toothMat, [s * 0.058, 0.015, 0.11], undefined, undefined, disposables);
  }
  // Lower incisors meeting upper dental pad
  addPartMesh(jawG, new THREE.BoxGeometry(0.085, 0.026, 0.022), toothMat, [0, 0.015, 0.28], [-0.35, 0, 0], undefined, disposables);
  jawPivot.add(jawG);
  registerOrganGroup(organGroups, 'mandibula', jawG);

  // Spine (cervical + broad flat-ribbed thorax + wide lumbar transverse processes)
  const spineNeckG = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    addPartMesh(spineNeckG, new THREE.CylinderGeometry(0.048, 0.05, 0.06, 8), boneMat, [0, 0.02 + t * 0.13, t * 0.32], [1.18, 0, 0], undefined, disposables);
  }
  neckPivot.add(spineNeckG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineNeckG);

  const spineTrunkG = new THREE.Group();
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const z = -0.58 + t * 1.24;
    const y = 0.19;
    addPartMesh(spineTrunkG, new THREE.CylinderGeometry(0.046, 0.048, 0.085, 8), boneMat, [0, y, z], [Math.PI / 2, 0, 0], undefined, disposables);
    addPartMesh(spineTrunkG, new THREE.BoxGeometry(0.022, 0.11, 0.03), boneMat, [0, y + 0.065, z], [-0.15, 0, 0], undefined, disposables);
    // Wide bovine lumbar transverse processes
    if (i < 5) {
      addPartMesh(spineTrunkG, new THREE.BoxGeometry(0.28, 0.016, 0.036), boneMat, [0, y - 0.01, z], undefined, undefined, disposables);
    }
  }
  rootPivot.add(spineTrunkG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineTrunkG);

  for (let i = 0; i < tailSegments.length; i++) {
    const tg = new THREE.Group();
    const r = 0.022 - i * 0.004;
    addPartMesh(tg, new THREE.CylinderGeometry(r * 0.85, r, 0.14, 7), boneMat, [0, -0.07, 0], undefined, undefined, disposables);
    tailSegments[i].add(tg);
    registerOrganGroup(organGroups, 'vertebras_caudales', tg);

    const sh = new THREE.Group();
    addPartMesh(sh, new THREE.CapsuleGeometry(r + 0.012, 0.13, 5, 8), i === 3 ? coatAccentMat : coatMat, [0, -0.07, 0], undefined, undefined, disposables);
    tailSegments[i].add(sh);
    coatGroups.push(sh);
  }

  // Broad 13-pair bovine barrel ribcage + sternum + scapulae + wide angular pelvis
  const ribsG = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const z = 0.42 - t * 0.72;
    const w = 0.26 + Math.sin(t * Math.PI) * 0.14;
    const d = 0.42 + Math.sin(t * Math.PI * 0.85) * 0.16;
    for (const s of [-1, 1]) {
      ribsG.add(
        createTubeAlongPoints(
          [
            [s * 0.038, 0.19, z],
            [s * w, -0.04, z - 0.02],
            [s * w * 0.82, -d + 0.12, z + 0.02],
            [s * 0.04, -d + 0.1, z + 0.04],
          ],
          0.015,
          12,
          6,
          boneMat,
          disposables,
        ).mesh,
      );
    }
  }
  addPartMesh(ribsG, new THREE.CapsuleGeometry(0.03, 0.56, 6, 8), cartMat, [0, -0.36, 0.16], [Math.PI / 2 - 0.08, 0, 0], undefined, disposables);
  spineFrontPivot.add(ribsG);
  registerOrganGroup(organGroups, 'costillas_esternon', ribsG);

  const scapG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(scapG, new THREE.BoxGeometry(0.028, 0.36, 0.19), boneMat, [s * 0.25, 0.08, 0.24], [-0.4, 0, s * -0.1], undefined, disposables);
  }
  spineFrontPivot.add(scapG);
  registerOrganGroup(organGroups, 'cintura_escapular', scapG);

  const pelvG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(pelvG, new THREE.BoxGeometry(0.04, 0.16, 0.4), boneMat, [s * 0.21, 0.08, -0.48], [0.22, s * 0.12, 0], undefined, disposables);
  }
  rootPivot.add(pelvG);
  registerOrganGroup(organGroups, 'pelvis', pelvG);

  // Musculature
  const mNeckG = new THREE.Group();
  addPartMesh(mNeckG, new THREE.CapsuleGeometry(0.15, 0.32, 6, 12), muscleSupMat, [0, 0.06, 0.16], [1.18, 0, 0], [0.85, 1, 1.2], disposables);
  for (const s of [-1, 1]) {
    const masseter = addPartMesh(mNeckG, new THREE.SphereGeometry(0.062, 10, 8), muscleActMat, [s * 0.11, 0.12, 0.38], undefined, [0.7, 0.9, 1.2], disposables);
    activeMuscleMeshes.push(masseter);
  }
  neckPivot.add(mNeckG);
  registerOrganGroup(organGroups, 'musculos_cuello_mandibula', mNeckG);

  const mBackG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mBackG, new THREE.SphereGeometry(0.18, 12, 10), muscleSupMat, [s * 0.24, 0.0, 0.14], undefined, [0.55, 1.1, 2.2], disposables);
  }
  spineFrontPivot.add(mBackG);
  registerOrganGroup(organGroups, 'musculos_espalda_torax', mBackG);

  const mAbdG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mAbdG, new THREE.SphereGeometry(0.24, 12, 10), muscleDeepMat, [s * 0.24, -0.14, -0.16], undefined, [0.52, 1.05, 1.9], disposables);
  }
  rootPivot.add(mAbdG);
  registerOrganGroup(organGroups, 'musculos_abdomen', mAbdG);

  const mDeepG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mDeepG, new THREE.CapsuleGeometry(0.06, 0.94, 6, 8), muscleDeepMat, [s * 0.08, 0.2, 0.02], [Math.PI / 2, 0, 0], undefined, disposables);
  }
  rootPivot.add(mDeepG);
  registerOrganGroup(organGroups, 'musculos_profundos', mDeepG);

  // Outer Shells (Adipose, Skin, Bovine Coat with Holstein dark patches & ears)
  for (const [arr, mat, bias, isCoat] of [
    [adiposeGroups, adiposeMat, 0.006, false],
    [skinGroups, skinMat, 0.022, false],
    [coatGroups, coatMat, 0.044, true],
  ] as const) {
    const tr = new THREE.Group();
    addPartMesh(tr, new THREE.CapsuleGeometry(0.37 + bias, 0.9, 8, 16), mat, [0, -0.07, 0.02], [Math.PI / 2, 0, 0], [0.98, 1, 1.12], disposables);
    if (isCoat) {
      // Distinctive Holstein-style dark spots on outer coat
      addPartMesh(tr, new THREE.SphereGeometry(0.24, 10, 8), coatAccentMat, [0.22, 0.06, -0.1], undefined, [0.85, 0.95, 1.3], disposables);
      addPartMesh(tr, new THREE.SphereGeometry(0.22, 10, 8), coatAccentMat, [-0.22, 0.02, 0.2], undefined, [0.85, 0.95, 1.2], disposables);
    }
    rootPivot.add(tr);
    arr.push(tr);

    const nk = new THREE.Group();
    addPartMesh(nk, new THREE.CapsuleGeometry(0.17 + bias * 0.8, 0.34, 6, 12), mat, [0, 0.05, 0.16], [1.18, 0, 0], [0.85, 1, 1.25], disposables);
    neckPivot.add(nk);
    arr.push(nk);

    const hd = new THREE.Group();
    addPartMesh(hd, new THREE.BoxGeometry(0.25 + bias, 0.22 + bias, 0.28), mat, [0, 0.04, 0.0], undefined, undefined, disposables);
    addPartMesh(hd, new THREE.CylinderGeometry(0.105 + bias * 0.4, 0.13 + bias * 0.5, 0.28, 12), mat, [0, -0.02, 0.2], [Math.PI / 2, 0, 0], [1.1, 1, 0.85], disposables);
    if (isCoat) {
      for (const s of [-1, 1]) {
        addPartMesh(hd, new THREE.SphereGeometry(0.055, 8, 8), coatAccentMat, [s * 0.18, 0.08, -0.05], [0, 0, s * -0.45], [1.5, 0.45, 0.75], disposables);
      }
    }
    headPivot.add(hd);
    arr.push(hd);
  }

  // --- FOUR-CHAMBER RUMINANT DIGESTIVE SYSTEM (Rumen, Retículo, Omaso, Abomaso) ---
  const esophG = new THREE.Group();
  esophG.add(
    createTubeAlongPoints(
      [
        [0, 0.16, 0.92],
        [0, 0.08, 0.64],
        [0.04, 0.01, 0.34],
        [0.08, -0.04, 0.1],
      ],
      0.025,
      18,
      8,
      materials.get('esophagus'),
      disposables,
    ).mesh,
  );
  rootPivot.add(esophG);
  registerOrganGroup(organGroups, 'esofago', esophG);

  // 1. RUMEN (enormous left dorsal & ventral sacs — +X is animal's left!)
  const rumenGroup = new THREE.Group();
  addPartMesh(rumenGroup, new THREE.SphereGeometry(0.25, 16, 14), materials.get('rumen'), [0.14, -0.04, -0.18], [0, 0.12, 0], [0.88, 0.95, 1.65], disposables);
  addPartMesh(rumenGroup, new THREE.SphereGeometry(0.2, 14, 12), materials.get('rumen'), [0.13, -0.22, -0.16], undefined, [0.86, 0.78, 1.48], disposables);
  rootPivot.add(rumenGroup);
  registerOrganGroup(organGroups, 'rumen', rumenGroup);

  // 2. RETÍCULO (cranial honeycomb sac adjacent to diaphragm)
  const retG = new THREE.Group();
  addPartMesh(retG, new THREE.SphereGeometry(0.115, 14, 12), materials.get('reticulum'), [0.06, -0.16, 0.16], undefined, [1.0, 1.05, 0.92], disposables);
  rootPivot.add(retG);
  registerOrganGroup(organGroups, 'reticulo', retG);

  // 3. OMASO (spherical laminated chamber on right-ventral side)
  const omaG = new THREE.Group();
  addPartMesh(omaG, new THREE.SphereGeometry(0.125, 14, 12), materials.get('omasum'), [-0.11, -0.13, 0.08], undefined, [0.96, 1.02, 1.05], disposables);
  rootPivot.add(omaG);
  registerOrganGroup(organGroups, 'omaso', omaG);

  // 4. ABOMASO (true glandular stomach curving ventrally along right floor)
  const aboG = new THREE.Group();
  aboG.add(
    createTubeAlongPoints(
      [
        [-0.1, -0.22, 0.12],
        [-0.08, -0.32, 0.0],
        [-0.12, -0.29, -0.18],
        [-0.16, -0.18, -0.22],
      ],
      0.068,
      18,
      10,
      materials.get('abomasum'),
      disposables,
    ).mesh,
  );
  rootPivot.add(aboG);
  registerOrganGroup(organGroups, 'abomaso', aboG);

  // Liver (displaced entirely to the right side by the huge left rumen!)
  const livG = new THREE.Group();
  addPartMesh(livG, new THREE.SphereGeometry(0.13, 14, 10), materials.get('liver'), [-0.18, -0.02, 0.14], [0, 0, -0.32], [0.75, 1.15, 1.15], disposables);
  rootPivot.add(livG);
  registerOrganGroup(organGroups, 'higado', livG);

  const pancG = new THREE.Group();
  addPartMesh(pancG, new THREE.CapsuleGeometry(0.024, 0.14, 5, 8), materials.get('pancreas'), [-0.14, -0.04, -0.08], [0.3, 0.4, 1.0], undefined, disposables);
  rootPivot.add(pancG);
  registerOrganGroup(organGroups, 'pancreas', pancG);

  // Intestines pushed to the right caudal quadrant
  const siG = new THREE.Group();
  const siPts: [number, number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    siPts.push([-0.14 + Math.sin(t * Math.PI * 5) * 0.055, -0.14 + Math.cos(t * Math.PI * 4) * 0.05, -0.2 - t * 0.28]);
  }
  siG.add(createTubeAlongPoints(siPts, 0.022, 28, 7, materials.get('small_intestine'), disposables).mesh);
  rootPivot.add(siG);
  registerOrganGroup(organGroups, 'intestino_delgado', siG);

  const liG = new THREE.Group();
  liG.add(
    createTubeAlongPoints(
      [
        [-0.14, -0.05, -0.34],
        [-0.1, 0.01, -0.44],
        [0, 0.02, -0.56],
        [0, 0.02, -0.66],
      ],
      0.036,
      18,
      8,
      materials.get('large_intestine'),
      disposables,
    ).mesh,
  );
  rootPivot.add(liG);
  registerOrganGroup(organGroups, 'intestino_grueso', liG);

  // Full 4-chamber ruminant digestive path: Esophagus -> Rumen -> Retículo -> Omaso -> Abomaso -> Intestines
  const digestiveFlow = createFlowTrack(
    [
      [0, 0.16, 0.9],
      [0.06, 0.0, 0.25],
      [0.14, -0.04, -0.18],
      [0.12, -0.22, -0.12],
      [0.06, -0.16, 0.16],
      [-0.11, -0.13, 0.08],
      [-0.08, -0.31, -0.04],
      [-0.14, -0.14, -0.34],
      [0, 0.02, -0.64],
    ],
    Math.max(12, Math.floor(particleBudget * 0.65)),
    0.022,
    materials.get('bolus'),
    rootPivot,
    disposables,
  );

  // Dedicated bidirectional Rumia path (Retículo <-> Esófago <-> Boca)
  const ruminationFlow = createFlowTrack(
    [
      [0.06, -0.15, 0.16],
      [0.04, -0.03, 0.24],
      [0.02, 0.04, 0.52],
      [0, 0.14, 0.88],
      [0, 0.12, 1.04],
    ],
    Math.max(8, Math.floor(particleBudget * 0.4)),
    0.024,
    materials.get('fermentation_particle'),
    rootPivot,
    disposables,
  );

  // Respiratory
  const trG = new THREE.Group();
  trG.add(createTubeAlongPoints([[0, 0.13, 0.92], [0, 0.05, 0.65], [0, -0.05, 0.42]], 0.03, 14, 8, materials.get('trachea'), disposables).mesh);
  rootPivot.add(trG);
  registerOrganGroup(organGroups, 'traquea', trG);

  const lungsGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(lungsGroup, new THREE.SphereGeometry(0.135, 14, 12), materials.get('lung'), [s * 0.125, -0.03, 0.36], [0.14, 0, 0], [0.78, 1.05, 1.65], disposables);
  }
  rootPivot.add(lungsGroup);
  registerOrganGroup(organGroups, 'pulmones', lungsGroup);

  const diaphragmGroup = new THREE.Group();
  addPartMesh(diaphragmGroup, new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), materials.get('diaphragm'), [0, -0.09, 0.23], [-Math.PI / 2, 0, 0], [0.98, 0.55, 1.15], disposables);
  rootPivot.add(diaphragmGroup);
  registerOrganGroup(organGroups, 'diafragma', diaphragmGroup);

  // Circulatory
  const heartGroup = buildSculptedAnimalHeart(0.165, materials.get('heart'), materials.get('artery'), materials.get('vein'), disposables);
  heartGroup.position.set(0.02, -0.2, 0.44);
  rootPivot.add(heartGroup);
  registerOrganGroup(organGroups, 'corazon', heartGroup);

  const vesselsG = new THREE.Group();
  const aortaPts: [number, number, number][] = [[0.02, -0.1, 0.44], [0.015, 0.08, 0.36], [0.01, 0.08, -0.08], [0.01, 0.04, -0.48]];
  const cavaPts: [number, number, number][] = [[-0.035, 0.0, -0.46], [-0.035, 0.02, -0.06], [-0.035, -0.15, 0.44]];
  vesselsG.add(createTubeAlongPoints(aortaPts, 0.022, 16, 7, materials.get('artery'), disposables).mesh);
  vesselsG.add(createTubeAlongPoints(cavaPts, 0.022, 16, 7, materials.get('vein'), disposables).mesh);
  rootPivot.add(vesselsG);
  registerOrganGroup(organGroups, 'vasos_sanguineos', vesselsG);

  const arterialFlow = createFlowTrack(aortaPts, Math.max(8, Math.floor(particleBudget * 0.5)), 0.018, materials.get('blood_oxygenated'), rootPivot, disposables);
  const venousFlow = createFlowTrack(cavaPts, Math.max(8, Math.floor(particleBudget * 0.5)), 0.018, materials.get('blood_deoxygenated'), rootPivot, disposables);

  // Nervous
  const brainG = new THREE.Group();
  addPartMesh(brainG, new THREE.SphereGeometry(0.068, 12, 10), materials.get('brain'), [0, 0.055, -0.01], undefined, [1.0, 0.86, 1.18], disposables);
  addPartMesh(brainG, new THREE.SphereGeometry(0.036, 10, 8), materials.get('cerebellum'), [0, 0.03, -0.075], undefined, [1.1, 0.82, 0.9], disposables);
  headPivot.add(brainG);
  registerOrganGroup(organGroups, 'cerebro', brainG);

  const cordG = new THREE.Group();
  const cordPts: [number, number, number][] = [[0, 0.22, 0.9], [0, 0.16, 0.62], [0, 0.19, 0.32], [0, 0.19, -0.1], [0, 0.16, -0.56]];
  cordG.add(createTubeAlongPoints(cordPts, 0.016, 20, 6, materials.get('spinal_cord'), disposables).mesh);
  for (const s of [-1, 1]) {
    cordG.add(createTubeAlongPoints([[0, 0.16, -0.45], [s * 0.22, -0.02, -0.5], [s * 0.24, -0.42, -0.38]], 0.009, 10, 5, materials.get('nerve'), disposables).mesh);
  }
  rootPivot.add(cordG);
  registerOrganGroup(organGroups, 'medula_nervios', cordG);

  const nervousFlow = createFlowTrack(
    [[0, 0.22, 0.9], [0, 0.19, 0.32], [0, 0.16, -0.45], [0.22, -0.02, -0.5], [0.24, -0.42, -0.38]],
    Math.max(8, Math.floor(particleBudget * 0.45)),
    0.017,
    materials.get('neural_pulse'),
    rootPivot,
    disposables,
  );

  // Urinary: DISTINCTIVE LOBULATED BOVINE KIDNEYS!
  const kidG = new THREE.Group();
  for (const [kx, ky, kz] of [[-0.08, 0.08, -0.18], [-0.04, 0.06, -0.34]] as const) {
    // Cluster of lobules (characteristic of Bos taurus!)
    for (let l = 0; l < 6; l++) {
      const a = (l / 6) * Math.PI * 2;
      addPartMesh(kidG, new THREE.SphereGeometry(0.026, 8, 6), materials.get('kidney'), [kx + Math.cos(a) * 0.024, ky + Math.sin(a) * 0.016, kz + Math.sin(a * 2) * 0.032], undefined, undefined, disposables);
    }
  }
  rootPivot.add(kidG);
  registerOrganGroup(organGroups, 'rinones', kidG);

  const bladG = new THREE.Group();
  addPartMesh(bladG, new THREE.SphereGeometry(0.072, 12, 10), materials.get('bladder'), [0, -0.08, -0.52], undefined, [0.95, 0.88, 1.18], disposables);
  bladG.add(createTubeAlongPoints([[-0.08, 0.06, -0.18], [-0.04, -0.02, -0.36], [0, -0.08, -0.52]], 0.009, 8, 5, materials.get('ureter'), disposables).mesh);
  bladG.add(createTubeAlongPoints([[-0.04, 0.05, -0.34], [-0.02, -0.03, -0.43], [0, -0.08, -0.52]], 0.009, 8, 5, materials.get('ureter'), disposables).mesh);
  rootPivot.add(bladG);
  registerOrganGroup(organGroups, 'vejiga_ureteres', bladG);

  const urinaryFlow = createFlowTrack(
    [[-0.08, 0.06, -0.18], [-0.04, -0.02, -0.36], [0, -0.08, -0.52], [0, -0.1, -0.64]],
    Math.max(6, Math.floor(particleBudget * 0.35)),
    0.015,
    materials.get('urine_particle'),
    rootPivot,
    disposables,
  );

  const joints: VeterinaryJointHierarchy = {
    rootPivot,
    spineFrontPivot,
    neckPivot,
    headPivot,
    jawPivot,
    tailSegments,
    frontLeft,
    frontRight,
    backLeft,
    backRight,
    baseRootY: 1.18,
    restRotations: new Map(),
  };
  snapshotRestRotations(joints);

  return {
    species: 'vaca',
    bodyRoot,
    joints,
    organGroups,
    skinGroups,
    coatGroups,
    adiposeGroups,
    heartGroup,
    lungsGroup,
    diaphragmGroup,
    rumenGroup,
    activeMuscleMeshes,
    arterialFlow,
    venousFlow,
    digestiveFlow,
    ruminationFlow,
    nervousFlow,
    urinaryFlow,
    heightMeters: 1.48,
    bodyLengthMeters: 2.18,
    bodyWidthMeters: 0.82,
    disposables,
  };
}
