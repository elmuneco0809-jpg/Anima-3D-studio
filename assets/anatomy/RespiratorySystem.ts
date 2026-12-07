/**
 * RespiratorySystem.ts
 * Educational 3D human respiratory system: nasal cavity, pharynx/larynx, trachea
 * with cartilage rings, bronchi/bronchioles, left & right lungs, animated diaphragm,
 * PLUS a dedicated magnified Alveoli showcase with O2/CO2 gas exchange particles.
 */

import * as THREE from 'three';
import type { AnatomyMaterialBank } from './AnatomyMaterials';

export interface RespiratorySystemBuild {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group[]>;
  leftLung: THREE.Group;
  rightLung: THREE.Group;
  diaphragm: THREE.Group;
  magnifiedAlveoliGroup: THREE.Group;
  o2Instanced: THREE.InstancedMesh;
  co2Instanced: THREE.InstancedMesh;
  disposables: THREE.BufferGeometry[];
}

export function buildRespiratorySystem(
  materials: AnatomyMaterialBank,
  gasParticleCount = 24,
): RespiratorySystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};

  const root = new THREE.Group();
  root.name = 'system_respiratory';

  function register(organId: string): THREE.Group {
    const g = new THREE.Group();
    g.name = `organ_${organId}`;
    g.userData.organId = organId;
    g.userData.layerId = 'sistema_respiratorio';
    root.add(g);
    organGroups[organId] = [g];
    return g;
  }

  function tag(g: THREE.Object3D, organId: string) {
    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.organId = organId;
        c.userData.layerId = 'sistema_respiratorio';
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  }

  // ---------------- NASAL CAVITY ----------------
  const nasalGroup = register('cavidad_nasal');
  const nasalGeo = new THREE.SphereGeometry(0.022, 10, 8);
  disposables.push(nasalGeo);
  const nasal = new THREE.Mesh(nasalGeo, materials.get('bronchi'));
  nasal.scale.set(0.85, 0.72, 1.45);
  nasal.position.set(0, 1.595, 0.068);
  nasalGroup.add(nasal);
  tag(nasalGroup, 'cavidad_nasal');

  // ---------------- PHARYNX & LARYNX ----------------
  const larynxGroup = register('laringe');
  const larGeo = new THREE.CylinderGeometry(0.015, 0.0135, 0.068, 10);
  disposables.push(larGeo);
  const larynx = new THREE.Mesh(larGeo, materials.get('trachea_cartilage'));
  larynx.position.set(0, 1.475, 0.032);
  larynxGroup.add(larynx);
  tag(larynxGroup, 'laringe');

  // ---------------- TRACHEA WITH CARTILAGE RINGS ----------------
  const tracheaGroup = register('traquea');
  const trachGeo = new THREE.CylinderGeometry(0.0125, 0.0125, 0.115, 10);
  disposables.push(trachGeo);
  const trachMesh = new THREE.Mesh(trachGeo, materials.get('bronchi'));
  trachMesh.position.set(0, 1.385, 0.024);
  tracheaGroup.add(trachMesh);

  const ringGeo = new THREE.TorusGeometry(0.0135, 0.0024, 6, 12);
  disposables.push(ringGeo);
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(ringGeo, materials.get('trachea_cartilage'));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 1.335 + i * 0.014, 0.024);
    tracheaGroup.add(ring);
  }
  tag(tracheaGroup, 'traquea');

  // ---------------- BRONCHI & BRONCHIOLES ----------------
  const bronchiGroup = register('bronquios');
  for (const side of [-1, 1]) {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.33, 0.024),
      new THREE.Vector3(side * 0.042, 1.305, 0.02),
      new THREE.Vector3(side * 0.078, 1.28, 0.014),
    ]);
    const mainGeo = new THREE.TubeGeometry(mainCurve, 10, 0.0085, 8, false);
    disposables.push(mainGeo);
    bronchiGroup.add(new THREE.Mesh(mainGeo, materials.get('bronchi')));

    // Secondary bronchioles
    const subTargets: [number, number, number][] = [
      [side * 0.095, 1.335, 0.012],
      [side * 0.102, 1.255, 0.02],
      [side * 0.075, 1.23, 0.005],
    ];
    for (const [tx, ty, tz] of subTargets) {
      const subCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.062, 1.292, 0.016),
        new THREE.Vector3(tx, ty, tz),
      ]);
      const subGeo = new THREE.TubeGeometry(subCurve, 6, 0.0042, 6, false);
      disposables.push(subGeo);
      bronchiGroup.add(new THREE.Mesh(subGeo, materials.get('trachea_cartilage')));
    }
  }
  tag(bronchiGroup, 'bronquios');

  // ---------------- LUNGS (LEFT & RIGHT) ----------------
  const lungsGroup = register('pulmones');
  const lungGeo = new THREE.SphereGeometry(0.068, 16, 14);
  disposables.push(lungGeo);

  const leftLung = new THREE.Group();
  leftLung.position.set(0.076, 1.295, 0.016);
  const leftMesh = new THREE.Mesh(lungGeo, materials.get('lung'));
  leftMesh.scale.set(0.84, 1.56, 1.02);
  leftLung.add(leftMesh);
  lungsGroup.add(leftLung);

  const rightLung = new THREE.Group();
  rightLung.position.set(-0.078, 1.298, 0.016);
  const rightMesh = new THREE.Mesh(lungGeo, materials.get('lung'));
  rightMesh.scale.set(0.92, 1.62, 1.06);
  rightLung.add(rightMesh);
  lungsGroup.add(rightLung);
  tag(lungsGroup, 'pulmones');

  // ---------------- DIAPHRAGM ----------------
  const diaphragm = register('diafragma');
  diaphragm.position.set(0, 1.192, 0.018);
  const diaGeo = new THREE.SphereGeometry(0.118, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45);
  disposables.push(diaGeo);
  const diaMesh = new THREE.Mesh(diaGeo, materials.get('diaphragm'));
  diaMesh.scale.set(1.06, 0.44, 0.78);
  diaphragm.add(diaMesh);
  tag(diaphragm, 'diafragma');

  // ---------------- MAGNIFIED ALVEOLI MODEL (FOR VISTA AMPLIADA) ----------------
  const magnifiedAlveoliGroup = new THREE.Group();
  magnifiedAlveoliGroup.name = 'magnified_alveoli';
  magnifiedAlveoliGroup.visible = false;

  // Terminal bronchiole stem
  const stemGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.72, 14);
  disposables.push(stemGeo);
  const stem = new THREE.Mesh(stemGeo, materials.get('bronchi'));
  stem.position.set(0, 0.56, 0);
  magnifiedAlveoliGroup.add(stem);

  // Cluster of alveolar sacs
  const sacGeo = new THREE.SphereGeometry(0.17, 16, 14);
  disposables.push(sacGeo);
  const sacCoords: [number, number, number, number][] = [
    [0, 0.08, 0, 1.15],
    [-0.24, 0.14, 0.12, 0.96],
    [0.24, 0.12, 0.14, 0.98],
    [-0.22, -0.14, 0.18, 1.02],
    [0.22, -0.12, 0.16, 0.94],
    [0, -0.24, 0.12, 1.04],
    [-0.18, 0.04, -0.2, 0.95],
    [0.2, 0.02, -0.18, 0.96],
    [0, -0.12, -0.22, 1.0],
    [-0.34, -0.02, -0.02, 0.88],
    [0.34, -0.02, -0.04, 0.9],
  ];
  for (const [x, y, z, s] of sacCoords) {
    const sac = new THREE.Mesh(sacGeo, materials.get('alveoli_wall'));
    sac.position.set(x, y, z);
    sac.scale.setScalar(s);
    magnifiedAlveoliGroup.add(sac);
  }

  // Capillary net wrapping the alveoli (arterial red + venous blue educational convention)
  const capCurves: { pts: [number, number, number][]; mat: THREE.Material }[] = [
    {
      pts: [
        [-0.48, 0.36, 0.2],
        [-0.26, 0.16, 0.34],
        [0.02, -0.04, 0.36],
        [0.28, -0.18, 0.32],
        [0.48, -0.34, 0.16],
      ],
      mat: materials.get('artery'),
    },
    {
      pts: [
        [0.48, 0.34, 0.16],
        [0.26, 0.16, 0.32],
        [0.0, 0.02, 0.34],
        [-0.26, -0.16, 0.34],
        [-0.48, -0.34, 0.18],
      ],
      mat: materials.get('vein'),
    },
  ];
  for (const c of capCurves) {
    const curve = new THREE.CatmullRomCurve3(c.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geo = new THREE.TubeGeometry(curve, 24, 0.032, 8, false);
    disposables.push(geo);
    magnifiedAlveoliGroup.add(new THREE.Mesh(geo, c.mat));
  }

  // O2 (red) & CO2 (blue) instanced exchange particles
  const pCount = Math.max(10, Math.min(36, gasParticleCount));
  const gasGeo = new THREE.SphereGeometry(0.034, 8, 6);
  disposables.push(gasGeo);

  const o2Instanced = new THREE.InstancedMesh(gasGeo, materials.get('oxygen_particle'), pCount);
  o2Instanced.name = 'alveoli_o2_particles';
  o2Instanced.frustumCulled = false;
  magnifiedAlveoliGroup.add(o2Instanced);

  const co2Instanced = new THREE.InstancedMesh(gasGeo, materials.get('co2_particle'), pCount);
  co2Instanced.name = 'alveoli_co2_particles';
  co2Instanced.frustumCulled = false;
  magnifiedAlveoliGroup.add(co2Instanced);

  return {
    group: root,
    organGroups,
    leftLung,
    rightLung,
    diaphragm,
    magnifiedAlveoliGroup,
    o2Instanced,
    co2Instanced,
    disposables,
  };
}
