/**
 * HUMAN PRESENCE 2.2 — Peinado semirrealista «groomed» (Elena: coleta alta; Daniel: despeinado).
 *
 * Arquitectura (sustituye al casquete-esfera + mechones colocados a mano, que se veía como casco):
 *  1. Cuero cabelludo: se construye SOBRE la cabeza esculpida real (`HeadSculptFn`), con grosor por zona y una
 *     línea de nacimiento por peinado (frente, sienes, patillas, sobre la oreja, nuca) que adelgaza a 0 → el pelo
 *     «nace» de la piel, sin casco flotando.
 *  2. Parametrización polar con el POLO en el origen del flujo (la base de la coleta de Elena, el remolino de la
 *     coronilla de Daniel): los meridianos son las líneas de crecimiento, así la textura de hebras y los mechones
 *     siguen la dirección real del pelo.
 *  3. Textura de hebras (canvas) con borde final irregular (alphaTest) → línea de nacimiento y puntas deshilachadas.
 *  4. Mechones (tubos cónicos aplanados contra el cuero) generados a lo largo del flujo, fusionados en UNA malla
 *     (una sola llamada de dibujo). Coleta: racimo de mechones alrededor de una espina en S con vaivén secundario.
 *  LOD: densidad del cuero, número de mechones y material (físico anisótropo solo en LOD0).
 */
import * as THREE from 'three';
import type { HeadSculptFn } from './humanGeometry';
import type { HumanHairConfig, HumanLodLevel } from './humanTypes';

export type GroomStyleId = 'elena_high_ponytail' | 'daniel_tousled';

export function isGroomedHairStyle(style: string): style is GroomStyleId {
  return style === 'elena_high_ponytail' || style === 'daniel_tousled';
}

interface GroomSpec {
  pole: [number, number, number];
  /** Línea de nacimiento: (|azimut| desde el frente, uy) — azimut = atan2(x, z). */
  edge: readonly (readonly [number, number])[];
  thickTop: number;
  thickSide: number;
  thickBack: number;
  poleMound: number;
  thickNoise: number;
  clumps: readonly [number, number, number];
  clumpLen: readonly [number, number];
  clumpW: readonly [number, number];
  clumpD: readonly [number, number];
  /** true: los mechones van hacia el polo (pelo recogido); false: salen del polo (remolino). */
  flowToPole: boolean;
  tipLift: number;
  drift: number;
  embed: number;
}

const SPECS: Record<GroomStyleId, GroomSpec> = {
  elena_high_ponytail: {
    pole: [0, 0.66, -0.75],
    edge: [
      [0, 0.57],
      [0.35, 0.56],
      [0.75, 0.47],
      [1.02, 0.34],
      [1.2, 0.16],
      [1.33, 0.14],
      [1.5, 0.3],
      [1.74, 0.3],
      [1.97, 0.04],
      [2.3, -0.3],
      [2.7, -0.48],
      [Math.PI, -0.52],
    ],
    thickTop: 0.009,
    thickSide: 0.0055,
    thickBack: 0.007,
    poleMound: 0.012,
    thickNoise: 0.05,
    clumps: [120, 60, 14],
    clumpLen: [0.07, 0.17],
    clumpW: [0.008, 0.014],
    clumpD: [0.0028, 0.0045],
    flowToPole: true,
    tipLift: 0,
    drift: 0.05,
    embed: 0.45,
  },
  daniel_tousled: {
    pole: [0.12, 0.8, -0.58],
    edge: [
      [0, 0.55],
      [0.3, 0.54],
      [0.62, 0.49],
      [0.92, 0.4],
      [1.1, 0.16],
      [1.2, -0.1],
      [1.3, -0.12],
      [1.4, 0.08],
      [1.52, 0.3],
      [1.76, 0.3],
      [2.0, 0.0],
      [2.3, -0.34],
      [2.7, -0.5],
      [Math.PI, -0.56],
    ],
    thickTop: 0.019,
    thickSide: 0.0075,
    thickBack: 0.011,
    poleMound: 0,
    thickNoise: 0.18,
    clumps: [130, 68, 16],
    clumpLen: [0.04, 0.085],
    clumpW: [0.011, 0.018],
    clumpD: [0.0045, 0.008],
    flowToPole: false,
    tipLift: 0.011,
    drift: 0.35,
    embed: 0.35,
  },
};

const smooth01 = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Textura de hebras: v = dirección de crecimiento; el último 12 % es transparente salvo hebras de largo variable. */
export function createHairStrandTexture(color: string, highlight: string, seed = 3): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rnd = makeRng(seed * 7919 + 17);
  const base = new THREE.Color(color);
  const hi = new THREE.Color(highlight || color);
  const css = (c: THREE.Color, a = 1) =>
    `rgba(${Math.round(Math.min(1, c.r) * 255)},${Math.round(Math.min(1, c.g) * 255)},${Math.round(Math.min(1, c.b) * 255)},${a})`;
  ctx.clearRect(0, 0, W, H);
  const solidEnd = H * 0.86;
  ctx.fillStyle = css(base.clone().lerp(hi, 0.45).multiplyScalar(1.08));
  ctx.fillRect(0, 0, W, solidEnd);
  ctx.lineCap = 'round';
  for (let n = 0; n < 1700; n++) {
    const x = rnd() * W;
    const y0 = rnd() * H * 0.7;
    const y1 = solidEnd * 0.9 + rnd() * (H - solidEnd * 0.9);
    const k = rnd();
    const c = k < 0.3 ? base.clone().multiplyScalar(0.78 + rnd() * 0.17) : base.clone().lerp(hi, 0.2 + rnd() * 0.8).multiplyScalar(1 + rnd() * 0.18);
    ctx.strokeStyle = css(c, 0.75 + rnd() * 0.25);
    ctx.lineWidth = 1 + rnd() * 2.2;
    const wob = (rnd() - 0.5) * 10;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + wob, (y0 + y1) * 0.5, x + wob * 0.4, y1);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

export interface GroomedHairResult {
  group: THREE.Group;
  secondaryPivots: {
    pivot: THREE.Group;
    baseRotX: number;
    baseRotZ: number;
    weight: number;
    phase: number;
  }[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  geometries: THREE.BufferGeometry[];
  /** Para pruebas: grosor del cuero en una dirección y si está dentro de la línea de nacimiento. */
  debug: { scalpThickness: (d: THREE.Vector3) => number; inside: (d: THREE.Vector3) => boolean; triangles: number };
}

export function buildGroomedHair(params: {
  hair: HumanHairConfig;
  style: GroomStyleId;
  headW: number;
  headH: number;
  headD: number;
  sculpt: HeadSculptFn;
  lod: HumanLodLevel;
  castShadow: boolean;
}): GroomedHairResult {
  const { hair, style, headW, headH, headD, sculpt, lod, castShadow } = params;
  const spec = SPECS[style];
  const rx = headW * 0.5;
  const ry = headH * 0.5;
  const rz = headD * 0.5;
  const rAvg = (rx + ry + rz) / 3;
  const group = new THREE.Group();
  group.name = 'GroomedHair';
  group.userData.humanRegion = 'hair';
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  // ── Materiales ──
  const tex = createHairStrandTexture(hair.color, hair.highlightColor || hair.color, style === 'daniel_tousled' ? 5 : 9);
  if (tex) textures.push(tex);
  const matParams = {
    color: tex ? '#ffffff' : hair.color,
    ...(tex ? { map: tex, alphaTest: 0.5 } : {}),
    roughness: Math.min(0.72, Math.max(0.52, hair.roughness + 0.06)),
    metalness: 0,
    side: THREE.DoubleSide,
  };
  const hairMat: THREE.MeshStandardMaterial =
    lod === 0
      ? new THREE.MeshPhysicalMaterial({
          ...matParams,
          anisotropy: 0.5,
          anisotropyRotation: Math.PI / 2,
          // Brillo cálido del color del pelo (antes gris/blanco → se veía canoso/negro).
          specularIntensity: 0.55,
          specularColor: new THREE.Color(hair.highlightColor || hair.color).lerp(new THREE.Color('#ffffff'), 0.35),
        })
      : new THREE.MeshStandardMaterial(matParams);
  materials.push(hairMat);

  // ── Campo: línea de nacimiento, grosor y marco polar ──
  const edgeUy = (phiAbs: number): number => {
    const e = spec.edge;
    if (phiAbs <= e[0]![0]) return e[0]![1];
    for (let i = 1; i < e.length; i++) {
      const [p1, v1] = e[i]!;
      const [p0, v0] = e[i - 1]!;
      if (phiAbs <= p1) {
        const t = (phiAbs - p0) / (p1 - p0);
        return v0 + (v1 - v0) * t * t * (3 - 2 * t);
      }
    }
    return e[e.length - 1]![1];
  };
  const phiOf = (d: THREE.Vector3) => Math.atan2(d.x, d.z);
  const inside = (d: THREE.Vector3) => d.y > edgeUy(Math.abs(phiOf(d)));
  const pole = new THREE.Vector3(...spec.pole).normalize();
  const ref = Math.abs(pole.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const axA = ref.clone().sub(pole.clone().multiplyScalar(pole.dot(ref))).normalize();
  const axB = new THREE.Vector3().crossVectors(pole, axA).normalize();
  const dirAt = (th: number, al: number, out = new THREE.Vector3()) =>
    out
      .copy(pole)
      .multiplyScalar(Math.cos(th))
      .addScaledVector(axA, Math.sin(th) * Math.cos(al))
      .addScaledVector(axB, Math.sin(th) * Math.sin(al));
  const noise = (d: THREE.Vector3) =>
    Math.sin(d.x * 17.3 + d.y * 5.1) * Math.cos(d.z * 13.7 - d.x * 3.3) * 0.5 + Math.sin(d.y * 23.1 + d.z * 9.7) * 0.5;
  const volTop = hair.topVolume ?? 1;
  const volSide = hair.sideVolume ?? 1;
  const scalpThickness = (d: THREE.Vector3): number => {
    const phiA = Math.abs(phiOf(d));
    const edgeD = d.y - edgeUy(phiA);
    const taper = smooth01(0, 0.14, edgeD);
    const wTop = smooth01(0.3, 0.8, d.y);
    const wBack = smooth01(1.9, 2.6, phiA) * (1 - wTop);
    let base = spec.thickSide * volSide * (1 - wTop - wBack) + spec.thickTop * volTop * wTop + spec.thickBack * wBack;
    if (spec.poleMound > 0) {
      const ang = Math.acos(Math.max(-1, Math.min(1, d.dot(pole))));
      base += spec.poleMound * Math.exp(-((ang / 0.38) ** 2));
    }
    base *= 1 + spec.thickNoise * noise(d);
    return -0.0008 + (base + 0.0008) * taper;
  };
  const skinAt = (d: THREE.Vector3, outP: THREE.Vector3, outN: THREE.Vector3) => {
    const [x, y, z] = sculpt(d.x, d.y, d.z);
    outP.set(x, y, z);
    outN.set(x / (rx * rx), y / (ry * ry), z / (rz * rz)).normalize();
  };
  const edgeTheta = (al: number): number => {
    const d = new THREE.Vector3();
    let th = 0.02;
    while (th < Math.PI - 0.02 && inside(dirAt(th, al, d))) th += 0.03;
    let lo = Math.max(0, th - 0.03);
    let hi = th;
    for (let it = 0; it < 14; it++) {
      const mid = (lo + hi) * 0.5;
      if (inside(dirAt(mid, al, d))) lo = mid;
      else hi = mid;
    }
    return lo;
  };

  // ── 1. Cuero cabelludo ──
  const NC = lod === 0 ? 72 : lod === 1 ? 44 : 26;
  const NR = lod === 0 ? 30 : lod === 1 ? 18 : 10;
  const uRepeat = lod === 0 ? 9 : 7;
  const thetaEdge: number[] = [];
  for (let j = 0; j <= NC; j++) thetaEdge.push(edgeTheta(((j % NC) / NC) * Math.PI * 2));
  const sPos: number[] = [];
  const sUv: number[] = [];
  const sIdx: number[] = [];
  const dTmp = new THREE.Vector3();
  const pTmp = new THREE.Vector3();
  const nTmp = new THREE.Vector3();
  for (let i = 0; i <= NR; i++) {
    const t = i / NR;
    for (let j = 0; j <= NC; j++) {
      const al = (j / NC) * Math.PI * 2;
      dirAt(Math.max(1e-4, t * thetaEdge[j]!), al, dTmp);
      skinAt(dTmp, pTmp, nTmp);
      const h = i === NR ? -0.0012 : scalpThickness(dTmp);
      sPos.push(pTmp.x + nTmp.x * h, pTmp.y + nTmp.y * h, pTmp.z + nTmp.z * h);
      sUv.push((j / NC) * uRepeat, 0.04 + t * 0.95);
    }
  }
  const row = NC + 1;
  for (let i = 0; i < NR; i++) {
    for (let j = 0; j < NC; j++) {
      const a = i * row + j;
      const b = a + row;
      const c = a + 1;
      const d = b + 1;
      sIdx.push(a, c, b, c, d, b);
    }
  }
  const scalpGeo = new THREE.BufferGeometry();
  scalpGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  scalpGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  scalpGeo.setIndex(sIdx);
  // Orientación hacia fuera: si el primer triángulo útil apunta hacia dentro, invertir.
  {
    const pa = new THREE.Vector3();
    const pb = new THREE.Vector3();
    const pc = new THREE.Vector3();
    const i0 = Math.floor(NR / 2) * NC + Math.floor(NC / 4);
    const tri = [sIdx[i0 * 6]!, sIdx[i0 * 6 + 1]!, sIdx[i0 * 6 + 2]!];
    pa.fromArray(sPos, tri[0]! * 3);
    pb.fromArray(sPos, tri[1]! * 3);
    pc.fromArray(sPos, tri[2]! * 3);
    const nrm = new THREE.Vector3().crossVectors(pb.clone().sub(pa), pc.clone().sub(pa));
    if (nrm.dot(pa) < 0) {
      for (let k = 0; k < sIdx.length; k += 3) {
        const tmp = sIdx[k + 1]!;
        sIdx[k + 1] = sIdx[k + 2]!;
        sIdx[k + 2] = tmp;
      }
      scalpGeo.setIndex(sIdx);
    }
  }
  scalpGeo.computeVertexNormals();
  {
    // Normales continuas en la costura (j=0 ↔ j=NC) y en el polo (fila 0).
    const nAttr = scalpGeo.attributes.normal as THREE.BufferAttribute;
    const acc = new THREE.Vector3();
    for (let i = 0; i <= NR; i++) {
      const a = i * row;
      const b = a + NC;
      acc.set(nAttr.getX(a) + nAttr.getX(b), nAttr.getY(a) + nAttr.getY(b), nAttr.getZ(a) + nAttr.getZ(b)).normalize();
      nAttr.setXYZ(a, acc.x, acc.y, acc.z);
      nAttr.setXYZ(b, acc.x, acc.y, acc.z);
    }
    acc.set(0, 0, 0);
    for (let j = 0; j <= NC; j++) acc.add(new THREE.Vector3(nAttr.getX(j), nAttr.getY(j), nAttr.getZ(j)));
    acc.normalize();
    for (let j = 0; j <= NC; j++) nAttr.setXYZ(j, acc.x, acc.y, acc.z);
    nAttr.needsUpdate = true;
  }
  geometries.push(scalpGeo);
  const scalp = new THREE.Mesh(scalpGeo, hairMat);
  scalp.name = 'HairScalp';
  scalp.castShadow = castShadow;
  scalp.receiveShadow = true;
  scalp.userData.humanRegion = 'hair';
  group.add(scalp);

  // ── 2. Mechones fusionados ──
  const K = lod === 0 ? 6 : 4;
  interface TubeBuf {
    pos: number[];
    uv: number[];
    idx: number[];
  }
  const clumpBuf: TubeBuf = { pos: [], uv: [], idx: [] };
  const cPos = clumpBuf.pos;
  const cUv = clumpBuf.uv;
  const cIdx = clumpBuf.idx;
  const addTube = (
    buf: TubeBuf,
    pts: THREE.Vector3[],
    nrms: THREE.Vector3[],
    widths: number[],
    depths: number[]
  ) => {
    const n = pts.length;
    if (n < 2) return;
    const base = buf.pos.length / 3;
    const T = new THREE.Vector3();
    const S = new THREE.Vector3();
    const Np = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      T.subVectors(pts[Math.min(n - 1, i + 1)]!, pts[Math.max(0, i - 1)]!).normalize();
      S.crossVectors(T, nrms[i]!).normalize();
      if (!Number.isFinite(S.x) || S.lengthSq() < 0.5) S.set(1, 0, 0);
      Np.crossVectors(S, T).normalize();
      for (let k = 0; k <= K; k++) {
        const a = (k / K) * Math.PI * 2;
        const ox = Math.cos(a) * widths[i]!;
        const oy = Math.sin(a) * depths[i]!;
        const p = pts[i]!;
        buf.pos.push(p.x + S.x * ox + Np.x * oy, p.y + S.y * ox + Np.y * oy, p.z + S.z * ox + Np.z * oy);
        buf.uv.push(k / K, 0.02 + (i / (n - 1)) * 0.97);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < K; k++) {
        const a = base + i * (K + 1) + k;
        const b = a + K + 1;
        buf.idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  };

  const rnd = makeRng(style === 'daniel_tousled' ? 4242 : 1717);
  const count = spec.clumps[lod];
  const steps = lod === 0 ? 9 : 6;
  const d = new THREE.Vector3();
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  for (let c = 0; c < count; c++) {
    const al0 = rnd() * Math.PI * 2;
    const thE = edgeTheta(al0);
    // Zona de nacimiento: arriba los mechones son largos y se levantan (despeinado); a los lados y en la nuca
    // son cortos y se pegan a la cabeza (antes todos se abrían por igual → «trapeador»).
    const d0 = dirAt(spec.flowToPole ? thE * 0.8 : thE * 0.45, al0, new THREE.Vector3());
    const wTopStart = smooth01(0.15, 0.7, d0.y);
    const L = lerp(spec.clumpLen[0], spec.clumpLen[1], rnd()) * (spec.flowToPole ? 1 : lerp(0.5, 1, wTopStart));
    const W0 = lerp(spec.clumpW[0], spec.clumpW[1], rnd());
    const D0 = lerp(spec.clumpD[0], spec.clumpD[1], rnd());
    // Elena: nacen cerca de la línea y suben al polo. Daniel: nacen en todo el cuero y salen del remolino.
    let th = spec.flowToPole ? thE * lerp(0.55, 0.97, Math.sqrt(rnd())) : thE * lerp(0.05, 0.9, rnd());
    let al = al0;
    const dir = spec.flowToPole ? -1 : 1;
    const swirl = (rnd() - 0.5) * spec.drift;
    // Daniel: los mechones del frente se levantan y se abren hacia atrás/arriba en la punta (despeinado),
    // en lugar de caer sobre la frente como fleco.
    const frontness = spec.flowToPole ? 0 : smooth01(1.0, 0.2, Math.abs(Math.atan2(d0.x, d0.z))) * smooth01(0.2, 0.55, d0.y);
    const lift = spec.tipLift * (0.4 + rnd() * 0.9) * (spec.flowToPole ? 1 : wTopStart * wTopStart) * (1 + 1.6 * frontness);
    const pts: THREE.Vector3[] = [];
    const nrms: THREE.Vector3[] = [];
    const ws: number[] = [];
    const ds: number[] = [];
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      dirAt(Math.max(0.03, th), al, d);
      const p = new THREE.Vector3();
      const n = new THREE.Vector3();
      skinAt(d, p, n);
      const beyond = !inside(d);
      const h = beyond ? 0.003 : Math.max(0.0015, scalpThickness(d));
      const off = h + D0 * (1 - spec.embed) + lift * f * f;
      p.addScaledVector(n, off);
      pts.push(p);
      nrms.push(n);
      const prof = Math.sin(Math.PI * Math.min(1, 0.18 + f * 0.82));
      ws.push(W0 * (0.35 + 0.65 * prof) * (1 - 0.96 * f * f));
      ds.push(D0 * (0.5 + 0.5 * prof) * (1 - 0.9 * f * f));
      th += (dir * (L / steps)) / rAvg;
      al += swirl / steps;
      if (spec.flowToPole && th < 0.1) break;
      // Daniel: no más de 2 cm sobre la frente/orejas (fleco), luego se corta.
      if (!spec.flowToPole && beyond && s > 1 && th > thE + 0.006 / rAvg) break;
    }
    addTube(clumpBuf, pts, nrms, ws, ds);
  }

  // Elena: dos mechones sueltos que enmarcan la cara (identidad del personaje), por lado.
  if (style === 'elena_high_ponytail' && lod < 2) {
    for (const sx of [-1, 1]) {
      for (const k of [0, 1]) {
        const pts: THREE.Vector3[] = [];
        const nrms: THREE.Vector3[] = [];
        const ws: number[] = [];
        const ds: number[] = [];
        const phi0 = sx * (0.92 + k * 0.1);
        const n0 = 10;
        for (let s = 0; s <= n0; s++) {
          const f = s / n0;
          const uy = lerp(edgeUy(Math.abs(phi0)) + 0.03, -0.42 - k * 0.08, f);
          const ph = phi0 + sx * (0.12 * f + 0.05 * Math.sin(f * Math.PI * 1.5));
          const rr = Math.sqrt(Math.max(0.02, 1 - uy * uy));
          d.set(Math.sin(ph) * rr, uy, Math.cos(ph) * rr).normalize();
          const p = new THREE.Vector3();
          const n = new THREE.Vector3();
          skinAt(d, p, n);
          p.addScaledVector(n, 0.004 + 0.012 * f + 0.002 * k);
          pts.push(p);
          nrms.push(n);
          ws.push(0.007 * (1 - 0.8 * f * f) * (k ? 0.8 : 1));
          ds.push(0.0028 * (1 - 0.7 * f));
        }
        addTube(clumpBuf, pts, nrms, ws, ds);
      }
    }
  }

  if (cPos.length > 0) {
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    cg.setIndex(cIdx);
    cg.computeVertexNormals();
    geometries.push(cg);
    const clumps = new THREE.Mesh(cg, hairMat);
    clumps.name = 'HairClumps';
    clumps.castShadow = castShadow;
    clumps.receiveShadow = true;
    clumps.userData.humanRegion = 'hair';
    group.add(clumps);
  }

  const secondaryPivots: GroomedHairResult['secondaryPivots'] = [];

  // ── 3. Coleta alta (Elena) ──
  if (style === 'elena_high_ponytail') {
    const baseP = new THREE.Vector3();
    const baseN = new THREE.Vector3();
    skinAt(pole, baseP, baseN);
    baseP.addScaledVector(baseN, scalpThickness(pole) + 0.004);
    const pivot = new THREE.Group();
    pivot.name = 'Ponytail_DynamicPivot';
    pivot.position.copy(baseP);
    group.add(pivot);

    const len = 0.3 * (hair.length ?? 1);
    const back = new THREE.Vector3(0, 0, -1);
    const up = new THREE.Vector3(0, 1, 0);
    // Espina en S: sube y sale hacia atrás desde la liga, luego cae por la nuca.
    const spinePts = [
      new THREE.Vector3(0, 0, 0),
      baseN.clone().multiplyScalar(0.016).addScaledVector(back, 0.016),
      new THREE.Vector3().addScaledVector(back, 0.05).addScaledVector(up, -0.028),
      new THREE.Vector3().addScaledVector(back, 0.068).addScaledVector(up, -len * 0.33),
      new THREE.Vector3().addScaledVector(back, 0.058).addScaledVector(up, -len * 0.66),
      new THREE.Vector3(0.006, 0, 0).addScaledVector(back, 0.064).addScaledVector(up, -len),
    ];
    const spine = new THREE.CatmullRomCurve3(spinePts);
    const SN = lod === 0 ? 16 : lod === 1 ? 11 : 7;
    const frames = spine.computeFrenetFrames(SN, false);
    const M = lod === 0 ? 46 : lod === 1 ? 24 : 9;
    const radiusAt = (f: number) => 0.008 + 0.042 * smooth01(0, 0.22, f) * (1 - 0.55 * f);
    const wave = 0.06 + (hair.wave ?? 0.5) * 0.1;
    const ponyBuf: TubeBuf = { pos: [], uv: [], idx: [] };
    for (let m = 0; m < M; m++) {
      const psi = (m / M) * Math.PI * 2 + rnd() * 0.4;
      const rho = 0.35 + 0.65 * Math.sqrt(rnd());
      const lf = 0.72 + rnd() * 0.28;
      const ph = rnd() * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const nrms: THREE.Vector3[] = [];
      const ws: number[] = [];
      const ds: number[] = [];
      const nS = Math.max(4, Math.round(SN * lf));
      for (let s = 0; s <= nS; s++) {
        const f = (s / nS) * lf;
        const idxF = Math.min(SN, Math.round(f * SN));
        const c0 = spine.getPointAt(f);
        const nn = frames.normals[idxF]!;
        const bb = frames.binormals[idxF]!;
        const r = radiusAt(f) * rho;
        const w = Math.sin(f * Math.PI * 2.4 + ph) * wave * 0.22 * f;
        const ox = Math.cos(psi) * r + w;
        const oy = Math.sin(psi) * r;
        const p = c0.clone().addScaledVector(nn, ox).addScaledVector(bb, oy);
        const radial = nn.clone().multiplyScalar(Math.cos(psi)).addScaledVector(bb, Math.sin(psi)).normalize();
        pts.push(p);
        nrms.push(radial);
        const tip = s / nS;
        ws.push(0.016 * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, 0.25 + tip))) * (1 - 0.95 * tip * tip));
        ds.push(0.0058 * (1 - 0.85 * tip * tip));
      }
      addTube(ponyBuf, pts, nrms, ws, ds);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(ponyBuf.pos, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(ponyBuf.uv, 2));
    pg.setIndex(ponyBuf.idx);
    pg.computeVertexNormals();
    geometries.push(pg);
    const pony = new THREE.Mesh(pg, hairMat);
    pony.name = 'HairPonytail';
    pony.castShadow = castShadow;
    pony.receiveShadow = true;
    pony.userData.humanRegion = 'hair';
    pivot.add(pony);

    // Liga (scrunchie) fruncida y morada, perpendicular a la salida de la coleta.
    const tieMat = new THREE.MeshStandardMaterial({ color: hair.tieColor || '#9352bf', roughness: 0.78, metalness: 0 });
    materials.push(tieMat);
    const tg = new THREE.TorusGeometry(0.0135, 0.0068, lod === 0 ? 10 : 6, lod === 0 ? 28 : 16);
    {
      const tp = tg.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < tp.count; k++) {
        const x = tp.getX(k);
        const y = tp.getY(k);
        const ang = Math.atan2(y, x);
        const bump = 1 + 0.12 * Math.sin(ang * 11);
        tp.setXYZ(k, x * bump, y * bump, tp.getZ(k) * (1 + 0.25 * Math.sin(ang * 11)));
      }
      tg.computeVertexNormals();
    }
    geometries.push(tg);
    const tie = new THREE.Mesh(tg, tieMat);
    tie.name = 'HairTie';
    const tan0 = spine.getTangentAt(0.04);
    tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan0);
    tie.position.copy(spine.getPointAt(0.03));
    tie.castShadow = castShadow;
    tie.userData.humanRegion = 'hair';
    pivot.add(tie);

    secondaryPivots.push({ pivot, baseRotX: 0, baseRotZ: 0, weight: 0.9, phase: 0.6 });
  }

  let triangles = 0;
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry.index) triangles += m.geometry.index.count / 3;
  });

  return {
    group,
    secondaryPivots,
    materials,
    textures,
    geometries,
    debug: { scalpThickness, inside, triangles },
  };
}
