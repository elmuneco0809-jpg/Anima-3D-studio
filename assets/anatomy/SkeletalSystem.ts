/**
 * SkeletalSystem.ts
 * Articulated human skeleton with connected joints for documentary/educational animations:
 * cranium, mandible, cervical/thoracic/lumbar spine, ribs, sternum, clavicles, scapulae,
 * pelvis, humeri, radii/ulnae, hands, femora, patellae, tibiae/fibulae, and feet.
 */

import * as THREE from 'three';
import type { AnatomyMaterialBank } from './AnatomyMaterials';

export interface SkeletonJointRig {
  root: THREE.Group;
  pelvisPivot: THREE.Group;
  lumbarPivot: THREE.Group;
  thoraxPivot: THREE.Group;
  ribCageGroup: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftWrist: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightWrist: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
}

export interface SkeletalSystemBuild {
  group: THREE.Group;
  joints: SkeletonJointRig;
  organGroups: Record<string, THREE.Group[]>;
  disposables: THREE.BufferGeometry[];
}

function registerOrgan(
  map: Record<string, THREE.Group[]>,
  organId: string,
  group: THREE.Group,
): THREE.Group {
  group.name = `organ_${organId}`;
  group.userData.organId = organId;
  group.userData.layerId = 'esqueleto';
  if (!map[organId]) map[organId] = [];
  map[organId].push(group);
  return group;
}

function tagMeshes(group: THREE.Object3D, organId: string) {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.userData.organId = organId;
      child.userData.layerId = 'esqueleto';
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function makeBoneCylinder(
  radiusTop: number,
  radiusBottom: number,
  length: number,
  mat: THREE.Material,
  disposables: THREE.BufferGeometry[],
  segments = 10,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, segments);
  disposables.push(geo);
  return new THREE.Mesh(geo, mat);
}

function makeSphere(
  radius: number,
  mat: THREE.Material,
  disposables: THREE.BufferGeometry[],
  w = 12,
  h = 10,
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, w, h);
  disposables.push(geo);
  return new THREE.Mesh(geo, mat);
}

export function buildSkeletalSystem(materials: AnatomyMaterialBank): SkeletalSystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};
  const boneMat = materials.get('bone');
  const cartMat = materials.get('bone_cartilage');

  const root = new THREE.Group();
  root.name = 'system_skeletal';

  // Articulated hierarchy (all coordinates in standard 1.75m adult human meters, feet at y=0)
  const pelvisPivot = new THREE.Group();
  pelvisPivot.name = 'joint_pelvis';
  pelvisPivot.position.set(0, 0.91, 0);
  root.add(pelvisPivot);

  // ---------------- PELVIS ----------------
  const pelvisGroup = registerOrgan(organGroups, 'pelvis', new THREE.Group());
  pelvisPivot.add(pelvisGroup);

  const sacrumGeo = new THREE.ConeGeometry(0.048, 0.11, 8);
  disposables.push(sacrumGeo);
  const sacrum = new THREE.Mesh(sacrumGeo, boneMat);
  sacrum.rotation.x = Math.PI;
  sacrum.position.set(0, 0.015, -0.042);
  pelvisGroup.add(sacrum);

  for (const side of [-1, 1]) {
    const ilium = makeSphere(0.072, boneMat, disposables, 12, 10);
    ilium.scale.set(0.68, 1.05, 0.42);
    ilium.position.set(side * 0.088, 0.035, -0.01);
    ilium.rotation.set(0.18, side * -0.35, side * -0.25);
    pelvisGroup.add(ilium);

    const ischium = makeBoneCylinder(0.022, 0.018, 0.085, boneMat, disposables, 8);
    ischium.position.set(side * 0.068, -0.045, 0.01);
    ischium.rotation.z = side * 0.45;
    pelvisGroup.add(ischium);

    const acetabulum = makeSphere(0.032, cartMat, disposables, 10, 8);
    acetabulum.position.set(side * 0.095, -0.03, 0.0);
    pelvisGroup.add(acetabulum);
  }
  const pubisBar = makeBoneCylinder(0.015, 0.015, 0.125, boneMat, disposables, 8);
  pubisBar.rotation.z = Math.PI / 2;
  pubisBar.position.set(0, -0.048, 0.052);
  pelvisGroup.add(pubisBar);
  tagMeshes(pelvisGroup, 'pelvis');

  // ---------------- LUMBAR SPINE ----------------
  const lumbarPivot = new THREE.Group();
  lumbarPivot.name = 'joint_lumbar';
  lumbarPivot.position.set(0, 0.06, -0.035);
  pelvisPivot.add(lumbarPivot);

  const lumbarGroup = registerOrgan(organGroups, 'columna_lumbar', new THREE.Group());
  lumbarPivot.add(lumbarGroup);

  for (let i = 0; i < 5; i++) {
    const y = i * 0.034;
    const zCurve = Math.sin((i / 4) * Math.PI) * 0.014;
    const vert = makeBoneCylinder(0.024, 0.025, 0.022, boneMat, disposables, 10);
    vert.position.set(0, y, zCurve);
    lumbarGroup.add(vert);

    const disc = makeBoneCylinder(0.023, 0.023, 0.009, cartMat, disposables, 10);
    disc.position.set(0, y + 0.016, zCurve);
    lumbarGroup.add(disc);

    const spinous = makeBoneCylinder(0.007, 0.009, 0.028, boneMat, disposables, 6);
    spinous.rotation.x = 1.15;
    spinous.position.set(0, y - 0.004, zCurve - 0.026);
    lumbarGroup.add(spinous);
  }
  tagMeshes(lumbarGroup, 'columna_lumbar');

  // ---------------- THORAX PIVOT ----------------
  const thoraxPivot = new THREE.Group();
  thoraxPivot.name = 'joint_thorax';
  thoraxPivot.position.set(0, 0.17, 0);
  lumbarPivot.add(thoraxPivot);

  // Thoracic spine (12 vertebrae)
  const thoracicGroup = registerOrgan(organGroups, 'columna_toracica', new THREE.Group());
  thoraxPivot.add(thoracicGroup);

  for (let i = 0; i < 10; i++) {
    const y = i * 0.029;
    const zCurve = -Math.sin((i / 9) * Math.PI) * 0.024;
    const vert = makeBoneCylinder(0.02, 0.021, 0.02, boneMat, disposables, 10);
    vert.position.set(0, y, zCurve);
    thoracicGroup.add(vert);

    const disc = makeBoneCylinder(0.019, 0.019, 0.007, cartMat, disposables, 8);
    disc.position.set(0, y + 0.014, zCurve);
    thoracicGroup.add(disc);

    const spinous = makeBoneCylinder(0.006, 0.007, 0.026, boneMat, disposables, 6);
    spinous.rotation.x = 1.25;
    spinous.position.set(0, y - 0.005, zCurve - 0.022);
    thoracicGroup.add(spinous);
  }
  tagMeshes(thoracicGroup, 'columna_toracica');

  // Rib cage pivot (expands subtly during breathing)
  const ribCageGroup = new THREE.Group();
  ribCageGroup.name = 'joint_ribcage';
  ribCageGroup.position.set(0, 0.14, 0.035);
  thoraxPivot.add(ribCageGroup);

  // Sternum
  const sternumGroup = registerOrgan(organGroups, 'esternon', new THREE.Group());
  ribCageGroup.add(sternumGroup);
  const manubrium = makeBoneCylinder(0.028, 0.022, 0.048, boneMat, disposables, 8);
  manubrium.scale.set(1.1, 1, 0.42);
  manubrium.position.set(0, 0.105, 0.102);
  sternumGroup.add(manubrium);

  const sternumBody = makeBoneCylinder(0.02, 0.015, 0.13, boneMat, disposables, 8);
  sternumBody.scale.set(1.0, 1, 0.36);
  sternumBody.position.set(0, 0.02, 0.108);
  sternumGroup.add(sternumBody);

  const xiphoid = makeBoneCylinder(0.009, 0.003, 0.026, cartMat, disposables, 6);
  xiphoid.position.set(0, -0.056, 0.103);
  sternumGroup.add(xiphoid);
  tagMeshes(sternumGroup, 'esternon');

  // Ribs (10 curved pairs)
  const ribsGroup = registerOrgan(organGroups, 'costillas', new THREE.Group());
  ribCageGroup.add(ribsGroup);

  const ribPairs = 10;
  for (let i = 0; i < ribPairs; i++) {
    const t = i / (ribPairs - 1); // 0 top, 1 bottom
    const yTop = 0.12 - t * 0.235;
    const widthX = 0.088 + Math.sin(t * Math.PI * 0.85 + 0.22) * 0.058;
    const depthZ = 0.098 + Math.sin(t * Math.PI * 0.8 + 0.18) * 0.032;
    const isFloating = i >= 8;

    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = [
        new THREE.Vector3(side * 0.018, yTop + 0.015, -0.052),
        new THREE.Vector3(side * widthX * 0.82, yTop + 0.005, -0.045),
        new THREE.Vector3(side * widthX, yTop - 0.014, 0.018),
      ];
      if (!isFloating) {
        pts.push(new THREE.Vector3(side * widthX * 0.56, yTop - 0.022, depthZ * 0.86));
        pts.push(
          new THREE.Vector3(
            side * (i < 6 ? 0.02 : 0.042),
            i < 6 ? yTop - 0.018 : yTop + 0.014,
            depthZ * 0.94,
          ),
        );
      } else {
        pts.push(new THREE.Vector3(side * widthX * 0.72, yTop - 0.028, 0.045));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ribGeo = new THREE.TubeGeometry(curve, 14, 0.0062, 6, false);
      disposables.push(ribGeo);
      const ribMesh = new THREE.Mesh(ribGeo, i >= 6 && !isFloating ? cartMat : boneMat);
      ribsGroup.add(ribMesh);
    }
  }
  tagMeshes(ribsGroup, 'costillas');

  // Clavicles
  const claviclesGroup = registerOrgan(organGroups, 'claviculas', new THREE.Group());
  thoraxPivot.add(claviclesGroup);
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, 0.255, 0.125),
      new THREE.Vector3(side * 0.09, 0.268, 0.118),
      new THREE.Vector3(side * 0.18, 0.262, 0.045),
    ]);
    const geo = new THREE.TubeGeometry(curve, 12, 0.0095, 8, false);
    disposables.push(geo);
    claviclesGroup.add(new THREE.Mesh(geo, boneMat));
  }
  tagMeshes(claviclesGroup, 'claviculas');

  // Scapulae
  const scapulaeGroup = registerOrgan(organGroups, 'escapulas', new THREE.Group());
  thoraxPivot.add(scapulaeGroup);
  for (const side of [-1, 1]) {
    const bladeGeo = new THREE.ConeGeometry(0.056, 0.145, 5);
    disposables.push(bladeGeo);
    const blade = new THREE.Mesh(bladeGeo, boneMat);
    blade.scale.set(1.0, 1.0, 0.22);
    blade.rotation.set(0.12, side * 0.15, Math.PI + side * -0.18);
    blade.position.set(side * 0.108, 0.185, -0.072);
    scapulaeGroup.add(blade);

    const spineRidge = makeBoneCylinder(0.009, 0.008, 0.105, boneMat, disposables, 6);
    spineRidge.rotation.z = Math.PI / 2 + side * -0.22;
    spineRidge.position.set(side * 0.128, 0.236, -0.068);
    scapulaeGroup.add(spineRidge);
  }
  tagMeshes(scapulaeGroup, 'escapulas');

  // ---------------- NECK & CERVICAL SPINE ----------------
  const neckPivot = new THREE.Group();
  neckPivot.name = 'joint_neck';
  neckPivot.position.set(0, 0.285, -0.01);
  thoraxPivot.add(neckPivot);

  const cervicalGroup = registerOrgan(organGroups, 'columna_cervical', new THREE.Group());
  neckPivot.add(cervicalGroup);
  for (let i = 0; i < 6; i++) {
    const y = i * 0.022;
    const vert = makeBoneCylinder(0.016, 0.017, 0.015, boneMat, disposables, 8);
    vert.position.set(0, y, 0.012);
    cervicalGroup.add(vert);
    const disc = makeBoneCylinder(0.015, 0.015, 0.005, cartMat, disposables, 8);
    disc.position.set(0, y + 0.01, 0.012);
    cervicalGroup.add(disc);
  }
  tagMeshes(cervicalGroup, 'columna_cervical');

  // ---------------- HEAD (CRANIUM & MANDIBLE) ----------------
  const headPivot = new THREE.Group();
  headPivot.name = 'joint_head';
  headPivot.position.set(0, 0.13, 0.02);
  neckPivot.add(headPivot);

  const craniumGroup = registerOrgan(organGroups, 'craneo', new THREE.Group());
  headPivot.add(craniumGroup);

  const neurocranium = makeSphere(0.095, boneMat, disposables, 18, 14);
  neurocranium.scale.set(0.88, 1.02, 1.06);
  neurocranium.position.set(0, 0.075, -0.005);
  craniumGroup.add(neurocranium);

  const faceBlock = makeSphere(0.068, boneMat, disposables, 14, 10);
  faceBlock.scale.set(0.9, 0.85, 0.72);
  faceBlock.position.set(0, 0.028, 0.048);
  craniumGroup.add(faceBlock);

  // Eye orbits & nasal aperture (subtle recessed bone rims)
  const orbitMat = cartMat;
  for (const side of [-1, 1]) {
    const orbit = makeSphere(0.021, orbitMat, disposables, 10, 8);
    orbit.scale.set(1.1, 0.9, 0.5);
    orbit.position.set(side * 0.032, 0.046, 0.088);
    craniumGroup.add(orbit);

    const zygoma = makeBoneCylinder(0.008, 0.008, 0.055, boneMat, disposables, 6);
    zygoma.rotation.x = Math.PI / 2;
    zygoma.position.set(side * 0.068, 0.024, 0.044);
    craniumGroup.add(zygoma);
  }
  const maxilla = makeBoneCylinder(0.036, 0.032, 0.03, boneMat, disposables, 10);
  maxilla.scale.set(1.05, 1, 0.78);
  maxilla.position.set(0, -0.004, 0.068);
  craniumGroup.add(maxilla);
  tagMeshes(craniumGroup, 'craneo');

  // Mandible
  const jawPivot = new THREE.Group();
  jawPivot.name = 'joint_jaw';
  jawPivot.position.set(0, 0.005, 0.024);
  headPivot.add(jawPivot);

  const mandibleGroup = registerOrgan(organGroups, 'mandibula', new THREE.Group());
  jawPivot.add(mandibleGroup);

  const jawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.056, 0.015, 0.002),
    new THREE.Vector3(-0.046, -0.038, 0.025),
    new THREE.Vector3(0, -0.048, 0.064),
    new THREE.Vector3(0.046, -0.038, 0.025),
    new THREE.Vector3(0.056, 0.015, 0.002),
  ]);
  const jawGeo = new THREE.TubeGeometry(jawCurve, 18, 0.0115, 8, false);
  disposables.push(jawGeo);
  mandibleGroup.add(new THREE.Mesh(jawGeo, boneMat));
  tagMeshes(mandibleGroup, 'mandibula');

  // ---------------- ARMS (LEFT & RIGHT) ----------------
  function buildArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.name = side < 0 ? 'joint_right_shoulder' : 'joint_left_shoulder';
    shoulder.position.set(side * 0.195, 0.252, 0.032);
    thoraxPivot.add(shoulder);

    // Humerus
    const humGroup = registerOrgan(organGroups, 'humeros', new THREE.Group());
    shoulder.add(humGroup);

    const humHead = makeSphere(0.026, boneMat, disposables, 10, 8);
    humGroup.add(humHead);

    const humShaft = makeBoneCylinder(0.016, 0.014, 0.275, boneMat, disposables, 10);
    humShaft.position.set(side * 0.01, -0.145, 0);
    humShaft.rotation.z = side * 0.04;
    humGroup.add(humShaft);

    const elbowCondyle = makeSphere(0.022, boneMat, disposables, 10, 8);
    elbowCondyle.scale.set(1.25, 0.85, 0.9);
    elbowCondyle.position.set(side * 0.018, -0.285, 0);
    humGroup.add(elbowCondyle);
    tagMeshes(humGroup, 'humeros');

    // Elbow pivot
    const elbow = new THREE.Group();
    elbow.name = side < 0 ? 'joint_right_elbow' : 'joint_left_elbow';
    elbow.position.set(side * 0.018, -0.285, 0);
    shoulder.add(elbow);

    // Radius & Ulna
    const forearmGroup = registerOrgan(organGroups, 'radios_cubitos', new THREE.Group());
    elbow.add(forearmGroup);

    const radius = makeBoneCylinder(0.009, 0.011, 0.245, boneMat, disposables, 8);
    radius.position.set(side * 0.011, -0.125, 0.006);
    forearmGroup.add(radius);

    const ulna = makeBoneCylinder(0.011, 0.008, 0.252, boneMat, disposables, 8);
    ulna.position.set(side * -0.01, -0.125, -0.004);
    forearmGroup.add(ulna);
    tagMeshes(forearmGroup, 'radios_cubitos');

    // Wrist pivot
    const wrist = new THREE.Group();
    wrist.name = side < 0 ? 'joint_right_wrist' : 'joint_left_wrist';
    wrist.position.set(0, -0.255, 0.002);
    elbow.add(wrist);

    const handGroup = registerOrgan(organGroups, 'manos_huesos', new THREE.Group());
    wrist.add(handGroup);

    const carpus = makeSphere(0.022, boneMat, disposables, 8, 8);
    carpus.scale.set(1.2, 0.72, 0.55);
    carpus.position.set(0, -0.016, 0);
    handGroup.add(carpus);

    // 5 fingers (metacarpals + phalanges)
    for (let f = 0; f < 5; f++) {
      const fx = (f - 2) * 0.0115 * side;
      const isThumb = f === 0;
      const len = isThumb ? 0.048 : f === 2 ? 0.088 : 0.078;
      const finger = makeBoneCylinder(0.0042, 0.0032, len, boneMat, disposables, 6);
      finger.position.set(isThumb ? side * 0.024 : fx, -0.035 - len * 0.5, isThumb ? 0.015 : 0.003);
      if (isThumb) finger.rotation.z = side * 0.52;
      handGroup.add(finger);
    }
    tagMeshes(handGroup, 'manos_huesos');

    return { shoulder, elbow, wrist };
  }

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // ---------------- LEGS (LEFT & RIGHT) ----------------
  function buildLeg(side: -1 | 1) {
    const hip = new THREE.Group();
    hip.name = side < 0 ? 'joint_right_hip' : 'joint_left_hip';
    hip.position.set(side * 0.095, -0.03, 0);
    pelvisPivot.add(hip);

    // Femur
    const femurGroup = registerOrgan(organGroups, 'femures', new THREE.Group());
    hip.add(femurGroup);

    const femHead = makeSphere(0.028, boneMat, disposables, 10, 8);
    femurGroup.add(femHead);

    const femNeck = makeBoneCylinder(0.014, 0.016, 0.055, boneMat, disposables, 8);
    femNeck.position.set(side * 0.018, -0.025, 0);
    femNeck.rotation.z = side * 0.65;
    femurGroup.add(femNeck);

    const femShaft = makeBoneCylinder(0.02, 0.018, 0.375, boneMat, disposables, 10);
    femShaft.position.set(side * 0.01, -0.215, 0);
    femShaft.rotation.z = side * -0.04;
    femurGroup.add(femShaft);

    const kneeCondyle = makeSphere(0.028, boneMat, disposables, 10, 8);
    kneeCondyle.scale.set(1.25, 0.85, 1.05);
    kneeCondyle.position.set(0, -0.4, 0);
    femurGroup.add(kneeCondyle);
    tagMeshes(femurGroup, 'femures');

    // Knee pivot
    const knee = new THREE.Group();
    knee.name = side < 0 ? 'joint_right_knee' : 'joint_left_knee';
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    // Patella
    const patellaGroup = registerOrgan(organGroups, 'rotulas', new THREE.Group());
    knee.add(patellaGroup);
    const patella = makeSphere(0.02, boneMat, disposables, 10, 8);
    patella.scale.set(1.0, 1.12, 0.55);
    patella.position.set(0, 0.008, 0.036);
    patellaGroup.add(patella);
    tagMeshes(patellaGroup, 'rotulas');

    // Tibia & Fibula
    const shinGroup = registerOrgan(organGroups, 'tibias_perones', new THREE.Group());
    knee.add(shinGroup);

    const tibia = makeBoneCylinder(0.02, 0.015, 0.38, boneMat, disposables, 10);
    tibia.position.set(side * -0.006, -0.2, 0.002);
    shinGroup.add(tibia);

    const fibula = makeBoneCylinder(0.008, 0.0075, 0.365, boneMat, disposables, 8);
    fibula.position.set(side * 0.02, -0.205, -0.006);
    shinGroup.add(fibula);
    tagMeshes(shinGroup, 'tibias_perones');

    // Ankle pivot
    const ankle = new THREE.Group();
    ankle.name = side < 0 ? 'joint_right_ankle' : 'joint_left_ankle';
    ankle.position.set(0, -0.4, 0);
    knee.add(ankle);

    // Foot bones
    const footGroup = registerOrgan(organGroups, 'pies_huesos', new THREE.Group());
    ankle.add(footGroup);

    const calcaneus = makeSphere(0.024, boneMat, disposables, 8, 8);
    calcaneus.scale.set(0.9, 0.85, 1.35);
    calcaneus.position.set(0, -0.042, -0.018);
    footGroup.add(calcaneus);

    const midfoot = makeBoneCylinder(0.022, 0.026, 0.115, boneMat, disposables, 8);
    midfoot.scale.set(1.2, 1, 0.52);
    midfoot.rotation.x = Math.PI / 2 - 0.18;
    midfoot.position.set(0, -0.056, 0.048);
    footGroup.add(midfoot);

    for (let t = 0; t < 5; t++) {
      const tx = (t - 2) * 0.012 * side;
      const toe = makeBoneCylinder(0.0052, 0.0042, 0.036, boneMat, disposables, 6);
      toe.rotation.x = Math.PI / 2;
      toe.position.set(tx, -0.068, 0.116 - Math.abs(t - 1) * 0.004);
      footGroup.add(toe);
    }
    tagMeshes(footGroup, 'pies_huesos');

    return { hip, knee, ankle };
  }

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  return {
    group: root,
    joints: {
      root,
      pelvisPivot,
      lumbarPivot,
      thoraxPivot,
      ribCageGroup,
      neckPivot,
      headPivot,
      jawPivot,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      leftWrist: leftArm.wrist,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      rightWrist: rightArm.wrist,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      leftAnkle: leftLeg.ankle,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      rightAnkle: rightLeg.ankle,
    },
    organGroups,
    disposables,
  };
}
