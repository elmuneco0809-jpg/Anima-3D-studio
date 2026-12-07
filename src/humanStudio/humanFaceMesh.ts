/**
 * HUMAN PRESENCE 2.1 — Malla facial integrada (cabeza + boca + labios + saco bucal en UNA sola malla).
 *
 * Problema que resuelve: la cabeza anterior era una esfera cerrada y la boca un grupo de piezas sueltas
 * (tubos de labios, elipsoide de cavidad, disco «O») colocadas unos milímetros DELANTE de la piel. Eso producía
 * la boca «pegada encima» de la cara, una mandíbula que no movía la barbilla y saltos de visibilidad.
 *
 * Topología (low poly, ~2 300 triángulos en LOD 0):
 *  - Rejilla lat-long NO uniforme (densa en el rostro) con la misma convención UV de THREE.SphereGeometry
 *    (la textura facial existente sigue funcionando).
 *  - Se retira un rectángulo de celdas alrededor de la boca y se rellena con un parche radial (anillos
 *    concéntricos como el músculo orbicular): piel → borde bermellón → labio → hendidura labial real
 *    (vértices superior/inferior separados) → labio interno → saco bucal cerrado dentro de la cabeza.
 *  - Labios esculpidos EN la piel (desplazamiento según la normal) y coloreados por vértice (multiplica la
 *    textura facial): no hay geometría superpuesta ni z-offsets.
 *  - Morph targets (relativos, con normales) para mandíbula y musculatura peribucal.
 */
import * as THREE from 'three';
import { headMouthY, makeHeadSculptor, type HeadSculptFn } from './humanGeometry';
import type { HumanFaceSculptConfig, HumanLodLevel } from './humanTypes';

export const FACE_MORPH_NAMES = [
  'jawOpen',
  'smileL',
  'smileR',
  'frownL',
  'frownR',
  'pucker',
  'wide',
  'press',
  'lowerLipTuck',
  'upperLipRaise',
  'chinRaise',
  'mouthShiftL',
  'mouthShiftR',
] as const;

export type FaceMorphName = (typeof FACE_MORPH_NAMES)[number];
export type FaceMorphWeights = Record<FaceMorphName, number>;

export const FACE_MORPH_INDEX = Object.fromEntries(FACE_MORPH_NAMES.map((n, i) => [n, i])) as Record<
  FaceMorphName,
  number
>;

export function createZeroFaceMorphWeights(): FaceMorphWeights {
  return Object.fromEntries(FACE_MORPH_NAMES.map((n) => [n, 0])) as FaceMorphWeights;
}

/** Ángulo máximo de apertura mandibular (rad) que representa jawOpen = 1 (morph y pivote de dientes). */
/** Apertura mandibular máxima (≈15°, risa/grito). El habla usa ≈5–11° (visemas 0.2–0.72). */
export const FACE_JAW_MAX_RAD = 0.26;

export interface IntegratedHeadParams {
  headW: number;
  headH: number;
  headD: number;
  face: HumanFaceSculptConfig;
  isFeminine: boolean;
  lod?: HumanLodLevel;
  skinColor: string;
  lipColor: string;
  /** Cuenca ocular (ver HeadSculptOptions.eyeSocket). */
  eyeSocket?: { x: number; y: number };
  /** HP2.2 r2: columna del cuello en coordenadas de la cabeza (`headNeckColumn`): nuca y garganta se ajustan a ella. */
  neck?: { rx: number; rz: number; z: number };
}

export interface IntegratedMouthInfo {
  /** Centro de la hendidura labial (espacio local de la cabeza). */
  center: THREE.Vector3;
  /** Semiancho de la boca (m). */
  halfWidth: number;
  /** Grosor de referencia del labio (m). */
  lipThickness: number;
  /** Bisagra mandibular (articulación temporomandibular), eje X. */
  hinge: THREE.Vector3;
  jawMaxRad: number;
  upperTeeth: { y: number; z: number; halfWidth: number; height: number };
  lowerTeeth: { y: number; z: number; halfWidth: number; height: number };
  tongue: { y: number; z: number; halfWidth: number; height: number; depth: number };
}

export interface IntegratedHeadResult {
  geometry: THREE.BufferGeometry;
  mouth: IntegratedMouthInfo;
  sculpt: HeadSculptFn;
  /** z de la superficie frontal en (x, y) locales (para pegar cejas y accesorios a la piel). */
  frontSurfaceZ: (x: number, y: number) => number;
  triangleCount: number;
}

type RingKind =
  | 'skin3'
  | 'skin2'
  | 'skin1'
  | 'border'
  | 'mid'
  | 'rim'
  | 'inner1'
  | 'inner2'
  | 'pouch1'
  | 'pouch2';

interface VertexInfo {
  /** Coordenadas frontales normalizadas de control (s = x/rx, t = y/ry). */
  s: number;
  t: number;
  /** Componente frontal de la dirección (para enmascarar la nuca). */
  fz: number;
  /** +1 labio superior, -1 inferior, 0 comisura / fuera del parche. */
  side: number;
  /** |sin α| del anillo (1 en el centro del labio, 0 en la comisura). */
  lipCenter: number;
  ring: RingKind | 'grid' | 'end';
  /** Protrusión del labio aplicada a este vértice (m), para aplanar/comprimir. */
  protrusion: number;
}

const LIP_RINGS: ReadonlySet<string> = new Set(['border', 'mid', 'rim', 'inner1']);
const INTERIOR_RINGS: ReadonlySet<string> = new Set(['inner1', 'inner2', 'pouch1', 'pouch2', 'end']);
/** Fracción de la compresión vertical del fruncido por anillo (piel 1 → borde de la abertura casi 0). */
const PUCKER_VERTICAL: Readonly<Record<string, number>> = {
  border: 0.55,
  mid: 0.3,
  rim: 0.14,
  inner1: 0.08,
  inner2: 0.08,
  pouch1: 0.1,
  pouch2: 0.1,
  end: 0.1,
};

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function gauss2(s: number, t: number, cs: number, ct: number, rs: number, rt: number): number {
  const a = (s - cs) / rs;
  const b = (t - ct) / rt;
  return Math.exp(-(a * a + b * b));
}

/** Muestras con densidad variable (integra la densidad y reparte masa igual por segmento). */
function warpedSamples(count: number, a: number, b: number, density: (x: number) => number): number[] {
  const fine = 4096;
  const cum: number[] = [0];
  for (let i = 1; i <= fine; i++) {
    const x0 = a + ((b - a) * (i - 1)) / fine;
    const x1 = a + ((b - a) * i) / fine;
    cum.push(cum[i - 1]! + (density(x0) + density(x1)) * 0.5 * (x1 - x0));
  }
  const total = cum[fine]!;
  const out: number[] = [];
  let k = 0;
  for (let i = 0; i <= count; i++) {
    const target = (total * i) / count;
    while (k < fine && cum[k + 1]! < target) k++;
    const span = cum[k + 1]! - cum[k]!;
    const fr = span > 1e-12 ? (target - cum[k]!) / span : 0;
    out.push(a + ((b - a) * (k + fr)) / fine);
  }
  out[0] = a;
  out[count] = b;
  return out;
}

function colorRatio(target: THREE.Color, base: THREE.Color): [number, number, number] {
  const f = (t: number, b: number) => Math.min(1.25, Math.max(0, t / Math.max(0.02, b)));
  return [f(target.r, base.r), f(target.g, base.g), f(target.b, base.b)];
}

/**
 * Construye la cabeza integrada con boca real y morph targets.
 */
export function createIntegratedHeadGeometry(params: IntegratedHeadParams): IntegratedHeadResult {
  const { headW, headH, headD, face, isFeminine } = params;
  const lod: HumanLodLevel = params.lod ?? 0;
  const sculpt = makeHeadSculptor(headW, headH, headD, face, isFeminine, { eyeSocket: params.eyeSocket, neck: params.neck });

  const shapeHeightMul = face.faceShape === 'alargado' ? 1.04 : face.faceShape === 'redondo' ? 0.96 : 1.0;
  const rx = headW * 0.5;
  const ry = headH * 0.5 * shapeHeightMul;
  const rz = headD * 0.5;

  // ── Parámetros de boca (compatibles con la colocación anterior del MouthRig) ──
  const mouthY = headMouthY(face, headH);
  const tc = mouthY / ry;
  const mouthHalfW = headW * 0.15 * face.mouthWidth;
  const sk = mouthHalfW / rx;
  const lipThick = Math.max(0.0052, mouthHalfW * 2 * 0.14 * face.lipThickness);
  const lt = lipThick / ry;
  const hU = 0.95 * lt;
  const hL = 1.15 * lt;
  const pzU = lipThick * (isFeminine ? 0.46 : 0.4);
  const pzL = lipThick * (isFeminine ? 0.56 : 0.5);

  // ── Superficie, normal aproximada y UV de esfera ──
  const dirFromST = (s: number, t: number): [number, number, number] => {
    const zz = Math.sqrt(Math.max(0.0004, 1 - s * s - t * t));
    return [s, t, zz];
  };
  const surfaceNormal = (x: number, y: number, z: number): [number, number, number] => {
    const nx = x / (rx * rx);
    const ny = y / (ry * ry);
    const nz = z / (rz * rz);
    const l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  };
  const pointAtST = (s: number, t: number, offset: number): [number, number, number] => {
    const [dx, dy, dz] = dirFromST(s, t);
    const [x, y, z] = sculpt(dx, dy, dz);
    const [nx, ny, nz] = surfaceNormal(x, y, z);
    return [x + nx * offset, y + ny * offset, z + nz * offset];
  };
  const uvFromDir = (dx: number, dy: number, dz: number): [number, number] => {
    const l = Math.hypot(dx, dy, dz) || 1;
    const x = dx / l;
    const y = dy / l;
    const z = dz / l;
    let phi = Math.atan2(z, -x);
    if (phi < -Math.PI * 0.5) phi += Math.PI * 2;
    const theta = Math.acos(Math.max(-1, Math.min(1, y)));
    return [phi / (Math.PI * 2), 1 - theta / Math.PI];
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const infos: VertexInfo[] = [];
  const indices: number[] = [];

  const skin = new THREE.Color(params.skinColor);
  const lip = new THREE.Color(params.lipColor);
  const lipRatio = colorRatio(lip, skin);
  const innerLipRatio = colorRatio(new THREE.Color(isFeminine ? '#a24d55' : '#97494c'), skin);
  const ringColor: Record<RingKind | 'end', [number, number, number]> = {
    skin3: [1, 1, 1],
    skin2: [1, 1, 1],
    skin1: [0.985, 0.975, 0.975],
    border: [
      (1 + lipRatio[0]) * 0.5,
      (1 + lipRatio[1]) * 0.5,
      (1 + lipRatio[2]) * 0.5,
    ],
    mid: lipRatio,
    rim: [lipRatio[0] * 0.93, lipRatio[1] * 0.9, lipRatio[2] * 0.9],
    inner1: innerLipRatio,
    inner2: colorRatio(new THREE.Color('#6a2a30'), skin),
    pouch1: colorRatio(new THREE.Color('#3e171b'), skin),
    pouch2: colorRatio(new THREE.Color('#2a0f12'), skin),
    end: colorRatio(new THREE.Color('#1c0a0c'), skin),
  };

  const pushVertex = (
    p: [number, number, number],
    uv: [number, number],
    col: [number, number, number],
    info: VertexInfo
  ): number => {
    positions.push(p[0], p[1], p[2]);
    uvs.push(uv[0], uv[1]);
    colors.push(col[0], col[1], col[2]);
    infos.push(info);
    return infos.length - 1;
  };

  // ── 1. Rejilla lat-long no uniforme ──
  // HP2.2: densidad semirrealista concentrada en el centro del rostro (nariz esculpida, ojos y boca).
  const W = lod === 0 ? 60 : lod === 1 ? 40 : 24;
  const HS = lod === 0 ? 44 : lod === 1 ? 30 : 18;
  const phiFront = Math.PI * 0.5;
  const phis = warpedSamples(
    W,
    -Math.PI * 0.5,
    Math.PI * 1.5,
    (p) => 1 + 1.55 * Math.exp(-(((p - phiFront) / 0.78) ** 2)) + 2.2 * Math.exp(-(((p - phiFront) / 0.24) ** 2))
  );
  phis[W / 2] = phiFront;
  const thetaMouth = Math.acos(Math.max(-0.95, Math.min(0.95, tc)));
  const thetas = warpedSamples(
    HS,
    0,
    Math.PI,
    (th) =>
      0.72 +
      1.45 * Math.exp(-(((th - thetaMouth) / 0.34) ** 2)) +
      0.75 * Math.exp(-(((th - 1.48) / 0.26) ** 2)) +
      1.1 * Math.exp(-(((th - 1.68) / 0.16) ** 2))
  );

  const grid: number[][] = [];
  for (let iy = 0; iy <= HS; iy++) {
    const row: number[] = [];
    const th = thetas[iy]!;
    for (let ix = 0; ix <= W; ix++) {
      const ph = phis[ix]!;
      const dx = -Math.cos(ph) * Math.sin(th);
      const dy = Math.cos(th);
      const dz = Math.sin(ph) * Math.sin(th);
      const p = sculpt(dx, dy, dz);
      let u = ph / (Math.PI * 2);
      if (iy === 0 || iy === HS) u += 0.5 / W;
      const idx = pushVertex(p, [u, 1 - th / Math.PI], [1, 1, 1], {
        s: dx,
        t: dy,
        fz: dz,
        side: 0,
        lipCenter: 0,
        ring: 'grid',
        protrusion: 0,
      });
      row.push(idx);
    }
    grid.push(row);
  }

  // ── 2. Hueco rectangular alrededor de la boca ──
  const sinThM = Math.sin(thetaMouth);
  const phiHalf = Math.asin(Math.min(0.95, (sk * 1.62) / Math.max(0.2, sinThM)));
  const closestIndex = (arr: number[], v: number) => {
    let best = 0;
    for (let i = 1; i < arr.length; i++) if (Math.abs(arr[i]! - v) < Math.abs(arr[best]! - v)) best = i;
    return best;
  };
  const c0 = Math.min(W / 2 - 2, closestIndex(phis, phiFront - phiHalf));
  const c1 = W - c0;
  const r0 = Math.min(HS - 3, closestIndex(thetas, Math.acos(Math.min(0.9, tc + 0.235))));
  const r1 = Math.max(r0 + 2, closestIndex(thetas, Math.acos(Math.max(-0.95, tc - 0.27))));
  const inHole = (ix: number, iy: number) => ix >= c0 && ix < c1 && iy >= r0 && iy < r1;

  for (let iy = 0; iy < HS; iy++) {
    for (let ix = 0; ix < W; ix++) {
      if (inHole(ix, iy)) continue;
      const a = grid[iy]![ix + 1]!;
      const b = grid[iy]![ix]!;
      const c = grid[iy + 1]![ix]!;
      const d = grid[iy + 1]![ix + 1]!;
      if (iy !== 0) indices.push(a, b, d);
      if (iy !== HS - 1) indices.push(b, c, d);
    }
  }

  // Contorno del hueco (orden por ángulo elíptico alrededor del centro de la boca).
  const boundarySet = new Set<number>();
  for (let ix = c0; ix <= c1; ix++) {
    boundarySet.add(grid[r0]![ix]!);
    boundarySet.add(grid[r1]![ix]!);
  }
  for (let iy = r0; iy <= r1; iy++) {
    boundarySet.add(grid[iy]![c0]!);
    boundarySet.add(grid[iy]![c1]!);
  }
  const boundary = [...boundarySet];
  let sMaxB = Infinity;
  let tTopB = Infinity;
  let tBotB = -Infinity;
  for (let iy = r0; iy <= r1; iy++) sMaxB = Math.min(sMaxB, Math.abs(infos[grid[iy]![c1]!]!.s));
  for (let ix = c0; ix <= c1; ix++) {
    tTopB = Math.min(tTopB, infos[grid[r0]![ix]!]!.t);
    tBotB = Math.max(tBotB, infos[grid[r1]![ix]!]!.t);
  }

  // ── 3. Anillos del parche bucal (exterior → hendidura → interior) ──
  const m = lod === 0 ? 48 : lod === 1 ? 32 : 20;
  const ex1 = Math.max(0.12, (0.9 * sMaxB) / sk - 1);
  const eyU1 = Math.max(hU + 0.04, 0.86 * (tTopB - tc));
  const eyL1 = Math.max(hL + 0.04, 0.86 * (tc - tBotB));
  const lerpN = (a: number, b: number, f: number) => a + (b - a) * f;

  interface RingSpec {
    kind: RingKind;
    ex: number;
    eyU: number;
    eyL: number;
    /** desplazamiento normal (m) labio superior / inferior */
    offU: number;
    offL: number;
    /** factor de s (contracción hacia el centro en el interior) */
    sMul?: number;
  }
  const borderEx = 0.035;
  const rings: RingSpec[] = [
    { kind: 'skin3', ex: ex1, eyU: eyU1, eyL: eyL1, offU: 0, offL: 0 },
    {
      kind: 'skin2',
      ex: lerpN(borderEx, ex1, 0.52),
      eyU: lerpN(hU, eyU1, 0.5),
      eyL: lerpN(hL, eyL1, 0.5),
      offU: 0,
      offL: -0.06 * pzL,
    },
    {
      kind: 'skin1',
      ex: lerpN(borderEx, ex1, 0.2),
      eyU: lerpN(hU, eyU1, 0.2),
      eyL: lerpN(hL, eyL1, 0.22),
      offU: 0.12 * pzU,
      offL: -0.3 * pzL,
    },
    { kind: 'border', ex: borderEx, eyU: hU, eyL: hL, offU: 0.55 * pzU, offL: 0.55 * pzL },
    { kind: 'mid', ex: 0.012, eyU: 0.5 * hU, eyL: 0.52 * hL, offU: 1.0 * pzU, offL: 1.0 * pzL },
    { kind: 'rim', ex: 0, eyU: 0, eyL: 0, offU: 0.5 * (pzU + pzL) * 0.6, offL: 0.5 * (pzU + pzL) * 0.6 },
    {
      kind: 'inner1',
      ex: -0.02,
      eyU: 0.3 * hU,
      eyL: 0.3 * hL,
      offU: 0.42 * pzU - 0.5 * lipThick,
      offL: 0.42 * pzL - 0.5 * lipThick,
    },
    {
      kind: 'inner2',
      ex: -0.06,
      eyU: 0.68 * hU,
      eyL: 0.68 * hL,
      offU: 0.2 * pzU - 1.05 * lipThick,
      offL: 0.2 * pzL - 1.05 * lipThick,
    },
    { kind: 'pouch1', ex: -0.13, eyU: 0.11, eyL: 0.13, offU: -2.0 * lipThick, offL: -2.0 * lipThick },
    { kind: 'pouch2', ex: -0.4, eyU: 0.085, eyL: 0.1, offU: -3.3 * lipThick, offL: -3.3 * lipThick },
  ];
  const usedRings = lod === 2 ? rings.filter((r) => r.kind !== 'skin2' && r.kind !== 'inner2') : rings;

  // Arco de Cupido en el borde del labio superior y plenitud del inferior.
  const bow = (u: number) =>
    0.2 * Math.exp(-(((Math.abs(u) - 0.24) / 0.16) ** 2)) - 0.1 * Math.exp(-((u / 0.11) ** 2));

  const ringIdx: number[][] = [];
  for (const rs of usedRings) {
    const row: number[] = [];
    for (let j = 0; j < m; j++) {
      const alpha = (j / m) * Math.PI * 2;
      const ca = Math.cos(alpha);
      const sa = Math.sin(alpha);
      const side = j === 0 || j === m / 2 ? 0 : sa > 0 ? 1 : -1;
      const shaped = Math.sign(sa) * Math.pow(Math.abs(sa), 0.72);
      const u = ca; // -1..1 a lo ancho
      let ey = side >= 0 ? rs.eyU : rs.eyL;
      if (rs.kind === 'border' && side > 0) ey *= 1 + bow(u);
      if ((rs.kind === 'border' || rs.kind === 'mid') && side < 0) ey *= 0.9 + 0.12 * (1 - u * u);
      const s = sk * ca * (1 + rs.ex) * (rs.sMul ?? 1);
      const t = tc + shaped * ey;
      const taper = Math.pow(Math.abs(sa), 0.55);
      const offBase = side >= 0 ? rs.offU : rs.offL;
      const isInterior = INTERIOR_RINGS.has(rs.kind);
      // En los labios la protrusión se afina hacia las comisuras; en el interior la profundidad se conserva.
      const off = isInterior ? offBase * (0.75 + 0.25 * taper) : offBase * (0.22 + 0.78 * taper);
      const p = pointAtST(s, t, off);
      const [ddx, ddy, ddz] = dirFromST(s, t);
      const col = ringColor[rs.kind];
      const idx = pushVertex(p, uvFromDir(ddx, ddy, ddz), col, {
        s,
        t,
        fz: ddz,
        side,
        lipCenter: Math.abs(sa),
        ring: rs.kind,
        protrusion: LIP_RINGS.has(rs.kind) || rs.kind === 'skin1' ? off : 0,
      });
      row.push(idx);
    }
    ringIdx.push(row);
  }
  const endPoint = pointAtST(0, tc - 0.01, -4.2 * lipThick);
  const endIdx = pushVertex(endPoint, uvFromDir(...dirFromST(0, tc)), ringColor.end, {
    s: 0,
    t: tc - 0.01,
    fz: 1,
    side: 0,
    lipCenter: 0,
    ring: 'end',
    protrusion: 0,
  });

  // Costura contorno de la rejilla ↔ primer anillo (conteos distintos, recorrido por ángulo).
  const ringRef = usedRings[0]!;
  const angleOf = (idx: number) => {
    const inf = infos[idx]!;
    const dt = inf.t - tc;
    const a = Math.atan2(dt / (dt >= 0 ? ringRef.eyU : ringRef.eyL), inf.s / (sk * (1 + ringRef.ex)));
    return a < 0 ? a + Math.PI * 2 : a;
  };
  const A = boundary.map((i) => ({ i, a: angleOf(i) })).sort((p, q) => p.a - q.a);
  const B = ringIdx[0]!.map((i) => ({ i, a: angleOf(i) }));
  // B ya está en orden creciente desde α=0; normaliza por si el primer ángulo envuelve.
  for (let j = 1; j < B.length; j++) if (B[j]!.a < B[j - 1]!.a) B[j]!.a += Math.PI * 2;
  {
    const n = A.length;
    const mm = B.length;
    const aAt = (k: number) => A[k % n]!.a + Math.floor(k / n) * Math.PI * 2;
    const bAt = (k: number) => B[k % mm]!.a + Math.floor(k / mm) * Math.PI * 2;
    // Alinea el inicio de A con el de B.
    let ia = 0;
    while (aAt(ia + 1) <= bAt(0)) ia++;
    let i = ia;
    let j = 0;
    const iEnd = ia + n;
    while (i < iEnd || j < mm) {
      const takeA = j >= mm || (i < iEnd && aAt(i + 1) <= bAt(j + 1));
      if (takeA) {
        indices.push(A[i % n]!.i, A[(i + 1) % n]!.i, B[j % mm]!.i);
        i++;
      } else {
        indices.push(A[i % n]!.i, B[(j + 1) % mm]!.i, B[j % mm]!.i);
        j++;
      }
    }
  }

  // Bandas entre anillos (mismo conteo).
  for (let k = 0; k < ringIdx.length - 1; k++) {
    const ro = ringIdx[k]!;
    const ri = ringIdx[k + 1]!;
    for (let j = 0; j < m; j++) {
      const j1 = (j + 1) % m;
      const a = ro[j]!;
      const b = ro[j1]!;
      const c = ri[j1]!;
      const d = ri[j]!;
      indices.push(a, b, c, a, c, d);
    }
  }
  const last = ringIdx[ringIdx.length - 1]!;
  for (let j = 0; j < m; j++) indices.push(last[j]!, last[(j + 1) % m]!, endIdx);

  // ── 4. Geometría base ──
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(positions);
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const baseNormals = (geo.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;

  // ── 5. Bisagra mandibular y morph targets ──
  const hinge = new THREE.Vector3(0, -headH * 0.05, headD * 0.04);
  const cosJ = Math.cos(FACE_JAW_MAX_RAD);
  const sinJ = Math.sin(FACE_JAW_MAX_RAD);

  const jawWeight = (inf: VertexInfo): number => {
    if (inf.ring === 'end') return 0.5;
    // Lado del labio (superior 0, inferior 1, comisuras 0.5).
    const sideW =
      inf.side === 0 ? 0.5 : inf.side > 0 ? 0.5 - 0.5 * Math.min(1, inf.lipCenter * 2.4) : 0.5 + 0.5 * Math.min(1, inf.lipCenter * 2.4);
    if (inf.ring !== 'grid' && (LIP_RINGS.has(inf.ring) || INTERIOR_RINGS.has(inf.ring))) return sideW;
    const ax = Math.abs(inf.s);
    const cornerS = sk * 1.05;
    const tb = ax > cornerS ? tc + (ax - cornerS) * 0.55 : tc + 0.02;
    const field = smoothstep(tb, tb - 0.1, inf.t) * smoothstep(-0.35, 0.15, inf.fz);
    if (inf.ring === 'grid') return field;
    const blend = inf.ring === 'skin1' ? 0.85 : inf.ring === 'skin2' ? 0.5 : 0.2;
    return field + (sideW - field) * blend;
  };

  const lipZone = (inf: VertexInfo): number =>
    LIP_RINGS.has(inf.ring) || INTERIOR_RINGS.has(inf.ring)
      ? 1
      : inf.ring === 'skin1'
        ? 0.6
        : inf.ring === 'skin2'
          ? 0.3
          : inf.ring === 'skin3'
            ? 0.12
            : 0;

  const frontMask = (inf: VertexInfo) => smoothstep(-0.05, 0.35, inf.fz);
  const mouthDist = (inf: VertexInfo) => Math.hypot(inf.s / sk, (inf.t - tc) / 0.12);
  // Falloff lateral: mantiene el lado opuesto casi quieto (permite asimetría).
  const sideMask = (s: number, sigma: number) => smoothstep(-0.1, 0.12, sigma * s);

  const n = infos.length;
  const morphDelta = (name: FaceMorphName, v: number, out: [number, number, number]) => {
    const inf = infos[v]!;
    const py = posArr[v * 3 + 1]!;
    const pz = posArr[v * 3 + 2]!;
    let ds = 0;
    let dt = 0;
    let dz = 0;
    const fm = frontMask(inf);
    const isUpperLip = inf.side > 0 && (LIP_RINGS.has(inf.ring) || inf.ring === 'inner2');
    const isLowerLip = inf.side < 0 && (LIP_RINGS.has(inf.ring) || inf.ring === 'inner2');
    switch (name) {
      case 'jawOpen': {
        const w = jawWeight(inf);
        const yy = py - hinge.y;
        const zz = pz - hinge.z;
        const ny = yy * cosJ - zz * sinJ;
        const nz = yy * sinJ + zz * cosJ;
        out[0] = 0;
        out[1] = (ny - yy) * w;
        out[2] = (nz - zz) * w;
        return;
      }
      case 'smileL':
      case 'smileR': {
        const sg = name === 'smileL' ? 1 : -1;
        const wc = gauss2(inf.s, inf.t, sg * sk, tc, 0.17, 0.13) * sideMask(inf.s, sg);
        ds += sg * 0.05 * wc;
        dt += 0.06 * wc;
        dz += -0.006 * wc;
        const wk = gauss2(inf.s, inf.t, sg * 0.46, tc + 0.27, 0.22, 0.17) * sideMask(inf.s, sg);
        dt += 0.04 * wk;
        dz += 0.008 * wk;
        ds += sg * 0.012 * wk;
        // Los labios se estiran y adelgazan al sonreír.
        if (LIP_RINGS.has(inf.ring)) dz -= 0.18 * inf.protrusion * sideMask(inf.s, sg);
        break;
      }
      case 'frownL':
      case 'frownR': {
        const sg = name === 'frownL' ? 1 : -1;
        const wc = gauss2(inf.s, inf.t, sg * sk, tc, 0.15, 0.12) * sideMask(inf.s, sg);
        dt -= 0.045 * wc;
        ds += sg * 0.01 * wc;
        dz -= 0.002 * wc;
        const wd = gauss2(inf.s, inf.t, sg * sk * 1.05, tc - 0.13, 0.13, 0.12) * sideMask(inf.s, sg);
        dt -= 0.02 * wd;
        break;
      }
      case 'pucker': {
        // HP2.2: redondear = comisuras hacia dentro + labios hacia delante. La piel que rodea la boca se frunce también
        // en vertical, pero el CUERPO del labio y el borde de la abertura casi no: antes la compresión vertical
        // uniforme cerraba la abertura (O/U se veían como una ranura horizontal).
        const wp = 1 - smoothstep(0.55, 1.9, mouthDist(inf));
        const lz = lipZone(inf);
        ds -= 0.42 * inf.s * wp * (0.55 + 0.45 * lz);
        dt -= 0.22 * (inf.t - tc) * wp * (PUCKER_VERTICAL[inf.ring] ?? 1);
        dz += 0.02 * wp * (0.3 + 0.7 * lz) * (INTERIOR_RINGS.has(inf.ring) && inf.ring !== 'inner1' ? 0.4 : 1);
        break;
      }
      case 'wide': {
        const wc =
          Math.exp(-(((Math.abs(inf.s) - sk) / 0.16) ** 2)) * Math.exp(-(((inf.t - tc) / 0.12) ** 2));
        ds += Math.sign(inf.s) * 0.045 * wc;
        dz -= 0.005 * wc;
        if (LIP_RINGS.has(inf.ring)) dz -= 0.28 * inf.protrusion;
        break;
      }
      case 'press': {
        // Compresión/aplanado de labios (sin desplazamiento vertical: el cierre lo garantiza el solver
        // reduciendo la mandíbula, así los labios nunca se interpenetran).
        if (LIP_RINGS.has(inf.ring)) dz -= 0.55 * inf.protrusion;
        if (inf.ring === 'skin1') dz += 0.1 * (inf.side >= 0 ? pzU : pzL);
        break;
      }
      case 'lowerLipTuck': {
        if (isLowerLip) {
          const f = Math.sqrt(inf.lipCenter);
          dt += 0.03 * f;
          dz -= 0.01 * f;
        } else if (inf.side < 0 && inf.ring === 'skin1') {
          dt += 0.012 * Math.sqrt(inf.lipCenter);
          dz -= 0.004 * Math.sqrt(inf.lipCenter);
        }
        break;
      }
      case 'upperLipRaise': {
        const f = Math.sqrt(inf.lipCenter);
        if (isUpperLip) {
          dt += 0.022 * f;
          dz += 0.002 * f;
        } else if (inf.side > 0 && inf.ring === 'skin1') {
          dt += 0.013 * f;
        } else if (inf.side > 0 && inf.ring === 'skin2') {
          dt += 0.006 * f;
        }
        break;
      }
      case 'chinRaise': {
        if (isLowerLip) {
          const f = Math.sqrt(inf.lipCenter);
          dt += 0.012 * f;
          dz += 0.004 * f;
        }
        const wch = gauss2(inf.s, inf.t, 0, tc - 0.33, 0.3, 0.16);
        dt += 0.025 * wch;
        dz += 0.004 * wch;
        if (inf.side < 0 && (inf.ring === 'skin1' || inf.ring === 'skin2')) dt += 0.01;
        break;
      }
      case 'mouthShiftL':
      case 'mouthShiftR': {
        const sg = name === 'mouthShiftL' ? 1 : -1;
        const wm = 1 - smoothstep(0.6, 2.0, mouthDist(inf));
        ds += sg * 0.06 * wm;
        break;
      }
    }
    out[0] = ds * rx * fm;
    out[1] = dt * ry * fm;
    out[2] = dz * fm;
  };

  const morphPositions: THREE.Float32BufferAttribute[] = [];
  const morphNormals: THREE.Float32BufferAttribute[] = [];
  const tmp: [number, number, number] = [0, 0, 0];
  const tmpGeo = new THREE.BufferGeometry();
  tmpGeo.setIndex(indices);
  for (const name of FACE_MORPH_NAMES) {
    const delta = new Float32Array(n * 3);
    const moved = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      morphDelta(name, v, tmp);
      delta[v * 3] = tmp[0];
      delta[v * 3 + 1] = tmp[1];
      delta[v * 3 + 2] = tmp[2];
      moved[v * 3] = posArr[v * 3]! + tmp[0];
      moved[v * 3 + 1] = posArr[v * 3 + 1]! + tmp[1];
      moved[v * 3 + 2] = posArr[v * 3 + 2]! + tmp[2];
    }
    tmpGeo.setAttribute('position', new THREE.BufferAttribute(moved, 3));
    tmpGeo.deleteAttribute('normal');
    tmpGeo.computeVertexNormals();
    const nrm = (tmpGeo.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;
    const dn = new Float32Array(n * 3);
    for (let k = 0; k < n * 3; k++) dn[k] = nrm[k]! - baseNormals[k]!;
    const pa = new THREE.Float32BufferAttribute(delta, 3);
    pa.name = name;
    const na = new THREE.Float32BufferAttribute(dn, 3);
    na.name = name;
    morphPositions.push(pa);
    morphNormals.push(na);
  }
  tmpGeo.dispose();
  geo.morphAttributes.position = morphPositions;
  geo.morphAttributes.normal = morphNormals;
  geo.morphTargetsRelative = true;
  // Caja ajustada: reposo ∪ cada morph a peso 1 por separado. computeBoundingBox() de three.js SUMA el
  // desplazamiento máximo de los 13 morphs relativos y inflaba la cabeza ~6 cm hacia arriba (un personaje
  // calvo medía 1.85 m en vez de 1.75 m). La esfera conserva un margen para combinaciones.
  {
    const base = geo.attributes.position as THREE.BufferAttribute;
    const box = new THREE.Box3().setFromBufferAttribute(base);
    const v = new THREE.Vector3();
    for (const m of morphPositions) {
      for (let i = 0; i < base.count; i++) {
        const dx = m.getX(i);
        const dy = m.getY(i);
        const dz = m.getZ(i);
        if (dx === 0 && dy === 0 && dz === 0) continue;
        box.expandByPoint(v.set(base.getX(i) + dx, base.getY(i) + dy, base.getZ(i) + dz));
      }
    }
    geo.boundingBox = box;
  }
  geo.computeBoundingSphere();
  if (geo.boundingSphere) geo.boundingSphere.radius *= 1.15;

  // ── 6. Información de boca para dientes/lengua ──
  const rimCenter = pointAtST(0, tc, usedRings.find((r) => r.kind === 'rim')!.offU);
  const center = new THREE.Vector3(rimCenter[0], rimCenter[1], rimCenter[2]);
  const mouth: IntegratedMouthInfo = {
    center,
    halfWidth: mouthHalfW,
    lipThickness: lipThick,
    hinge,
    jawMaxRad: FACE_JAW_MAX_RAD,
    upperTeeth: {
      y: center.y + 0.36 * lipThick,
      z: center.z - 0.92 * lipThick,
      halfWidth: mouthHalfW * 0.66,
      height: 1.0 * lipThick,
    },
    lowerTeeth: {
      y: center.y - 0.44 * lipThick,
      z: center.z - 1.22 * lipThick,
      halfWidth: mouthHalfW * 0.58,
      height: 0.72 * lipThick,
    },
    tongue: {
      y: center.y - 0.95 * lipThick,
      z: center.z - 2.1 * lipThick,
      halfWidth: mouthHalfW * 0.5,
      height: 0.55 * lipThick,
      depth: 1.7 * lipThick,
    },
  };

  const frontSurfaceZ = (x: number, y: number): number => {
    const s = Math.max(-0.95, Math.min(0.95, x / rx));
    const t = Math.max(-0.95, Math.min(0.95, y / ry));
    const [dx, dy, dz] = dirFromST(s, t);
    return sculpt(dx, dy, dz)[2];
  };

  return {
    geometry: geo,
    mouth,
    sculpt,
    frontSurfaceZ,
    triangleCount: indices.length / 3,
  };
}

/**
 * Dientes (arco curvo) y lengua del interior bucal. Los dientes superiores se cuelgan de la cabeza; los
 * inferiores y la lengua del pivote mandibular (misma bisagra que el morph jawOpen). Quedan DENTRO del saco
 * bucal: los labios los ocultan por profundidad real, sin conmutar visibilidad.
 */
export function createMouthInteriorMeshes(
  mouth: IntegratedMouthInfo,
  materials: { teeth: THREE.Material; tongue: THREE.Material; gum: THREE.Material },
  lod: HumanLodLevel = 0
): {
  upperTeeth: THREE.Mesh;
  lowerTeeth: THREE.Mesh;
  tongue: THREE.Mesh;
  geometries: THREE.BufferGeometry[];
} {
  const segs = lod === 0 ? 12 : lod === 1 ? 8 : 6;
  const archGeo = (halfWidth: number, height: number, depth: number, curve: number) => {
    const g = new THREE.BoxGeometry(halfWidth * 2, height, depth, segs, 1, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const u = x / halfWidth;
      // Arco dental: los laterales retroceden y se estrechan ligeramente.
      p.setZ(i, p.getZ(i) - curve * u * u);
      p.setY(i, p.getY(i) * (1 - 0.18 * u * u));
    }
    g.computeVertexNormals();
    return g;
  };
  const ut = mouth.upperTeeth;
  const lt = mouth.lowerTeeth;
  const upperGeo = archGeo(ut.halfWidth, ut.height, mouth.lipThickness * 0.42, mouth.lipThickness * 1.1);
  const lowerGeo = archGeo(lt.halfWidth, lt.height, mouth.lipThickness * 0.38, mouth.lipThickness * 1.0);
  const upperTeeth = new THREE.Mesh(upperGeo, materials.teeth);
  upperTeeth.name = 'UpperTeeth';
  upperTeeth.position.set(0, ut.y, ut.z);
  const lowerTeeth = new THREE.Mesh(lowerGeo, materials.teeth);
  lowerTeeth.name = 'LowerTeeth';
  lowerTeeth.position.set(0, lt.y, lt.z);

  const tg = mouth.tongue;
  const tongueGeo = new THREE.SphereGeometry(1, lod === 0 ? 12 : 8, lod === 0 ? 8 : 6);
  const tongue = new THREE.Mesh(tongueGeo, materials.tongue);
  tongue.name = 'tongue';
  tongue.scale.set(tg.halfWidth, tg.height * 0.5, tg.depth * 0.5);
  tongue.position.set(0, tg.y, tg.z);
  return { upperTeeth, lowerTeeth, tongue, geometries: [upperGeo, lowerGeo, tongueGeo] };
}
