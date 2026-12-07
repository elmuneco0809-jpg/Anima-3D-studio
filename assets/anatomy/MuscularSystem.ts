/**
 * MuscularSystem.ts
 * Superficial and deep anatomical muscle groups mounted directly onto the skeletal
 * joint hierarchy so muscles remain connected during walking, arm curl, squat, and breathing,
 * with stylized educational contraction/bulging hooks (explicitly not biomechanical FEA).
 */

import * as THREE from 'three';
import type { AnatomyLayerId } from './AnatomyConfig';
import type { AnatomyMaterialBank } from './AnatomyMaterials';
import type { SkeletonJointRig } from './SkeletalSystem';

export interface MuscleDeformTargets {
  leftBiceps: THREE.Object3D;
  rightBiceps: THREE.Object3D;
  leftTriceps: THREE.Object3D;
  rightTriceps: THREE.Object3D;
  leftQuadriceps: THREE.Object3D;
  rightQuadriceps: THREE.Object3D;
  leftHamstrings: THREE.Object3D;
  rightHamstrings: THREE.Object3D;
  leftCalves: THREE.Object3D;
  rightCalves: THREE.Object3D;
  pectorals: THREE.Object3D;
  abdominals: THREE.Object3D;
}

export interface MuscularSystemBuild {
  superficialGroups: THREE.Group[];
  deepGroups: THREE.Group[];
  organGroups: Record<string, THREE.Group[]>;
  deformTargets: MuscleDeformTargets;
  disposables: THREE.BufferGeometry[];
}

function makeMuscleBelly(
  radius: number,
  sx: number,
  sy: number,
  sz: number,
  mat: THREE.Material,
  disposables: THREE.BufferGeometry[],
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 14, 12);
  disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildMuscularSystem(
  joints: SkeletonJointRig,
  materials: AnatomyMaterialBank,
): MuscularSystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};
  const superficialGroups: THREE.Group[] = [];
  const deepGroups: THREE.Group[] = [];

  const supMat = materials.get('muscle_superficial');
  const deepMat = materials.get('muscle_deep');
  const tendonMat = materials.get('tendon');

  function registerMuscle(
    organId: string,
    layer: AnatomyLayerId,
    parent: THREE.Object3D,
  ): THREE.Group {
    const g = new THREE.Group();
    g.name = `muscle_${organId}`;
    g.userData.organId = organId;
    g.userData.layerId = layer;
    parent.add(g);
    if (!organGroups[organId]) organGroups[organId] = [];
    organGroups[organId].push(g);
    if (layer === 'musculatura_superficial') superficialGroups.push(g);
    else deepGroups.push(g);
    return g;
  }

  function finalizeTag(g: THREE.Group, organId: string, layer: AnatomyLayerId) {
    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.organId = organId;
        c.userData.layerId = layer;
      }
    });
  }

  // ---------------- NECK: ESTERNOCLEIDOMASTOIDEOS ----------------
  const scmGroup = registerMuscle('esternocleidomastoideos', 'musculatura_superficial', joints.neckPivot);
  for (const side of [-1, 1]) {
    const band = makeMuscleBelly(0.018, 0.72, 3.6, 0.65, supMat, disposables);
    band.position.set(side * 0.034, 0.055, 0.036);
    band.rotation.set(0.28, 0, side * 0.34);
    scmGroup.add(band);
  }
  finalizeTag(scmGroup, 'esternocleidomastoideos', 'musculatura_superficial');

  // ---------------- BACK: TRAPECIOS & DORSALES ----------------
  const trapGroup = registerMuscle('trapecios', 'musculatura_superficial', joints.thoraxPivot);
  for (const side of [-1, 1]) {
    const upper = makeMuscleBelly(0.044, 1.45, 1.65, 0.56, supMat, disposables);
    upper.position.set(side * 0.068, 0.255, -0.056);
    upper.rotation.set(0.18, side * -0.18, side * 0.48);
    trapGroup.add(upper);

    const lower = makeMuscleBelly(0.04, 1.05, 2.0, 0.45, supMat, disposables);
    lower.position.set(side * 0.042, 0.165, -0.075);
    lower.rotation.z = side * -0.22;
    trapGroup.add(lower);
  }
  finalizeTag(trapGroup, 'trapecios', 'musculatura_superficial');

  const dorsalesGroup = registerMuscle('dorsales', 'musculatura_profunda', joints.thoraxPivot);
  for (const side of [-1, 1]) {
    const lat = makeMuscleBelly(0.052, 1.25, 2.35, 0.45, deepMat, disposables);
    lat.position.set(side * 0.102, 0.085, -0.068);
    lat.rotation.set(0.06, side * 0.25, side * -0.18);
    dorsalesGroup.add(lat);
  }
  finalizeTag(dorsalesGroup, 'dorsales', 'musculatura_profunda');

  // ---------------- CHEST: PECTORALES ----------------
  const pecsGroup = registerMuscle('pectorales', 'musculatura_superficial', joints.ribCageGroup);
  for (const side of [-1, 1]) {
    const pec = makeMuscleBelly(0.052, 1.42, 1.08, 0.52, supMat, disposables);
    pec.position.set(side * 0.078, 0.062, 0.118);
    pec.rotation.y = side * -0.28;
    pecsGroup.add(pec);
  }
  finalizeTag(pecsGroup, 'pectorales', 'musculatura_superficial');

  // ---------------- CORE: ABDOMINALES & OBLICUOS ----------------
  const absGroup = registerMuscle('abdominales', 'musculatura_superficial', joints.lumbarPivot);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const pack = makeMuscleBelly(0.028, 1.05, 1.12, 0.46, supMat, disposables);
      pack.position.set(side * 0.032, 0.03 + row * 0.058, 0.128);
      absGroup.add(pack);
    }
  }
  const lineaAlba = makeMuscleBelly(0.012, 0.45, 7.8, 0.35, tendonMat, disposables);
  lineaAlba.position.set(0, 0.09, 0.132);
  absGroup.add(lineaAlba);
  finalizeTag(absGroup, 'abdominales', 'musculatura_superficial');

  const oblicuosGroup = registerMuscle('oblicuos', 'musculatura_profunda', joints.lumbarPivot);
  for (const side of [-1, 1]) {
    const ob = makeMuscleBelly(0.04, 0.65, 2.55, 1.12, deepMat, disposables);
    ob.position.set(side * 0.115, 0.085, 0.055);
    ob.rotation.y = side * 0.3;
    oblicuosGroup.add(ob);
  }
  finalizeTag(oblicuosGroup, 'oblicuos', 'musculatura_profunda');

  // ---------------- GLUTES ----------------
  const glutesGroup = registerMuscle('gluteos', 'musculatura_superficial', joints.pelvisPivot);
  for (const side of [-1, 1]) {
    const glute = makeMuscleBelly(0.066, 1.08, 1.24, 0.82, supMat, disposables);
    glute.position.set(side * 0.078, -0.025, -0.072);
    glutesGroup.add(glute);
  }
  finalizeTag(glutesGroup, 'gluteos', 'musculatura_superficial');

  // ---------------- ARMS: DELTOIDS, BICEPS, TRICEPS, FOREARMS ----------------
  function buildArmMuscles(side: -1 | 1, shoulder: THREE.Group, elbow: THREE.Group) {
    const deltGroup = registerMuscle('deltoides', 'musculatura_superficial', shoulder);
    const delt = makeMuscleBelly(0.044, 0.96, 1.32, 0.94, supMat, disposables);
    delt.position.set(side * 0.016, -0.024, 0.002);
    deltGroup.add(delt);
    finalizeTag(deltGroup, 'deltoides', 'musculatura_superficial');

    const bicepsGroup = registerMuscle('biceps', 'musculatura_superficial', shoulder);
    bicepsGroup.position.set(side * 0.012, -0.145, 0.024);
    const bicepsBelly = makeMuscleBelly(0.026, 0.96, 3.25, 0.92, supMat, disposables);
    bicepsGroup.add(bicepsBelly);
    const bicepsTendon = makeMuscleBelly(0.012, 0.65, 1.9, 0.65, tendonMat, disposables);
    bicepsTendon.position.set(0, -0.095, -0.006);
    bicepsGroup.add(bicepsTendon);
    finalizeTag(bicepsGroup, 'biceps', 'musculatura_superficial');

    const tricepsGroup = registerMuscle('triceps', 'musculatura_superficial', shoulder);
    tricepsGroup.position.set(side * 0.012, -0.145, -0.024);
    const tricepsBelly = makeMuscleBelly(0.027, 0.98, 3.35, 0.88, supMat, disposables);
    tricepsGroup.add(tricepsBelly);
    finalizeTag(tricepsGroup, 'triceps', 'musculatura_superficial');

    const forearmGroup = registerMuscle('antebrazo_musculos', 'musculatura_superficial', elbow);
    const flexors = makeMuscleBelly(0.023, 0.95, 3.6, 0.88, supMat, disposables);
    flexors.position.set(side * -0.006, -0.098, 0.012);
    forearmGroup.add(flexors);

    const extensors = makeMuscleBelly(0.021, 0.92, 3.45, 0.82, deepMat, disposables);
    extensors.position.set(side * 0.008, -0.098, -0.012);
    forearmGroup.add(extensors);
    finalizeTag(forearmGroup, 'antebrazo_musculos', 'musculatura_superficial');

    return { bicepsGroup, tricepsGroup };
  }

  const leftArmM = buildArmMuscles(1, joints.leftShoulder, joints.leftElbow);
  const rightArmM = buildArmMuscles(-1, joints.rightShoulder, joints.rightElbow);

  // ---------------- LEGS: QUADS, HAMSTRINGS, CALVES, TIBIALIS ANTERIOR ----------------
  function buildLegMuscles(side: -1 | 1, hip: THREE.Group, knee: THREE.Group) {
    const quadGroup = registerMuscle('cuadriceps', 'musculatura_superficial', hip);
    quadGroup.position.set(side * 0.008, -0.2, 0.032);
    const rectus = makeMuscleBelly(0.036, 1.15, 4.15, 0.95, supMat, disposables);
    quadGroup.add(rectus);
    const vastusLat = makeMuscleBelly(0.03, 0.95, 3.65, 0.88, supMat, disposables);
    vastusLat.position.set(side * 0.028, -0.015, -0.014);
    quadGroup.add(vastusLat);
    finalizeTag(quadGroup, 'cuadriceps', 'musculatura_superficial');

    const hamGroup = registerMuscle('isquiotibiales', 'musculatura_profunda', hip);
    hamGroup.position.set(side * 0.006, -0.205, -0.034);
    const hamBelly = makeMuscleBelly(0.035, 1.12, 4.0, 0.88, deepMat, disposables);
    hamGroup.add(hamBelly);
    finalizeTag(hamGroup, 'isquiotibiales', 'musculatura_profunda');

    const calfGroup = registerMuscle('gastrocnemios', 'musculatura_superficial', knee);
    calfGroup.position.set(0, -0.145, -0.032);
    const calfMed = makeMuscleBelly(0.025, 0.88, 3.35, 0.86, supMat, disposables);
    calfMed.position.set(side * -0.012, 0.01, 0);
    calfGroup.add(calfMed);
    const calfLat = makeMuscleBelly(0.023, 0.85, 3.1, 0.84, supMat, disposables);
    calfLat.position.set(side * 0.014, 0.014, 0);
    calfGroup.add(calfLat);
    const achilles = makeMuscleBelly(0.011, 0.72, 4.5, 0.72, tendonMat, disposables);
    achilles.position.set(0, -0.145, 0.004);
    calfGroup.add(achilles);
    finalizeTag(calfGroup, 'gastrocnemios', 'musculatura_superficial');

    const tibGroup = registerMuscle('tibiales_anteriores', 'musculatura_profunda', knee);
    const tib = makeMuscleBelly(0.018, 0.86, 5.2, 0.76, deepMat, disposables);
    tib.position.set(side * 0.015, -0.175, 0.024);
    tibGroup.add(tib);
    finalizeTag(tibGroup, 'tibiales_anteriores', 'musculatura_profunda');

    return { quadGroup, hamGroup, calfGroup };
  }

  const leftLegM = buildLegMuscles(1, joints.leftHip, joints.leftKnee);
  const rightLegM = buildLegMuscles(-1, joints.rightHip, joints.rightKnee);

  return {
    superficialGroups,
    deepGroups,
    organGroups,
    deformTargets: {
      leftBiceps: leftArmM.bicepsGroup,
      rightBiceps: rightArmM.bicepsGroup,
      leftTriceps: leftArmM.tricepsGroup,
      rightTriceps: rightArmM.tricepsGroup,
      leftQuadriceps: leftLegM.quadGroup,
      rightQuadriceps: rightLegM.quadGroup,
      leftHamstrings: leftLegM.hamGroup,
      rightHamstrings: rightLegM.hamGroup,
      leftCalves: leftLegM.calfGroup,
      rightCalves: rightLegM.calfGroup,
      pectorals: pecsGroup,
      abdominals: absGroup,
    },
    disposables,
  };
}
