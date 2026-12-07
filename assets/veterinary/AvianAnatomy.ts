/**
 * AvianAnatomy.ts
 * Authentic 3D procedural anatomy for the adult domestic hen (Gallus gallus domesticus).
 * NEVER a copy of mammalian anatomy:
 * - Bipedal avian skeleton (~0.42 m standing height): lightweight skull + keratin beak (no teeth),
 *   S-curved cervical spine, fused thoracic notarium + synsacrum + pygostyle, large keeled sternum
 *   (carina), avian shoulder girdle (furcula, coracoids, sabre scapulae), articulated wings
 *   (humerus, radius/ulna, carpometacarpus, digits), bipedal avian legs (femur, tibiotarsus,
 *   tarsometatarsus, 4 anisodactyl toes).
 * - Avian musculature: massive pectoral mayor & supracoracoideo anchored on the keel, wing & leg muscles.
 * - Avian digestive system: beak -> esophagus -> buche (crop) -> proventrículo -> molleja (muscular
 *   gizzard with grinding contraction!) -> liver/pancreas -> intestines -> paired ceca -> cloaca.
 * - Avian respiratory system: trachea -> syrinx -> compact rigid dorsal lungs + cranial & caudal
 *   air sacs acting as bellows with unidirectional airflow particles (NO muscular diaphragm!).
 * - Rapid 4-chamber avian heart, avian brain with large optic lobes, tri-lobed kidneys embedded in
 *   synsacrum + ureters emptying directly into cloaca (NO urinary bladder!).
 * - Magnified sensory model: Ojo aviar (ring of scleral ossicles + pecten oculi).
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
  type WingJointChain,
} from './VeterinaryTypes';

export function buildAvianAnatomy(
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
  bodyRoot.name = 'avian_anatomy_root';

  const boneMat = materials.get('bone');
  const beakMat = materials.get('beak');
  const hoofMat = materials.get('hoof');
  const skinMat = materials.get('skin');
  const plumageMat = materials.get('coat');
  const combMat = materials.get('heart');
  const adiposeMat = materials.get('adipose');
  const muscleSupMat = materials.get('muscle_superficial');
  const muscleActMat = materials.get('muscle_active');
  const muscleDeepMat = materials.get('muscle_deep');

  // Standing hen torso centered at y=0.245 (total standing height ~0.42m, feet at y=0.0)
  const rootPivot = new THREE.Group();
  rootPivot.position.set(0, 0.245, 0);
  bodyRoot.add(rootPivot);

  const spineFrontPivot = new THREE.Group();
  spineFrontPivot.position.set(0, 0.02, 0.05);
  rootPivot.add(spineFrontPivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.04, 0.065);
  spineFrontPivot.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.115, 0.032);
  neckPivot.add(headPivot);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.01, 0.024);
  headPivot.add(jawPivot);

  const tailSegments: THREE.Group[] = [];
  const pygostylePivot = new THREE.Group();
  pygostylePivot.position.set(0, 0.02, -0.11);
  pygostylePivot.rotation.x = 0.45;
  rootPivot.add(pygostylePivot);
  tailSegments.push(pygostylePivot);

  // Articulated Avian Wing (Humerus -> Radius/Ulna -> Carpometacarpus & wing digits)
  function buildAvianWing(side: 1 | -1): WingJointChain {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.052, 0.025, 0.035);
    spineFrontPivot.add(shoulder);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.028, -0.015, -0.068);
    shoulder.add(elbow);

    const wrist = new THREE.Group();
    wrist.position.set(side * 0.015, -0.01, 0.072);
    elbow.add(wrist);

    const humG = new THREE.Group();
    addPartMesh(humG, new THREE.CapsuleGeometry(0.0065, 0.062, 5, 8), boneMat, [side * 0.014, -0.008, -0.034], [Math.PI / 2 - 0.18, side * 0.36, 0], undefined, disposables);
    shoulder.add(humG);

    const ulnaG = new THREE.Group();
    addPartMesh(ulnaG, new THREE.CapsuleGeometry(0.0052, 0.068, 5, 8), boneMat, [side * 0.008, -0.005, 0.036], [Math.PI / 2, side * -0.2, 0], undefined, disposables);
    addPartMesh(ulnaG, new THREE.CapsuleGeometry(0.0038, 0.064, 5, 7), boneMat, [side * 0.002, 0.004, 0.036], [Math.PI / 2, side * -0.2, 0], undefined, disposables);
    elbow.add(ulnaG);

    const handG = new THREE.Group();
    addPartMesh(handG, new THREE.CapsuleGeometry(0.0048, 0.052, 5, 7), boneMat, [side * 0.006, -0.01, -0.028], [Math.PI / 2 + 0.2, side * 0.16, 0], undefined, disposables);
    wrist.add(handG);

    registerOrganGroup(organGroups, 'alas_oseas', humG);
    registerOrganGroup(organGroups, 'alas_oseas', ulnaG);
    registerOrganGroup(organGroups, 'alas_oseas', handG);

    // Wing muscles + primary/secondary plumage fan
    const mWing = new THREE.Group();
    const mw = addPartMesh(mWing, new THREE.CapsuleGeometry(0.011, 0.055, 5, 8), muscleActMat, [side * 0.014, -0.006, -0.03], [Math.PI / 2, side * 0.32, 0], undefined, disposables);
    activeMuscleMeshes.push(mw);
    shoulder.add(mWing);
    registerOrganGroup(organGroups, 'musculos_extremidades', mWing);

    const plumG = new THREE.Group();
    addPartMesh(plumG, new THREE.SphereGeometry(0.052, 10, 8), plumageMat, [side * 0.022, -0.018, -0.03], [0.15, side * 0.15, 0], [0.35, 0.85, 1.8], disposables);
    shoulder.add(plumG);
    coatGroups.push(plumG);

    const primG = new THREE.Group();
    addPartMesh(primG, new THREE.SphereGeometry(0.044, 10, 8), plumageMat, [side * 0.012, -0.012, -0.035], [0.22, 0, 0], [0.28, 0.72, 1.65], disposables);
    wrist.add(primG);
    coatGroups.push(primG);

    return { shoulder, elbow, wrist };
  }

  // Bipedal Avian Hindlimb (horizontal femur -> tibiotarsus -> tarsometatarsus -> 4 anisodactyl toes)
  function buildAvianLeg(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group(); // hip
    upper.position.set(side * 0.042, -0.03, -0.01);
    rootPivot.add(upper);

    const mid = new THREE.Group(); // knee
    mid.position.set(0, -0.045, 0.045);
    upper.add(mid);

    const lower = new THREE.Group(); // intertarsal joint (avian "ankle")
    lower.position.set(0, -0.095, -0.045);
    mid.add(lower);

    const distal = new THREE.Group(); // foot base at y ~ 0.0
    distal.position.set(0, -0.072, 0.012);
    lower.add(distal);

    const femG = new THREE.Group();
    addPartMesh(femG, new THREE.CapsuleGeometry(0.0075, 0.056, 5, 8), boneMat, [0, -0.022, 0.022], [-0.78, 0, 0], undefined, disposables);
    upper.add(femG);

    const tibG = new THREE.Group();
    addPartMesh(tibG, new THREE.CapsuleGeometry(0.0065, 0.096, 5, 8), boneMat, [0, -0.048, -0.022], [0.42, 0, 0], undefined, disposables);
    mid.add(tibG);

    const tarsoG = new THREE.Group();
    addPartMesh(tarsoG, new THREE.CylinderGeometry(0.0052, 0.0048, 0.072, 7), boneMat, [0, -0.036, 0.006], [-0.14, 0, 0], undefined, disposables);
    lower.add(tarsoG);

    const toesG = new THREE.Group();
    // 3 forward toes + 1 rear hallux (anisodactyl avian foot)
    for (const ang of [-0.42, 0, 0.42]) {
      addPartMesh(toesG, new THREE.CapsuleGeometry(0.0032, 0.036, 4, 6), beakMat, [Math.sin(ang) * 0.022, -0.003, Math.cos(ang) * 0.024], [Math.PI / 2, ang, 0], undefined, disposables);
      addPartMesh(toesG, new THREE.ConeGeometry(0.0024, 0.01, 5), hoofMat, [Math.sin(ang) * 0.042, -0.004, Math.cos(ang) * 0.044], [Math.PI / 2, ang, 0], undefined, disposables);
    }
    // Rear hallux
    addPartMesh(toesG, new THREE.CapsuleGeometry(0.003, 0.02, 4, 6), beakMat, [0, -0.002, -0.016], [Math.PI / 2, 0, 0], undefined, disposables);
    distal.add(toesG);

    registerOrganGroup(organGroups, 'extremidades_posteriores', femG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', tibG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', tarsoG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', toesG);

    // Drumstick / thigh muscles
    const mLeg = new THREE.Group();
    const drum = addPartMesh(mLeg, new THREE.SphereGeometry(0.028, 10, 8), muscleActMat, [0, -0.032, -0.012], [0.35, 0, 0], [0.82, 1.38, 0.95], disposables);
    activeMuscleMeshes.push(drum);
    mid.add(mLeg);
    registerOrganGroup(organGroups, 'musculos_extremidades', mLeg);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.004],
      [coatGroups, plumageMat, 0.01],
    ] as const) {
      const sh = new THREE.Group();
      addPartMesh(sh, new THREE.SphereGeometry(0.032 + bias, 10, 8), mat, [0, -0.03, -0.01], [0.35, 0, 0], [0.85, 1.35, 0.95], disposables);
      mid.add(sh);
      arr.push(sh);
    }

    return { upper, mid, lower, distal };
  }

  const leftWing = buildAvianWing(1);
  const rightWing = buildAvianWing(-1);
  const backLeft = buildAvianLeg(1);
  const backRight = buildAvianLeg(-1);

  // Avian Skull + Keratin Beak (no teeth!)
  const skullG = new THREE.Group();
  addPartMesh(skullG, new THREE.SphereGeometry(0.026, 12, 10), boneMat, [0, 0.012, 0.0], undefined, [0.92, 0.95, 1.12], disposables);
  // Large avian eye orbits
  for (const s of [-1, 1]) {
    addPartMesh(skullG, new THREE.TorusGeometry(0.011, 0.0024, 6, 12), boneMat, [s * 0.018, 0.012, 0.014], [0, s * 1.1, 0], undefined, disposables);
  }
  headPivot.add(skullG);
  registerOrganGroup(organGroups, 'craneo', skullG);

  const beakUpperG = new THREE.Group();
  addPartMesh(beakUpperG, new THREE.ConeGeometry(0.011, 0.042, 8), beakMat, [0, 0.004, 0.042], [Math.PI / 2 + 0.14, 0, 0], [0.85, 1, 0.72], disposables);
  headPivot.add(beakUpperG);
  registerOrganGroup(organGroups, 'pico_oseo', beakUpperG);

  const beakLowerG = new THREE.Group();
  addPartMesh(beakLowerG, new THREE.ConeGeometry(0.0085, 0.034, 8), beakMat, [0, 0.002, 0.016], [Math.PI / 2 - 0.08, 0, 0], [0.82, 1, 0.65], disposables);
  jawPivot.add(beakLowerG);
  registerOrganGroup(organGroups, 'pico_oseo', beakLowerG);

  // S-curved Cervical Spine + Thoracic Notarium + Fused Synsacrum + Pygostyle
  const spineNeckG = new THREE.Group();
  const neckPts: [number, number, number][] = [
    [0, 0.0, 0.0],
    [0, 0.035, 0.024],
    [0, 0.075, 0.012],
    [0, 0.112, 0.03],
  ];
  spineNeckG.add(createTubeAlongPoints(neckPts, 0.0085, 14, 7, boneMat, disposables).mesh);
  neckPivot.add(spineNeckG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineNeckG);

  const spineTrunkG = new THREE.Group();
  addPartMesh(spineTrunkG, new THREE.CapsuleGeometry(0.01, 0.16, 6, 8), boneMat, [0, 0.055, -0.01], [Math.PI / 2 - 0.18, 0, 0], undefined, disposables);
  rootPivot.add(spineTrunkG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineTrunkG);

  const pelvG = new THREE.Group();
  // Broad fused avian synsacrum / pelvis shield
  addPartMesh(pelvG, new THREE.SphereGeometry(0.044, 12, 8), boneMat, [0, 0.036, -0.048], [-0.22, 0, 0], [1.1, 0.55, 1.55], disposables);
  rootPivot.add(pelvG);
  registerOrganGroup(organGroups, 'pelvis', pelvG);

  const pygoG = new THREE.Group();
  addPartMesh(pygoG, new THREE.ConeGeometry(0.011, 0.042, 6), boneMat, [0, 0.018, -0.018], [-0.85, 0, 0], undefined, disposables);
  pygostylePivot.add(pygoG);
  registerOrganGroup(organGroups, 'vertebras_caudales', pygoG);

  // Avian Shoulder Girdle: Fúrcula (wishbone) + Coracoides + Sabre Scapulae
  const girdleG = new THREE.Group();
  for (const s of [-1, 1]) {
    // Robust coracoid strut bracing shoulder to sternum
    addPartMesh(girdleG, new THREE.CylinderGeometry(0.0055, 0.007, 0.078, 7), boneMat, [s * 0.032, -0.015, 0.042], [0.42, 0, s * -0.26], undefined, disposables);
    // Narrow sabre scapula
    addPartMesh(girdleG, new THREE.BoxGeometry(0.006, 0.016, 0.088), boneMat, [s * 0.045, 0.03, -0.012], [-0.15, 0, 0], undefined, disposables);
    // Furcula (wishbone) arms meeting anteriorly
    addPartMesh(girdleG, new THREE.CylinderGeometry(0.0038, 0.0038, 0.068, 6), boneMat, [s * 0.022, -0.012, 0.068], [0.35, 0, s * 0.34], undefined, disposables);
  }
  spineFrontPivot.add(girdleG);
  registerOrganGroup(organGroups, 'cintura_escapular', girdleG);

  // Avian Keeled Sternum (Esternón con quilla / carina) + Ribs with uncinate processes
  const keelG = new THREE.Group();
  // Ventral sternum plate + prominent vertical keel blade
  addPartMesh(keelG, new THREE.BoxGeometry(0.056, 0.012, 0.135), boneMat, [0, -0.065, 0.012], [-0.12, 0, 0], undefined, disposables);
  addPartMesh(keelG, new THREE.BoxGeometry(0.008, 0.055, 0.13), boneMat, [0, -0.088, 0.015], [-0.12, 0, 0], undefined, disposables);
  for (let i = 0; i < 6; i++) {
    const z = 0.045 - i * 0.022;
    for (const s of [-1, 1]) {
      keelG.add(
        createTubeAlongPoints(
          [
            [s * 0.01, 0.052, z],
            [s * 0.056, 0.0, z - 0.006],
            [s * 0.028, -0.062, z + 0.008],
          ],
          0.0032,
          8,
          5,
          boneMat,
          disposables,
        ).mesh,
      );
    }
  }
  rootPivot.add(keelG);
  registerOrganGroup(organGroups, 'esternon_quilla', keelG);

  // Avian Musculature: Large Pectoral Mayor & Supracoracoideo on the Keel!
  const mNeckG = new THREE.Group();
  addPartMesh(mNeckG, new THREE.CapsuleGeometry(0.018, 0.095, 5, 8), muscleSupMat, [0, 0.055, 0.016], [0.22, 0, 0], undefined, disposables);
  neckPivot.add(mNeckG);
  registerOrganGroup(organGroups, 'musculos_cuello_mandibula', mNeckG);

  const mPectG = new THREE.Group();
  for (const s of [-1, 1]) {
    // Massive avian pectoral flight muscle flanking the keel
    const pect = addPartMesh(mPectG, new THREE.SphereGeometry(0.048, 12, 10), muscleActMat, [s * 0.032, -0.062, 0.024], [-0.14, 0, 0], [0.72, 0.85, 1.65], disposables);
    activeMuscleMeshes.push(pect);
  }
  rootPivot.add(mPectG);
  registerOrganGroup(organGroups, 'musculos_espalda_torax', mPectG);

  const mAbdG = new THREE.Group();
  addPartMesh(mAbdG, new THREE.SphereGeometry(0.042, 10, 8), muscleDeepMat, [0, -0.055, -0.065], undefined, [1.1, 0.72, 1.15], disposables);
  rootPivot.add(mAbdG);
  registerOrganGroup(organGroups, 'musculos_abdomen', mAbdG);

  const mDeepG = new THREE.Group();
  for (const s of [-1, 1]) {
    // Supracoracoideo (deep elevator muscle of the wing)
    addPartMesh(mDeepG, new THREE.CapsuleGeometry(0.014, 0.082, 5, 8), muscleDeepMat, [s * 0.016, -0.058, 0.025], [Math.PI / 2 - 0.14, 0, 0], undefined, disposables);
  }
  rootPivot.add(mDeepG);
  registerOrganGroup(organGroups, 'musculos_profundos', mDeepG);

  // Outer Shells (Adipose, Skin, Plumage with Comb, Wattle & Tail Feathers)
  for (const [arr, mat, bias, isPlumage] of [
    [adiposeGroups, adiposeMat, 0.002, false],
    [skinGroups, skinMat, 0.008, false],
    [coatGroups, plumageMat, 0.02, true],
  ] as const) {
    const tr = new THREE.Group();
    addPartMesh(tr, new THREE.SphereGeometry(0.088 + bias, 14, 12), mat, [0, -0.015, -0.008], [-0.14, 0, 0], [0.92, 0.98, 1.38], disposables);
    rootPivot.add(tr);
    arr.push(tr);

    const nk = new THREE.Group();
    addPartMesh(nk, new THREE.CapsuleGeometry(0.025 + bias * 0.7, 0.09, 6, 10), mat, [0, 0.055, 0.018], [0.22, 0, 0], undefined, disposables);
    neckPivot.add(nk);
    arr.push(nk);

    const hd = new THREE.Group();
    addPartMesh(hd, new THREE.SphereGeometry(0.032 + bias * 0.4, 12, 10), mat, [0, 0.012, 0.002], undefined, [0.92, 0.96, 1.12], disposables);
    if (isPlumage) {
      // Red hen comb (cresta) & wattles (barbillas)
      for (let c = 0; c < 4; c++) {
        addPartMesh(hd, new THREE.SphereGeometry(0.011, 8, 6), combMat, [0, 0.044 + Math.sin(c) * 0.004, -0.012 + c * 0.012], undefined, [0.42, 1.25, 0.9], disposables);
      }
      for (const s of [-1, 1]) {
        addPartMesh(hd, new THREE.SphereGeometry(0.009, 8, 6), combMat, [s * 0.01, -0.02, 0.02], undefined, [0.6, 1.2, 0.8], disposables);
      }
    }
    headPivot.add(hd);
    arr.push(hd);

    if (isPlumage) {
      const tf = new THREE.Group();
      addPartMesh(tf, new THREE.ConeGeometry(0.042, 0.13, 8), plumageMat, [0, 0.042, -0.045], [-0.9, 0, 0], [0.65, 1, 1.35], disposables);
      pygostylePivot.add(tf);
      arr.push(tf);
    }
  }

  // --- AUTHENTIC AVIAN DIGESTIVE SYSTEM (Esófago -> Buche -> Proventrículo -> Molleja -> Intestinos -> Ciegos -> Cloaca) ---
  const esophG = new THREE.Group();
  esophG.add(
    createTubeAlongPoints(
      [
        [0, 0.16, 0.145],
        [-0.01, 0.11, 0.135],
        [-0.014, 0.055, 0.125],
        [0, 0.008, 0.06],
      ],
      0.007,
      14,
      7,
      materials.get('esophagus'),
      disposables,
    ).mesh,
  );
  rootPivot.add(esophG);
  registerOrganGroup(organGroups, 'esofago', esophG);

  // Buche (crop) bulging right-anteriorly at base of neck
  const cropG = new THREE.Group();
  addPartMesh(cropG, new THREE.SphereGeometry(0.028, 12, 10), materials.get('crop'), [-0.016, 0.036, 0.118], undefined, [0.95, 1.05, 1.15], disposables);
  rootPivot.add(cropG);
  registerOrganGroup(organGroups, 'buche', cropG);

  // Proventrículo (glandular stomach)
  const provG = new THREE.Group();
  addPartMesh(provG, new THREE.CapsuleGeometry(0.013, 0.028, 6, 8), materials.get('stomach'), [0.012, -0.005, 0.024], [Math.PI / 2, 0, 0.25], undefined, disposables);
  rootPivot.add(provG);
  registerOrganGroup(organGroups, 'proventriculo', provG);

  // Molleja (muscular grinding gizzard — iconic biconvex dark-red muscular organ!)
  const gizzardGroup = new THREE.Group();
  gizzardGroup.position.set(0.016, -0.034, -0.018);
  addPartMesh(gizzardGroup, new THREE.SphereGeometry(0.031, 14, 12), materials.get('gizzard'), [0, 0, 0], [0, 0.2, 0], [0.85, 1.0, 1.15], disposables);
  // Glistening tendinous center (espejo tendinoso de la molleja)
  for (const s of [-1, 1]) {
    addPartMesh(gizzardGroup, new THREE.CylinderGeometry(0.016, 0.016, 0.004, 12), materials.get('tendon'), [s * 0.025, 0, 0], [0, 0, Math.PI / 2], undefined, disposables);
  }
  rootPivot.add(gizzardGroup);
  registerOrganGroup(organGroups, 'molleja', gizzardGroup);

  // Bilobed avian liver + pancreas in duodenal loop
  const livG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(livG, new THREE.SphereGeometry(0.024, 12, 10), materials.get('liver'), [s * 0.022, -0.026, 0.038], undefined, [0.8, 1.05, 1.28], disposables);
  }
  rootPivot.add(livG);
  registerOrganGroup(organGroups, 'higado', livG);

  const pancG = new THREE.Group();
  addPartMesh(pancG, new THREE.CapsuleGeometry(0.006, 0.036, 4, 6), materials.get('pancreas'), [-0.018, -0.048, -0.022], [Math.PI / 2, 0.2, 0], undefined, disposables);
  rootPivot.add(pancG);
  registerOrganGroup(organGroups, 'pancreas', pancG);

  const siG = new THREE.Group();
  const siPts: [number, number, number][] = [
    [0.008, -0.04, -0.02],
    [-0.025, -0.056, -0.032],
    [-0.012, -0.045, -0.058],
    [0.022, -0.042, -0.068],
    [0.0, -0.026, -0.088],
  ];
  siG.add(createTubeAlongPoints(siPts, 0.008, 24, 7, materials.get('small_intestine'), disposables).mesh);
  rootPivot.add(siG);
  registerOrganGroup(organGroups, 'intestino_delgado', siG);

  // Paired Ceca (dos ciegos aviares) + Cloaca
  const cecaG = new THREE.Group();
  for (const s of [-1, 1]) {
    cecaG.add(
      createTubeAlongPoints(
        [
          [0, -0.026, -0.088],
          [s * 0.024, -0.03, -0.068],
          [s * 0.028, -0.026, -0.042],
        ],
        0.0075,
        10,
        6,
        materials.get('cecum'),
        disposables,
      ).mesh,
    );
  }
  addPartMesh(cecaG, new THREE.SphereGeometry(0.016, 10, 8), materials.get('cloaca'), [0, -0.022, -0.106], undefined, [1.0, 0.9, 1.15], disposables);
  rootPivot.add(cecaG);
  registerOrganGroup(organGroups, 'ciegos_cloaca', cecaG);

  const digestiveFlow = createFlowTrack(
    [
      [0, 0.16, 0.145],
      [-0.016, 0.036, 0.118],
      [0.012, -0.005, 0.024],
      [0.016, -0.034, -0.018],
      [-0.02, -0.052, -0.042],
      [0.014, -0.04, -0.072],
      [0, -0.022, -0.106],
    ],
    Math.max(9, Math.floor(particleBudget * 0.55)),
    0.006,
    materials.get('bolus'),
    rootPivot,
    disposables,
  );

  // --- AUTHENTIC AVIAN RESPIRATORY SYSTEM (Tráquea -> Siringe -> Pulmones rígidos dorsales + Sacos Aéreos!) ---
  const trG = new THREE.Group();
  trG.add(createTubeAlongPoints([[0, 0.158, 0.154], [0, 0.095, 0.132], [0, 0.026, 0.082]], 0.0075, 14, 7, materials.get('trachea'), disposables).mesh);
  rootPivot.add(trG);
  registerOrganGroup(organGroups, 'traquea', trG);

  // Siringe (avian vocal organ at tracheal bifurcation)
  const syrG = new THREE.Group();
  addPartMesh(syrG, new THREE.SphereGeometry(0.012, 10, 8), materials.get('syrinx'), [0, 0.024, 0.076], undefined, [1.2, 0.9, 1.0], disposables);
  rootPivot.add(syrG);
  registerOrganGroup(organGroups, 'siringe', syrG);

  // Compact RIGID dorsal avian lungs tucked tightly against dorsal ribs (NOT large mammal balloons!)
  const lungsGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(lungsGroup, new THREE.SphereGeometry(0.022, 12, 10), materials.get('lung'), [s * 0.026, 0.032, 0.022], undefined, [0.85, 0.72, 1.45], disposables);
  }
  rootPivot.add(lungsGroup);
  registerOrganGroup(organGroups, 'pulmones', lungsGroup);

  // Avian Air Sacs (Sacos aéreos: clavicular, torácicos craneales, torácicos caudales, abdominales)
  const airSacsGroups: THREE.Group[] = [];
  const airSacsMaster = new THREE.Group();
  const sacSpecs: { pos: [number, number, number]; scale: [number, number, number] }[] = [
    { pos: [0, 0.008, 0.078], scale: [1.3, 0.85, 0.9] }, // clavicular
    { pos: [0.038, 0.012, 0.042], scale: [0.75, 0.85, 1.1] }, // cranial thoracic L
    { pos: [-0.038, 0.012, 0.042], scale: [0.75, 0.85, 1.1] }, // cranial thoracic R
    { pos: [0.04, 0.006, -0.015], scale: [0.8, 0.9, 1.25] }, // caudal thoracic L
    { pos: [-0.04, 0.006, -0.015], scale: [0.8, 0.9, 1.25] }, // caudal thoracic R
    { pos: [0.038, 0.008, -0.068], scale: [0.85, 1.0, 1.45] }, // abdominal L
    { pos: [-0.038, 0.008, -0.068], scale: [0.85, 1.0, 1.45] }, // abdominal R
  ];
  for (const spec of sacSpecs) {
    const sg = new THREE.Group();
    sg.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    addPartMesh(sg, new THREE.SphereGeometry(0.021, 12, 10), materials.get('air_sac'), [0, 0, 0], undefined, spec.scale, disposables);
    airSacsMaster.add(sg);
    airSacsGroups.push(sg);
  }
  rootPivot.add(airSacsMaster);
  registerOrganGroup(organGroups, 'sacos_aereos', airSacsMaster);

  // Unidirectional Avian Airflow Track: Trachea -> Caudal/Abdominal Air Sacs -> Rigid Lungs -> Cranial Sacs -> Trachea!
  const respiratoryFlow = createFlowTrack(
    [
      [0, 0.14, 0.148],
      [0, 0.024, 0.076],
      [0.038, 0.008, -0.065],
      [0.026, 0.032, 0.015],
      [0.036, 0.012, 0.048],
      [0, 0.024, 0.078],
      [0, 0.14, 0.152],
    ],
    Math.max(10, Math.floor(particleBudget * 0.65)),
    0.0062,
    materials.get('airflow_particle'),
    rootPivot,
    disposables,
  );

  // Circulatory (Rapid 4-chamber avian heart)
  const heartGroup = buildSculptedAnimalHeart(0.028, materials.get('heart'), materials.get('artery'), materials.get('vein'), disposables);
  heartGroup.position.set(0.0, -0.016, 0.062);
  rootPivot.add(heartGroup);
  registerOrganGroup(organGroups, 'corazon', heartGroup);

  const vesselsG = new THREE.Group();
  const aortaPts: [number, number, number][] = [[0, -0.002, 0.062], [0, 0.026, 0.045], [0, 0.024, -0.055]];
  const cavaPts: [number, number, number][] = [[-0.01, 0.012, -0.055], [-0.01, 0.005, 0.02], [-0.008, -0.012, 0.064]];
  vesselsG.add(createTubeAlongPoints(aortaPts, 0.0045, 12, 6, materials.get('artery'), disposables).mesh);
  vesselsG.add(createTubeAlongPoints(cavaPts, 0.0045, 12, 6, materials.get('vein'), disposables).mesh);
  rootPivot.add(vesselsG);
  registerOrganGroup(organGroups, 'vasos_sanguineos', vesselsG);

  const arterialFlow = createFlowTrack(aortaPts, Math.max(7, Math.floor(particleBudget * 0.45)), 0.0042, materials.get('blood_oxygenated'), rootPivot, disposables);
  const venousFlow = createFlowTrack(cavaPts, Math.max(7, Math.floor(particleBudget * 0.45)), 0.0042, materials.get('blood_deoxygenated'), rootPivot, disposables);

  // Nervous (Avian brain with prominent optic lobes & cerebellum)
  const brainG = new THREE.Group();
  addPartMesh(brainG, new THREE.SphereGeometry(0.016, 10, 8), materials.get('brain'), [0, 0.014, 0.002], undefined, [1.0, 0.9, 1.15], disposables);
  for (const s of [-1, 1]) {
    // Large avian optic lobes
    addPartMesh(brainG, new THREE.SphereGeometry(0.008, 8, 6), materials.get('brain'), [s * 0.012, 0.008, -0.004], undefined, undefined, disposables);
  }
  addPartMesh(brainG, new THREE.SphereGeometry(0.011, 8, 8), materials.get('cerebellum'), [0, 0.01, -0.014], undefined, undefined, disposables);
  headPivot.add(brainG);
  registerOrganGroup(organGroups, 'cerebro', brainG);

  const cordG = new THREE.Group();
  const cordPts: [number, number, number][] = [[0, 0.175, 0.135], [0, 0.095, 0.11], [0, 0.052, 0.04], [0, 0.04, -0.075]];
  cordG.add(createTubeAlongPoints(cordPts, 0.0038, 16, 6, materials.get('spinal_cord'), disposables).mesh);
  for (const s of [-1, 1]) {
    cordG.add(createTubeAlongPoints([[0, 0.048, 0.04], [s * 0.048, 0.022, 0.03], [s * 0.068, 0.01, -0.02]], 0.0022, 8, 5, materials.get('nerve'), disposables).mesh);
  }
  rootPivot.add(cordG);
  registerOrganGroup(organGroups, 'medula_nervios', cordG);

  const nervousFlow = createFlowTrack(
    [[0, 0.175, 0.135], [0, 0.048, 0.04], [0.048, 0.022, 0.03], [0.068, 0.01, -0.02]],
    Math.max(7, Math.floor(particleBudget * 0.45)),
    0.0042,
    materials.get('neural_pulse'),
    rootPivot,
    disposables,
  );

  // Urinary: TRI-LOBED AVIAN KIDNEYS tucked in synsacrum + URETERS DIRECTLY TO CLOACA (NO URINARY BLADDER!)
  const kidG = new THREE.Group();
  for (const s of [-1, 1]) {
    for (let l = 0; l < 3; l++) {
      addPartMesh(kidG, new THREE.SphereGeometry(0.011, 8, 6), materials.get('kidney'), [s * 0.018, 0.024 - l * 0.006, -0.028 - l * 0.02], undefined, [0.85, 0.72, 1.15], disposables);
    }
  }
  rootPivot.add(kidG);
  registerOrganGroup(organGroups, 'rinones', kidG);

  const cloacaUrinG = new THREE.Group();
  for (const s of [-1, 1]) {
    cloacaUrinG.add(createTubeAlongPoints([[s * 0.018, 0.016, -0.045], [s * 0.01, -0.006, -0.08], [0, -0.022, -0.104]], 0.0026, 8, 5, materials.get('ureter'), disposables).mesh);
  }
  rootPivot.add(cloacaUrinG);
  registerOrganGroup(organGroups, 'ureteres_cloaca_aviar', cloacaUrinG);

  const urinaryFlow = createFlowTrack(
    [[0.018, 0.018, -0.035], [0.012, 0.0, -0.072], [0, -0.022, -0.106]],
    Math.max(6, Math.floor(particleBudget * 0.35)),
    0.0038,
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
    backLeft,
    backRight,
    leftWing,
    rightWing,
    baseRootY: 0.245,
    restRotations: new Map(),
  };
  snapshotRestRotations(joints);

  return {
    species: 'gallina',
    bodyRoot,
    joints,
    organGroups,
    skinGroups,
    coatGroups,
    adiposeGroups,
    heartGroup,
    lungsGroup,
    airSacsGroups,
    gizzardGroup,
    activeMuscleMeshes,
    arterialFlow,
    venousFlow,
    digestiveFlow,
    respiratoryFlow,
    nervousFlow,
    urinaryFlow,
    heightMeters: 0.42,
    bodyLengthMeters: 0.44,
    bodyWidthMeters: 0.24,
    disposables,
  };
}

/**
 * Magnified sensory model: Ojo aviar (large globe, ring of scleral ossicles, pecten oculi).
 */
export function buildAvianEyeSensoryModel(
  materials: VeterinaryMaterialBank,
  disposables: THREE.BufferGeometry[],
): { group: THREE.Group; animTargets: { pupil: THREE.Object3D; pecten: THREE.Object3D } } {
  const group = new THREE.Group();
  group.name = 'sensory_ojo_aviar';

  // Characteristic flattened-front / wide-posterior avian eye globe
  addPartMesh(group, new THREE.SphereGeometry(0.45, 24, 18, 0, Math.PI * 1.36), materials.get('sensory_sclera'), [0, 0, -0.04], [0, -Math.PI * 0.25, 0], [1.05, 1.05, 0.88], disposables);
  addPartMesh(group, new THREE.SphereGeometry(0.41, 20, 16, 0, Math.PI * 1.36), materials.get('sensory_retina'), [0, 0, -0.04], [0, -Math.PI * 0.25, 0], [1.05, 1.05, 0.88], disposables);

  // Distinctive Ring of Scleral Ossicles (anillo de osículos esclerales)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    addPartMesh(
      group,
      new THREE.BoxGeometry(0.068, 0.042, 0.022),
      materials.get('sensory_ossicle'),
      [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.24],
      [0, 0, a + Math.PI / 2],
      undefined,
      disposables,
    );
  }

  // Cornea, vivid iris & round avian pupil
  addPartMesh(group, new THREE.SphereGeometry(0.28, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), materials.get('sensory_cornea'), [0, 0, 0.28], [Math.PI / 2, 0, 0], undefined, disposables);
  addPartMesh(group, new THREE.RingGeometry(0.11, 0.25, 24), materials.get('sensory_iris'), [0, 0, 0.33], undefined, undefined, disposables);
  const pupil = addPartMesh(group, new THREE.CylinderGeometry(0.115, 0.115, 0.02, 18), materials.get('sensory_pupil'), [0, 0, 0.335], [Math.PI / 2, 0, 0], undefined, disposables);
  addPartMesh(group, new THREE.SphereGeometry(0.18, 16, 12), materials.get('sensory_lens'), [0, 0, 0.18], undefined, [1.0, 1.0, 0.6], disposables);

  // Distinctive pleated vascular PECTEN OCULI projecting from optic disc into vitreous
  const pecten = new THREE.Group();
  pecten.position.set(0.02, -0.14, -0.34);
  for (let f = -3; f <= 3; f++) {
    addPartMesh(pecten, new THREE.BoxGeometry(0.022, 0.18, 0.16), materials.get('sensory_pecten'), [f * 0.026, 0.08, 0.07], [0.25, f * 0.08, 0], undefined, disposables);
  }
  group.add(pecten);

  group.add(createTubeAlongPoints([[0, -0.12, -0.4], [-0.04, -0.18, -0.72]], 0.062, 10, 10, materials.get('nerve'), disposables).mesh);

  return { group, animTargets: { pupil, pecten } };
}
