import * as THREE from 'three';
import { TRAIN_MORNING_HAZE, TRAIN_SUN_DIR } from './trainShaders';

const MAT_TEX_SIZE = 512;
const FOLIAGE_TEX_W = 1024;
const FOLIAGE_TEX_H = 512;
const SKY_W = 1024;
const SKY_H = 256;
const FX_TEX_SIZE = 64;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function paintHash(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix + seed * 59, 1597334677) ^ Math.imul(iy + seed * 13, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

function periodicNoise(x: number, y: number, cols: number, rows: number, seed: number): number {
  x *= cols;
  y *= rows;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const a = ((ix % cols) + cols) % cols;
  const b = ((iy % rows) + rows) % rows;
  const c = (a + 1) % cols;
  const d = (b + 1) % rows;
  const u = x - ix;
  const v = y - iy;
  const tx = u * u * (3 - 2 * u);
  const ty = v * v * (3 - 2 * v);
  const lo = paintHash(a, b, seed) * (1 - tx) + paintHash(c, b, seed) * tx;
  const hi = paintHash(a, d, seed) * (1 - tx) + paintHash(c, d, seed) * tx;
  return lo + (hi - lo) * ty;
}

function bakeGravel(x: number, y: number): number {
  const cols = 34;
  const rows = 39;
  const px = x * cols;
  const py = y * rows;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let closest = Infinity;
  let second = Infinity;
  let tint = 0.5;
  let lit = 0.5;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const i = ix + ox;
      const j = iy + oy;
      const a = ((i % cols) + cols) % cols;
      const b = ((j % rows) + rows) % rows;
      const dx = px - i - 0.14 - 0.72 * paintHash(a, b, 45);
      const dy = py - j - 0.14 - 0.72 * paintHash(a, b, 71);
      const kink = dx * 0.72 + dy * 0.42;
      const dist =
        Math.max(Math.abs(dx) * 0.8 + Math.abs(dy) * 0.24, Math.abs(dy) * 0.96, Math.abs(kink)) +
        (paintHash(a, b, 59) - 0.5) * 0.26;
      if (dist < closest) {
        second = closest;
        closest = dist;
        tint = paintHash(a, b, 57);
        lit = 0.5 - dx * 0.38 + dy * 0.6 + (dx + dy * 0.51 > 0.12 ? 0.07 : -0.1);
      } else if (dist < second) {
        second = dist;
      }
    }
  }
  const body = smoothstep(0.015, 0.115, second - closest);
  const rim = body * (1 - smoothstep(0.075, 0.24, second - closest));
  return 0.16 + body * (0.17 + tint * 0.38 + lit * 0.25) + rim * lit * 0.13;
}

let cachedSurfaceData: Uint8Array | null = null;
let cachedFoliageData: Uint8Array | null = null;
let cachedSkyData: Uint8Array | null = null;
let cachedParticleData: Uint8Array | null = null;

function bakeSurfaceData(): Uint8Array {
  if (cachedSurfaceData) return cachedSurfaceData;
  const size = MAT_TEX_SIZE;
  const texels = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  const mask = size - 1;

  for (let iy = 0; iy < size; iy++) {
    for (let ix = 0; ix < size; ix++) {
      const x = ix / size;
      const y = iy / size;
      const at = (iy * size + ix) * 4;
      const cloud = periodicNoise(x, y, 6, 6, 27);
      const middle = periodicNoise(x, y, 16, 16, 11);
      const grain = periodicNoise(x, y, 59, 59, 82);
      const salt = paintHash(ix, iy, 44) - 0.5;
      const soil = 0.46 + (cloud - 0.5) * 0.22 + (middle - 0.5) * 0.29 + (grain - 0.5) * 0.31 + salt * 0.13;
      const pores = Math.pow(grain, 6) * 0.22;
      const gravel = bakeGravel(x, y) + (grain - 0.5) * 0.1 + salt * 0.08 - pores;
      const knot = periodicNoise(x, y, 6, 4, 3);
      const warped = x + (knot - 0.5) * 0.03 + Math.sin(y * tau) * 0.005;
      const rings = Math.sin((warped * 38 + periodicNoise(x, y, 24, 6, 36) * 1.34) * tau) * 0.5 + 0.5;
      const longGrain = periodicNoise(x, y, 36, 6, 22);
      const plateBreak = periodicNoise(x, y, 12, 28, 63);
      const fibers =
        0.52 + (longGrain - 0.5) * 0.46 - (Math.pow(rings, 5) - 0.22) * 0.34 + (plateBreak - 0.5) * 0.18 + salt * 0.1;
      const wear = 0.48 + (cloud - 0.5) * 0.54 + (middle - 0.5) * 0.28 + (grain - 0.5) * 0.26 + salt * 0.14;
      texels[at] = clamp(soil, 0, 1) * 255;
      texels[at + 1] = clamp(gravel, 0, 1) * 255;
      texels[at + 2] = clamp(fibers, 0, 1) * 255;
      texels[at + 3] = clamp(wear, 0, 1) * 255;
    }
  }

  for (let i = 0; i < 3900; i++) {
    const x = paintHash(i, 0, 6) * size;
    const y = paintHash(i, 1, 6) * size;
    const angle = paintHash(i, 2, 6) * tau;
    const length = 4.8 + paintHash(i, 3, 6) * 16.0;
    const strength = (i % 3 === 0 ? -1 : 1) * (48 + paintHash(i, 4, 6) * 119);
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    const radius = 1.1;
    const spread = dx * dx + dy * dy || 1;
    for (let j = Math.floor(Math.min(y, y + dy) - radius); j <= Math.ceil(Math.max(y, y + dy) + radius); j++) {
      for (let ix = Math.floor(Math.min(x, x + dx) - radius); ix <= Math.ceil(Math.max(x, x + dx) + radius); ix++) {
        const mx = ix + 0.5 - x;
        const my = j + 0.5 - y;
        const t = clamp((dx * mx + dy * my) / spread, 0, 1);
        const dist = Math.hypot(mx - t * dx, my - t * dy);
        if (dist >= radius) continue;
        const at = ((j & mask) * size + (ix & mask)) * 4;
        const weight = (1 - dist / radius) * (0.32 + 0.54 * Math.sin(Math.PI * t));
        texels[at] = clamp(texels[at] + strength * weight, 0, 255);
      }
    }
  }

  for (let i = 0; i < 420; i++) {
    const x = paintHash(i, 10, 19) * size;
    const y = paintHash(i, 11, 19) * size;
    const angle = paintHash(i, 12, 19) * tau;
    const rx = 2.2 + paintHash(i, 13, 19) * 3.0;
    const ry = 1.3 + paintHash(i, 14, 19) * 1.7;
    const strength = (i % 2 === 0 ? 1 : -0.8) * (28 + paintHash(i, 15, 19) * 52);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const rad = Math.ceil(Math.max(rx, ry) + 1);
    for (let oy = -rad; oy <= rad; oy++) {
      for (let ox = -rad; ox <= rad; ox++) {
        const lx = (ox * ca + oy * sa) / rx;
        const ly = (-ox * sa + oy * ca) / ry;
        const d = lx * lx + ly * ly;
        if (d >= 1) continue;
        const at = (((Math.floor(y) + oy) & mask) * size + ((Math.floor(x) + ox) & mask)) * 4;
        const w = (1 - d) * (0.65 + 0.35 * Math.abs(lx));
        texels[at] = clamp(texels[at] + strength * w, 0, 255);
      }
    }
  }

  cachedSurfaceData = texels;
  return texels;
}

function bakeFoliageData(): Uint8Array {
  if (cachedFoliageData) return cachedFoliageData;
  const W = FOLIAGE_TEX_W;
  const H = FOLIAGE_TEX_H;
  const T = 256;
  const tex = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H * 4; i += 4) {
    tex[i] = 104;
    tex[i + 1] = 136;
    tex[i + 2] = 84;
    tex[i + 3] = 0;
  }

  const putPx = (tx: number, ty: number, lx: number, ly: number, r: number, g: number, b: number, a: number) => {
    if (lx < 3 || lx >= T - 3 || ly < 3 || ly >= T - 3) return;
    const at = ((ty * T + ly) * W + (tx * T + lx)) * 4;
    const oldA = tex[at + 3] / 255;
    if (a >= oldA * 0.72) {
      const mixA = clamp(a, 0, 1);
      if (oldA < 0.04) {
        tex[at] = r;
        tex[at + 1] = g;
        tex[at + 2] = b;
        tex[at + 3] = Math.round(mixA * 255);
      } else {
        tex[at] = Math.round(tex[at] * (1 - mixA) + r * mixA);
        tex[at + 1] = Math.round(tex[at + 1] * (1 - mixA) + g * mixA);
        tex[at + 2] = Math.round(tex[at + 2] * (1 - mixA) + b * mixA);
        tex[at + 3] = Math.round(Math.max(oldA, mixA) * 255);
      }
    }
  };

  const paintLeaf = (
    tx: number,
    ty: number,
    cx: number,
    cy: number,
    ang: number,
    len: number,
    wid: number,
    r: number,
    g: number,
    b: number,
    tipBoost = 1.18
  ) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const pad = Math.ceil(Math.max(len, wid)) + 2;
    const x0 = Math.max(3, Math.floor(cx - pad));
    const x1 = Math.min(T - 4, Math.ceil(cx + pad));
    const y0 = Math.max(3, Math.floor(cy - pad));
    const y1 = Math.min(T - 4, Math.ceil(cy + pad));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const u = (dx * ca + dy * sa) / len;
        const v = (-dx * sa + dy * ca) / wid;
        const pinch = 1.0 - 0.3 * u * u;
        const d = u * u + (v / Math.max(0.24, pinch)) * (v / Math.max(0.24, pinch));
        if (d >= 1.0) continue;
        const edge = 1.0 - smoothstep(0.72, 1.0, d);
        const vein = 1.0 - Math.exp(-Math.abs(v) * 6.0) * 0.12;
        const grad = (0.78 + 0.36 * (u * 0.5 + 0.5)) * vein;
        const hi = u > 0.22 ? 1 + (tipBoost - 1) * ((u - 0.22) / 0.78) : 1;
        putPx(tx, ty, x, y, clamp(r * grad * hi, 0, 255), clamp(g * grad * hi, 0, 255), clamp(b * grad * hi, 0, 255), edge);
      }
    }
  };

  const paintBlade = (
    tx: number,
    ty: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    w0: number,
    w1: number,
    r0: number,
    g0: number,
    b0: number,
    r1: number,
    g1: number,
    b1: number,
    steps = 32
  ) => {
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const it = 1 - t;
      const px = it * it * x0 + 2 * it * t * cx + t * t * x1;
      const py = it * it * y0 + 2 * it * t * cy + t * t * y1;
      const hw = w0 * (1 - t) + w1 * t;
      const rr = r0 + (r1 - r0) * t;
      const gg = g0 + (g1 - g0) * t;
      const bb = b0 + (b1 - b0) * t;
      const rPad = Math.ceil(hw + 1.4);
      for (let oy = -rPad; oy <= rPad; oy++) {
        for (let ox = -rPad; ox <= rPad; ox++) {
          const dd = Math.hypot(ox, oy);
          if (dd > hw + 1.0) continue;
          const a = 1.0 - smoothstep(Math.max(0, hw - 0.35), hw + 1.0, dd);
          putPx(tx, ty, Math.round(px + ox), Math.round(py + oy), rr, gg, bb, a);
        }
      }
    }
  };

  const paintFlower = (tx: number, ty: number, cx: number, cy: number, rad: number) => {
    for (let p = 0; p < 5; p++) {
      const a = p * Math.PI * 0.4 + 0.25;
      paintLeaf(tx, ty, cx + Math.cos(a) * rad * 0.72, cy + Math.sin(a) * rad * 0.72, a, rad * 0.88, rad * 0.52, 252, 249, 238, 1.02);
    }
    paintLeaf(tx, ty, cx, cy, 0, rad * 0.4, rad * 0.4, 242, 212, 118, 1.03);
  };

  // (0,0) Oak / Aile frond
  for (let b = 0; b < 5; b++) {
    const ang = -Math.PI * 0.5 + (b - 2) * 0.44;
    paintBlade(0, 0, 128, 236, 128 + Math.cos(ang) * 98, 224 + Math.sin(ang) * 94, 128 + Math.cos(ang) * 46, 184, 5.4, 1.8, 86, 62, 44, 116, 84, 58, 28);
  }
  const oakLayers = [
    { n: 34, rMin: 34, rMax: 110, lw: 27, lh: 15.5, rgb: [104, 132, 94], yOff: 204, arc: 2.64 },
    { n: 38, rMin: 42, rMax: 114, lw: 24, lh: 13.8, rgb: [162, 194, 122], yOff: 190, arc: 2.48 },
    { n: 30, rMin: 40, rMax: 110, lw: 21, lh: 12.0, rgb: [232, 248, 156], yOff: 168, arc: 2.2 },
  ];
  for (let L = 0; L < oakLayers.length; L++) {
    const ly = oakLayers[L];
    for (let i = 0; i < ly.n; i++) {
      const f = (i + 0.5) / ly.n;
      const a = -Math.PI * 0.5 + (f - 0.5) * ly.arc + (paintHash(i, L, 101) - 0.5) * 0.24;
      const dist = ly.rMin + (ly.rMax - ly.rMin) * (0.2 + 0.8 * paintHash(i, L, 107));
      const x = 128 + Math.cos(a) * dist * 1.04;
      const y = ly.yOff + Math.sin(a) * dist * 0.84 - L * 12;
      const jit = 0.78 + 0.42 * paintHash(i, L, 113);
      paintLeaf(0, 0, x, y, a + (paintHash(i, L, 119) - 0.5) * 0.48, ly.lw * jit, ly.lh * jit, ly.rgb[0], ly.rgb[1], ly.rgb[2], 1.16);
    }
  }

  // (1,0) Ocote pine needle spray
  for (let b = 0; b < 3; b++) {
    const ang = -Math.PI * 0.5 + (b - 1) * 0.55;
    paintBlade(1, 0, 128, 236, 128 + Math.cos(ang) * 82, 220 + Math.sin(ang) * 82, 128 + Math.cos(ang) * 36, 184, 4.2, 1.6, 82, 58, 42, 106, 76, 52, 22);
  }
  const pineClusters = [
    { x: 128, y: 186, r: 48, col: [98, 130, 96] },
    { x: 72, y: 172, r: 46, col: [104, 136, 100] },
    { x: 184, y: 172, r: 46, col: [104, 136, 100] },
    { x: 44, y: 136, r: 42, col: [140, 174, 116] },
    { x: 212, y: 136, r: 42, col: [140, 174, 116] },
    { x: 88, y: 130, r: 50, col: [162, 196, 126] },
    { x: 168, y: 130, r: 50, col: [162, 196, 126] },
    { x: 128, y: 118, r: 52, col: [174, 208, 132] },
    { x: 64, y: 92, r: 42, col: [206, 232, 148] },
    { x: 192, y: 92, r: 42, col: [206, 232, 148] },
    { x: 106, y: 76, r: 44, col: [224, 244, 158] },
    { x: 150, y: 76, r: 44, col: [224, 244, 158] },
    { x: 128, y: 52, r: 38, col: [238, 252, 168] },
  ];
  for (let c = 0; c < pineClusters.length; c++) {
    const cl = pineClusters[c];
    for (let n = 0; n < 20; n++) {
      const a = -Math.PI * 0.95 + (n / 19) * Math.PI * 0.9 + (paintHash(c, n, 211) - 0.5) * 0.22;
      const len = cl.r * (0.66 + 0.44 * paintHash(c, n, 223));
      const x1 = cl.x + Math.cos(a) * len;
      const y1 = cl.y + Math.sin(a) * len;
      paintBlade(
        1,
        0,
        cl.x,
        cl.y,
        x1,
        y1,
        (cl.x + x1) * 0.5,
        (cl.y + y1) * 0.5 - 5,
        2.6,
        0.75,
        cl.col[0] * 0.74,
        cl.col[1] * 0.78,
        cl.col[2] * 0.78,
        Math.min(255, cl.col[0] * 1.16),
        Math.min(255, cl.col[1] * 1.14),
        Math.min(255, cl.col[2] * 1.06),
        22
      );
    }
  }

  // (2,0) Oyamel fir bough
  paintBlade(2, 0, 128, 242, 128, 22, 128, 132, 4.8, 1.5, 84, 70, 56, 112, 94, 74, 30);
  for (let row = 0; row < 11; row++) {
    const t = row / 10;
    const sy = 226 - t * 190;
    const span = (106 - t * 80) * (0.8 + 0.3 * paintHash(row, 3, 307));
    const shade = 0.72 + t * 0.36;
    const rB = Math.round(102 * shade);
    const gB = Math.round(138 * shade);
    const bB = Math.round(114 * shade);
    const rT = Math.round(Math.min(240, 164 * shade + 36));
    const gT = Math.round(Math.min(248, 204 * shade + 28));
    const bT = Math.round(Math.min(194, 148 * shade + 22));
    for (const side of [-1, 1]) {
      const tipX = 128 + side * span;
      const tipY = sy - 18 - t * 18 + (1 - t) * 18;
      paintBlade(2, 0, 128, sy, tipX, tipY, 128 + side * span * 0.52, sy - 12, 3.6 - t * 1.2, 1.2, rB, gB, bB, rT, gT, bT, 22);
      const subN = Math.max(4, Math.round(8 - t * 4));
      for (let s = 1; s <= subN; s++) {
        const sf = s / (subN + 0.25);
        const bx = 128 + side * span * sf;
        const by = sy + (tipY - sy) * sf - 2;
        const nLen = (22 - t * 10) * (1.05 - sf * 0.3);
        for (const dir of [-1, 1]) {
          const na = (side > 0 ? 0 : Math.PI) + dir * 0.72 - 0.28 * side;
          paintBlade(2, 0, bx, by, bx + Math.cos(na) * nLen, by + Math.sin(na) * nLen - 5, bx + Math.cos(na) * nLen * 0.5, by + Math.sin(na) * nLen * 0.5 - 2.5, 2.3, 0.75, rB, gB, bB, rT, gT, bT, 14);
        }
      }
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI * 0.86 + (k / 8) * Math.PI * 0.72;
    paintBlade(2, 0, 128, 36, 128 + Math.cos(a) * 30, 36 + Math.sin(a) * 30, 128 + Math.cos(a) * 15, 24, 2.4, 0.75, 148, 186, 134, 218, 240, 164, 16);
  }

  // (3,0) Sierra shrub
  for (let i = 0; i < 112; i++) {
    const layer = i < 38 ? 0 : i < 78 ? 1 : 2;
    const ang = paintHash(i, 1, 401) * Math.PI * 2;
    const rad = Math.sqrt(paintHash(i, 2, 401)) * (layer === 0 ? 98 : layer === 1 ? 92 : 80);
    const x = 128 + Math.cos(ang) * rad * 1.04;
    const y = (layer === 2 ? 112 : 144) + Math.sin(ang) * rad * 0.84;
    if (y > 238 || y < 22) continue;
    const colL = layer === 0 ? [96, 128, 88] : layer === 1 ? [154, 190, 118] : [228, 246, 158];
    const sz = layer === 0 ? 26.5 : layer === 1 ? 23.0 : 19.5;
    paintLeaf(3, 0, x, y, ang + 0.4 * (paintHash(i, 3, 401) - 0.5), sz, sz * 0.62, colL[0], colL[1], colL[2], 1.16);
  }

  // (0,1) Fine Sierra grass
  for (let i = 0; i < 24; i++) {
    const f = (i + 0.5) / 24;
    const bx = 22 + f * 212 + (paintHash(i, 1, 503) - 0.5) * 14;
    const lean = (f - 0.5) * 112 + (paintHash(i, 2, 503) - 0.5) * 54;
    const h = 72 + paintHash(i, 3, 503) * 144;
    const tx = clamp(bx + lean, 12, 244);
    const ty = clamp(248 - h, 18, 192);
    const warm = paintHash(i, 4, 503);
    paintBlade(0, 1, bx, 248, tx, ty, bx + lean * 0.36, 248 - h * 0.64, 3.1, 0.68, 144, 168, 112, Math.round(204 + warm * 36), Math.round(226 + warm * 22), Math.round(134 + warm * 24), 28);
  }

  // (1,1) Wildflower grass
  for (let i = 0; i < 20; i++) {
    const f = (i + 0.5) / 20;
    const bx = 24 + f * 208 + (paintHash(i, 1, 607) - 0.5) * 16;
    const lean = (f - 0.5) * 104 + (paintHash(i, 2, 607) - 0.5) * 46;
    const h = 68 + paintHash(i, 3, 607) * 124;
    const tx = clamp(bx + lean, 16, 240);
    const ty = clamp(248 - h, 34, 194);
    paintBlade(1, 1, bx, 248, tx, ty, bx + lean * 0.36, 248 - h * 0.62, 2.9, 0.66, 144, 168, 112, 204, 226, 136, 26);
  }
  const flowerPts: [number, number][] = [
    [42, 116], [66, 84], [96, 104], [120, 66], [148, 96],
    [176, 76], [204, 112], [84, 136], [136, 124], [188, 138],
  ];
  for (let f = 0; f < flowerPts.length; f++) {
    const [fx, fy] = flowerPts[f];
    paintBlade(1, 1, fx + (128 - fx) * 0.2, 246, fx, fy + 6, fx + (128 - fx) * 0.1, (246 + fy) * 0.5, 1.8, 0.65, 136, 164, 108, 184, 212, 128, 22);
    paintFlower(1, 1, fx, fy, 5.8 + paintHash(f, 2, 619) * 2.2);
  }

  // (2,1) Pinnate fern frond
  paintBlade(2, 1, 123, 249, 139, 17, 116, 134, 3.5, 0.65, 88, 108, 49, 184, 203, 106, 46);
  for (let p = 1; p <= 20; p++) {
    const t = p / 21.5;
    const it = 1 - t;
    const x = it * it * 123 + 2 * it * t * 116 + t * t * 139;
    const y = it * it * 249 + 2 * it * t * 134 + t * t * 17;
    const width = 104 * Math.pow(Math.sin(Math.PI * t), 0.83) * (1.0 - t * 0.49);
    for (const side of [-1, 1]) {
      const rise = 16 + p * 0.72 + paintHash(p, side, 726) * 6;
      const ang = Math.atan2(-rise, side * width);
      const variation = paintHash(p, side, 719);
      paintLeaf(
        2,
        1,
        x + side * width * 0.46,
        y - rise * 0.47,
        ang,
        Math.hypot(width, rise) * 0.52,
        (4.6 - t * 2.8) * (0.82 + variation * 0.29),
        116 + t * 57 + variation * 24,
        145 + t * 42 + variation * 22,
        73 + t * 38,
        1.12
      );
    }
  }

  // (3,1) 360-degree canopy rosette
  for (let i = 0; i < 118; i++) {
    const layer = i < 40 ? 0 : i < 82 ? 1 : 2;
    const ang = i * 2.39996 + layer * 0.5;
    const rad = (layer === 0 ? 24 : layer === 1 ? 42 : 54) + paintHash(i, layer, 733) * 54;
    const x = 128 + Math.cos(ang) * rad;
    const y = 128 + Math.sin(ang) * rad;
    const colR = layer === 0 ? [104, 132, 92] : layer === 1 ? [162, 194, 122] : [230, 248, 158];
    const sz = layer === 0 ? 28.0 : layer === 1 ? 24.0 : 20.0;
    paintLeaf(3, 1, x, y, ang + (paintHash(i, 3, 733) - 0.5) * 0.5, sz, sz * 0.64, colR[0], colR[1], colR[2], 1.15);
  }

  cachedFoliageData = tex;
  return tex;
}

function ridgeHeight(bearing: number, phase: number): number {
  const long = Math.sin(bearing * 3 + phase) * 0.048 + Math.sin(bearing * 7 - phase * 2) * 0.03;
  const cuts = Math.sin(bearing * 13 + phase) * 0.015 + Math.sin(bearing * 26 - phase) * 0.008;
  const treeSpire =
    Math.abs(Math.sin(bearing * 145 + phase * 4.3)) * 0.011 +
    Math.abs(Math.sin(bearing * 230 - phase * 7.1)) * 0.007;
  return Math.max(0.024, 0.102 + long + cuts + treeSpire);
}

function blendSky(color: [number, number, number], to: readonly [number, number, number], weight: number): void {
  color[0] += (to[0] - color[0]) * weight;
  color[1] += (to[1] - color[1]) * weight;
  color[2] += (to[2] - color[2]) * weight;
}

function bakeSkyData(): Uint8Array {
  if (cachedSkyData) return cachedSkyData;
  const atlas = new Uint8Array(SKY_W * SKY_H * 4);
  const amber = [0.86, 0.75, 0.6] as const;
  const top = [0.19, 0.395, 0.71] as const;
  const midBlue = [0.33, 0.53, 0.76] as const;
  const glowTint = [0.96, 0.83, 0.64] as const;
  const cloudTint = [0.99, 0.95, 0.88] as const;
  const cloudShade = [0.52, 0.61, 0.72] as const;
  const far = [0.38, 0.495, 0.595] as const;
  const near = [0.285, 0.405, 0.485] as const;
  const coronaTint = [1.0, 0.92, 0.7] as const;
  const pixel: [number, number, number] = [0, 0, 0];
  const farTint: [number, number, number] = [0, 0, 0];
  const nearTint: [number, number, number] = [0, 0, 0];

  for (let x = 0; x < SKY_W; x++) {
    const bearing = ((x + 0.5) / SKY_W - 0.5) * Math.PI * 2;
    const sunFacing = TRAIN_SUN_DIR[0] * Math.cos(bearing) + TRAIN_SUN_DIR[2] * Math.sin(bearing);
    const farRidge = ridgeHeight(bearing, 0.76) * 1.42;
    const nearRidge = ridgeHeight(bearing, 2.23) * 0.96;
    for (let y = 0; y < SKY_H; y++) {
      const height = ((y + 0.5) / SKY_H) * 1.14 - 0.14;
      const dot = clamp(TRAIN_SUN_DIR[1] * height + sunFacing * Math.sqrt(Math.max(0, 1 - height * height)), 0, 1);
      const warm = dot * dot * (1 - smoothstep(0.04, 0.58, height)) * 0.58;
      for (let i = 0; i < 3; i++) {
        pixel[i] = TRAIN_MORNING_HAZE[i];
        farTint[i] = far[i];
        nearTint[i] = near[i];
      }
      blendSky(pixel, midBlue, smoothstep(0.005, 0.24, height) * 0.86);
      blendSky(pixel, top, smoothstep(0.14, 0.62, height) * 0.92);
      blendSky(pixel, amber, warm);
      blendSky(pixel, glowTint, Math.pow(dot, 10) * 0.5);
      const u = (x + 0.5) / SKY_W;
      const v = (y + 0.5) / SKY_H;
      const body =
        periodicNoise(u, v, 17, 8, 75) * 0.71 +
        periodicNoise(u, v, 54, 25, 89) * 0.22 +
        periodicNoise(u, v, 139, 65, 103) * 0.07;
      const band = smoothstep(0.06, 0.18, height) * (1 - smoothstep(0.57, 0.92, height));
      const cloud = smoothstep(0.53, 0.73, body) * band;
      const silver = smoothstep(0.55, 0.71, body + height * 0.13) * (0.64 + dot * 0.36);
      blendSky(pixel, cloudShade, cloud * 0.57);
      blendSky(pixel, cloudTint, cloud * silver * 0.92);
      const highMask = (1 - smoothstep(farRidge - 0.002, farRidge + 0.003, height)) * smoothstep(-0.015, 0.03, height);
      const lowMask = (1 - smoothstep(nearRidge - 0.001, nearRidge + 0.0027, height)) * smoothstep(-0.025, 0.022, height);
      blendSky(farTint, amber, warm * 0.65);
      blendSky(nearTint, amber, warm * 0.42);
      blendSky(pixel, farTint, highMask * 0.84);
      blendSky(pixel, nearTint, lowMask * 0.76);
      blendSky(pixel, TRAIN_MORNING_HAZE, 1 - smoothstep(-0.14, 0.024, height));
      blendSky(pixel, coronaTint, (1 - smoothstep(0.036, 0.24, Math.sqrt(Math.max(0, 2 - 2 * dot)))) * 0.58);
      const at = (y * SKY_W + x) * 4;
      atlas[at] = clamp(pixel[0] * 255, 0, 255);
      atlas[at + 1] = clamp(pixel[1] * 255, 0, 255);
      atlas[at + 2] = clamp(pixel[2] * 255, 0, 255);
      atlas[at + 3] = 255;
    }
  }

  cachedSkyData = atlas;
  return atlas;
}

function bakeParticleData(): Uint8Array {
  if (cachedParticleData) return cachedParticleData;
  const size = FX_TEX_SIZE;
  const texels = new Uint8Array(size * size * 4);
  for (let iy = 0; iy < size; iy++) {
    for (let ix = 0; ix < size; ix++) {
      const u = (ix + 0.5) / size;
      const v = (iy + 0.5) / size;
      const x = 2 * u - 1;
      const y = 2 * v - 1;
      const d = Math.hypot(x, y);
      const a = periodicNoise(u, v, 6, 6, 92);
      const b = periodicNoise(u, v, 11, 11, 124);
      const clouds = 0.55 + a * 0.24 + (b - 0.5) * 0.25;
      const body = (1 - smoothstep(0.14, 0.85, d + (a - 0.5) * 0.27)) * clouds;
      const rim = 1 - smoothstep(0.79, 0.98, d);
      const alpha = clamp(rim * body, 0, 1);
      const shade = clamp(0.64 - y * 0.23 + (a - 0.5) * 0.41, 0, 1);
      const lit = Math.round(clamp((0.87 + shade * 0.21) * 235, 0, 255));
      const at = (iy * size + ix) * 4;
      texels[at] = lit;
      texels[at + 1] = lit;
      texels[at + 2] = Math.round(lit * 0.98);
      texels[at + 3] = Math.round(alpha * 255);
    }
  }
  cachedParticleData = texels;
  return texels;
}

export interface TrainTextureBundle {
  surfaceMap: THREE.DataTexture;
  foliageMap: THREE.DataTexture;
  skyAtlas: THREE.DataTexture;
  smokeMap: THREE.DataTexture;
  dispose: () => void;
}

export function createTrainTextureBundle(): TrainTextureBundle {
  const surfaceMap = new THREE.DataTexture(bakeSurfaceData(), MAT_TEX_SIZE, MAT_TEX_SIZE, THREE.RGBAFormat);
  surfaceMap.wrapS = THREE.RepeatWrapping;
  surfaceMap.wrapT = THREE.RepeatWrapping;
  surfaceMap.minFilter = THREE.LinearMipmapNearestFilter;
  surfaceMap.magFilter = THREE.LinearFilter;
  surfaceMap.generateMipmaps = true;
  surfaceMap.flipY = false;
  surfaceMap.needsUpdate = true;

  const foliageMap = new THREE.DataTexture(bakeFoliageData(), FOLIAGE_TEX_W, FOLIAGE_TEX_H, THREE.RGBAFormat);
  foliageMap.wrapS = THREE.ClampToEdgeWrapping;
  foliageMap.wrapT = THREE.ClampToEdgeWrapping;
  foliageMap.minFilter = THREE.LinearMipmapNearestFilter;
  foliageMap.magFilter = THREE.LinearFilter;
  foliageMap.generateMipmaps = true;
  foliageMap.flipY = false;
  foliageMap.needsUpdate = true;

  const skyAtlas = new THREE.DataTexture(bakeSkyData(), SKY_W, SKY_H, THREE.RGBAFormat);
  skyAtlas.wrapS = THREE.RepeatWrapping;
  skyAtlas.wrapT = THREE.ClampToEdgeWrapping;
  skyAtlas.minFilter = THREE.LinearFilter;
  skyAtlas.magFilter = THREE.LinearFilter;
  skyAtlas.generateMipmaps = false;
  skyAtlas.flipY = false;
  skyAtlas.needsUpdate = true;

  const smokeMap = new THREE.DataTexture(bakeParticleData(), FX_TEX_SIZE, FX_TEX_SIZE, THREE.RGBAFormat);
  smokeMap.wrapS = THREE.ClampToEdgeWrapping;
  smokeMap.wrapT = THREE.ClampToEdgeWrapping;
  smokeMap.minFilter = THREE.LinearFilter;
  smokeMap.magFilter = THREE.LinearFilter;
  smokeMap.generateMipmaps = false;
  smokeMap.flipY = false;
  smokeMap.needsUpdate = true;

  return {
    surfaceMap,
    foliageMap,
    skyAtlas,
    smokeMap,
    dispose: () => {
      surfaceMap.dispose();
      foliageMap.dispose();
      skyAtlas.dispose();
      smokeMap.dispose();
    },
  };
}
