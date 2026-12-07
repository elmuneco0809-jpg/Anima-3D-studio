/**
 * EquineAnatomy.ts
 * Differentiated 3D procedural anatomy for the adult horse (Equus ferus caballus):
 * - Unguligrade monodactyl skeleton (~1.68 m withers height, ~2.28 m length):
 *   sloped elongated skull with diastema & hypsodont molars, long arched cervical spine,
 *   high thoracic withers, 18 rib pairs, fused cannon bone (metacarpal/metatarsal III),
 *   fetlock (menudillo), pastern (cuartilla), coffin bone (tejuelo) & sculpted keratin hoof (casco).
 * - Equine trotting musculature (neck/brachiocephalic, shoulder/triceps, powerful gluteals & hamstrings).
 * - Hindgut fermenter digestive system: small stomach, small intestine, enormous comma-shaped
 *   ciego desarrollado, folded colon mayor, colon menor, liver, pancreas + fermentation flow.
 * - Large lungs + diaphragm, large slow-beating equine heart, brain/spinal cord, kidneys + bladder.
 * - Magnified sensory model: Ojo equino (horizontal oval pupil + corpora nigra).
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

export function buildEquineAnatomy(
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
  bodyRoot.name = 'equine_anatomy_root';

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

  // Horse trunk anchored at y=1.34 (withers ~1.62m, head ~1.88m, hooves flush at y=0.0)
  const rootPivot = new THREE.Group();
  rootPivot.position.set(0, 1.34, -0.04);
  bodyRoot.add(rootPivot);

  const spineFrontPivot = new THREE.Group();
  spineFrontPivot.position.set(0, 0.02, 0.24);
  rootPivot.add(spineFrontPivot);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.08, 0.44);
  spineFrontPivot.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.44, 0.34);
  headPivot.rotation.x = 0.52; // characteristic downward equine head angle
  neckPivot.add(headPivot);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.09, 0.04);
  headPivot.add(jawPivot);

  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = rootPivot;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.04 : -0.14, i === 0 ? -0.66 : -0.05);
    seg.rotation.x = i === 0 ? -0.35 : -0.1;
    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  // Specialized Equine Monodactyl Unguligrade Forelimb
  function buildEquineForelimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group(); // shoulder
    upper.position.set(side * 0.22, -0.08, 0.32);
    spineFrontPivot.add(upper);

    const mid = new THREE.Group(); // elbow
    mid.position.set(0, -0.32, -0.12);
    upper.add(mid);

    const lower = new THREE.Group(); // carpus ("rodilla")
    lower.position.set(0, -0.42, 0.02);
    mid.add(lower);

    const distal = new THREE.Group(); // menudillo (fetlock) -> cuartilla -> casco
    distal.position.set(0, -0.32, 0.0);
    lower.add(distal);

    const humG = new THREE.Group();
    addPartMesh(humG, new THREE.CapsuleGeometry(0.036, 0.28, 6, 10), boneMat, [0, -0.16, -0.055], [0.36, 0, 0], undefined, disposables);
    upper.add(humG);

    const radG = new THREE.Group();
    // Fused radius + proximal ulna olecranon
    addPartMesh(radG, new THREE.CapsuleGeometry(0.028, 0.38, 6, 10), boneMat, [0, -0.21, 0.01], [-0.04, 0, 0], undefined, disposables);
    addPartMesh(radG, new THREE.SphereGeometry(0.036, 8, 8), boneMat, [0, 0.02, -0.045], undefined, [0.9, 1.2, 1.3], disposables);
    mid.add(radG);

    const cannonG = new THREE.Group();
    // Carpal block + long single Cannon Bone (tercer metacarpiano) + splint bones (II/IV)
    addPartMesh(cannonG, new THREE.BoxGeometry(0.068, 0.065, 0.058), boneMat, [0, 0, 0], undefined, undefined, disposables);
    addPartMesh(cannonG, new THREE.CylinderGeometry(0.022, 0.021, 0.28, 10), boneMat, [0, -0.16, 0], undefined, undefined, disposables);
    for (const s of [-1, 1]) {
      addPartMesh(cannonG, new THREE.CylinderGeometry(0.008, 0.004, 0.19, 6), boneMat, [s * 0.018, -0.12, -0.015], undefined, undefined, disposables);
    }
    lower.add(cannonG);

    // Fetlock (sesamoids) + Pastern (falanges I & II) + Coffin bone (falange III) + Sculpted Hoof (Casco)
    const hoofG = new THREE.Group();
    addPartMesh(hoofG, new THREE.SphereGeometry(0.032, 10, 8), boneMat, [0, 0, -0.01], undefined, undefined, disposables); // menudillo + sesamoideos
    addPartMesh(hoofG, new THREE.CapsuleGeometry(0.019, 0.11, 6, 8), boneMat, [0, -0.072, 0.034], [-0.46, 0, 0], undefined, disposables); // cuartilla
    // Coffin bone (hueso tejuelo) visible inside transparent hoof
    addPartMesh(hoofG, new THREE.CylinderGeometry(0.028, 0.045, 0.055, 10), boneMat, [0, -0.145, 0.072], [0.15, 0, 0], undefined, disposables);
    // Keratin Hoof capsule (casco equino) sitting at y ≈ 0
    addPartMesh(hoofG, new THREE.CylinderGeometry(0.046, 0.066, 0.092, 16), hoofMat, [0, -0.155, 0.078], [0.18, 0, 0], [1.0, 1.0, 1.08], disposables);
    distal.add(hoofG);

    registerOrganGroup(organGroups, 'extremidades_anteriores', humG);
    registerOrganGroup(organGroups, 'extremidades_anteriores', radG);
    registerOrganGroup(organGroups, 'extremidades_anteriores', cannonG);
    registerOrganGroup(organGroups, 'casco_falanges', hoofG);

    // Equine forelimb muscles (triceps & forearm extensors; lower cannon is tendons/bone)
    const m1 = new THREE.Group();
    const tri = addPartMesh(m1, new THREE.CapsuleGeometry(0.072, 0.25, 6, 10), muscleActMat, [0, -0.14, -0.085], [0.34, 0, 0], [0.95, 1, 1.25], disposables);
    activeMuscleMeshes.push(tri);
    upper.add(m1);
    registerOrganGroup(organGroups, 'musculos_extremidades', m1);

    const m2 = new THREE.Group();
    addPartMesh(m2, new THREE.CapsuleGeometry(0.05, 0.28, 6, 10), muscleSupMat, [0, -0.15, 0.01], [-0.04, 0, 0], undefined, disposables);
    mid.add(m2);
    registerOrganGroup(organGroups, 'musculos_extremidades', m2);

    // Skin & Coat sleeves
    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.012],
      [coatGroups, coatMat, 0.024],
    ] as const) {
      const s1 = new THREE.Group();
      addPartMesh(s1, new THREE.CapsuleGeometry(0.082 + bias, 0.26, 6, 10), mat, [0, -0.15, -0.055], [0.36, 0, 0], undefined, disposables);
      upper.add(s1);
      arr.push(s1);
      const s2 = new THREE.Group();
      addPartMesh(s2, new THREE.CapsuleGeometry(0.054 + bias * 0.8, 0.36, 6, 10), mat, [0, -0.2, 0.008], [-0.04, 0, 0], undefined, disposables);
      mid.add(s2);
      arr.push(s2);
      const s3 = new THREE.Group();
      addPartMesh(s3, new THREE.CylinderGeometry(0.036 + bias * 0.5, 0.032 + bias * 0.5, 0.28, 10), mat, [0, -0.16, 0], undefined, undefined, disposables);
      lower.add(s3);
      arr.push(s3);
      const s4 = new THREE.Group();
      addPartMesh(s4, new THREE.CapsuleGeometry(0.032 + bias * 0.4, 0.1, 6, 8), mat, [0, -0.068, 0.03], [-0.46, 0, 0], undefined, disposables);
      distal.add(s4);
      arr.push(s4);
    }

    return { upper, mid, lower, distal };
  }

  // Specialized Equine Hindlimb
  function buildEquineHindlimb(side: 1 | -1): LimbJointChain {
    const upper = new THREE.Group(); // hip
    upper.position.set(side * 0.22, -0.04, -0.5);
    rootPivot.add(upper);

    const mid = new THREE.Group(); // stifle (babilla)
    mid.position.set(0, -0.36, 0.14);
    upper.add(mid);

    const lower = new THREE.Group(); // hock (corvejón / tarso)
    lower.position.set(0, -0.4, -0.16);
    mid.add(lower);

    const distal = new THREE.Group(); // fetlock -> pastern -> hoof
    distal.position.set(0, -0.34, 0.02);
    lower.add(distal);

    const femG = new THREE.Group();
    addPartMesh(femG, new THREE.CapsuleGeometry(0.042, 0.34, 6, 10), boneMat, [0, -0.18, 0.068], [-0.36, 0, 0], undefined, disposables);
    addPartMesh(femG, new THREE.SphereGeometry(0.032, 8, 8), boneMat, [0, -0.35, 0.17], undefined, undefined, disposables);
    upper.add(femG);

    const tibG = new THREE.Group();
    addPartMesh(tibG, new THREE.CapsuleGeometry(0.032, 0.38, 6, 10), boneMat, [0, -0.2, -0.078], [0.38, 0, 0], undefined, disposables);
    mid.add(tibG);

    const hockG = new THREE.Group();
    // Prominent calcaneus (corvejón) + metatarsal cannon bone
    addPartMesh(hockG, new THREE.CapsuleGeometry(0.024, 0.095, 5, 8), boneMat, [0, 0.03, -0.045], [0.7, 0, 0], undefined, disposables);
    addPartMesh(hockG, new THREE.CylinderGeometry(0.023, 0.021, 0.31, 10), boneMat, [0, -0.17, 0.008], [-0.05, 0, 0], undefined, disposables);
    lower.add(hockG);

    const hoofG = new THREE.Group();
    addPartMesh(hoofG, new THREE.SphereGeometry(0.032, 10, 8), boneMat, [0, 0, -0.01], undefined, undefined, disposables);
    addPartMesh(hoofG, new THREE.CapsuleGeometry(0.019, 0.11, 6, 8), boneMat, [0, -0.072, 0.034], [-0.46, 0, 0], undefined, disposables);
    addPartMesh(hoofG, new THREE.CylinderGeometry(0.028, 0.045, 0.055, 10), boneMat, [0, -0.145, 0.072], [0.15, 0, 0], undefined, disposables);
    addPartMesh(hoofG, new THREE.CylinderGeometry(0.046, 0.066, 0.092, 16), hoofMat, [0, -0.155, 0.078], [0.18, 0, 0], [1.0, 1.0, 1.08], disposables);
    distal.add(hoofG);

    registerOrganGroup(organGroups, 'extremidades_posteriores', femG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', tibG);
    registerOrganGroup(organGroups, 'extremidades_posteriores', hockG);
    registerOrganGroup(organGroups, 'casco_falanges', hoofG);

    const mThigh = new THREE.Group();
    const glut = addPartMesh(mThigh, new THREE.SphereGeometry(0.145, 12, 10), muscleActMat, [side * 0.02, -0.08, -0.02], undefined, [0.85, 1.35, 1.3], disposables);
    const quad = addPartMesh(mThigh, new THREE.CapsuleGeometry(0.082, 0.28, 6, 10), muscleActMat, [0, -0.18, 0.055], [-0.34, 0, 0], [0.95, 1, 1.2], disposables);
    activeMuscleMeshes.push(glut, quad);
    upper.add(mThigh);
    registerOrganGroup(organGroups, 'musculos_extremidades', mThigh);

    const mGaskin = new THREE.Group();
    const gask = addPartMesh(mGaskin, new THREE.CapsuleGeometry(0.056, 0.25, 6, 10), muscleSupMat, [0, -0.16, -0.085], [0.36, 0, 0], undefined, disposables);
    activeMuscleMeshes.push(gask);
    mid.add(mGaskin);
    registerOrganGroup(organGroups, 'musculos_extremidades', mGaskin);

    for (const [arr, mat, bias] of [
      [skinGroups, skinMat, 0.012],
      [coatGroups, coatMat, 0.024],
    ] as const) {
      const s1 = new THREE.Group();
      addPartMesh(s1, new THREE.SphereGeometry(0.155 + bias, 12, 10), mat, [0, -0.12, 0.01], undefined, [0.85, 1.45, 1.25], disposables);
      upper.add(s1);
      arr.push(s1);
      const s2 = new THREE.Group();
      addPartMesh(s2, new THREE.CapsuleGeometry(0.058 + bias * 0.8, 0.34, 6, 10), mat, [0, -0.19, -0.075], [0.38, 0, 0], undefined, disposables);
      mid.add(s2);
      arr.push(s2);
      const s3 = new THREE.Group();
      addPartMesh(s3, new THREE.CylinderGeometry(0.038 + bias * 0.5, 0.032 + bias * 0.5, 0.31, 10), mat, [0, -0.17, 0.008], [-0.05, 0, 0], undefined, disposables);
      lower.add(s3);
      arr.push(s3);
      const s4 = new THREE.Group();
      addPartMesh(s4, new THREE.CapsuleGeometry(0.032 + bias * 0.4, 0.1, 6, 8), mat, [0, -0.068, 0.03], [-0.46, 0, 0], undefined, disposables);
      distal.add(s4);
      arr.push(s4);
    }

    return { upper, mid, lower, distal };
  }

  const frontLeft = buildEquineForelimb(1);
  const frontRight = buildEquineForelimb(-1);
  const backLeft = buildEquineHindlimb(1);
  const backRight = buildEquineHindlimb(-1);

  // Equine Skull (long facial bones, diastema, hypsodont cheek teeth)
  const skullG = new THREE.Group();
  addPartMesh(skullG, new THREE.SphereGeometry(0.115, 14, 12), boneMat, [0, 0.05, -0.02], undefined, [0.92, 0.9, 1.15], disposables);
  // Long sloped nasal/maxillary region
  addPartMesh(skullG, new THREE.CylinderGeometry(0.058, 0.1, 0.36, 12), boneMat, [0, -0.005, 0.21], [Math.PI / 2, 0, 0], [0.85, 1, 0.88], disposables);
  // Hypsodont molars + diastema gap + upper incisors
  for (const s of [-1, 1]) {
    addPartMesh(skullG, new THREE.BoxGeometry(0.024, 0.038, 0.14), toothMat, [s * 0.055, -0.055, 0.13], undefined, undefined, disposables);
  }
  addPartMesh(skullG, new THREE.BoxGeometry(0.07, 0.032, 0.028), toothMat, [0, -0.055, 0.375], [0.25, 0, 0], undefined, disposables);
  headPivot.add(skullG);
  registerOrganGroup(organGroups, 'craneo', skullG);

  const jawG = new THREE.Group();
  for (const s of [-1, 1]) {
    // Deep equine mandibular ramus + body
    addPartMesh(jawG, new THREE.BoxGeometry(0.022, 0.12, 0.11), boneMat, [s * 0.062, 0.01, -0.01], [0.2, 0, 0], undefined, disposables);
    addPartMesh(jawG, new THREE.CapsuleGeometry(0.024, 0.32, 5, 8), boneMat, [s * 0.048, -0.02, 0.17], [Math.PI / 2, 0, s * -0.1], undefined, disposables);
    addPartMesh(jawG, new THREE.BoxGeometry(0.022, 0.032, 0.135), toothMat, [s * 0.048, 0.016, 0.12], undefined, undefined, disposables);
  }
  addPartMesh(jawG, new THREE.BoxGeometry(0.066, 0.028, 0.026), toothMat, [0, 0.014, 0.35], [-0.2, 0, 0], undefined, disposables);
  jawPivot.add(jawG);
  registerOrganGroup(organGroups, 'mandibula', jawG);

  // Arched Cervical Spine (7 long equine vertebrae) + High Withers Thoracic/Lumbar Spine
  const spineNeckG = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    addPartMesh(spineNeckG, new THREE.CylinderGeometry(0.042, 0.044, 0.072, 8), boneMat, [0, 0.04 + t * 0.4, t * 0.34], [0.68, 0, 0], undefined, disposables);
  }
  neckPivot.add(spineNeckG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineNeckG);

  const spineTrunkG = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const z = -0.58 + t * 1.24;
    const y = 0.16 + Math.sin(t * Math.PI) * 0.03;
    addPartMesh(spineTrunkG, new THREE.CylinderGeometry(0.042, 0.044, 0.08, 8), boneMat, [0, y, z], [Math.PI / 2, 0, 0], undefined, disposables);
    // Tall equine withers spinous processes (cruz) on cranial thoracic vertebrae
    const spineH = i >= 8 && i <= 12 ? 0.18 - Math.abs(i - 10) * 0.028 : 0.08;
    addPartMesh(spineTrunkG, new THREE.BoxGeometry(0.018, spineH, 0.028), boneMat, [0, y + spineH * 0.55, z], [-0.25, 0, 0], undefined, disposables);
  }
  rootPivot.add(spineTrunkG);
  registerOrganGroup(organGroups, 'columna_vertebral', spineTrunkG);

  // Tail dock + long flowing horse tail hair
  for (let i = 0; i < tailSegments.length; i++) {
    const tg = new THREE.Group();
    const r = 0.024 - i * 0.004;
    if (i < 2) {
      addPartMesh(tg, new THREE.CylinderGeometry(r * 0.85, r, 0.14, 7), boneMat, [0, -0.07, -0.02], [0.22, 0, 0], undefined, disposables);
      tailSegments[i].add(tg);
      registerOrganGroup(organGroups, 'vertebras_caudales', tg);
    }
    const hair = new THREE.Group();
    addPartMesh(hair, new THREE.CapsuleGeometry(0.042 - i * 0.004, 0.18, 6, 8), coatAccentMat, [0, -0.08, -0.02], [0.15, 0, 0], undefined, disposables);
    tailSegments[i].add(hair);
    coatGroups.push(hair);
  }

  // 18-pair style deep equine ribcage + sternum + broad scapulae + pelvis
  const ribsG = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const z = 0.42 - t * 0.78;
    const w = 0.21 + Math.sin(t * Math.PI) * 0.11;
    const d = 0.36 + Math.sin(t * Math.PI * 0.85) * 0.14;
    for (const s of [-1, 1]) {
      ribsG.add(
        createTubeAlongPoints(
          [
            [s * 0.032, 0.16, z],
            [s * w, -0.03, z - 0.03],
            [s * w * 0.74, -d + 0.12, z + 0.02],
            [s * 0.035, -d + 0.1, z + 0.05],
          ],
          0.012,
          12,
          6,
          boneMat,
          disposables,
        ).mesh,
      );
    }
  }
  addPartMesh(ribsG, new THREE.CapsuleGeometry(0.026, 0.56, 6, 8), cartMat, [0, -0.31, 0.16], [Math.PI / 2 - 0.14, 0, 0], undefined, disposables);
  spineFrontPivot.add(ribsG);
  registerOrganGroup(organGroups, 'costillas_esternon', ribsG);

  const scapG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(scapG, new THREE.BoxGeometry(0.026, 0.38, 0.18), boneMat, [s * 0.22, 0.08, 0.26], [-0.46, 0, s * -0.12], undefined, disposables);
  }
  spineFrontPivot.add(scapG);
  registerOrganGroup(organGroups, 'cintura_escapular', scapG);

  const pelvG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(pelvG, new THREE.BoxGeometry(0.036, 0.14, 0.36), boneMat, [s * 0.17, 0.06, -0.48], [0.34, s * 0.16, 0], undefined, disposables);
  }
  rootPivot.add(pelvG);
  registerOrganGroup(organGroups, 'pelvis', pelvG);

  // Musculature
  const mNeckG = new THREE.Group();
  addPartMesh(mNeckG, new THREE.CapsuleGeometry(0.125, 0.42, 6, 12), muscleSupMat, [0, 0.22, 0.17], [0.68, 0, 0], [0.76, 1, 1.25], disposables);
  neckPivot.add(mNeckG);
  registerOrganGroup(organGroups, 'musculos_cuello_mandibula', mNeckG);

  const mBackG = new THREE.Group();
  for (const s of [-1, 1]) {
    const m = addPartMesh(mBackG, new THREE.SphereGeometry(0.16, 12, 10), muscleActMat, [s * 0.21, 0.01, 0.15], undefined, [0.55, 1.05, 2.3], disposables);
    activeMuscleMeshes.push(m);
  }
  spineFrontPivot.add(mBackG);
  registerOrganGroup(organGroups, 'musculos_espalda_torax', mBackG);

  const mAbdG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mAbdG, new THREE.SphereGeometry(0.18, 10, 8), muscleDeepMat, [s * 0.19, -0.14, -0.16], undefined, [0.48, 0.95, 2.0], disposables);
  }
  rootPivot.add(mAbdG);
  registerOrganGroup(organGroups, 'musculos_abdomen', mAbdG);

  const mDeepG = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(mDeepG, new THREE.CapsuleGeometry(0.055, 0.95, 6, 8), muscleDeepMat, [s * 0.072, 0.17, 0.02], [Math.PI / 2, 0, 0], undefined, disposables);
  }
  rootPivot.add(mDeepG);
  registerOrganGroup(organGroups, 'musculos_profundos', mDeepG);

  // Outer Shells (Adipose, Skin, Coat + Mane + Horse Ears)
  for (const [arr, mat, bias, isCoat] of [
    [adiposeGroups, adiposeMat, 0.005, false],
    [skinGroups, skinMat, 0.02, false],
    [coatGroups, coatMat, 0.04, true],
  ] as const) {
    const tr = new THREE.Group();
    addPartMesh(tr, new THREE.CapsuleGeometry(0.3 + bias, 0.86, 8, 16), mat, [0, -0.06, 0.04], [Math.PI / 2, 0, 0], [0.92, 1, 1.08], disposables);
    rootPivot.add(tr);
    arr.push(tr);

    const nk = new THREE.Group();
    addPartMesh(nk, new THREE.CapsuleGeometry(0.135 + bias * 0.8, 0.44, 6, 12), mat, [0, 0.22, 0.17], [0.68, 0, 0], [0.76, 1, 1.25], disposables);
    if (isCoat) {
      // Equine mane (crin)
      addPartMesh(nk, new THREE.BoxGeometry(0.04, 0.52, 0.1), coatAccentMat, [0, 0.28, 0.06], [0.68, 0, 0], undefined, disposables);
    }
    neckPivot.add(nk);
    arr.push(nk);

    const hd = new THREE.Group();
    addPartMesh(hd, new THREE.SphereGeometry(0.135 + bias * 0.5, 12, 10), mat, [0, 0.03, -0.01], undefined, [0.9, 0.92, 1.15], disposables);
    addPartMesh(hd, new THREE.CylinderGeometry(0.072 + bias * 0.3, 0.118 + bias * 0.4, 0.4, 12), mat, [0, -0.02, 0.21], [Math.PI / 2, 0, 0], [0.85, 1, 0.95], disposables);
    if (isCoat) {
      for (const s of [-1, 1]) {
        addPartMesh(hd, new THREE.ConeGeometry(0.034, 0.14, 8), coatAccentMat, [s * 0.075, 0.15, -0.04], [-0.15, 0, s * -0.18], undefined, disposables);
      }
    }
    headPivot.add(hd);
    arr.push(hd);
  }

  // --- Equine Hindgut Fermenter Digestive System ---
  const esophG = new THREE.Group();
  esophG.add(
    createTubeAlongPoints(
      [
        [0, 0.46, 0.94],
        [0, 0.22, 0.64],
        [0.03, 0.01, 0.28],
        [0.06, -0.05, 0.06],
      ],
      0.022,
      18,
      8,
      materials.get('esophagus'),
      disposables,
    ).mesh,
  );
  rootPivot.add(esophG);
  registerOrganGroup(organGroups, 'esofago', esophG);

  // Proportionally SMALL equine stomach (left cranial abdomen)
  const stomG = new THREE.Group();
  addPartMesh(stomG, new THREE.SphereGeometry(0.095, 14, 12), materials.get('stomach'), [0.09, -0.05, 0.02], [0, 0, 0.25], [1.05, 0.88, 0.92], disposables);
  rootPivot.add(stomG);
  registerOrganGroup(organGroups, 'estomago', stomG);

  const livG = new THREE.Group();
  addPartMesh(livG, new THREE.SphereGeometry(0.125, 14, 10), materials.get('liver'), [-0.07, -0.08, 0.15], [0, 0, -0.2], [1.2, 0.95, 0.62], disposables);
  rootPivot.add(livG);
  registerOrganGroup(organGroups, 'higado', livG);

  const pancG = new THREE.Group();
  addPartMesh(pancG, new THREE.CapsuleGeometry(0.024, 0.14, 5, 8), materials.get('pancreas'), [-0.05, -0.04, -0.04], [0.3, 0.4, 1.0], undefined, disposables);
  rootPivot.add(pancG);
  registerOrganGroup(organGroups, 'pancreas', pancG);

  // Long coiled equine small intestine (dorsal-left)
  const siG = new THREE.Group();
  const siPts: [number, number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    siPts.push([0.08 + Math.sin(t * Math.PI * 5) * 0.065, -0.08 + Math.cos(t * Math.PI * 4) * 0.045, -0.04 - t * 0.34]);
  }
  siG.add(createTubeAlongPoints(siPts, 0.026, 32, 7, materials.get('small_intestine'), disposables).mesh);
  rootPivot.add(siG);
  registerOrganGroup(organGroups, 'intestino_delgado', siG);

  // ENORMOUS comma-shaped Equine Cecum (Ciego desarrollado — right flank!)
  const cecumG = new THREE.Group();
  const cecumTube = createTubeAlongPoints(
    [
      [-0.14, 0.04, -0.34],
      [-0.16, -0.08, -0.22],
      [-0.12, -0.22, -0.06],
      [-0.04, -0.26, 0.1],
    ],
    0.095,
    18,
    12,
    materials.get('cecum'),
    disposables,
  );
  cecumG.add(cecumTube.mesh);
  rootPivot.add(cecumG);
  registerOrganGroup(organGroups, 'ciego_desarrollado', cecumG);

  // Folded Horseshoe Large Colon (Colon mayor — huge ventral/dorsal loop)
  const lColonG = new THREE.Group();
  lColonG.add(
    createTubeAlongPoints(
      [
        [-0.1, -0.23, 0.06],
        [-0.06, -0.28, 0.22],
        [0.12, -0.26, 0.14],
        [0.15, -0.22, -0.32],
        [0.12, -0.1, -0.3],
        [0.08, -0.12, 0.16],
        [-0.06, -0.1, -0.18],
      ],
      0.068,
      36,
      10,
      materials.get('large_intestine'),
      disposables,
    ).mesh,
  );
  rootPivot.add(lColonG);
  registerOrganGroup(organGroups, 'colon_mayor', lColonG);

  // Small Colon & Rectum (Colon menor)
  const sColonG = new THREE.Group();
  sColonG.add(
    createTubeAlongPoints(
      [
        [-0.04, -0.08, -0.22],
        [0.06, -0.04, -0.36],
        [0.0, 0.0, -0.52],
        [0.0, 0.01, -0.66],
      ],
      0.036,
      18,
      8,
      materials.get('large_intestine'),
      disposables,
    ).mesh,
  );
  rootPivot.add(sColonG);
  registerOrganGroup(organGroups, 'colon_menor', sColonG);

  const digestiveFlow = createFlowTrack(
    [
      [0, 0.44, 0.9],
      [0.09, -0.05, 0.02],
      [0.08, -0.08, -0.22],
      [-0.14, -0.06, -0.24],
      [0.12, -0.24, 0.1],
      [0.12, -0.14, -0.28],
      [0, 0.01, -0.64],
    ],
    Math.max(10, Math.floor(particleBudget * 0.55)),
    0.022,
    materials.get('bolus'),
    rootPivot,
    disposables,
  );

  // Hindgut Fermentation educational particle flow circulating inside Cecum & Large Colon
  const fermentationFlow = createFlowTrack(
    [
      [-0.14, 0.02, -0.3],
      [-0.12, -0.2, -0.08],
      [-0.04, -0.26, 0.16],
      [0.13, -0.24, 0.1],
      [0.15, -0.2, -0.3],
      [0.08, -0.12, 0.12],
      [-0.08, -0.08, -0.22],
    ],
    Math.max(10, Math.floor(particleBudget * 0.65)),
    0.02,
    materials.get('fermentation_particle'),
    rootPivot,
    disposables,
  );

  // Respiratory (Large equine lungs & diaphragm)
  const trG = new THREE.Group();
  trG.add(createTubeAlongPoints([[0, 0.42, 0.96], [0, 0.18, 0.68], [0, -0.04, 0.42]], 0.032, 14, 8, materials.get('trachea'), disposables).mesh);
  rootPivot.add(trG);
  registerOrganGroup(organGroups, 'traquea', trG);

  const lungsGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    addPartMesh(lungsGroup, new THREE.SphereGeometry(0.145, 14, 12), materials.get('lung'), [s * 0.115, -0.04, 0.34], [0.16, 0, 0], [0.76, 1.08, 1.85], disposables);
  }
  rootPivot.add(lungsGroup);
  registerOrganGroup(organGroups, 'pulmones', lungsGroup);

  const diaphragmGroup = new THREE.Group();
  addPartMesh(diaphragmGroup, new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), materials.get('diaphragm'), [0, -0.09, 0.18], [-Math.PI / 2, 0, 0], [0.95, 0.55, 1.15], disposables);
  rootPivot.add(diaphragmGroup);
  registerOrganGroup(organGroups, 'diafragma', diaphragmGroup);

  // Circulatory (Large athletic equine heart)
  const heartGroup = buildSculptedAnimalHeart(0.18, materials.get('heart'), materials.get('artery'), materials.get('vein'), disposables);
  heartGroup.position.set(0.025, -0.18, 0.44);
  rootPivot.add(heartGroup);
  registerOrganGroup(organGroups, 'corazon', heartGroup);

  const vesselsG = new THREE.Group();
  const aortaPts: [number, number, number][] = [[0.025, -0.08, 0.44], [0.02, 0.08, 0.36], [0.015, 0.07, -0.08], [0.01, 0.03, -0.48]];
  const cavaPts: [number, number, number][] = [[-0.03, -0.01, -0.46], [-0.03, 0.02, -0.06], [-0.03, -0.14, 0.44]];
  vesselsG.add(createTubeAlongPoints(aortaPts, 0.022, 16, 7, materials.get('artery'), disposables).mesh);
  vesselsG.add(createTubeAlongPoints(cavaPts, 0.022, 16, 7, materials.get('vein'), disposables).mesh);
  rootPivot.add(vesselsG);
  registerOrganGroup(organGroups, 'vasos_sanguineos', vesselsG);

  const arterialFlow = createFlowTrack(aortaPts, Math.max(8, Math.floor(particleBudget * 0.55)), 0.018, materials.get('blood_oxygenated'), rootPivot, disposables);
  const venousFlow = createFlowTrack(cavaPts, Math.max(8, Math.floor(particleBudget * 0.55)), 0.018, materials.get('blood_deoxygenated'), rootPivot, disposables);

  // Nervous
  const brainG = new THREE.Group();
  addPartMesh(brainG, new THREE.SphereGeometry(0.072, 12, 10), materials.get('brain'), [0, 0.06, -0.01], undefined, [0.95, 0.85, 1.25], disposables);
  addPartMesh(brainG, new THREE.SphereGeometry(0.038, 10, 8), materials.get('cerebellum'), [0, 0.032, -0.08], undefined, [1.1, 0.82, 0.9], disposables);
  headPivot.add(brainG);
  registerOrganGroup(organGroups, 'cerebro', brainG);

  const cordG = new THREE.Group();
  const cordPts: [number, number, number][] = [[0, 0.52, 0.92], [0, 0.28, 0.64], [0, 0.17, 0.34], [0, 0.17, -0.06], [0, 0.14, -0.56]];
  cordG.add(createTubeAlongPoints(cordPts, 0.016, 20, 6, materials.get('spinal_cord'), disposables).mesh);
  for (const s of [-1, 1]) {
    cordG.add(createTubeAlongPoints([[0, 0.16, 0.42], [s * 0.2, -0.05, 0.44], [s * 0.22, -0.45, 0.36]], 0.009, 10, 5, materials.get('nerve'), disposables).mesh);
    cordG.add(createTubeAlongPoints([[0, 0.14, -0.46], [s * 0.2, -0.04, -0.5], [s * 0.22, -0.46, -0.38]], 0.009, 10, 5, materials.get('nerve'), disposables).mesh);
  }
  rootPivot.add(cordG);
  registerOrganGroup(organGroups, 'medula_nervios', cordG);

  const nervousFlow = createFlowTrack(
    [[0, 0.52, 0.92], [0, 0.17, 0.34], [0, 0.14, -0.46], [0.2, -0.04, -0.5], [0.22, -0.46, -0.38]],
    Math.max(8, Math.floor(particleBudget * 0.5)),
    0.017,
    materials.get('neural_pulse'),
    rootPivot,
    disposables,
  );

  // Urinary (heart-shaped right kidney, bean-shaped left kidney + bladder)
  const kidG = new THREE.Group();
  addPartMesh(kidG, new THREE.SphereGeometry(0.062, 10, 8), materials.get('kidney'), [-0.1, 0.04, -0.18], undefined, [1.05, 0.78, 1.12], disposables);
  addPartMesh(kidG, new THREE.SphereGeometry(0.062, 10, 8), materials.get('kidney'), [0.1, 0.03, -0.26], undefined, [0.85, 0.78, 1.3], disposables);
  rootPivot.add(kidG);
  registerOrganGroup(organGroups, 'rinones', kidG);

  const bladG = new THREE.Group();
  addPartMesh(bladG, new THREE.SphereGeometry(0.072, 12, 10), materials.get('bladder'), [0, -0.08, -0.5], undefined, [0.95, 0.88, 1.18], disposables);
  bladG.add(createTubeAlongPoints([[0.1, 0.02, -0.26], [0.05, -0.04, -0.38], [0, -0.08, -0.5]], 0.009, 8, 5, materials.get('ureter'), disposables).mesh);
  bladG.add(createTubeAlongPoints([[-0.1, 0.03, -0.18], [-0.05, -0.04, -0.36], [0, -0.08, -0.5]], 0.009, 8, 5, materials.get('ureter'), disposables).mesh);
  rootPivot.add(bladG);
  registerOrganGroup(organGroups, 'vejiga_ureteres', bladG);

  const urinaryFlow = createFlowTrack(
    [[0.1, 0.02, -0.26], [0.05, -0.04, -0.38], [0, -0.08, -0.5], [0, -0.1, -0.62]],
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
    baseRootY: 1.34,
    restRotations: new Map(),
  };
  snapshotRestRotations(joints);

  return {
    species: 'caballo',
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
    fermentationFlow,
    nervousFlow,
    urinaryFlow,
    heightMeters: 1.68,
    bodyLengthMeters: 2.28,
    bodyWidthMeters: 0.68,
    disposables,
  };
}

/**
 * Magnified sensory model: Ojo equino (horizontal oval pupil + corpora nigra + broad eye globe).
 */
export function buildEquineEyeSensoryModel(
  materials: VeterinaryMaterialBank,
  disposables: THREE.BufferGeometry[],
): { group: THREE.Group; animTargets: { pupil: THREE.Object3D } } {
  const group = new THREE.Group();
  group.name = 'sensory_ojo_equino';

  addPartMesh(group, new THREE.SphereGeometry(0.48, 24, 18, 0, Math.PI * 1.38), materials.get('sensory_sclera'), [0, 0, 0], [0, -Math.PI * 0.25, 0], [1.06, 0.96, 1.0], disposables);
  addPartMesh(group, new THREE.SphereGeometry(0.44, 20, 16, 0, Math.PI * 1.38), materials.get('sensory_retina'), [0, 0, 0], [0, -Math.PI * 0.25, 0], [1.06, 0.96, 1.0], disposables);
  addPartMesh(group, new THREE.SphereGeometry(0.42, 16, 12, -Math.PI * 0.35, Math.PI * 0.85, Math.PI * 0.2, Math.PI * 0.4), materials.get('sensory_tapetum'), [0, 0.04, -0.02], [0, Math.PI, 0], undefined, disposables);
  addPartMesh(group, new THREE.SphereGeometry(0.32, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), materials.get('sensory_cornea'), [0, 0, 0.34], [Math.PI / 2, 0, 0], [1.1, 0.95, 0.95], disposables);

  // Dark brown iris with HORIZONTAL rectangular-oval pupil
  addPartMesh(group, new THREE.RingGeometry(0.11, 0.29, 24), materials.get('hoof'), [0, 0, 0.38], undefined, [1.1, 0.95, 1], disposables);
  const pupil = addPartMesh(
    group,
    new THREE.CylinderGeometry(0.14, 0.14, 0.022, 18),
    materials.get('sensory_pupil'),
    [0, 0, 0.385],
    [Math.PI / 2, 0, 0],
    [1.45, 1, 0.5],
    disposables,
  );
  // Distinctive Equine Corpora Nigra (granula iridica) along upper pupillary border
  for (let i = -2; i <= 2; i++) {
    addPartMesh(group, new THREE.SphereGeometry(0.024, 8, 8), materials.get('sensory_pupil'), [i * 0.042, 0.068, 0.395], undefined, undefined, disposables);
  }
  addPartMesh(group, new THREE.SphereGeometry(0.21, 16, 12), materials.get('sensory_lens'), [0, 0, 0.21], undefined, [1.05, 1.0, 0.58], disposables);
  group.add(createTubeAlongPoints([[0, -0.05, -0.45], [-0.06, -0.1, -0.78]], 0.062, 10, 10, materials.get('nerve'), disposables).mesh);

  return { group, animTargets: { pupil } };
}
