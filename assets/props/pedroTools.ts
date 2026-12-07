import * as THREE from 'three';
import type { StandalonePropHandle } from './desk';

/**
 * Standalone technician tool pouch & tools extracted directly from Pedro's left-hip kit
 * in src/character/PedroCharacter.ts (stitched leather pouch, pliers with orange grips,
 * yellow screwdriver, red wire cutter, dark handle, and steel crimper).
 * Oriented upright with a flat resting bottom at y = 0 so it sits cleanly on tables or floors.
 */
export function createPedroToolsProp(): StandalonePropHandle {
  const group = new THREE.Group();
  group.name = 'Prop_HerramientasPedro';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const pouchLeather = trackMat(
    new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.78, metalness: 0.04 })
  );
  const beltLeather = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.72, metalness: 0.06 })
  );
  const cavityDark = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b1a1d', roughness: 0.9, metalness: 0.02 })
  );
  const metalBuckle = trackMat(
    new THREE.MeshStandardMaterial({ color: '#c4cad2', roughness: 0.3, metalness: 0.85 })
  );
  const toolSteel = trackMat(
    new THREE.MeshStandardMaterial({ color: '#a8b1bc', roughness: 0.34, metalness: 0.82 })
  );
  const toolGripOrange = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e66a1f', roughness: 0.52, metalness: 0.04 })
  );
  const toolGripYellow = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e4b728', roughness: 0.48, metalness: 0.04 })
  );
  const toolGripRed = trackMat(
    new THREE.MeshStandardMaterial({ color: '#c93a32', roughness: 0.5, metalness: 0.04 })
  );
  const toolGripDark = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.62, metalness: 0.06 })
  );

  // Inner kit scaled gently (1.35×) so the upright pouch reads cleanly on a table next to 1.75 m Pedro
  const kit = new THREE.Group();
  kit.scale.setScalar(1.35);
  // Shift up so the bottom of the pouch rests cleanly at y = 0
  kit.position.set(0, 0.088 * 1.35, 0);

  // Flat leather resting pad underneath for stable tabletop support
  const basePadGeo = trackGeo(new THREE.BoxGeometry(0.082, 0.012, 0.112));
  const basePad = new THREE.Mesh(basePadGeo, beltLeather);
  basePad.position.set(0.005, -0.078, 0);
  basePad.castShadow = true;
  basePad.receiveShadow = true;
  kit.add(basePad);

  // Stitched Leather Tool Pouch body (exact PedroCharacter.ts contour)
  const pouchShape = new THREE.Shape();
  pouchShape.moveTo(-0.046, 0.048);
  pouchShape.lineTo(0.046, 0.048);
  pouchShape.lineTo(0.043, -0.052);
  pouchShape.bezierCurveTo(0.038, -0.072, -0.038, -0.072, -0.043, -0.052);
  pouchShape.closePath();

  const pouchBodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(pouchShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
      curveSegments: 12,
    })
  );
  pouchBodyGeo.rotateY(Math.PI / 2);
  pouchBodyGeo.translate(-0.016, 0, 0);
  const pouchBody = new THREE.Mesh(pouchBodyGeo, pouchLeather);
  pouchBody.castShadow = true;
  pouchBody.receiveShadow = true;
  kit.add(pouchBody);

  const hangerGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.068, 0.076));
  const hangerMesh = new THREE.Mesh(hangerGeo, beltLeather);
  hangerMesh.position.set(-0.014, 0.064, 0);
  hangerMesh.castShadow = true;
  kit.add(hangerMesh);

  const cavityGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.014, 0.082));
  const cavityMesh = new THREE.Mesh(cavityGeo, cavityDark);
  cavityMesh.position.set(0.007, 0.048, 0);
  kit.add(cavityMesh);

  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.0045, 10, 8));
  for (const rz of [-0.036, 0.036]) {
    const rivet = new THREE.Mesh(rivetGeo, metalBuckle);
    rivet.position.set(0.033, 0.038, rz);
    kit.add(rivet);
  }

  // Pliers (orange grips + steel jaws)
  const pliersGroup = new THREE.Group();
  pliersGroup.position.set(0.008, 0.056, 0.024);
  pliersGroup.rotation.z = -0.09;
  const jawGeo = trackGeo(new THREE.CapsuleGeometry(0.0075, 0.032, 6, 10));
  const jaw1 = new THREE.Mesh(jawGeo, toolSteel);
  jaw1.position.set(0, 0.038, -0.007);
  jaw1.rotation.x = 0.16;
  const jaw2 = new THREE.Mesh(jawGeo, toolSteel);
  jaw2.position.set(0, 0.038, 0.007);
  jaw2.rotation.x = -0.16;
  const gripGeo = trackGeo(new THREE.CapsuleGeometry(0.0075, 0.032, 6, 10));
  const grip1 = new THREE.Mesh(gripGeo, toolGripOrange);
  grip1.position.set(0, 0.002, -0.006);
  const grip2 = new THREE.Mesh(gripGeo, toolGripOrange);
  grip2.position.set(0, 0.002, 0.006);
  pliersGroup.add(jaw1, jaw2, grip1, grip2);
  kit.add(pliersGroup);

  // Yellow Screwdriver
  const screwGroup = new THREE.Group();
  screwGroup.position.set(0.018, 0.052, 0.0);
  screwGroup.rotation.z = -0.14;
  const yellowHandleGeo = trackGeo(new THREE.CapsuleGeometry(0.0105, 0.038, 6, 12));
  const yellowHandle = new THREE.Mesh(yellowHandleGeo, toolGripYellow);
  yellowHandle.position.set(0, 0.022, 0);
  const shaftRodGeo = trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.044, 8));
  const shaftRod = new THREE.Mesh(shaftRodGeo, toolSteel);
  shaftRod.position.set(0, 0.052, 0);
  screwGroup.add(yellowHandle, shaftRod);
  kit.add(screwGroup);

  // Red Wire Cutter
  const cutterGroup = new THREE.Group();
  cutterGroup.position.set(0.012, 0.052, -0.024);
  cutterGroup.rotation.z = -0.16;
  cutterGroup.rotation.x = -0.08;
  const redHandleGeo = trackGeo(new THREE.CapsuleGeometry(0.0095, 0.044, 6, 12));
  const redHandle = new THREE.Mesh(redHandleGeo, toolGripRed);
  redHandle.position.set(0, 0.02, 0);
  const darkGripGeo = trackGeo(new THREE.CapsuleGeometry(0.008, 0.046, 6, 10));
  const darkGrip = new THREE.Mesh(darkGripGeo, toolGripDark);
  darkGrip.position.set(-0.012, 0.036, 0.008);
  cutterGroup.add(redHandle, darkGrip);
  kit.add(cutterGroup);

  // Steel RJ45 Crimper
  const crimperGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.072, 0.022));
  const crimper = new THREE.Mesh(crimperGeo, toolSteel);
  crimper.position.set(-0.006, 0.082, -0.008);
  crimper.rotation.z = -0.05;
  kit.add(crimper);

  // Face pouch front toward +Z
  kit.rotation.y = -Math.PI / 2;
  group.add(kit);

  return {
    group,
    dimensions: { width: 0.16, depth: 0.12, height: 0.25 },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
