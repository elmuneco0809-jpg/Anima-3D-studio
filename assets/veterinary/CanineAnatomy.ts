/**
 * CanineAnatomy.ts
 * Differentiated 3D procedural anatomy for the adult domestic dog (Canis lupus familiaris):
 * - Digitigrade skeleton (mesocephalic skull, carnassial dentition, 13 rib pairs, deep chest, tail)
 * - Canine locomotion musculature (neck/jaw, back/thorax, abdomen, fore/hindlimbs, tail)
 * - Carnivore-omnivore monogastric digestive tract
 * - Mammalian lungs + diaphragm, 4-chamber heart + circulation, canine brain + olfactory bulbs,
 *   kidneys + ureters + bladder + urethra.
 * - Magnified sensory models: Oído canino (L-shaped canal) & Nariz canina (turbinates).
 *
 * Coordinate convention: +Z = cranial (forward), +Y = dorsal (up), +X = animal's left.
 * Standing height ~0.62 m at shoulder, body length ~0.96 m.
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
  type FlowTrack,
  type LimbJointChain,
  type VeterinaryJointHierarchy,
  type VeterinarySpeciesBuild,
} from './VeterinaryTypes';

export function buildCanineAnatomy(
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
  bodyRoot.name = 'canine_anatomy_root';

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

  // --- Articulated Joint Hierarchy (real adult medium dog meters) ---
  // Pelvis sits at y=0.52, z=-0.20; thorax center at z=+0.14; paws at y=0.0
  const rootPivot = new THREE.Group();
  rootPivot.position.set(0, 0.52, -0.02);
  bodyRoot.add(rootPivot);

  const spineFrontPivot = new THREE.Group();
  spineFrontPivot.position.set(0, 0.01, 0.1);
  rootPivot.add(spineFrontPivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.04, 0.2);
  spineFrontPivot.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.14, 0.11);
  neckPivot.add(headPivot);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.036, 0.02);
  headPivot.add(jawPivot);

  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = rootPivot;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.01 : 0.014, i === 0 ? -0.25 : -0.075);
    seg.rotation.x = i === 0 ? 0.25 : 0.14;
    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  // Build Digitigrade Forelimbs & Hindlimbs
  function buildCanineForelimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group(); // shoulder joint
    upper.position.set(side * 0.088, -0.03, 0.15);
    spineFrontPivot.add(upper);

    const mid = new THREE.Group(); // elbow
    mid.position.set(0, -0.15, -0.055);
    upper.add(mid);

    const lower = new THREE.Group(); // carpus (wrist)
    lower.position.set(0, -0.18, 0.015);
    mid.add(lower);

    const distal = new THREE.Group(); // metacarpal + digitigrade paw
    distal.position.set(0, -0.095, 0.022);
    lower.add(distal);

    // Skeletal bones
    const limbBoneGroup = new THREE.Group();
    // Humerus (angled caudo-ventrally)
    addPartMesh(limbBoneGroup, new THREE.CapsuleGeometry(0.014, 0.13, 6, 10), boneMat, [0, -0.075, -0.026], [0.34, 0, 0], undefined, disposables);
    upper.add(limbBoneGroup);

    const foreBoneGroup = new THREE.Group();
    // Radius & Ulna (paired)
    addPartMesh(foreBoneGroup, new THREE.CapsuleGeometry(0.011, 0.16, 6, 10), boneMat, [0, -0.09, 0.008], [-0.07, 0, 0], undefined, disposables);
    addPartMesh(foreBoneGroup, new THREE.CapsuleGeometry(0.008, 0.15, 5, 8), boneMat, [0, -0.085, -0.01], [-0.06, 0, 0], undefined, disposables);
    // Olecranon
    addPartMesh(foreBoneGroup, new THREE.SphereGeometry(0.014, 8, 8), boneMat, [0, 0.01, -0.018], undefined, undefined, disposables);
    mid.add(foreBoneGroup);

    const carpusGroup = new THREE.Group();
    // Carpal bones + 4 vertical-angled metacarpals (digitigrade!)
    addPartMesh(carpusGroup, new THREE.SphereGeometry(0.014, 8, 8), boneMat, [0, 0, 0], undefined, [1.1, 0.75, 1.0], disposables);
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(
        carpusGroup,
        new THREE.CylinderGeometry(0.0045, 0.004, 0.09, 6),
        boneMat,
        [d * 0.008, -0.048, 0.01],
        [-0.22, 0, 0],
        undefined,
        disposables,
      );
    }
    lower.add(carpusGroup);

    const pawGroup = new THREE.Group();
    // 4 Digitigrade phalanges & claws touching ground y ~ 0
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(pawGroup, new THREE.CapsuleGeometry(0.0048, 0.032, 4, 6), boneMat, [d * 0.009, -0.015, 0.022], [1.15, 0, 0], undefined, disposables);
      addPartMesh(pawGroup, new THREE.ConeGeometry(0.0038, 0.016, 6), hoofMat, [d * 0.009, -0.025, 0.044], [1.45, 0, 0], undefined, disposables);
    }
    distal.add(pawGroup);

    registerOrganGroup(organGroups, 'extremidades_anteriores', limbBoneGroup);
    registerOrganGroup(organGroups, 'extremidades_anteriores', foreBoneGroup);
    registerOrganGroup(organGroups, 'extremidades_anteriores', carpusGroup);
    registerOrganGroup(organGroups, 'extremidades_anteriores', pawGroup);

    // Forelimb muscles (triceps, biceps, extensors)
    const mUpper = new THREE.Group();
    const tri = addPartMesh(mUpper, new THREE.CapsuleGeometry(0.024, 0.11, 6, 10), muscleActMat, [side * 0.004, -0.068, -0.038], [0.32, 0, 0], [0.95, 1, 1.2], disposables);
    activeMuscleMeshes.push(tri);
    addPartMesh(mUpper, new THREE.CapsuleGeometry(0.018, 0.1, 6, 10), muscleSupMat, [0, -0.072, -0.006], [0.32, 0, 0], undefined, disposables);
    upper.add(mUpper);
    registerOrganGroup(organGroups, 'musculos_extremidades', mUpper);

    const mFore = new THREE.Group();
    addPartMesh(mFore, new THREE.CapsuleGeometry(0.018, 0.13, 6, 10), muscleSupMat, [0, -0.075, 0.004], [-0.06, 0, 0], undefined, disposables);
    mid.add(mFore);
    registerOrganGroup(organGroups, 'musculos_extremidades', mFore);

    // Skin & Coat limb sleeves
    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.006],
      [coatGroups, coatMat, 0.013],
    ] as const) {
      const g1 = new THREE.Group();
      addPartMesh(g1, new THREE.CapsuleGeometry(0.028 + bias, 0.12, 6, 10), mat, [0, -0.072, -0.024], [0.34, 0, 0], undefined, disposables);
      upper.add(g1);
      arr.push(g1);

      const g2 = new THREE.Group();
      addPartMesh(g2, new THREE.CapsuleGeometry(0.02 + bias * 0.8, 0.16, 6, 10), mat, [0, -0.09, 0.006], [-0.07, 0, 0], undefined, disposables);
      mid.add(g2);
      arr.push(g2);

      const g3 = new THREE.Group();
      addPartMesh(g3, new THREE.CapsuleGeometry(0.016 + bias * 0.5, 0.085, 5, 8), mat, [0, -0.048, 0.01], [-0.22, 0, 0], undefined, disposables);
      lower.add(g3);
      arr.push(g3);

      const g4 = new THREE.Group();
      addPartMesh(g4, new THREE.SphereGeometry(0.024 + bias * 0.4, 10, 8), mat, [0, -0.016, 0.02], undefined, [1.0, 0.55, 1.35], disposables);
      distal.add(g4);
      arr.push(g4);
    }

    return { upper, mid, lower, distal };
  }

  function buildCanineHindlimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group(); // hip
    upper.position.set(side * 0.085, -0.02, -0.2);
    rootPivot.add(upper);

    const mid = new THREE.Group(); // stifle (knee)
    mid.position.set(0, -0.165, 0.055);
    upper.add(mid);

    const lower = new THREE.Group(); // tarsus / hock
    lower.position.set(0, -0.175, -0.07);
    mid.add(lower);

    const distal = new THREE.Group(); // metatarsal + paw
    distal.position.set(0, -0.125, 0.015);
    lower.add(distal);

    const femurG = new THREE.Group();
    addPartMesh(femurG, new THREE.CapsuleGeometry(0.016, 0.15, 6, 10), boneMat, [0, -0.082, 0.026], [-0.32, 0, 0], undefined, disposables);
    // Patella
    addPartMesh(femurG, new THREE.SphereGeometry(0.012, 8, 8), boneMat, [0, -0.16, 0.072], undefined, undefined, disposables);
    upper.add(femurG);

    const tibiaG = new THREE.Group();
    addPartMesh(tibiaG, new THREE.CapsuleGeometry(0.012, 0.165, 6, 10), boneMat, [0, -0.088, -0.034], [0.38, 0, 0], undefined, disposables);
    mid.add(tibiaG);

    const hockG = new THREE.Group();
    // Calcaneus tuber + metatarsals
    addPartMesh(hockG, new THREE.CapsuleGeometry(0.01, 0.035, 5, 8), boneMat, [0, 0.012, -0.022], [0.7, 0, 0], undefined, disposables);
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(hockG, new THREE.CylinderGeometry(0.0045, 0.004, 0.115, 6), boneMat, [d * 0.008, -0.062, 0.006], [-0.1, 0, 0], undefined, disposables);
    }
    lower.add(hockG);

    const pawG = new THREE.Group();
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(pawG, new THREE.CapsuleGeometry(0.0048, 0.032, 4, 6), boneMat, [d * 0.009, -0.014, 0.022], [1.15, 0, 0], undefined, disposables);
      addPartMesh(pawG, new THREE.ConeGeometry(0.0038, 0.016, 6), hoofMat, [d * 0.009, -0.024, 0.044], [1.45, 0, 0], undefined, disposables);
    }
    distal.add(pawG);

    registerOrganGroup(organGroups, 'extremidades_posteriores', femurG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', tibiaG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', hockG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', pawG);

    // Hindlimb muscles (gluteals, quadriceps, hamstrings, gastrocnemius)
    const mThigh = new THREE.Group();
    const quad = addPartMesh(mThigh, new THREE.CapsuleGeometry(0.032, 0.13, 6, 10), muscleActMat, [side * 0.008, -0.075, 0.025], [-0.3, 0, 0], [1.0, 1.0, 1.28], disposables);
    activeMuscleMeshes.push(quad);
    addPartMesh(mThigh, new THREE.CapsuleGeometry(0.028, 0.12, 6, 10), muscleSupMat, [side * 0.006, -0.075, -0.018], [-0.18, 0, 0], undefined, disposables);
    upper.add(mThigh);
    registerOrganGroup(organGroups, 'musculos_extremidades', mThigh);

    const mShin = new THREE.Group();
    const gastroc = addPartMesh(mShin, new THREE.CapsuleGeometry(0.02, 0.12, 6, 10), muscleActMat, [0, -0.075, -0.044], [0.36, 0, 0], undefined, disposables);
    activeMuscleMeshes.push(gastroc);
    mid.add(mShin);
    registerOrganGroup(organGroups, 'musculos_extremidades', mShin);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.006],
      [coatGroups, coatMat, 0.013],
    ] as const) {
      const g1 = new THREE.Group();
      addPartMesh(g1, new THREE.CapsuleGeometry(0.036 + bias, 0.13, 6, 10), mat, [0, -0.078, 0.015], [-0.26, 0, 0], [0.95, 1, 1.25], disposables);
      upper.add(g1);
      arr.push(g1);

      const g2 = new THREE.Group();
      addPartMesh(g2, new THREE.CapsuleGeometry(0.022 + bias * 0.8, 0.15, 6, 10), mat, [0, -0.088, -0.034], [0.38, 0, 0], undefined, disposables);
      mid.add(g2);
      arr.push(g2);

      const g3 = new THREE.Group();
      addPartMesh(g3, new THREE.CapsuleGeometry(0.015 + bias * 0.5, 0.11, 5, 8), mat, [0, -0.062, 0.006], [-0.1, 0, 0], undefined, disposables);
      lower.add(g3);
      arr.push(g3);

      const g4 = new THREE.Group();
      addPartMesh(g4, new THREE.SphereGeometry(0.024 + bias * 0.4, 10, 8), mat, [0, -0.014, 0.02], undefined, [1.0, 0.55, 1.35], disposables);
      distal.add(g4);
      arr.push(g4);
    }

    return { upper, mid, lower, distal };
  }

  const frontLeft = buildCanineForelimb(1);
  const frontRight = buildCanineForelimb(-1);
  const backLeft = buildCanineHindlimb(1);
  const backRight = buildCanineHindlimb(-1);

  // --- Skeleton: Skull, Mandible + Carnassial Dentition, Spine, 13 Ribs, Scapulae, Pelvis, Tail ---
  const skullGroup = new THREE.Group();
  // Cranial vault
  addPartMesh(skullGroup, new THREE.SphereGeometry(0.056, 14, 12), boneMat, [0, 0.022, 0.0], undefined, [0.88, 0.9, 1.18], disposables);
  // Elongated canine rostrum / maxilla
  addPartMesh(skullGroup, new THREE.CylinderGeometry(0.026, 0.042, 0.125, 12), boneMat, [0, 0.005, 0.095], [Math.PI / 2, 0, 0], [0.92, 1.0, 0.78], disposables);
  // Zygomatic arches
  for (const s of [-1, 1]) {
    addPartMesh(skullGroup, new THREE.TorusGeometry(0.028, 0.0055, 6, 12, Math.PI), boneMat, [s * 0.042, 0.006, 0.03], [0, s * 1.2, 0], undefined, disposables);
  }
  // Upper incisors + prominent canines + carnassials
  for (const s of [-1, 1]) {
    addPartMesh(skullGroup, new THREE.ConeGeometry(0.005, 0.024, 6), toothMat, [s * 0.018, -0.016, 0.132], [Math.PI, 0, 0], undefined, disposables);
    addPartMesh(skullGroup, new THREE.BoxGeometry(0.008, 0.014, 0.036), toothMat, [s * 0.025, -0.013, 0.088], undefined, undefined, disposables);
  }
  headPivot.add(skullGroup);
  registerOrganGroup(organGroups, 'craneo', skullGroup);

  const jawGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(jawGroup, new THREE.CapsuleGeometry(0.009, 0.115, 5, 8), boneMat, [s * 0.02, -0.005, 0.065], [Math.PI / 2, 0, s * -0.14], undefined, disposables);
    addPartMesh(jawGroup, new THREE.ConeGeometry(0.0045, 0.02, 6), toothMat, [s * 0.014, 0.01, 0.112], undefined, undefined, disposables);
    addPartMesh(jawGroup, new THREE.BoxGeometry(0.007, 0.012, 0.034), toothMat, [s * 0.02, 0.008, 0.072], undefined, undefined, disposables);
  }
  addPartMesh(jawGroup, new THREE.SphereGeometry(0.018, 8, 8), boneMat, [0, -0.004, 0.122], undefined, [1.1, 0.6, 0.8], disposables);
  jawPivot.add(jawGroup);
  registerOrganGroup(organGroups, 'mandibula', jawGroup);

  // Vertebral column (cervical + thoracic + lumbar)
  const spineNeckG = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    addPartMesh(spineNeckG, new THREE.CylinderGeometry(0.018, 0.019, 0.024, 8), boneMat, [0, 0.01 + t * 0.13, t * 0.11], [0.7, 0, 0], undefined, disposables);
  }
  neckPivot.add(spineNeckG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineNeckG);

  const spineTrunkG = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const z = -0.22 + (i / 11) * 0.48;
    const y = 0.052 + Math.sin((i / 11) * Math.PI) * 0.015;
    addPartMesh(spineTrunkG, new THREE.CylinderGeometry(0.017, 0.018, 0.034, 8), boneMat, [0, y, z], [Math.PI / 2, 0, 0], undefined, disposables);
    // Dorsal spinous process
    addPartMesh(spineTrunkG, new THREE.BoxGeometry(0.008, 0.036, 0.012), boneMat, [0, y + 0.024, z], [-0.25, 0, 0], undefined, disposables);
  }
  rootPivot.add(spineTrunkG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineTrunkG);

  // Tail caudal vertebrae
  for (let i = 0; i < tailSegments.length; i++) {
    const tg = new THREE.Group();
    const r = 0.012 - i * 0.0022;
    addPartMesh(tg, new THREE.CylinderGeometry(r * 0.85, r, 0.068, 7), boneMat, [0, 0.006, -0.036], [Math.PI / 2, 0, 0], undefined, disposables);
    tailSegments[i].add(tg);
    registerOrganGroup(organGroups, 'vertebras_caudales', tg);

    // Tail coat/skin
    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.005],
      [coatGroups, coatMat, 0.014],
    ] as const) {
      const sh = new THREE.Group();
      addPartMesh(sh, new THREE.CapsuleGeometry(r + bias, 0.055, 5, 8), mat, [0, 0.006, -0.036], [Math.PI / 2, 0, 0], undefined, disposables);
      tailSegments[i].add(sh);
      arr.push(sh);
    }
  }

  // Ribcage (13 pairs) + Sternum
  const ribsGroup = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const z = 0.24 - t * 0.29;
    const width = 0.072 + Math.sin(t * Math.PI) * 0.032;
    const depth = 0.145 + Math.sin(t * Math.PI * 0.85) * 0.045;
    for (const s of [-1, 1]) {
      const rib = createTubeAlongPoints(
        [
          [s * 0.012, 0.055, z],
          [s * width, -0.015, z - 0.012],
          [s * (width * 0.72), -depth + 0.05, z + 0.008],
          [s * 0.014, -depth + 0.04, z + 0.025],
        ],
        0.0055,
        12,
        6,
        boneMat,
        disposables,
      );
      ribsGroup.add(rib.mesh);
    }
  }
  // Sternum (sternebrae)
  addPartMesh(ribsGroup, new THREE.CapsuleGeometry(0.012, 0.22, 6, 8), cartMat, [0, -0.125, 0.12], [Math.PI / 2 - 0.12, 0, 0], undefined, disposables);
  spineFrontPivot.add(ribsGroup);
  registerOrganGroup(organGroups, 'costillas_esternon', ribsGroup);

  // Scapulae
  const scapGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(scapGroup, new THREE.BoxGeometry(0.012, 0.14, 0.068), boneMat, [s * 0.088, 0.025, 0.12], [-0.42, 0, s * -0.14], undefined, disposables);
  }
  spineFrontPivot.add(scapGroup);
  registerOrganGroup(organGroups, 'cintura_escapular', scapGroup);

  // Pelvis
  const pelvisGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(pelvisGroup, new THREE.BoxGeometry(0.016, 0.056, 0.14), boneMat, [s * 0.062, 0.012, -0.19], [0.32, s * 0.14, 0], undefined, disposables);
  }
  addPartMesh(pelvisGroup, new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), boneMat, [0, -0.015, -0.21], [0, 0, Math.PI / 2], undefined, disposables);
  rootPivot.add(pelvisGroup);
  registerOrganGroup(organGroups, 'pelvis', pelvisGroup);

  // --- Musculature (Neck/Jaw, Back/Thorax, Abdomen, Deep Epaxials) ---
  const mNeckG = new THREE.Group();
  addPartMesh(mNeckG, new THREE.CapsuleGeometry(0.044, 0.13, 6, 10), muscleSupMat, [0, 0.075, 0.055], [0.68, 0, 0], [0.95, 1, 1.05], disposables);
  for (const s of [-1, 1]) {
    addPartMesh(mNeckG, new THREE.SphereGeometry(0.024, 8, 8), muscleActMat, [s * 0.036, 0.12, 0.14], undefined, [0.7, 0.8, 1.2], disposables);
  }
  neckPivot.add(mNeckG);
  registerOrganGroup(organGroups, 'musculos_cuello_mandibula', mNeckG);

  const mBackG = new THREE.Group();
  for (const s of [-1, 1]) {
    const lat = addPartMesh(mBackG, new THREE.SphereGeometry(0.062, 12, 10), muscleActMat, [s * 0.078, 0.01, 0.07], undefined, [0.55, 1.1, 2.2], disposables);
    activeMuscleMeshes.push(lat);
    addPartMesh(mBackG, new THREE.SphereGeometry(0.048, 10, 8), muscleSupMat, [s * 0.042, -0.09, 0.15], undefined, [0.95, 0.85, 1.5], disposables);
  }
  spineFrontPivot.add(mBackG);
  registerOrganGroup(organGroups, 'musculos_espalda_torax', mBackG);

  const mAbdG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mAbdG, new THREE.SphereGeometry(0.056, 10, 8), muscleDeepMat, [s * 0.058, -0.05, -0.09], undefined, [0.5, 0.9, 1.8], disposables);
  }
  rootPivot.add(mAbdG);
  registerOrganGroup(organGroups, 'musculos_abdomen', mAbdG);

  const mDeepG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mDeepG, new THREE.CapsuleGeometry(0.022, 0.36, 6, 8), muscleDeepMat, [s * 0.028, 0.058, 0.02], [Math.PI / 2, 0, 0], undefined, disposables);
  }
  rootPivot.add(mDeepG);
  registerOrganGroup(organGroups, 'musculos_profundos', mDeepG);

  // --- Outer Articulated Shells (Skin, Fur Coat with Ears/Nose, Adipose) ---
  for (const [arr, mat, bias, isCoat] of [
    [adiposeGroups, adiposeMat, 0.002, false],
    [skinGroups, skinMat, 0.01, false],
    [coatGroups, coatMat, 0.02, true],
  ] as const) {
    // Trunk
    const trunkS = new THREE.Group();
    addPartMesh(trunkS, new THREE.CapsuleGeometry(0.112 + bias, 0.25, 8, 14), mat, [0, -0.032, 0.07], [Math.PI / 2 - 0.08, 0, 0], [0.9, 1.0, 1.08], disposables);
    addPartMesh(trunkS, new THREE.CapsuleGeometry(0.088 + bias, 0.22, 8, 14), mat, [0, -0.022, -0.14], [Math.PI / 2 + 0.08, 0, 0], [0.92, 1.0, 0.96], disposables);
    rootPivot.add(trunkS);
    arr.push(trunkS);

    // Neck
    const neckS = new THREE.Group();
    addPartMesh(neckS, new THREE.CapsuleGeometry(0.052 + bias * 0.8, 0.13, 6, 12), mat, [0, 0.072, 0.055], [0.68, 0, 0], undefined, disposables);
    neckPivot.add(neckS);
    arr.push(neckS);

    // Head + Snout + Floppy/Triangular Canine Ears
    const headS = new THREE.Group();
    addPartMesh(headS, new THREE.SphereGeometry(0.068 + bias * 0.6, 14, 12), mat, [0, 0.02, 0.005], undefined, [0.92, 0.92, 1.15], disposables);
    addPartMesh(headS, new THREE.CapsuleGeometry(0.032 + bias * 0.4, 0.09, 6, 10), mat, [0, -0.006, 0.1], [Math.PI / 2, 0, 0], [0.95, 1, 0.85], disposables);
    if (isCoat) {
      for (const s of [-1, 1]) {
        addPartMesh(headS, new THREE.ConeGeometry(0.026, 0.085, 8), coatAccentMat, [s * 0.056, 0.068, -0.01], [0.15, 0, s * -0.22], undefined, disposables);
      }
      // Nose trufa
      addPartMesh(headS, new THREE.SphereGeometry(0.017, 8, 8), coatAccentMat, [0, 0.002, 0.162], undefined, [1.1, 0.85, 0.75], disposables);
    }
    headPivot.add(headS);
    arr.push(headS);
  }

  // --- Internal Organs mounted to rootPivot so they follow locomotion cleanly ---
  // 1. Digestive System (Canine monogastric)
  const esophG = new THREE.Group();
  const esoph = createTubeAlongPoints(
    [
      [0, 0.18, 0.38],
      [0, 0.09, 0.27],
      [0, 0.0, 0.14],
      [0.025, -0.03, 0.02],
    ],
    0.011,
    16,
    8,
    materials.get('esophagus'),
    disposables,
  );
  esophG.add(esoph.mesh);
  rootPivot.add(esophG);
  registerOrganGroup(organGroups, 'esofago', esophG);

  const stomachG = new THREE.Group();
  addPartMesh(stomachG, new THREE.SphereGeometry(0.052, 14, 12), materials.get('stomach'), [0.032, -0.042, -0.018], [0, 0, 0.3], [1.12, 0.92, 0.88], disposables);
  rootPivot.add(stomachG);
  registerOrganGroup(organGroups, 'estomago', stomachG);

  const liverG = new THREE.Group();
  addPartMesh(liverG, new THREE.SphereGeometry(0.056, 14, 12), materials.get('liver'), [-0.02, -0.05, 0.038], [0, 0, -0.25], [1.25, 0.95, 0.72], disposables);
  rootPivot.add(liverG);
  registerOrganGroup(organGroups, 'higado', liverG);

  const pancG = new THREE.Group();
  addPartMesh(pancG, new THREE.CapsuleGeometry(0.011, 0.065, 5, 8), materials.get('pancreas'), [-0.028, -0.058, -0.035], [0.4, 0.3, 1.1], undefined, disposables);
  rootPivot.add(pancG);
  registerOrganGroup(organGroups, 'pancreas', pancG);

  const smallIntG = new THREE.Group();
  const siPts: [number, number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    siPts.push([
      Math.sin(t * Math.PI * 5) * 0.042,
      -0.075 + Math.cos(t * Math.PI * 4) * 0.022,
      -0.03 - t * 0.14,
    ]);
  }
  const siTube = createTubeAlongPoints(siPts, 0.012, 34, 7, materials.get('small_intestine'), disposables);
  smallIntG.add(siTube.mesh);
  rootPivot.add(smallIntG);
  registerOrganGroup(organGroups, 'intestino_delgado', smallIntG);

  const largeIntG = new THREE.Group();
  const liTube = createTubeAlongPoints(
    [
      [-0.03, -0.045, -0.11],
      [-0.025, -0.02, -0.08],
      [0.028, -0.018, -0.095],
      [0.022, -0.015, -0.18],
      [0, -0.01, -0.26],
    ],
    0.017,
    20,
    8,
    materials.get('large_intestine'),
    disposables,
  );
  largeIntG.add(liTube.mesh);
  rootPivot.add(largeIntG);
  registerOrganGroup(organGroups, 'intestino_grueso', largeIntG);

  const digestiveFlow = createFlowTrack(
    [
      [0, 0.17, 0.36],
      [0, 0.04, 0.19],
      [0.032, -0.042, -0.018],
      [0.02, -0.075, -0.09],
      [-0.02, -0.06, -0.15],
      [0.02, -0.018, -0.18],
      [0, -0.01, -0.25],
    ],
    Math.max(8, Math.floor(particleBudget * 0.5)),
    0.0085,
    materials.get('bolus'),
    rootPivot,
    disposables,
  );

  // 2. Respiratory System (Trachea, Bronchi, Mammalian Lungs, Diaphragm)
  const trachG = new THREE.Group();
  const trTube = createTubeAlongPoints(
    [
      [0, 0.16, 0.39],
      [0, 0.065, 0.29],
      [0, -0.02, 0.18],
    ],
    0.013,
    14,
    8,
    materials.get('trachea'),
    disposables,
  );
  trachG.add(trTube.mesh);
  rootPivot.add(trachG);
  registerOrganGroup(organGroups, 'traquea', trachG);

  const lungsGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(lungsGroup, new THREE.SphereGeometry(0.056, 14, 12), materials.get('lung'), [s * 0.046, -0.025, 0.12], [0.15, 0, 0], [0.76, 1.05, 1.65], disposables);
  }
  rootPivot.add(lungsGroup);
  registerOrganGroup(organGroups, 'pulmones', lungsGroup);

  const diaphragmGroup = new THREE.Group();
  addPartMesh(diaphragmGroup, new THREE.SphereGeometry(0.082, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), materials.get('diaphragm'), [0, -0.04, 0.055], [-Math.PI / 2, 0, 0], [0.95, 0.55, 1.15], disposables);
  rootPivot.add(diaphragmGroup);
  registerOrganGroup(organGroups, 'diafragma', diaphragmGroup);

  // 3. Circulatory System (Heart + Aorta + Vena Cava + Red/Blue Flows)
  const heartGroup = buildSculptedAnimalHeart(
    0.068,
    materials.get('heart'),
    materials.get('artery'),
    materials.get('vein'),
    disposables,
  );
  heartGroup.position.set(0.012, -0.068, 0.165);
  rootPivot.add(heartGroup);
  registerOrganGroup(organGroups, 'corazon', heartGroup);

  const vesselsG = new THREE.Group();
  const aortaPts: [number, number, number][] = [
    [0.012, -0.03, 0.165],
    [0.008, 0.025, 0.14],
    [0.006, 0.022, -0.04],
    [0.004, 0.01, -0.2],
  ];
  const cavaPts: [number, number, number][] = [
    [-0.012, -0.005, -0.19],
    [-0.012, 0.004, -0.02],
    [-0.014, -0.03, 0.12],
    [-0.008, -0.05, 0.175],
  ];
  vesselsG.add(createTubeAlongPoints(aortaPts, 0.0085, 16, 7, materials.get('artery'), disposables).mesh);
  vesselsG.add(createTubeAlongPoints(cavaPts, 0.0085, 16, 7, materials.get('vein'), disposables).mesh);
  // Carotid & jugular to head
  vesselsG.add(createTubeAlongPoints([[0.01, -0.02, 0.18], [0.014, 0.08, 0.28], [0.014, 0.17, 0.36]], 0.0055, 10, 6, materials.get('artery'), disposables).mesh);
  vesselsG.add(createTubeAlongPoints([[-0.012, 0.165, 0.36], [-0.014, 0.075, 0.28], [-0.012, -0.04, 0.18]], 0.0055, 10, 6, materials.get('vein'), disposables).mesh);
  rootPivot.add(vesselsG);
  registerOrganGroup(organGroups, 'vasos_sanguineos', vesselsG);

  const arterialFlow = createFlowTrack(aortaPts, Math.max(8, Math.floor(particleBudget * 0.55)), 0.0075, materials.get('blood_oxygenated'), rootPivot, disposables);
  const venousFlow = createFlowTrack(cavaPts, Math.max(8, Math.floor(particleBudget * 0.55)), 0.0075, materials.get('blood_deoxygenated'), rootPivot, disposables);

  // 4. Nervous System (Canine Brain + Olfactory Bulbs + Cerebellum + Spinal Cord + Peripheral Nerves)
  const brainG = new THREE.Group();
  addPartMesh(brainG, new THREE.SphereGeometry(0.034, 12, 10), materials.get('brain'), [0, 0.028, 0.004], undefined, [1.05, 0.85, 1.25], disposables);
  // Prominent canine olfactory bulbs
  for (const s of [-1, 1]) {
    addPartMesh(brainG, new THREE.SphereGeometry(0.012, 8, 8), materials.get('brain'), [s * 0.01, 0.02, 0.046], undefined, [0.85, 0.85, 1.35], disposables);
  }
  addPartMesh(brainG, new THREE.SphereGeometry(0.019, 10, 8), materials.get('cerebellum'), [0, 0.015, -0.032], undefined, [1.1, 0.82, 0.9], disposables);
  headPivot.add(brainG);
  registerOrganGroup(organGroups, 'cerebro', brainG);

  const cordG = new THREE.Group();
  const cordPts: [number, number, number][] = [
    [0, 0.19, 0.36],
    [0, 0.1, 0.26],
    [0, 0.056, 0.15],
    [0, 0.06, 0.0],
    [0, 0.048, -0.22],
  ];
  cordG.add(createTubeAlongPoints(cordPts, 0.007, 20, 6, materials.get('spinal_cord'), disposables).mesh);
  // Sciatic & brachial plexus nerves
  for (const s of [-1, 1]) {
    cordG.add(createTubeAlongPoints([[0, 0.055, 0.16], [s * 0.075, -0.02, 0.16], [s * 0.085, -0.15, 0.12]], 0.0038, 10, 5, materials.get('nerve'), disposables).mesh);
    cordG.add(createTubeAlongPoints([[0, 0.045, -0.18], [s * 0.075, -0.02, -0.2], [s * 0.08, -0.16, -0.16]], 0.0038, 10, 5, materials.get('nerve'), disposables).mesh);
  }
  rootPivot.add(cordG);
  registerOrganGroup(organGroups, 'medula_nervios', cordG);

  const nervousFlow = createFlowTrack(
    [
      [0, 0.19, 0.36],
      [0, 0.06, 0.16],
      [0, 0.055, -0.08],
      [0, 0.045, -0.18],
      [0.078, -0.02, -0.2],
      [0.082, -0.16, -0.16],
    ],
    Math.max(8, Math.floor(particleBudget * 0.5)),
    0.007,
    materials.get('neural_pulse'),
    rootPivot,
    disposables,
  );

  // 5. Urinary System (Kidneys, Ureters, Bladder, Urethra)
  const kidneysG = new THREE.Group();
  addPartMesh(kidneysG, new THREE.SphereGeometry(0.024, 10, 8), materials.get('kidney'), [-0.036, 0.008, -0.085], undefined, [0.85, 0.8, 1.3], disposables);
  addPartMesh(kidneysG, new THREE.SphereGeometry(0.024, 10, 8), materials.get('kidney'), [0.036, 0.004, -0.11], undefined, [0.85, 0.8, 1.3], disposables);
  rootPivot.add(kidneysG);
  registerOrganGroup(organGroups, 'rinones', kidneysG);

  const bladderG = new THREE.Group();
  for (const [x, z] of [[-0.036, -0.085], [0.036, -0.11]] as const) {
    bladderG.add(createTubeAlongPoints([[x, 0.0, z], [x * 0.5, -0.035, -0.16], [0, -0.05, -0.195]], 0.0035, 10, 5, materials.get('ureter'), disposables).mesh);
  }
  addPartMesh(bladderG, new THREE.SphereGeometry(0.028, 12, 10), materials.get('bladder'), [0, -0.052, -0.198], undefined, [0.95, 0.88, 1.15], disposables);
  bladderG.add(createTubeAlongPoints([[0, -0.056, -0.215], [0, -0.06, -0.255]], 0.004, 6, 5, materials.get('ureter'), disposables).mesh);
  rootPivot.add(bladderG);
  registerOrganGroup(organGroups, 'vejiga_ureteres', bladderG);

  const urinaryFlow = createFlowTrack(
    [
      [0.036, 0.004, -0.11],
      [0.018, -0.035, -0.16],
      [0, -0.052, -0.198],
      [0, -0.06, -0.255],
    ],
    Math.max(6, Math.floor(particleBudget * 0.35)),
    0.006,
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
    baseRootY: 0.52,
    restRotations: new Map(),
  };
  snapshotRestRotations(joints);

  return {
    species: 'perro',
    bodyRoot,
    joints,
    organGroups,
    skinGroups,
    coatGroups,
    adiposeGroups,
    heartGroup,
    lungsGroup,
    diaphragmGroup,
    activeMuscleMeshes,
    arterialFlow,
    venousFlow,
    digestiveFlow,
    nervousFlow,
    urinaryFlow,
    heightMeters: 0.62,
    bodyLengthMeters: 0.96,
    bodyWidthMeters: 0.28,
    disposables,
  };
}

/**
 * Magnified sensory model: Oído canino (L-shaped ear canal, tympanic membrane, ossicles, cochlea).
 */
export function buildCanineEarSensoryModel(
  materials: VeterinaryMaterialBank,
  disposables: THREE.BufferGeometry[],
): { group: THREE.Group; animTargets: { eardrum: THREE.Object3D; ossicles: THREE.Object3D } } {
  const group = new THREE.Group();
  group.name = 'sensory_oido_canino';

  // Pinna (pabellón auricular)
  addPartMesh(group, new THREE.ConeGeometry(0.32, 0.56, 18, 1, true, 0, Math.PI * 1.45), materials.get('sensory_cartilage'), [-0.46, 0.34, 0], [0, 0.4, 0.42], [0.8, 1.0, 0.55], disposables);

  // L-shaped ear canal (vertical canal -> horizontal canal)
  const canal = createTubeAlongPoints(
    [
      [-0.38, 0.26, 0],
      [-0.32, -0.14, 0],
      [-0.24, -0.22, 0],
      [0.06, -0.22, 0],
    ],
    0.095,
    24,
    14,
    materials.get('sensory_cartilage'),
    disposables,
  );
  group.add(canal.mesh);

  // Tympanic membrane (tímpano)
  const eardrum = addPartMesh(
    group,
    new THREE.CylinderGeometry(0.092, 0.092, 0.014, 18),
    materials.get('sensory_cornea'),
    [0.09, -0.22, 0],
    [0, 0, Math.PI / 2],
    undefined,
    disposables,
  );

  // Middle ear ossicles (martillo, yunque, estribo)
  const ossicles = new THREE.Group();
  ossicles.position.set(0.16, -0.21, 0);
  addPartMesh(ossicles, new THREE.CapsuleGeometry(0.018, 0.08, 6, 8), materials.get('sensory_ossicle'), [-0.03, 0.02, 0], [0, 0, -0.5], undefined, disposables);
  addPartMesh(ossicles, new THREE.SphereGeometry(0.026, 10, 8), materials.get('sensory_ossicle'), [0.02, 0.04, 0], undefined, undefined, disposables);
  addPartMesh(ossicles, new THREE.TorusGeometry(0.022, 0.008, 6, 12), materials.get('sensory_ossicle'), [0.07, 0.01, 0], [0, Math.PI / 2, 0], undefined, disposables);
  group.add(ossicles);

  // Inner ear: Spiral Cochlea + Semicircular canals
  const cochleaPts: [number, number, number][] = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const angle = t * Math.PI * 4.5;
    const rad = 0.14 * (1 - t * 0.72);
    cochleaPts.push([0.34 + Math.cos(angle) * rad, -0.2 + Math.sin(angle) * rad, t * 0.12]);
  }
  group.add(createTubeAlongPoints(cochleaPts, 0.028, 36, 10, materials.get('sensory_mucosa'), disposables).mesh);

  for (let k = 0; k < 3; k++) {
    addPartMesh(
      group,
      new THREE.TorusGeometry(0.09, 0.016, 8, 18, Math.PI * 1.4),
      materials.get('sensory_ossicle'),
      [0.34, -0.02, -0.02],
      [k * 0.9, k * 1.1, 0.3],
      undefined,
      disposables,
    );
  }
  // Auditory nerve
  group.add(createTubeAlongPoints([[0.42, -0.18, 0.05], [0.68, -0.12, 0.04]], 0.03, 8, 8, materials.get('nerve'), disposables).mesh);

  return { group, animTargets: { eardrum, ossicles } };
}

/**
 * Magnified sensory model: Nariz canina (elongated nasal cavity, folded turbinates, olfactory bulb).
 */
export function buildCanineNoseSensoryModel(
  materials: VeterinaryMaterialBank,
  disposables: THREE.BufferGeometry[],
): { group: THREE.Group; animTargets: { airflow: FlowTrack } } {
  const group = new THREE.Group();
  group.name = 'sensory_nariz_canina';

  // Outer cutaway nasal capsule
  addPartMesh(
    group,
    new THREE.CylinderGeometry(0.2, 0.34, 0.92, 20, 1, false, -Math.PI * 0.15, Math.PI * 1.3),
    materials.get('sensory_cartilage'),
    [0, 0, 0],
    [0, 0, -Math.PI / 2],
    undefined,
    disposables,
  );
  // Trufa (tip of nose)
  addPartMesh(group, new THREE.SphereGeometry(0.19, 14, 12), materials.get('sensory_pupil'), [-0.46, 0, 0], undefined, [0.55, 0.92, 0.92], disposables);

  // Folded nasal & ethmoidal turbinates (cornetes)
  for (let row = -2; row <= 2; row++) {
    const scrollPts: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      scrollPts.push([
        -0.34 + t * 0.56,
        row * 0.058 + Math.sin(t * Math.PI * 3 + row) * 0.024,
        Math.cos(t * Math.PI * 2 + row) * 0.06,
      ]);
    }
    group.add(createTubeAlongPoints(scrollPts, 0.022, 22, 8, materials.get('sensory_mucosa'), disposables).mesh);
  }

  // Olfactory bulb & nerve fibers
  addPartMesh(group, new THREE.SphereGeometry(0.17, 16, 12), materials.get('brain'), [0.44, 0.08, 0], undefined, [1.1, 0.9, 0.9], disposables);
  for (let i = -2; i <= 2; i++) {
    group.add(createTubeAlongPoints([[0.2, i * 0.045, 0], [0.36, 0.06 + i * 0.025, 0]], 0.011, 8, 6, materials.get('nerve'), disposables).mesh);
  }

  const airflow = createFlowTrack(
    [
      [-0.58, -0.02, 0.02],
      [-0.3, 0.05, 0.04],
      [-0.04, 0.09, 0.03],
      [0.2, 0.08, 0.02],
      [0.24, -0.1, 0.02],
    ],
    18,
    0.022,
    materials.get('airflow_particle'),
    group,
    disposables,
  );

  return { group, animTargets: { airflow } };
}
