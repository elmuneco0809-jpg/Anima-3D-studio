import * as THREE from 'three';
import { getCivilizationTextures } from '../civilizationTextures';
import type { LegionCampCameraId } from '../civilizationTypes';

export const LEGION_CAMP_CAMERAS: readonly {
  id: LegionCampCameraId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}[] = [
  { id: 'general', label: 'Vista general', shortLabel: 'General', position: [14.5, 8.2, 16.5], target: [0, 1.4, 0], fov: 44 },
  { id: 'principia', label: 'Principia / Mando', shortLabel: 'Principia', position: [3.8, 3.4, 5.2], target: [0, 1.6, -5.2], fov: 42 },
  { id: 'empalizada', label: 'Empalizada y puerta', shortLabel: 'Empalizada', position: [-6.4, 4.2, 13.8], target: [0, 1.8, 8.2], fov: 44 },
  { id: 'formacion', label: 'Explanada central', shortLabel: 'Formación', position: [0.4, 4.8, 10.6], target: [0, 1.0, 0.2], fov: 44 },
  { id: 'fogata', label: 'Fogatas y tiendas', shortLabel: 'Fogatas', position: [7.6, 2.8, 6.2], target: [4.2, 0.9, 1.8], fov: 40 },
];

export interface LegionCampHandle {
  group: THREE.Group;
  update: (timeSec: number) => void;
  dispose: () => void;
}

/**
 * Military Castra (Legion Camp) Scenario:
 * Timber palisade vallum, watchtowers, Principia command pavilion, contubernium tents,
 * weapon/supply crates, flickering campfires, and wide flat central parade ground for formations.
 */
export function createLegionCampScene(castShadow = true): LegionCampHandle {
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = 'LegionCampStage';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const grassMat = tMat(new THREE.MeshStandardMaterial({ color: '#6b7d4b', roughness: 0.94, metalness: 0.02 }));
  const earthMat = tMat(new THREE.MeshStandardMaterial({ color: '#9c8363', roughness: 0.92, metalness: 0.02 }));
  const woodMat = tMat(new THREE.MeshStandardMaterial({ color: '#7a5230', map: tex.woodPlank, roughness: 0.78, metalness: 0.04 }));
  const canvasMat = tMat(new THREE.MeshStandardMaterial({ color: '#dfd1b6', roughness: 0.85, metalness: 0.02 }));
  const tentRedMat = tMat(new THREE.MeshStandardMaterial({ color: '#932626', roughness: 0.82, metalness: 0.03 }));
  const bronzeMat = tMat(new THREE.MeshStandardMaterial({ color: '#d09f3e', roughness: 0.34, metalness: 0.76 }));
  const stoneMat = tMat(new THREE.MeshStandardMaterial({ color: '#8f887d', map: tex.cobblestone, roughness: 0.88, metalness: 0.03 }));
  const flameMat = tMat(new THREE.MeshStandardMaterial({ color: '#ff8a24', emissive: '#ff5200', emissiveIntensity: 1.5, roughness: 0.4 }));

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rot?: [number, number, number]
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Grassy plain + flat packed-earth Via Principalis parade square
  const terrain = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(28, 28, 0.22, 32)), grassMat);
  terrain.position.set(0, -0.13, 0);
  terrain.receiveShadow = true;
  group.add(terrain);

  const paradeGround = new THREE.Mesh(tGeo(new THREE.BoxGeometry(16.5, 0.04, 16.5)), earthMat);
  paradeGround.position.set(0, 0.01, 0);
  paradeGround.receiveShadow = true;
  group.add(paradeGround);

  // Timber Palisade Perimeter (open south Praetorian gate at z=+8.6)
  const buildPalisadeRun = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const count = Math.max(2, Math.floor(len / 0.48));
    const yaw = Math.atan2(dx, dz);
    const runGroup = new THREE.Group();
    runGroup.position.set(x1, 0, z1);
    runGroup.rotation.y = yaw;
    addBox(runGroup, 0.72, 0.48, len, 0, 0.24, len * 0.5, earthMat);
    addBox(runGroup, 0.16, 0.14, len, 0, 1.55, len * 0.5, woodMat);
    for (let i = 0; i <= count; i++) {
      const p = (i / count) * len;
      const stake = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 0.11, 2.25, 6)), woodMat);
      stake.position.set(0, 1.15, p);
      stake.castShadow = castShadow;
      runGroup.add(stake);
    }
    group.add(runGroup);
  };

  buildPalisadeRun(-9.2, -9.2, 9.2, -9.2);
  buildPalisadeRun(-9.2, -9.2, -9.2, 9.2);
  buildPalisadeRun(9.2, -9.2, 9.2, 9.2);
  buildPalisadeRun(-9.2, 9.2, -2.4, 9.2);
  buildPalisadeRun(2.4, 9.2, 9.2, 9.2);

  // Twin Praetorian Gatehouse Watchtowers
  for (const gx of [-2.4, 2.4]) {
    for (const px of [-0.6, 0.6]) {
      for (const pz of [-0.6, 0.6]) {
        addBox(group, 0.18, 3.6, 0.18, gx + px, 1.8, 9.2 + pz, woodMat);
      }
    }
    addBox(group, 1.65, 0.18, 1.65, gx, 2.8, 9.2, woodMat);
    addBox(group, 1.72, 0.65, 1.72, gx, 3.22, 9.2, woodMat);
  }
  addBox(group, 4.2, 0.65, 1.1, 0, 2.95, 9.2, woodMat);

  // Principia Headquarters Pavilion (North at z = -6.4)
  const principia = new THREE.Group();
  principia.position.set(0, 0, -6.4);
  group.add(principia);
  addBox(principia, 5.4, 0.34, 3.6, 0, 0.17, 0, stoneMat);
  for (const px of [-2.3, 0, 2.3]) {
    addBox(principia, 0.18, 2.55, 0.18, px, 1.5, 1.45, woodMat);
    addBox(principia, 0.18, 2.55, 0.18, px, 1.5, -1.45, woodMat);
  }
  addBox(principia, 5.8, 0.35, 3.8, 0, 2.9, 0, tentRedMat);
  addBox(principia, 4.4, 0.48, 0.9, 0, 0.58, 1.15, woodMat);
  // Legion Aquila Standard
  const aquilaPole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8)), bronzeMat);
  aquilaPole.position.set(-1.8, 1.6, 2.1);
  principia.add(aquilaPole);
  addBox(principia, 0.55, 0.95, 0.05, -1.8, 2.4, 2.1, tentRedMat);

  // Legionary Tents along East & West Flanks (leaving center [-4.5..4.5, -3.5..5.5] wide open!)
  const buildTent = (x: number, z: number, yaw: number, officer = false) => {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    tg.rotation.y = yaw;
    const roof = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 1.45, 1.75, 4)), officer ? tentRedMat : canvasMat);
    roof.position.set(0, 0.9, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.1, 1, 1.35);
    roof.castShadow = castShadow;
    tg.add(roof);
    addBox(tg, 0.08, 1.7, 0.08, 0, 0.85, 1.15, woodMat);
    group.add(tg);
  };

  buildTent(-6.4, -3.2, Math.PI / 2, true);
  buildTent(-6.4, 0.6, Math.PI / 2);
  buildTent(-6.4, 4.4, Math.PI / 2);
  buildTent(6.4, -3.2, -Math.PI / 2, true);
  buildTent(6.4, 0.6, -Math.PI / 2);
  buildTent(6.4, 4.4, -Math.PI / 2);

  // Supply crates & shield racks near tents
  addBox(group, 0.85, 0.62, 0.65, -4.7, 0.31, -4.4, woodMat);
  addBox(group, 0.68, 0.54, 0.58, -5.5, 0.27, -4.2, woodMat);

  // Twin animated campfires
  const flames: THREE.Mesh[] = [];
  const fireLights: THREE.PointLight[] = [];
  for (const [fx, fz] of [
    [4.2, 2.2],
    [-4.2, 2.2],
  ]) {
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const stone = new THREE.Mesh(tGeo(new THREE.DodecahedronGeometry(0.16, 0)), stoneMat);
      stone.position.set(fx + Math.cos(a) * 0.42, 0.1, fz + Math.sin(a) * 0.42);
      group.add(stone);
    }
    const flame = new THREE.Mesh(tGeo(new THREE.ConeGeometry(0.24, 0.65, 6)), flameMat);
    flame.position.set(fx, 0.36, fz);
    group.add(flame);
    flames.push(flame);

    const light = new THREE.PointLight('#ff9238', 1.2, 6.5, 1.6);
    light.position.set(fx, 0.8, fz);
    group.add(light);
    fireLights.push(light);
  }

  return {
    group,
    update: (timeSec) => {
      flames.forEach((f, i) => {
        const flicker = 0.88 + Math.sin(timeSec * 11 + i * 2.1) * 0.18 + Math.cos(timeSec * 7.3) * 0.08;
        f.scale.set(0.92 + (flicker - 1) * 0.4, flicker, 0.92 + (flicker - 1) * 0.4);
        f.rotation.y = timeSec * 1.6 + i;
      });
      fireLights.forEach((l, i) => {
        l.intensity = 1.15 + Math.sin(timeSec * 9.5 + i * 1.7) * 0.28;
      });
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      group.parent?.remove(group);
    },
  };
}
