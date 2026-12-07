/**
 * FelineAnatomy.ts
 * Differentiated 3D procedural anatomy for the adult domestic cat (Felis catus):
 * - Slender agile digitigrade skeleton (short rounded skull, sharp canines, floating vestigial clavicles,
 *   flexible thoracolumbar spine, long balancing tail)
 * - Feline jumping musculature (powerful hindlimb quadriceps/gluteals/hamstrings, supple epaxials)
 * - Strict carnivore short digestive tract
 * - Mammalian lungs + diaphragm, rapid feline heart, agile cerebellum, kidneys + bladder
 * - Magnified sensory model: Ojo felino (vertical slit pupil, tapetum lucidum, lens, retina).
 *
 * Standing height ~0.30 m at shoulder, body length ~0.56 m.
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

export function buildFelineAnatomy(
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
  bodyRoot.name = 'feline_anatomy_root';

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

  // Pelvis/trunk at y=0.255 (slender adult cat ~0.30m shoulder height)
  const rootPivot = new THREE.Group();
  rootPivot.position.set(0, 0.255, -0.01);
  bodyRoot.add(rootPivot);

  const spineFrontPivot = new THREE.Group();
  spineFrontPivot.position.set(0, 0.008, 0.06);
  rootPivot.add(spineFrontPivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.022, 0.13);
  spineFrontPivot.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.062, 0.056);
  neckPivot.add(headPivot);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.02, 0.012);
  headPivot.add(jawPivot);

  // Long agile feline tail (5 segments)
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = rootPivot;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.012 : 0.01, i === 0 ? -0.165 : -0.056);
    seg.rotation.x = i === 0 ? 0.42 : 0.12 - i * 0.05;
    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  function buildFelineForelimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group();
    upper.position.set(side * 0.044, -0.014, 0.095);
    spineFrontPivot.add(upper);

    const mid = new THREE.Group();
    mid.position.set(0, -0.082, -0.032);
    upper.add(mid);

    const lower = new THREE.Group();
    lower.position.set(0, -0.094, 0.01);
    mid.add(lower);

    const distal = new THREE.Group();
    distal.position.set(0, -0.052, 0.012);
    lower.add(distal);

    const g1 = new THREE.Group();
    addPartMesh(g1, new THREE.CapsuleGeometry(0.0072, 0.072, 5, 8), boneMat, [0, -0.04, -0.016], [0.36, 0, 0], undefined, disposables);
    upper.add(g1);

    const g2 = new THREE.Group();
    addPartMesh(g2, new THREE.CapsuleGeometry(0.0058, 0.086, 5, 8), boneMat, [0, -0.046, 0.004], [-0.08, 0, 0], undefined, disposables);
    addPartMesh(g2, new THREE.CapsuleGeometry(0.0042, 0.084, 5, 8), boneMat, [0, -0.044, -0.006], [-0.06, 0, 0], undefined, disposables);
    mid.add(g2);

    const g3 = new THREE.Group();
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(g3, new THREE.CylinderGeometry(0.0025, 0.0022, 0.048, 5), boneMat, [d * 0.0045, -0.025, 0.006], [-0.22, 0, 0], undefined, disposables);
    }
    lower.add(g3);

    const g4 = new THREE.Group();
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(g4, new THREE.CapsuleGeometry(0.0028, 0.016, 4, 6), boneMat, [d * 0.0048, -0.008, 0.012], [1.15, 0, 0], undefined, disposables);
      // Curved retractable feline claw
      addPartMesh(g4, new THREE.ConeGeometry(0.0022, 0.011, 5), hoofMat, [d * 0.0048, -0.007, 0.023], [1.2, 0, 0], undefined, disposables);
    }
    distal.add(g4);

    registerOrganGroup(organGroups, 'extremidades_anteriores', g1);
    registerOrganGroup(organGroups, 'extremidades_anteriores', g2);
    registerOrganGroup(organGroups, 'extremidades_anteriores', g3);
    registerOrganGroup(organGroups, 'extremidades_anteriores', g4);

    const m1 = new THREE.Group();
    const tri = addPartMesh(m1, new THREE.CapsuleGeometry(0.014, 0.064, 5, 8), muscleActMat, [0, -0.038, -0.02], [0.34, 0, 0], [0.9, 1, 1.25], disposables);
    activeMuscleMeshes.push(tri);
    upper.add(m1);
    registerOrganGroup(organGroups, 'musculos_extremidades', m1);

    const m2 = new THREE.Group();
    addPartMesh(m2, new THREE.CapsuleGeometry(0.01, 0.072, 5, 8), muscleSupMat, [0, -0.042, 0.002], [-0.07, 0, 0], undefined, disposables);
    mid.add(m2);
    registerOrganGroup(organGroups, 'musculos_extremidades', m2);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.003],
      [coatGroups, coatMat, 0.007],
    ] as const) {
      const s1 = new THREE.Group();
      addPartMesh(s1, new THREE.CapsuleGeometry(0.016 + bias, 0.068, 5, 8), mat, [0, -0.04, -0.015], [0.36, 0, 0], undefined, disposables);
      upper.add(s1);
      arr.push(s1);
      const s2 = new THREE.Group();
      addPartMesh(s2, new THREE.CapsuleGeometry(0.012 + bias * 0.7, 0.084, 5, 8), mat, [0, -0.046, 0.004], [-0.08, 0, 0], undefined, disposables);
      mid.add(s2);
      arr.push(s2);
      const s3 = new THREE.Group();
      addPartMesh(s3, new THREE.CapsuleGeometry(0.009 + bias * 0.5, 0.048, 5, 8), mat, [0, -0.025, 0.006], [-0.22, 0, 0], undefined, disposables);
      lower.add(s3);
      arr.push(s3);
      const s4 = new THREE.Group();
      addPartMesh(s4, new THREE.SphereGeometry(0.013 + bias * 0.4, 8, 8), mat, [0, -0.008, 0.011], undefined, [1, 0.55, 1.3], disposables);
      distal.add(s4);
      arr.push(s4);
    }
    return { upper, mid, lower, distal };
  }

  function buildFelineHindlimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group();
    upper.position.set(side * 0.046, -0.01, -0.13);
    rootPivot.add(upper);

    const mid = new THREE.Group();
    mid.position.set(0, -0.088, 0.036);
    upper.add(mid);

    const lower = new THREE.Group();
    lower.position.set(0, -0.095, -0.042);
    mid.add(lower);

    const distal = new THREE.Group();
    distal.position.set(0, -0.062, 0.01);
    lower.add(distal);

    const g1 = new THREE.Group();
    addPartMesh(g1, new THREE.CapsuleGeometry(0.0082, 0.082, 5, 8), boneMat, [0, -0.044, 0.018], [-0.38, 0, 0], undefined, disposables);
    upper.add(g1);
    const g2 = new THREE.Group();
    addPartMesh(g2, new THREE.CapsuleGeometry(0.0065, 0.09, 5, 8), boneMat, [0, -0.048, -0.02], [0.42, 0, 0], undefined, disposables);
    mid.add(g2);
    const g3 = new THREE.Group();
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(g3, new THREE.CylinderGeometry(0.0025, 0.0022, 0.058, 5), boneMat, [d * 0.0045, -0.03, 0.004], [-0.14, 0, 0], undefined, disposables);
    }
    lower.add(g3);
    const g4 = new THREE.Group();
    for (let d = -1.5; d <= 1.5; d += 1) {
      addPartMesh(g4, new THREE.CapsuleGeometry(0.0028, 0.016, 4, 6), boneMat, [d * 0.0048, -0.008, 0.012], [1.15, 0, 0], undefined, disposables);
    }
    distal.add(g4);

    registerOrganGroup(organGroups, 'extremidades_posteriores', g1);
    registerOrganGroup(organGroups, 'extremidades_posteriores', g2);
    registerOrganGroup(organGroups, 'extremidades_posteriores', g3);
    registerOrganGroup(organGroups, 'extremidades_posteriores', g4);

    // Powerful feline jumping thigh & calf muscles!
    const mThigh = new THREE.Group();
    const quad = addPartMesh(mThigh, new THREE.CapsuleGeometry(0.02, 0.074, 6, 10), muscleActMat, [side * 0.004, -0.04, 0.018], [-0.34, 0, 0], [1.0, 1.0, 1.38], disposables);
    const ham = addPartMesh(mThigh, new THREE.CapsuleGeometry(0.018, 0.072, 6, 10), muscleActMat, [side * 0.003, -0.042, -0.012], [-0.18, 0, 0], undefined, disposables);
    activeMuscleMeshes.push(quad, ham);
    upper.add(mThigh);
    registerOrganGroup(organGroups, 'musculos_extremidades', mThigh);

    const mShin = new THREE.Group();
    const calf = addPartMesh(mShin, new THREE.CapsuleGeometry(0.012, 0.068, 5, 8), muscleActMat, [0, -0.038, -0.024], [0.4, 0, 0], undefined, disposables);
    activeMuscleMeshes.push(calf);
    mid.add(mShin);
    registerOrganGroup(organGroups, 'musculos_extremidades', mShin);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.003],
      [coatGroups, coatMat, 0.007],
    ] as const) {
      const s1 = new THREE.Group();
      addPartMesh(s1, new THREE.CapsuleGeometry(0.022 + bias, 0.072, 6, 10), mat, [0, -0.042, 0.008], [-0.3, 0, 0], [0.92, 1, 1.3], disposables);
      upper.add(s1);
      arr.push(s1);
      const s2 = new THREE.Group();
      addPartMesh(s2, new THREE.CapsuleGeometry(0.013 + bias * 0.7, 0.082, 5, 8), mat, [0, -0.048, -0.02], [0.42, 0, 0], undefined, disposables);
      mid.add(s2);
      arr.push(s2);
      const s3 = new THREE.Group();
      addPartMesh(s3, new THREE.CapsuleGeometry(0.009 + bias * 0.5, 0.056, 5, 8), mat, [0, -0.03, 0.004], [-0.14, 0, 0], undefined, disposables);
      lower.add(s3);
      arr.push(s3);
      const s4 = new THREE.Group();
      addPartMesh(s4, new THREE.SphereGeometry(0.013 + bias * 0.4, 8, 8), mat, [0, -0.008, 0.011], undefined, [1, 0.55, 1.3], disposables);
      distal.add(s4);
      arr.push(s4);
    }

    return { upper, mid, lower, distal };
  }

  const frontLeft = buildFelineForelimb(1);
  const frontRight = buildFelineForelimb(-1);
  const backLeft = buildFelineHindlimb(1);
  const backRight = buildFelineHindlimb(-1);

  // Rounded feline skull with large forward orbits & short muzzle
  const skullG = new THREE.Group();
  addPartMesh(skullG, new THREE.SphereGeometry(0.038, 14, 12), boneMat, [0, 0.012, 0.002], undefined, [1.02, 0.94, 1.06], disposables);
  // Short feline maxilla
  addPartMesh(skullG, new THREE.SphereGeometry(0.024, 10, 10), boneMat, [0, -0.004, 0.04], undefined, [1.0, 0.72, 1.0], disposables);
  // Large feline orbital rims
  for (const s of [-1, 1]) {
    addPartMesh(skullG, new THREE.TorusGeometry(0.014, 0.0032, 6, 12), boneMat, [s * 0.019, 0.008, 0.032], [0.1, s * 0.35, 0], undefined, disposables);
    // Needle-like feline upper canine
    addPartMesh(skullG, new THREE.ConeGeometry(0.003, 0.014, 6), toothMat, [s * 0.012, -0.016, 0.052], [Math.PI, 0, 0], undefined, disposables);
  }
  headPivot.add(skullG);
  registerOrganGroup(organGroups, 'craneo', skullG);

  const jawG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(jawG, new THREE.CapsuleGeometry(0.0052, 0.045, 5, 8), boneMat, [s * 0.013, -0.002, 0.025], [Math.PI / 2, 0, s * -0.18], undefined, disposables);
    addPartMesh(jawG, new THREE.ConeGeometry(0.0028, 0.011, 6), toothMat, [s * 0.01, 0.006, 0.042], undefined, undefined, disposables);
  }
  jawPivot.add(jawG);
  registerOrganGroup(organGroups, 'mandibula', jawG);

  // Flexible feline spine
  const spineNeckG = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    addPartMesh(spineNeckG, new THREE.CylinderGeometry(0.01, 0.01, 0.015, 7), boneMat, [0, 0.008 + t * 0.056, t * 0.054], [0.7, 0, 0], undefined, disposables);
  }
  neckPivot.add(spineNeckG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineNeckG);

  const spineTrunkG = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const z = -0.15 + (i / 11) * 0.32;
    const y = 0.032 + Math.sin((i / 11) * Math.PI) * 0.012;
    addPartMesh(spineTrunkG, new THREE.CylinderGeometry(0.01, 0.01, 0.024, 7), boneMat, [0, y, z], [Math.PI / 2, 0, 0], undefined, disposables);
  }
  rootPivot.add(spineTrunkG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineTrunkG);

  for (let i = 0; i < tailSegments.length; i++) {
    const tg = new THREE.Group();
    const r = 0.0068 - i * 0.0009;
    addPartMesh(tg, new THREE.CylinderGeometry(r * 0.9, r, 0.052, 6), boneMat, [0, 0.004, -0.026], [Math.PI / 2, 0, 0], undefined, disposables);
    tailSegments[i].add(tg);
    registerOrganGroup(organGroups, 'vertebras_caudales', tg);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.003],
      [coatGroups, coatMat, 0.0085],
    ] as const) {
      const sh = new THREE.Group();
      addPartMesh(sh, new THREE.CapsuleGeometry(r + bias, 0.044, 5, 8), mat, [0, 0.004, -0.026], [Math.PI / 2, 0, 0], undefined, disposables);
      tailSegments[i].add(sh);
      arr.push(sh);
    }
  }

  // Slender ribcage (13 pairs) + vestigial floating clavicles + scapulae + pelvis
  const ribsG = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const z = 0.145 - t * 0.19;
    const w = 0.04 + Math.sin(t * Math.PI) * 0.016;
    const d = 0.075 + Math.sin(t * Math.PI * 0.85) * 0.022;
    for (const s of [-1, 1]) {
      ribsG.add(
        createTubeAlongPoints(
          [
            [s * 0.008, 0.032, z],
            [s * w, -0.006, z - 0.008],
            [s * w * 0.72, -d + 0.028, z + 0.004],
            [s * 0.008, -d + 0.022, z + 0.014],
          ],
          0.0032,
          10,
          5,
          boneMat,
          disposables,
        ).mesh,
      );
    }
  }
  addPartMesh(ribsG, new THREE.CapsuleGeometry(0.006, 0.13, 5, 7), cartMat, [0, -0.068, 0.075], [Math.PI / 2 - 0.1, 0, 0], undefined, disposables);
  spineFrontPivot.add(ribsG);
  registerOrganGroup(organGroups, 'costillas_esternon', ribsG);

  const scapG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(scapG, new THREE.BoxGeometry(0.006, 0.078, 0.038), boneMat, [s * 0.046, 0.012, 0.08], [-0.4, 0, s * -0.14], undefined, disposables);
    // Vestigial floating feline clavicle
    addPartMesh(scapG, new THREE.CylinderGeometry(0.002, 0.002, 0.026, 5), boneMat, [s * 0.026, -0.022, 0.125], [0, 0, s * 1.15], undefined, disposables);
  }
  spineFrontPivot.add(scapG);
  registerOrganGroup(organGroups, 'cintura_escapular', scapG);

  const pelvisG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(pelvisG, new THREE.BoxGeometry(0.009, 0.032, 0.085), boneMat, [s * 0.034, 0.008, -0.125], [0.3, s * 0.14, 0], undefined, disposables);
  }
  rootPivot.add(pelvisG);
  registerOrganGroup(organGroups, 'pelvis', pelvisG);

  // Musculature (Neck, Back/Thorax, Abdomen, Deep Lumbar Jumping Muscles)
  const mNeckG = new THREE.Group();
  addPartMesh(mNeckG, new THREE.CapsuleGeometry(0.024, 0.065, 5, 8), muscleSupMat, [0, 0.034, 0.028], [0.7, 0, 0], undefined, disposables);
  neckPivot.add(mNeckG);
  registerOrganGroup(organGroups, 'musculos_cuello_mandibula', mNeckG);

  const mBackG = new THREE.Group();
  for (const s of [-1, 1]) {
    const m = addPartMesh(mBackG, new THREE.SphereGeometry(0.034, 10, 8), muscleActMat, [s * 0.042, 0.006, 0.05], undefined, [0.55, 1.0, 2.2], disposables);
    activeMuscleMeshes.push(m);
  }
  spineFrontPivot.add(mBackG);
  registerOrganGroup(organGroups, 'musculos_espalda_torax', mBackG);

  const mAbdG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mAbdG, new THREE.SphereGeometry(0.032, 10, 8), muscleDeepMat, [s * 0.034, -0.024, -0.055], undefined, [0.5, 0.85, 1.9], disposables);
  }
  rootPivot.add(mAbdG);
  registerOrganGroup(organGroups, 'musculos_abdomen', mAbdG);

  const mDeepG = new THREE.Group();
  for (const s of [-1, 1]) {
    const epax = addPartMesh(mDeepG, new THREE.CapsuleGeometry(0.014, 0.24, 5, 8), muscleActMat, [s * 0.017, 0.034, 0.0], [Math.PI / 2, 0, 0], undefined, disposables);
    activeMuscleMeshes.push(epax);
  }
  rootPivot.add(mDeepG);
  registerOrganGroup(organGroups, 'musculos_profundos', mDeepG);

  // Outer Shells (Adipose, Skin, Feline Fur Coat with triangular ears)
  for (const [arr, mat, bias, isCoat] of [
    [adiposeGroups, adiposeMat, 0.001, false],
    [skinGroups, skinMat, 0.005, false],
    [coatGroups, coatMat, 0.011, true],
  ] as const) {
    const tr = new THREE.Group();
    addPartMesh(tr, new THREE.CapsuleGeometry(0.058 + bias, 0.24, 8, 12), mat, [0, -0.014, 0.0], [Math.PI / 2, 0, 0], [0.88, 1, 1.04], disposables);
    rootPivot.add(tr);
    arr.push(tr);

    const nk = new THREE.Group();
    addPartMesh(nk, new THREE.CapsuleGeometry(0.028 + bias * 0.7, 0.06, 6, 10), mat, [0, 0.032, 0.028], [0.7, 0, 0], undefined, disposables);
    neckPivot.add(nk);
    arr.push(nk);

    const hd = new THREE.Group();
    addPartMesh(hd, new THREE.SphereGeometry(0.044 + bias * 0.6, 14, 12), mat, [0, 0.01, 0.006], undefined, [1.02, 0.94, 1.06], disposables);
    addPartMesh(hd, new THREE.SphereGeometry(0.024 + bias * 0.3, 10, 8), mat, [0, -0.004, 0.042], undefined, [1.0, 0.72, 0.85], disposables);
    if (isCoat) {
      for (const s of [-1, 1]) {
        addPartMesh(hd, new THREE.ConeGeometry(0.018, 0.044, 6), coatAccentMat, [s * 0.028, 0.05, -0.002], [0.06, 0, s * -0.18], undefined, disposables);
      }
      addPartMesh(hd, new THREE.SphereGeometry(0.008, 6, 6), coatAccentMat, [0, -0.001, 0.064], undefined, [1.1, 0.8, 0.7], disposables);
    }
    headPivot.add(hd);
    arr.push(hd);
  }

  // Strict Carnivore Digestive System (shorter intestine)
  const esophG = new THREE.Group();
  esophG.add(createTubeAlongPoints([[0, 0.09, 0.24], [0, 0.035, 0.16], [0.014, -0.015, 0.01]], 0.0065, 14, 7, materials.get('esophagus'), disposables).mesh);
  rootPivot.add(esophG);
  registerOrganGroup(organGroups, 'esofago', esophG);

  const stG = new THREE.Group();
  addPartMesh(stG, new THREE.SphereGeometry(0.03, 12, 10), materials.get('stomach'), [0.018, -0.022, -0.01], [0, 0, 0.3], [1.1, 0.9, 0.86], disposables);
  rootPivot.add(stG);
  registerOrganGroup(organGroups, 'estomago', stG);

  const livG = new THREE.Group();
  addPartMesh(livG, new THREE.SphereGeometry(0.032, 12, 10), materials.get('liver'), [-0.012, -0.026, 0.026], [0, 0, -0.25], [1.22, 0.92, 0.72], disposables);
  rootPivot.add(livG);
  registerOrganGroup(organGroups, 'higado', livG);

  const pancG = new THREE.Group();
  addPartMesh(pancG, new THREE.CapsuleGeometry(0.0065, 0.038, 4, 6), materials.get('pancreas'), [-0.016, -0.032, -0.02], [0.4, 0.3, 1.1], undefined, disposables);
  rootPivot.add(pancG);
  registerOrganGroup(organGroups, 'pancreas', pancG);

  const siG = new THREE.Group();
  const siPts: [number, number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    siPts.push([Math.sin(t * Math.PI * 3.5) * 0.022, -0.04 + Math.cos(t * Math.PI * 3) * 0.012, -0.018 - t * 0.088]);
  }
  siG.add(createTubeAlongPoints(siPts, 0.0072, 24, 6, materials.get('small_intestine'), disposables).mesh);
  rootPivot.add(siG);
  registerOrganGroup(organGroups, 'intestino_delgado', siG);

  const liG = new THREE.Group();
  liG.add(createTubeAlongPoints([[-0.014, -0.025, -0.07], [0.014, -0.012, -0.08], [0, -0.006, -0.165]], 0.0105, 16, 7, materials.get('large_intestine'), disposables).mesh);
  rootPivot.add(liG);
  registerOrganGroup(organGroups, 'intestino_grueso', liG);

  const digestiveFlow = createFlowTrack(
    [
      [0, 0.088, 0.23],
      [0.018, -0.022, -0.01],
      [0.01, -0.04, -0.06],
      [-0.01, -0.028, -0.09],
      [0, -0.006, -0.16],
    ],
    Math.max(7, Math.floor(particleBudget * 0.45)),
    0.0052,
    materials.get('bolus'),
    rootPivot,
    disposables,
  );

  // Respiratory
  const trG = new THREE.Group();
  trG.add(createTubeAlongPoints([[0, 0.08, 0.24], [0, 0.028, 0.17], [0, -0.012, 0.105]], 0.0075, 12, 7, materials.get('trachea'), disposables).mesh);
  rootPivot.add(trG);
  registerOrganGroup(organGroups, 'traquea', trG);

  const lungsGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(lungsGroup, new THREE.SphereGeometry(0.03, 12, 10), materials.get('lung'), [s * 0.025, -0.012, 0.078], [0.12, 0, 0], [0.76, 1.0, 1.65], disposables);
  }
  rootPivot.add(lungsGroup);
  registerOrganGroup(organGroups, 'pulmones', lungsGroup);

  const diaphragmGroup = new THREE.Group();
  addPartMesh(diaphragmGroup, new THREE.SphereGeometry(0.044, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), materials.get('diaphragm'), [0, -0.022, 0.036], [-Math.PI / 2, 0, 0], [0.95, 0.55, 1.15], disposables);
  rootPivot.add(diaphragmGroup);
  registerOrganGroup(organGroups, 'diafragma', diaphragmGroup);

  // Circulatory
  const heartGroup = buildSculptedAnimalHeart(0.036, materials.get('heart'), materials.get('artery'), materials.get('vein'), disposables);
  heartGroup.position.set(0.006, -0.036, 0.105);
  rootPivot.add(heartGroup);
  registerOrganGroup(organGroups, 'corazon', heartGroup);

  const vesselsG = new THREE.Group();
  const aortaPts: [number, number, number][] = [[0.006, -0.015, 0.105], [0.004, 0.016, 0.08], [0.003, 0.014, -0.04], [0.002, 0.006, -0.13]];
  const cavaPts: [number, number, number][] = [[-0.008, -0.002, -0.125], [-0.008, 0.003, -0.02], [-0.008, -0.026, 0.105]];
  vesselsG.add(createTubeAlongPoints(aortaPts, 0.005, 14, 6, materials.get('artery'), disposables).mesh);
  vesselsG.add(createTubeAlongPoints(cavaPts, 0.005, 14, 6, materials.get('vein'), disposables).mesh);
  rootPivot.add(vesselsG);
  registerOrganGroup(organGroups, 'vasos_sanguineos', vesselsG);

  const arterialFlow = createFlowTrack(aortaPts, Math.max(7, Math.floor(particleBudget * 0.5)), 0.0045, materials.get('blood_oxygenated'), rootPivot, disposables);
  const venousFlow = createFlowTrack(cavaPts, Math.max(7, Math.floor(particleBudget * 0.5)), 0.0045, materials.get('blood_deoxygenated'), rootPivot, disposables);

  // Nervous (prominent feline cerebellum for balance)
  const brainG = new THREE.Group();
  addPartMesh(brainG, new THREE.SphereGeometry(0.023, 12, 10), materials.get('brain'), [0, 0.016, 0.004], undefined, [1.05, 0.88, 1.15], disposables);
  addPartMesh(brainG, new THREE.SphereGeometry(0.015, 10, 8), materials.get('cerebellum'), [0, 0.008, -0.02], undefined, [1.15, 0.85, 0.95], disposables);
  headPivot.add(brainG);
  registerOrganGroup(organGroups, 'cerebro', brainG);

  const cordG = new THREE.Group();
  const cordPts: [number, number, number][] = [[0, 0.095, 0.22], [0, 0.055, 0.15], [0, 0.036, 0.07], [0, 0.032, -0.14]];
  cordG.add(createTubeAlongPoints(cordPts, 0.0042, 16, 6, materials.get('spinal_cord'), disposables).mesh);
  for (const s of [-1, 1]) {
    cordG.add(createTubeAlongPoints([[0, 0.028, -0.115], [s * 0.044, -0.012, -0.13], [s * 0.046, -0.09, -0.095]], 0.0024, 8, 5, materials.get('nerve'), disposables).mesh);
  }
  rootPivot.add(cordG);
  registerOrganGroup(organGroups, 'medula_nervios', cordG);

  const nervousFlow = createFlowTrack(
    [[0, 0.095, 0.22], [0, 0.036, 0.07], [0, 0.028, -0.115], [0.044, -0.012, -0.13], [0.046, -0.09, -0.095]],
    Math.max(7, Math.floor(particleBudget * 0.45)),
    0.0042,
    materials.get('neural_pulse'),
    rootPivot,
    disposables,
  );

  // Urinary
  const kidG = new THREE.Group();
  addPartMesh(kidG, new THREE.SphereGeometry(0.014, 10, 8), materials.get('kidney'), [-0.022, 0.004, -0.058], undefined, [0.85, 0.82, 1.25], disposables);
  addPartMesh(kidG, new THREE.SphereGeometry(0.014, 10, 8), materials.get('kidney'), [0.022, 0.002, -0.072], undefined, [0.85, 0.82, 1.25], disposables);
  rootPivot.add(kidG);
  registerOrganGroup(organGroups, 'rinones', kidG);

  const bladG = new THREE.Group();
  addPartMesh(bladG, new THREE.SphereGeometry(0.016, 10, 8), materials.get('bladder'), [0, -0.03, -0.125], undefined, [0.95, 0.88, 1.15], disposables);
  bladG.add(createTubeAlongPoints([[0.022, 0.0, -0.072], [0.01, -0.02, -0.1], [0, -0.03, -0.125]], 0.0022, 8, 5, materials.get('ureter'), disposables).mesh);
  bladG.add(createTubeAlongPoints([[-0.022, 0.0, -0.058], [-0.01, -0.02, -0.1], [0, -0.03, -0.125]], 0.0022, 8, 5, materials.get('ureter'), disposables).mesh);
  rootPivot.add(bladG);
  registerOrganGroup(organGroups, 'vejiga_ureteres', bladG);

  const urinaryFlow = createFlowTrack(
    [[0.022, 0.0, -0.072], [0.01, -0.02, -0.1], [0, -0.03, -0.125], [0, -0.034, -0.16]],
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
    frontLeft,
    frontRight,
    backLeft,
    backRight,
    baseRootY: 0.255,
    restRotations: new Map(),
  };
  snapshotRestRotations(joints);

  return {
    species: 'gato',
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
    heightMeters: 0.3,
    bodyLengthMeters: 0.56,
    bodyWidthMeters: 0.16,
    disposables,
  };
}

/**
 * Magnified sensory model: Ojo felino (vertical elliptical pupil, large cornea/lens, retina, tapetum lucidum).
 */
export function buildFelineEyeSensoryModel(
  materials: VeterinaryMaterialBank,
  disposables: THREE.BufferGeometry[],
): { group: THREE.Group; animTargets: { pupil: THREE.Object3D } } {
  const group = new THREE.Group();
  group.name = 'sensory_ojo_felino';

  // Cutaway outer sclera hemisphere
  addPartMesh(
    group,
    new THREE.SphereGeometry(0.46, 24, 18, 0, Math.PI * 1.38),
    materials.get('sensory_sclera'),
    [0, 0, 0],
    [0, -Math.PI * 0.25, 0],
    undefined,
    disposables,
  );
  // Inner retina layer
  addPartMesh(
    group,
    new THREE.SphereGeometry(0.42, 22, 16, 0, Math.PI * 1.38),
    materials.get('sensory_retina'),
    [0, 0, 0],
    [0, -Math.PI * 0.25, 0],
    undefined,
    disposables,
  );
  // Iridescent dorsal Tapetum Lucidum crescent
  addPartMesh(
    group,
    new THREE.SphereGeometry(0.4, 18, 14, -Math.PI * 0.35, Math.PI * 0.9, Math.PI * 0.18, Math.PI * 0.45),
    materials.get('sensory_tapetum'),
    [0, 0.02, -0.02],
    [0, Math.PI, 0],
    undefined,
    disposables,
  );
  // Prominent transparent feline cornea
  addPartMesh(
    group,
    new THREE.SphereGeometry(0.32, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
    materials.get('sensory_cornea'),
    [0, 0, 0.32],
    [Math.PI / 2, 0, 0],
    undefined,
    disposables,
  );
  // Golden-amber iris ring
  addPartMesh(group, new THREE.RingGeometry(0.11, 0.28, 24), materials.get('sensory_iris'), [0, 0, 0.36], undefined, undefined, disposables);
  // Animated vertical slit pupil
  const pupil = addPartMesh(
    group,
    new THREE.CylinderGeometry(0.14, 0.14, 0.022, 18),
    materials.get('sensory_pupil'),
    [0, 0, 0.365],
    [Math.PI / 2, 0, 0],
    [0.32, 1, 1.45],
    disposables,
  );
  // Large biconvex feline lens
  addPartMesh(group, new THREE.SphereGeometry(0.22, 18, 14), materials.get('sensory_lens'), [0, 0, 0.2], undefined, [1.0, 1.0, 0.62], disposables);
  // Optic nerve exiting posteriorly
  group.add(createTubeAlongPoints([[0, -0.04, -0.44], [-0.06, -0.1, -0.78]], 0.062, 10, 10, materials.get('nerve'), disposables).mesh);

  return { group, animTargets: { pupil } };
}
