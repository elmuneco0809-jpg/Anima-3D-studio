/**
 * UrinarySystem.ts
 * Educational 3D human urinary system: kidneys, ureters, bladder, urethra,
 * simplified urinary flow particles, PLUS a dedicated magnified Nephron showcase.
 */

import * as THREE from 'three';
import type { AnatomyMaterialBank } from './AnatomyMaterials';

export interface UrinarySystemBuild {
  group: THREE.Group;
  organGroups: Record<string, THREE.Group[]>;
  bladderMesh: THREE.Object3D;
  urineParticles: THREE.InstancedMesh;
  leftUreterPath: THREE.CatmullRomCurve3;
  rightUreterPath: THREE.CatmullRomCurve3;
  magnifiedNephronGroup: THREE.Group;
  nephronParticles: THREE.InstancedMesh;
  nephronPath: THREE.CatmullRomCurve3;
  disposables: THREE.BufferGeometry[];
}

export function buildUrinarySystem(
  materials: AnatomyMaterialBank,
  particleCount = 16,
): UrinarySystemBuild {
  const disposables: THREE.BufferGeometry[] = [];
  const organGroups: Record<string, THREE.Group[]> = {};

  const root = new THREE.Group();
  root.name = 'system_urinary';

  function register(organId: string): THREE.Group {
    const g = new THREE.Group();
    g.name = `organ_${organId}`;
    g.userData.organId = organId;
    g.userData.layerId = 'sistema_urinario';
    root.add(g);
    organGroups[organId] = [g];
    return g;
  }

  function tag(g: THREE.Object3D, organId: string) {
    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.userData.organId = organId;
        c.userData.layerId = 'sistema_urinario';
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
  }

  // ---------------- KIDNEYS ----------------
  const kidneysGroup = register('rinones');
  const kidneyGeo = new THREE.SphereGeometry(0.028, 14, 12);
  disposables.push(kidneyGeo);

  // Right kidney sits slightly lower than left kidney due to the liver
  const kidneySpecs: [number, number, number][] = [
    [-0.062, 1.064, -0.032],
    [0.062, 1.08, -0.032],
  ];
  for (const [kx, ky, kz] of kidneySpecs) {
    const kMesh = new THREE.Mesh(kidneyGeo, materials.get('kidney'));
    kMesh.scale.set(0.76, 1.42, 0.64);
    kMesh.position.set(kx, ky, kz);
    kMesh.rotation.z = kx < 0 ? 0.16 : -0.16;
    kidneysGroup.add(kMesh);
  }
  tag(kidneysGroup, 'rinones');

  // ---------------- URETERS ----------------
  const uretersGroup = register('ureteres');
  const rightUreterPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.048, 1.058, -0.028),
    new THREE.Vector3(-0.042, 0.985, -0.012),
    new THREE.Vector3(-0.022, 0.912, 0.028),
  ]);
  const leftUreterPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.048, 1.074, -0.028),
    new THREE.Vector3(0.042, 0.992, -0.012),
    new THREE.Vector3(0.022, 0.912, 0.028),
  ]);
  for (const path of [rightUreterPath, leftUreterPath]) {
    const geo = new THREE.TubeGeometry(path, 16, 0.0042, 6, false);
    disposables.push(geo);
    uretersGroup.add(new THREE.Mesh(geo, materials.get('ureter')));
  }
  tag(uretersGroup, 'ureteres');

  // ---------------- BLADDER ----------------
  const bladderGroup = register('vejiga');
  bladderGroup.position.set(0, 0.892, 0.042);
  const bladderGeo = new THREE.SphereGeometry(0.032, 14, 12);
  disposables.push(bladderGeo);
  const bladderMesh = new THREE.Mesh(bladderGeo, materials.get('bladder'));
  bladderMesh.scale.set(1.06, 0.92, 0.95);
  bladderGroup.add(bladderMesh);
  tag(bladderGroup, 'vejiga');

  // ---------------- URETHRA ----------------
  const urethraGroup = register('uretra');
  const ureCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.865, 0.042),
    new THREE.Vector3(0, 0.835, 0.038),
  ]);
  const ureGeo = new THREE.TubeGeometry(ureCurve, 6, 0.0046, 6, false);
  disposables.push(ureGeo);
  urethraGroup.add(new THREE.Mesh(ureGeo, materials.get('ureter')));
  tag(urethraGroup, 'uretra');

  // ---------------- SIMPLIFIED URINARY FLOW PARTICLES ----------------
  const uGeo = new THREE.SphereGeometry(0.0056, 6, 6);
  disposables.push(uGeo);
  const uCount = Math.max(8, Math.min(28, particleCount));
  const urineParticles = new THREE.InstancedMesh(uGeo, materials.get('urine_particle'), uCount);
  urineParticles.name = 'urinary_flow_particles';
  urineParticles.userData.layerId = 'sistema_urinario';
  urineParticles.frustumCulled = false;
  root.add(urineParticles);

  // ---------------- MAGNIFIED NEPHRON MODEL (FOR VISTA AMPLIADA) ----------------
  const magnifiedNephronGroup = new THREE.Group();
  magnifiedNephronGroup.name = 'magnified_nephron';
  magnifiedNephronGroup.visible = false;

  // Glomerulus capillary tuft (red) inside Bowman's capsule (translucent cup)
  const glomGeo = new THREE.TorusKnotGeometry(0.14, 0.034, 42, 8, 2, 3);
  disposables.push(glomGeo);
  const glomerulus = new THREE.Mesh(glomGeo, materials.get('artery'));
  glomerulus.position.set(-0.62, 0.34, 0);
  magnifiedNephronGroup.add(glomerulus);

  const bowmanGeo = new THREE.SphereGeometry(0.24, 18, 14, 0, Math.PI * 1.45);
  disposables.push(bowmanGeo);
  const bowman = new THREE.Mesh(bowmanGeo, materials.get('alveoli_wall'));
  bowman.position.set(-0.62, 0.34, 0);
  bowman.rotation.y = -0.5;
  magnifiedNephronGroup.add(bowman);

  // Proximal tubule -> Loop of Henle -> Distal tubule -> Collecting duct
  const nephronPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.42, 0.34, 0),
    new THREE.Vector3(-0.2, 0.44, 0.08),
    new THREE.Vector3(-0.08, 0.24, -0.06),
    new THREE.Vector3(-0.1, -0.18, 0),
    new THREE.Vector3(-0.02, -0.58, 0),   // Bottom of Loop of Henle
    new THREE.Vector3(0.14, -0.16, 0),
    new THREE.Vector3(0.22, 0.32, 0.08),
    new THREE.Vector3(0.42, 0.42, -0.05),
    new THREE.Vector3(0.64, 0.28, 0),     // Collecting duct entry
    new THREE.Vector3(0.66, -0.56, 0),    // Collecting duct bottom
  ]);
  const tubuleGeo = new THREE.TubeGeometry(nephronPath, 56, 0.044, 10, false);
  disposables.push(tubuleGeo);
  magnifiedNephronGroup.add(new THREE.Mesh(tubuleGeo, materials.get('nephron_tubule')));

  // Collecting duct vertical main trunk
  const ductGeo = new THREE.CylinderGeometry(0.068, 0.072, 1.15, 12);
  disposables.push(ductGeo);
  const duct = new THREE.Mesh(ductGeo, materials.get('ureter'));
  duct.position.set(0.66, -0.06, 0);
  magnifiedNephronGroup.add(duct);

  // Filtrate droplets flowing through the nephron
  const filtGeo = new THREE.SphereGeometry(0.052, 8, 6);
  disposables.push(filtGeo);
  const nephronParticles = new THREE.InstancedMesh(filtGeo, materials.get('urine_particle'), 14);
  nephronParticles.name = 'magnified_nephron_particles';
  nephronParticles.frustumCulled = false;
  magnifiedNephronGroup.add(nephronParticles);

  return {
    group: root,
    organGroups,
    bladderMesh: bladderGroup,
    urineParticles,
    leftUreterPath,
    rightUreterPath,
    magnifiedNephronGroup,
    nephronParticles,
    nephronPath,
    disposables,
  };
}
