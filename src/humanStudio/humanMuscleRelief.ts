/**
 * HUMAN PRESENCE 2.3 — Relieve muscular y graso de las extremidades (fábrica de humanos).
 *
 * Cada extremidad (brazo, antebrazo, muslo, pierna) recibe, sobre su loft anatómico (humanLimbAnatomy), un campo de
 * desplazamiento radial en coordenadas del hueso: `u` (0 = articulación superior … 1 = inferior) y `φ` (ángulo
 * alrededor del hueso: 0 = delante, +π/2 = lateral/hacia fuera, −π/2 = medial, ±π = detrás).
 *   · MASA (positiva): vientres musculares (deltoides, bíceps, tríceps, braquiorradial, cuádriceps con vasto medial y
 *     lateral, aductores, isquiotibiales, gemelos, tibial) escalados por la masa muscular relativa (masa magra) y
 *     depósitos de grasa (cara posterior del brazo, cara interna/externa del muslo, rodilla) por la grasa relativa.
 *   · DEFINICIÓN (surcos, negativa): separaciones entre músculos (borde del deltoides, bíceps/tríceps, sartorio,
 *     cintilla iliotibial, gemelos…) que solo aparecen con poca grasa (`definition`, desde el % de grasa).
 * La piel recibe masa + surcos; la ropa que la cubre recibe solo la masa (así nunca queda por dentro de la piel).
 * Fuente única de `BodyDefinition`: `resolveBodyDefinition` (humanBodyShape), desde la composición o la complexión.
 */
import * as THREE from 'three';
import { averageCoincidentNormals } from './humanTorsoAnatomy';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};

/** Composición visible del cuerpo: cuánto músculo, cuánta grasa y cuánto se marca. */
export interface BodyDefinition {
  /** Masa muscular relativa a la referencia (FFMI/ref; 1 = promedio). */
  muscle: number;
  /** Grasa relativa (FMI/ref; 1 = promedio). */
  fatRatio: number;
  bodyFatPercent: number;
  feminine: boolean;
  childness: number;
  seniority: number;
  /** 0..1 volumen de los vientres musculares (≈0.3 en una persona promedio). */
  muscleAmp: number;
  /** 0..1 separaciones entre músculos visibles (poca grasa). */
  definition: number;
  /** 0..1 abdominales marcados (requiere aún menos grasa). */
  absVisibility: number;
  /** 0..1.2 depósitos de grasa en extremidades. */
  fatAmp: number;
}

/**
 * Umbrales de % de grasa en que se empieza/deja de ver la definición (aprox. de la literatura de composición: en
 * hombres los abdominales se marcan por debajo de ~12–15 %, en mujeres de ~18–22 %).
 */
export function bodyDefinitionFrom(i: {
  muscle: number;
  fatRatio: number;
  bodyFatPercent: number;
  feminine: boolean;
  childness: number;
  seniority: number;
}): BodyDefinition {
  const c = clamp01(i.childness);
  const s = clamp01(i.seniority);
  const bf = i.bodyFatPercent;
  const [defLo, defHi, absLo, absHi] = i.feminine ? [15, 26, 14, 22] : [8, 20, 8, 15.5];
  const age = (1 - 0.85 * c) * (1 - 0.45 * s);
  return {
    ...i,
    // r4: pendiente 1.1 → 1.6: con masa magra alta (1.80 m / 100 kg / 10 % → músculo ≈ 1.4) los vientres musculares
    // se ven de verdad (antes casi igual que un cuerpo promedio).
    muscleAmp: clamp(0.3 + 1.6 * (i.muscle - 1), 0, 1.6) * (i.feminine ? 0.72 : 1) * (1 - 0.7 * c) * (1 - 0.3 * s),
    definition: (1 - smooth(defLo, defHi, bf)) * age,
    absVisibility: (1 - smooth(absLo, absHi, bf)) * age * clamp(0.55 + 0.6 * (i.muscle - 0.85), 0.3, 1),
    fatAmp: clamp((i.fatRatio - 1) * 0.6, 0, 1.2),
  };
}

export type LimbKind = 'upperArm' | 'forearm' | 'thigh' | 'shin';

interface Lobe {
  u: number;
  phi: number;
  su: number;
  sphi: number;
  /** Amplitud (fracción del radio base del segmento). */
  a: number;
}
interface Groove {
  /** Polilínea en (u, φ). */
  pts: [number, number][];
  /** Ancho (m). */
  w: number;
  /** Profundidad (fracción del radio base). */
  d: number;
}
interface LimbSpec {
  muscles: Lobe[];
  fat: (Lobe & { fem?: number })[];
  grooves: Groove[];
  /** Ventana: el relieve se anula cerca de las articulaciones (casquetes y uniones sin huecos). */
  window: [number, number, number, number];
}

const P = Math.PI;
const LIMBS: Record<LimbKind, LimbSpec> = {
  upperArm: {
    muscles: [
      { u: 0.08, phi: 0.55, su: 0.26, sphi: 0.75, a: 0.13 }, // deltoides anterior
      { u: 0.1, phi: 1.55, su: 0.3, sphi: 0.8, a: 0.18 }, // deltoides medio
      { u: 0.1, phi: 2.5, su: 0.26, sphi: 0.75, a: 0.1 }, // deltoides posterior
      { u: 0.55, phi: -0.1, su: 0.34, sphi: 0.8, a: 0.2 }, // bíceps
      { u: 0.42, phi: -2.7, su: 0.36, sphi: 0.7, a: 0.14 }, // tríceps (cabeza larga)
      { u: 0.36, phi: 2.45, su: 0.3, sphi: 0.6, a: 0.13 }, // tríceps (cabeza lateral)
      { u: 0.72, phi: 1.2, su: 0.16, sphi: 0.5, a: 0.05 }, // braquial
    ],
    // r4: grasa de TODO el brazo (capa) + cara posterior («alas») y lateral
    fat: [
      { u: 0.5, phi: 0, su: 0.75, sphi: 3.4, a: 0.05 },
      { u: 0.5, phi: -2.5, su: 0.45, sphi: 1.0, a: 0.13, fem: 1.3 },
      { u: 0.35, phi: 1.7, su: 0.4, sphi: 0.9, a: 0.05 },
    ],
    grooves: [
      // Borde inferior del deltoides («V» lateral)
      { pts: [[0.22, 0.15], [0.5, 1.5], [0.26, 2.9]], w: 0.008, d: 0.05 },
      // Bíceps / tríceps (cara interna)
      { pts: [[0.25, -1.5], [0.85, -1.6]], w: 0.007, d: 0.045 },
      // Bíceps / braquial (cara externa)
      { pts: [[0.5, 1.05], [0.86, 0.95]], w: 0.006, d: 0.03 },
      // Herradura del tríceps
      { pts: [[0.52, 2.45], [0.62, P], [0.54, -2.6]], w: 0.006, d: 0.03 },
    ],
    window: [-0.17, -0.05, 0.9, 1.0],
  },
  forearm: {
    muscles: [
      { u: 0.25, phi: 1.0, su: 0.3, sphi: 0.6, a: 0.15 }, // braquiorradial
      { u: 0.28, phi: -0.8, su: 0.32, sphi: 0.9, a: 0.12 }, // flexores
      { u: 0.3, phi: 2.3, su: 0.32, sphi: 0.8, a: 0.08 }, // extensores
    ],
    fat: [
      { u: 0.3, phi: -1.5, su: 0.4, sphi: 1.2, a: 0.05 },
      { u: 0.45, phi: 0, su: 0.6, sphi: 3.4, a: 0.03 },
    ],
    grooves: [{ pts: [[0.1, 0.4], [0.6, 0.15]], w: 0.006, d: 0.03 }],
    window: [-0.04, 0.06, 0.85, 1.0],
  },
  thigh: {
    muscles: [
      { u: 0.45, phi: 0.05, su: 0.42, sphi: 0.5, a: 0.09 }, // recto femoral
      { u: 0.5, phi: 1.1, su: 0.44, sphi: 0.7, a: 0.15 }, // vasto lateral (la «curva» exterior del muslo)
      { u: 0.82, phi: -0.7, su: 0.2, sphi: 0.65, a: 0.14 }, // vasto medial («lágrima»)
      { u: 0.25, phi: -1.65, su: 0.32, sphi: 0.7, a: 0.07 }, // aductores
      { u: 0.5, phi: 2.45, su: 0.4, sphi: 0.6, a: 0.1 }, // bíceps femoral
      { u: 0.5, phi: -2.45, su: 0.4, sphi: 0.6, a: 0.1 }, // semitendinoso/semimembranoso
    ],
    fat: [
      // r4: capa de grasa de todo el muslo + depósitos (antes casi solo la cara interna: el muslo graso parecía un tubo)
      { u: 0.45, phi: 0, su: 0.8, sphi: 3.4, a: 0.05 }, // capa
      { u: 0.22, phi: -1.6, su: 0.45, sphi: 0.95, a: 0.12 }, // cara interna (los muslos se juntan)
      { u: 0.16, phi: 1.6, su: 0.32, sphi: 0.85, a: 0.04, fem: 2.4 }, // cara externa («cartucheras», sobre todo mujeres)
      { u: 0.4, phi: 0.3, su: 0.45, sphi: 0.9, a: 0.04 }, // cara anterior
      { u: 0.12, phi: P, su: 0.25, sphi: 0.9, a: 0.05 }, // bajo el glúteo
      { u: 0.88, phi: -1.1, su: 0.14, sphi: 0.7, a: 0.1 }, // almohadilla interna de la rodilla
      { u: 0.86, phi: 0.2, su: 0.12, sphi: 0.8, a: 0.04 }, // sobre la rótula
    ],
    grooves: [
      // Sartorio (diagonal de fuera-arriba a dentro-abajo)
      { pts: [[0.05, 0.9], [0.55, -0.6], [0.88, -1.5]], w: 0.008, d: 0.03 },
      // Recto / vasto lateral
      { pts: [[0.3, 0.55], [0.85, 0.45]], w: 0.007, d: 0.035 },
      // Recto / vasto medial
      { pts: [[0.6, -0.35], [0.88, -0.3]], w: 0.006, d: 0.03 },
      // Cintilla iliotibial (aplanamiento lateral)
      { pts: [[0.15, 1.75], [0.85, 1.6]], w: 0.012, d: 0.025 },
      // Separación de los isquiotibiales
      { pts: [[0.35, P], [0.9, P]], w: 0.006, d: 0.025 },
    ],
    window: [-0.04, 0.12, 0.92, 1.0],
  },
  shin: {
    muscles: [
      { u: 0.3, phi: -2.55, su: 0.24, sphi: 0.75, a: 0.15 }, // gemelo medial (baja más)
      { u: 0.26, phi: 2.6, su: 0.21, sphi: 0.6, a: 0.11 }, // gemelo lateral
      { u: 0.55, phi: P, su: 0.25, sphi: 1.3, a: 0.05 }, // sóleo
      { u: 0.33, phi: 0.55, su: 0.35, sphi: 0.38, a: 0.05 }, // tibial anterior
    ],
    fat: [
      { u: 0.45, phi: 0, su: 0.8, sphi: 3.4, a: 0.04 }, // capa (la pierna pierde la forma de diamante)
      { u: 0.4, phi: P, su: 0.4, sphi: 1.6, a: 0.05 },
      { u: 0.75, phi: -1.2, su: 0.22, sphi: 1.2, a: 0.05 }, // sobre el tobillo, cara interna
    ],
    grooves: [
      { pts: [[0.1, P], [0.42, P]], w: 0.006, d: 0.03 }, // entre gemelos
      { pts: [[0.15, 0.15], [0.8, 0.1]], w: 0.007, d: 0.02 }, // borde de la tibia
    ],
    window: [-0.04, 0.06, 0.85, 1.0],
  },
};

const lobeAt = (L: Lobe, u: number, phi: number) => {
  const du = (u - L.u) / L.su;
  const dp = angDiff(phi, L.phi) / L.sphi;
  const r2 = du * du + dp * dp;
  return r2 >= 1 ? 0 : L.a * Math.pow(1 - r2, 1.6);
};

/** Distancia (m) de (u, φ) a una polilínea en (u, φ) medida en la superficie (u·largo, φ·radio). */
const grooveAt = (g: Groove, u: number, phi: number, len: number, R: number) => {
  let best = Infinity;
  for (let i = 1; i < g.pts.length; i++) {
    const [u0, p0] = g.pts[i - 1]!;
    const [u1, p1] = g.pts[i]!;
    // Coordenadas en metros relativas al primer punto (φ con salto de ±π resuelto)
    const ax = 0;
    const ay = 0;
    const bx = (u1 - u0) * len;
    const by = angDiff(p1, p0) * R;
    const px = (u - u0) * len;
    const py = angDiff(phi, p0) * R;
    const l2 = bx * bx + by * by;
    const t = l2 > 0 ? clamp(((px - ax) * bx + (py - ay) * by) / l2, 0, 1) : 0;
    const dx = px - bx * t;
    const dy = py - by * t;
    best = Math.min(best, Math.hypot(dx, dy));
  }
  // Ancho mínimo resoluble por la malla low poly (≈1 cm entre vértices): más fino solo produciría «dientes»
  const w = Math.max(g.w, 0.0085);
  return best >= w * 2.5 ? 0 : -g.d * Math.exp(-((best / w) ** 2));
};

/** Relieve en (u, φ): masa (músculo + grasa, fracción del radio) y surcos (≤ 0, solo piel). */
export function limbReliefAt(
  kind: LimbKind,
  def: BodyDefinition,
  u: number,
  phi: number,
  len: number,
  R: number
): { mass: number; groove: number } {
  const spec = LIMBS[kind];
  const [a0, a1, b0, b1] = spec.window;
  const win = smooth(a0, a1, u) * (1 - smooth(b0, b1, u));
  if (win <= 0) return { mass: 0, groove: 0 };
  let mass = 0;
  const mk = def.muscleAmp * (1 + 0.25 * def.definition);
  if (mk > 0) for (const L of spec.muscles) mass += mk * lobeAt(L, u, phi);
  if (def.fatAmp > 0) for (const F of spec.fat) mass += def.fatAmp * (def.feminine ? F.fem ?? 1 : 1) * lobeAt(F, u, phi);
  let groove = 0;
  const gk = def.definition * clamp(0.4 + 0.8 * def.muscleAmp, 0.4, 1.2);
  if (gk > 0.01) for (const g of spec.grooves) groove += gk * grooveAt(g, u, phi, len, R);
  return { mass: mass * win, groove: Math.max(-0.08, groove) * win };
}

/**
 * Aplica el relieve a una geometría de extremidad (espacio local del hueso: y = 0 en la articulación superior,
 * −len en la inferior). `side` = +1 izquierda / −1 derecha (el lado lateral es side·x). `R` = radio base del segmento.
 * `mode`: 'skin' (masa + surcos) o 'cloth' (solo masa, × `clothFollow`).
 */
export function applyLimbRelief(
  geo: THREE.BufferGeometry,
  kind: LimbKind,
  side: number,
  len: number,
  R: number,
  def: BodyDefinition,
  mode: 'skin' | 'cloth' = 'skin',
  /** Fracción del volumen muscular que sigue la prenda (1 = ceñida; pantalón suelto ≈ 0.35). */
  scale = 1
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let moved = false;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const u = -y / len;
    const phi = Math.atan2(side * x, z);
    const rel = limbReliefAt(kind, def, u, phi, len, R);
    const d = R * (rel.mass * scale + (mode === 'skin' ? rel.groove : 0));
    if (d === 0) continue;
    // Nunca hacia dentro más que el 35 % del radio local (puntas de tapa y muñecas finas)
    const k = Math.max(-0.35, d / r) + 1;
    pos.setXYZ(i, x * k, y, z * k);
    moved = true;
  }
  if (!moved) return;
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  averageCoincidentNormals(geo);
}

export interface LimbReliefSegment {
  kind: LimbKind;
  /** y de la articulación superior del tramo en el espacio de la geometría (la del tramo va de yTop a yTop − len). */
  yTop: number;
  len: number;
  R: number;
  mode: 'skin' | 'cloth';
  scale?: number;
}

/**
 * Relieve de una extremidad CONTINUA (piel de cadena, humanLimbSkin): cada vértice toma el relieve del tramo que lo
 * contiene (brazo/antebrazo, muslo/pierna). Las ventanas de cada tramo se anulan cerca de las articulaciones, así que
 * no hay saltos entre tramos.
 */
export function applyLimbReliefChain(geo: THREE.BufferGeometry, side: number, def: BodyDefinition, segs: readonly LimbReliefSegment[]): void {
  if (segs.length === 0) return;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let moved = false;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    // Tramo que contiene y (por encima del primero → el primero; por debajo del último → el último)
    let s = segs[0]!;
    for (const c of segs) if (y <= c.yTop) s = c;
    const u = (s.yTop - y) / s.len;
    const phi = Math.atan2(side * x, z);
    const rel = limbReliefAt(s.kind, def, u, phi, s.len, s.R);
    const d = s.R * (rel.mass * (s.scale ?? 1) + (s.mode === 'skin' ? rel.groove : 0));
    if (d === 0) continue;
    const k = Math.max(-0.35, d / r) + 1;
    pos.setXYZ(i, x * k, y, z * k);
    moved = true;
  }
  if (!moved) return;
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  averageCoincidentNormals(geo);
}

/** Factor de volumen del relieve (media de (1 + d/R)² sobre la superficie): lo usa la calibración de peso. */
export function limbReliefVolumeFactor(kind: LimbKind, def: BodyDefinition): number {
  let acc = 0;
  let n = 0;
  for (let iu = 0; iu < 16; iu++) {
    const u = (iu + 0.5) / 16;
    for (let ip = 0; ip < 24; ip++) {
      const phi = -P + ((ip + 0.5) / 24) * 2 * P;
      const rel = limbReliefAt(kind, def, u, phi, 0.35, 0.05);
      acc += (1 + rel.mass + rel.groove) ** 2;
      n++;
    }
  }
  return acc / n;
}
