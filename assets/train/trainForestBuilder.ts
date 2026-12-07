import * as THREE from 'three';
import { TRAIN_BASE_GROUND_Y, TRAIN_TILE_SIZE } from './trainLayout';
import { TRAIN_SUN_DIR } from './trainShaders';
import {
  ColorInput,
  SURFACE,
  SURFACE_BY_COLOR,
  TrainMeshBuilder,
  Vec3,
  clampNum,
  cross3,
  lerpColRgb,
  norm3,
  rgb,
  scaleRgb,
  seededRand as rand,
  smoothstepJs,
  sub3,
} from './trainPrimitives';

const TILE = TRAIN_TILE_SIZE;
const BASE_GROUND_Y = TRAIN_BASE_GROUND_Y;
const SLEEPERS_PER_CHUNK = 50;
const SLEEPER_STEP = TILE / SLEEPERS_PER_CHUNK;
const PATTERN_PERIOD = 10;
const TERRAIN_VARIANTS = 20;

const SLEEPER_TONES = [
  'sleeper',
  'sleeperLight',
  'sleeperDark',
  'sleeper',
  'sleeperWarm',
  'sleeperAged',
  'sleeper',
  'sleeperDark',
  'sleeperLight',
  'sleeperWarm',
] as const;

const SUN_SH_LEN = Math.hypot(TRAIN_SUN_DIR[0], TRAIN_SUN_DIR[2]) || 1;
const SUN_SH_X = -TRAIN_SUN_DIR[0] / SUN_SH_LEN;
const SUN_SH_Z = -TRAIN_SUN_DIR[2] / SUN_SH_LEN;
const SUN_SH_ROT = Math.atan2(SUN_SH_Z, SUN_SH_X);

export function getForestZoneIndex(tx: number, tz: number): number {
  const wave =
    Math.sin(tx * 0.21 + 0.6) * 0.56 +
    Math.cos(tx * 0.085 - 0.9) * 0.44 +
    (tz === 0 ? 0 : Math.sin(tz * 0.47 + tx * 0.13) * 0.22);
  if (wave > 0.36) return 0;
  if (wave > -0.06) return 1;
  if (wave > -0.44) return 2;
  return 3;
}

export function getTerrainVariant(tx: number, tz: number): number {
  const zone = getForestZoneIndex(tx, tz);
  const perZone = 5;
  const hash =
    Math.imul(tx, 73856093) ^ Math.imul(tz, 19349663) ^ Math.imul(tx + tz, 83492791);
  const local = ((hash % perZone) + perZone) % perZone;
  return (zone * perZone + local) % TERRAIN_VARIANTS;
}

export function tileHeight(lx: number, lz: number, seed: number, nearTrack: boolean): number {
  const half = TILE * 0.5;
  const ux = Math.max(-half, Math.min(half, lx));
  const uz = Math.max(-half, Math.min(half, lz));
  const wx = 0.5 - 0.5 * Math.cos(((ux + half) / TILE) * Math.PI * 2);
  const wz = 0.5 - 0.5 * Math.cos(((uz + half) / TILE) * Math.PI * 2);
  const borderMask = wx * wz;
  if (borderMask <= 1e-7) return BASE_GROUND_Y;
  const zone = Math.floor(seed / 5) % 4;
  const sBase = seed * 131 + 17;
  const ph1 = rand(sBase, 2001) * Math.PI * 2;
  const ph2 = rand(sBase, 2002) * Math.PI * 2;
  const ridge =
    0.86 +
    0.12 * Math.sin(ux * 0.13 + ph1) * Math.cos(uz * 0.12 + ph2) +
    0.08 * Math.cos((ux - uz) * 0.095 + ph2);
  if (nearTrack) {
    const absZ = Math.abs(uz);
    if (absZ <= 4.8) return BASE_GROUND_Y;
    const corridorMask = smoothstepJs(4.8, 13.5, absZ);
    const sideCap = uz > 0 ? 0.55 : zone === 2 ? 0.85 : 1.35;
    return BASE_GROUND_Y + borderMask * corridorMask * sideCap * Math.max(0.55, ridge);
  }
  const zoneAmp = zone === 0 ? 3.2 : zone === 3 ? 3.0 : zone === 1 ? 2.6 : 2.15;
  const varBoost = 0.9 + rand(sBase, 2003) * 0.2;
  return BASE_GROUND_Y + borderMask * zoneAmp * varBoost * Math.max(0.68, ridge);
}

export function tileMeshHeight(
  lx: number,
  lz: number,
  seed: number,
  nearTrack: boolean,
  detailed = true
): number {
  const segs = detailed ? 6 : 4;
  const step = TILE / segs;
  const half = TILE * 0.5;
  const gx = Math.max(0, Math.min(segs, (lx + half) / step));
  const gz = Math.max(0, Math.min(segs, (lz + half) / step));
  const ix = Math.min(segs - 1, Math.floor(gx));
  const iz = Math.min(segs - 1, Math.floor(gz));
  const fx = gx - ix;
  const fz = gz - iz;
  const vert = (i: number, j: number): number => {
    if (i === 0 || j === 0 || i === segs || j === segs) return BASE_GROUND_Y;
    return tileHeight(-half + i * step, -half + j * step, seed, nearTrack);
  };
  const h00 = vert(ix, iz);
  const h11 = vert(ix + 1, iz + 1);
  if (fx <= fz) {
    const h01 = vert(ix, iz + 1);
    return h00 * (1 - fz) + h01 * (fz - fx) + h11 * fx;
  }
  const h10 = vert(ix + 1, iz);
  return h00 * (1 - fx) + h11 * fz + h10 * (fx - fz);
}

function terrainTint(x: number, z: number, y: number, seed: number, nearTrack: boolean): Vec3 {
  const half = TILE * 0.5;
  if (Math.abs(x) >= half || Math.abs(z) >= half || (nearTrack && Math.abs(z) <= 4.8)) {
    return rgb('sierraBase');
  }
  const zone = Math.floor(seed / 5) % 4;
  const inside = ['pineFloor', 'sierraHill', 'dryGrass', 'sierraHollow'][zone];
  const high = ['ocoxal', 'sierraHill', 'clover', 'mossRich'][zone];
  const wx = 0.5 - 0.5 * Math.cos(((x + half) / TILE) * Math.PI * 2);
  const wz = 0.5 - 0.5 * Math.cos(((z + half) / TILE) * Math.PI * 2);
  const lower = lerpColRgb('sierraBase', inside, Math.min(1, wx * wz * 1.35) * 0.72);
  return lerpColRgb(lower, high, clampNum((y - BASE_GROUND_Y) / 2.8, 0, 1) * 0.42);
}

function sampleTerrainTint(
  x: number,
  z: number,
  seed: number,
  nearTrack: boolean,
  detailed: boolean
): Vec3 {
  const segs = detailed ? 6 : 4;
  const half = TILE * 0.5;
  const step = TILE / segs;
  const gx = clampNum((x + half) / step, 0, segs);
  const gz = clampNum((z + half) / step, 0, segs);
  const ix = Math.min(segs - 1, Math.floor(gx));
  const iz = Math.min(segs - 1, Math.floor(gz));
  const u = gx - ix;
  const v = gz - iz;
  const sample = (i: number, j: number): Vec3 => {
    const lx = -half + i * step;
    const lz = -half + j * step;
    return terrainTint(lx, lz, tileHeight(lx, lz, seed, nearTrack), seed, nearTrack);
  };
  const a = sample(ix, iz);
  const b = sample(ix + 1, iz + 1);
  const c = u <= v ? sample(ix, iz + 1) : sample(ix + 1, iz);
  const wa = 1 - Math.max(u, v);
  const wb = Math.min(u, v);
  const wc = Math.abs(u - v);
  return [
    a[0] * wa + b[0] * wb + c[0] * wc,
    a[1] * wa + b[1] * wb + c[1] * wc,
    a[2] * wa + b[2] * wb + c[2] * wc,
  ];
}

function sunShadeAt(dx: number, dy: number, dz: number, upBias = 0.45): number {
  const n = norm3([dx, dy + upBias, dz]);
  const ndl = n[0] * TRAIN_SUN_DIR[0] + n[1] * TRAIN_SUN_DIR[1] + n[2] * TRAIN_SUN_DIR[2];
  return clampNum(0.46 + ndl * 0.42 + n[1] * 0.2, 0.18, 1.0);
}

function canopyNorm(p: Vec3, cx: number, cy: number, cz: number, upBias = 0.45): Vec3 {
  return norm3([p[0] - cx, (p[1] - cy) * 1.12 + upBias, p[2] - cz]);
}

function ballastChip(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  r: number,
  h: number,
  turn: number,
  tone: string,
  seed: number
): void {
  const bed = -0.025 - 0.2 * clampNum((Math.abs(z) - 1.46) / 0.515, 0, 1);
  const rim: Vec3[] = [];
  for (let i = 0; i < 4; i++) {
    const a = turn + i * Math.PI * 0.5 + (rand(seed, i + 14) - 0.5) * 0.38;
    const width = r * (0.72 + 0.42 * rand(seed, i + 7));
    rim.push([x + Math.cos(a) * width, bed - 0.028, z + Math.sin(a) * width * 0.88]);
  }
  const peak: Vec3 = [x + Math.cos(turn) * r * 0.23, bed + h, z + Math.sin(turn) * r * 0.26];
  const edge = scaleRgb(tone, 0.68);
  const top = scaleRgb(tone, 1.07);
  for (let i = 0; i < rim.length; i++) {
    mb.triVC(rim[(i + 1) % rim.length], rim[i], peak, edge, edge, top, 0.035, SURFACE.stone);
  }
}

export function buildRailChunkGeometry(detailed: boolean): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  const half = TILE / 2;
  mb.quad([-half, -0.228, 2.1], [half, -0.228, 2.1], [half, -0.228, -2.1], [-half, -0.228, -2.1], 'railShade', 0);
  for (const sx of [-12, 12]) {
    mb.trapStripX(sx, -0.225, -0.025, 24, 3.95, 2.92, 'ballast', 'ballastSide', 0);
    mb.quad(
      [sx - 12, -0.016, 0.44],
      [sx + 12, -0.016, 0.44],
      [sx + 12, -0.016, -0.44],
      [sx - 12, -0.016, -0.44],
      'oilTrack',
      0
    );
  }
  for (const z of [-0.9, 0.9]) {
    mb.box(0, 0.184, z, TILE, 0.036, 0.2, 'railFoot', 'railSide', 'railFoot', 0.25, true);
    mb.box(0, 0.238, z, TILE, 0.076, 0.092, 'railSide', 'railSide', 'railSide', 0.42, true);
    mb.box(0, 0.3, z, TILE, 0.052, 0.152, 'railSide', 'rail', 'railSide', 0.85, true);
  }
  for (let k = 0; k < SLEEPERS_PER_CHUNK; k++) {
    const x = -half + (k + 0.5) * SLEEPER_STEP;
    const tone = SLEEPER_TONES[k % PATTERN_PERIOD];
    const sideTone = k % 3 === 0 ? 'sleeperDark' : 'sleeperAged';
    const lenJitter = detailed ? 0.04 * ((k % 3) - 1) : 0;
    mb.box(x, 0.074, 0, 0.32, 0.182, 2.6 + lenJitter, sideTone, tone, sideTone, 0.04, true);
    if (detailed) {
      for (const z of [-0.9, 0.9]) {
        mb.box(x, 0.174, z, 0.22, 0.024, 0.26, 'tiePlate', 'tiePlate', 'tiePlate', 0.35, true);
        if ((k & 1) === 0) {
          mb.box(x, 0.194, z + (z > 0 ? 0.105 : -0.105), 0.08, 0.026, 0.055, 'railSide', 'steel', 'railSide', 0.45, true);
        }
      }
      if (k % PATTERN_PERIOD === 0) {
        for (const z of [-0.9, 0.9]) {
          const zOut = z + (z > 0 ? 0.068 : -0.068);
          mb.box(x + 0.48, 0.24, zOut, 0.56, 0.068, 0.044, 'railFoot', 'steel', 'railFoot', 0.4, true);
        }
      }
      for (const side of [-1, 1]) {
        const key = k * 2 + (side > 0 ? 1 : 0);
        const dx = 0.23 + rand(key, 11) * 0.5;
        const z = side * (1.38 + rand(key, 29) * 0.53);
        const r = 0.046 + rand(key, 31) * 0.115;
        const chipTone = k % 5 === 0 ? 'ballastStone' : key % 3 === 0 ? 'ballastDark' : 'ballast';
        ballastChip(mb, x + dx - 0.1, z, r, r * (0.45 + rand(key, 38) * 0.48), rand(key, 42) * 6.283, chipTone, key);
        const grain = 0.032 + rand(key, 51) * 0.067;
        const shoulder = side * (1.49 + rand(key, 63) * 0.4);
        ballastChip(mb, x + dx * 0.49 - 0.22, shoulder, grain, grain * 0.77, rand(key, 77) * 6.283, 'ballastDark', key + 139);
      }
      if (k % 3 === 1) {
        const key = k + 120;
        const z = (rand(key, 47) - 0.5) * 2.45;
        const r = 0.052 + 0.068 * rand(key, 59);
        ballastChip(mb, x + 0.44, z, r, r * 0.65, rand(key, 62) * 6.283, 'ballastStone', key);
      }
    }
  }
  return mb.toBufferGeometry();
}

function buildTerrainSurface(mb: TrainMeshBuilder, seed: number, nearTrack: boolean, detailed: boolean): void {
  const segs = detailed ? 6 : 4;
  const half = TILE * 0.5;
  const step = TILE / segs;
  const grid: Vec3[][] = [];
  const cols: Vec3[][] = [];
  for (let iz = 0; iz <= segs; iz++) {
    const row: Vec3[] = [];
    const cRow: Vec3[] = [];
    const lz = -half + iz * step;
    for (let ix = 0; ix <= segs; ix++) {
      const lx = -half + ix * step;
      const isEdge = ix === 0 || ix === segs || iz === 0 || iz === segs;
      const y = isEdge ? BASE_GROUND_Y : tileHeight(lx, lz, seed, nearTrack);
      row.push([lx, y, lz]);
      cRow.push(terrainTint(lx, lz, y, seed, nearTrack));
    }
    grid.push(row);
    cols.push(cRow);
  }
  for (let iz = 0; iz < segs; iz++) {
    for (let ix = 0; ix < segs; ix++) {
      const p00 = grid[iz][ix];
      const p10 = grid[iz][ix + 1];
      const p11 = grid[iz + 1][ix + 1];
      const p01 = grid[iz + 1][ix];
      const c00 = cols[iz][ix];
      const c10 = cols[iz][ix + 1];
      const c11 = cols[iz + 1][ix + 1];
      const c01 = cols[iz + 1][ix];
      mb.triVC(p00, p01, p11, c00, c01, c11, 0.025, SURFACE.ground);
      mb.triVC(p00, p11, p10, c00, c11, c10, 0.025, SURFACE.ground);
    }
  }
}

function groundPatchSloped(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  rx: number,
  rz: number,
  color: string,
  segs: number,
  rot: number,
  patchSeed: number,
  tileSeed: number,
  nearTrack: boolean,
  yLift = 0.018,
  detailed = true
): void {
  const sCount = Math.max(segs, detailed ? 8 : 6);
  const cy = tileMeshHeight(x, z, tileSeed, nearTrack, detailed) + yLift;
  const center: Vec3 = [x, cy, z];
  const pts: Vec3[] = [];
  const rim: Vec3[] = [];
  const underlying = sampleTerrainTint(x, z, tileSeed, nearTrack, detailed);
  const middle: Vec3 =
    color === 'shade'
      ? [underlying[0] * 0.54, underlying[1] * 0.63, underlying[2] * 0.7]
      : lerpColRgb(underlying, color, 0.72);
  const rimLift = Math.max(0.005, yLift * 0.42);
  for (let i = 0; i < sCount; i++) {
    const a = rot + (i * 2 * Math.PI) / sCount;
    const jitter = patchSeed ? 0.84 + 0.26 * rand(patchSeed, i + 7) : 1.0;
    const vx = Math.max(-23.6, Math.min(23.6, x + Math.cos(a) * rx * jitter));
    const vz = Math.max(-23.6, Math.min(23.6, z + Math.sin(a) * rz * jitter));
    pts.push([vx, tileMeshHeight(vx, vz, tileSeed, nearTrack, detailed) + rimLift, vz]);
    rim.push(sampleTerrainTint(vx, vz, tileSeed, nearTrack, detailed));
  }
  for (let i = 0; i < sCount; i++) {
    const j = (i + 1) % sCount;
    mb.triVC(center, pts[j], pts[i], middle, rim[j], rim[i], 0.025, SURFACE.ground);
  }
}

function frondCard(
  mb: TrainMeshBuilder,
  pBL: Vec3,
  pBR: Vec3,
  pTR: Vec3,
  pTL: Vec3,
  sBL: number,
  sBR: number,
  sTR: number,
  sTL: number,
  cBL: ColorInput,
  cBR: ColorInput,
  cTR: ColorInput,
  cTL: ColorInput,
  wBot: number,
  wTop: number,
  matId: number
): void {
  const spB = matId * 4 + wBot;
  const spT = matId * 4 + wTop;
  const q0 = rgb(cBL);
  const q1 = rgb(cBR);
  const q2 = rgb(cTR);
  const q3 = rgb(cTL);
  mb.data.push(
    pBL[0], pBL[1], pBL[2], 0, 1, sBL, q0[0], q0[1], q0[2], spB,
    pBR[0], pBR[1], pBR[2], 1, 1, sBR, q1[0], q1[1], q1[2], spB,
    pTR[0], pTR[1], pTR[2], 1, 0, sTR, q2[0], q2[1], q2[2], spT,
    pBL[0], pBL[1], pBL[2], 0, 1, sBL, q0[0], q0[1], q0[2], spB,
    pTR[0], pTR[1], pTR[2], 1, 0, sTR, q2[0], q2[1], q2[2], spT,
    pTL[0], pTL[1], pTL[2], 0, 0, sTL, q3[0], q3[1], q3[2], spT
  );
}

function archedFrondFan(
  mb: TrainMeshBuilder,
  ox: number,
  oy: number,
  oz: number,
  ang: number,
  len: number,
  wid: number,
  arch: number,
  droop: number,
  cDark: ColorInput,
  cMid: ColorInput,
  cHi: ColorInput,
  windSpec: number,
  matId: number,
  rootWind = windSpec
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const px = -sa;
  const pz = ca;
  const w0 = wid * 0.62;
  const w1 = wid * 1.04;
  const w2 = wid * 0.72;
  const d1 = len * 0.52;
  const d2 = len;
  const y0 = oy;
  const y1 = oy + arch;
  const y2 = oy + arch * 0.45 - droop;
  const p0L: Vec3 = [ox + px * w0, y0, oz + pz * w0];
  const p0R: Vec3 = [ox - px * w0, y0, oz - pz * w0];
  const p1L: Vec3 = [ox + ca * d1 + px * w1, y1 - wid * 0.08, oz + sa * d1 + pz * w1];
  const p1R: Vec3 = [ox + ca * d1 - px * w1, y1 - wid * 0.08, oz + sa * d1 - pz * w1];
  const p2L: Vec3 = [ox + ca * d2 + px * w2, y2 - wid * 0.14, oz + sa * d2 + pz * w2];
  const p2R: Vec3 = [ox + ca * d2 - px * w2, y2 - wid * 0.14, oz + sa * d2 - pz * w2];
  const s0 = sunShadeAt(ca * 0.2, 0.15, sa * 0.2, 0.22);
  const s1 = sunShadeAt(ca * 0.5, 0.85, sa * 0.5, 0.45);
  const s2 = sunShadeAt(ca * 0.85, 0.55, sa * 0.85, 0.35);
  const sp = matId * 4 + windSpec;
  const spRoot = matId * 4 + rootWind;
  const q0 = rgb(cDark);
  const q1 = rgb(cMid);
  const q2 = rgb(cHi);
  mb.data.push(
    p0L[0], p0L[1], p0L[2], 0, 1.0, s0, q0[0], q0[1], q0[2], spRoot,
    p0R[0], p0R[1], p0R[2], 1, 1.0, s0, q0[0], q0[1], q0[2], spRoot,
    p1R[0], p1R[1], p1R[2], 1, 0.5, s1, q1[0], q1[1], q1[2], sp,
    p0L[0], p0L[1], p0L[2], 0, 1.0, s0, q0[0], q0[1], q0[2], spRoot,
    p1R[0], p1R[1], p1R[2], 1, 0.5, s1, q1[0], q1[1], q1[2], sp,
    p1L[0], p1L[1], p1L[2], 0, 0.5, s1, q1[0], q1[1], q1[2], sp,
    p1L[0], p1L[1], p1L[2], 0, 0.5, s1, q1[0], q1[1], q1[2], sp,
    p1R[0], p1R[1], p1R[2], 1, 0.5, s1, q1[0], q1[1], q1[2], sp,
    p2R[0], p2R[1], p2R[2], 1, 0.0, s2, q2[0], q2[1], q2[2], sp,
    p1L[0], p1L[1], p1L[2], 0, 0.5, s1, q1[0], q1[1], q1[2], sp,
    p2R[0], p2R[1], p2R[2], 1, 0.0, s2, q2[0], q2[1], q2[2], sp,
    p2L[0], p2L[1], p2L[2], 0, 0.0, s2, q2[0], q2[1], q2[2], sp
  );
}

function crownRosetteCard(
  mb: TrainMeshBuilder,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  cBot: ColorInput,
  cTop: ColorInput,
  rot: number,
  windSpec: number,
  matId: number = SURFACE.frondCrown
): void {
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  const sC = sunShadeAt(0, 1, 0, 0.65);
  const s0 = sunShadeAt(-ca - sa, 0.42, -sa + ca, 0.32);
  const s1 = sunShadeAt(ca - sa, 0.42, sa + ca, 0.32);
  const s2 = sunShadeAt(ca + sa, 0.42, sa - ca, 0.32);
  const s3 = sunShadeAt(-ca + sa, 0.42, -sa - ca, 0.32);
  const p0: Vec3 = [x + (-ca - sa) * rx, y - ry * 0.18, z + (-sa + ca) * rz];
  const p1: Vec3 = [x + (ca - sa) * rx, y - ry * 0.18, z + (sa + ca) * rz];
  const p2: Vec3 = [x + (ca + sa) * rx, y - ry * 0.18, z + (sa - ca) * rz];
  const p3: Vec3 = [x + (-ca + sa) * rx, y - ry * 0.18, z + (-sa - ca) * rz];
  const ctr: Vec3 = [x, y + ry * 0.56, z];
  const sp = matId * 4 + windSpec;
  const qE = rgb(cBot);
  const qC = rgb(cTop);
  const pushT = (a: Vec3, ua: number, va: number, sa2: number, qa: Vec3, b: Vec3, ub: number, vb: number, sb2: number, qb: Vec3) => {
    mb.data.push(
      a[0], a[1], a[2], ua, va, sa2, qa[0], qa[1], qa[2], sp,
      b[0], b[1], b[2], ub, vb, sb2, qb[0], qb[1], qb[2], sp,
      ctr[0], ctr[1], ctr[2], 0.5, 0.5, sC, qC[0], qC[1], qC[2], sp
    );
  };
  pushT(p0, 0, 1, s0, qE, p1, 1, 1, s1, qE);
  pushT(p1, 1, 1, s1, qE, p2, 1, 0, s2, qE);
  pushT(p2, 1, 0, s2, qE, p3, 0, 0, s3, qE);
  pushT(p3, 0, 0, s3, qE, p0, 0, 1, s0, qE);
}

function canopyPad(
  mb: TrainMeshBuilder,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  color: ColorInput,
  rot = 0,
  seed = 1,
  spec = 0.01
): void {
  const isPine = spec < 0.008;
  const cardMat = isPine ? SURFACE.frondPine : SURFACE.frondOak;
  const cDark = scaleRgb(color, 0.68);
  const cMid = rgb(color);
  const cHi = scaleRgb(color, 1.24);
  crownRosetteCard(mb, x, y + ry * 0.18, z, rx * 1.12, ry * 0.72, rz * 1.12, cMid, cHi, rot, spec, SURFACE.frondCrown);
  for (let k = 0; k < 3; k++) {
    const a = rot + k * ((Math.PI * 2) / 3) + (rand(seed, k + 7) - 0.5) * 0.45;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const w = Math.max(rx, rz) * 1.08;
    const h = ry * 1.58;
    const pBL: Vec3 = [x + px * w, y - h * 0.44, z + pz * w];
    const pBR: Vec3 = [x - px * w, y - h * 0.44, z - pz * w];
    const pTR: Vec3 = [x - px * w * 0.92 + ca * rx * 0.26, y + h * 0.66, z - pz * w * 0.92 + sa * rz * 0.26];
    const pTL: Vec3 = [x + px * w * 0.92 + ca * rx * 0.26, y + h * 0.66, z + pz * w * 0.92 + sa * rz * 0.26];
    const sB = sunShadeAt(ca * 0.3, -0.1, sa * 0.3, 0.18);
    const sT = sunShadeAt(ca * 0.5, 0.92, sa * 0.5, 0.48);
    frondCard(mb, pBL, pBR, pTR, pTL, sB, sB, sT, sT, cDark, cDark, cHi, cHi, spec, spec, cardMat);
  }
}

function needleSprayCluster(
  mb: TrainMeshBuilder,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  cDark: ColorInput,
  cMid: ColorInput,
  cHi: ColorInput,
  rot: number,
  seed: number,
  spec = 0.005,
  detailed = true
): void {
  const qDark = scaleRgb(cDark, 0.82);
  const qMid = rgb(cMid);
  const qHi = scaleRgb(cHi, 1.18);
  crownRosetteCard(mb, x, y + ry * 0.24, z, rx * 1.26, ry * 0.82, rz * 1.26, qMid, qHi, rot, spec, SURFACE.frondCrown);
  if (detailed) {
    crownRosetteCard(
      mb,
      x + (rand(seed, 2) - 0.5) * rx * 0.35,
      y - ry * 0.18,
      z + (rand(seed, 3) - 0.5) * rz * 0.35,
      rx * 1.1,
      ry * 0.54,
      rz * 1.1,
      qDark,
      qMid,
      rot + 1.1,
      spec,
      SURFACE.frondCrown
    );
  }
  const fans = detailed ? 5 : 3;
  for (let k = 0; k < fans; k++) {
    const ang = rot + k * ((Math.PI * 2) / fans) + (rand(seed, 50 + k) - 0.5) * 0.86;
    const fLen = Math.max(rx, rz) * (1.18 + 0.28 * rand(seed, 60 + k));
    const fWid = Math.max(rx, rz) * (0.74 + 0.2 * rand(seed, 70 + k));
    const dy = (rand(seed, 80 + k) - 0.5) * ry * 0.73;
    archedFrondFan(
      mb,
      x - Math.cos(ang) * rx * 0.22,
      y + dy,
      z - Math.sin(ang) * rz * 0.22,
      ang,
      fLen,
      fWid,
      ry * (0.46 + rand(seed, 90 + k) * 0.38),
      ry * (0.22 + rand(seed, 100 + k) * 0.5),
      qDark,
      qMid,
      qHi,
      spec,
      SURFACE.frondPine
    );
  }
  const ca = Math.cos(rot + 0.6);
  const sa = Math.sin(rot + 0.6);
  const w = Math.max(rx, rz) * 1.16;
  const h = ry * 1.48;
  frondCard(
    mb,
    [x - ca * w, y - h * 0.38, z - sa * w],
    [x + ca * w, y - h * 0.38, z + sa * w],
    [x + ca * w * 0.92, y + h * 0.72, z + sa * w * 0.92],
    [x - ca * w * 0.92, y + h * 0.72, z - sa * w * 0.92],
    0.34,
    0.34,
    0.92,
    0.92,
    qDark,
    qDark,
    qHi,
    qHi,
    spec,
    spec,
    SURFACE.frondPine
  );
}

function leafBoughCluster(
  mb: TrainMeshBuilder,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  cDark: ColorInput,
  cMid: ColorInput,
  cHi: ColorInput,
  rot: number,
  seed: number,
  spec = 0.01,
  segs = 5,
  matId: number = SURFACE.leaf
): void {
  if (matId === SURFACE.moss) {
    const cTop = scaleRgb(cHi, 1.12);
    const cMidR = scaleRgb(cMid, 1.03);
    const cShade = scaleRgb(cDark, 0.86);
    const cUnder = scaleRgb(cDark, 0.68);
    const top: Vec3 = [x, y + ry * 0.96, z];
    const bot: Vec3 = [x, y - ry * 0.48, z];
    const nTop = norm3([0, 0.96, 0.12]);
    const nBot = norm3([0, -0.88, 0.1]);
    const lo: Vec3[] = [];
    const nLo: Vec3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = rot + (i * 2 * Math.PI) / segs;
      const lobe = 0.88 + 0.24 * rand(seed, 10 + i);
      const p: Vec3 = [x + Math.cos(a) * rx * lobe, y, z + Math.sin(a) * rz * lobe];
      lo.push(p);
      nLo.push(canopyNorm(p, x, y, z, ry * 0.42));
    }
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      mb.triVCN(lo[j], lo[i], top, nLo[j], nLo[i], nTop, cMidR, cMidR, cTop, spec, SURFACE.moss);
      mb.triVCN(lo[i], lo[j], bot, nLo[i], nLo[j], nBot, cShade, cShade, cUnder, spec, SURFACE.moss);
    }
    return;
  }
  const cardMat = matId === SURFACE.frondShrub ? SURFACE.frondShrub : SURFACE.frondOak;
  const qDark = scaleRgb(cDark, 0.82);
  const qMid = rgb(cMid);
  const qHi = scaleRgb(cHi, 1.18);
  const detailed = segs >= 5;
  crownRosetteCard(mb, x, y + ry * 0.26, z, rx * 1.26, ry * 0.86, rz * 1.26, qMid, qHi, rot, spec, SURFACE.frondCrown);
  if (detailed) {
    crownRosetteCard(mb, x, y - ry * 0.14, z, rx * 1.12, ry * 0.56, rz * 1.12, qDark, qMid, rot + 1.2, spec, SURFACE.frondCrown);
  }
  const fans = detailed ? 5 : 3;
  for (let k = 0; k < fans; k++) {
    const ang = rot + k * ((Math.PI * 2) / fans) + (rand(seed, 20 + k) - 0.5) * 0.42;
    const fLen = Math.max(rx, rz) * (1.18 + 0.24 * rand(seed, 30 + k));
    const fWid = Math.max(rx, rz) * (0.78 + 0.2 * rand(seed, 40 + k));
    const lift = (k % 2 === 0 ? 0.18 : -0.12) * ry;
    archedFrondFan(
      mb,
      x - Math.cos(ang) * rx * 0.2,
      y + lift,
      z - Math.sin(ang) * rz * 0.2,
      ang,
      fLen,
      fWid,
      ry * 0.7,
      ry * 0.36,
      qDark,
      qMid,
      qHi,
      spec,
      cardMat
    );
  }
  for (let v = 0; v < (detailed ? 2 : 1); v++) {
    const a = rot + 0.55 + v * 1.57;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const w = Math.max(rx, rz) * 1.16;
    const h = ry * 1.56;
    frondCard(
      mb,
      [x - ca * w, y - h * 0.42, z - sa * w],
      [x + ca * w, y - h * 0.42, z + sa * w],
      [x + ca * w * 0.92, y + h * 0.74, z + sa * w * 0.92],
      [x - ca * w * 0.92, y + h * 0.74, z - sa * w * 0.92],
      0.3,
      0.3,
      0.92,
      0.92,
      qDark,
      qDark,
      qHi,
      qHi,
      spec,
      spec,
      cardMat
    );
  }
}

function angledTrunkAO(
  mb: TrainMeshBuilder,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  r0: number,
  r1: number,
  colBot: ColorInput,
  colTop: ColorInput,
  segs = 5,
  capTop = false,
  spec = 0.025,
  matId: number = SURFACE.bark,
  aoBot = 0.72,
  aoTop = 1.0,
  jitterSeed = 0
): void {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const vz = z1 - z0;
  const len = Math.hypot(vx, vy, vz) || 1;
  const ax = vx / len;
  const ay = vy / len;
  const az = vz / len;
  const ref: Vec3 = Math.abs(ay) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3(cross3(ref, [ax, ay, az]));
  const w = norm3(cross3([ax, ay, az], u));
  const p0: Vec3[] = [];
  const p1: Vec3[] = [];
  const nr: Vec3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i * 2 * Math.PI) / segs;
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const j0 = jitterSeed ? 0.92 + 0.16 * rand(jitterSeed, i + 3) : 1.0;
    const j1 = jitterSeed ? 0.93 + 0.14 * rand(jitterSeed, i + 19) : 1.0;
    const dx = u[0] * cs + w[0] * sn;
    const dy = u[1] * cs + w[1] * sn;
    const dz = u[2] * cs + w[2] * sn;
    p0.push([x0 + dx * r0 * j0, y0 + dy * r0 * j0, z0 + dz * r0 * j0]);
    p1.push([x1 + dx * r1 * j1, y1 + dy * r1 * j1, z1 + dz * r1 * j1]);
    nr.push([dx, dy, dz]);
  }
  const top: Vec3 = [x1, y1, z1];
  const nCap: Vec3 = [ax, ay, az];
  const c0 = scaleRgb(colBot, aoBot);
  const c1 = scaleRgb(colTop, aoTop);
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const vA = jitterSeed ? 0.94 + 0.12 * rand(jitterSeed, 33 + i) : 1.0;
    const vB = jitterSeed ? 0.94 + 0.12 * rand(jitterSeed, 33 + j) : 1.0;
    const c0a: Vec3 = [c0[0] * vA, c0[1] * vA, c0[2] * vA];
    const c0b: Vec3 = [c0[0] * vB, c0[1] * vB, c0[2] * vB];
    const c1a: Vec3 = [c1[0] * vA, c1[1] * vA, c1[2] * vA];
    const c1b: Vec3 = [c1[0] * vB, c1[1] * vB, c1[2] * vB];
    mb.quadVCN(p0[i], p0[j], p1[j], p1[i], nr[i], nr[j], nr[j], nr[i], c0a, c0b, c1b, c1a, spec, matId);
    if (capTop && r1 > 0.01) {
      mb.triVCN(top, p1[i], p1[j], nCap, nr[i], nr[j], c1a, c1a, c1b, spec, matId);
    }
  }
}

function curvedTrunkAO(
  mb: TrainMeshBuilder,
  pts: Vec3[],
  radii: number[],
  cols: ColorInput[],
  segs = 6,
  capTop = true,
  spec = 0.025,
  matId: number = SURFACE.bark,
  aoVals: number[] | null = null,
  jitterSeed = 0
): void {
  const nPts = pts.length;
  const rings: Vec3[][] = [];
  const norms: Vec3[][] = [];
  const rCols: Vec3[] = [];
  for (let k = 0; k < nPts; k++) {
    const p = pts[k];
    const r = radii[k];
    const prev = pts[Math.max(0, k - 1)];
    const next = pts[Math.min(nPts - 1, k + 1)];
    const t = norm3([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]);
    const ref: Vec3 = Math.abs(t[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
    const u = norm3(cross3(ref, t));
    const w = norm3(cross3(t, u));
    const ring: Vec3[] = [];
    const nRing: Vec3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i * 2 * Math.PI) / segs;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      const jit = jitterSeed ? 0.92 + 0.16 * rand(jitterSeed, k * 17 + i + 3) : 1.0;
      const dx = u[0] * cs + w[0] * sn;
      const dy = u[1] * cs + w[1] * sn;
      const dz = u[2] * cs + w[2] * sn;
      ring.push([p[0] + dx * r * jit, p[1] + dy * r * jit, p[2] + dz * r * jit]);
      nRing.push([dx, dy, dz]);
    }
    rings.push(ring);
    norms.push(nRing);
    rCols.push(scaleRgb(cols[k], aoVals ? aoVals[k] : 1.0));
  }
  for (let k = 0; k < nPts - 1; k++) {
    const cA = rCols[k];
    const cB = rCols[k + 1];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const vA = jitterSeed ? 0.94 + 0.12 * rand(jitterSeed, 41 + i) : 1.0;
      const vB = jitterSeed ? 0.94 + 0.12 * rand(jitterSeed, 41 + j) : 1.0;
      mb.quadVCN(
        rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i],
        norms[k][i], norms[k][j], norms[k + 1][j], norms[k + 1][i],
        [cA[0] * vA, cA[1] * vA, cA[2] * vA],
        [cA[0] * vB, cA[1] * vB, cA[2] * vB],
        [cB[0] * vB, cB[1] * vB, cB[2] * vB],
        [cB[0] * vA, cB[1] * vA, cB[2] * vA],
        spec,
        matId
      );
    }
  }
  if (capTop && radii[nPts - 1] > 0.01) {
    const top = pts[nPts - 1];
    const cTop = rCols[nPts - 1];
    const nCap: Vec3 = [0, 1, 0];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      mb.triVCN(top, rings[nPts - 1][i], rings[nPts - 1][j], nCap, norms[nPts - 1][i], norms[nPts - 1][j], cTop, cTop, cTop, spec, matId);
    }
  }
}

function angledTrunk(
  mb: TrainMeshBuilder,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  r0: number,
  r1: number,
  color: string,
  segs = 5,
  capTop = false,
  spec = 0.025
): void {
  const matId = SURFACE_BY_COLOR[color] || SURFACE.bark;
  angledTrunkAO(mb, x0, y0, z0, x1, y1, z1, r0, r1, color, color, segs, capTop, spec, matId, 0.84, 1.0, 0);
}

function rootButtresses(
  mb: TrainMeshBuilder,
  x: number,
  yBase: number,
  z: number,
  rBase: number,
  count: number,
  colKey: string,
  matId: number,
  rot: number,
  seed: number,
  surfaceY: (x: number, z: number) => number
): void {
  const colMid = colKey.endsWith('Dark') ? colKey.slice(0, -4) : colKey;
  for (let k = 0; k < count; k++) {
    const a = rot + k * ((Math.PI * 2) / count) + (rand(seed, 90 + k) - 0.5) * 0.44;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const reach = rBase * (1.78 + rand(seed, 100 + k) * 0.62);
    const lift = rBase * (0.66 + rand(seed, 110 + k) * 0.28);
    const mx = x + ca * reach * 0.48;
    const mz = z + sa * reach * 0.48;
    const ex = x + ca * reach;
    const ez = z + sa * reach;
    const my = surfaceY(mx, mz) + rBase * 0.12;
    const ey = surfaceY(ex, ez) - 0.08;
    curvedTrunkAO(
      mb,
      [[x + ca * rBase * 0.34, yBase + lift, z + sa * rBase * 0.34], [mx, my, mz], [ex, ey, ez]],
      [rBase * 0.38, rBase * 0.21, rBase * 0.07],
      [colMid, colKey, colKey],
      5,
      true,
      0.025,
      matId,
      [0.88, 0.74, 0.6],
      0
    );
  }
}

function oyamelBough(
  mb: TrainMeshBuilder,
  x0: number,
  y0: number,
  z0: number,
  angle: number,
  len: number,
  width: number,
  droop: number,
  cTop: ColorInput,
  cBot: ColorInput,
  withArm = false
): void {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const px = -sa;
  const pz = ca;
  if (withArm && len > 0.95) {
    const ax = x0 + ca * len * 0.44;
    const ay = y0 - droop * 0.14;
    const az = z0 + sa * len * 0.44;
    angledTrunkAO(mb, x0, y0 - 0.06, z0, ax, ay, az, 0.055, 0.022, 'oyamelBark', 'oyamelBark', 3, false, 0.025, SURFACE.bark, 0.76, 0.92, 0);
  }
  const qBot = scaleRgb(cBot, 0.78);
  const qMid = rgb(cTop);
  const qHi = scaleRgb(cTop, 1.14);
  archedFrondFan(
    mb,
    x0 - ca * len * 0.06,
    y0 + 0.07,
    z0 - sa * len * 0.06,
    angle,
    len * 1.2,
    width * 1.06,
    width * 0.2,
    droop * 1.06,
    qBot,
    qMid,
    qHi,
    0.015,
    SURFACE.frondOyamel
  );
  const tiltY = width * 0.38;
  const pBL: Vec3 = [x0 + px * width * 0.16, y0 - tiltY * 0.42, z0 + pz * width * 0.16];
  const pBR: Vec3 = [x0 - px * width * 0.16, y0 + tiltY * 0.52, z0 - pz * width * 0.16];
  const tx = x0 + ca * len * 1.12;
  const ty = y0 - droop * 0.92;
  const tz = z0 + sa * len * 1.12;
  const pTR: Vec3 = [tx - px * width * 0.12, ty + tiltY * 0.36, tz - pz * width * 0.12];
  const pTL: Vec3 = [tx + px * width * 0.12, ty - tiltY * 0.28, tz + pz * width * 0.12];
  const sRoot = sunShadeAt(ca * 0.2, 0.18, sa * 0.2, 0.22);
  const sTip = sunShadeAt(ca * 0.7, 0.72, sa * 0.7, 0.42);
  frondCard(mb, pBL, pBR, pTR, pTL, sRoot, sRoot, sTip, sTip, qBot, qMid, qHi, qMid, 0.015, 0.015, SURFACE.frondOyamel);
}

function oyamelTier(
  mb: TrainMeshBuilder,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  droop: number,
  color: ColorInput,
  segs: number,
  rot: number,
  seed: number
): void {
  const qBot = scaleRgb('oyamelDark', 0.82);
  const qMid = rgb(color);
  const qHi = scaleRgb('oyamelLight', 1.18);
  const count = Math.max(4, segs);
  for (let i = 0; i < count; i++) {
    const a = rot + i * ((Math.PI * 2) / count) + (rand(seed, 10 + i) - 0.5) * 0.32;
    const len = r * (1.12 + 0.24 * rand(seed, 20 + i));
    archedFrondFan(mb, x, y + h * 0.42, z, a, len, r * 0.64, h * 0.18, droop * 1.15 + h * 0.35, qBot, qMid, qHi, 0.015, SURFACE.frondOyamel);
  }
}

function rockPoly(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  color: string,
  rot = 0,
  seed = 1,
  segs = 5,
  yBase = BASE_GROUND_Y,
  mossyTop = false
): void {
  const y0 = yBase - 0.07;
  const base: Vec3[] = [];
  const mid: Vec3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = rot + (i * 2 * Math.PI) / segs + (rand(seed, i + 41) - 0.5) * 0.22;
    const rb = 0.76 + 0.38 * rand(seed, i + 1);
    const rm = 0.48 + 0.34 * rand(seed, i + 11);
    base.push([x + Math.cos(a) * sx * rb, y0, z + Math.sin(a) * sz * rb]);
    mid.push([x + Math.cos(a + 0.26) * sx * rm, y0 + sy * (0.54 + 0.3 * rand(seed, i + 21)), z + Math.sin(a + 0.26) * sz * rm]);
  }
  const top: Vec3 = [x + (rand(seed, 31) - 0.5) * sx * 0.3, y0 + sy, z + (rand(seed, 32) - 0.5) * sz * 0.3];
  const baseCol = scaleRgb(color === 'basaltMoss' ? 'basaltDark' : color, 0.62);
  const midCol = rgb(color === 'basaltMoss' ? 'basalt' : color);
  const hasMoss = mossyTop || color === 'basaltMoss';
  const topCol = hasMoss ? rgb('basaltMoss') : scaleRgb(color, 1.12);
  const topMat = hasMoss ? SURFACE.moss : SURFACE.stone;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const sideTone = i % 2 === 0 ? scaleRgb(midCol, 1.06) : scaleRgb(midCol, 0.82);
    mb.quadVC(base[j], base[i], mid[i], mid[j], baseCol, baseCol, sideTone, sideTone, 0.06, SURFACE.stone);
    mb.triVC(mid[j], mid[i], top, sideTone, sideTone, topCol, 0.07, topMat);
  }
}

function grassTuft(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  h: number,
  w: number,
  color: string,
  rot = 0,
  yBase = BASE_GROUND_Y,
  withFlowers = false
): void {
  const y0 = yBase - 0.02;
  const qBase = scaleRgb(color, 0.84);
  const qTip = scaleRgb(color, 1.16);
  const matId = withFlowers ? SURFACE.frondFlower : SURFACE.frondGrass;
  const rw = Math.max(w * 2.45, h * 1.24);
  const rh = h * (withFlowers ? 1.5 : 1.38);
  for (let k = 0; k < 2; k++) {
    const a = rot + k * (Math.PI * 0.52) + 0.18;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const leanX = -sa * rh * 0.28;
    const leanZ = ca * rh * 0.28;
    const pBL: Vec3 = [x - ca * rw, y0, z - sa * rw];
    const pBR: Vec3 = [x + ca * rw, y0, z + sa * rw];
    const pTR: Vec3 = [x + ca * rw * 1.08 + leanX, y0 + rh, z + sa * rw * 1.08 + leanZ];
    const pTL: Vec3 = [x - ca * rw * 1.08 + leanX, y0 + rh, z - sa * rw * 1.08 + leanZ];
    frondCard(mb, pBL, pBR, pTR, pTL, 0.48, 0.48, 0.88, 0.88, qBase, qBase, qTip, qTip, 0.025, 0.0, matId);
  }
}

function zacatonCluster(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  scale: number,
  rot: number,
  seed: number,
  yBase = BASE_GROUND_Y,
  detailed = true
): void {
  const y0 = yBase - 0.02;
  const blades = detailed ? 8 : 4;
  const matOff = SURFACE.leaf * 4;
  for (let i = 0; i < blades; i++) {
    const a = rot + i * ((Math.PI * 2) / blades) + (rand(seed, i + 3) - 0.5) * 0.42;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const outer = i % 2 === 0;
    const h = (outer ? 0.74 : 0.56) + rand(seed, 15 + i) * 0.56;
    const bh = h * scale;
    const spreadMid = (outer ? 0.26 : 0.17) * scale * (0.85 + rand(seed, 25 + i) * 0.35);
    const spreadTip = (outer ? 0.58 : 0.38) * scale * (0.82 + rand(seed, 35 + i) * 0.4);
    const bw = (outer ? 0.072 : 0.06) * scale;
    const bx = -sa * bw;
    const bz = ca * bw;
    const colKey = i % 4 === 0 ? 'zacatonStraw' : i % 4 === 1 ? 'zacatonDry' : i % 4 === 2 ? 'zacatonTan' : 'tuft';
    const qRoot = scaleRgb(colKey, 0.64);
    const qMid = rgb(colKey);
    const qTip = scaleRgb(colKey, 1.14);
    const rOff = 0.07 * scale;
    const pL: Vec3 = [x + ca * rOff - bx, y0, z + sa * rOff - bz];
    const pR: Vec3 = [x + ca * rOff + bx, y0, z + sa * rOff + bz];
    const mL: Vec3 = [x + ca * spreadMid - bx * 0.58, y0 + bh * 0.64, z + sa * spreadMid - bz * 0.58];
    const mR: Vec3 = [x + ca * spreadMid + bx * 0.58, y0 + bh * 0.64, z + sa * spreadMid + bz * 0.58];
    const tip: Vec3 = [x + ca * spreadTip, y0 + bh * (outer ? 0.94 : 1.04), z + sa * spreadTip];
    const n1 = norm3(cross3(sub3(pR, pL), sub3(mL, pL)));
    const n2 = norm3(cross3(sub3(mR, mL), sub3(tip, mL)));
    mb.data.push(
      pL[0], pL[1], pL[2], n1[0], n1[1], n1[2], qRoot[0], qRoot[1], qRoot[2], matOff + 0.025,
      pR[0], pR[1], pR[2], n1[0], n1[1], n1[2], qRoot[0], qRoot[1], qRoot[2], matOff + 0.025,
      mR[0], mR[1], mR[2], n1[0], n1[1], n1[2], qMid[0], qMid[1], qMid[2], matOff,
      pL[0], pL[1], pL[2], n1[0], n1[1], n1[2], qRoot[0], qRoot[1], qRoot[2], matOff + 0.025,
      mR[0], mR[1], mR[2], n1[0], n1[1], n1[2], qMid[0], qMid[1], qMid[2], matOff,
      mL[0], mL[1], mL[2], n1[0], n1[1], n1[2], qMid[0], qMid[1], qMid[2], matOff,
      mL[0], mL[1], mL[2], n2[0], n2[1], n2[2], qMid[0], qMid[1], qMid[2], matOff,
      mR[0], mR[1], mR[2], n2[0], n2[1], n2[2], qMid[0], qMid[1], qMid[2], matOff,
      tip[0], tip[1], tip[2], n2[0], n2[1], n2[2], qTip[0], qTip[1], qTip[2], matOff
    );
  }
}

function wildMaguey(mb: TrainMeshBuilder, x: number, z: number, scale: number, rot: number, yBase = BASE_GROUND_Y): void {
  const y0 = yBase - 0.02;
  for (let i = 0; i < 8; i++) {
    const a = rot + i * ((Math.PI * 2) / 8);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const outer = i % 2 === 0;
    const len = (outer ? 0.92 : 0.68) * scale;
    const lift = (outer ? 0.52 : 0.78) * scale;
    const w = 0.13 * scale;
    const sx = -sa * w;
    const sz = ca * w;
    const cKey = outer ? 'maguey' : 'magueyLight';
    const bL: Vec3 = [x + ca * 0.06 - sx, y0, z + sa * 0.06 - sz];
    const bR: Vec3 = [x + ca * 0.06 + sx, y0, z + sa * 0.06 + sz];
    const tip: Vec3 = [x + ca * len, y0 + lift, z + sa * len];
    mb.tri(bL, bR, tip, cKey, 0.04);
  }
}

function fernCluster(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  size: number,
  rot: number,
  color: string,
  yBase = BASE_GROUND_Y,
  detailed = true
): void {
  const count = detailed ? 6 : 4;
  const root = scaleRgb('fernDark', 0.85);
  const mid = rgb(color);
  const tip = scaleRgb('fernLight', 1.08);
  const seed = Math.floor((x + 32) * 33 + (z + 32) * 73);
  for (let i = 0; i < count; i++) {
    const angle = rot + (i * Math.PI * 2) / count + (rand(seed, 9 + i) - 0.5) * 0.46;
    const length = size * (1.02 + rand(seed, 19 + i) * 0.58);
    const arch = size * (0.56 + rand(seed, 29 + i) * 0.42);
    archedFrondFan(mb, x, yBase + 0.006, z, angle, length, length * 0.24, arch, arch * 0.26, root, mid, tip, 0, SURFACE.frondFern, 0.025);
  }
}

function fallenLog(
  mb: TrainMeshBuilder,
  x: number,
  z: number,
  len: number,
  r: number,
  rot: number,
  mossy: boolean,
  tileSeed: number,
  nearTrack: boolean
): void {
  const ca = Math.cos(rot);
  const sa = Math.sin(rot);
  const hx = ca * len * 0.5;
  const hz = sa * len * 0.5;
  const x0 = Math.max(-22.5, Math.min(22.5, x - hx));
  const z0 = Math.max(-22.5, Math.min(22.5, z - hz));
  const x1 = Math.max(-22.5, Math.min(22.5, x + hx));
  const z1 = Math.max(-22.5, Math.min(22.5, z + hz));
  const yA = tileMeshHeight(x0, z0, tileSeed, nearTrack, true) + r * 0.6;
  const yB = tileMeshHeight(x1, z1, tileSeed, nearTrack, true) + r * 0.6;
  angledTrunkAO(mb, x0, yA, z0, x1, yB, z1, r, r * 0.82, 'deadWoodDark', 'deadWood', 6, false, 0.025, SURFACE.bark, 0.78, 0.92, tileSeed + 37);
  const vx = x1 - x0;
  const vy = yB - yA;
  const vz = z1 - z0;
  const l = Math.hypot(vx, vy, vz) || 1;
  const ax = vx / l;
  const ay = vy / l;
  const az = vz / l;
  const u = norm3(cross3([0, 1, 0], [ax, ay, az]));
  const w = norm3(cross3([ax, ay, az], u));
  const capEnd = (cx: number, cy: number, cz: number, rad: number, flip: boolean) => {
    const ctr: Vec3 = [cx, cy, cz];
    const pts: Vec3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      pts.push([cx + (u[0] * cs + w[0] * sn) * rad, cy + (u[1] * cs + w[1] * sn) * rad, cz + (u[2] * cs + w[2] * sn) * rad]);
    }
    const cCtr = rgb('stumpHeart');
    const cRim = rgb('stumpTop');
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      if (flip) mb.triVC(ctr, pts[j], pts[i], cCtr, cRim, cRim, 0.03, SURFACE.stumpRing);
      else mb.triVC(ctr, pts[i], pts[j], cCtr, cRim, cRim, 0.03, SURFACE.stumpRing);
    }
  };
  capEnd(x0, yA, z0, r * 0.92, true);
  capEnd(x1, yB, z1, r * 0.76, false);
  const midY = (yA + yB) * 0.5;
  const sx = x - ca * len * 0.18;
  const sy = midY + r * 0.15;
  const sz = z - sa * len * 0.18;
  angledTrunkAO(mb, sx, sy, sz, sx - sa * r * 1.8, sy + r * 1.35, sz + ca * r * 1.8, r * 0.26, r * 0.09, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.8, 0.96, 0);
  if (mossy) {
    leafBoughCluster(mb, x + ca * len * 0.1, midY + r * 0.64, z + sa * len * 0.1, r * 1.35, r * 0.42, r * 0.92, 'mossVelvet', 'mossLog', 'mossRich', rot, tileSeed + 91, 0.025, 5, SURFACE.moss);
    leafBoughCluster(mb, x - ca * len * 0.24, midY + r * 0.56, z - sa * len * 0.24, r * 0.88, r * 0.32, r * 0.74, 'mossVelvet', 'mossRich', 'mossLog', rot + 0.8, tileSeed + 99, 0.025, 4, SURFACE.moss);
  }
}

function treeStump(mb: TrainMeshBuilder, x: number, z: number, r: number, h: number, rot: number, yBase = BASE_GROUND_Y): void {
  const y0 = yBase - 0.05;
  angledTrunkAO(mb, x, y0, z, x, y0 + h, z, r * 1.18, r * 0.86, 'encinoBarkDark', 'encinoBark', 6, false, 0.025, SURFACE.bark, 0.68, 0.96, Math.round(rot * 100) + 11);
  for (let k = 0; k < 3; k++) {
    const a = rot + k * 2.094;
    const ex = x + Math.cos(a) * r * 1.58;
    const ez = z + Math.sin(a) * r * 1.58;
    angledTrunkAO(mb, x + Math.cos(a) * r * 0.62, y0 + h * 0.42, z + Math.sin(a) * r * 0.62, ex, y0 - 0.04, ez, r * 0.32, r * 0.14, 'encinoBarkDark', 'encinoBarkDark', 4, true, 0.025, SURFACE.bark, 0.74, 0.6, 0);
  }
  const topY = y0 + h + 0.005;
  const ctr: Vec3 = [x, topY + 0.012, z];
  const pts: Vec3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const rad = r * (0.81 + 0.06 * rand(Math.round(rot * 71) + 5, i));
    pts.push([x + Math.cos(a) * rad, topY + (i % 3 === 0 ? 0.014 : -0.006), z + Math.sin(a) * rad]);
  }
  const cHeart = rgb('stumpHeart');
  const cEdge = rgb('stumpTop');
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    mb.triVC(ctr, pts[j], pts[i], cHeart, cEdge, cEdge, 0.03, SURFACE.stumpRing);
  }
}

function abandonedPost(mb: TrainMeshBuilder, x: number, z: number, rot: number, yBase = BASE_GROUND_Y): void {
  const y0 = yBase - 0.08;
  const leanX = Math.cos(rot) * 0.34;
  const leanZ = Math.sin(rot) * 0.22;
  const h = 3.45;
  angledTrunk(mb, x, y0, z, x + leanX, y0 + h, z + leanZ, 0.11, 0.085, 'postWood', 5, true, 0.03);
  const cx = x + leanX * 0.88;
  const cy = y0 + h - 0.36;
  const cz = z + leanZ * 0.88;
  const perpX = -Math.sin(rot);
  const perpZ = Math.cos(rot);
  angledTrunk(mb, cx - perpX * 0.62, cy - 0.08, cz - perpZ * 0.62, cx + perpX * 0.62, cy + 0.12, cz + perpZ * 0.62, 0.045, 0.045, 'postWood', 4, true, 0.03);
  mb.box(cx + perpX * 0.46, cy + 0.16, cz + perpZ * 0.46, 0.08, 0.1, 0.08, 'rustMetal', null, null, 0.08);
  mb.box(cx - perpX * 0.46, cy - 0.02, cz - perpZ * 0.46, 0.08, 0.1, 0.08, 'rustMetal', null, null, 0.08);
}

function abandonedMilestone(mb: TrainMeshBuilder, x: number, z: number, rot: number, yBase = BASE_GROUND_Y): void {
  const y0 = yBase - 0.05;
  mb.cylinder(x, y0 + 0.42, z, 0.22, 0.84, 'y', 'milestoneStone', 5, 0.06, 0.19, true, false);
  rockPoly(mb, x + Math.cos(rot) * 0.24, z + Math.sin(rot) * 0.24, 0.24, 0.18, 0.22, 'basaltMoss', rot, 41, 4, yBase);
}

function forestFloorDetail(
  mb: TrainMeshBuilder,
  seed: number,
  nearTrack: boolean,
  surfaceY: (x: number, z: number) => number
): void {
  const count = nearTrack ? 24 : 14;
  const zone = Math.floor(seed / 5) % 4;
  const s = seed * 733 + 147;
  for (let i = 0; i < count; i++) {
    const x = -21.5 + 43 * rand(s, 3 + i);
    const sign = i % 2 === 0 ? 1 : -1;
    const z = nearTrack ? sign * (3.45 + Math.pow(rand(s, 23 + i), 1.42) * 14.6) : -20.5 + 41 * rand(s, 23 + i);
    const items = zone === 2 ? 3 : 4;
    for (let k = 0; k < items; k++) {
      const key = i * 19 + k;
      const dx = x + (rand(s, 74 + key) - 0.5) * 1.55;
      const dz = z + (rand(s, 189 + key) - 0.5) * 1.48;
      if (Math.abs(dx) > 22.8 || Math.abs(dz) > 22.8 || (nearTrack && Math.abs(dz) < 3.22)) continue;
      const yr = surfaceY(dx, dz);
      const turn = rand(s, 309 + key) * Math.PI * 2;
      const roll = rand(s, 414 + key);
      if (k === 0) {
        const tall = 0.18 + roll * 0.28;
        if ((zone === 2 && i % 2 === 0) || (zone !== 3 && i % 5 === 2)) {
          zacatonCluster(mb, dx, dz, tall * 0.62, turn, s + key, yr, false);
        } else if ((zone === 3 && i % 2 === 0) || (zone === 0 && i % 3 === 1) || (nearTrack && i % 3 === 0)) {
          fernCluster(mb, dx, dz, tall * 1.85, turn, i % 2 === 0 ? 'fern' : 'fernLight', yr, true);
        } else {
          grassTuft(mb, dx, dz, tall, 0.11 + rand(s, 624 + key) * 0.13, zone === 2 ? 'zacatonDry' : zone === 3 ? 'fernDark' : 'tuft', turn, yr, i % 3 === 0);
        }
      } else if (k === 1 && (zone === 0 || zone === 1) && roll < 0.46) {
        if (roll < 0.24) {
          const coneLen = 0.095 + rand(s, 515 + key) * 0.055;
          const coneR = 0.038 + rand(s, 223 + key) * 0.018;
          const ca = Math.cos(turn);
          const sa = Math.sin(turn);
          const p0: Vec3 = [dx - ca * coneLen * 0.5, yr + coneR * 0.68, dz - sa * coneLen * 0.5];
          const p1: Vec3 = [dx + ca * coneLen * 0.5, yr + coneR * 0.82, dz + sa * coneLen * 0.5];
          const m1: Vec3 = [dx - sa * coneR, yr + coneR * 1.28, dz + ca * coneR];
          const m2: Vec3 = [dx + sa * coneR, yr + coneR * 1.28, dz - ca * coneR];
          const cDark = scaleRgb('pineCone', 0.78);
          const cMid = rgb('pineCone');
          const cHi = scaleRgb('ocoteBark', 1.02);
          mb.triVC(p0, m2, m1, cDark, cMid, cHi, 0.03, SURFACE.bark);
          mb.triVC(p1, m1, m2, cDark, cHi, cMid, 0.03, SURFACE.bark);
        } else {
          const pr = 0.065 + rand(s, 515 + key) * 0.085;
          const ph = pr * (0.46 + rand(s, 223 + key) * 0.32);
          const ca = Math.cos(turn);
          const sa = Math.sin(turn);
          const b0: Vec3 = [dx - ca * pr, yr - 0.012, dz - sa * pr];
          const b1: Vec3 = [dx + sa * pr * 0.85, yr - 0.012, dz - ca * pr * 0.85];
          const b2: Vec3 = [dx + ca * pr, yr - 0.012, dz + sa * pr];
          const b3: Vec3 = [dx - sa * pr * 0.85, yr - 0.012, dz + ca * pr * 0.85];
          const top: Vec3 = [dx + ca * pr * 0.14, yr + ph, dz + sa * pr * 0.14];
          const cB = scaleRgb('basaltDark', 0.76);
          const cT = rgb('basaltLight');
          mb.triVC(b1, b0, top, cB, cB, cT, 0.05, SURFACE.stone);
          mb.triVC(b2, b1, top, cB, cB, cT, 0.05, SURFACE.stone);
          mb.triVC(b3, b2, top, cB, cB, cT, 0.05, SURFACE.stone);
          mb.triVC(b0, b3, top, cB, cB, cT, 0.05, SURFACE.stone);
        }
      } else if (k === 2 && roll < 0.66) {
        const ca = Math.cos(turn);
        const sa = Math.sin(turn);
        const len = 0.26 + rand(s, 515 + key) * 0.42;
        const w = 0.024 + rand(s, 223 + key) * 0.015;
        const xA = dx - ca * len * 0.5;
        const zA = dz - sa * len * 0.5;
        const xB = dx + ca * len * 0.5;
        const zB = dz + sa * len * 0.5;
        const yA = surfaceY(xA, zA) + 0.014;
        const yB = surfaceY(xB, zB) + 0.018;
        const pL0: Vec3 = [xA - sa * w, yA, zA + ca * w];
        const pR0: Vec3 = [xA + sa * w, yA, zA - ca * w];
        const pL1: Vec3 = [xB - sa * w * 0.6, yB, zB + ca * w * 0.6];
        const pR1: Vec3 = [xB + sa * w * 0.6, yB, zB - ca * w * 0.6];
        const topM: Vec3 = [dx, (yA + yB) * 0.5 + w * 1.35, dz];
        const cTwig = rgb(zone === 3 ? 'deadWood' : 'dryTwig');
        const cTwigD = scaleRgb('deadWoodDark', 0.86);
        mb.triVC(pR0, pL0, topM, cTwigD, cTwigD, cTwig, 0.03, SURFACE.bark);
        mb.triVC(pR1, pR0, topM, cTwigD, cTwig, cTwig, 0.03, SURFACE.bark);
        mb.triVC(pL1, pR1, topM, cTwig, cTwig, cTwigD, 0.03, SURFACE.bark);
        mb.triVC(pL0, pL1, topM, cTwig, cTwigD, cTwig, 0.03, SURFACE.bark);
      } else {
        const c = Math.cos(turn);
        const q = Math.sin(turn);
        const len = 0.14 + rand(s, 515 + key) * 0.2;
        const w = 0.065 + rand(s, 223 + key) * 0.07;
        const a: Vec3 = [dx - c * len, surfaceY(dx - c * len, dz - q * len) + 0.008, dz - q * len];
        const b: Vec3 = [dx + q * w, surfaceY(dx + q * w, dz - c * w) + 0.008, dz - c * w];
        const d: Vec3 = [dx + c * len, surfaceY(dx + c * len, dz + q * len) + 0.008, dz + q * len];
        const e: Vec3 = [dx - q * w, surfaceY(dx - q * w, dz + c * w) + 0.008, dz + c * w];
        const tip: Vec3 = [dx, yr + 0.036, dz];
        const tone = zone === 3 ? 'mossRich' : zone === 1 ? (k % 2 === 0 ? 'hojarasca' : 'leafDry') : zone === 2 ? 'zacatonDry' : k % 2 === 0 ? 'ocoxalCopper' : 'ocoxalLight';
        const cEdge = scaleRgb(tone, 0.88);
        const cMid = scaleRgb(tone, 1.04);
        mb.triVC(b, a, tip, cEdge, cEdge, cMid, 0.025, SURFACE.ground);
        mb.triVC(d, b, tip, cEdge, cEdge, cMid, 0.025, SURFACE.ground);
        mb.triVC(e, d, tip, cEdge, cEdge, cMid, 0.025, SURFACE.ground);
        mb.triVC(a, e, tip, cEdge, cEdge, cMid, 0.025, SURFACE.ground);
      }
    }
  }
}

export function buildSceneryTileGeometry(
  seed: number,
  nearTrack: boolean,
  lod: 0 | 1 | 2
): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  const isClose = lod >= 2;
  const isMid = lod === 1;
  const meshDet = lod >= 1;
  const zone = Math.floor(seed / 5) % 4;
  const sBase = seed * 131 + 17;
  const surfaceY = (x: number, z: number) => tileMeshHeight(x, z, seed, nearTrack, meshDet);

  buildTerrainSurface(mb, seed, nearTrack, meshDet);

  const zonePatches = [
    ['ocoxalCopper', 'tierraFria', 'ocoxal', 'mossRich', 'ocoxalLight'],
    ['hojarasca', 'ocoxal', 'leafDry', 'tierraFria', 'clover'],
    ['dryGrass', 'tierraFria', 'ocoxalLight', 'clover', 'hojarasca'],
    ['mossVelvet', 'dampSoil', 'mossRich', 'tierraFria', 'ocoxal'],
  ][zone];
  const patchCount = isClose ? 7 : isMid ? 4 : 2;
  for (let i = 0; i < patchCount; i++) {
    const px = (rand(sBase, 10 + i) * 2 - 1) * 18.5;
    let pz = (rand(sBase, 30 + i) * 2 - 1) * 18.5;
    if (nearTrack && Math.abs(pz) < 5.2) pz = (pz >= 0 ? 1 : -1) * (5.6 + rand(sBase, 35 + i) * 12.5);
    const rx = 3.1 + rand(sBase, 50 + i) * 4.7;
    const rz = 2.7 + rand(sBase, 70 + i) * 4.1;
    const pCol = zonePatches[(seed + i) % zonePatches.length];
    groundPatchSloped(mb, px, pz, rx, rz, pCol, isClose ? 7 : isMid ? 6 : 5, rand(sBase, 90 + i) * 6.28, sBase + i * 19, seed, nearTrack, 0.017 + (i % 3) * 0.004, meshDet);
  }
  if (meshDet && nearTrack) {
    const edgeCount = isClose ? 5 : 3;
    for (let i = 0; i < edgeCount; i++) {
      const sx = (rand(sBase, 1400 + i) * 2 - 1) * 20.0;
      const side = i % 2 === 0 ? 1 : -1;
      const sz = side * (3.2 + rand(sBase, 1420 + i) * 2.4);
      const colEdge = zone === 3 ? 'dampSoil' : zone === 2 ? 'dryGrass' : i % 2 === 0 ? 'ocoxalCopper' : 'tierraFria';
      groundPatchSloped(mb, sx, sz, 1.7 + rand(sBase, 1440 + i) * 1.8, 0.85 + rand(sBase, 1460 + i) * 0.95, colEdge, 6, rand(sBase, 1480 + i) * 6.28, sBase + i * 29, seed, nearTrack, 0.015, true);
    }
  }

  const groveCount = zone === 2 ? 3 : 4;
  const groves: { x: number; z: number; r: number }[] = [];
  for (let g = 0; g < groveCount; g++) {
    const gx = (rand(sBase, 300 + g) * 2 - 1) * 18.0;
    let gz: number;
    if (nearTrack) {
      const side = g === groveCount - 1 ? 1 : -1;
      const minDist = side > 0 ? 15.2 : zone === 2 ? 9.8 : 7.4;
      gz = side * (minDist + rand(sBase, 320 + g) * (20.5 - minDist));
    } else {
      gz = (rand(sBase, 320 + g) * 2 - 1) * 17.5;
      if (zone === 2) gz = gz >= 0 ? Math.max(7.8, gz) : Math.min(-7.8, gz);
    }
    groves.push({ x: gx, z: gz, r: (zone === 0 ? 6.8 : zone === 2 ? 5.6 : 7.0) + rand(sBase, 340 + g) * 4.0 });
  }

  const targetCount = zone === 0 ? 26 : zone === 1 ? 23 : zone === 2 ? 16 : 22;
  const placed: { x: number; z: number; r: number }[] = [];
  let frontTrees = 0;

  for (let i = 0; i < targetCount; i++) {
    const vergePine = nearTrack && i === 0 && zone !== 2;
    const rKind = rand(sBase, 560 + i);
    const rot = rand(sBase, 600 + i) * 6.283;
    let archetype = 'ocote_pine';
    if (zone === 0) {
      if (rKind < 0.1) archetype = 'sierra_shrub';
      else if (rKind < 0.54) archetype = 'ocote_pine';
      else if (rKind < 0.72) archetype = 'oyamel_fir';
      else if (rKind < 0.84) archetype = 'encino_oak';
      else if (rKind < 0.94) archetype = 'young_tree';
      else archetype = 'dry_damaged';
    } else if (zone === 1) {
      if (rKind < 0.09) archetype = 'sierra_shrub';
      else if (rKind < 0.43) archetype = 'encino_oak';
      else if (rKind < 0.71) archetype = 'ocote_pine';
      else if (rKind < 0.85) archetype = 'aile_alder';
      else if (rKind < 0.95) archetype = 'young_tree';
      else archetype = 'dry_damaged';
    } else if (zone === 2) {
      if (rKind < 0.26) archetype = 'sierra_shrub';
      else if (rKind < 0.48) archetype = 'young_tree';
      else if (rKind < 0.68) archetype = 'encino_oak';
      else if (rKind < 0.85) archetype = 'ocote_pine';
      else if (rKind < 0.94) archetype = 'aile_alder';
      else archetype = 'dry_damaged';
    } else {
      if (rKind < 0.1) archetype = 'sierra_shrub';
      else if (rKind < 0.46) archetype = 'oyamel_fir';
      else if (rKind < 0.62) archetype = 'ocote_pine';
      else if (rKind < 0.78) archetype = 'aile_alder';
      else if (rKind < 0.92) archetype = 'dry_damaged';
      else archetype = 'encino_oak';
    }

    let x: number;
    let z: number;
    const inGrove = i < Math.floor(targetCount * 0.72);
    if (inGrove) {
      const g = groves[i % groves.length];
      const ang = rand(sBase, 400 + i) * 6.283;
      const rad = (0.16 + Math.sqrt(rand(sBase, 440 + i)) * 0.84) * g.r;
      x = Math.max(-21.6, Math.min(21.6, g.x + Math.cos(ang) * rad));
      z = Math.max(-21.6, Math.min(21.6, g.z + Math.sin(ang) * rad));
    } else {
      x = (rand(sBase, 480 + i) * 2 - 1) * 21.6;
      if (nearTrack) {
        const side = rand(sBase, 525 + i) < 0.74 ? -1 : 1;
        const baseClear = side > 0 ? 5.0 : 7.0;
        z = side * (baseClear + rand(sBase, 520 + i) * (21.2 - baseClear));
      } else {
        z = (rand(sBase, 520 + i) * 2 - 1) * 21.6;
      }
    }

    if (vergePine) {
      const end = seed % 5 === 1 || seed % 5 === 2 ? 1 : -1;
      x = end * (15.2 + rand(sBase, 2191) * 5.75);
      z = 5.9 + rand(sBase, 2197) * 2.5;
    }
    const frontClearZone = nearTrack && z > 0;
    const borderPine =
      vergePine ||
      (frontClearZone &&
        frontTrees < 1 &&
        z >= 8.4 &&
        z <= 17.8 &&
        (archetype === 'ocote_pine' || (!inGrove && archetype === 'young_tree')));
    if (borderPine) archetype = 'ocote_pine';
    if (frontClearZone && !borderPine && archetype !== 'sierra_shrub' && archetype !== 'young_tree') {
      archetype = rand(sBase, 612 + i) < 0.72 ? 'sierra_shrub' : 'young_tree';
    }
    if (frontClearZone && z < 11.5 && archetype === 'young_tree') archetype = 'sierra_shrub';
    const minClear = frontClearZone
      ? archetype === 'sierra_shrub' ? 5.6 : borderPine ? 5.8 : 11.5
      : archetype === 'sierra_shrub' ? 4.2 : archetype === 'young_tree' ? 5.4 : 6.8;
    if (nearTrack && Math.abs(z) < minClear) continue;

    const minSep = archetype === 'sierra_shrub' ? 1.55 : archetype === 'young_tree' ? 2.15 : 2.65;
    let tooClose = false;
    for (let p = 0; p < placed.length; p++) {
      const dxp = x - placed[p].x;
      const dzp = z - placed[p].z;
      const req = Math.max(minSep, placed[p].r);
      if (dxp * dxp + dzp * dzp < req * req) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    placed.push({ x, z, r: minSep * 0.84 });
    if (borderPine) frontTrees++;

    const yBase = surfaceY(x, z);
    const frontBuffer = frontClearZone && !borderPine;
    const ageRoll = rand(sBase, 680 + i);
    const rawScale = 0.84 + ageRoll * 0.54;
    const scale = frontBuffer ? rawScale * 0.58 : borderPine ? rawScale * 1.16 : rawScale;
    const leanX = (rand(sBase, 710 + i) - 0.5) * 0.5 * scale;
    const leanZ = (rand(sBase, 740 + i) - 0.5) * 0.5 * scale;

    if (archetype === 'sierra_shrub') {
      const br = 0.78 + rand(sBase, 640 + i) * 0.58;
      const bCol = i % 3 === 0 ? 'shrubOlive' : i % 3 === 1 ? 'shrubDark' : 'shrubSage';
      const bHi = i % 2 === 0 ? 'shrubSage' : 'shrubOlive';
      if (isClose) {
        groundPatchSloped(mb, x + SUN_SH_X * 0.24 * br, z + SUN_SH_Z * 0.24 * br, br * 1.12, br * 0.88, 'shade', 6, SUN_SH_ROT, 0, seed, nearTrack, 0.013, true);
        for (let st = 0; st < 3; st++) {
          const sa = rot + st * 2.09 + (rand(sBase, 646 + i * 3 + st) - 0.5) * 0.45;
          const sx = x + Math.cos(sa) * (0.24 + st * 0.07) * br;
          const sz = z + Math.sin(sa) * (0.24 + st * 0.07) * br;
          const sy = yBase + (0.38 + st * 0.1) * br;
          angledTrunkAO(mb, x, yBase - 0.05, z, sx, sy, sz, 0.064, 0.024, 'encinoBarkDark', 'encinoBark', 4, false, 0.025, SURFACE.bark, 0.68, 0.92, 0);
          leafBoughCluster(mb, sx + Math.cos(sa) * 0.12 * br, sy + 0.18 * br, sz + Math.sin(sa) * 0.12 * br, br * (0.62 - st * 0.07), br * (0.44 - st * 0.04), br * (0.56 - st * 0.06), 'shrubDark', bCol, bHi, sa, sBase + i * 13 + st * 5, 0.01, 4, SURFACE.frondShrub);
        }
      } else if (isMid) {
        angledTrunkAO(mb, x, yBase - 0.05, z, x + Math.cos(rot) * 0.18 * br, yBase + 0.4 * br, z + Math.sin(rot) * 0.18 * br, 0.062, 0.028, 'encinoBarkDark', 'encinoBark', 3, false, 0.025, SURFACE.bark, 0.74, 0.9, 0);
        leafBoughCluster(mb, x + Math.cos(rot) * 0.18 * br, yBase + 0.56 * br, z + Math.sin(rot) * 0.18 * br, br * 0.78, br * 0.54, br * 0.72, 'shrubDark', bCol, bHi, rot, sBase + i * 7, 0.01, 4, SURFACE.frondShrub);
      } else {
        canopyPad(mb, x, yBase + 0.5 * br, z, br * 0.88, br * 0.58, br * 0.82, bCol, rot, sBase + i * 7, 0.01);
      }
      continue;
    }

    if (archetype === 'ocote_pine') {
      const tierBoost = ageRoll > 0.7 ? 1.16 : ageRoll < 0.28 ? 0.84 : 1.0;
      const sc = scale * tierBoost;
      const totalH = (8.2 + rand(sBase, 755 + i) * 2.4) * sc;
      const rBase = 0.28 * sc;
      const bowA = rot + 1.7;
      const bowMag = (0.14 + rand(sBase, 758 + i) * 0.18) * sc;
      const lowX = x + leanX * 0.26 + Math.cos(bowA) * bowMag * 0.65;
      const lowZ = z + leanZ * 0.26 + Math.sin(bowA) * bowMag * 0.65;
      const midX = x + leanX * 0.6 + Math.cos(bowA) * bowMag;
      const midZ = z + leanZ * 0.6 + Math.sin(bowA) * bowMag;
      const topX = x + leanX;
      const topZ = z + leanZ;
      const pDark = i % 2 === 0 ? 'ocoteDark' : 'pineDark';
      const pMid = i % 2 === 0 ? 'ocoteMid' : 'ocoteDark';
      const pHi = i % 3 === 0 ? 'ocoteLight' : 'ocoteMid';
      if (isClose) {
        groundPatchSloped(mb, x, z, 2.35 * sc, 2.05 * sc, i % 2 === 0 ? 'ocoxalCopper' : 'ocoxal', 6, rot, sBase + i * 7, seed, nearTrack, 0.012, true);
        groundPatchSloped(mb, x + SUN_SH_X * 1.15 * sc, z + SUN_SH_Z * 1.15 * sc, 2.35 * sc, 1.62 * sc, 'shade', 6, SUN_SH_ROT, 0, seed, nearTrack, 0.015, true);
        rootButtresses(mb, x, yBase, z, rBase * 1.08, 4, 'ocoteBarkDark', SURFACE.ocoteBark, rot, sBase + i * 13, surfaceY);
        curvedTrunkAO(
          mb,
          [[x, yBase - 0.14, z], [lowX, yBase + totalH * 0.28, lowZ], [midX, yBase + totalH * 0.6, midZ], [topX, yBase + totalH * 0.88, topZ]],
          [rBase * 1.2, rBase * 0.86, rBase * 0.56, rBase * 0.18],
          ['ocoteBarkDark', 'ocoteBark', 'ocoteBarkPlate', 'ocoteBark'],
          6,
          true,
          0.025,
          SURFACE.ocoteBark,
          [0.62, 0.9, 0.98, 1.02],
          sBase + i * 5
        );
        for (let st = 0; st < 2; st++) {
          const sa = rot + 1.1 + st * 2.9;
          const tSt = 0.26 + st * 0.11;
          const sx0 = x + (midX - x) * (tSt / 0.6);
          const sy0 = yBase + totalH * tSt;
          const sz0 = z + (midZ - z) * (tSt / 0.6);
          const sLen = (0.48 + rand(sBase, 759 + i * 3 + st) * 0.42) * sc;
          angledTrunkAO(mb, sx0, sy0, sz0, sx0 + Math.cos(sa) * sLen, sy0 - 0.08 * sc, sz0 + Math.sin(sa) * sLen, rBase * 0.18, rBase * 0.05, 'deadWoodDark', 'deadWood', 3, true, 0.025, SURFACE.bark, 0.72, 0.92, 0);
        }
        for (let b = 0; b < 4; b++) {
          const ba = rot + b * 1.62 + (rand(sBase, 760 + i * 5 + b) - 0.5) * 0.48;
          const tH = 0.36 + b * 0.139;
          const bx0 = x + leanX * tH + Math.cos(bowA) * bowMag * (1 - Math.abs(tH - 0.55));
          const by0 = yBase + totalH * tH;
          const bz0 = z + leanZ * tH + Math.sin(bowA) * bowMag * (1 - Math.abs(tH - 0.55));
          const bLen = (1.55 + rand(sBase, 770 + i * 5 + b) * 0.86) * sc * (1.08 - b * 0.12);
          const bx1 = bx0 + Math.cos(ba) * bLen;
          const by1 = by0 + (0.28 + b * 0.18) * sc;
          const bz1 = bz0 + Math.sin(ba) * bLen;
          angledTrunkAO(mb, bx0, by0, bz0, bx1, by1, bz1, rBase * (0.35 - b * 0.04), rBase * 0.09, 'ocoteBarkDark', 'ocoteBark', 4, true, 0.025, SURFACE.ocoteBark, 0.78, 0.96, 0);
          const subA = ba + (b % 2 === 0 ? 0.62 : -0.62);
          const mx = bx0 + (bx1 - bx0) * 0.56;
          const my = by0 + (by1 - by0) * 0.56;
          const mz = bz0 + (bz1 - bz0) * 0.56;
          const sx1 = mx + Math.cos(subA) * bLen * 0.52;
          const sy1 = my + 0.26 * sc;
          const sz1 = mz + Math.sin(subA) * bLen * 0.52;
          angledTrunkAO(mb, mx, my, mz, sx1, sy1, sz1, rBase * 0.16, rBase * 0.06, 'ocoteBark', 'ocoteBarkPlate', 3, true, 0.025, SURFACE.ocoteBark, 0.82, 0.98, 0);
          const cRad = (1.12 - b * 0.09) * sc;
          needleSprayCluster(mb, bx1 + Math.cos(ba) * 0.16 * sc, by1 + 0.3 * sc, bz1 + Math.sin(ba) * 0.16 * sc, cRad, cRad * 0.56, cRad * 0.86, pDark, pMid, pHi, ba, sBase + i * 17 + b, 0.005, b < 2);
          needleSprayCluster(mb, sx1, sy1 + 0.22 * sc, sz1, cRad * 0.72, cRad * 0.44, cRad * 0.66, pDark, pMid, pHi, subA, sBase + i * 19 + b, 0.005, false);
        }
        needleSprayCluster(mb, topX + Math.cos(rot + 0.5) * 0.54 * sc, yBase + totalH * 0.85, topZ + Math.sin(rot + 0.5) * 0.54 * sc, 1.42 * sc, 0.82 * sc, 1.26 * sc, pDark, pMid, pHi, rot + 0.7, sBase + i * 23, 0.005, true);
        needleSprayCluster(mb, topX - Math.cos(rot + 0.2) * 0.48 * sc, yBase + totalH * 0.93, topZ - Math.sin(rot + 0.2) * 0.48 * sc, 1.18 * sc, 0.72 * sc, 1.08 * sc, pDark, pMid, pHi, rot + 2.1, sBase + i * 29, 0.005, false);
        needleSprayCluster(mb, topX + Math.sin(rot) * 0.24 * sc, yBase + totalH * 1.01, topZ - Math.cos(rot) * 0.24 * sc, 0.88 * sc, 0.58 * sc, 0.82 * sc, pMid, pHi, 'ocoteLight', rot + 3.2, sBase + i * 33, 0.005, false);
      } else if (isMid) {
        groundPatchSloped(mb, x + SUN_SH_X * 1.05 * sc, z + SUN_SH_Z * 1.05 * sc, 2.05 * sc, 1.48 * sc, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
        angledTrunkAO(mb, x, yBase - 0.12, z, midX, yBase + totalH * 0.54, midZ, rBase * 1.12, rBase * 0.64, 'ocoteBarkDark', 'ocoteBark', 5, false, 0.025, SURFACE.ocoteBark, 0.68, 0.94, 0);
        angledTrunkAO(mb, midX, yBase + totalH * 0.52, midZ, topX, yBase + totalH * 0.86, topZ, rBase * 0.64, rBase * 0.22, 'ocoteBark', 'ocoteBarkPlate', 4, true, 0.025, SURFACE.ocoteBark, 0.9, 1.0, 0);
        for (let b = 0; b < 3; b++) {
          const ba = rot + b * 1.62 + (rand(sBase, 760 + i * 5 + b) - 0.5) * 0.48;
          const tH = 0.36 + b * 0.139;
          const bx0 = x + leanX * tH + Math.cos(bowA) * bowMag * (1 - Math.abs(tH - 0.55));
          const by0 = yBase + totalH * tH;
          const bz0 = z + leanZ * tH + Math.sin(bowA) * bowMag * (1 - Math.abs(tH - 0.55));
          const bLen = (1.55 + rand(sBase, 770 + i * 5 + b) * 0.86) * sc * (1.08 - b * 0.12);
          const bx1 = bx0 + Math.cos(ba) * bLen;
          const by1 = by0 + (0.28 + b * 0.18) * sc;
          const bz1 = bz0 + Math.sin(ba) * bLen;
          angledTrunkAO(mb, bx0, by0, bz0, bx1, by1, bz1, rBase * (0.34 - b * 0.04), rBase * 0.1, 'ocoteBarkDark', 'ocoteBark', 3, true, 0.025, SURFACE.ocoteBark, 0.8, 0.96, 0);
          const cRad = (1.18 - b * 0.1) * sc;
          needleSprayCluster(mb, bx1 + Math.cos(ba) * 0.16 * sc, by1 + 0.34 * sc, bz1 + Math.sin(ba) * 0.16 * sc, cRad, cRad * 0.58, cRad * 0.92, pDark, pMid, pHi, ba, sBase + i * 17 + b, 0.005, false);
        }
        needleSprayCluster(mb, topX + Math.cos(rot + 0.5) * 0.4 * sc, yBase + totalH * 0.88, topZ + Math.sin(rot + 0.5) * 0.4 * sc, 1.46 * sc, 0.86 * sc, 1.32 * sc, pDark, pMid, pHi, rot + 0.7, sBase + i * 23, 0.005, false);
        needleSprayCluster(mb, topX - Math.cos(rot) * 0.24 * sc, yBase + totalH * 0.98, topZ - Math.sin(rot) * 0.24 * sc, 1.02 * sc, 0.68 * sc, 0.94 * sc, pMid, pHi, 'ocoteLight', rot + 2.2, sBase + i * 29, 0.005, false);
      } else {
        angledTrunkAO(mb, x, yBase - 0.12, z, topX, yBase + totalH * 0.84, topZ, rBase, rBase * 0.28, 'ocoteBarkDark', 'ocoteBark', 4, false, 0.025, SURFACE.ocoteBark, 0.74, 0.96, 0);
        canopyPad(mb, topX + Math.cos(rot) * 0.55 * sc, yBase + totalH * 0.53, topZ + Math.sin(rot) * 0.55 * sc, 1.68 * sc, 1.04 * sc, 1.52 * sc, pDark, rot, sBase + i * 17, 0.005);
        canopyPad(mb, topX - Math.cos(rot) * 0.35 * sc, yBase + totalH * 0.86, topZ - Math.sin(rot) * 0.35 * sc, 1.54 * sc, 1.08 * sc, 1.42 * sc, pMid, rot + 0.9, sBase + i * 23, 0.005);
        canopyPad(mb, topX, yBase + totalH * 1.0, topZ, 0.98 * sc, 0.74 * sc, 0.92 * sc, pHi, rot + 1.8, sBase + i * 29, 0.005);
      }
    } else if (archetype === 'encino_oak') {
      const wide = 1.06 + rand(sBase, 768 + i) * 0.26;
      const forkH = (2.05 + rand(sBase, 770 + i) * 0.72) * scale;
      const rBase = 0.38 * scale;
      const bendX = (rand(sBase, 769 + i) - 0.5) * 0.28 * scale;
      const bendZ = (rand(sBase, 771 + i) - 0.5) * 0.28 * scale;
      const kneeX = x + bendX;
      const kneeZ = z + bendZ;
      const fx = x + leanX * 0.38 + bendX * 0.6;
      const fz = z + leanZ * 0.38 + bendZ * 0.6;
      const tonePick = i % 4;
      const cMain = tonePick === 0 ? 'encinoOlive' : tonePick === 1 ? 'encinoDark' : tonePick === 2 ? 'encinoGreyGreen' : 'encinoOlive';
      const cHi = tonePick === 3 ? 'encinoOchre' : tonePick === 1 ? 'encinoGreyGreen' : 'encinoOlive';
      const cShade = 'encinoDark';
      const hasDeadLimb = rand(sBase, 772 + i) < 0.26;
      const limbCount = rand(sBase, 773 + i) < 0.55 ? 4 : 3;
      if (isClose) {
        groundPatchSloped(mb, x, z, 2.55 * scale * wide, 2.2 * scale * wide, i % 2 === 0 ? 'hojarasca' : 'leafDry', 6, rot, sBase + i * 11, seed, nearTrack, 0.012, true);
        groundPatchSloped(mb, x + SUN_SH_X * 1.12 * scale, z + SUN_SH_Z * 1.12 * scale, 2.62 * scale * wide, 1.88 * scale * wide, 'shade', 6, SUN_SH_ROT, 0, seed, nearTrack, 0.015, true);
        rootButtresses(mb, x, yBase, z, rBase * 1.15, 4, 'encinoBarkDark', SURFACE.bark, rot + 0.3, sBase + i * 15, surfaceY);
        curvedTrunkAO(
          mb,
          [[x, yBase - 0.14, z], [kneeX, yBase + forkH * 0.52, kneeZ], [fx, yBase + forkH, fz]],
          [rBase * 1.24, rBase * 0.92, rBase * 0.76],
          ['encinoBarkDark', 'encinoBark', 'encinoBarkLight'],
          6,
          false,
          0.025,
          SURFACE.bark,
          [0.64, 0.88, 0.96],
          sBase + i * 21
        );
        for (let b = 0; b < limbCount; b++) {
          const ba = rot + b * ((Math.PI * 2) / limbCount) + (rand(sBase, 774 + i * 5 + b) - 0.5) * 0.45;
          const spread = (1.42 + rand(sBase, 780 + i * 5 + b) * 0.64) * scale * wide;
          const limbTopY = yBase + forkH + (1.38 + b * 0.26 + rand(sBase, 785 + i * 5 + b) * 0.44) * scale;
          const bx = fx + Math.cos(ba) * spread;
          const bz = fz + Math.sin(ba) * spread;
          const midLx = fx + Math.cos(ba) * spread * 0.54;
          const midLy = yBase + forkH + (limbTopY - (yBase + forkH)) * 0.48;
          const midLz = fz + Math.sin(ba) * spread * 0.54;
          angledTrunkAO(mb, fx, yBase + forkH - 0.12, fz, bx, limbTopY, bz, rBase * 0.48, rBase * 0.18, 'encinoBarkDark', 'encinoBark', 5, true, 0.025, SURFACE.bark, 0.74, 0.96, sBase + i * 27 + b);
          const subA = ba + (b % 2 === 0 ? 0.68 : -0.68);
          const subLen = spread * 0.6;
          const sbx = midLx + Math.cos(subA) * subLen;
          const sby = midLy + 0.88 * scale;
          const sbz = midLz + Math.sin(subA) * subLen;
          angledTrunkAO(mb, midLx, midLy, midLz, sbx, sby, sbz, rBase * 0.24, rBase * 0.09, 'encinoBark', 'encinoBarkLight', 4, true, 0.025, SURFACE.bark, 0.82, 0.98, 0);
          const cPick = b === 0 ? cMain : b === 1 ? cHi : b === 2 ? cShade : cMain;
          leafBoughCluster(mb, bx + Math.cos(ba) * 0.24 * scale, limbTopY + 0.46 * scale, bz + Math.sin(ba) * 0.24 * scale, 1.18 * scale * wide, 0.78 * scale, 1.06 * scale * wide, cShade, cPick, cHi, ba, sBase + i * 31 + b, 0.01, 5, SURFACE.leaf);
          leafBoughCluster(mb, sbx + Math.cos(subA) * 0.16 * scale, sby + 0.34 * scale, sbz + Math.sin(subA) * 0.16 * scale, 0.92 * scale * wide, 0.66 * scale, 0.86 * scale * wide, cShade, cMain, cHi, subA, sBase + i * 35 + b, 0.01, 4, SURFACE.leaf);
        }
        leafBoughCluster(mb, fx + Math.cos(rot + 1.1) * 0.52 * scale, yBase + forkH + 2.68 * scale, fz + Math.sin(rot + 1.1) * 0.52 * scale, 1.38 * scale * wide, 0.92 * scale, 1.24 * scale * wide, cShade, cMain, cHi, rot + 1.3, sBase + i * 37, 0.01, 5, SURFACE.leaf);
        leafBoughCluster(mb, fx - Math.cos(rot + 0.4) * 0.62 * scale, yBase + forkH + 2.18 * scale, fz - Math.sin(rot + 0.4) * 0.62 * scale, 1.08 * scale * wide, 0.76 * scale, 0.98 * scale * wide, cShade, cShade, cMain, rot + 2.6, sBase + i * 39, 0.01, 4, SURFACE.leaf);
        if (hasDeadLimb) {
          const da = rot + 3.8;
          angledTrunkAO(mb, fx, yBase + forkH + 0.15 * scale, fz, fx + Math.cos(da) * 2.05 * scale, yBase + forkH + 1.25 * scale, fz + Math.sin(da) * 2.05 * scale, rBase * 0.22, rBase * 0.07, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.74, 0.94, 0);
        }
      } else if (isMid) {
        groundPatchSloped(mb, x + SUN_SH_X * 1.05 * scale, z + SUN_SH_Z * 1.05 * scale, 2.25 * scale * wide, 1.72 * scale * wide, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
        angledTrunkAO(mb, x, yBase - 0.12, z, fx, yBase + forkH, fz, rBase * 1.16, rBase * 0.74, 'encinoBarkDark', 'encinoBark', 5, false, 0.025, SURFACE.bark, 0.68, 0.94, 0);
        for (let b = 0; b < 3; b++) {
          const ba = rot + b * ((Math.PI * 2) / limbCount) + (rand(sBase, 774 + i * 5 + b) - 0.5) * 0.45;
          const spread = (1.42 + rand(sBase, 780 + i * 5 + b) * 0.64) * scale * wide;
          const limbTopY = yBase + forkH + (1.38 + b * 0.26 + rand(sBase, 785 + i * 5 + b) * 0.44) * scale;
          const bx = fx + Math.cos(ba) * spread;
          const bz = fz + Math.sin(ba) * spread;
          angledTrunkAO(mb, fx, yBase + forkH - 0.12, fz, bx, limbTopY, bz, rBase * 0.46, rBase * 0.18, 'encinoBarkDark', 'encinoBark', 4, true, 0.025, SURFACE.bark, 0.78, 0.96, 0);
          leafBoughCluster(mb, bx + Math.cos(ba) * 0.22 * scale, limbTopY + 0.52 * scale, bz + Math.sin(ba) * 0.22 * scale, 1.32 * scale * wide, 0.9 * scale, 1.2 * scale * wide, cShade, b === 0 ? cMain : b === 1 ? cHi : cShade, cHi, ba, sBase + i * 31 + b, 0.01, 4, SURFACE.leaf);
        }
        leafBoughCluster(mb, fx + Math.cos(rot + 1.1) * 0.42 * scale, yBase + forkH + 2.58 * scale, fz + Math.sin(rot + 1.1) * 0.42 * scale, 1.46 * scale * wide, 0.98 * scale, 1.34 * scale * wide, cShade, cMain, cHi, rot + 1.3, sBase + i * 37, 0.01, 4, SURFACE.leaf);
      } else {
        angledTrunkAO(mb, x, yBase - 0.12, z, fx, yBase + forkH, fz, rBase, rBase * 0.66, 'encinoBarkDark', 'encinoBark', 4, false, 0.025, SURFACE.bark, 0.74, 0.94, 0);
        canopyPad(mb, fx + Math.cos(rot) * 0.65 * scale, yBase + forkH + 1.82 * scale, fz + Math.sin(rot) * 0.65 * scale, 2.08 * scale * wide, 1.4 * scale, 1.88 * scale * wide, cMain, rot, sBase + i * 31, 0.01);
        canopyPad(mb, fx - Math.cos(rot) * 0.65 * scale, yBase + forkH + 2.42 * scale, fz - Math.sin(rot) * 0.65 * scale, 1.6 * scale * wide, 1.16 * scale, 1.48 * scale * wide, cHi, rot + 1.1, sBase + i * 37, 0.01);
      }
    } else if (archetype === 'oyamel_fir') {
      const sc = scale * (0.92 + rand(sBase, 790 + i) * 0.26);
      const totalH = (8.8 + rand(sBase, 792 + i) * 2.6) * sc;
      const rBase = 0.25 * sc;
      const tx2 = x + leanX * 0.26;
      const tz2 = z + leanZ * 0.26;
      if (isClose) {
        groundPatchSloped(mb, x, z, 2.05 * sc, 1.82 * sc, zone === 3 ? 'mossVelvet' : 'dampSoil', 5, rot, sBase + i * 17, seed, nearTrack, 0.012, true);
        groundPatchSloped(mb, x + SUN_SH_X * 0.95 * sc, z + SUN_SH_Z * 0.95 * sc, 2.05 * sc, 1.52 * sc, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.015, true);
        rootButtresses(mb, x, yBase, z, rBase * 1.04, 3, 'oyamelBark', SURFACE.bark, rot + 0.5, sBase + i * 19, surfaceY);
        curvedTrunkAO(
          mb,
          [[x, yBase - 0.14, z], [x + leanX * 0.13, yBase + totalH * 0.48, z + leanZ * 0.13], [tx2, yBase + totalH * 0.95, tz2]],
          [rBase * 1.16, rBase * 0.62, rBase * 0.1],
          ['oyamelBark', 'oyamelBark', 'oyamelBark'],
          5,
          true,
          0.025,
          SURFACE.bark,
          [0.64, 0.9, 0.98],
          sBase + i * 23
        );
        const whorls = 8;
        for (let w = 0; w < whorls; w++) {
          const frac = w / (whorls - 1);
          const wy = yBase + totalH * (0.18 + frac * 0.71);
          const wx = x + leanX * 0.26 * frac;
          const wz = z + leanZ * 0.26 * frac;
          const boughs = w < 4 ? 6 : w < 6 ? 5 : 4;
          const cTop = w < 2 ? 'oyamelMid' : 'oyamelLight';
          const cBot = w < 4 ? 'oyamelDark' : 'oyamelMid';
          for (let k = 0; k < boughs; k++) {
            const ang = rot + w * 0.79 + k * ((Math.PI * 2) / boughs) + (rand(sBase, 795 + i * 31 + w * 6 + k) - 0.5) * 0.32;
            const len = (2.48 - frac * 1.68) * sc * (0.84 + rand(sBase, 805 + i * 31 + w * 6 + k) * 0.3);
            const width = (0.76 - frac * 0.36) * sc;
            const droop = (0.62 - frac * 0.34) * sc;
            const yJit = (rand(sBase, 815 + i * 31 + w * 6 + k) - 0.5) * 0.18 * sc;
            oyamelBough(mb, wx, wy + yJit, wz, ang, len, width, droop, cTop, cBot, w < 2);
          }
        }
        for (let k = 0; k < 4; k++) {
          const ang = rot + 1.1 + k * Math.PI * 0.5;
          oyamelBough(mb, tx2, yBase + totalH * 0.91, tz2, ang, 0.68 * sc, 0.34 * sc, -0.22 * sc, 'oyamelLight', 'oyamelMid', false);
        }
        needleSprayCluster(mb, tx2, yBase + totalH * 0.98, tz2, 0.42 * sc, 0.52 * sc, 0.42 * sc, 'oyamelDark', 'oyamelMid', 'oyamelLight', rot, sBase + i * 49, 0.015, false);
      } else if (isMid) {
        groundPatchSloped(mb, x + SUN_SH_X * 0.85 * sc, z + SUN_SH_Z * 0.85 * sc, 1.82 * sc, 1.42 * sc, 'shade', 6, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
        angledTrunkAO(mb, x, yBase - 0.12, z, tx2, yBase + totalH * 0.93, tz2, rBase * 1.08, rBase * 0.14, 'oyamelBark', 'oyamelBark', 4, true, 0.025, SURFACE.bark, 0.68, 0.96, 0);
        for (let w = 0; w < 6; w++) {
          const frac = w / 5;
          const wy = yBase + totalH * (0.2 + frac * 0.68);
          const wx = x + leanX * 0.26 * frac;
          const wz = z + leanZ * 0.26 * frac;
          const cTop = w < 2 ? 'oyamelMid' : 'oyamelLight';
          const cBot = w < 3 ? 'oyamelDark' : 'oyamelMid';
          for (let k = 0; k < 4; k++) {
            const ang = rot + w * 0.88 + k * Math.PI * 0.5 + (rand(sBase, 795 + i * 25 + w * 5 + k) - 0.5) * 0.28;
            const len = (2.42 - frac * 1.58) * sc * (0.88 + rand(sBase, 805 + i * 25 + w * 5 + k) * 0.24);
            oyamelBough(mb, wx, wy, wz, ang, len, (0.78 - frac * 0.34) * sc, (0.58 - frac * 0.3) * sc, cTop, cBot, false);
          }
        }
        oyamelTier(mb, tx2, yBase + totalH * 0.88, tz2, 0.52 * sc, 1.18 * sc, 0.12 * sc, 'oyamelLight', 4, rot + 0.9, sBase + i * 47);
      } else {
        angledTrunkAO(mb, x, yBase - 0.12, z, tx2, yBase + totalH * 0.86, tz2, rBase, rBase * 0.22, 'oyamelBark', 'oyamelBark', 4, false, 0.025, SURFACE.bark, 0.74, 0.96, 0);
        oyamelTier(mb, x, yBase + totalH * 0.24, z, 2.08 * sc, 3.45 * sc, 0.44 * sc, 'oyamelDark', 5, rot, sBase + i * 41);
        oyamelTier(mb, x + leanX * 0.14, yBase + totalH * 0.52, z + leanZ * 0.14, 1.56 * sc, 3.1 * sc, 0.34 * sc, 'oyamelMid', 5, rot + 0.7, sBase + i * 43);
        oyamelTier(mb, tx2, yBase + totalH * 0.76, tz2, 0.98 * sc, 2.55 * sc, 0.2 * sc, 'oyamelLight', 5, rot + 1.4, sBase + i * 45);
      }
    } else if (archetype === 'aile_alder') {
      const sc = scale * (0.88 + rand(sBase, 800 + i) * 0.24);
      const trunkH = (3.4 + rand(sBase, 802 + i) * 1.3) * sc;
      const rBase = 0.18 * sc;
      const twin = rand(sBase, 804 + i) < 0.42;
      const tx2 = x + leanX * 0.75;
      const tz2 = z + leanZ * 0.75;
      if (isClose) {
        groundPatchSloped(mb, x + SUN_SH_X * 0.72 * sc, z + SUN_SH_Z * 0.72 * sc, 1.62 * sc, 1.3 * sc, 'shade', 6, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
        rootButtresses(mb, x, yBase, z, rBase * 1.12, 3, 'aileBarkDark', SURFACE.bark, rot, sBase + i * 43, surfaceY);
        curvedTrunkAO(
          mb,
          [[x, yBase - 0.12, z], [x + leanX * 0.36, yBase + trunkH * 0.52, z + leanZ * 0.36], [tx2, yBase + trunkH, tz2]],
          [rBase * 1.14, rBase * 0.72, rBase * 0.38],
          ['aileBarkDark', 'aileBark', 'aileBark'],
          5,
          true,
          0.025,
          SURFACE.bark,
          [0.68, 0.92, 1.0],
          sBase + i * 45
        );
        for (let b = 0; b < 3; b++) {
          const ba = rot + b * 2.09 + 0.4;
          const bx1 = tx2 + Math.cos(ba) * (0.86 + b * 0.14) * sc;
          const by1 = yBase + trunkH + (0.72 + b * 0.26) * sc;
          const bz1 = tz2 + Math.sin(ba) * (0.86 + b * 0.14) * sc;
          angledTrunkAO(mb, tx2, yBase + trunkH * (0.78 + b * 0.07), tz2, bx1, by1, bz1, rBase * 0.36, rBase * 0.12, 'aileBarkDark', 'aileBark', 3, true, 0.025, SURFACE.bark, 0.82, 0.98, 0);
          leafBoughCluster(mb, bx1, by1 + 0.34 * sc, bz1, 0.94 * sc, 0.74 * sc, 0.88 * sc, 'aileShade', b === 1 ? 'aileLeafLight' : 'aileLeaf', 'aileLeafLight', ba, sBase + i * 47 + b * 5, 0.01, 4, SURFACE.leaf);
        }
        leafBoughCluster(mb, tx2 - Math.cos(rot) * 0.32 * sc, yBase + trunkH + 1.72 * sc, tz2 - Math.sin(rot) * 0.32 * sc, 0.96 * sc, 0.76 * sc, 0.9 * sc, 'aileShade', 'aileLeaf', 'aileLeafLight', rot + 2.1, sBase + i * 59, 0.01, 4, SURFACE.leaf);
        if (twin) {
          const bx = x - Math.cos(rot) * 0.92 * sc;
          const bz = z - Math.sin(rot) * 0.92 * sc;
          const by = yBase + trunkH * 0.84;
          angledTrunkAO(mb, x, yBase + 0.15, z, bx, by, bz, rBase * 0.74, rBase * 0.32, 'aileBarkDark', 'aileBark', 4, true, 0.025, SURFACE.bark, 0.72, 0.96, 0);
          leafBoughCluster(mb, bx, by + 0.78 * sc, bz, 0.92 * sc, 0.72 * sc, 0.86 * sc, 'aileShade', 'aileLeafLight', 'aileLeafLight', rot + 0.5, sBase + i * 61, 0.01, 4, SURFACE.leaf);
        }
      } else if (isMid) {
        angledTrunkAO(mb, x, yBase - 0.1, z, tx2, yBase + trunkH, tz2, rBase, rBase * 0.42, 'aileBarkDark', 'aileBark', 4, false, 0.025, SURFACE.bark, 0.74, 0.96, 0);
        leafBoughCluster(mb, tx2 + Math.cos(rot) * 0.48 * sc, yBase + trunkH + 0.96 * sc, tz2 + Math.sin(rot) * 0.48 * sc, 1.12 * sc, 0.92 * sc, 1.04 * sc, 'aileShade', 'aileLeaf', 'aileLeafLight', rot, sBase + i * 47, 0.01, 4, SURFACE.leaf);
        leafBoughCluster(mb, tx2 - Math.cos(rot) * 0.42 * sc, yBase + trunkH + 1.64 * sc, tz2 - Math.sin(rot) * 0.42 * sc, 0.94 * sc, 0.78 * sc, 0.88 * sc, 'aileShade', 'aileLeafLight', 'aileLeafLight', rot + 2.0, sBase + i * 59, 0.01, 4, SURFACE.leaf);
      } else {
        angledTrunkAO(mb, x, yBase - 0.1, z, tx2, yBase + trunkH, tz2, rBase, rBase * 0.46, 'aileBark', 'aileBark', 4, false, 0.025, SURFACE.bark, 0.78, 0.96, 0);
        canopyPad(mb, tx2, yBase + trunkH + 1.15 * sc, tz2, 1.42 * sc, 1.24 * sc, 1.32 * sc, 'aileLeaf', rot, sBase + i * 47, 0.01);
      }
    } else if (archetype === 'young_tree') {
      const sScale = scale * (0.52 + rand(sBase, 774 + i) * 0.16);
      const isOcote = rand(sBase, 778 + i) < 0.58;
      const trunkH = 2.05 * sScale;
      if (isOcote) {
        if (isClose) {
          groundPatchSloped(mb, x + SUN_SH_X * 0.42 * sScale, z + SUN_SH_Z * 0.42 * sScale, 1.32 * sScale, 1.1 * sScale, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
          angledTrunkAO(mb, x, yBase - 0.08, z, x + leanX * 0.35, yBase + trunkH * 1.48, z + leanZ * 0.35, 0.17 * sScale, 0.06 * sScale, 'ocoteBarkDark', 'ocoteBark', 5, true, 0.025, SURFACE.ocoteBark, 0.66, 0.96, 0);
          for (let b = 0; b < 2; b++) {
            const ba = rot + b * 2.6;
            const bx = x + leanX * 0.24 + Math.cos(ba) * 0.68 * sScale;
            const by = yBase + trunkH * (0.88 + b * 0.28);
            const bz = z + leanZ * 0.24 + Math.sin(ba) * 0.68 * sScale;
            angledTrunkAO(mb, x + leanX * 0.2, yBase + trunkH * (0.76 + b * 0.26), z + leanZ * 0.2, bx, by, bz, 0.06 * sScale, 0.022 * sScale, 'ocoteBark', 'ocoteBark', 3, true, 0.025, SURFACE.ocoteBark, 0.8, 0.96, 0);
            needleSprayCluster(mb, bx, by + 0.18 * sScale, bz, 0.82 * sScale, 0.52 * sScale, 0.74 * sScale, 'ocoteDark', 'ocoteMid', 'ocoteLight', ba, sBase + i * 67 + b * 5, 0.005, false);
          }
          needleSprayCluster(mb, x + leanX * 0.38, yBase + trunkH * 1.66, z + leanZ * 0.38, 0.86 * sScale, 0.62 * sScale, 0.78 * sScale, 'ocoteDark', 'ocoteMid', 'ocoteLight', rot + 1.1, sBase + i * 71, 0.005, false);
        } else if (isMid) {
          angledTrunkAO(mb, x, yBase - 0.08, z, x + leanX * 0.35, yBase + trunkH * 1.35, z + leanZ * 0.35, 0.16 * sScale, 0.07 * sScale, 'ocoteBarkDark', 'ocoteBark', 4, true, 0.025, SURFACE.ocoteBark, 0.72, 0.96, 0);
          needleSprayCluster(mb, x + leanX * 0.25, yBase + trunkH * 1.04, z + leanZ * 0.25, 1.08 * sScale, 0.72 * sScale, 0.98 * sScale, 'ocoteDark', 'ocoteMid', 'ocoteLight', rot, sBase + i * 67, 0.005, false);
          needleSprayCluster(mb, x + leanX * 0.38, yBase + trunkH * 1.62, z + leanZ * 0.38, 0.8 * sScale, 0.6 * sScale, 0.74 * sScale, 'ocoteMid', 'ocoteLight', 'ocoteLight', rot + 0.9, sBase + i * 71, 0.005, false);
        } else {
          angledTrunkAO(mb, x, yBase - 0.08, z, x + leanX * 0.3, yBase + trunkH * 1.2, z + leanZ * 0.3, 0.16 * sScale, 0.08 * sScale, 'ocoteBark', 'ocoteBark', 4, false, 0.025, SURFACE.ocoteBark, 0.78, 0.96, 0);
          canopyPad(mb, x + leanX * 0.3, yBase + trunkH * 1.32, z + leanZ * 0.3, 1.18 * sScale, 0.96 * sScale, 1.1 * sScale, 'ocoteMid', rot, sBase + i * 67, 0.005);
        }
      } else {
        const yCol = i % 2 === 0 ? 'encinoOlive' : 'aileLeafLight';
        if (isClose) {
          groundPatchSloped(mb, x + SUN_SH_X * 0.42 * sScale, z + SUN_SH_Z * 0.42 * sScale, 1.36 * sScale, 1.14 * sScale, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
          angledTrunkAO(mb, x, yBase - 0.08, z, x + leanX * 0.32, yBase + trunkH * 1.15, z + leanZ * 0.32, 0.19 * sScale, 0.09 * sScale, 'encinoBarkDark', 'encinoBark', 5, false, 0.025, SURFACE.bark, 0.68, 0.94, 0);
          for (let b = 0; b < 2; b++) {
            const ba = rot + b * 2.9 + 0.4;
            const bx = x + leanX * 0.3 + Math.cos(ba) * 0.62 * sScale;
            const by = yBase + trunkH * (1.22 + b * 0.24);
            const bz = z + leanZ * 0.3 + Math.sin(ba) * 0.62 * sScale;
            angledTrunkAO(mb, x + leanX * 0.3, yBase + trunkH * 1.05, z + leanZ * 0.3, bx, by, bz, 0.08 * sScale, 0.03 * sScale, 'encinoBark', 'encinoBark', 3, true, 0.025, SURFACE.bark, 0.82, 0.96, 0);
            leafBoughCluster(mb, bx, by + 0.26 * sScale, bz, 0.88 * sScale, 0.68 * sScale, 0.82 * sScale, 'encinoDark', b === 0 ? yCol : 'encinoGreyGreen', 'aileLeafLight', ba, sBase + i * 73 + b * 6, 0.01, 4, SURFACE.leaf);
          }
          leafBoughCluster(mb, x + leanX * 0.34, yBase + trunkH * 1.66, z + leanZ * 0.34, 0.94 * sScale, 0.74 * sScale, 0.86 * sScale, 'encinoDark', yCol, 'encinoOchre', rot + 1.4, sBase + i * 79, 0.01, 4, SURFACE.leaf);
        } else if (isMid) {
          angledTrunkAO(mb, x, yBase - 0.08, z, x + leanX * 0.32, yBase + trunkH * 1.15, z + leanZ * 0.32, 0.18 * sScale, 0.09 * sScale, 'encinoBarkDark', 'encinoBark', 4, false, 0.025, SURFACE.bark, 0.72, 0.96, 0);
          leafBoughCluster(mb, x + leanX * 0.32, yBase + trunkH * 1.52, z + leanZ * 0.32, 1.18 * sScale, 0.92 * sScale, 1.1 * sScale, 'encinoDark', yCol, 'aileLeafLight', rot, sBase + i * 73, 0.01, 4, SURFACE.leaf);
        } else {
          angledTrunkAO(mb, x, yBase - 0.08, z, x, yBase + trunkH * 1.15, z, 0.18 * sScale, 0.09 * sScale, 'encinoBark', 'encinoBark', 4, false, 0.025, SURFACE.bark, 0.78, 0.96, 0);
          canopyPad(mb, x, yBase + trunkH * 1.52, z, 1.34 * sScale, 1.02 * sScale, 1.24 * sScale, yCol, rot, sBase + i * 73, 0.01);
        }
      }
    } else {
      const h1 = (2.6 + rand(sBase, 794 + i) * 1.1) * scale;
      const h2 = h1 + (2.2 + rand(sBase, 796 + i) * 1.2) * scale;
      const rBase = 0.28 * scale;
      const mx = x + leanX * 0.48;
      const mz = z + leanZ * 0.48;
      const tx2 = x + leanX * 1.1;
      const tz2 = z + leanZ * 1.1;
      const b1a = rot + 0.4;
      const b2a = rot + 2.5;
      const b3a = rot + 4.3;
      const hasSparseTuft = rand(sBase, 798 + i) < 0.35;
      if (isClose) {
        groundPatchSloped(mb, x + SUN_SH_X * 0.62 * scale, z + SUN_SH_Z * 0.62 * scale, 1.38 * scale, 1.12 * scale, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.014, true);
        rootButtresses(mb, x, yBase, z, rBase * 1.08, 3, 'deadWoodDark', SURFACE.bark, rot, sBase + i * 81, surfaceY);
        angledTrunkAO(mb, x, yBase - 0.12, z, mx, yBase + h1, mz, rBase * 1.14, rBase * 0.68, 'deadWoodDark', 'deadWood', 5, false, 0.025, SURFACE.bark, 0.64, 0.9, sBase + i * 82);
        angledTrunkAO(mb, mx, yBase + h1 - 0.06, mz, tx2, yBase + h2, tz2, rBase * 0.68, rBase * 0.16, 'deadWood', 'stumpTop', 5, true, 0.025, SURFACE.bark, 0.88, 0.98, sBase + i * 83);
        const bx1 = mx + Math.cos(b1a) * 1.75 * scale;
        const bz1 = mz + Math.sin(b1a) * 1.75 * scale;
        const by1 = yBase + h1 + 1.35 * scale;
        const bx2 = tx2 + Math.cos(b2a) * 1.32 * scale;
        const bz2 = tz2 + Math.sin(b2a) * 1.32 * scale;
        const by2 = yBase + h2 + 0.78 * scale;
        const bx3 = mx + Math.cos(b3a) * 1.25 * scale;
        const bz3 = mz + Math.sin(b3a) * 1.25 * scale;
        const by3 = yBase + h1 + 1.02 * scale;
        angledTrunkAO(mb, mx, yBase + h1 * 0.85, mz, bx1, by1, bz1, rBase * 0.34, rBase * 0.09, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.74, 0.96, 0);
        angledTrunkAO(mb, tx2 * 0.6 + mx * 0.4, yBase + h1 + (h2 - h1) * 0.55, tz2 * 0.6 + mz * 0.4, bx2, by2, bz2, rBase * 0.26, rBase * 0.07, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.76, 0.96, 0);
        angledTrunkAO(mb, mx, yBase + h1 * 0.66, mz, bx3, by3, bz3, rBase * 0.28, rBase * 0.08, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.76, 0.96, 0);
        if (hasSparseTuft) {
          leafBoughCluster(mb, bx1, by1 + 0.24 * scale, bz1, 0.72 * scale, 0.5 * scale, 0.66 * scale, 'encinoDark', 'encinoOchre', 'encinoOchre', b1a, sBase + i * 83, 0.01, 4, SURFACE.leaf);
        }
      } else if (isMid) {
        angledTrunkAO(mb, x, yBase - 0.12, z, mx, yBase + h1, mz, rBase * 1.06, rBase * 0.64, 'deadWoodDark', 'deadWood', 4, false, 0.025, SURFACE.bark, 0.7, 0.92, 0);
        angledTrunkAO(mb, mx, yBase + h1 - 0.06, mz, tx2, yBase + h2, tz2, rBase * 0.64, rBase * 0.16, 'deadWood', 'stumpTop', 4, true, 0.025, SURFACE.bark, 0.88, 0.98, 0);
        angledTrunkAO(mb, mx, yBase + h1 * 0.85, mz, mx + Math.cos(b1a) * 1.75 * scale, yBase + h1 + 1.35 * scale, mz + Math.sin(b1a) * 1.75 * scale, rBase * 0.32, rBase * 0.09, 'deadWoodDark', 'deadWood', 3, true, 0.025, SURFACE.bark, 0.76, 0.96, 0);
      } else {
        angledTrunkAO(mb, x, yBase - 0.12, z, tx2, yBase + h2, tz2, rBase, rBase * 0.2, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.74, 0.96, 0);
      }
    }
  }

  const recruits = zone === 2 ? 2 : nearTrack ? 7 : 5;
  for (let i = 0; i < recruits; i++) {
    const x = (rand(sBase, 2210 + i) * 2 - 1) * 21.3;
    const z = nearTrack ? -(7.3 + rand(sBase, 2240 + i) * 15.0) : (rand(sBase, 2240 + i) * 2 - 1) * 21.5;
    if (placed.some((tree) => (tree.x - x) ** 2 + (tree.z - z) ** 2 < (tree.r + 0.82) ** 2)) continue;
    placed.push({ x, z, r: 1.03 });
    const turn = rand(sBase, 2270 + i) * Math.PI * 2;
    const h = 2.9 + rand(sBase, 2290 + i) * 3.6;
    const r = 0.07 + h * 0.014;
    const y = surfaceY(x, z);
    angledTrunkAO(mb, x, y - 0.1, z, x + 0.12, y + h * 0.9, z, r, r * 0.22, 'oyamelBark', 'ocoteBark', 4, true, 0.025, SURFACE.bark, 0.63, 0.94, 0);
    const tiers = lod === 0 ? 3 : 4;
    for (let k = 0; k < tiers; k++) {
      const t = k / (tiers - 1);
      const ang = turn + k * 2.39996;
      const radius = h * (0.25 - t * 0.143);
      const ax = x + Math.cos(ang) * radius * 0.26;
      const az = z + Math.sin(ang) * radius * 0.26;
      const height = y + h * (0.41 + t * 0.48);
      crownRosetteCard(mb, ax, height, az, radius * 1.24, h * 0.1, radius * 0.96, 'oyamelDark', 'oyamelMid', ang, 0.012);
      archedFrondFan(mb, ax, height - 0.17, az, ang + Math.PI * 0.7, radius * 1.46, radius * 0.93, h * 0.098, h * 0.07, 'oyamelDark', 'oyamelMid', 'oyamelLight', 0.012, SURFACE.frondOyamel);
    }
  }

  if (meshDet) {
    const logCount = zone === 3 ? 2 : 1;
    for (let i = 0; i < logCount; i++) {
      const lx = (rand(sBase, 1200 + i) * 2 - 1) * 18.8;
      let lz = (rand(sBase, 1220 + i) * 2 - 1) * 18.8;
      if (nearTrack && Math.abs(lz) < 5.4) lz = (lz >= 0 ? 1 : -1) * (5.8 + rand(sBase, 1230 + i) * 11.5);
      const rot = rand(sBase, 1240 + i) * 6.283;
      if ((seed + i) % 2 === 0) {
        const logLen = 2.1 + rand(sBase, 1260 + i) * 1.5;
        const logRad = 0.22 + rand(sBase, 1280 + i) * 0.11;
        if (isClose) {
          fallenLog(mb, lx, lz, logLen, logRad, rot, zone === 0 || zone === 3, seed, nearTrack);
        } else {
          const ca = Math.cos(rot);
          const sa = Math.sin(rot);
          const x0 = Math.max(-22.5, Math.min(22.5, lx - ca * logLen * 0.5));
          const z0 = Math.max(-22.5, Math.min(22.5, lz - sa * logLen * 0.5));
          const x1 = Math.max(-22.5, Math.min(22.5, lx + ca * logLen * 0.5));
          const z1 = Math.max(-22.5, Math.min(22.5, lz + sa * logLen * 0.5));
          angledTrunkAO(mb, x0, surfaceY(x0, z0) + logRad * 0.6, z0, x1, surfaceY(x1, z1) + logRad * 0.6, z1, logRad, logRad * 0.82, 'deadWoodDark', 'deadWood', 4, true, 0.025, SURFACE.bark, 0.76, 0.92, 0);
        }
      } else {
        const yStump = surfaceY(lx, lz);
        const stRad = 0.28 + rand(sBase, 1260 + i) * 0.14;
        const stH = 0.44 + rand(sBase, 1280 + i) * 0.26;
        if (isClose) {
          treeStump(mb, lx, lz, stRad, stH, rot, yStump);
        } else {
          angledTrunkAO(mb, lx, yStump - 0.05, lz, lx, yStump - 0.05 + stH, lz, stRad * 1.12, stRad * 0.86, 'encinoBarkDark', 'stumpTop', 5, true, 0.025, SURFACE.bark, 0.72, 0.96, 0);
        }
      }
    }
  }

  const rockCount = zone === 3 ? 8 : 6;
  for (let i = 0; i < rockCount; i++) {
    const rx = (rand(sBase, 820 + i) * 2 - 1) * 20.8;
    let rz = (rand(sBase, 850 + i) * 2 - 1) * 20.8;
    if (nearTrack && Math.abs(rz) < 4.3) rz = (rz >= 0 ? 1 : -1) * (4.7 + rand(sBase, 860 + i) * 13.5);
    const sz = 0.36 + rand(sBase, 880 + i) * 0.76;
    if (!meshDet && sz < 0.62) continue;
    const rot = rand(sBase, 910 + i) * 6.283;
    const yRock = surfaceY(rx, rz);
    const mossyTop = (zone === 3 && i % 2 === 0) || i % 4 === 0;
    const rCol = mossyTop ? 'basaltMoss' : i % 3 === 0 ? 'basaltLight' : i % 3 === 1 ? 'basalt' : 'basaltDark';
    if (isClose) groundPatchSloped(mb, rx + SUN_SH_X * 0.18 * sz, rz + SUN_SH_Z * 0.18 * sz, sz * 1.2, sz * 0.96, 'shade', 5, SUN_SH_ROT, 0, seed, nearTrack, 0.013, true);
    rockPoly(mb, rx, rz, sz * 1.2, sz * 0.76, sz * 0.98, rCol, rot, sBase + i * 23, isClose ? 6 : isMid ? 5 : 4, yRock, mossyTop);
    if (isClose && sz > 0.64) {
      const ox = rx + Math.cos(rot) * sz * 1.05;
      const oz = rz + Math.sin(rot) * sz * 0.92;
      if (!nearTrack || Math.abs(oz) >= 4.0) {
        rockPoly(mb, ox, oz, sz * 0.52, sz * 0.4, sz * 0.48, 'basaltDark', rot + 1.1, sBase + i * 41, 4, surfaceY(ox, oz), false);
      }
    }
    if (isClose && sz > 0.48) {
      const fa = rot + 2.3;
      const fxR = rx + Math.cos(fa) * sz * 1.12;
      const fzR = rz + Math.sin(fa) * sz * 1.02;
      if (!nearTrack || Math.abs(fzR) >= 3.4) {
        fernCluster(mb, fxR, fzR, 0.48 + sz * 0.32, fa, mossyTop ? 'fernLight' : 'fern', surfaceY(fxR, fzR), true);
      }
      const ga = rot + 4.4;
      const gxR = rx + Math.cos(ga) * sz * 1.08;
      const gzR = rz + Math.sin(ga) * sz * 0.98;
      if (!nearTrack || Math.abs(gzR) >= 3.2) {
        grassTuft(mb, gxR, gzR, 0.28 + sz * 0.18, 0.18, 'tuftLight', ga, surfaceY(gxR, gzR), i % 2 === 0);
      }
    }
  }

  if (isClose && nearTrack) {
    for (let i = 0; i < 5; i++) {
      const sx = (rand(sBase, 1500 + i) * 2 - 1) * 21.5;
      const side = i % 2 === 0 ? 1 : -1;
      const sz = side * (3.25 + rand(sBase, 1520 + i) * 1.3);
      const szR = 0.16 + rand(sBase, 1540 + i) * 0.19;
      const rot = rand(sBase, 1560 + i) * 6.28;
      rockPoly(mb, sx, sz, szR * 1.33, szR * 0.8, szR, i % 2 === 0 ? 'basaltMoss' : 'basalt', rot, sBase + i * 53, 5, surfaceY(sx, sz), i % 2 === 0);
      const fx = sx + (rand(sBase, 1580 + i) - 0.5) * 1.5;
      const fz = sz + side * (0.58 + rand(sBase, 1590 + i) * 1.9);
      const size = 0.49 + rand(sBase, 1592 + i) * 0.43;
      if (zone !== 2 || i % 2 === 0) fernCluster(mb, fx, fz, size, rot, 'fern', surfaceY(fx, fz), true);
      grassTuft(mb, sx - 0.47, sz + side * 0.4, 0.24, 0.22, 'zacatonDry', rot, surfaceY(sx - 0.47, sz + side * 0.4));
    }
  }

  if (meshDet) {
    const zacatonBase = zone === 2 ? 16 : zone === 1 ? 9 : zone === 0 ? 7 : 5;
    const zacatonCount = isClose ? zacatonBase : Math.ceil(zacatonBase * 0.55);
    for (let i = 0; i < zacatonCount; i++) {
      const zx = (rand(sBase, 1600 + i) * 2 - 1) * 21.2;
      const zz = (rand(sBase, 1620 + i) * 2 - 1) * 21.2;
      if (nearTrack && Math.abs(zz) < 3.55) continue;
      zacatonCluster(mb, zx, zz, 0.8 + rand(sBase, 1640 + i) * 0.55, rand(sBase, 1660 + i) * 6.28, sBase + i * 31, surfaceY(zx, zz), isClose);
    }
    if (isClose) {
      const tuftCount = zone === 2 ? 38 : 32;
      for (let i = 0; i < tuftCount; i++) {
        const gx = (rand(sBase, 950 + i) * 2 - 1) * 22.2;
        const gz = (rand(sBase, 980 + i) * 2 - 1) * 22.2;
        if (nearTrack && Math.abs(gz) < 2.95) continue;
        const h = 0.22 + rand(sBase, 1010 + i) * 0.28;
        const w = 0.16 + rand(sBase, 1040 + i) * 0.16;
        const tCol = zone === 2 && i % 3 === 0 ? 'zacatonDry' : i % 2 === 0 ? 'tuft' : 'tuftLight';
        grassTuft(mb, gx, gz, h, w, tCol, rand(sBase, 1070 + i) * 6.28, surfaceY(gx, gz), i % 3 === 0);
      }
      const fernCount = zone === 3 ? 14 : zone === 0 ? 8 : zone === 1 ? 6 : 2;
      for (let i = 0; i < fernCount; i++) {
        const fx = (rand(sBase, 1300 + i) * 2 - 1) * 20.5;
        const fz = (rand(sBase, 1320 + i) * 2 - 1) * 20.5;
        if (nearTrack && Math.abs(fz) < 3.4) continue;
        fernCluster(mb, fx, fz, 0.62 + rand(sBase, 1340 + i) * 0.5, rand(sBase, 1360 + i) * 6.28, i % 2 === 0 ? 'fern' : 'fernLight', surfaceY(fx, fz), true);
      }
      if (zone === 2 && (seed % 5 === 1 || seed % 5 === 3)) {
        const mx = (rand(sBase, 1720) * 2 - 1) * 16.0;
        let mz = (rand(sBase, 1740) * 2 - 1) * 16.0;
        if (nearTrack && Math.abs(mz) < 5.8) mz = (mz >= 0 ? 1 : -1) * (6.4 + rand(sBase, 1750) * 9.0);
        wildMaguey(mb, mx, mz, 0.9 + rand(sBase, 1760) * 0.35, rand(sBase, 1780) * 6.28, surfaceY(mx, mz));
      }
      if (nearTrack && (seed === 2 || seed === 9 || seed === 16)) {
        const side = seed === 9 ? 1 : -1;
        const ax = (rand(sBase, 1820) - 0.5) * 22.0;
        const az = side * (4.65 + rand(sBase, 1840) * 1.35);
        const yAb = surfaceY(ax, az);
        if (seed === 9) abandonedMilestone(mb, ax, az, rand(sBase, 1860) * 6.28, yAb);
        else abandonedPost(mb, ax, az, rand(sBase, 1860) * 6.28, yAb);
      }
    } else {
      const fernMid = zone === 3 ? 5 : zone === 0 ? 2 : 0;
      for (let i = 0; i < fernMid; i++) {
        const fx = (rand(sBase, 1300 + i) * 2 - 1) * 20.5;
        const fz = (rand(sBase, 1320 + i) * 2 - 1) * 20.5;
        if (nearTrack && Math.abs(fz) < 3.4) continue;
        fernCluster(mb, fx, fz, 0.64 + rand(sBase, 1340 + i) * 0.45, rand(sBase, 1360 + i) * 6.28, 'fern', surfaceY(fx, fz), false);
      }
    }
  }

  if (isClose) forestFloorDetail(mb, seed, nearTrack, surfaceY);
  return mb.toBufferGeometry();
}

export type TrainVegetationKind =
  | 'pino_ocote'
  | 'encino'
  | 'oyamel'
  | 'arbusto_sierra'
  | 'pasto_sierra';

/**
 * Clamps any sub-zero root vertices to y=0 so standalone vegetation sits flush on flat
 * architectural floors/patios while keeping local heights intact for wind-shader sway ramps.
 */
function flattenBaseToZero(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  if (!pos) return geo;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0) {
      pos.setY(i, 0);
    }
  }
  pos.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds an isolated, reusable piece of vegetation using the exact procedural geometry,
 * bark/foliage vertex attributes, and wind-shader surface tags from El Último Tren.
 * Local pivot is at (0, 0, 0) with trunk/roots resting flush on y = 0.
 */
export function buildStandaloneTrainVegetationGeometry(
  kind: TrainVegetationKind
): THREE.BufferGeometry {
  const mb = new TrainMeshBuilder();
  const flatGround = () => 0;
  const sBase = 4120;
  const rot = 0.42;

  if (kind === 'pino_ocote') {
    const sc = 0.9;
    const totalH = 8.45 * sc;
    const rBase = 0.28 * sc;
    const leanX = 0.14 * sc;
    const leanZ = -0.1 * sc;
    const bowA = rot + 1.7;
    const bowMag = 0.18 * sc;
    const lowX = leanX * 0.26 + Math.cos(bowA) * bowMag * 0.65;
    const lowZ = leanZ * 0.26 + Math.sin(bowA) * bowMag * 0.65;
    const midX = leanX * 0.6 + Math.cos(bowA) * bowMag;
    const midZ = leanZ * 0.6 + Math.sin(bowA) * bowMag;
    const topX = leanX;
    const topZ = leanZ;
    const pDark = 'ocoteDark';
    const pMid = 'ocoteMid';
    const pHi = 'ocoteLight';

    rootButtresses(mb, 0, 0, 0, rBase * 1.08, 4, 'ocoteBarkDark', SURFACE.ocoteBark, rot, sBase + 13, flatGround);
    curvedTrunkAO(
      mb,
      [
        [0, 0, 0],
        [lowX, totalH * 0.28, lowZ],
        [midX, totalH * 0.6, midZ],
        [topX, totalH * 0.88, topZ],
      ],
      [rBase * 1.18, rBase * 0.86, rBase * 0.56, rBase * 0.18],
      ['ocoteBarkDark', 'ocoteBark', 'ocoteBarkPlate', 'ocoteBark'],
      6,
      true,
      0.025,
      SURFACE.ocoteBark,
      [0.64, 0.9, 0.98, 1.02],
      sBase + 5
    );

    for (let st = 0; st < 2; st++) {
      const sa = rot + 1.1 + st * 2.9;
      const tSt = 0.26 + st * 0.11;
      const sx0 = midX * (tSt / 0.6);
      const sy0 = totalH * tSt;
      const sz0 = midZ * (tSt / 0.6);
      const sLen = (0.48 + rand(sBase, 759 + st) * 0.36) * sc;
      angledTrunkAO(
        mb,
        sx0,
        sy0,
        sz0,
        sx0 + Math.cos(sa) * sLen,
        sy0 - 0.08 * sc,
        sz0 + Math.sin(sa) * sLen,
        rBase * 0.18,
        rBase * 0.05,
        'deadWoodDark',
        'deadWood',
        3,
        true,
        0.025,
        SURFACE.bark,
        0.72,
        0.92,
        0
      );
    }

    for (let b = 0; b < 4; b++) {
      const ba = rot + b * 1.62 + (rand(sBase, 760 + b) - 0.5) * 0.42;
      const tH = 0.36 + b * 0.139;
      const bx0 = leanX * tH + Math.cos(bowA) * bowMag * (1 - Math.abs(tH - 0.55));
      const by0 = totalH * tH;
      const bz0 = leanZ * tH + Math.sin(bowA) * bowMag * (1 - Math.abs(tH - 0.55));
      const bLen = (1.55 + rand(sBase, 770 + b) * 0.72) * sc * (1.08 - b * 0.12);
      const bx1 = bx0 + Math.cos(ba) * bLen;
      const by1 = by0 + (0.28 + b * 0.18) * sc;
      const bz1 = bz0 + Math.sin(ba) * bLen;
      angledTrunkAO(
        mb,
        bx0,
        by0,
        bz0,
        bx1,
        by1,
        bz1,
        rBase * (0.35 - b * 0.04),
        rBase * 0.09,
        'ocoteBarkDark',
        'ocoteBark',
        4,
        true,
        0.025,
        SURFACE.ocoteBark,
        0.78,
        0.96,
        0
      );
      const subA = ba + (b % 2 === 0 ? 0.62 : -0.62);
      const mx = bx0 + (bx1 - bx0) * 0.56;
      const my = by0 + (by1 - by0) * 0.56;
      const mz = bz0 + (bz1 - bz0) * 0.56;
      const sx1 = mx + Math.cos(subA) * bLen * 0.52;
      const sy1 = my + 0.26 * sc;
      const sz1 = mz + Math.sin(subA) * bLen * 0.52;
      angledTrunkAO(
        mb,
        mx,
        my,
        mz,
        sx1,
        sy1,
        sz1,
        rBase * 0.16,
        rBase * 0.06,
        'ocoteBark',
        'ocoteBarkPlate',
        3,
        true,
        0.025,
        SURFACE.ocoteBark,
        0.82,
        0.98,
        0
      );
      const cRad = (1.12 - b * 0.09) * sc;
      needleSprayCluster(
        mb,
        bx1 + Math.cos(ba) * 0.16 * sc,
        by1 + 0.3 * sc,
        bz1 + Math.sin(ba) * 0.16 * sc,
        cRad,
        cRad * 0.56,
        cRad * 0.86,
        pDark,
        pMid,
        pHi,
        ba,
        sBase + 17 + b,
        0.005,
        b < 2
      );
      needleSprayCluster(
        mb,
        sx1,
        sy1 + 0.22 * sc,
        sz1,
        cRad * 0.72,
        cRad * 0.44,
        cRad * 0.66,
        pDark,
        pMid,
        pHi,
        subA,
        sBase + 19 + b,
        0.005,
        false
      );
    }

    needleSprayCluster(
      mb,
      topX + Math.cos(rot + 0.5) * 0.54 * sc,
      totalH * 0.85,
      topZ + Math.sin(rot + 0.5) * 0.54 * sc,
      1.42 * sc,
      0.82 * sc,
      1.26 * sc,
      pDark,
      pMid,
      pHi,
      rot + 0.7,
      sBase + 23,
      0.005,
      true
    );
    needleSprayCluster(
      mb,
      topX - Math.cos(rot + 0.2) * 0.48 * sc,
      totalH * 0.93,
      topZ - Math.sin(rot + 0.2) * 0.48 * sc,
      1.18 * sc,
      0.72 * sc,
      1.08 * sc,
      pDark,
      pMid,
      pHi,
      rot + 2.1,
      sBase + 29,
      0.005,
      false
    );
    needleSprayCluster(
      mb,
      topX + Math.sin(rot) * 0.24 * sc,
      totalH * 1.01,
      topZ - Math.cos(rot) * 0.24 * sc,
      0.88 * sc,
      0.58 * sc,
      0.82 * sc,
      pMid,
      pHi,
      'ocoteLight',
      rot + 3.2,
      sBase + 33,
      0.005,
      false
    );

    return flattenBaseToZero(mb.toBufferGeometry());
  }

  if (kind === 'encino') {
    const scale = 0.88;
    const wide = 1.12;
    const forkH = 2.18 * scale;
    const rBase = 0.36 * scale;
    const kneeX = 0.08 * scale;
    const kneeZ = -0.06 * scale;
    const fx = 0.06 * scale;
    const fz = -0.05 * scale;
    const cMain = 'encinoOlive';
    const cHi = 'encinoGreyGreen';
    const cShade = 'encinoDark';

    rootButtresses(mb, 0, 0, 0, rBase * 1.14, 4, 'encinoBarkDark', SURFACE.bark, rot + 0.3, sBase + 115, flatGround);
    curvedTrunkAO(
      mb,
      [
        [0, 0, 0],
        [kneeX, forkH * 0.52, kneeZ],
        [fx, forkH, fz],
      ],
      [rBase * 1.22, rBase * 0.92, rBase * 0.76],
      ['encinoBarkDark', 'encinoBark', 'encinoBarkLight'],
      6,
      false,
      0.025,
      SURFACE.bark,
      [0.64, 0.88, 0.96],
      sBase + 121
    );

    const limbCount = 4;
    for (let b = 0; b < limbCount; b++) {
      const ba = rot + b * ((Math.PI * 2) / limbCount) + (rand(sBase, 774 + b) - 0.5) * 0.36;
      const spread = (1.42 + rand(sBase, 780 + b) * 0.48) * scale * wide;
      const limbTopY = forkH + (1.38 + b * 0.24 + rand(sBase, 785 + b) * 0.36) * scale;
      const bx = fx + Math.cos(ba) * spread;
      const bz = fz + Math.sin(ba) * spread;
      const midLx = fx + Math.cos(ba) * spread * 0.54;
      const midLy = forkH + (limbTopY - forkH) * 0.48;
      const midLz = fz + Math.sin(ba) * spread * 0.54;

      angledTrunkAO(
        mb,
        fx,
        forkH - 0.1,
        fz,
        bx,
        limbTopY,
        bz,
        rBase * 0.48,
        rBase * 0.18,
        'encinoBarkDark',
        'encinoBark',
        5,
        true,
        0.025,
        SURFACE.bark,
        0.74,
        0.96,
        sBase + 127 + b
      );
      const subA = ba + (b % 2 === 0 ? 0.68 : -0.68);
      const subLen = spread * 0.58;
      const sbx = midLx + Math.cos(subA) * subLen;
      const sby = midLy + 0.86 * scale;
      const sbz = midLz + Math.sin(subA) * subLen;
      angledTrunkAO(
        mb,
        midLx,
        midLy,
        midLz,
        sbx,
        sby,
        sbz,
        rBase * 0.24,
        rBase * 0.09,
        'encinoBark',
        'encinoBarkLight',
        4,
        true,
        0.025,
        SURFACE.bark,
        0.82,
        0.98,
        0
      );
      const cPick = b === 1 ? cHi : b === 2 ? cShade : cMain;
      leafBoughCluster(
        mb,
        bx + Math.cos(ba) * 0.22 * scale,
        limbTopY + 0.44 * scale,
        bz + Math.sin(ba) * 0.22 * scale,
        1.16 * scale * wide,
        0.76 * scale,
        1.04 * scale * wide,
        cShade,
        cPick,
        cHi,
        ba,
        sBase + 131 + b,
        0.01,
        5,
        SURFACE.leaf
      );
      leafBoughCluster(
        mb,
        sbx + Math.cos(subA) * 0.16 * scale,
        sby + 0.34 * scale,
        sbz + Math.sin(subA) * 0.16 * scale,
        0.9 * scale * wide,
        0.64 * scale,
        0.84 * scale * wide,
        cShade,
        cMain,
        cHi,
        subA,
        sBase + 135 + b,
        0.01,
        4,
        SURFACE.leaf
      );
    }

    leafBoughCluster(
      mb,
      fx + Math.cos(rot + 1.1) * 0.45 * scale,
      forkH + 2.6 * scale,
      fz + Math.sin(rot + 1.1) * 0.45 * scale,
      1.34 * scale * wide,
      0.88 * scale,
      1.22 * scale * wide,
      cShade,
      cMain,
      cHi,
      rot + 1.3,
      sBase + 137,
      0.01,
      5,
      SURFACE.leaf
    );
    leafBoughCluster(
      mb,
      fx - Math.cos(rot + 0.4) * 0.54 * scale,
      forkH + 2.12 * scale,
      fz - Math.sin(rot + 0.4) * 0.54 * scale,
      1.04 * scale * wide,
      0.74 * scale,
      0.96 * scale * wide,
      cShade,
      cShade,
      cMain,
      rot + 2.6,
      sBase + 139,
      0.01,
      4,
      SURFACE.leaf
    );

    return flattenBaseToZero(mb.toBufferGeometry());
  }

  if (kind === 'oyamel') {
    const sc = 0.88;
    const totalH = 9.0 * sc;
    const rBase = 0.25 * sc;
    const tx2 = 0.08 * sc;
    const tz2 = -0.06 * sc;

    rootButtresses(mb, 0, 0, 0, rBase * 1.04, 3, 'oyamelBark', SURFACE.bark, rot + 0.5, sBase + 219, flatGround);
    curvedTrunkAO(
      mb,
      [
        [0, 0, 0],
        [tx2 * 0.5, totalH * 0.48, tz2 * 0.5],
        [tx2, totalH * 0.95, tz2],
      ],
      [rBase * 1.16, rBase * 0.62, rBase * 0.1],
      ['oyamelBark', 'oyamelBark', 'oyamelBark'],
      5,
      true,
      0.025,
      SURFACE.bark,
      [0.64, 0.9, 0.98],
      sBase + 223
    );

    const whorls = 8;
    for (let w = 0; w < whorls; w++) {
      const frac = w / (whorls - 1);
      const wy = totalH * (0.18 + frac * 0.71);
      const wx = tx2 * frac;
      const wz = tz2 * frac;
      const boughs = w < 4 ? 6 : w < 6 ? 5 : 4;
      const cTop = w < 2 ? 'oyamelMid' : 'oyamelLight';
      const cBot = w < 4 ? 'oyamelDark' : 'oyamelMid';
      for (let k = 0; k < boughs; k++) {
        const ang = rot + w * 0.79 + k * ((Math.PI * 2) / boughs) + (rand(sBase, 795 + w * 6 + k) - 0.5) * 0.3;
        const len = (2.44 - frac * 1.66) * sc * (0.86 + rand(sBase, 805 + w * 6 + k) * 0.26);
        const width = (0.76 - frac * 0.36) * sc;
        const droop = (0.6 - frac * 0.34) * sc;
        const yJit = (rand(sBase, 815 + w * 6 + k) - 0.5) * 0.14 * sc;
        oyamelBough(mb, wx, wy + yJit, wz, ang, len, width, droop, cTop, cBot, w < 2);
      }
    }
    for (let k = 0; k < 4; k++) {
      const ang = rot + 1.1 + k * Math.PI * 0.5;
      oyamelBough(mb, tx2, totalH * 0.91, tz2, ang, 0.68 * sc, 0.34 * sc, -0.22 * sc, 'oyamelLight', 'oyamelMid', false);
    }
    needleSprayCluster(mb, tx2, totalH * 0.98, tz2, 0.42 * sc, 0.52 * sc, 0.42 * sc, 'oyamelDark', 'oyamelMid', 'oyamelLight', rot, sBase + 249, 0.015, false);

    return flattenBaseToZero(mb.toBufferGeometry());
  }

  if (kind === 'arbusto_sierra') {
    const br = 0.96;
    for (let st = 0; st < 3; st++) {
      const sa = rot + st * 2.09 + (rand(sBase, 646 + st) - 0.5) * 0.4;
      const sx = Math.cos(sa) * (0.24 + st * 0.06) * br;
      const sz = Math.sin(sa) * (0.24 + st * 0.06) * br;
      const sy = (0.38 + st * 0.09) * br;
      angledTrunkAO(
        mb,
        0,
        0,
        0,
        sx,
        sy,
        sz,
        0.062,
        0.024,
        'encinoBarkDark',
        'encinoBark',
        4,
        false,
        0.025,
        SURFACE.bark,
        0.68,
        0.92,
        0
      );
      leafBoughCluster(
        mb,
        sx + Math.cos(sa) * 0.12 * br,
        sy + 0.18 * br,
        sz + Math.sin(sa) * 0.12 * br,
        br * (0.62 - st * 0.06),
        br * (0.44 - st * 0.04),
        br * (0.56 - st * 0.05),
        'shrubDark',
        st === 1 ? 'shrubSage' : 'shrubOlive',
        'shrubSage',
        sa,
        sBase + 313 + st * 5,
        0.01,
        4,
        SURFACE.frondShrub
      );
    }
    return flattenBaseToZero(mb.toBufferGeometry());
  }

  // 'pasto_sierra': lush Sierra wild grass, zacatón blades, and fern cluster rooted at y = 0
  zacatonCluster(mb, 0, 0, 0.72, 0.35, sBase + 401, 0.02, true);
  fernCluster(mb, -0.14, 0.1, 0.56, 0.8, 'fern', 0.01, true);
  fernCluster(mb, 0.15, -0.08, 0.46, 2.5, 'fernLight', 0.01, false);
  const tuftOffsets: Array<[number, number, number, number, string, number, boolean]> = [
    [0.0, 0.04, 0.46, 0.24, 'tuft', 0.2, true],
    [-0.24, -0.14, 0.4, 0.22, 'tuftLight', 1.3, false],
    [0.24, 0.16, 0.42, 0.22, 'tuft', 2.4, true],
    [-0.18, 0.24, 0.36, 0.2, 'tuftDry', 3.5, false],
    [0.2, -0.22, 0.38, 0.2, 'tuftLight', 4.6, false],
  ];
  for (const [gx, gz, h, w, col, a, flowers] of tuftOffsets) {
    grassTuft(mb, gx, gz, h, w, col, a, 0.02, flowers);
  }
  return flattenBaseToZero(mb.toBufferGeometry());
}

