/**
 * CirculatorySystem.ts
 * Educational 3D human circulatory system: four-chamber heart (atria, ventricles, valves),
 * aorta, superior/inferior vena cava, pulmonary arteries/veins, major systemic vessels,
 * and instanced oxygenated (red) / deoxygenated (educational blue) blood flow paths.
 */

import * as THREE from 'three';
import type { AnatomyMaterialBank } from './AnatomyMaterials';

export interface CirculatorySystemBuild {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group[]>;
  heartGroup: THREE.Group;
  atriaGroup: THREE.Group;
  ventriclesGroup: THREE.Group;
  arterialParticles: THREE.InstancedMesh;
  venousParticles: THREE.InstancedMesh;
  arterialPaths: THREE.CatmullRomCurve3[];
  venousPaths: THREE.CatmullRomCurve3[];
  disposables: THREE.BufferGeometry[];
}

export function buildCirculatorySystem(
  materials: AnatomyMaterialBank,
  particleCount = 32,
): CirculatorySystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};

  const root = new THREE.Group();
  root.name = 'system_circulatory';

  function register(organId: string): THREE.Group {
    const g = new THREE.Group();
    g.name = `organ_${organId}`;
    g.userData.organId = organId;
    g.userData.layerId = 'sistema_circulatorio';
    root.add(g);
    organGroups[organId] = [g];
    return g;
  }

  function tag(g: THREE.Object3D, organId: string) {
    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.organId = organId;
        c.userData.layerId = 'sistema_circulatorio';
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  }

  const arteryMat = materials.get('artery');
  const veinMat = materials.get('vein');
  const heartMat = materials.get('heart_muscle');
  const valveMat = materials.get('valve');

  // ---------------- HEART (4 CHAMBERS + VALVES) ----------------
  const heartGroup = register('corazon');
  heartGroup.position.set(0.022, 1.272, 0.044);

  const atriaGroup = new THREE.Group();
  atriaGroup.name = 'heart_atria';
  heartGroup.add(atriaGroup);

  const atriumGeo = new THREE.SphereGeometry(0.022, 12, 10);
  disposables.push(atriumGeo);
  const rightAtrium = new THREE.Mesh(atriumGeo, veinMat);
  rightAtrium.scale.set(0.95, 0.9, 0.95);
  rightAtrium.position.set(-0.02, 0.024, 0.002);
  atriaGroup.add(rightAtrium);

  const leftAtrium = new THREE.Mesh(atriumGeo, heartMat);
  leftAtrium.scale.set(0.96, 0.9, 0.95);
  leftAtrium.position.set(0.018, 0.026, -0.004);
  atriaGroup.add(leftAtrium);

  const ventriclesGroup = new THREE.Group();
  ventriclesGroup.name = 'heart_ventricles';
  heartGroup.add(ventriclesGroup);

  const ventGeo = new THREE.SphereGeometry(0.036, 18, 14);
  const posAttr = ventGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < 0) {
      const taper = Math.max(0.32, 1 + (y / 0.036) * 0.58);
      posAttr.setX(i, posAttr.getX(i) * taper);
      posAttr.setZ(i, posAttr.getZ(i) * taper);
    }
  }
  ventGeo.computeVertexNormals();
  disposables.push(ventGeo);

  const leftVentricle = new THREE.Mesh(ventGeo, heartMat);
  leftVentricle.scale.set(0.92, 1.28, 0.88);
  leftVentricle.rotation.set(0.14, 0, 0.34);
  leftVentricle.position.set(0.011, -0.014, 0.004);
  ventriclesGroup.add(leftVentricle);

  const rightVentricle = new THREE.Mesh(ventGeo, heartMat);
  rightVentricle.scale.set(0.82, 1.12, 0.82);
  rightVentricle.rotation.set(0.12, 0, 0.22);
  rightVentricle.position.set(-0.012, -0.01, 0.012);
  ventriclesGroup.add(rightVentricle);

  // Valve rings (educational visible indicators at the AV plane)
  const valveGeo = new THREE.TorusGeometry(0.009, 0.0026, 6, 12);
  disposables.push(valveGeo);
  const mitralValve = new THREE.Mesh(valveGeo, valveMat);
  mitralValve.rotation.x = Math.PI / 2;
  mitralValve.position.set(0.014, 0.008, 0.002);
  heartGroup.add(mitralValve);

  const tricuspidValve = new THREE.Mesh(valveGeo, valveMat);
  tricuspidValve.rotation.x = Math.PI / 2;
  tricuspidValve.position.set(-0.015, 0.008, 0.006);
  heartGroup.add(tricuspidValve);
  tag(heartGroup, 'corazon');

  // ---------------- AORTA ----------------
  const aortaGroup = register('aorta');
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 1.298, 0.042),
    new THREE.Vector3(0.012, 1.348, 0.032),
    new THREE.Vector3(0.028, 1.352, 0.008),
    new THREE.Vector3(0.016, 1.26, -0.008),
    new THREE.Vector3(0.01, 1.11, -0.004),
    new THREE.Vector3(0.008, 0.97, 0.002),
  ]);
  const aortaGeo = new THREE.TubeGeometry(aortaCurve, 28, 0.0115, 10, false);
  disposables.push(aortaGeo);
  aortaGroup.add(new THREE.Mesh(aortaGeo, arteryMat));
  tag(aortaGroup, 'aorta');

  // ---------------- VENAE CAVAE ----------------
  const cavaGroup = register('venas_cavas');
  const supCavaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.018, 1.44, 0.022),
    new THREE.Vector3(-0.016, 1.35, 0.03),
    new THREE.Vector3(-0.002, 1.296, 0.042),
  ]);
  const infCavaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.014, 0.96, 0.0),
    new THREE.Vector3(-0.016, 1.12, 0.004),
    new THREE.Vector3(-0.006, 1.26, 0.03),
    new THREE.Vector3(0.0, 1.292, 0.042),
  ]);
  const supCavaGeo = new THREE.TubeGeometry(supCavaCurve, 14, 0.0095, 8, false);
  const infCavaGeo = new THREE.TubeGeometry(infCavaCurve, 18, 0.0105, 8, false);
  disposables.push(supCavaGeo, infCavaGeo);
  cavaGroup.add(new THREE.Mesh(supCavaGeo, veinMat));
  cavaGroup.add(new THREE.Mesh(infCavaGeo, veinMat));
  tag(cavaGroup, 'venas_cavas');

  // ---------------- PULMONARY ARTERIES & VEINS ----------------
  const pulmGroup = register('vasos_pulmonares');
  const pulmArtLeft = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.008, 1.288, 0.056),
    new THREE.Vector3(0.026, 1.318, 0.045),
    new THREE.Vector3(0.072, 1.305, 0.022),
  ]);
  const pulmArtRight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.008, 1.288, 0.056),
    new THREE.Vector3(-0.025, 1.315, 0.038),
    new THREE.Vector3(-0.072, 1.305, 0.022),
  ]);
  const pulmVeinLeft = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.074, 1.285, 0.026),
    new THREE.Vector3(0.048, 1.29, 0.036),
    new THREE.Vector3(0.036, 1.296, 0.04),
  ]);
  const pulmVeinRight = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.074, 1.285, 0.026),
    new THREE.Vector3(-0.02, 1.288, 0.032),
    new THREE.Vector3(0.032, 1.294, 0.038),
  ]);
  for (const [curve, mat] of [
    [pulmArtLeft, veinMat], // Pulmonary arteries carry deoxygenated blood to lungs
    [pulmArtRight, veinMat],
    [pulmVeinLeft, arteryMat], // Pulmonary veins return oxygenated blood to left atrium
    [pulmVeinRight, arteryMat],
  ] as const) {
    const g = new THREE.TubeGeometry(curve, 12, 0.0068, 8, false);
    disposables.push(g);
    pulmGroup.add(new THREE.Mesh(g, mat));
  }
  tag(pulmGroup, 'vasos_pulmonares');

  // ---------------- MAJOR SYSTEMIC VESSELS (CAROTID, SUBCLAVIAN, FEMORAL) ----------------
  const vesselsGroup = register('vasos_principales');
  const arterialPaths: THREE.CatmullRomCurve3[] = [aortaCurve, pulmVeinLeft, pulmVeinRight];
  const venousPaths: THREE.CatmullRomCurve3[] = [supCavaCurve, infCavaCurve, pulmArtLeft, pulmArtRight];

  for (const side of [-1, 1]) {
    // Carotid & Jugular
    const carotid = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.015, 1.352, 0.022),
      new THREE.Vector3(side * 0.026, 1.47, 0.022),
      new THREE.Vector3(side * 0.03, 1.6, 0.016),
    ]);
    const jugular = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.038, 1.6, 0.014),
      new THREE.Vector3(side * 0.034, 1.46, 0.022),
      new THREE.Vector3(-0.014, 1.355, 0.03),
    ]);
    // Subclavian / Brachial
    const brachialArt = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, 1.35, 0.022),
      new THREE.Vector3(side * 0.14, 1.375, 0.024),
      new THREE.Vector3(side * 0.21, 1.24, 0.016),
      new THREE.Vector3(side * 0.228, 0.99, 0.016),
    ]);
    const brachialVein = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.236, 0.99, 0.01),
      new THREE.Vector3(side * 0.218, 1.24, 0.01),
      new THREE.Vector3(side * 0.14, 1.365, 0.018),
      new THREE.Vector3(-0.014, 1.345, 0.028),
    ]);
    // Iliac / Femoral
    const femArt = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.008, 0.97, 0.002),
      new THREE.Vector3(side * 0.088, 0.87, 0.022),
      new THREE.Vector3(side * 0.092, 0.56, 0.016),
      new THREE.Vector3(side * 0.094, 0.18, 0.012),
    ]);
    const femVein = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.104, 0.18, 0.006),
      new THREE.Vector3(side * 0.104, 0.56, 0.01),
      new THREE.Vector3(side * 0.096, 0.87, 0.014),
      new THREE.Vector3(-0.014, 0.96, 0.0),
    ]);

    arterialPaths.push(carotid, brachialArt, femArt);
    venousPaths.push(jugular, brachialVein, femVein);

    for (const [curve, mat, radius] of [
      [carotid, arteryMat, 0.0046],
      [jugular, veinMat, 0.0048],
      [brachialArt, arteryMat, 0.0044],
      [brachialVein, veinMat, 0.0046],
      [femArt, arteryMat, 0.0056],
      [femVein, veinMat, 0.0058],
    ] as const) {
      const geo = new THREE.TubeGeometry(curve, 14, radius, 6, false);
      disposables.push(geo);
      vesselsGroup.add(new THREE.Mesh(geo, mat));
    }
  }
  tag(vesselsGroup, 'vasos_principales');

  // ---------------- INSTANCED BLOOD FLOW PARTICLES ----------------
  const halfCount = Math.max(10, Math.min(48, Math.floor(particleCount)));
  const cellGeo = new THREE.SphereGeometry(0.0068, 7, 6);
  disposables.push(cellGeo);

  const arterialParticles = new THREE.InstancedMesh(
    cellGeo,
    materials.get('blood_oxygenated'),
    halfCount,
  );
  arterialParticles.name = 'circulatory_arterial_particles';
  arterialParticles.userData.layerId = 'sistema_circulatorio';
  arterialParticles.frustumCulled = false;
  root.add(arterialParticles);

  const venousParticles = new THREE.InstancedMesh(
    cellGeo,
    materials.get('blood_deoxygenated'),
    halfCount,
  );
  venousParticles.name = 'circulatory_venous_particles';
  venousParticles.userData.layerId = 'sistema_circulatorio';
  venousParticles.frustumCulled = false;
  root.add(venousParticles);

  return {
    group: root,
    organGroups,
    heartGroup,
    atriaGroup,
    ventriclesGroup,
    arterialParticles,
    venousParticles,
    arterialPaths,
    venousPaths,
    disposables,
  };
}
