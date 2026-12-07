import * as THREE from 'three';
import { getCivilizationTextures } from './civilizationTextures';
import type {
  ConstructionCameraId,
  ConstructionPhaseId,
  ProgressiveStructurePresetId,
} from './civilizationTypes';

export interface ConstructionPhaseInfo {
  id: ConstructionPhaseId;
  label: string;
  minPct: number;
  maxPct: number;
}

export const CONSTRUCTION_PHASES: readonly ConstructionPhaseInfo[] = [
  { id: 'terreno_vacio', label: '1 · Terreno preparado', minPct: 0, maxPct: 8 },
  { id: 'cimientos', label: '2 · Cimientos y zanjas', minPct: 8, maxPct: 26 },
  { id: 'primeros_muros', label: '3 · Primeros muros y andamios', minPct: 26, maxPct: 48 },
  { id: 'estructura_parcial', label: '4 · Estructura parcial', minPct: 48, maxPct: 72 },
  { id: 'torres_superiores', label: '5 · Torres y elementos superiores', minPct: 72, maxPct: 92 },
  { id: 'edificio_terminado', label: '6 · Edificio terminado', minPct: 92, maxPct: 100 },
];

export const PROGRESSIVE_STRUCTURE_PRESETS: readonly {
  id: ProgressiveStructurePresetId;
  label: string;
  shortLabel: string;
  civilization: string;
}[] = [
  { id: 'muralla_romana', label: 'Muralla Teodosiana', shortLabel: 'Muralla', civilization: 'Roma / Constantinopla' },
  { id: 'templo_romano', label: 'Templo Clásico', shortLabel: 'Templo', civilization: 'Roma Antigua' },
  { id: 'basilica_bizantina', label: 'Basílica Imperial', shortLabel: 'Basílica', civilization: 'Constantinopla' },
];

export const CONSTRUCTION_CAMERAS: readonly {
  id: ConstructionCameraId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}[] = [
  { id: 'general', label: 'Vista general', shortLabel: 'General', position: [12.5, 8.2, 13.8], target: [0, 2.1, 0], fov: 44 },
  { id: 'grua', label: 'Grúa romana', shortLabel: 'Grúa', position: [6.4, 4.6, 7.6], target: [2.8, 2.8, 1.5], fov: 42 },
  { id: 'andamio', label: 'Andamios', shortLabel: 'Andamios', position: [-6.6, 3.8, 7.2], target: [-0.8, 2.4, 0.5], fov: 42 },
  { id: 'cantera', label: 'Cantera y carretas', shortLabel: 'Cantera', position: [8.8, 3.4, -7.8], target: [3.2, 0.9, -2.5], fov: 42 },
];

export function resolveConstructionPhase(progressPct: number): ConstructionPhaseInfo {
  const p = Math.max(0, Math.min(100, Number.isFinite(progressPct) ? progressPct : 0));
  for (let i = CONSTRUCTION_PHASES.length - 1; i >= 0; i--) {
    if (p >= CONSTRUCTION_PHASES[i].minPct) return CONSTRUCTION_PHASES[i];
  }
  return CONSTRUCTION_PHASES[0];
}

export interface ProgressiveConstructionHandle {
  group: THREE.Group;
  setPreset: (presetId: ProgressiveStructurePresetId) => void;
  setProgress: (progressPct: number, timeSec?: number) => void;
  dispose: () => void;
}

interface PhaseObjectEntry {
  node: THREE.Object3D;
  startPct: number;
  endPct: number;
  targetY: number;
  dropHeight: number;
}

/**
 * Reusable 6-phase (0%..100%) progressive construction scene engine.
 * Pre-allocates geometries and toggles phase visibility/rise smoothly with ZERO per-frame geometry rebuilds!
 */
export function createProgressiveConstructionScene(
  initialPreset: ProgressiveStructurePresetId = 'muralla_romana',
  castShadow = true
): ProgressiveConstructionHandle {
  const tex = getCivilizationTextures();
  const group = new THREE.Group();
  group.name = 'ProgressiveConstructionStage';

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

  const groundMat = tMat(new THREE.MeshStandardMaterial({ color: '#9f9478', roughness: 0.92, metalness: 0.02 }));
  const earthMat = tMat(new THREE.MeshStandardMaterial({ color: '#786246', roughness: 0.94, metalness: 0.02 }));
  const stoneMat = tMat(new THREE.MeshStandardMaterial({ color: '#e6dcc9', map: tex.travertineMarble, roughness: 0.78, metalness: 0.04 }));
  const darkStoneMat = tMat(new THREE.MeshStandardMaterial({ color: '#b7ab96', map: tex.cobblestone, roughness: 0.86, metalness: 0.03 }));
  const brickMat = tMat(new THREE.MeshStandardMaterial({ color: '#d49a74', map: tex.byzantineBrickBand, roughness: 0.82, metalness: 0.04 }));
  const woodMat = tMat(new THREE.MeshStandardMaterial({ color: '#9c6e44', map: tex.woodPlank, roughness: 0.76, metalness: 0.04 }));
  const darkWoodMat = tMat(new THREE.MeshStandardMaterial({ color: '#5b3c24', map: tex.woodPlank, roughness: 0.78, metalness: 0.05 }));
  const goldMat = tMat(new THREE.MeshStandardMaterial({ color: '#ddb144', roughness: 0.3, metalness: 0.8 }));
  const domeMat = tMat(new THREE.MeshStandardMaterial({ color: '#d2b27a', map: tex.goldMosaic, roughness: 0.45, metalness: 0.3 }));
  const ropeMat = tMat(new THREE.MeshStandardMaterial({ color: '#cbb489', roughness: 0.9, metalness: 0.02 }));

  // Ground terrace + limestone quarry area
  const ground = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(18, 18, 0.2, 32)), groundMat);
  ground.position.set(0, -0.1, 0);
  ground.receiveShadow = true;
  group.add(ground);

  const quarryPad = new THREE.Mesh(tGeo(new THREE.BoxGeometry(10, 0.08, 8.5)), earthMat);
  quarryPad.position.set(0, 0.04, 0);
  quarryPad.receiveShadow = true;
  group.add(quarryPad);

  // Persistent construction equipment (scaffolding, Roman treadwheel crane, wooden ramp, cart & quarry stones)
  const equipmentGroup = new THREE.Group();
  equipmentGroup.name = 'ConstructionEquipment';
  group.add(equipmentGroup);

  const eqBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rot?: [number, number, number]) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    equipmentGroup.add(m);
    return m;
  };

  // Wooden scaffolding frames flanking the site
  for (const sx of [-4.4, -1.6, 1.6, 4.4]) {
    for (const sz of [3.2, 4.2]) {
      const pole = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.06, 0.07, 4.6, 8)), woodMat);
      pole.position.set(sx, 2.3, sz);
      pole.castShadow = castShadow;
      equipmentGroup.add(pole);
    }
  }
  const scaffoldDeckLower = eqBox(9.4, 0.1, 1.1, 0, 1.75, 3.7, woodMat);
  const scaffoldDeckUpper = eqBox(9.4, 0.1, 1.1, 0, 3.35, 3.7, woodMat);

  // Roman crane (right side)
  eqBox(2.0, 0.18, 2.6, 6.2, 0.09, 1.8, darkWoodMat);
  const craneBoom = new THREE.Group();
  craneBoom.position.set(6.2, 0.2, 1.8);
  const beamL = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 8)), woodMat);
  beamL.position.set(-0.45, 2.1, -0.5);
  beamL.rotation.set(0.32, 0, -0.14);
  beamL.castShadow = castShadow;
  craneBoom.add(beamL);
  const beamR = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 8)), woodMat);
  beamR.position.set(0.45, 2.1, -0.5);
  beamR.rotation.set(0.32, 0, 0.14);
  beamR.castShadow = castShadow;
  craneBoom.add(beamR);
  const wheel = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.85, 0.85, 0.42, 16)), darkWoodMat);
  wheel.position.set(0, 1.15, 0.55);
  wheel.rotation.z = Math.PI / 2;
  wheel.castShadow = castShadow;
  craneBoom.add(wheel);

  const craneHoist = new THREE.Group();
  craneHoist.position.set(0, 4.0, -1.25);
  const hoistRope = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6)), ropeMat);
  hoistRope.position.set(0, -1.05, 0);
  craneHoist.add(hoistRope);
  const hoistBlock = new THREE.Mesh(tGeo(new THREE.BoxGeometry(0.76, 0.48, 0.56)), stoneMat);
  hoistBlock.position.set(0, -2.2, 0);
  hoistBlock.castShadow = castShadow;
  craneHoist.add(hoistBlock);
  craneBoom.add(craneHoist);
  equipmentGroup.add(craneBoom);

  // Quarry cart & stone stacks at rear right
  eqBox(1.1, 0.14, 1.5, 4.4, 0.42, -5.2, woodMat);
  eqBox(0.75, 0.36, 0.65, 4.4, 0.65, -5.2, stoneMat);
  eqBox(0.95, 0.5, 0.72, 2.4, 0.25, -5.6, darkStoneMat);
  eqBox(0.95, 0.5, 0.72, 2.5, 0.75, -5.6, stoneMat);
  // Access wooden ramp
  eqBox(1.5, 0.12, 3.2, -5.2, 0.56, 2.8, woodMat, [0.34, 0, 0]);

  const presetRoots: Record<ProgressiveStructurePresetId, THREE.Group> = {
    muralla_romana: new THREE.Group(),
    templo_romano: new THREE.Group(),
    basilica_bizantina: new THREE.Group(),
  };
  const presetEntries: Record<ProgressiveStructurePresetId, PhaseObjectEntry[]> = {
    muralla_romana: [],
    templo_romano: [],
    basilica_bizantina: [],
  };

  const addPhaseBox = (
    preset: ProgressiveStructurePresetId,
    startPct: number,
    endPct: number,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    dropHeight = 0.45
  ) => {
    const m = new THREE.Mesh(tGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    presetRoots[preset].add(m);
    presetEntries[preset].push({ node: m, startPct, endPct, targetY: y, dropHeight });
    return m;
  };

  const addPhaseMesh = (
    preset: ProgressiveStructurePresetId,
    startPct: number,
    endPct: number,
    geometry: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    dropHeight = 0.55
  ) => {
    const m = new THREE.Mesh(tGeo(geometry), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    presetRoots[preset].add(m);
    presetEntries[preset].push({ node: m, startPct, endPct, targetY: y, dropHeight });
    return m;
  };

  // ── 1. MURALLA TEODOSIANA ──
  addPhaseBox('muralla_romana', 8, 26, 9.6, 0.45, 2.4, 0, 0.225, 0, darkStoneMat, 0.25);
  addPhaseBox('muralla_romana', 12, 26, 2.4, 0.5, 2.8, -3.9, 0.25, 0.1, darkStoneMat, 0.25);
  addPhaseBox('muralla_romana', 12, 26, 2.4, 0.5, 2.8, 3.9, 0.25, 0.1, darkStoneMat, 0.25);
  addPhaseBox('muralla_romana', 26, 48, 3.2, 1.5, 1.8, -2.5, 1.2, 0, brickMat);
  addPhaseBox('muralla_romana', 28, 48, 3.2, 1.5, 1.8, 2.5, 1.2, 0, brickMat);
  addPhaseBox('muralla_romana', 48, 72, 2.2, 2.4, 2.2, -3.9, 1.7, 0.1, stoneMat);
  addPhaseBox('muralla_romana', 50, 72, 2.2, 2.4, 2.2, 3.9, 1.7, 0.1, stoneMat);
  addPhaseBox('muralla_romana', 54, 72, 3.4, 0.9, 1.8, 0, 2.4, 0, stoneMat);
  addPhaseBox('muralla_romana', 72, 92, 2.3, 1.9, 2.3, -3.9, 3.85, 0.1, brickMat);
  addPhaseBox('muralla_romana', 74, 92, 2.3, 1.9, 2.3, 3.9, 3.85, 0.1, brickMat);
  for (let mx = -2.4; mx <= 2.4; mx += 1.2) {
    addPhaseBox('muralla_romana', 88, 100, 0.72, 0.65, 0.48, mx, 3.18, 0.68, stoneMat, 0.35);
  }
  addPhaseMesh('muralla_romana', 92, 100, new THREE.ConeGeometry(1.48, 1.25, 4), -3.9, 5.4, 0.1, brickMat);
  addPhaseMesh('muralla_romana', 92, 100, new THREE.ConeGeometry(1.48, 1.25, 4), 3.9, 5.4, 0.1, brickMat);

  // ── 2. TEMPLO ROMANO ──
  addPhaseBox('templo_romano', 8, 26, 7.6, 0.55, 8.8, 0, 0.275, 0, darkStoneMat, 0.25);
  addPhaseBox('templo_romano', 14, 28, 4.6, 0.32, 1.8, 0, 0.16, 4.6, stoneMat, 0.2);
  addPhaseBox('templo_romano', 26, 48, 4.8, 1.6, 4.8, 0, 1.35, -1.2, stoneMat);
  for (const sx of [-2.8, -1.0, 1.0, 2.8]) {
    addPhaseMesh('templo_romano', 30, 52, new THREE.CylinderGeometry(0.28, 0.33, 2.2, 14), sx, 1.65, 3.5, stoneMat);
  }
  for (const sx of [-2.8, -1.0, 1.0, 2.8]) {
    addPhaseMesh('templo_romano', 50, 72, new THREE.CylinderGeometry(0.26, 0.28, 1.8, 14), sx, 3.65, 3.5, stoneMat);
    addPhaseBox('templo_romano', 62, 74, 0.74, 0.26, 0.74, sx, 4.65, 3.5, goldMat, 0.25);
  }
  addPhaseBox('templo_romano', 50, 72, 4.8, 2.2, 4.8, 0, 3.25, -1.2, stoneMat);
  addPhaseBox('templo_romano', 72, 90, 7.6, 0.65, 8.6, 0, 5.1, -0.2, darkStoneMat);
  addPhaseMesh('templo_romano', 88, 100, new THREE.CylinderGeometry(0.1, 4.2, 1.55, 3), 0, 6.18, 0, brickMat);

  // ── 3. BASÍLICA BIZANTINA ──
  addPhaseBox('basilica_bizantina', 8, 26, 8.8, 0.5, 8.8, 0, 0.25, 0, darkStoneMat, 0.25);
  addPhaseBox('basilica_bizantina', 26, 48, 7.8, 1.9, 7.8, 0, 1.45, 0, brickMat);
  addPhaseBox('basilica_bizantina', 48, 72, 7.2, 1.8, 7.2, 0, 3.3, 0, stoneMat);
  addPhaseMesh('basilica_bizantina', 72, 90, new THREE.CylinderGeometry(2.6, 2.75, 1.25, 20), 0, 4.8, 0, brickMat);
  addPhaseMesh(
    'basilica_bizantina',
    86,
    100,
    new THREE.SphereGeometry(2.55, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    0,
    5.42,
    0,
    domeMat
  );
  addPhaseMesh('basilica_bizantina', 94, 100, new THREE.CylinderGeometry(0.08, 0.12, 0.72, 8), 0, 8.3, 0, goldMat);

  for (const key of Object.keys(presetRoots) as ProgressiveStructurePresetId[]) {
    presetRoots[key].visible = key === initialPreset;
    group.add(presetRoots[key]);
  }

  let activePreset: ProgressiveStructurePresetId = initialPreset;
  let lastProgress = 55;

  const updateProgress = (progressPct: number, timeSec = 0) => {
    lastProgress = Math.max(0, Math.min(100, progressPct));
    const entries = presetEntries[activePreset];
    for (const item of entries) {
      if (lastProgress <= item.startPct) {
        item.node.visible = false;
      } else {
        item.node.visible = true;
        const span = Math.max(1, item.endPct - item.startPct);
        const t = Math.max(0, Math.min(1, (lastProgress - item.startPct) / span));
        const eased = 1 - Math.pow(1 - t, 3);
        item.node.scale.y = Math.max(0.08, eased);
        item.node.position.y = item.targetY + (1 - eased) * item.dropHeight;
      }
    }
    // Scaffolding progressively clears when finished (95..100%)
    scaffoldDeckLower.visible = lastProgress >= 22 && lastProgress < 97;
    scaffoldDeckUpper.visible = lastProgress >= 46 && lastProgress < 97;
    craneBoom.visible = lastProgress < 98;
    // Animate crane & wheel subtly with progress + live time
    wheel.rotation.x = lastProgress * 0.16 + timeSec * 0.6;
    craneBoom.rotation.y = Math.sin(lastProgress * 0.08 + timeSec * 0.45) * 0.22;
    craneHoist.position.y = 3.9 + Math.sin(lastProgress * 0.14 + timeSec * 0.9) * 0.32;
  };

  updateProgress(lastProgress, 0);

  return {
    group,
    setPreset: (presetId) => {
      activePreset = presetId;
      for (const key of Object.keys(presetRoots) as ProgressiveStructurePresetId[]) {
        presetRoots[key].visible = key === presetId;
      }
      updateProgress(lastProgress, 0);
    },
    setProgress: updateProgress,
    dispose: () => {
      group.parent?.remove(group);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
