/**
 * DigestiveSystem.ts
 * Educational 3D human digestive tract: oral cavity, tongue, salivary glands,
 * pharynx, esophagus, stomach, liver, gallbladder, pancreas, coiled small intestine,
 * large intestine (colon), rectum, plus instanced bolus & bile flow paths.
 */

import * as THREE from 'three';
import type { AnatomyMaterialBank } from './AnatomyMaterials';

export interface DigestiveSystemBuild {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group[]>;
  stomachMesh: THREE.Object3D;
  bolusInstanced: THREE.InstancedMesh;
  bileInstanced: THREE.InstancedMesh;
  bolusPath: THREE.CatmullRomCurve3;
  bilePath: THREE.CatmullRomCurve3;
  disposables: THREE.BufferGeometry[];
}

export function buildDigestiveSystem(
  materials: AnatomyMaterialBank,
  particleCount = 18,
): DigestiveSystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};

  const root = new THREE.Group();
  root.name = 'system_digestive';

  function register(organId: string): THREE.Group {
    const g = new THREE.Group();
    g.name = `organ_${organId}`;
    g.userData.organId = organId;
    g.userData.layerId = 'sistema_digestivo';
    root.add(g);
    organGroups[organId] = [g];
    return g;
  }

  function tag(g: THREE.Group, organId: string) {
    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.organId = organId;
        c.userData.layerId = 'sistema_digestivo';
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  }

  // ---------------- ORAL CAVITY & TONGUE ----------------
  const oralGroup = register('cavidad_oral');
  const tongueGeo = new THREE.SphereGeometry(0.025, 12, 10);
  disposables.push(tongueGeo);
  const tongue = new THREE.Mesh(tongueGeo, materials.get('oral_mucosa'));
  tongue.scale.set(1.05, 0.48, 1.55);
  tongue.position.set(0, 1.555, 0.062);
  oralGroup.add(tongue);
  tag(oralGroup, 'cavidad_oral');

  // ---------------- SALIVARY GLANDS ----------------
  const salGroup = register('glandulas_salivales');
  const salGeo = new THREE.SphereGeometry(0.015, 10, 8);
  disposables.push(salGeo);
  for (const side of [-1, 1]) {
    const parotid = new THREE.Mesh(salGeo, materials.get('salivary'));
    parotid.scale.set(0.75, 1.35, 0.9);
    parotid.position.set(side * 0.064, 1.568, 0.024);
    salGroup.add(parotid);

    const submand = new THREE.Mesh(salGeo, materials.get('salivary'));
    submand.scale.set(0.8, 0.65, 0.85);
    submand.position.set(side * 0.036, 1.525, 0.052);
    salGroup.add(submand);
  }
  tag(salGroup, 'glandulas_salivales');

  // ---------------- PHARYNX ----------------
  const pharynxGroup = register('faringe_digestiva');
  const phCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.555, 0.028),
    new THREE.Vector3(0, 1.515, 0.012),
    new THREE.Vector3(0, 1.465, 0.004),
  ]);
  const phGeo = new THREE.TubeGeometry(phCurve, 10, 0.014, 8, false);
  disposables.push(phGeo);
  pharynxGroup.add(new THREE.Mesh(phGeo, materials.get('esophagus')));
  tag(pharynxGroup, 'faringe_digestiva');

  // ---------------- ESOPHAGUS ----------------
  const esoGroup = register('esofago');
  const esoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.465, 0.004),
    new THREE.Vector3(0.003, 1.36, -0.008),
    new THREE.Vector3(0.014, 1.24, 0.002),
    new THREE.Vector3(0.032, 1.18, 0.024),
  ]);
  const esoGeo = new THREE.TubeGeometry(esoCurve, 18, 0.0115, 8, false);
  disposables.push(esoGeo);
  esoGroup.add(new THREE.Mesh(esoGeo, materials.get('esophagus')));
  tag(esoGroup, 'esofago');

  // ---------------- STOMACH (J-SHAPED) ----------------
  const stomachGroup = register('estomago');
  const stomachCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.032, 1.18, 0.024),
    new THREE.Vector3(0.072, 1.168, 0.038),
    new THREE.Vector3(0.076, 1.115, 0.048),
    new THREE.Vector3(0.036, 1.095, 0.044),
    new THREE.Vector3(-0.008, 1.106, 0.03),
  ]);
  const stomachTubeGeo = new THREE.TubeGeometry(stomachCurve, 20, 0.024, 12, false);
  disposables.push(stomachTubeGeo);
  const stomachTube = new THREE.Mesh(stomachTubeGeo, materials.get('stomach'));
  stomachGroup.add(stomachTube);

  const fundusGeo = new THREE.SphereGeometry(0.034, 14, 12);
  disposables.push(fundusGeo);
  const fundus = new THREE.Mesh(fundusGeo, materials.get('stomach'));
  fundus.scale.set(1.08, 1.28, 0.92);
  fundus.position.set(0.064, 1.142, 0.042);
  stomachGroup.add(fundus);
  tag(stomachGroup, 'estomago');

  // ---------------- LIVER ----------------
  const liverGroup = register('higado');
  const liverMainGeo = new THREE.SphereGeometry(0.056, 16, 12);
  disposables.push(liverMainGeo);
  const liverRight = new THREE.Mesh(liverMainGeo, materials.get('liver'));
  liverRight.scale.set(1.22, 0.88, 0.86);
  liverRight.position.set(-0.068, 1.168, 0.046);
  liverRight.rotation.z = -0.24;
  liverGroup.add(liverRight);

  const liverLeft = new THREE.Mesh(liverMainGeo, materials.get('liver'));
  liverLeft.scale.set(0.86, 0.56, 0.65);
  liverLeft.position.set(-0.008, 1.178, 0.064);
  liverLeft.rotation.z = 0.22;
  liverGroup.add(liverLeft);
  tag(liverGroup, 'higado');

  // ---------------- GALLBLADDER ----------------
  const gallGroup = register('vesicula_biliar');
  const gallGeo = new THREE.SphereGeometry(0.015, 10, 8);
  disposables.push(gallGeo);
  const gall = new THREE.Mesh(gallGeo, materials.get('gallbladder'));
  gall.scale.set(0.82, 1.45, 0.82);
  gall.position.set(-0.052, 1.124, 0.058);
  gall.rotation.z = 0.35;
  gallGroup.add(gall);
  tag(gallGroup, 'vesicula_biliar');

  // ---------------- PANCREAS ----------------
  const pancGroup = register('pancreas');
  const pancCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.025, 1.092, 0.016),
    new THREE.Vector3(0.015, 1.104, 0.012),
    new THREE.Vector3(0.072, 1.116, 0.008),
  ]);
  const pancGeo = new THREE.TubeGeometry(pancCurve, 12, 0.014, 8, false);
  disposables.push(pancGeo);
  pancGroup.add(new THREE.Mesh(pancGeo, materials.get('pancreas')));
  tag(pancGroup, 'pancreas');

  // ---------------- SMALL INTESTINE (COILED) ----------------
  const smallGroup = register('intestino_delgado');
  const smallPts: THREE.Vector3[] = [
    new THREE.Vector3(-0.008, 1.106, 0.03),
    new THREE.Vector3(-0.035, 1.068, 0.048),
    new THREE.Vector3(0.044, 1.052, 0.058),
    new THREE.Vector3(-0.048, 1.028, 0.06),
    new THREE.Vector3(0.048, 1.004, 0.058),
    new THREE.Vector3(-0.046, 0.98, 0.056),
    new THREE.Vector3(0.042, 0.956, 0.054),
    new THREE.Vector3(-0.032, 0.938, 0.048),
    new THREE.Vector3(-0.058, 0.946, 0.044),
  ];
  const smallCurve = new THREE.CatmullRomCurve3(smallPts);
  const smallGeo = new THREE.TubeGeometry(smallCurve, 56, 0.0135, 8, false);
  disposables.push(smallGeo);
  smallGroup.add(new THREE.Mesh(smallGeo, materials.get('small_intestine')));
  tag(smallGroup, 'intestino_delgado');

  // ---------------- LARGE INTESTINE (COLON FRAME) ----------------
  const largeGroup = register('intestino_grueso');
  const colonPts: THREE.Vector3[] = [
    new THREE.Vector3(-0.074, 0.935, 0.04),  // cecum (right side of body = -X)
    new THREE.Vector3(-0.082, 1.01, 0.038),  // ascending
    new THREE.Vector3(-0.078, 1.082, 0.042), // hepatic flexure
    new THREE.Vector3(0.0, 1.074, 0.062),    // transverse
    new THREE.Vector3(0.078, 1.085, 0.04),   // splenic flexure
    new THREE.Vector3(0.082, 1.005, 0.035),  // descending
    new THREE.Vector3(0.068, 0.935, 0.034),  // sigmoid start
    new THREE.Vector3(0.022, 0.916, 0.02),   // sigmoid curve
    new THREE.Vector3(0.0, 0.908, 0.008),    // rectosigmoid
  ];
  const colonCurve = new THREE.CatmullRomCurve3(colonPts);
  const colonGeo = new THREE.TubeGeometry(colonCurve, 38, 0.0195, 10, false);
  disposables.push(colonGeo);
  largeGroup.add(new THREE.Mesh(colonGeo, materials.get('large_intestine')));
  tag(largeGroup, 'intestino_grueso');

  // ---------------- RECTUM ----------------
  const rectumGroup = register('recto');
  const recCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.908, 0.008),
    new THREE.Vector3(0.0, 0.872, 0.002),
    new THREE.Vector3(0.0, 0.842, -0.002),
  ]);
  const recGeo = new THREE.TubeGeometry(recCurve, 8, 0.015, 8, false);
  disposables.push(recGeo);
  rectumGroup.add(new THREE.Mesh(recGeo, materials.get('large_intestine')));
  tag(rectumGroup, 'recto');

  // ---------------- EDUCATIONAL BOLUS & BILE PARTICLES ----------------
  const bolusPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.555, 0.062),
    new THREE.Vector3(0, 1.5, 0.014),
    new THREE.Vector3(0.004, 1.35, -0.006),
    new THREE.Vector3(0.032, 1.18, 0.024),
    new THREE.Vector3(0.068, 1.138, 0.046),
    new THREE.Vector3(-0.008, 1.106, 0.03),
    ...smallPts.slice(1),
    ...colonPts,
    new THREE.Vector3(0, 0.855, 0),
  ]);

  const bilePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.052, 1.124, 0.058),
    new THREE.Vector3(-0.034, 1.112, 0.046),
    new THREE.Vector3(-0.015, 1.095, 0.038),
    new THREE.Vector3(-0.032, 1.068, 0.048),
  ]);

  const bolusGeo = new THREE.SphereGeometry(0.0095, 8, 6);
  const bileGeo = new THREE.SphereGeometry(0.006, 6, 6);
  disposables.push(bolusGeo, bileGeo);

  const bolusCount = Math.max(6, Math.min(24, particleCount));
  const bileCount = Math.max(4, Math.min(12, Math.floor(particleCount / 2)));

  const bolusInstanced = new THREE.InstancedMesh(bolusGeo, materials.get('bolus'), bolusCount);
  bolusInstanced.name = 'digestive_bolus_particles';
  bolusInstanced.userData.layerId = 'sistema_digestivo';
  bolusInstanced.frustumCulled = false;
  root.add(bolusInstanced);

  const bileInstanced = new THREE.InstancedMesh(bileGeo, materials.get('bile_particle'), bileCount);
  bileInstanced.name = 'digestive_bile_particles';
  bileInstanced.userData.layerId = 'sistema_digestivo';
  bileInstanced.frustumCulled = false;
  root.add(bileInstanced);

  return {
    group: root,
    organGroups,
    stomachMesh: stomachGroup,
    bolusInstanced,
    bileInstanced,
    bolusPath,
    bilePath,
    disposables,
  };
}
