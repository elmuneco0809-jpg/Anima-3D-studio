/**
 * HUMAN PRESENCE 2.2 → 2.3 — Peinados semirrealistas «groomed»: biblioteca COMPLETA de la fábrica de humanos.
 *
 * Arquitectura (sustituye al casquete-esfera + mechones de picos colocados a mano, que se veía como casco):
 *  1. Cuero cabelludo: se construye SOBRE la cabeza esculpida real (`HeadSculptFn`), con grosor por zona y una
 *     línea de nacimiento por peinado (frente, sienes, patillas, sobre la oreja, nuca) que adelgaza a 0 → el pelo
 *     «nace» de la piel, sin casco flotando.
 *  2. Parametrización polar con el POLO en el origen del flujo (la base de la coleta, el remolino de la coronilla):
 *     los meridianos son las líneas de crecimiento, así la textura de hebras y los mechones siguen la dirección real.
 *  3. Textura de hebras (canvas) con borde final irregular (alphaTest) → línea de nacimiento y puntas deshilachadas.
 *  4. Mechones (tubos cónicos aplanados contra el cuero) fusionados en UNA malla por componente.
 *  HP2.3 — componentes nuevos, combinables por estilo:
 *  5. Melena (`hang`): mechones que nacen en la raya/coronilla, recorren el cuero, salen por la línea de nacimiento y
 *     CAEN por gravedad con una envolvente del cuello y los hombros (delante o detrás), con ondas, rizos y capas.
 *  6. Fleco (`fringe`) recto o de lado. 7. Rizos sobre los mechones del cuero. 8. Colas: coleta (alta/baja, una o dos),
 *     chongo (moño enrollado), trenza (una o dos) con lóbulos entrelazados y liga.
 *  LOD: densidad del cuero, número de mechones y material (físico anisótropo solo en LOD0).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HeadSculptFn } from './humanGeometry';
import type { HumanHairConfig, HumanHairStyleId, HumanLodLevel } from './humanTypes';

export type GroomStyleId = Exclude<HumanHairStyleId, 'calvo'>;

type V3 = readonly [number, number, number];
type Edge = readonly (readonly [number, number])[];

interface FringeSpec {
  /** Altura (uy) que alcanza la punta sobre la frente (ceja ≈ 0.18). */
  reachUy: number;
  /** Desvío lateral de la punta (rad de azimut; 0 = recto). */
  sweep: number;
  /** Mitad del ancho angular del fleco (rad de azimut). */
  spanPhi: number;
  count: readonly [number, number, number];
}

interface HangSpec {
  /** Largo bajo la línea de la oreja, en alturas de cabeza (0.5 = media melena, 1 = hombros, 1.7 = media espalda). */
  len: number;
  /** Azimut de la raya (0 = al centro; >0 a la izquierda del personaje). */
  part: number;
  wave: number;
  curl: number;
  /** Apertura hacia fuera al caer (m por m de caída). */
  flare: number;
  /** Variación de largo entre mechones (0 = corte recto, 0.5 = capas). */
  layered: number;
  /** Azimut mínimo al que se apartan los mechones delanteros (despeja la cara). */
  frontSweep: number;
  count: readonly [number, number, number];
}

interface TailSpec {
  kind: 'ponytail' | 'bun' | 'braid';
  /** Una o dos (coletas / trenzas a los lados). */
  twin?: boolean;
  /** Dirección (unitaria) del anclaje en la cabeza; con twin, la del lado izquierdo (x>0). */
  anchor: V3;
  /** Largo en alturas de cabeza. */
  len: number;
  /** Radio en alturas de cabeza. */
  radius: number;
  /** Coleta: la espina sube antes de caer (alta) o cae directa (baja). */
  high?: boolean;
}

interface GroomSpec {
  pole: V3;
  /** Línea de nacimiento: (|azimut| desde el frente, uy) — azimut = atan2(x, z). */
  edge: Edge;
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
  seed?: number;
  texSeed?: number;
  /** Máximo que un mechón del cuero sobresale de la línea de nacimiento (m). */
  overhang?: number;
  /** Rizo de los mechones del cuero 0..1. */
  curl?: number;
  /** Mechones sueltos que enmarcan la cara (identidad de Elena). */
  frameLocks?: boolean;
  fringe?: FringeSpec;
  hang?: HangSpec;
  tail?: TailSpec;
}

// ── Líneas de nacimiento compartidas ─────────────────────────────────────────────────────────────────────────────
const EDGE_F: Edge = [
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
];
const EDGE_M: Edge = [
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
];
const SPECS: Record<GroomStyleId, GroomSpec> = (() => {
  const elena: GroomSpec = {
    pole: [0, 0.66, -0.75],
    edge: EDGE_F,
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
    seed: 1717,
    texSeed: 9,
    frameLocks: true,
    tail: { kind: 'ponytail', anchor: [0, 0.66, -0.75], len: 1.2, radius: 0.2, high: true },
  };
  const daniel: GroomSpec = {
    pole: [0.12, 0.8, -0.58],
    edge: EDGE_M,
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
    seed: 4242,
    texSeed: 5,
  };
  // Corto ordenado: mechones planos que salen de la coronilla y se peinan hacia abajo/atrás.
  const shortNeat = (over: Partial<GroomSpec>): GroomSpec => ({
    ...daniel,
    thickTop: 0.013,
    thickSide: 0.006,
    thickBack: 0.008,
    thickNoise: 0.08,
    clumps: [110, 56, 14],
    clumpLen: [0.045, 0.09],
    clumpW: [0.011, 0.017],
    clumpD: [0.0035, 0.0055],
    tipLift: 0.003,
    drift: 0.12,
    embed: 0.55,
    ...over,
  });
  // Recogido: el pelo se peina hacia el polo (cola, chongo o trenza).
  const pulledBack = (pole: V3, over: Partial<GroomSpec>): GroomSpec => ({
    ...elena,
    pole,
    frameLocks: false,
    clumps: [110, 56, 14],
    ...over,
  });
  // Melena: cuero fino + mechones largos que caen.
  const loose = (hang: Partial<HangSpec>, over: Partial<GroomSpec> = {}): GroomSpec => ({
    ...elena,
    pole: [0, 1, 0.05],
    frameLocks: false,
    tail: undefined,
    thickTop: 0.008,
    thickSide: 0.006,
    thickBack: 0.007,
    poleMound: 0,
    clumps: [0, 0, 0],
    seed: 2323,
    texSeed: 7,
    hang: { len: 1.0, part: 0, wave: 0, curl: 0, flare: 0.08, layered: 0.15, frontSweep: 1.05, count: [150, 84, 34], ...hang },
    ...over,
  });
  return {
    elena_high_ponytail: elena,
    daniel_tousled: daniel,
    pedro_classic: shortNeat({ pole: [0.42, 0.88, 0.1], seed: 31, texSeed: 3, drift: 0.05, clumpLen: [0.05, 0.1] }),
    corto_clasico: shortNeat({ pole: [0.08, 0.86, -0.45], seed: 57 }),
    corto_formal: shortNeat({ pole: [0.48, 0.86, 0.05], seed: 73, texSeed: 4, thickNoise: 0.04, drift: 0.04, tipLift: 0.002 }),
    corto_despeinado: { ...daniel, seed: 919, texSeed: 6, pole: [-0.1, 0.84, -0.5] },
    corto_volumen: shortNeat({ pole: [0, 0.6, -0.78], flowToPole: false, thickTop: 0.026, thickNoise: 0.1, tipLift: 0.014, clumpLen: [0.05, 0.11], seed: 88 }),
    corto_militar: shortNeat({ edge: EDGE_M, thickTop: 0.006, thickSide: 0.0022, thickBack: 0.0028, clumps: [60, 30, 0], clumpLen: [0.012, 0.022], clumpW: [0.006, 0.009], clumpD: [0.0015, 0.0025], tipLift: 0.001, seed: 12 }),
    rapado: shortNeat({ edge: EDGE_M, thickTop: 0.0022, thickSide: 0.0016, thickBack: 0.0018, thickNoise: 0.02, clumps: [0, 0, 0], seed: 13 }),
    fleco_corto: shortNeat({ pole: [0, 0.82, -0.55], seed: 91, fringe: { reachUy: 0.3, sweep: 0.12, spanPhi: 0.72, count: [34, 20, 8] } }),
    rizado_corto: shortNeat({ thickTop: 0.02, thickSide: 0.012, thickBack: 0.013, thickNoise: 0.22, clumps: [170, 90, 20], clumpLen: [0.03, 0.055], clumpW: [0.009, 0.013], clumpD: [0.005, 0.008], curl: 1, tipLift: 0.006, drift: 0.5, seed: 404, texSeed: 11 }),
    medio_lacio: loose({ len: 0.55, layered: 0.05, flare: 0.05 }, { seed: 515 }),
    medio_ondulado: loose({ len: 0.85, wave: 0.7, layered: 0.2, flare: 0.1, part: 0.35 }, { seed: 616 }),
    medio_rizado: loose({ len: 0.7, curl: 0.9, layered: 0.25, flare: 0.16, count: [190, 100, 40] }, { thickTop: 0.016, thickNoise: 0.2, seed: 717, texSeed: 11 }),
    medio_despeinado: loose({ len: 0.6, layered: 0.45, flare: 0.14, wave: 0.3, part: 0.4 }, { seed: 818, thickTop: 0.012, thickNoise: 0.16 }),
    medio_lateral: loose({ len: 0.7, part: 0.55, layered: 0.2, frontSweep: 1.15 }, { seed: 919 }),
    medio_juvenil: loose({ len: 0.75, layered: 0.35, wave: 0.2 }, { seed: 1020, fringe: { reachUy: 0.26, sweep: 0.25, spanPhi: 0.7, count: [30, 18, 8] } }),
    largo_lacio: loose({ len: 1.65, layered: 0.08 }, { seed: 1121 }),
    largo_ondulado: loose({ len: 1.6, wave: 0.85, layered: 0.18, flare: 0.1, part: 0.3 }, { seed: 1222 }),
    elena_long_wavy: loose({ len: 1.55, wave: 0.7, layered: 0.15, part: 0.25 }, { seed: 1323 }),
    largo_rizado: loose({ len: 1.35, curl: 1, layered: 0.25, flare: 0.18, count: [210, 110, 44] }, { thickTop: 0.016, thickNoise: 0.2, seed: 1424, texSeed: 11 }),
    fleco_largo: loose({ len: 1.5, layered: 0.1 }, { seed: 1525, fringe: { reachUy: 0.22, sweep: 0, spanPhi: 0.78, count: [40, 24, 10] } }),
    afro: shortNeat({ edge: EDGE_M, thickTop: 0.052, thickSide: 0.044, thickBack: 0.046, thickNoise: 0.1, clumps: [220, 110, 24], clumpLen: [0.02, 0.035], clumpW: [0.012, 0.018], clumpD: [0.007, 0.011], curl: 1, tipLift: 0.004, drift: 0.8, overhang: 0.004, seed: 2626, texSeed: 11 }),
    cola_alta: pulledBack([0, 0.7, -0.71], { seed: 2727, tail: { kind: 'ponytail', anchor: [0, 0.7, -0.71], len: 1.25, radius: 0.2, high: true } }),
    coleta_baja: pulledBack([0, -0.2, -0.98], { seed: 2828, tail: { kind: 'ponytail', anchor: [0, -0.2, -0.98], len: 1.3, radius: 0.19 } }),
    chongo: pulledBack([0, 0.8, -0.6], { seed: 2929, tail: { kind: 'bun', anchor: [0, 0.8, -0.6], len: 0, radius: 0.2 } }),
    recogido: pulledBack([0, -0.05, -1], { seed: 3030, tail: { kind: 'bun', anchor: [0, -0.05, -1], len: 0, radius: 0.18 } }),
    trenza: pulledBack([0, -0.25, -0.97], { seed: 3131, tail: { kind: 'braid', anchor: [0, -0.25, -0.97], len: 1.5, radius: 0.11 } }),
    doble_trenza: pulledBack([0, 1, 0], { seed: 3232, tail: { kind: 'braid', twin: true, anchor: [0.86, -0.28, -0.42], len: 1.2, radius: 0.095 } }),
    coletas: pulledBack([0, 1, 0], { seed: 3333, tail: { kind: 'ponytail', twin: true, anchor: [0.8, 0.2, -0.56], len: 0.95, radius: 0.15 } }),
  };
})();

export function isGroomedHairStyle(style: string): style is GroomStyleId {
  return Object.prototype.hasOwnProperty.call(SPECS, style);
}

/** HP2.3: catálogo (para pruebas/QA): todos los peinados que construye la biblioteca. */
export const GROOMED_HAIR_STYLES: readonly GroomStyleId[] = Object.keys(SPECS) as GroomStyleId[];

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
  debug: {
    scalpThickness: (d: THREE.Vector3) => number;
    inside: (d: THREE.Vector3) => boolean;
    triangles: number;
    /** HP2.3: componentes construidos (para pruebas y QA). */
    components: string[];
    /** HP2.3: punto más bajo del pelo (m, espacio de la cabeza). */
    minY: number;
  };
}

/**
 * HP2.3: referencia del cuerpo vista desde la cabeza (m, espacio local de la cabeza) para que la melena y las trenzas
 * caigan sobre los hombros/la espalda en vez de atravesarlos.
 */
export interface HairBodyReference {
  /** Altura de la cara superior del hombro junto al cuello. */
  shoulderTopY: number;
  shoulderHalfW: number;
  /** Eje del cuello (z). */
  neckZ: number;
  neckR: number;
  /** Frente del pecho y espalda (z). */
  chestFrontZ: number;
  backZ: number;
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
  body?: HairBodyReference;
}): GroomedHairResult {
  const { hair, style, headW, headH, headD, sculpt, lod, castShadow } = params;
  const spec = SPECS[style];
  const rx = headW * 0.5;
  const ry = headH * 0.5;
  const rz = headD * 0.5;
  const rAvg = (rx + ry + rz) / 3;
  /** Escala respecto a la cabeza adulta de referencia (Elena/Daniel ≈ 0.25 m): niños = mechones proporcionales. */
  const hs = headH / 0.25;
  const group = new THREE.Group();
  group.name = 'GroomedHair';
  group.userData.humanRegion = 'hair';
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const components: string[] = [];
  const body: HairBodyReference = params.body ?? {
    shoulderTopY: -headH * 1.05,
    shoulderHalfW: headH * 0.8,
    neckZ: -headD * 0.07,
    neckR: headW * 0.3,
    chestFrontZ: headD * 0.35,
    backZ: -headD * 0.5,
  };

  // ── Materiales ──
  const tex = createHairStrandTexture(hair.color, hair.highlightColor || hair.color, spec.texSeed ?? 9);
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
  /** Dirección unitaria desde (azimut, uy). */
  const dirPhi = (phi: number, uy: number, out = new THREE.Vector3()) => {
    const r = Math.sqrt(Math.max(0.0004, 1 - uy * uy));
    return out.set(Math.sin(phi) * r, uy, Math.cos(phi) * r).normalize();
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
  components.push('scalp');

  // ── Tubos de mechón (compartido por todos los componentes) ──
  const K = lod === 0 ? 6 : lod === 1 ? 4 : 3;
  interface TubeBuf {
    pos: number[];
    uv: number[];
    idx: number[];
  }
  const newBuf = (): TubeBuf => ({ pos: [], uv: [], idx: [] });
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
  /** Rizo: hélice alrededor de la línea del mechón (radio r, paso en m). */
  const applyCurl = (pts: THREE.Vector3[], nrms: THREE.Vector3[], r: number, pitch: number, phase: number) => {
    const n = pts.length;
    if (n < 3 || r <= 0) return;
    const T = new THREE.Vector3();
    const S = new THREE.Vector3();
    const B = new THREE.Vector3();
    const out: THREE.Vector3[] = [];
    let len = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) len += pts[i]!.distanceTo(pts[i - 1]!);
      T.subVectors(pts[Math.min(n - 1, i + 1)]!, pts[Math.max(0, i - 1)]!).normalize();
      S.crossVectors(T, nrms[i]!).normalize();
      if (S.lengthSq() < 0.5) S.set(1, 0, 0);
      B.crossVectors(S, T).normalize();
      const a = (len / pitch) * Math.PI * 2 + phase;
      const ramp = smooth01(0, 0.25, i / (n - 1));
      out.push(pts[i]!.clone().addScaledVector(S, Math.cos(a) * r * ramp).addScaledVector(B, Math.sin(a) * r * ramp * 0.7));
    }
    for (let i = 0; i < n; i++) pts[i]!.copy(out[i]!);
  };
  const flush = (buf: TubeBuf, name: string, parent: THREE.Object3D = group): THREE.Mesh | null => {
    if (buf.pos.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    g.setIndex(buf.idx);
    g.computeVertexNormals();
    geometries.push(g);
    const m = new THREE.Mesh(g, hairMat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.userData.humanRegion = 'hair';
    parent.add(m);
    return m;
  };

  // ── 2. Mechones del cuero (flujo desde o hacia el polo) ──
  const rnd = makeRng(spec.seed ?? 1717);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const clumpBuf = newBuf();
  const twinTargets =
    spec.tail?.twin === true
      ? [new THREE.Vector3(...spec.tail.anchor).normalize(), new THREE.Vector3(-spec.tail.anchor[0], spec.tail.anchor[1], spec.tail.anchor[2]).normalize()]
      : null;
  {
    const count = spec.clumps[lod];
    const steps = lod === 0 ? 9 : 6;
    const d = new THREE.Vector3();
    const overhang = spec.overhang ?? 0.006;
    for (let c = 0; c < count; c++) {
      const al0 = rnd() * Math.PI * 2;
      const thE = edgeTheta(al0);
      // Zona de nacimiento: arriba los mechones son largos y se levantan (despeinado); a los lados y en la nuca
      // son cortos y se pegan a la cabeza (antes todos se abrían por igual → «trapeador»).
      const d0 = dirAt(spec.flowToPole ? thE * 0.8 : thE * 0.45, al0, new THREE.Vector3());
      const wTopStart = smooth01(0.15, 0.7, d0.y);
      const L = lerp(spec.clumpLen[0], spec.clumpLen[1], rnd()) * (spec.flowToPole ? 1 : lerp(0.5, 1, wTopStart)) * hs;
      const W0 = lerp(spec.clumpW[0], spec.clumpW[1], rnd()) * hs;
      const D0 = lerp(spec.clumpD[0], spec.clumpD[1], rnd()) * hs;
      // Elena: nacen cerca de la línea y suben al polo. Daniel: nacen en todo el cuero y salen del remolino.
      let th = spec.flowToPole ? thE * lerp(0.55, 0.97, Math.sqrt(rnd())) : thE * lerp(0.05, 0.9, rnd());
      let al = al0;
      const dir = spec.flowToPole ? -1 : 1;
      const swirl = (rnd() - 0.5) * spec.drift;
      const frontness = spec.flowToPole ? 0 : smooth01(1.0, 0.2, Math.abs(Math.atan2(d0.x, d0.z))) * smooth01(0.2, 0.55, d0.y);
      const lift = spec.tipLift * hs * (0.4 + rnd() * 0.9) * (spec.flowToPole ? 1 : wTopStart * wTopStart) * (1 + 1.6 * frontness);
      const pts: THREE.Vector3[] = [];
      const nrms: THREE.Vector3[] = [];
      const ws: number[] = [];
      const ds: number[] = [];
      // HP2.3: dos colas/trenzas → cada mechón va hacia el anclaje de SU lado (raya al centro).
      const target = twinTargets ? (d0.x >= 0 ? twinTargets[0]! : twinTargets[1]!) : null;
      const startDir = target ? dirAt(thE * lerp(0.15, 0.95, rnd()), al0, new THREE.Vector3()) : null;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        if (target && startDir) d.copy(startDir).lerp(target, Math.min(1, f * (L / Math.max(0.02, startDir.angleTo(target) * rAvg)))).normalize();
        else dirAt(Math.max(0.03, th), al, d);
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
        if (!target && spec.flowToPole && th < 0.1) break;
        // Corto: no más de `overhang` sobre la frente/orejas (fleco), luego se corta.
        if (!target && !spec.flowToPole && beyond && s > 1 && th > thE + overhang / rAvg) break;
      }
      if (spec.curl) applyCurl(pts, nrms, W0 * 0.55 * spec.curl, 0.022 * hs, rnd() * 6.28);
      addTube(clumpBuf, pts, nrms, ws, ds);
    }
  }

  // Elena: dos mechones sueltos que enmarcan la cara (identidad del personaje), por lado.
  if (spec.frameLocks && lod < 2) {
    const d = new THREE.Vector3();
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
    components.push('frameLocks');
  }
  if (flush(clumpBuf, 'HairClumps')) components.push('clumps');

  // ── 5. Fleco (HP2.3) ──
  if (spec.fringe) {
    const fr = spec.fringe;
    const buf = newBuf();
    const n = fr.count[lod];
    const d = new THREE.Vector3();
    const steps = lod === 0 ? 10 : 7;
    for (let c = 0; c < n; c++) {
      const u = n === 1 ? 0.5 : c / (n - 1);
      const phi0 = (u * 2 - 1) * fr.spanPhi + (rnd() - 0.5) * 0.06;
      const uy0 = 0.78 + rnd() * 0.08;
      const reach = fr.reachUy + (rnd() - 0.5) * 0.05 + Math.abs(phi0) * 0.12;
      const W0 = (0.011 + rnd() * 0.006) * hs;
      const D0 = (0.0032 + rnd() * 0.0016) * hs;
      const pts: THREE.Vector3[] = [];
      const nrms: THREE.Vector3[] = [];
      const ws: number[] = [];
      const ds: number[] = [];
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const uy = lerp(uy0, reach, f);
        const ph = phi0 + fr.sweep * f * f + Math.sign(phi0) * 0.06 * f;
        dirPhi(ph, uy, d);
        const p = new THREE.Vector3();
        const nn = new THREE.Vector3();
        skinAt(d, p, nn);
        const h = inside(d) ? Math.max(0.0015, scalpThickness(d)) : 0;
        // Sobre la frente el fleco «vuela» un poco (volumen), nunca pegado como pintura.
        p.addScaledVector(nn, h + D0 * 0.8 + (0.003 + 0.006 * Math.sin(Math.PI * Math.min(1, f * 1.2))) * hs);
        pts.push(p);
        nrms.push(nn);
        ws.push(W0 * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.25 + f))) * (1 - 0.85 * f * f));
        ds.push(D0 * (1 - 0.8 * f * f));
      }
      addTube(buf, pts, nrms, ws, ds);
    }
    if (flush(buf, 'HairFringe')) components.push('fringe');
  }

  // ── 6. Melena que cae (HP2.3) ──
  const secondaryPivots: GroomedHairResult['secondaryPivots'] = [];
  if (spec.hang) {
    const hg = spec.hang;
    const pivot = new THREE.Group();
    pivot.name = 'HairHang_DynamicPivot';
    // Pivote en la coronilla posterior: el vaivén mueve las puntas, no la raíz.
    pivot.position.set(0, ry * 0.55, -rz * 0.55);
    group.add(pivot);
    const inner = new THREE.Group();
    inner.position.copy(pivot.position).multiplyScalar(-1);
    pivot.add(inner);
    const buf = newBuf();
    const total = hg.count[lod];
    const lenBase = hg.len * headH * Math.max(0.6, Math.min(1.5, hair.length ?? 1));
    // El estilo define si hay onda/rizo; el perfil solo lo modula (un lacio nunca se riza por el perfil).
    const curl = hg.curl > 0 ? hg.curl * (0.75 + 0.5 * (hair.curl ?? 0.5)) : 0;
    const wave = hg.wave > 0 ? hg.wave * (0.75 + 0.5 * (hair.wave ?? 0.5)) : 0;
    // Envolvente del cuerpo (elipse en planta centrada en el eje del cuello) que crece del cuello al torso por la
    // pendiente del trapecio: el pelo se apoya y resbala sin escalones (antes: salto a la espalda → «capa»).
    const chestHalfD = Math.max(body.neckR * 1.3, (body.chestFrontZ - body.backZ) * 0.5);
    const bodyEnvelope = (p: THREE.Vector3, front: boolean) => {
      if (p.y > -ry * 0.55) return;
      const wA = smooth01(body.shoulderTopY + 0.045 * hs, body.shoulderTopY - 0.01 * hs, p.y);
      const wB = smooth01(body.shoulderTopY + 0.04 * hs, body.shoulderTopY - 0.06 * hs, p.y);
      const a = lerp(body.neckR * 1.3, body.shoulderHalfW, wA) + 0.006 * hs;
      const b = lerp(body.neckR * 1.25, chestHalfD, wB) + 0.006 * hs;
      const dz = p.z - body.neckZ;
      const e = Math.hypot(p.x / a, dz / b);
      if (e >= 1) return;
      const ux = Math.abs(p.x) / a;
      if (ux < 0.9) {
        // Sobre el hombro: resbala hacia delante (pecho) o hacia atrás (espalda), no hacia fuera del brazo.
        p.z = body.neckZ + (front ? 1 : -1) * b * Math.sqrt(1 - ux * ux);
      } else {
        const k = 1 / Math.max(1e-3, e);
        p.x *= k;
        p.z = body.neckZ + dz * k;
      }
    };
    const partPhi = hg.part * (hair.orientation && Math.abs(hair.orientation) > 0.05 ? Math.sign(hair.orientation) : 1);
    const scalpSteps = lod === 0 ? 8 : 5;
    const fallSteps = lod === 0 ? 12 : lod === 1 ? 8 : 5;
    const earUy = -0.12;
    const d = new THREE.Vector3();
    let minY = Infinity;
    for (let c = 0; c < total; c++) {
      // Capa interior (más ancha, algo hundida) que tapa huecos entre mechones; capa exterior más fina.
      // Capa interior intercalada (1 de cada 3) en TODA la cabeza; antes solo cubría un lado → raya de piel en la nuca.
      const under = c % 3 === 0;
      const u = (c + rnd() * 0.8) / total;
      const side = u < 0.5 ? 1 : -1;
      const a = (u < 0.5 ? u : u - 0.5) * 2; // 0 = junto a la raya (delante) → 1 = nuca
      const phiRaw = partPhi + side * (0.04 + a * (Math.PI - 0.04));
      const phiRoot = Math.atan2(Math.sin(phiRaw), Math.cos(phiRaw));
      // Los de delante se apartan de la cara (frontSweep); los de atrás llegan hasta la nuca (±π) sin hueco central.
      const phiEnd = Math.sign(phiRoot || side) * Math.min(Math.PI - 0.01, Math.max(Math.abs(phiRoot), hg.frontSweep + a * 0.2));
      // Delante del hombro caen los mechones que nacen por delante de la oreja; el resto, por la espalda.
      const fallsFront = Math.abs(phiEnd) < 1.45;
      const uyRoot = 0.93 - 0.05 * rnd();
      const L = lenBase * (1 - hg.layered * rnd() * (0.4 + 0.6 * (1 - a)));
      // Mechones anchos y planos (cintas): leen como pelo peinado, no como estropajo.
      const W0 = (under ? 0.028 : 0.017 + rnd() * 0.008) * hs;
      const D0 = (under ? 0.0036 : 0.0028 + rnd() * 0.0012) * hs;
      const phWave = rnd() * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const nrms: THREE.Vector3[] = [];
      // a) Sobre el cuero: de la raya a la línea de nacimiento
      for (let s = 0; s <= scalpSteps; s++) {
        const f = s / scalpSteps;
        const ph = lerp(phiRoot, phiEnd, smooth01(0, 1, f));
        const eU = edgeUy(Math.abs(ph));
        const uy = lerp(uyRoot, Math.min(eU, earUy + 0.2), f);
        dirPhi(ph, uy, d);
        const p = new THREE.Vector3();
        const nn = new THREE.Vector3();
        skinAt(d, p, nn);
        const h = inside(d) ? Math.max(0.0015, scalpThickness(d)) : 0.002;
        p.addScaledVector(nn, h + D0 * (under ? 0.2 : 0.9) + 0.0015 * hs * f);
        pts.push(p);
        nrms.push(nn);
      }
      // b) Bajo la línea: sigue la forma de la cabeza con holgura creciente hasta la oreja/nuca, luego cae
      const last = pts[pts.length - 1]!.clone();
      const radial = new THREE.Vector3(last.x, 0, last.z - body.neckZ);
      if (radial.lengthSq() < 1e-6) radial.set(0, 0, -1);
      radial.normalize();
      let arc = 0;
      for (let s = 1; s <= scalpSteps; s++) arc += pts[s]!.distanceTo(pts[s - 1]!);
      const remain = Math.max(0.02, L - arc * 0.35);
      const shell = Math.min(1.12, Math.max(1.0, Math.hypot(last.x / rx, last.y / ry, last.z / rz)));
      let p = last.clone();
      for (let s = 1; s <= fallSteps; s++) {
        const f = s / fallSteps;
        const dy = remain / fallSteps;
        const prev = p.clone();
        p = prev.clone();
        p.y -= dy;
        // Apertura hacia fuera (más al principio: el pelo se separa de la cabeza y luego cuelga)
        // Sobre todo hacia los lados: la parte de atrás cae pegada a la espalda.
        p.addScaledVector(radial, dy * (hg.flare * (0.3 + 0.7 * Math.abs(Math.sin(phiEnd))) + 0.06 * (1 - f)));
        // Holgura del cráneo/mandíbula: nunca dentro de la cabeza
        // (misma «capa» en la que el mechón dejó el cuero → sin escalón en la nuca)
        {
          const er = Math.hypot(p.x / rx, p.y / ry, p.z / rz);
          if (er < shell && p.y > -ry * 1.1) {
            const k = shell / Math.max(0.2, er);
            p.x *= k;
            p.z *= k;
          }
        }
        bodyEnvelope(p, fallsFront);
        // Onda: desplazamiento lateral suave que crece hacia las puntas
        if (wave > 0) {
          const lat = new THREE.Vector3(-radial.z, 0, radial.x);
          const w = Math.sin(f * Math.PI * 2 * (1.6 + wave) + phWave) * wave * 0.012 * hs * smooth01(0, 0.3, f);
          p.addScaledVector(lat, w);
        }
        pts.push(p.clone());
        nrms.push(radial.clone());
        minY = Math.min(minY, p.y);
      }
      if (curl > 0) applyCurl(pts, nrms, (0.006 + 0.006 * curl) * hs, 0.03 * hs, phWave);
      const n = pts.length;
      const ws: number[] = [];
      const ds: number[] = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        // Raíz fina (nace del cuero), cuerpo ancho, punta afilada
        ws.push(W0 * (0.45 + 0.55 * smooth01(0, 0.25, t)) * (1 - 0.92 * t * t * t));
        ds.push(D0 * (1 - 0.8 * t * t));
      }
      addTube(buf, pts, nrms, ws, ds);
    }
    flush(buf, 'HairHang', inner);
    components.push('hang');
    secondaryPivots.push({ pivot, baseRotX: 0, baseRotZ: 0, weight: 0.35, phase: 1.3 });
    group.userData.hangMinY = minY;
  }

  // ── 7. Colas: coleta, chongo y trenza (HP2.3, generalizado de la coleta de Elena) ──
  if (spec.tail) {
    const tl = spec.tail;
    const anchors = tl.twin
      ? [new THREE.Vector3(...tl.anchor).normalize(), new THREE.Vector3(-tl.anchor[0], tl.anchor[1], tl.anchor[2]).normalize()]
      : [new THREE.Vector3(...tl.anchor).normalize()];
    const tieMat = new THREE.MeshStandardMaterial({ color: hair.tieColor || '#9352bf', roughness: 0.78, metalness: 0 });
    materials.push(tieMat);
    const makeTie = (R: number, r: number) => {
      const tg = new THREE.TorusGeometry(R, r, lod === 0 ? 10 : 6, lod === 0 ? 28 : 16);
      const tp = tg.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < tp.count; k++) {
        const x = tp.getX(k);
        const y = tp.getY(k);
        const ang = Math.atan2(y, x);
        const bump = 1 + 0.12 * Math.sin(ang * 11);
        tp.setXYZ(k, x * bump, y * bump, tp.getZ(k) * (1 + 0.25 * Math.sin(ang * 11)));
      }
      tg.computeVertexNormals();
      geometries.push(tg);
      const tie = new THREE.Mesh(tg, tieMat);
      tie.name = 'HairTie';
      tie.castShadow = castShadow;
      tie.userData.humanRegion = 'hair';
      return tie;
    };
    anchors.forEach((anchorDir, ai) => {
      const baseP = new THREE.Vector3();
      const baseN = new THREE.Vector3();
      skinAt(anchorDir, baseP, baseN);
      baseP.addScaledVector(baseN, Math.max(0, scalpThickness(anchorDir)) + 0.004);
      const pivot = new THREE.Group();
      pivot.name = tl.kind === 'bun' ? 'Bun' : `${tl.kind === 'braid' ? 'Braid' : 'Ponytail'}_DynamicPivot${tl.twin ? (ai ? '_R' : '_L') : ''}`;
      pivot.position.copy(baseP);
      group.add(pivot);
      const back = new THREE.Vector3(0, 0, -1);
      const up = new THREE.Vector3(0, 1, 0);
      const sideX = tl.twin ? (ai === 0 ? 1 : -1) : 0;
      const outward = new THREE.Vector3(sideX, 0, 0);

      if (tl.kind === 'bun') {
        // Chongo: rosca de pelo enrollado (las hebras dan la vuelta) + copete central y liga.
        const R = tl.radius * headH;
        const ring = R * 0.55;
        const tube = R * 0.5;
        const A = lod === 0 ? 40 : lod === 1 ? 24 : 14;
        const B = lod === 0 ? 14 : lod === 1 ? 9 : 6;
        const pos: number[] = [];
        const uvs: number[] = [];
        const idx: number[] = [];
        for (let i = 0; i <= A; i++) {
          const a = (i / A) * Math.PI * 2;
          for (let j = 0; j <= B; j++) {
            const b = (j / B) * Math.PI * 2;
            const wob = 1 + 0.06 * Math.sin(a * 5 + b * 2) + 0.04 * Math.sin(a * 11);
            const rr = ring + tube * wob * Math.cos(b);
            pos.push(Math.cos(a) * rr, Math.sin(a) * rr, tube * wob * Math.sin(b) * 0.9 + tube * 0.25);
            // v a lo largo de la vuelta (dirección de las hebras), dentro del tramo opaco de la textura
            uvs.push((j / B) * 2, 0.04 + 0.8 * (i / A));
          }
        }
        for (let i = 0; i < A; i++) {
          for (let j = 0; j < B; j++) {
            const a0 = i * (B + 1) + j;
            const b0 = a0 + B + 1;
            idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
          }
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        bg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        bg.setIndex(idx);
        bg.computeVertexNormals();
        geometries.push(bg);
        const bun = new THREE.Mesh(bg, hairMat);
        bun.name = 'HairBun';
        bun.castShadow = castShadow;
        bun.userData.humanRegion = 'hair';
        const cap = new THREE.Mesh(new THREE.SphereGeometry(ring * 0.95, lod === 0 ? 16 : 10, lod === 0 ? 12 : 8), hairMat);
        geometries.push(cap.geometry);
        cap.scale.set(1, 1, 0.7);
        cap.position.z = tube * 0.45;
        cap.castShadow = castShadow;
        cap.userData.humanRegion = 'hair';
        const holder = new THREE.Group();
        holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), baseN);
        holder.add(bun, cap);
        pivot.add(holder);
        components.push('bun');
        return;
      }

      // Espina de la cola/trenza: coleta alta sube y sale hacia atrás antes de caer; baja/lateral cae directa.
      const len = tl.len * headH * Math.max(0.6, Math.min(1.5, hair.length ?? 1));
      const spinePts: THREE.Vector3[] = [new THREE.Vector3(0, 0, 0)];
      if (tl.high) {
        spinePts.push(
          baseN.clone().multiplyScalar(0.016 * hs).addScaledVector(back, 0.016 * hs),
          new THREE.Vector3().addScaledVector(back, 0.05 * hs).addScaledVector(up, -0.028 * hs),
          new THREE.Vector3().addScaledVector(back, 0.068 * hs).addScaledVector(up, -len * 0.33),
          new THREE.Vector3().addScaledVector(back, 0.058 * hs).addScaledVector(up, -len * 0.66),
          new THREE.Vector3(0.006, 0, 0).addScaledVector(back, 0.064 * hs).addScaledVector(up, -len)
        );
      } else {
        const out = baseN.clone().setY(0).normalize();
        spinePts.push(
          baseN.clone().multiplyScalar(0.02 * hs),
          out.clone().multiplyScalar(0.03 * hs).addScaledVector(up, -len * 0.25).addScaledVector(outward, 0.012 * hs),
          out.clone().multiplyScalar(0.035 * hs).addScaledVector(up, -len * 0.6).addScaledVector(outward, 0.02 * hs),
          out.clone().multiplyScalar(0.04 * hs).addScaledVector(up, -len).addScaledVector(outward, 0.025 * hs)
        );
      }
      // Hombros/espalda: la cola no atraviesa el torso (los puntos se empujan hacia atrás o al lado)
      for (const sp of spinePts) {
        const w = sp.clone().add(baseP);
        const sy = body.shoulderTopY + 0.02 * hs;
        if (w.y < sy && Math.abs(w.x) < body.shoulderHalfW * 1.05) {
          const zLim = body.backZ - 0.012 * hs;
          if (w.z > zLim && w.z < body.chestFrontZ) sp.z += zLim - w.z;
        }
      }
      const spine = new THREE.CatmullRomCurve3(spinePts);

      if (tl.kind === 'braid') {
        // Trenza: lóbulos alternos (izquierda/derecha) inclinados → lectura de tres mechones entrelazados.
        const lobes: THREE.BufferGeometry[] = [];
        const nL = lod === 0 ? 18 : lod === 1 ? 12 : 7;
        const r0 = tl.radius * headH;
        const sphere = new THREE.SphereGeometry(1, lod === 0 ? 10 : 7, lod === 0 ? 8 : 5);
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const qTilt = new THREE.Quaternion();
        for (let i = 0; i < nL; i++) {
          const t = (i + 0.5) / nL;
          const c0 = spine.getPointAt(t * 0.94);
          const tan = spine.getTangentAt(t * 0.94);
          const sideV = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 0, 1));
          if (sideV.lengthSq() < 1e-4) sideV.set(1, 0, 0);
          sideV.normalize();
          const sgn = i % 2 === 0 ? 1 : -1;
          const rr = r0 * (1 - 0.3 * t);
          const segLen = (len * 0.94) / nL;
          const g = sphere.clone();
          q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
          qTilt.setFromAxisAngle(new THREE.Vector3().crossVectors(tan, sideV).normalize(), sgn * 0.5);
          q.premultiply(qTilt);
          m4.compose(c0.clone().addScaledVector(sideV, sgn * rr * 0.28), q, new THREE.Vector3(rr * 1.0, segLen * 1.3, rr * 0.8));
          g.applyMatrix4(m4);
          lobes.push(g);
        }
        sphere.dispose();
        const merged = mergeGeometries(lobes, false);
        for (const g of lobes) g.dispose();
        if (merged) {
          geometries.push(merged);
          const braid = new THREE.Mesh(merged, hairMat);
          braid.name = 'HairBraid';
          braid.castShadow = castShadow;
          braid.userData.humanRegion = 'hair';
          pivot.add(braid);
        }
        // Liga y mechón final
        const endT = 0.95;
        const tie = makeTie(r0 * 0.55, r0 * 0.28);
        tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), spine.getTangentAt(endT));
        tie.position.copy(spine.getPointAt(endT));
        pivot.add(tie);
        const tuft = newBuf();
        const tEnd = spine.getPointAt(endT);
        const tTan = spine.getTangentAt(endT);
        for (let m = 0; m < (lod === 0 ? 7 : 4); m++) {
          const ang = (m / 7) * Math.PI * 2;
          const off = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(r0 * 0.3);
          const pts = [0, 1, 2, 3].map((k) => tEnd.clone().add(off.clone().multiplyScalar(1 + k * 0.4)).addScaledVector(tTan, k * r0 * 0.6));
          const nrms = pts.map(() => off.clone().normalize());
          addTube(tuft, pts, nrms, [r0 * 0.3, r0 * 0.28, r0 * 0.2, r0 * 0.05], [r0 * 0.12, r0 * 0.1, r0 * 0.08, r0 * 0.02]);
        }
        flush(tuft, 'HairBraidTuft', pivot);
        components.push(tl.twin ? 'braid2' : 'braid');
        secondaryPivots.push({ pivot, baseRotX: 0, baseRotZ: 0, weight: 0.55, phase: 0.6 + ai });
        return;
      }

      // Coleta (mismo generador que la coleta de Elena, parametrizado)
      const SN = lod === 0 ? 16 : lod === 1 ? 11 : 7;
      const frames = spine.computeFrenetFrames(SN, false);
      const M = Math.round((lod === 0 ? 46 : lod === 1 ? 24 : 9) * (tl.twin ? 0.7 : 1));
      const rad = tl.radius * headH;
      const radiusAt = (f: number) => (0.008 / 0.05) * rad + rad * 0.84 * smooth01(0, 0.22, f) * (1 - 0.55 * f);
      const wv = 0.06 + (hair.wave ?? 0.5) * 0.1;
      const ponyBuf = newBuf();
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
          const w = Math.sin(f * Math.PI * 2.4 + ph) * wv * 0.22 * f;
          const ox = Math.cos(psi) * r + w;
          const oy = Math.sin(psi) * r;
          const p = c0.clone().addScaledVector(nn, ox).addScaledVector(bb, oy);
          const radialV = nn.clone().multiplyScalar(Math.cos(psi)).addScaledVector(bb, Math.sin(psi)).normalize();
          pts.push(p);
          nrms.push(radialV);
          const tip = s / nS;
          ws.push(0.016 * hs * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, 0.25 + tip))) * (1 - 0.95 * tip * tip));
          ds.push(0.0058 * hs * (1 - 0.85 * tip * tip));
        }
        addTube(ponyBuf, pts, nrms, ws, ds);
      }
      flush(ponyBuf, 'HairPonytail', pivot);
      // Liga (scrunchie) fruncida, perpendicular a la salida de la coleta.
      const tie = makeTie(0.0135 * hs * (rad / (0.2 * 0.25 * hs)), 0.0068 * hs);
      tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), spine.getTangentAt(0.04));
      tie.position.copy(spine.getPointAt(0.03));
      pivot.add(tie);
      components.push(tl.twin ? 'ponytail2' : 'ponytail');
      secondaryPivots.push({ pivot, baseRotX: 0, baseRotZ: 0, weight: 0.9, phase: 0.6 + ai * 1.1 });
    });
  }

  let triangles = 0;
  let minY = Infinity;
  group.updateMatrixWorld(true);
  const tmpV = new THREE.Vector3();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.geometry.index) triangles += m.geometry.index.count / 3;
    const pa = m.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i += 7) {
      tmpV.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
      minY = Math.min(minY, tmpV.y);
    }
  });

  return {
    group,
    secondaryPivots,
    materials,
    textures,
    geometries,
    debug: { scalpThickness, inside, triangles, components, minY },
  };
}
