import * as THREE from 'three';
import {
  LOCO_INTERIOR_BOUNDS,
  TRAIN_BASE_GROUND_Y,
  TRAIN_INTERIOR_LAMPS,
  TRAIN_REAR_EXIT,
  WAGON_INTERIOR_BOUNDS,
} from './trainLayout';
import {
  SURFACE,
  TrainMeshBuilder,
  Vec3,
  lerpColRgb,
  norm3,
  rgb,
  seededRand as rand,
} from './trainPrimitives';

interface BoxSpec {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const WAGON_AXLE_POSITIONS: readonly [number, number][] = [
  [-7.62, 0.81],
  [-6.38, 0.81],
  [-3.07, 0.81],
  [-1.83, 0.81],
];

export const LOCO_AXLE_POSITIONS: readonly [number, number][] = [
  [1.0, 0.81],
  [2.24, 0.81],
  [5.31, 0.81],
  [6.55, 0.81],
];

export const SMOKE_STACKS: readonly Vec3[] = [
  [4.46, 3.25, -0.32],
  [5.58, 3.25, -0.32],
];

const WAGON_WINDOWS = [
  { side: 'left' as const, minX: -7.04, maxX: -6.04, minY: 2.24, maxY: 2.92 },
  { side: 'left' as const, minX: -3.56, maxX: -2.56, minY: 2.24, maxY: 2.92 },
  { side: 'right' as const, minX: -7.04, maxX: -6.04, minY: 2.24, maxY: 2.92 },
  { side: 'right' as const, minX: -3.56, maxX: -2.56, minY: 2.24, maxY: 2.92 },
];

const LOCO_WINDOWS = [
  { side: 'left' as const, minX: 0.72, maxX: 1.36, minY: 2.46, maxY: 3.02 },
  { side: 'left' as const, minX: 1.59, maxX: 1.97, minY: 2.46, maxY: 3.02 },
  { side: 'right' as const, minX: 0.72, maxX: 1.36, minY: 2.46, maxY: 3.02 },
  { side: 'right' as const, minX: 1.59, maxX: 1.97, minY: 2.46, maxY: 3.02 },
  { side: 'front' as const, minX: 2.53, maxX: 2.61, minY: 2.44, maxY: 3.06, minZ: -0.88, maxZ: 0.88 },
];

const WAGON_OBSTACLES: readonly BoxSpec[] = [
  { minX: -8.34, maxX: -7.42, minY: 1.52, maxY: 2.22, minZ: 0.5, maxZ: 1.06 },
  { minX: -7.34, maxX: -6.72, minY: 1.52, maxY: 2.0, minZ: 0.56, maxZ: 1.05 },
  { minX: -2.18, maxX: -1.42, minY: 1.52, maxY: 2.14, minZ: -1.06, maxZ: -0.52 },
  { minX: -2.74, maxX: -2.26, minY: 1.52, maxY: 1.88, minZ: -1.04, maxZ: -0.62 },
  { minX: -8.34, maxX: -7.24, minY: 1.52, maxY: 2.92, minZ: -1.06, maxZ: -0.6 },
  { minX: -2.44, maxX: -1.34, minY: 1.52, maxY: 2.92, minZ: 0.6, maxZ: 1.06 },
  { minX: -6.78, maxX: -6.24, minY: 1.52, maxY: 2.2, minZ: -1.04, maxZ: -0.5 },
  { minX: -3.32, maxX: -2.78, minY: 1.52, maxY: 2.2, minZ: 0.5, maxZ: 1.04 },
  { minX: -1.27, maxX: -1.16, minY: 2.24, maxY: 2.84, minZ: -1.0, maxZ: -0.52 },
];

const COAL_SACKS_SPEC = [
  { x: -5.78, y: 1.52, z: -0.82 },
  { x: -5.06, y: 1.52, z: -0.8 },
  { x: -4.34, y: 1.52, z: -0.82 },
  { x: -6.12, y: 1.52, z: 0.78 },
  { x: -3.96, y: 1.52, z: 0.78 },
] as const;

function addBogie(mb: TrainMeshBuilder, x: number): void {
  mb.box(x, 0.98, 0, 2.08, 0.28, 2.04, 'dark', 'steelDark', 'dark', 0.32);
  for (const z of [-1.06, 1.06]) {
    mb.box(x, 0.94, z, 1.94, 0.22, 0.12, 'dark2', 'steel', 'dark2', 0.4);
    mb.box(x, 0.92, z + (z > 0 ? 0.05 : -0.05), 0.36, 0.26, 0.08, 'steel', 'steelLight', 'steel', 0.48);
    for (const dx of [-0.62, 0.62]) {
      mb.box(x + dx, 0.84, z + (z > 0 ? 0.06 : -0.06), 0.26, 0.24, 0.12, 'steelDark', 'steelLight', 'dark2', 0.42);
    }
  }
}

function paintStackSoot(mb: TrainMeshBuilder, x: number, z: number): void {
  const y = 2.4215;
  const center: Vec3 = [x - 0.11, y, z];
  const rim: Vec3[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    const shape = 0.9 + 0.21 * rand(731, i);
    rim.push([center[0] + Math.cos(a) * 0.53 * shape, y, z + Math.sin(a) * 0.35 * shape]);
  }
  const roof = rgb('blueLight');
  const soot = lerpColRgb(roof, '#202b2d', 0.65);
  for (let i = 0; i < rim.length; i++) {
    mb.triVC(center, rim[(i + 1) % rim.length], rim[i], soot, roof, roof, 0.4, SURFACE.paint);
  }
}

export function buildWagonExteriorGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  addBogie(mb, -7.0);
  addBogie(mb, -2.45);
  mb.box(-4.8, 1.33, 0, 8.08, 0.36, 2.66, 'dark', 'steel', 'dark', 0.38);
  mb.box(-4.8, 1.12, 0, 3.1, 0.18, 1.5, 'dark2', 'steelDark', 'dark2', 0.32);
  mb.cylinder(-4.8, 1.04, 0.45, 0.16, 1.35, 'x', 'steelDark', 8, 0.42);
  for (const x of [-8.86, -0.78]) {
    mb.box(x, 1.32, 0, 0.14, 0.34, 2.56, 'dark2', 'steel', 'dark2', 0.42);
    for (const z of [-0.78, 0.78]) {
      mb.cylinder(x + (x < -5 ? -0.12 : 0.12), 1.31, z, 0.11, 0.18, 'x', 'steel', 8, 0.52);
    }
  }
  mb.box(-4.84, 1.455, 0, 7.62, 0.09, 2.42, 'dark2', 'steel', 'dark2', 0.36);

  const wallT = 0.05;
  for (const side of [-1, 1]) {
    const cz = side * 1.155;
    mb.box(-4.84, 1.85, cz, 7.56, 0.78, wallT, 'orange', 'orangeLight', 'orange', 0.22);
    mb.box(-4.84, 3.07, cz, 7.56, 0.3, wallT, 'orange', 'orangeLight', 'orange', 0.22);
    mb.box(-7.83, 2.58, cz, 1.58, 0.68, wallT, 'orange', 'orangeLight', 'orange', 0.22);
    mb.box(-4.8, 2.58, cz, 2.48, 0.68, wallT, 'orange', 'orangeLight', 'orange', 0.22);
    mb.box(-1.81, 2.58, cz, 1.5, 0.68, wallT, 'orange', 'orangeLight', 'orange', 0.22);

    for (const wx of [-6.54, -3.06]) {
      const zF = side * 1.195;
      mb.box(wx, 2.22, zF, 1.1, 0.065, 0.055, 'dark', 'steel', 'dark', 0.42);
      mb.box(wx, 2.94, zF, 1.1, 0.055, 0.05, 'dark', 'steel', 'dark', 0.38);
      mb.box(wx - 0.52, 2.58, zF, 0.055, 0.68, 0.05, 'dark2', 'steel', 'dark2', 0.38);
      mb.box(wx + 0.52, 2.58, zF, 0.055, 0.68, 0.05, 'dark2', 'steel', 'dark2', 0.38);
      mb.box(wx, 2.58, side * 1.16, 0.034, 0.66, 0.04, 'dark2', 'steel', 'dark2', 0.45);
      mb.box(wx, 1.86, side * 1.192, 1.02, 0.52, 0.032, 'orangeDark', 'orange', 'orangeDark', 0.16);
      mb.box(wx, 1.86, side * 1.206, 0.88, 0.4, 0.028, 'orangeWarm', 'orangeLight', 'orangeWarm', 0.2);
    }
  }

  mb.box(-8.595, 2.34, -0.81, 0.05, 1.76, 0.74, 'orangeDark', 'orangeLight', 'orange', 0.22);
  mb.box(-8.595, 2.34, 0.81, 0.05, 1.76, 0.74, 'orangeDark', 'orangeLight', 'orange', 0.22);
  mb.box(-8.595, 3.1, 0.0, 0.05, 0.24, 0.88, 'orangeDark', 'orangeLight', 'orange', 0.22);
  mb.box(-8.625, 2.25, -0.48, 0.06, 1.5, 0.08, 'dark2', 'steel', 'dark2', 0.4);
  mb.box(-8.625, 2.25, 0.48, 0.06, 1.5, 0.08, 'dark2', 'steel', 'dark2', 0.4);
  mb.box(-8.625, 3.01, 0.0, 0.06, 0.08, 1.04, 'dark2', 'steel', 'dark2', 0.4);
  mb.box(-8.625, 1.515, 0.0, 0.08, 0.03, 0.92, 'steelDark', 'steel', 'steelDark', 0.46);
  for (const hy of [1.76, 2.25, 2.74]) {
    mb.cylinder(-8.632, hy, -0.445, 0.022, 0.09, 'y', 'steelLight', 8, 0.62);
  }

  mb.box(-1.085, 2.34, -0.81, 0.05, 1.76, 0.74, 'orangeDark', 'orangeLight', 'orange', 0.22);
  mb.box(-1.085, 2.34, 0.81, 0.05, 1.76, 0.74, 'orangeDark', 'orangeLight', 'orange', 0.22);
  mb.box(-1.085, 3.1, 0.0, 0.05, 0.24, 0.88, 'orangeDark', 'orangeLight', 'orange', 0.22);
  mb.box(-1.055, 2.25, -0.48, 0.06, 1.5, 0.08, 'dark2', 'steel', 'dark2', 0.38);
  mb.box(-1.055, 2.25, 0.48, 0.06, 1.5, 0.08, 'dark2', 'steel', 'dark2', 0.38);
  mb.box(-1.055, 3.01, 0.0, 0.06, 0.08, 1.04, 'dark2', 'steel', 'dark2', 0.38);

  for (const rx of [-8.28, -7.12, -5.96, -3.64, -2.48, -1.32]) {
    for (const z of [-1.21, 1.21]) {
      mb.box(rx, 2.34, z, 0.095, 1.7, 0.08, 'dark2', 'steel', 'dark2', 0.35);
    }
    mb.box(rx, 3.5, 0, 0.08, 0.055, 2.64, 'roofLight', 'roofLight', 'roof', 0.32, true);
  }
  mb.box(-4.84, 3.5, 0, 0.08, 0.055, 2.64, 'roofLight', 'roofLight', 'roof', 0.32, true);

  for (const z of [-1.22, 1.22]) {
    const s = z > 0 ? 1 : -1;
    mb.box(-4.84, 2.26, z, 1.86, 1.48, 0.055, 'dark', 'dark2', 'dark', 0.3);
    mb.box(-4.84, 2.26, z + s * 0.028, 1.68, 1.34, 0.05, 'orange', 'orangeLight', 'orange', 0.26);
    for (const dy of [-0.36, 0.0, 0.36]) {
      mb.box(-4.84, 2.26 + dy, z + s * 0.055, 1.56, 0.055, 0.025, 'orangeDark', 'orangeLight', 'orangeDark', 0.28);
    }
    mb.box(-4.84, 3.04, z + s * 0.045, 3.2, 0.065, 0.055, 'steel', 'steelLight', 'steel', 0.52);
    mb.box(-4.84, 1.52, z + s * 0.045, 3.2, 0.055, 0.055, 'steelDark', 'steel', 'steelDark', 0.46);
    mb.box(-4.15, 2.14, z + s * 0.068, 0.07, 0.34, 0.038, 'steelLight', 'steelLight', 'steelLight', 0.65);
  }

  mb.box(-4.84, 3.35, 0, 7.86, 0.22, 2.7, 'roof', 'roofLight', 'roof', 0.32);
  mb.box(-4.84, 3.49, 0, 7.48, 0.06, 0.68, 'roofDark', 'steel', 'roofDark', 0.38, true);
  for (const x of [-8.34, -1.35]) {
    for (const s of [-1, 1]) mb.box(x, 1.68, s * 1.29, 0.2, 0.14, 0.18, 'dark', 'steel', 'dark', 0.4);
  }
  for (const z of [-1.22, 1.22]) {
    for (let r = 0; r < 3; r++) {
      mb.box(-8.55, 1.9 + r * 0.42, z, 0.05, 0.05, 0.18, 'steelLight', 'steelLight', 'steelLight', 0.55);
    }
  }

  // Rear platform and 7-step steel ladder
  const P = { minX: -9.66, maxX: -8.62, minZ: -0.98, maxZ: 0.98, floorY: 1.5 };
  const S = { minX: -9.48, maxX: -8.76, startZ: 0.96, endZ: 2.54, topY: 1.5, bottomY: TRAIN_BASE_GROUND_Y, steps: 7 };
  const cx = (P.minX + P.maxX) * 0.5;
  const wX = P.maxX - P.minX;
  const wZ = P.maxZ - P.minZ;
  mb.box(cx, P.floorY - 0.045, 0, wX, 0.09, wZ, 'dark2', 'steelDark', 'dark2', 0.44);
  for (let k = 0; k < 6; k++) {
    const rx = P.maxX - 0.1 - k * 0.165;
    mb.box(rx, P.floorY + 0.004, 0, 0.042, 0.008, wZ - 0.14, 'steelDark', 'steel', 'steelDark', 0.5, true);
  }
  mb.box(P.minX + 0.04, 1.33, 0, 0.09, 0.22, wZ - 0.08, 'dark', 'steelDark', 'dark', 0.42);
  for (const sz of [-0.78, 0.78]) {
    mb.box(cx, 1.37, sz, wX + 0.12, 0.14, 0.1, 'dark2', 'steelDark', 'dark2', 0.42);
    mb.cylinder(P.minX - 0.06, 1.31, sz, 0.095, 0.12, 'x', 'steel', 8, 0.54);
  }
  const rTopY = P.floorY + 0.88;
  const rMidY = P.floorY + 0.46;
  const postH = 0.9;
  const postY = P.floorY + postH * 0.5;
  const rxBack = P.minX + 0.03;
  mb.box(rxBack, rTopY, 0, 0.038, 0.038, wZ - 0.04, 'steelLight', 'steelLight', 'steel', 0.62);
  mb.box(rxBack, rMidY, 0, 0.03, 0.03, wZ - 0.04, 'steel', 'steelLight', 'steel', 0.54);
  mb.box(rxBack, P.floorY + 0.055, 0, 0.03, 0.11, wZ - 0.04, 'steelDark', 'steel', 'steelDark', 0.46);
  for (const pz of [-0.94, -0.32, 0.32, 0.94]) {
    mb.box(rxBack, postY, pz, 0.038, postH, 0.038, 'steelDark', 'steel', 'steelDark', 0.5);
  }
  const lzRail = P.minZ + 0.03;
  mb.box(cx, rTopY, lzRail, wX - 0.04, 0.038, 0.038, 'steelLight', 'steelLight', 'steel', 0.62);
  mb.box(cx, rMidY, lzRail, wX - 0.04, 0.03, 0.03, 'steel', 'steelLight', 'steel', 0.54);
  mb.box(cx, P.floorY + 0.055, lzRail, wX - 0.04, 0.11, 0.03, 'steelDark', 'steel', 'steelDark', 0.46);
  mb.box(P.maxX - 0.05, postY, lzRail, 0.038, postH, 0.038, 'steelDark', 'steel', 'steelDark', 0.5);
  mb.box(cx, postY, lzRail, 0.036, postH, 0.036, 'steelDark', 'steel', 'steelDark', 0.5);

  const rzRail = P.maxZ - 0.03;
  mb.box(P.maxX - 0.06, postY, rzRail, 0.038, postH, 0.038, 'steelDark', 'steel', 'steelDark', 0.5);
  mb.box(S.maxX + 0.02, postY, rzRail, 0.036, postH, 0.036, 'steelDark', 'steel', 'steelDark', 0.5);
  mb.box((P.maxX + S.maxX) * 0.5, rTopY, rzRail, P.maxX - S.maxX, 0.036, 0.036, 'steelLight', 'steelLight', 'steel', 0.62);
  mb.box((P.maxX + S.maxX) * 0.5, rMidY, rzRail, P.maxX - S.maxX, 0.028, 0.028, 'steel', 'steelLight', 'steel', 0.54);
  mb.box(S.minX - 0.02, postY, rzRail, 0.036, postH, 0.036, 'steelDark', 'steel', 'steelDark', 0.5);
  mb.box((P.minX + S.minX) * 0.5, rTopY, rzRail, S.minX - P.minX, 0.036, 0.036, 'steelLight', 'steelLight', 'steel', 0.62);

  const scx = (S.minX + S.maxX) * 0.5;
  const stepW = S.maxX - S.minX - 0.06;
  const runZ = S.endZ - S.startZ;
  const dropY = S.topY - S.bottomY;
  const stairSegs = 12;
  for (const sx of [S.minX - 0.01, S.maxX + 0.01]) {
    for (let i = 0; i < stairSegs; i++) {
      const tm = (i + 0.5) / stairSegs;
      const zm = S.startZ + runZ * tm;
      const ym = S.topY - dropY * tm;
      mb.box(sx, ym - 0.11, zm, 0.048, 0.16, runZ / stairSegs + 0.05, 'dark2', 'steelDark', 'dark2', 0.46);
      mb.box(sx, ym + 0.86, zm, 0.034, 0.038, runZ / stairSegs + 0.04, 'steelLight', 'wornSteel', 'steel', 0.62);
      mb.box(sx, ym + 0.44, zm, 0.026, 0.028, runZ / stairSegs + 0.04, 'steel', 'steelLight', 'steel', 0.52);
    }
    const midZ = S.startZ + runZ * 0.52;
    const midY = S.topY - dropY * 0.52;
    mb.box(sx, midY + 0.42, midZ, 0.034, 0.88, 0.034, 'steelDark', 'steel', 'steelDark', 0.5);
    mb.box(sx, S.bottomY + 0.42, S.endZ - 0.02, 0.038, 0.92, 0.038, 'steelDark', 'steel', 'steelDark', 0.52);
    mb.box(sx, (midY - 0.12 + S.bottomY - 0.03) * 0.5, midZ, 0.046, Math.max(0.15, midY - 0.12 - (S.bottomY - 0.03)), 0.046, 'dark2', 'steelDark', 'dark2', 0.42);
  }
  for (let i = 0; i < S.steps; i++) {
    const t = (i + 0.55) / S.steps;
    const pz = S.startZ + runZ * t;
    const py = S.topY - dropY * t;
    mb.box(scx, py - 0.024, pz, stepW, 0.048, 0.25, 'dark2', 'steel', 'dark2', 0.48);
    mb.box(scx, py + 0.003, pz + 0.09, stepW - 0.04, 0.01, 0.035, 'steelLight', 'wornSteel', 'steel', 0.58, true);
  }
  mb.box(scx, S.bottomY - 0.004, S.endZ - 0.04, stepW + 0.12, 0.068, 0.34, 'dark', 'steelDark', 'dark', 0.42);

  return mb.toBufferGeometry();
}

export function buildRearDoorLeafGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  const W = TRAIN_REAR_EXIT.doorWidth;
  const H = TRAIN_REAR_EXIT.doorHeight;
  const cz = W * 0.5;
  const cy = H * 0.5;
  mb.box(0, cy, cz, 0.05, H - 0.02, W - 0.02, 'dark2', 'steel', 'dark2', 0.38);
  mb.box(-0.022, cy + 0.3, cz, 0.018, 0.52, 0.64, 'roofDark', 'steelDark', 'roofDark', 0.32);
  mb.box(-0.022, cy - 0.32, cz, 0.018, 0.54, 0.64, 'roofDark', 'steelDark', 'roofDark', 0.32);
  mb.box(0.022, cy + 0.3, cz, 0.018, 0.52, 0.64, 'wallIntUpperAlt', 'steelDark', 'wallIntUpperAlt', 0.28);
  mb.box(0.022, cy - 0.32, cz, 0.018, 0.54, 0.64, 'wallIntLowerAlt', 'steelDark', 'wallIntLowerAlt', 0.24);
  mb.box(0, cy, cz, 0.058, 0.075, W - 0.04, 'steelDark', 'steel', 'steelDark', 0.44);
  for (const hy of [0.24, 0.73, 1.22]) {
    mb.cylinder(-0.008, hy, 0.006, 0.02, 0.075, 'y', 'steelLight', 8, 0.62);
  }
  const hz = W - 0.14;
  const hY = 0.72;
  mb.box(0, hY + 0.02, hz, 0.064, 0.2, 0.068, 'steelDark', 'steel', 'steelDark', 0.52);
  mb.box(-0.052, hY, hz - 0.045, 0.032, 0.036, 0.14, 'brass', 'gold', 'brass', 0.76);
  mb.box(-0.04, hY, hz + 0.008, 0.032, 0.036, 0.034, 'brass', 'gold', 'brass', 0.76);
  mb.box(0.052, hY, hz - 0.045, 0.032, 0.036, 0.14, 'brass', 'gold', 'brass', 0.76);
  mb.box(0.04, hY, hz + 0.008, 0.032, 0.036, 0.034, 'brass', 'gold', 'brass', 0.76);
  mb.box(0.042, hY + 0.18, hz - 0.01, 0.028, 0.12, 0.042, 'steel', 'steelLight', 'steel', 0.56);
  return mb.toBufferGeometry();
}

export function buildWagonExtGlassGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  for (const w of WAGON_WINDOWS) {
    const s = w.side === 'right' ? 1 : -1;
    const z = s * 1.155;
    if (s > 0) {
      mb.quad([w.minX, w.minY, z], [w.maxX, w.minY, z], [w.maxX, w.maxY, z], [w.minX, w.maxY, z], 'window', 0.85);
      mb.quad([w.minX + 0.08, w.maxY - 0.14, z + 0.012], [w.maxX - 0.28, w.maxY - 0.14, z + 0.012], [w.maxX - 0.28, w.maxY - 0.07, z + 0.012], [w.minX + 0.08, w.maxY - 0.07, z + 0.012], 'windowGlint', 0.9);
    } else {
      mb.quad([w.maxX, w.minY, z], [w.minX, w.minY, z], [w.minX, w.maxY, z], [w.maxX, w.maxY, z], 'window', 0.85);
      mb.quad([w.maxX - 0.28, w.maxY - 0.14, z - 0.012], [w.minX + 0.08, w.maxY - 0.14, z - 0.012], [w.minX + 0.08, w.maxY - 0.07, z - 0.012], [w.maxX - 0.28, w.maxY - 0.07, z - 0.012], 'windowGlint', 0.9);
    }
  }
  return mb.toBufferGeometry();
}

function addWoodenCrate(mb: TrainMeshBuilder, b: BoxSpec, baseCol: string, lightCol: string): void {
  const cx = (b.minX + b.maxX) * 0.5;
  const cy = (b.minY + b.maxY) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const d = b.maxZ - b.minZ;
  mb.box(cx, cy, cz, w - 0.04, h - 0.03, d - 0.04, baseCol, lightCol, baseCol, 0.08, true);
  mb.box(cx, b.maxY - 0.035, cz, w, 0.065, d, 'crateTrim', lightCol, 'crateTrim', 0.1);
  mb.box(cx, b.minY + 0.035, cz, w, 0.065, d, 'crateTrim', 'crateTrim', 'crateTrim', 0.08, true);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mb.box(cx + sx * (w * 0.5 - 0.035), cy, cz + sz * (d * 0.5 - 0.035), 0.07, h, 0.07, 'crateTrim', 'crateTrim', 'crateTrim', 0.1, true);
    }
  }
  mb.box(cx, cy, cz, w + 0.008, 0.045, d + 0.008, 'steelDark', 'steel', 'steelDark', 0.42);
}

function addMetalShelf(mb: TrainMeshBuilder, b: BoxSpec, sideSign: number): void {
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const d = b.maxZ - b.minZ;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mb.box(cx + sx * (w * 0.5 - 0.025), b.minY + h * 0.5, cz + sz * (d * 0.5 - 0.025), 0.045, h, 0.045, 'shelfMetal', 'steel', 'shelfMetal', 0.46, true);
    }
  }
  const levels = [b.minY + 0.14, b.minY + 0.64, b.minY + 1.16];
  for (const lv of levels) {
    mb.box(cx, lv, cz, w, 0.038, d, 'shelfMetal', 'shelfDeck', 'shelfMetal', 0.45);
  }
  mb.box(cx, b.minY + h * 0.52, cz + sideSign * (d * 0.5 - 0.02), w - 0.06, 0.04, 0.02, 'wallBeam', 'steel', 'wallBeam', 0.4);
  mb.box(cx - 0.28, levels[0] + 0.15, cz, 0.34, 0.26, 0.28, 'crateWoodDark', 'crateWood', 'crateWoodDark', 0.1, true);
  mb.box(cx + 0.24, levels[0] + 0.12, cz - sideSign * 0.02, 0.3, 0.2, 0.24, 'tarpOlive', 'tarpOlive', 'tarpOlive', 0.06, true);
  mb.cylinder(cx - 0.3, levels[1] + 0.13, cz, 0.075, 0.22, 'y', 'metalCan', 8, 0.55, null, true, false);
  mb.cylinder(cx - 0.12, levels[1] + 0.11, cz + sideSign * 0.04, 0.065, 0.18, 'y', 'barrelRust', 8, 0.48, null, true, false);
  mb.box(cx + 0.22, levels[1] + 0.13, cz, 0.38, 0.22, 0.26, 'crateWood', 'crateWoodLight', 'crateWood', 0.1, true);
  mb.box(cx - 0.18, levels[2] + 0.1, cz, 0.42, 0.16, 0.26, 'dark2', 'steel', 'dark2', 0.42, true);
  mb.cylinder(cx + 0.28, levels[2] + 0.09, cz, 0.08, 0.14, 'y', 'brass', 8, 0.68, null, true, false);
}

function addBarrel(mb: TrainMeshBuilder, b: BoxSpec, bodyCol: string): void {
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const h = b.maxY - b.minY;
  const r = Math.min(b.maxX - b.minX, b.maxZ - b.minZ) * 0.48;
  mb.cylinder(cx, b.minY + h * 0.5, cz, r, h, 'y', bodyCol, 10, 0.38, null, true, false);
  for (const ry of [b.minY + 0.05, b.minY + h * 0.36, b.minY + h * 0.68, b.maxY - 0.025]) {
    mb.cylinder(cx, ry, cz, r + 0.014, 0.036, 'y', 'barrelRim', 10, 0.52, null, true, true);
  }
  mb.cylinder(cx + r * 0.42, b.maxY + 0.012, cz - r * 0.18, 0.038, 0.024, 'y', 'steelLight', 8, 0.65, null, true, false);
}

function addMaintenancePanel(mb: TrainMeshBuilder, b: BoxSpec): void {
  const cx = (b.minX + b.maxX) * 0.5;
  const cy = (b.minY + b.maxY) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const d = b.maxZ - b.minZ;
  mb.box(cx, cy, cz, w, h, d, 'shelfMetal', 'steel', 'dark2', 0.42);
  const fx = b.minX - 0.008;
  mb.box(fx, cy, cz, 0.018, h - 0.08, d - 0.07, 'darkRecess', 'dark', 'darkRecess', 0.2);
  for (const gz of [cz - 0.11, cz + 0.11]) {
    mb.cylinder(fx - 0.012, cy + 0.12, gz, 0.068, 0.024, 'x', 'steelLight', 10, 0.65);
    mb.cylinder(fx - 0.024, cy + 0.12, gz, 0.052, 0.012, 'x', 'cream', 10, 0.85);
    mb.box(fx - 0.032, cy + 0.13, gz + 0.01, 0.008, 0.038, 0.01, 'panelRed', 'panelRed', 'panelRed', 0.3);
  }
  mb.box(fx - 0.015, cy - 0.04, cz - 0.12, 0.018, 0.036, 0.036, 'panelGreen', 'panelGreen', 'panelGreen', 2.0);
  mb.box(fx - 0.015, cy - 0.04, cz - 0.04, 0.018, 0.036, 0.036, 'panelAmber', 'panelAmber', 'panelAmber', 2.0);
  mb.box(fx - 0.015, cy - 0.04, cz + 0.04, 0.018, 0.036, 0.036, 'panelRed', 'panelRed', 'panelRed', 0.55);
  mb.box(fx - 0.02, cy - 0.15, cz + 0.1, 0.028, 0.11, 0.032, 'brass', 'gold', 'brass', 0.72);
  mb.cylinder(cx + 0.01, b.maxY + 0.18, cz, 0.02, 0.36, 'y', 'steelDark', 6, 0.45, null, true, true);
}

function addCoalSackAt(mb: TrainMeshBuilder, x: number, y: number, z: number): void {
  mb.sphere(x, y + 0.18, z, 0.22, 0.19, 0.2, 'burlap', 3, 8, 0.08);
  mb.cylinder(x, y + 0.27, z, 0.18, 0.14, 'y', 'burlapDark', 8, 0.08, 0.13, true, false);
  mb.cylinder(x, y + 0.35, z, 0.12, 0.035, 'y', 'twine', 8, 0.14, 0.12, true, false);
  mb.cylinder(x, y + 0.4, z, 0.15, 0.07, 'y', 'burlapLight', 8, 0.08, 0.11, false, false);
  mb.sphere(x - 0.04, y + 0.41, z + 0.02, 0.055, 0.045, 0.05, 'charcoal', 2, 6, 0.12);
  mb.sphere(x + 0.04, y + 0.42, z - 0.02, 0.05, 0.04, 0.045, 'charcoal', 2, 6, 0.12);
  mb.sphere(x, y + 0.43, z + 0.03, 0.04, 0.035, 0.04, 'darkRecess', 2, 6, 0.1);
}

export function buildWagonInteriorGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  const B = WAGON_INTERIOR_BOUNDS;
  const yFl = B.minY;
  const yCe = B.maxY;

  mb.quad([B.minX, yFl - 0.008, B.maxZ], [B.maxX, yFl - 0.008, B.maxZ], [B.maxX, yFl - 0.008, B.minZ], [B.minX, yFl - 0.008, B.minZ], 'woodGap', 0.02);
  const plankCount = 10;
  const plankPitch = (B.maxZ - B.minZ) / plankCount;
  const woodTones = ['woodFloor1', 'woodFloor2', 'woodFloor3', 'woodFloor1', 'woodFloorDark', 'woodFloor2', 'woodFloor3', 'woodFloor1', 'woodFloor2', 'woodFloorDark'];
  const xSegs = [-8.52, -6.06, -3.62, -1.16];
  for (let p = 0; p < plankCount; p++) {
    const z0 = B.minZ + p * plankPitch + 0.009;
    const z1 = B.minZ + (p + 1) * plankPitch - 0.009;
    for (let s = 0; s < 3; s++) {
      const tone = woodTones[(p + s * 3) % woodTones.length];
      mb.quad([xSegs[s] + 0.006, yFl, z1], [xSegs[s + 1] - 0.006, yFl, z1], [xSegs[s + 1] - 0.006, yFl, z0], [xSegs[s] + 0.006, yFl, z0], tone, 0.08);
    }
  }
  for (const fx of [-7.3, -4.84, -2.38]) {
    mb.box(fx, yFl + 0.006, 0, 0.075, 0.012, B.maxZ - B.minZ - 0.02, 'steelDark', 'steel', 'steelDark', 0.42, true);
  }
  for (const s of [-1, 1]) {
    mb.box(-4.84, yFl + 0.045, s * (B.maxZ - 0.018), B.maxX - B.minX, 0.09, 0.036, 'wallBeam', 'steelDark', 'wallBeam', 0.35, true);
    mb.box(-4.84, yFl + 0.01, s * (B.maxZ - 0.07), 1.88, 0.02, 0.12, 'steelDark', 'steel', 'steelDark', 0.48, true);
  }

  const wY0 = 2.24;
  const wY1 = 2.92;
  const xSpans: [number, number][] = [[B.minX, -7.04], [-6.04, -3.56], [-2.56, B.maxX]];
  const innerSideQuad = (x0: number, x1: number, y0: number, y1: number, side: number, color: string, spec: number) => {
    const z = side * B.maxZ;
    if (side > 0) mb.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], color, spec);
    else mb.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, spec);
  };
  for (const side of [-1, 1]) {
    const lowerCuts = [B.minX, -7.12, -5.96, -4.84, -3.64, -2.48, B.maxX];
    for (let i = 0; i < lowerCuts.length - 1; i++) {
      innerSideQuad(lowerCuts[i], lowerCuts[i + 1], yFl, wY0, side, i % 2 === 0 ? 'wallIntLower' : 'wallIntLowerAlt', 0.16);
    }
    innerSideQuad(B.minX, B.maxX, wY1, yCe, side, 'wallIntUpperAlt', 0.24);
    for (let i = 0; i < xSpans.length; i++) {
      innerSideQuad(xSpans[i][0], xSpans[i][1], wY0, wY1, side, i === 1 ? 'wallIntUpperAlt' : 'wallIntUpper', 0.24);
    }
    for (const wx of [-6.54, -3.06]) {
      const zMid = side * 1.135;
      mb.box(wx, wY0 - 0.025, zMid, 1.08, 0.05, 0.125, 'wallBeam', 'steel', 'wallBeam', 0.42);
      mb.box(wx, wY1 + 0.022, zMid, 1.08, 0.044, 0.125, 'wallBeam', 'steelDark', 'wallBeam', 0.38);
      mb.box(wx - 0.52, 2.58, zMid, 0.045, 0.68, 0.125, 'wallBeam', 'steelDark', 'wallBeam', 0.38);
      mb.box(wx + 0.52, 2.58, zMid, 0.045, 0.68, 0.125, 'wallBeam', 'steelDark', 'wallBeam', 0.38);
      mb.box(wx, 2.58, side * 1.14, 0.028, 0.68, 0.034, 'steelDark', 'steel', 'steelDark', 0.48);
    }
    const zBeam = side * (B.maxZ - 0.03);
    for (const vx of [-8.46, -7.12, -5.96, -5.76, -3.92, -3.64, -2.48, -1.22]) {
      mb.box(vx, (yFl + yCe) * 0.5, zBeam, 0.075, yCe - yFl, 0.06, 'wallBeam', 'steelDark', 'wallBeam', 0.34);
      for (const ry of [2.22, 3.12]) {
        mb.box(vx, ry, side * (B.maxZ - 0.062), 0.105, 0.075, 0.016, 'steelDark', 'wallRivet', 'wallRivet', 0.55);
      }
    }
    mb.box(-4.84, 2.21, side * (B.maxZ - 0.024), B.maxX - B.minX, 0.055, 0.048, 'wallBeam', 'steel', 'wallBeam', 0.38);
    mb.box(-4.84, 3.15, side * (B.maxZ - 0.032), B.maxX - B.minX, 0.095, 0.064, 'ceilBeam', 'steelDark', 'ceilBeam', 0.36);
    mb.box(-4.84, 2.3, side * (B.maxZ - 0.016), 1.78, 1.52, 0.028, 'wallIntLowerAlt', 'wallBeam', 'wallIntLowerAlt', 0.2);
    for (const dy of [1.82, 2.28, 2.76]) {
      mb.box(-4.84, dy, side * (B.maxZ - 0.038), 1.72, 0.055, 0.032, 'wallBeam', 'steelDark', 'wallBeam', 0.36);
    }
    mb.box(-4.18, 2.26, side * (B.maxZ - 0.056), 0.22, 0.06, 0.034, 'steel', 'steelLight', 'steel', 0.55);
  }

  // Rear bulkhead (x = -8.52)
  {
    const ex = B.minX;
    const dw = 0.44;
    const dTop = 2.98;
    mb.quad([ex, yFl, -dw], [ex, yFl, B.minZ], [ex, yCe, B.minZ], [ex, yCe, -dw], 'wallIntUpper', 0.22);
    mb.quad([ex, yFl, B.maxZ], [ex, yFl, dw], [ex, yCe, dw], [ex, yCe, B.maxZ], 'wallIntUpper', 0.22);
    mb.quad([ex, dTop, dw], [ex, dTop, -dw], [ex, yCe, -dw], [ex, yCe, dw], 'wallIntUpperAlt', 0.22);
    const wingW = B.maxZ - dw;
    const wingC = (B.maxZ + dw) * 0.5;
    for (const s of [-1, 1]) {
      mb.box(ex + 0.012, 1.86, s * wingC, 0.024, 0.68, wingW, 'wallIntLowerAlt', 'wallBeam', 'wallIntLowerAlt', 0.18);
      mb.box(ex + 0.028, 2.22, s * wingC, 0.052, 0.06, wingW, 'wallBeam', 'steelDark', 'wallBeam', 0.36);
    }
    mb.box(ex + 0.028, 3.14, 0, 0.052, 0.09, B.maxZ * 2, 'ceilBeam', 'steelDark', 'ceilBeam', 0.36);
    mb.box(-8.57, 2.25, -0.465, 0.15, 1.48, 0.05, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(-8.57, 2.25, 0.465, 0.15, 1.48, 0.05, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(-8.57, 3.005, 0, 0.15, 0.05, 0.98, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(-8.57, 1.518, 0, 0.16, 0.024, 0.94, 'steelDark', 'steel', 'steelDark', 0.46);
  }
  // Front bulkhead (x = -1.16)
  {
    const ex = B.maxX;
    const dw = 0.44;
    const dTop = 2.98;
    mb.quad([ex, yFl, B.minZ], [ex, yFl, -dw], [ex, yCe, -dw], [ex, yCe, B.minZ], 'wallIntUpper', 0.22);
    mb.quad([ex, yFl, dw], [ex, yFl, B.maxZ], [ex, yCe, B.maxZ], [ex, yCe, dw], 'wallIntUpper', 0.22);
    mb.quad([ex, dTop, -dw], [ex, dTop, dw], [ex, yCe, dw], [ex, yCe, -dw], 'wallIntUpperAlt', 0.22);
    const wingW = B.maxZ - dw;
    const wingC = (B.maxZ + dw) * 0.5;
    for (const s of [-1, 1]) {
      mb.box(ex - 0.012, 1.86, s * wingC, 0.024, 0.68, wingW, 'wallIntLowerAlt', 'wallBeam', 'wallIntLowerAlt', 0.18);
      mb.box(ex - 0.028, 2.22, s * wingC, 0.052, 0.06, wingW, 'wallBeam', 'steelDark', 'wallBeam', 0.36);
    }
    mb.box(ex - 0.028, 3.14, 0, 0.052, 0.09, B.maxZ * 2, 'ceilBeam', 'steelDark', 'ceilBeam', 0.36);
    mb.box(-1.11, 2.25, -0.465, 0.15, 1.48, 0.05, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(-1.11, 2.25, 0.465, 0.15, 1.48, 0.05, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(-1.11, 3.005, 0, 0.15, 0.055, 0.98, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(-1.11, yFl + 0.008, 0, 0.14, 0.016, 0.9, 'steelDark', 'steel', 'steelDark', 0.5, true);
  }

  const ceilCuts = [B.minX, -7.12, -5.96, -4.84, -3.64, -2.48, B.maxX];
  for (let i = 0; i < ceilCuts.length - 1; i++) {
    mb.quad([ceilCuts[i], yCe, B.minZ], [ceilCuts[i + 1], yCe, B.minZ], [ceilCuts[i + 1], yCe, B.maxZ], [ceilCuts[i], yCe, B.maxZ], i % 2 === 0 ? 'ceilPanel' : 'ceilPanelAlt', 0.2);
  }
  for (const rx of [-8.28, -7.12, -5.96, -4.84, -3.64, -2.48, -1.32]) {
    mb.box(rx, yCe - 0.042, 0, 0.095, 0.084, B.maxZ * 2 - 0.04, 'ceilBeam', 'steelDark', 'ceilBeam', 0.34);
    for (const s of [-1, 1]) {
      mb.box(rx, yCe - 0.105, s * (B.maxZ - 0.09), 0.075, 0.08, 0.12, 'wallBeam', 'steelDark', 'wallBeam', 0.36);
    }
  }
  mb.box(-4.84, yCe - 0.022, 0, 5.2, 0.036, 0.048, 'steelDark', 'steel', 'steelDark', 0.48);

  // Furniture, lamps & coal sacks
  addWoodenCrate(mb, WAGON_OBSTACLES[0], 'crateWood', 'crateWoodLight');
  addWoodenCrate(mb, WAGON_OBSTACLES[1], 'crateWoodDark', 'crateWood');
  addWoodenCrate(mb, WAGON_OBSTACLES[2], 'crateWood', 'crateWoodLight');
  addWoodenCrate(mb, WAGON_OBSTACLES[3], 'crateWoodDark', 'crateWood');
  addMetalShelf(mb, WAGON_OBSTACLES[4], -1);
  addMetalShelf(mb, WAGON_OBSTACLES[5], 1);
  addBarrel(mb, WAGON_OBSTACLES[6], 'barrelTeal');
  addBarrel(mb, WAGON_OBSTACLES[7], 'barrelRust');
  addMaintenancePanel(mb, WAGON_OBSTACLES[8]);

  for (const lamp of [TRAIN_INTERIOR_LAMPS.wagonRear, TRAIN_INTERIOR_LAMPS.wagonFront]) {
    const [lx, ly, lz] = [lamp[0], 3.06, lamp[2]];
    mb.cylinder(lx, yCe - 0.025, lz, 0.09, 0.04, 'y', 'ceilBeam', 8, 0.4, null, true, true);
    mb.cylinder(lx, yCe - 0.075, lz, 0.026, 0.08, 'y', 'steelDark', 6, 0.45, null, true, true);
    mb.cylinder(lx, ly + 0.02, lz, 0.22, 0.09, 'y', 'lampShade', 10, 0.42, 0.08, false, false);
    mb.cylinder(lx, ly - 0.022, lz, 0.224, 0.014, 'y', 'brass', 10, 0.68, 0.218, true, true);
    mb.sphere(lx, ly - 0.03, lz, 0.092, 0.074, 0.092, 'lampGlow', 3, 8, 2.0);
  }
  for (const side of [-1, 1]) {
    for (const ax of [-6.54, -4.84, -3.06]) {
      mb.box(ax, 1.76, side * 1.06, 0.14, 0.045, 0.04, 'steelDark', 'steelLight', 'steelDark', 0.52);
    }
  }
  mb.box(-5.3, 1.62, 0.88, 0.46, 0.2, 0.28, 'barrelRust', 'orange', 'barrelRust', 0.38, true);
  mb.box(-5.3, 1.74, 0.88, 0.16, 0.035, 0.04, 'steelLight', 'steelLight', 'steelLight', 0.65);

  for (const s of COAL_SACKS_SPEC) {
    addCoalSackAt(mb, s.x, s.y, s.z);
  }
  return mb.toBufferGeometry();
}

export function buildLocomotiveExteriorGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();

  // Open mechanical railway gangway coupling & handrails
  mb.box(-0.455, 1.25, 0, 1.28, 0.14, 0.22, 'couple', 'steel', 'couple', 0.52);
  mb.box(-0.455, 1.28, 0, 0.36, 0.22, 0.38, 'steelDark', 'steelLight', 'steel', 0.58);
  mb.box(-0.96, 1.27, 0, 0.2, 0.24, 0.44, 'dark2', 'steel', 'dark2', 0.48);
  mb.box(0.06, 1.27, 0, 0.2, 0.24, 0.44, 'dark2', 'steel', 'dark2', 0.48);
  for (const s of [-1, 1]) {
    mb.cylinder(-0.95, 1.31, s * 0.76, 0.065, 0.2, 'x', 'steelDark', 8, 0.5);
    mb.cylinder(-0.83, 1.31, s * 0.76, 0.125, 0.045, 'x', 'steelLight', 10, 0.62);
    mb.cylinder(0.05, 1.31, s * 0.76, 0.065, 0.2, 'x', 'steelDark', 8, 0.5);
    mb.cylinder(-0.07, 1.31, s * 0.76, 0.125, 0.045, 'x', 'steelLight', 10, 0.62);
    mb.box(-0.82, 1.16, s * 0.34, 0.3, 0.045, 0.045, 'steelDark', 'steel', 'steelDark', 0.52);
    mb.box(-0.455, 1.06, s * 0.34, 0.46, 0.045, 0.045, 'ironRust', 'steel', 'ironRust', 0.5);
    mb.box(-0.09, 1.16, s * 0.34, 0.3, 0.045, 0.045, 'steelDark', 'steel', 'steelDark', 0.52);
    mb.box(-0.455, 0.98, s * 0.2, 0.56, 0.055, 0.055, 'hose', 'hose', 'hose', 0.16);
    mb.box(-0.74, 1.1, s * 0.2, 0.065, 0.24, 0.065, 'hose', 'hose', 'hose', 0.16);
    mb.box(-0.17, 1.1, s * 0.2, 0.065, 0.24, 0.065, 'hose', 'hose', 'hose', 0.16);
    mb.box(-0.92, 1.39, s * 0.34, 0.28, 0.14, 0.08, 'dark2', 'steel', 'dark2', 0.46);
    mb.box(0.02, 1.39, s * 0.34, 0.28, 0.14, 0.08, 'dark2', 'steel', 'dark2', 0.46);
    mb.box(-0.455, 1.43, s * 0.35, 1.24, 0.07, 0.06, 'steelDark', 'steel', 'steelDark', 0.46);
  }
  mb.box(-0.455, 1.485, 0, 1.28, 0.055, 0.84, 'dark2', 'steelDark', 'dark2', 0.44);
  for (const s of [-1, 1]) {
    mb.box(-0.455, 1.555, s * 0.415, 1.24, 0.075, 0.032, 'steelDark', 'steelLight', 'steelDark', 0.48);
    mb.box(-0.455, 1.96, s * 0.395, 1.24, 0.028, 0.028, 'steel', 'steelLight', 'steel', 0.56);
    if (s > 0) {
      mb.box(-0.455, 2.38, s * 0.395, 1.24, 0.034, 0.034, 'steelLight', 'steelLight', 'steel', 0.64);
      for (const px of [-0.98, -0.455, 0.07]) {
        mb.box(px, 1.95, s * 0.395, 0.032, 0.86, 0.032, 'steelDark', 'steel', 'steelDark', 0.5);
      }
    } else {
      mb.box(-0.66, 2.38, s * 0.395, 0.82, 0.034, 0.034, 'steelLight', 'steelLight', 'steel', 0.64);
      mb.box(-0.98, 1.95, s * 0.395, 0.032, 0.86, 0.032, 'steelDark', 'steel', 'steelDark', 0.5);
      mb.box(-0.25, 1.95, s * 0.395, 0.032, 0.86, 0.032, 'steelDark', 'steel', 'steelDark', 0.5);
      mb.box(0.07, 1.74, s * 0.395, 0.032, 0.44, 0.032, 'steelDark', 'steel', 'steelDark', 0.5);
    }
  }

  // Charcoal gasifier modification (reactor, pipes, cyclones, cooling fins, hopper lid)
  mb.box(-0.08, 1.44, -0.8, 0.6, 0.09, 0.68, 'dark2', 'steelDark', 'dark2', 0.44);
  mb.box(-0.28, 1.36, -0.78, 0.08, 0.22, 0.58, 'steelDark', 'steel', 'steelDark', 0.46);
  mb.box(0.12, 1.36, -0.78, 0.08, 0.22, 0.58, 'steelDark', 'steel', 'steelDark', 0.46);
  mb.box(-0.08, 1.34, -1.08, 0.56, 0.12, 0.08, 'steelDark', 'steel', 'steelDark', 0.48);
  mb.cylinder(-0.08, 1.67, -0.8, 0.255, 0.38, 'y', 'ironDark', 10, 0.44, null, true, false);
  mb.cylinder(-0.08, 2.14, -0.8, 0.268, 0.58, 'y', 'ironRust', 10, 0.42, null, true, false);
  mb.cylinder(-0.08, 2.49, -0.8, 0.255, 0.12, 'y', 'ironDark', 10, 0.46, 0.18, true, false);
  mb.cylinder(-0.08, 1.86, -0.8, 0.284, 0.045, 'y', 'weldSeam', 10, 0.56, null, true, false);
  mb.cylinder(-0.08, 2.39, -0.8, 0.284, 0.045, 'y', 'weldSeam', 10, 0.56, null, true, false);
  mb.box(-0.08, 1.62, -1.06, 0.22, 0.18, 0.045, 'dark2', 'steel', 'dark2', 0.46);
  mb.box(-0.08, 1.66, -1.085, 0.12, 0.032, 0.014, 'emberGlow', 'emberGlow', 'emberGlow', 1.2);
  mb.box(-0.04, 2.14, -0.62, 0.28, 0.18, 0.26, 'ironDark', 'steelDark', 'ironDark', 0.46);
  mb.box(-0.04, 2.22, -0.58, 0.24, 0.04, 0.22, 'darkRecess', 'charcoal', 'darkRecess', 0.16);
  // Closed hopper lid seated on throat (-0.15, 2.24, -0.58)
  mb.box(-0.07, 2.258, -0.58, 0.25, 0.036, 0.23, 'ironDark', 'steelDark', 'ironDark', 0.48);
  mb.box(0.01, 2.292, -0.58, 0.04, 0.038, 0.1, 'steelLight', 'steelLight', 'steel', 0.6);
  mb.cylinder(-0.15, 2.255, -0.58, 0.024, 0.2, 'z', 'weldSeam', 6, 0.52);

  mb.cylinder(0.14, 2.76, -0.98, 0.046, 0.96, 'y', 'ironDark', 8, 0.48, null, true, false);
  mb.cylinder(0.14, 3.22, -0.98, 0.072, 0.045, 'y', 'steelDark', 8, 0.52, null, true, false);
  mb.box(0.04, 2.34, -0.92, 0.24, 0.06, 0.06, 'ironDark', 'steelDark', 'ironDark', 0.48);
  mb.cylinder(1.38, 2.16, -1.22, 0.056, 2.94, 'x', 'ironRust', 8, 0.46);
  mb.box(-0.08, 2.22, -1.06, 0.12, 0.12, 0.34, 'ironDark', 'steelDark', 'ironDark', 0.46);
  for (const cx of [0.45, 1.38, 2.32]) {
    mb.box(cx, 2.16, -1.18, 0.06, 0.14, 0.1, 'steelDark', 'steelLight', 'steelDark', 0.54);
  }
  mb.cylinder(2.74, 2.24, 0, 0.052, 2.08, 'z', 'ironRust', 8, 0.48);
  for (const tz of [-0.78, 0.0, 0.78]) {
    mb.box(2.74, 2.24, tz, 0.09, 0.12, 0.06, 'steelDark', 'steelLight', 'steelDark', 0.54);
  }
  for (const s of [-1, 1]) {
    mb.cylinder(2.88, 2.06, s * 1.02, 0.155, 0.46, 'y', 'ironDark', 10, 0.46, null, true, false);
    mb.cylinder(2.88, 1.7, s * 1.02, 0.155, 0.28, 'y', 'ironRust', 10, 0.42, 0.055, true, false);
    mb.cylinder(2.88, 2.31, s * 1.02, 0.168, 0.045, 'y', 'weldSeam', 10, 0.56, null, true, false);
    mb.box(2.88, 2.16, s * 1.12, 0.1, 0.1, 0.16, 'ironDark', 'steelDark', 'ironDark', 0.46);
    for (const cy of [1.86, 2.0, 2.14]) {
      mb.cylinder(4.06, cy, s * 1.08, 0.036, 1.86, 'x', 'steelDark', 8, 0.52);
    }
    for (let fx = 3.24; fx <= 4.88; fx += 0.2) {
      mb.box(fx, 2.0, s * 1.08, 0.024, 0.36, 0.12, 'ironRust', 'steel', 'ironRust', 0.44);
    }
    mb.box(5.14, 1.98, s * 1.02, 0.28, 0.3, 0.19, 'dark2', 'steel', 'dark2', 0.46);
    mb.cylinder(5.14, 2.2, s * 1.02, 0.052, 0.16, 'y', 'brass', 8, 0.74, null, true, false);
    mb.box(5.14, 1.98, s * 0.92, 0.14, 0.12, 0.18, 'ironDark', 'steelDark', 'ironDark', 0.48);
  }

  // Blue diesel chassis, bogies & front hood
  addBogie(mb, 1.62);
  addBogie(mb, 5.93);
  mb.box(3.74, 1.34, 0, 7.42, 0.32, 2.66, 'dark', 'steel', 'dark', 0.42);
  mb.box(3.78, 0.98, 0, 2.3, 0.44, 1.76, 'dark2', 'steelDark', 'dark2', 0.38);
  mb.cylinder(3.78, 0.88, 0.94, 0.14, 1.65, 'x', 'steelDark', 8, 0.48);
  mb.cylinder(3.78, 0.88, -0.94, 0.14, 1.65, 'x', 'steelDark', 8, 0.48);

  mb.box(4.915, 1.76, 0, 4.61, 0.52, 2.08, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(4.83, 2.18, 0, 4.44, 0.36, 1.72, 'blue', 'blueLight', 'blue', 0.38);
  mb.box(4.82, 2.39, 0, 4.42, 0.06, 1.8, 'blueRoof', 'blueLight', 'blueRoof', 0.4);
  paintStackSoot(mb, 4.46, -0.32);
  paintStackSoot(mb, 5.58, -0.32);

  // Hollow cab exterior walls with real window cutouts
  const cabWT = 0.045;
  for (const side of [-1, 1]) {
    const cz = side * 1.1225;
    mb.box(1.39, 1.975, cz, 2.44, 0.97, cabWT, 'blueDark', 'blue', 'blueDark', 0.36);
    mb.box(1.39, 3.145, cz, 2.44, 0.25, cabWT, 'blueDark', 'blue', 'blueDark', 0.36);
    mb.box(0.445, 2.74, cz, 0.55, 0.56, cabWT, 'blueDark', 'blue', 'blueDark', 0.36);
    mb.box(1.475, 2.74, cz, 0.23, 0.56, cabWT, 'blueDark', 'blue', 'blueDark', 0.36);
    mb.box(2.29, 2.74, cz, 0.64, 0.56, cabWT, 'blueDark', 'blue', 'blueDark', 0.36);

    const zF = side * 1.158;
    for (const win of [[0.72, 1.36], [1.59, 1.97]]) {
      const cx = (win[0] + win[1]) * 0.5;
      const ww = win[1] - win[0];
      mb.box(cx, 2.445, zF, ww + 0.09, 0.045, 0.045, 'dark', 'steel', 'dark', 0.38);
      mb.box(cx, 3.035, zF, ww + 0.09, 0.045, 0.045, 'dark', 'steel', 'dark', 0.38);
      mb.box(win[0] - 0.025, 2.74, zF, 0.045, 0.62, 0.045, 'dark', 'dark2', 'dark', 0.36);
      mb.box(win[1] + 0.025, 2.74, zF, 0.045, 0.62, 0.045, 'dark', 'dark2', 'dark', 0.36);
    }
    mb.box(1.38, 3.1, side * 1.21, 1.64, 0.05, 0.14, 'blueRoof', 'blueLight', 'blueRoof', 0.42);
    mb.box(0.45, 2.24, side * 1.152, 0.44, 1.26, 0.028, 'blueEdge', 'blue', 'blueEdge', 0.3);
    mb.box(0.57, 2.2, side * 1.174, 0.05, 0.18, 0.028, 'steelLight', 'steelLight', 'steelLight', 0.65);
  }
  mb.box(2.5875, 1.965, 0, 0.045, 0.95, 2.29, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(2.5875, 3.165, 0, 0.045, 0.21, 2.29, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(2.5875, 2.75, -1.0125, 0.045, 0.62, 0.265, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(2.5875, 2.75, 1.0125, 0.045, 0.62, 0.265, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(2.625, 2.425, 0, 0.055, 0.05, 1.84, 'dark', 'steel', 'dark', 0.38);
  mb.box(2.625, 3.075, 0, 0.055, 0.05, 1.84, 'dark', 'steel', 'dark', 0.38);
  mb.box(2.625, 2.75, -0.9, 0.055, 0.68, 0.05, 'dark', 'dark2', 'dark', 0.38);
  mb.box(2.625, 2.75, 0.9, 0.055, 0.68, 0.05, 'dark', 'dark2', 'dark', 0.38);
  mb.box(2.625, 2.75, 0.0, 0.055, 0.64, 0.062, 'steel', 'steelLight', 'steel', 0.55);
  mb.box(2.69, 3.12, 0, 0.18, 0.05, 1.88, 'blueRoof', 'blueLight', 'blueRoof', 0.42);

  mb.box(0.1925, 2.38, -0.7925, 0.045, 1.78, 0.705, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(0.1925, 2.38, 0.7925, 0.045, 1.78, 0.705, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(0.1925, 3.125, 0.0, 0.045, 0.29, 0.88, 'blueDark', 'blue', 'blueDark', 0.36);
  mb.box(0.165, 2.25, -0.48, 0.06, 1.5, 0.08, 'dark2', 'steel', 'dark2', 0.38);
  mb.box(0.165, 2.25, 0.48, 0.06, 1.5, 0.08, 'dark2', 'steel', 'dark2', 0.38);
  mb.box(0.165, 3.01, 0.0, 0.06, 0.08, 1.04, 'dark2', 'steel', 'dark2', 0.38);
  mb.box(1.4, 3.35, 0, 2.68, 0.22, 2.58, 'blueRoof', 'roofLight', 'blueRoof', 0.38);

  for (const z of [-1.148, 1.148]) mb.box(1.39, 1.7, z, 2.44, 0.13, 0.032, 'stripe', 'cream', 'stripe', 0.45);
  for (const z of [-1.052, 1.052]) mb.box(4.92, 1.7, z, 4.58, 0.12, 0.03, 'stripe', 'cream', 'stripe', 0.45);

  mb.cylinder(3.46, 2.45, 0, 0.56, 0.07, 'y', 'dark2', 12, 0.45, null, true, false);
  mb.cylinder(3.46, 2.475, 0, 0.46, 0.035, 'y', 'darkRecess', 12, 0.15, null, true, false);
  mb.box(3.46, 2.495, 0, 0.88, 0.024, 0.055, 'steel', 'steelLight', 'steel', 0.55, true);
  mb.box(3.46, 2.495, 0, 0.055, 0.024, 0.88, 'steel', 'steelLight', 'steel', 0.55, true);

  for (const z of [-0.88, 0.88]) {
    const s = z > 0 ? 1 : -1;
    mb.box(4.36, 2.16, z, 1.94, 0.3, 0.048, 'darkRecess', 'dark', 'darkRecess', 0.2);
    for (let k = 0; k < 9; k++) mb.box(3.52 + k * 0.21, 2.16, z + s * 0.024, 0.065, 0.24, 0.032, 'steel', 'steelLight', 'steel', 0.52);
    mb.box(6.14, 2.16, z, 0.92, 0.28, 0.046, 'darkRecess', 'dark', 'darkRecess', 0.2);
    for (let k = 0; k < 4; k++) mb.box(5.8 + k * 0.22, 2.16, z + s * 0.022, 0.065, 0.22, 0.03, 'steel', 'steelLight', 'steel', 0.5);
    for (const px of [3.16, 5.48, 6.76]) mb.box(px, 2.15, z + s * 0.012, 0.055, 0.34, 0.036, 'blueEdge', 'blue', 'blueEdge', 0.3);
  }
  for (const z of [-1.28, 1.28]) {
    mb.box(4.82, 1.88, z, 4.55, 0.045, 0.045, 'steelLight', 'steelLight', 'steelLight', 0.62);
    for (const rx of [2.68, 3.75, 4.82, 5.9, 7.0]) mb.box(rx, 1.64, z, 0.045, 0.48, 0.045, 'steel', 'steelLight', 'steel', 0.55);
  }
  for (const x of [4.46, 5.58]) {
    mb.cylinder(x, 2.8, -0.32, 0.155, 0.78, 'y', 'dark2', 10, 0.45, null, true, false);
    mb.cylinder(x, 3.18, -0.32, 0.2, 0.09, 'y', 'steel', 10, 0.55, null, true, false);
    mb.cylinder(x, 3.225, -0.32, 0.125, 0.03, 'y', 'darkRecess', 10, 0.1, null, true, false);
  }
  mb.box(1.16, 3.49, 0.32, 0.16, 0.09, 0.22, 'dark2', 'steel', 'dark2', 0.45, true);
  mb.cylinder(1.36, 3.55, 0.26, 0.045, 0.44, 'x', 'gold', 8, 0.8, 0.095);
  mb.cylinder(1.28, 3.55, 0.38, 0.04, 0.34, 'x', 'brass', 8, 0.82, 0.082);
  mb.cylinder(2.02, 3.52, -0.58, 0.13, 0.2, 'y', 'gold', 9, 0.8, null, true, false);
  mb.sphere(2.02, 3.64, -0.58, 0.12, 0.1, 0.12, 'cream', 3, 6, 0.9);

  mb.prism([[6.87, 1.61], [7.48, 1.61], [7.3, 2.14], [6.89, 2.3]], -0.88, 0.88, 'blueDark', 0.36);
  mb.box(7.42, 1.3, 0, 0.3, 0.46, 2.34, 'dark', 'steel', 'dark', 0.42);
  mb.box(7.48, 1.64, 0, 0.08, 0.12, 1.88, 'stripe', 'cream', 'stripe', 0.45);
  mb.box(7.52, 1.92, 0, 0.09, 0.46, 1.56, 'darkRecess', 'steel', 'darkRecess', 0.25);
  for (let gy = -0.14; gy <= 0.15; gy += 0.1) mb.box(7.56, 1.92 + gy, 0, 0.04, 0.04, 1.44, 'steel', 'steelLight', 'steel', 0.55);
  mb.cylinder(7.56, 2.08, 0, 0.26, 0.15, 'x', 'gold', 12, 0.82);
  mb.cylinder(7.65, 2.08, 0, 0.18, 0.06, 'x', 'cream', 12, 0.95);
  mb.box(7.5, 1.02, 0, 0.68, 0.2, 2.06, 'dark2', 'steel', 'dark2', 0.42);
  for (const pz of [-0.78, -0.39, 0, 0.39, 0.78]) mb.box(7.66, 0.86, pz, 0.32, 0.22, 0.075, 'steelDark', 'steel', 'steelDark', 0.45);
  for (const z of [-0.8, 0.8]) mb.cylinder(7.66, 1.3, z, 0.12, 0.22, 'x', 'steelLight', 8, 0.58);
  for (const z of [-1.22, 1.22]) {
    mb.box(7.02, 1.56, z, 0.52, 0.09, 0.14, 'steelLight', 'steelLight', 'steel', 0.55);
    mb.box(1.17, 1.56, z, 0.44, 0.09, 0.14, 'steelLight', 'steelLight', 'steel', 0.55);
  }
  return mb.toBufferGeometry();
}

export function buildLocoExtGlassGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  for (const w of LOCO_WINDOWS) {
    if (w.side === 'front') {
      const x = 2.605;
      mb.quad([x, w.minY, w.maxZ], [x, w.minY, w.minZ], [x, w.maxY, w.minZ], [x, w.maxY, w.maxZ], 'window', 0.85);
      mb.quad([x + 0.012, w.maxY - 0.14, w.maxZ - 0.12], [x + 0.012, w.maxY - 0.14, w.minZ + 0.12], [x + 0.012, w.maxY - 0.07, w.minZ + 0.12], [x + 0.012, w.maxY - 0.07, w.maxZ - 0.12], 'windowGlint', 0.9);
    } else {
      const s = w.side === 'right' ? 1 : -1;
      const z = s * 1.125;
      if (s > 0) {
        mb.quad([w.minX, w.minY, z], [w.maxX, w.minY, z], [w.maxX, w.maxY, z], [w.minX, w.maxY, z], 'window', 0.85);
        mb.quad([w.minX + 0.06, w.maxY - 0.12, z + 0.012], [w.maxX - 0.08, w.maxY - 0.12, z + 0.012], [w.maxX - 0.08, w.maxY - 0.06, z + 0.012], [w.minX + 0.06, w.maxY - 0.06, z + 0.012], 'windowGlint', 0.9);
      } else {
        mb.quad([w.maxX, w.minY, z], [w.minX, w.minY, z], [w.minX, w.maxY, z], [w.maxX, w.maxY, z], 'window', 0.85);
        mb.quad([w.maxX - 0.08, w.maxY - 0.12, z - 0.012], [w.minX + 0.06, w.maxY - 0.12, z - 0.012], [w.minX + 0.06, w.maxY - 0.06, z - 0.012], [w.maxX - 0.08, w.maxY - 0.06, z - 0.012], 'windowGlint', 0.9);
      }
    }
  }
  return mb.toBufferGeometry();
}

export function buildLocoInteriorGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  const L = LOCO_INTERIOR_BOUNDS;
  const yFl = L.minY;
  const yCe = L.maxY;

  // Open gangway deck
  mb.quad([-1.16, yFl, 0.41], [0.25, yFl, 0.41], [0.25, yFl, -0.41], [-1.16, yFl, -0.41], 'gangwayFloor', 0.34);
  for (let gx = -1.04; gx <= 0.18; gx += 0.16) {
    mb.box(gx, yFl + 0.006, 0, 0.036, 0.012, 0.76, 'steelDark', 'steel', 'steelDark', 0.48, true);
  }
  mb.box(-1.05, yFl + 0.009, 0, 0.16, 0.014, 0.82, 'steel', 'steelLight', 'steel', 0.52, true);
  mb.box(0.14, yFl + 0.009, 0, 0.16, 0.014, 0.82, 'steel', 'steelLight', 'steel', 0.52, true);

  // Cab floor
  mb.quad([L.minX, yFl, L.maxZ], [L.maxX, yFl, L.maxZ], [L.maxX, yFl, L.minZ], [L.minX, yFl, L.minZ], 'cabDeck', 0.28);
  mb.box(1.12, yFl + 0.005, 0, 1.62, 0.01, 0.88, 'gangwayFloor', 'gangwayFloor', 'gangwayFloor', 0.32, true);
  for (const fx of [0.55, 1.05, 1.55]) {
    mb.box(fx, yFl + 0.008, 0, 0.05, 0.012, 2.04, 'steelDark', 'steel', 'steelDark', 0.45, true);
  }
  for (const s of [-1, 1]) {
    mb.box(1.39, yFl + 0.042, s * (L.maxZ - 0.018), L.maxX - L.minX, 0.084, 0.036, 'wallBeam', 'steelDark', 'wallBeam', 0.36, true);
  }

  // Cab side walls
  const cabSideQuad = (x0: number, x1: number, y0: number, y1: number, side: number, color: string, spec: number) => {
    const z = side * L.maxZ;
    if (side > 0) mb.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], color, spec);
    else mb.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, spec);
  };
  const wy0 = 2.46;
  const wy1 = 3.02;
  for (const s of [-1, 1]) {
    cabSideQuad(L.minX, L.maxX, yFl, wy0, s, 'cabWallLower', 0.2);
    cabSideQuad(L.minX, L.maxX, wy1, yCe, s, 'cabWallUpper', 0.26);
    cabSideQuad(L.minX, 0.72, wy0, wy1, s, 'cabWallUpper', 0.26);
    cabSideQuad(1.36, 1.59, wy0, wy1, s, 'cabWallUpper', 0.26);
    cabSideQuad(1.97, L.maxX, wy0, wy1, s, 'cabWallUpper', 0.26);
    mb.box(1.39, 2.435, s * (L.maxZ - 0.022), L.maxX - L.minX, 0.055, 0.044, 'wallBeam', 'steel', 'wallBeam', 0.4);
    mb.box(1.39, 3.175, s * (L.maxZ - 0.026), L.maxX - L.minX, 0.085, 0.052, 'ceilBeam', 'steelDark', 'ceilBeam', 0.36);
    for (const win of [[0.72, 1.36], [1.59, 1.97]]) {
      const cx = (win[0] + win[1]) * 0.5;
      const ww = win[1] - win[0];
      const zm = s * 1.102;
      mb.box(cx, wy0 - 0.02, zm, ww + 0.06, 0.042, 0.11, 'wallBeam', 'steel', 'wallBeam', 0.42);
      mb.box(cx, wy1 + 0.02, zm, ww + 0.06, 0.042, 0.11, 'wallBeam', 'steelDark', 'wallBeam', 0.38);
      mb.box(win[0] - 0.02, 2.74, zm, 0.042, 0.58, 0.11, 'wallBeam', 'steelDark', 'wallBeam', 0.38);
      mb.box(win[1] + 0.02, 2.74, zm, 0.042, 0.58, 0.11, 'wallBeam', 'steelDark', 'wallBeam', 0.38);
    }
    for (const vx of [0.29, 1.475, 2.49]) {
      mb.box(vx, (yFl + yCe) * 0.5, s * (L.maxZ - 0.026), 0.068, yCe - yFl, 0.052, 'wallBeam', 'steelDark', 'wallBeam', 0.36);
    }
  }

  // Rear cab wall with doorway
  {
    const ex = L.minX;
    const dw = 0.44;
    const dTop = 2.98;
    mb.quad([ex, yFl, L.maxZ], [ex, yFl, dw], [ex, yCe, dw], [ex, yCe, L.maxZ], 'cabWallUpper', 0.24);
    mb.quad([ex, yFl, -dw], [ex, yFl, L.minZ], [ex, yCe, L.minZ], [ex, yCe, -dw], 'cabWallUpper', 0.24);
    mb.quad([ex, dTop, dw], [ex, dTop, -dw], [ex, yCe, -dw], [ex, yCe, dw], 'cabWallUpper', 0.24);
    const wingW = L.maxZ - dw;
    const wingC = (L.maxZ + dw) * 0.5;
    for (const s of [-1, 1]) {
      mb.box(ex + 0.012, 1.96, s * wingC, 0.024, 0.88, wingW, 'cabWallLower', 'wallBeam', 'cabWallLower', 0.2);
      mb.box(ex + 0.055, 2.32, s * 0.54, 0.032, 0.54, 0.032, 'brass', 'gold', 'brass', 0.7);
    }
    mb.box(0.22, 2.25, -0.465, 0.14, 1.48, 0.05, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(0.22, 2.25, 0.465, 0.14, 1.48, 0.05, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(0.22, 3.005, 0, 0.14, 0.055, 0.98, 'ceilBeam', 'steelDark', 'ceilBeam', 0.42);
    mb.box(0.22, yFl + 0.008, 0, 0.14, 0.016, 0.9, 'steelDark', 'steel', 'steelDark', 0.5, true);
  }

  // Front panoramic windshield bulkhead
  {
    const fx = L.maxX;
    const fwy0 = 2.44;
    const fwy1 = 3.06;
    const fwz = 0.88;
    mb.quad([fx, yFl, L.minZ], [fx, yFl, L.maxZ], [fx, fwy0, L.maxZ], [fx, fwy0, L.minZ], 'cabWallLower', 0.22);
    mb.quad([fx, fwy1, L.minZ], [fx, fwy1, L.maxZ], [fx, yCe, L.maxZ], [fx, yCe, L.minZ], 'cabWallUpper', 0.24);
    mb.quad([fx, fwy0, L.minZ], [fx, fwy0, -fwz], [fx, fwy1, -fwz], [fx, fwy1, L.minZ], 'cabWallUpper', 0.24);
    mb.quad([fx, fwy0, fwz], [fx, fwy0, L.maxZ], [fx, fwy1, L.maxZ], [fx, fwy1, fwz], 'cabWallUpper', 0.24);
    mb.box(2.575, fwy0 - 0.022, 0, 0.12, 0.046, 1.82, 'wallBeam', 'steel', 'wallBeam', 0.44);
    mb.box(2.575, fwy1 + 0.022, 0, 0.12, 0.046, 1.82, 'wallBeam', 'steelDark', 'wallBeam', 0.4);
    mb.box(2.575, 2.75, -0.9, 0.12, 0.66, 0.046, 'wallBeam', 'steelDark', 'wallBeam', 0.4);
    mb.box(2.575, 2.75, 0.9, 0.12, 0.66, 0.046, 'wallBeam', 'steelDark', 'wallBeam', 0.4);
    mb.box(2.575, 2.75, 0.0, 0.11, 0.64, 0.056, 'wallBeam', 'steel', 'wallBeam', 0.48);
    for (const vz of [-0.44, 0.44]) {
      mb.box(2.49, 3.035, vz, 0.08, 0.055, 0.64, 'dark2', 'steelDark', 'dark2', 0.32);
    }
  }

  // Cab ceiling & warm lamp
  mb.quad([L.minX, yCe, L.minZ], [L.maxX, yCe, L.minZ], [L.maxX, yCe, L.maxZ], [L.minX, yCe, L.maxZ], 'ceilPanel', 0.22);
  for (const rx of [0.68, 1.38, 2.08]) {
    mb.box(rx, yCe - 0.038, 0, 0.085, 0.076, L.maxZ * 2 - 0.04, 'ceilBeam', 'steelDark', 'ceilBeam', 0.34);
  }
  mb.box(1.38, yCe - 0.02, 0, 1.7, 0.032, 0.044, 'steelDark', 'steel', 'steelDark', 0.46);
  const [clx, cly, clz] = TRAIN_INTERIOR_LAMPS.cab;
  mb.cylinder(clx, yCe - 0.024, clz, 0.085, 0.04, 'y', 'ceilBeam', 8, 0.4, null, true, true);
  mb.cylinder(clx, yCe - 0.072, clz, 0.024, 0.075, 'y', 'steelDark', 6, 0.45, null, true, true);
  mb.cylinder(clx, cly + 0.02, clz, 0.2, 0.08, 'y', 'lampShade', 10, 0.42, 0.075, false, false);
  mb.cylinder(clx, cly - 0.018, clz, 0.204, 0.014, 'y', 'brass', 10, 0.68, 0.198, true, true);
  mb.sphere(clx, cly - 0.026, clz, 0.086, 0.068, 0.086, 'lampGlow', 3, 8, 2.0);

  // Control console, gauges, notebook, drive lever, radio
  mb.box(2.26, 1.87, 0, 0.52, 0.7, 2.04, 'cabConsole', 'cabConsoleTop', 'cabConsole', 0.36, true);
  mb.box(2.24, 2.245, 0, 0.56, 0.055, 2.06, 'steelDark', 'cabConsoleTop', 'steelDark', 0.44);
  mb.box(2.38, 2.332, 0, 0.26, 0.125, 1.76, 'dark2', 'steelDark', 'dark2', 0.42);
  for (const pz of [-0.62, 0, 0.62]) {
    mb.box(1.995, 1.86, pz, 0.022, 0.52, 0.48, 'darkRecess', 'steelDark', 'darkRecess', 0.24);
    mb.box(1.982, 1.98, pz + 0.16, 0.018, 0.08, 0.025, 'steelLight', 'steelLight', 'steel', 0.6);
  }
  for (const gz of [-0.22, 0.0, 0.22]) {
    mb.cylinder(2.242, 2.335, gz, 0.048, 0.02, 'x', 'brass', 12, 0.72);
    mb.cylinder(2.23, 2.335, gz, 0.038, 0.01, 'x', 'cream', 12, 0.88);
    mb.box(2.222, 2.342, gz + 0.008, 0.006, 0.028, 0.008, 'panelRed', 'panelRed', 'panelRed', 0.4);
  }
  mb.box(2.22, 2.31, -0.52, 0.024, 0.034, 0.034, 'panelGreen', 'panelGreen', 'panelGreen', 2.0);
  mb.box(2.22, 2.31, -0.45, 0.024, 0.034, 0.034, 'panelAmber', 'panelAmber', 'panelAmber', 2.0);
  mb.box(2.22, 2.31, -0.38, 0.024, 0.034, 0.034, 'panelRed', 'panelRed', 'panelRed', 0.65);
  for (let k = 0; k < 4; k++) {
    mb.box(2.14, 2.285, -0.54 + k * 0.06, 0.028, 0.032, 0.016, 'steelLight', 'steelLight', 'steel', 0.62);
  }
  mb.box(2.14, 2.3, 0.56, 0.24, 0.07, 0.34, 'dark2', 'steel', 'dark2', 0.46);
  mb.box(2.12, 2.34, 0.48, 0.16, 0.025, 0.042, 'steelDark', 'steel', 'steelDark', 0.5);
  mb.box(2.19, 2.356, 0.48, 0.022, 0.012, 0.044, 'panelGreen', 'panelGreen', 'panelGreen', 1.1);
  mb.box(2.05, 2.356, 0.48, 0.022, 0.012, 0.044, 'panelRed', 'panelRed', 'panelRed', 0.9);
  // Drive lever in resting ALTO position
  mb.cylinder(2.09, 2.43, 0.48, 0.017, 0.19, 'y', 'brass', 8, 0.76, null, true, false);
  mb.cylinder(2.06, 2.52, 0.48, 0.026, 0.11, 'z', 'dark', 8, 0.42);
  mb.sphere(2.06, 2.52, 0.535, 0.022, 0.022, 0.022, 'brass', 2, 6, 0.75);
  mb.sphere(2.06, 2.52, 0.425, 0.022, 0.022, 0.022, 'brass', 2, 6, 0.75);

  mb.cylinder(2.16, 2.38, 0.63, 0.016, 0.15, 'y', 'steelLight', 8, 0.68, null, true, false);
  mb.sphere(2.16, 2.46, 0.63, 0.032, 0.032, 0.032, 'panelRed', 3, 8, 0.5);
  mb.box(2.08, 2.345, 0.38, 0.09, 0.025, 0.025, 'gold', 'brass', 'gold', 0.75);

  // Manuscript notebook & pencil
  mb.box(2.08, 2.281, -0.14, 0.19, 0.014, 0.24, 'bookCover', 'bookCover', 'bookCover', 0.16);
  mb.box(2.08, 2.292, -0.14, 0.175, 0.012, 0.22, 'bookPage', 'bookPage', 'bookPage', 0.12);
  mb.box(2.08, 2.299, -0.14, 0.17, 0.004, 0.012, 'bookCover', 'bookCover', 'bookCover', 0.18);
  mb.cylinder(2.05, 2.286, 0.02, 0.008, 0.14, 'x', 'gold', 6, 0.55);

  mb.box(2.14, 2.32, -0.78, 0.22, 0.11, 0.28, 'dark2', 'steelDark', 'dark2', 0.42);
  mb.box(2.03, 2.32, -0.78, 0.02, 0.07, 0.18, 'darkRecess', 'dark', 'darkRecess', 0.2);
  mb.box(2.02, 2.33, -0.83, 0.018, 0.022, 0.022, 'panelGreen', 'panelGreen', 'panelGreen', 2.0);

  // Driver's seat
  const sx = 1.42;
  const sz = 0.76;
  mb.cylinder(sx, yFl + 0.025, sz, 0.16, 0.05, 'y', 'steelDark', 10, 0.45, null, true, false);
  mb.cylinder(sx, yFl + 0.19, sz, 0.055, 0.32, 'y', 'steel', 8, 0.52, null, true, true);
  mb.box(sx, yFl + 0.37, sz, 0.42, 0.08, 0.42, 'seatLeather', 'seatLeather', 'seatLeather', 0.16);
  mb.box(sx - 0.17, yFl + 0.57, sz, 0.08, 0.38, 0.4, 'seatLeather', 'seatLeather', 'seatLeather', 0.16);
  for (const dz of [-0.21, 0.21]) {
    mb.box(sx - 0.02, yFl + 0.49, sz + dz, 0.28, 0.04, 0.04, 'dark2', 'steel', 'dark2', 0.38);
  }

  // Rear-left electrical cabinet
  mb.box(0.465, 1.97, -0.825, 0.41, 0.9, 0.43, 'shelfMetal', 'steel', 'dark2', 0.42, true);
  mb.box(0.675, 1.98, -0.825, 0.018, 0.74, 0.33, 'darkRecess', 'dark', 'darkRecess', 0.22);
  mb.box(0.685, 2.24, -0.825, 0.016, 0.05, 0.26, 'panelAmber', 'gold', 'panelAmber', 0.45);
  mb.box(0.688, 1.96, -0.71, 0.024, 0.1, 0.026, 'brass', 'gold', 'brass', 0.72);

  return mb.toBufferGeometry();
}

export function buildWheelSetGeometry(): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  mb.cylinder(0, 0, 0, 0.085, 1.92, 'z', 'dark2', 8, 0.45, null, true, true);
  for (const side of [-1, 1]) {
    const cz = side * 0.96;
    mb.cylinder(0, 0, cz - side * 0.11, 0.575, 0.06, 'z', 'steelDark', 12, 0.55);
    mb.cylinder(0, 0, cz + side * 0.01, 0.535, 0.26, 'z', 'wheel', 12, 0.62);
    const zOut = cz + side * 0.165;
    mb.cylinder(0, 0, zOut, 0.43, 0.045, 'z', 'rim', 12, 0.72, null, side > 0, side < 0);
    mb.cylinder(0, 0, zOut + side * 0.022, 0.32, 0.032, 'z', 'dark2', 10, 0.35, null, side > 0, side < 0);
    mb.cylinder(0, 0, zOut + side * 0.042, 0.115, 0.046, 'z', 'steelLight', 10, 0.75, null, side > 0, side < 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tx = -sa;
      const ty = ca;
      const w = 0.044;
      const pz = zOut + side * 0.056;
      const p = (r: number, t: number): Vec3 => [ca * r + tx * t, sa * r + ty * t, pz];
      mb.quad(p(0.11, -w), p(0.42, -w), p(0.42, w), p(0.11, w), 'steel', 0.58);
    }
    mb.cylinder(0.32, 0, zOut + side * 0.076, 0.062, 0.036, 'z', 'brass', 8, 0.85, null, side > 0, side < 0);
  }
  return mb.toBufferGeometry();
}

// ============================================================================
// Seated mechanic skeleton (baked into the exact MECHANIC_POSES.seated pose)
// ============================================================================
const MECHANIC_COLORS = {
  ivory: '#c5b59b',
  boneLight: '#dbccb0',
  boneShadow: '#9a886d',
  socket: '#302824',
  cloth: '#465964',
  clothFade: '#657581',
  clothDark: '#34444c',
  thread: '#929487',
  shirt: '#8b826f',
  grease: '#393c3a',
  leather: '#504039',
  leatherFade: '#6d5950',
  sole: '#332c29',
} as const;

const MECHANIC_JOINT = {
  pelvis: 0, spine: 1, torso: 2, neck: 3, skull: 4, jaw: 5,
  leftArm: 6, leftForearm: 7, leftHand: 8,
  rightArm: 9, rightForearm: 10, rightHand: 11,
  leftThigh: 12, leftShin: 13, leftBoot: 14,
  rightThigh: 15, rightShin: 16, rightBoot: 17,
} as const;

const MECHANIC_DIM = { thigh: 0.337, shin: 0.323, upperArm: 0.231, forearm: 0.198 };

function writeJointMatrix(m: Float32Array, x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0): void {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  m[0] = cy * cp; m[1] = sp; m[2] = sy * cp; m[3] = 0;
  m[4] = -cy * sp * cr - sy * sr; m[5] = cp * cr; m[6] = -sy * sp * cr + cy * sr; m[7] = 0;
  m[8] = cy * sp * sr - sy * cr; m[9] = -cp * sr; m[10] = sy * sp * sr + cy * cr; m[11] = 0;
  m[12] = x; m[13] = y; m[14] = z; m[15] = 1;
}

function mulMat4(out: Float32Array, a: Float32Array, b: Float32Array): void {
  for (let c = 0; c < 4; c++) {
    const o = c * 4;
    const b0 = b[o];
    const b1 = b[o + 1];
    const b2 = b[o + 2];
    const b3 = b[o + 3];
    out[o] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[o + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[o + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[o + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}

function mechanicBone(mb: TrainMeshBuilder, length: number, radius: number, width = radius): void {
  const c = MECHANIC_COLORS;
  mb.ferLoft(
    [
      [-length - 0.015, radius * 0.67, width * 0.81],
      [-length + 0.016, radius * 1.19, width * 1.29],
      [-length * 0.62, radius * 0.66, width * 0.76],
      [-length * 0.27, radius * 0.77, width * 0.82],
      [-0.014, radius * 1.26, width * 1.25],
      [0.014, radius * 0.87, width * 0.86],
    ],
    6,
    (_, side) => (side === 4 ? c.boneShadow : c.ivory)
  );
}

function buildMechanicPart(joint: number): number[] {
  const mb = new TrainMeshBuilder();
  const c = MECHANIC_COLORS;
  const j = MECHANIC_JOINT;
  const d = MECHANIC_DIM;

  if (joint === j.pelvis) {
    for (const side of [-1, 1]) mb.sphere(-0.018, 0.005, side * 0.086, 0.075, 0.076, 0.065, c.boneShadow, 3, 7);
    mb.ferLoft(
      [
        [-0.102, 0.051, 0.093, 0.002, 0.065],
        [-0.054, 0.065, 0.133, -0.004, 0.093],
        [0.015, 0.077, 0.132, -0.005, 0.087],
        [0.069, 0.068, 0.108, -0.007, 0.077],
      ],
      9,
      (band, side) => (side === 2 || side === 6 ? c.clothFade : band === 0 ? c.clothDark : c.cloth)
    );
    mb.box(0.065, 0.051, 0, 0.03, 0.02, 0.142, c.leather, c.leatherFade);
    mb.box(0.083, 0.052, 0.016, 0.01, 0.021, 0.026, '#897c67');
  } else if (joint === j.spine) {
    for (const y of [-0.008, 0.02, 0.047, 0.073]) mb.box(-0.026, y, 0, 0.06, 0.02, 0.047, c.boneShadow, c.ivory);
    mb.ferLoft([[-0.006, 0.057, 0.102, -0.007, 0.076], [0.074, 0.058, 0.108, -0.007, 0.07]], 8, c.clothDark);
  } else if (joint === j.torso) {
    for (let i = 0; i < 5; i++) {
      const y = 0.04 + i * 0.038;
      const halfWidth = [0.084, 0.114, 0.128, 0.131, 0.116][i];
      mb.box(-0.06, y + 0.007, 0, 0.041, 0.025, 0.042, c.boneShadow, c.ivory);
      for (const side of [-1, 1]) {
        const curve: Vec3[] = [
          [-0.061, y + 0.009, 0.015 * side],
          [-0.042, y + 0.01, halfWidth * 0.65 * side],
          [0.009, y + 0.004, halfWidth * side],
          [0.064, y - 0.008, halfWidth * 0.67 * side],
          [0.084, y - 0.015, 0.012 * side],
        ];
        for (let k = 0; k < curve.length - 1; k++) {
          const a = curve[k];
          const b = curve[k + 1];
          const w = 0.0065 + (i < 2 ? 0.001 : 0);
          const n = norm3([b[2] - a[2], 0, a[0] - b[0]]);
          const p: Vec3 = [a[0] + n[0] * w, a[1], a[2] + n[2] * w];
          const q: Vec3 = [b[0] + n[0] * w, b[1], b[2] + n[2] * w];
          const atop: Vec3 = [a[0], a[1] + w, a[2]];
          const btop: Vec3 = [b[0], b[1] + w, b[2]];
          const abot: Vec3 = [a[0], a[1] - w, a[2]];
          const bbot: Vec3 = [b[0], b[1] - w, b[2]];
          mb.quad(atop, p, q, btop, c.boneLight);
          mb.quad(p, abot, bbot, q, c.ivory);
          mb.quad(atop, btop, bbot, abot, c.boneShadow);
        }
      }
    }
    mb.ferLoft(
      [
        [0.025, 0.01, 0.01, 0.077],
        [0.109, 0.011, 0.016, 0.086],
        [0.182, 0.013, 0.022, 0.072],
        [0.208, 0.01, 0.02, 0.06],
      ],
      6,
      c.ivory
    );
    for (const side of [-1, 1]) {
      const a: Vec3 = [0.055, 0.208, 0.01 * side];
      const b: Vec3 = [-0.01, 0.239, 0.143 * side];
      mb.quad([a[0], a[1] - 0.009, a[2]], a, b, [b[0], b[1] - 0.009, b[2]], c.boneLight);
    }
    const rings = [
      [-0.037, 0.086, 0.104, 0.43],
      [0.034, 0.102, 0.128, 0.45],
      [0.116, 0.103, 0.139, 0.77],
      [0.197, 0.102, 0.148, 0.92],
      [0.245, 0.068, 0.148, 0.75],
      [0.269, 0.049, 0.07, 0.67],
    ];
    const sides = 10;
    const fabric: Vec3[][] = rings.map(([y, depth, width, opening], k) =>
      Array.from({ length: sides + 1 }, (_, i) => {
        const a = opening + ((2 * Math.PI - 2 * opening) * i) / sides;
        const tear = i === 0 || i === sides ? (rand(528 + k, i) - 0.5) * 0.024 : 0;
        return [Math.cos(a) * depth - 0.007, y + tear, Math.sin(a) * width] as Vec3;
      })
    );
    for (let k = 0; k < fabric.length - 1; k++) {
      for (let i = 0; i < sides; i++) {
        const color = i === 0 || i === 9 ? c.clothFade : i === 4 || i === 5 ? c.clothDark : c.cloth;
        mb.quad(fabric[k][i], fabric[k + 1][i], fabric[k + 1][i + 1], fabric[k][i + 1], color);
      }
    }
    for (const side of [-1, 1]) {
      mb.tri([0.051, 0.264, 0.043 * side], [0.074, 0.235, 0.097 * side], [0.068, 0.192, 0.103 * side], c.shirt);
      mb.tri([-0.071, 0.173, 0.107 * side], [-0.096, 0.128, 0.06 * side], [-0.079, 0.154, 0.098 * side], c.grease);
    }
    mb.quad([0.071, 0.104, 0.104], [0.073, 0.165, 0.105], [0.028, 0.165, 0.137], [0.03, 0.12, 0.136], c.clothDark);
    mb.tri([0.073, 0.167, 0.104], [0.029, 0.169, 0.138], [0.05, 0.156, 0.13], c.thread);
  } else if (joint === j.neck) {
    for (const y of [0.004, 0.024, 0.046]) mb.sphere(-0.006, y, 0, 0.028, 0.013, 0.024, c.boneShadow, 2, 6);
  } else if (joint === j.skull) {
    mb.ferLoft(
      [
        [0.013, 0.056, 0.04, 0.017, 0.035],
        [0.043, 0.067, 0.062, 0.007, 0.067],
        [0.079, 0.073, 0.071, 0, 0.084],
        [0.111, 0.069, 0.07, -0.006, 0.085],
        [0.152, 0.064, 0.059, -0.012, 0.07],
        [0.18, 0.038, 0.039, -0.015, 0.046],
        [0.188, 0.015, 0.022, -0.015, 0.024],
      ],
      12,
      (band, panel) => (band === 0 ? c.boneShadow : band === 4 || panel === 1 || panel === 10 ? c.boneLight : c.ivory)
    );
    for (const side of [-1, 1]) {
      const z = 0.031 * side;
      const ring: Vec3[] = [
        [0.073, 0.107, z - 0.018],
        [0.073, 0.114, z + 0.011],
        [0.06, 0.101, z + 0.022],
        [0.067, 0.081, z + 0.016],
        [0.08, 0.075, z - 0.003],
        [0.079, 0.086, z - 0.019],
      ];
      if (side < 0) {
        for (const p of ring) p[2] = 2 * z - p[2];
        ring.reverse();
      }
      const inset: Vec3[] = ring.map((p) => [p[0] - 0.002, 0.092 + (p[1] - 0.092) * 0.81, z + (p[2] - z) * 0.79]);
      for (let i = 0; i < ring.length; i++) {
        const k = (i + 1) % ring.length;
        mb.quad(ring[i], ring[k], inset[k], inset[i], i < 2 ? c.boneLight : c.boneShadow);
        mb.tri([0.082, 0.093, z], inset[i], inset[k], c.socket);
      }
    }
    mb.tri([0.083, 0.087, 0], [0.087, 0.062, -0.012], [0.087, 0.062, 0.012], c.socket);
    mb.quad([0.081, 0.098, -0.004], [0.082, 0.087, -0.01], [0.087, 0.068, 0], [0.082, 0.087, 0.009], c.boneLight);
    mb.box(0.074, 0.038, 0, 0.021, 0.018, 0.053, c.boneShadow);
    for (let i = -2; i <= 2; i++) {
      mb.box(0.084 - i * i * 0.001, 0.03, i * 0.009, 0.012, 0.008, 0.007, i === -1 ? c.ivory : c.boneLight);
    }
  } else if (joint === j.jaw) {
    mb.ferLoft(
      [
        [-0.036, 0.033, 0.026, 0.02, 0.029],
        [-0.026, 0.048, 0.044, 0.013, 0.036],
        [-0.009, 0.044, 0.045, 0.013, 0.027],
      ],
      9,
      (band, side) => (side === 4 || band === 0 ? c.boneShadow : c.ivory)
    );
    for (const side of [-1, 1]) mb.sphere(0.002, -0.008, side * 0.048, 0.016, 0.017, 0.012, c.ivory, 2, 6);
  } else if (joint === j.leftArm || joint === j.rightArm) {
    const side = joint === j.leftArm ? -1 : 1;
    mechanicBone(mb, d.upperArm, 0.017, 0.019);
    const opening = side < 0 ? 0.153 : 0.119;
    mb.ferLoft(
      [
        [-opening, 0.03, 0.034, 0.003],
        [-0.086, 0.043, 0.045],
        [-0.024, 0.052, 0.048],
        [0.024, 0.039, 0.04],
      ],
      7,
      (band, panel) => (panel === 2 ? c.clothFade : band === 0 ? c.clothDark : c.cloth)
    );
    mb.tri([0.034, -opening + 0.016, -0.017], [0.03, -opening - 0.035, 0.006], [0.035, -opening + 0.009, 0.022], c.clothFade);
  } else if (joint === j.leftForearm || joint === j.rightForearm) {
    mechanicBone(mb, d.forearm, 0.013, 0.014);
    mb.cylinder(0.006, -d.forearm * 0.48, 0.021, 0.008, d.forearm * 0.9, 'y', c.boneShadow, 6, 0.03, 0.009);
    mb.ferLoft([[-0.07, 0.025, 0.03, -0.004], [0.012, 0.03, 0.032]], 6, c.clothFade);
  } else if (joint === j.leftHand || joint === j.rightHand) {
    const side = joint === j.leftHand ? -1 : 1;
    mb.ferLoft([[-0.05, 0.011, 0.025, 0.012], [-0.026, 0.017, 0.027], [-0.002, 0.017, 0.021]], 6, c.ivory);
    for (const z of [-0.017, -0.005, 0.008, 0.02]) {
      const len = 0.031 - Math.abs(z) * 0.32;
      mb.box(0.02, -0.048 - len * 0.5, z, 0.012, len, 0.007, c.ivory, c.boneLight);
    }
    mb.sphere(0.014, -0.034, -side * 0.027, 0.014, 0.02, 0.009, c.boneShadow, 2, 6);
  } else if (joint === j.leftThigh || joint === j.rightThigh) {
    const side = joint === j.leftThigh ? -1 : 1;
    mechanicBone(mb, d.thigh, 0.028, 0.03);
    const cuff = side < 0 ? d.thigh * 0.86 : d.thigh * 0.73;
    mb.ferLoft(
      [
        [-cuff, 0.044, 0.05, 0.003],
        [-0.202, 0.052, 0.061, -0.004],
        [-0.075, 0.064, 0.069, -0.007],
        [0.029, 0.053, 0.061],
      ],
      8,
      (band, panel) => (panel === 2 ? c.clothFade : band === 0 ? c.clothDark : c.cloth)
    );
    mb.tri([0.043, -cuff + 0.012, -0.014], [0.032, -cuff - 0.028, 0.014], [0.052, -cuff + 0.025, 0.027], c.clothFade);
  } else if (joint === j.leftShin || joint === j.rightShin) {
    const side = joint === j.leftShin ? -1 : 1;
    mechanicBone(mb, d.shin, 0.018, 0.021);
    mb.sphere(0.02, 0.008, 0, 0.029, 0.032, 0.031, c.boneLight, 3, 7);
    mb.cylinder(-0.01, -d.shin * 0.51, side * 0.02, 0.009, d.shin * 0.79, 'y', c.boneShadow, 5, 0.01);
    const cuff = side < 0 ? 0.225 : 0.177;
    mb.ferLoft(
      [
        [-d.shin + 0.008, 0.029, 0.036, 0.003],
        [-cuff, 0.042, 0.045, -0.009],
        [-cuff + 0.05, 0.041, 0.046, -0.006],
      ],
      7,
      c.cloth
    );
    mb.tri([0.034, -cuff - 0.002, -0.019], [0.022, -cuff + 0.075, -0.01], [0.038, -cuff + 0.019, 0.018], c.clothFade);
  } else {
    // Boot
    mb.ferLoft(
      [
        [-0.067, 0.097, 0.055, 0.032, 0.084],
        [-0.049, 0.106, 0.054, 0.032, 0.085],
        [-0.024, 0.096, 0.051, 0.032, 0.077],
        [0.012, 0.07, 0.045, 0.015, 0.066],
        [0.079, 0.042, 0.044, -0.003, 0.041],
      ],
      9,
      (band, panel) => (band === 0 ? c.sole : panel === 0 || panel === 8 ? c.leatherFade : c.leather)
    );
    for (const [x, y] of [[0.061, 0.01], [0.079, 0.001]]) mb.box(x, y, 0, 0.01, 0.006, 0.034, c.thread);
  }
  return mb.data;
}

export function buildSeatedMechanicGeometry(): THREE.BufferGeometry {
  const j = MECHANIC_JOINT;
  const d = MECHANIC_DIM;
  const seatedAngles: Record<number, [number, number, number]> = {
    [j.pelvis]: [0.018, 0, 0],
    [j.spine]: [-0.116, 0, -0.025],
    [j.torso]: [-0.19, -0.067, 0.018],
    [j.neck]: [-0.18, 0.052, 0.075],
    [j.skull]: [-0.16, 0.075, 0.081],
    [j.jaw]: [-0.028, 0, 0],
    [j.leftArm]: [0.3, 0, -0.17],
    [j.leftForearm]: [0.86, 0, -0.02],
    [j.leftHand]: [-0.2, 0, 0],
    [j.rightArm]: [0.09, 0, 0.12],
    [j.rightForearm]: [0.65, 0, -0.16],
    [j.rightHand]: [-0.14, 0, 0],
    [j.leftThigh]: [1.36, 0.035, -0.045],
    [j.leftShin]: [-1.34, 0, 0],
    [j.leftBoot]: [-0.02, 0, 0],
    [j.rightThigh]: [1.38, -0.042, 0.041],
    [j.rightShin]: [-1.36, 0, 0],
    [j.rightBoot]: [-0.02, 0, 0],
  };

  const hierarchy: [number, number, number, number, number][] = [
    [j.spine, j.pelvis, -0.011, 0.064, 0],
    [j.torso, j.spine, -0.006, 0.064, 0],
    [j.neck, j.torso, -0.013, 0.26, 0],
    [j.skull, j.neck, 0.006, 0.059, 0],
    [j.jaw, j.skull, 0.03, 0.04, 0],
  ];
  for (const side of [-1, 1]) {
    const arm = side < 0 ? j.leftArm : j.rightArm;
    const leg = side < 0 ? j.leftThigh : j.rightThigh;
    hierarchy.push(
      [arm, j.torso, -0.009, 0.229, 0.143 * side],
      [arm + 1, arm, 0, -d.upperArm, 0],
      [arm + 2, arm + 1, 0, -d.forearm, 0],
      [leg, j.pelvis, 0, -0.034, 0.089 * side],
      [leg + 1, leg, 0, -d.thigh, 0],
      [leg + 2, leg + 1, 0, -d.shin, 0]
    );
  }

  const localMats = Array.from({ length: 18 }, () => new Float32Array(16));
  const tmp = new Float32Array(16);
  const rootRot = seatedAngles[0];
  writeJointMatrix(localMats[0], 0, 0, 0, rootRot[0], rootRot[1], rootRot[2]);
  for (const [joint, parent, lx, ly, lz] of hierarchy) {
    const r = seatedAngles[joint];
    writeJointMatrix(tmp, lx, ly, lz, r[0], r[1], r[2]);
    mulMat4(localMats[joint], localMats[parent], tmp);
  }

  // First pass: build parts and measure exact minY in local pose so boots/pelvis sit flush on cab floor (y = 1.52)
  const partsData: number[][] = [];
  let minY = Infinity;
  for (let joint = 0; joint < 18; joint++) {
    const raw = buildMechanicPart(joint);
    partsData.push(raw);
    const m = localMats[joint];
    for (let i = 0; i < raw.length; i += 10) {
      const py = m[1] * raw[i] + m[5] * raw[i + 1] + m[9] * raw[i + 2] + m[13];
      if (py < minY) minY = py;
    }
  }

  const seatX = 1.42;
  const seatY = LOCO_INTERIOR_BOUNDS.minY - minY;
  const seatZ = 0.76;

  const baked = new TrainMeshBuilder();
  for (let joint = 0; joint < 18; joint++) {
    const raw = partsData[joint];
    const m = localMats[joint];
    for (let i = 0; i < raw.length; i += 10) {
      const vx = raw[i];
      const vy = raw[i + 1];
      const vz = raw[i + 2];
      const nx = raw[i + 3];
      const ny = raw[i + 4];
      const nz = raw[i + 5];
      const px = m[0] * vx + m[4] * vy + m[8] * vz + m[12] + seatX;
      const py = m[1] * vx + m[5] * vy + m[9] * vz + m[13] + seatY;
      const pz = m[2] * vx + m[6] * vy + m[10] * vz + m[14] + seatZ;
      const rnx = m[0] * nx + m[4] * ny + m[8] * nz;
      const rny = m[1] * nx + m[5] * ny + m[9] * nz;
      const rnz = m[2] * nx + m[6] * ny + m[10] * nz;
      baked.data.push(px, py, pz, rnx, rny, rnz, raw[i + 6], raw[i + 7], raw[i + 8], raw[i + 9]);
    }
  }
  return baked.toBufferGeometry();
}
