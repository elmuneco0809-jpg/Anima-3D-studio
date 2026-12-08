/**
 * Variedad de rostros (pedido del usuario, dic-08: «rostros completamente diferentes… que no todos se parezcan…
 * labios, nariz, cejas, estructura ósea, ojos, separación… todos los cambios que puede haber entre humanos»).
 *
 * Antes el generador movía 6 parámetros en rangos mínimos (mejillas 0.98–1.12, mandíbula 0.88–1.06…) y todos los
 * rostros salían parecidos. Ahora cada rasgo del editor (forma, frente/pómulos, nariz, ojos, cejas, boca, mandíbula,
 * orejas) recibe un TIPO al azar y después todos sus parámetros varían alrededor de ese tipo en buena parte de su
 * rango, con un sesgo (no una regla) de dimorfismo sexual. `randomizeDistinctFace` además prueba varios candidatos y
 * se queda con el más distinto de los rostros que se le pidan evitar (el personaje actual, el resto del elenco).
 * Módulo compartido: generador de Human Studio, fábrica de humanos y producciones.
 */
import type { HumanCharacterProfile } from './humanTypes';
import { applyFaceFeaturePreset, FACE_FEATURES, getFaceParam, setFaceParam, type FaceParamKey } from './humanFaceFeaturePresets';

export interface FaceVarietyOptions {
  feminine: boolean;
  /** 0..1.3: amplitud de la variación alrededor del tipo de cada rasgo (1 por defecto). */
  strength?: number;
}

/** Aleatorio en −1..1 con forma de campana (suma de tres uniformes): extremos posibles pero menos frecuentes. */
const bell = (rng: () => number) => (rng() + rng() + rng()) / 1.5 - 1;

const IRIS_COLORS = ['#3b2416', '#4c2c1a', '#5a3a22', '#6b4426', '#3d281c', '#7a5a2e', '#5f6b3a', '#2f5d50', '#355c8c', '#4f6f8f', '#6b7280'];
const IRIS_WEIGHTS = [16, 16, 12, 8, 10, 6, 5, 4, 4, 3, 2];

function weightedPick<T>(items: readonly T[], weights: readonly number[], rng: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r <= 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

const nudge = (draft: HumanCharacterProfile, key: FaceParamKey, delta: number) => {
  const v = getFaceParam(draft, key);
  if (Number.isFinite(v)) setFaceParam(draft, key, v + delta);
};

/** Rostro nuevo: un tipo por rasgo + variación de todos sus parámetros + dimorfismo + color de ojos. */
export function randomizeFaceIdentity(draft: HumanCharacterProfile, rng: () => number, opts: FaceVarietyOptions): void {
  const k = opts.strength ?? 1;
  for (const f of FACE_FEATURES) {
    // 1) un tipo por rasgo (85 %); el resto parte del neutro → muchísimas combinaciones
    if (rng() < 0.85) applyFaceFeaturePreset(draft, f.id, f.presets[Math.floor(rng() * f.presets.length)]!.id);
    // 2) cada parámetro varía alrededor de ese tipo (hasta ±45 % de su rango; los «pro» ±25 %)
    for (const s of f.sliders) {
      const cur = getFaceParam(draft, s.key);
      const base = Number.isFinite(cur) ? cur : (s.min + s.max) / 2;
      setFaceParam(draft, s.key, base + bell(rng) * (s.max - s.min) * (s.pro ? 0.25 : 0.45) * k);
    }
  }
  // 3) dimorfismo como sesgo: arco superciliar, mandíbula, mentón y cejas más marcados en hombres; labios más llenos
  //    y cejas más finas en mujeres (los rangos se solapan, como en la realidad)
  const d = opts.feminine ? -1 : 1;
  nudge(draft, 'face.browRidge', 0.18 * d);
  nudge(draft, 'face.jawWidth', 0.04 * d);
  nudge(draft, 'face.chinWidth', 0.03 * d);
  nudge(draft, 'eyes.browThickness', 0.1 * d);
  nudge(draft, 'face.lipThickness', -0.05 * d);
  if (opts.feminine && draft.eyes.browShape === 'gruesa' && rng() < 0.6) draft.eyes.browShape = 'suave';
  // 4) color de ojos (marrones más frecuentes, como en la población)
  draft.eyes.irisColor = weightedPick(IRIS_COLORS, IRIS_WEIGHTS, rng);
}

/** Parámetros de identidad normalizados 0..1 (todos los deslizadores del editor de rostro). */
export function faceIdentityVector(profile: HumanCharacterProfile): number[] {
  const out: number[] = [];
  for (const f of FACE_FEATURES) {
    for (const s of f.sliders) {
      const v = getFaceParam(profile, s.key);
      out.push(Number.isFinite(v) ? (v - s.min) / (s.max - s.min) : 0.5);
    }
  }
  return out;
}

/** Distancia entre rostros (RMS de los parámetros normalizados + forma de cara y de cejas). 0 = idénticos. */
export function faceDistance(a: HumanCharacterProfile, b: HumanCharacterProfile): number {
  const va = faceIdentityVector(a);
  const vb = faceIdentityVector(b);
  let sum = 0;
  for (let i = 0; i < va.length; i++) sum += (va[i]! - vb[i]!) ** 2;
  let dist = Math.sqrt(sum / va.length);
  if (a.face.faceShape !== b.face.faceShape) dist += 0.06;
  if (a.eyes.browShape !== b.eyes.browShape) dist += 0.03;
  return dist;
}

/**
 * Como `randomizeFaceIdentity`, pero prueba `candidates` rostros y se queda con el más distinto de `avoid`
 * (máximo de la distancia mínima). Determinista para el mismo `rng`.
 */
export function randomizeDistinctFace(
  draft: HumanCharacterProfile,
  rng: () => number,
  opts: FaceVarietyOptions & { avoid?: readonly HumanCharacterProfile[]; candidates?: number },
): void {
  const avoid = opts.avoid ?? [];
  const n = avoid.length ? Math.max(1, opts.candidates ?? 6) : 1;
  let best: { face: HumanCharacterProfile['face']; eyes: HumanCharacterProfile['eyes'] } | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < n; i++) {
    const trial: HumanCharacterProfile = { ...draft, face: structuredClone(draft.face), eyes: structuredClone(draft.eyes) };
    randomizeFaceIdentity(trial, rng, opts);
    const score = avoid.length ? Math.min(...avoid.map((o) => faceDistance(trial, o))) : 0;
    if (score > bestScore) {
      bestScore = score;
      best = { face: trial.face, eyes: trial.eyes };
    }
  }
  draft.face = best!.face;
  draft.eyes = best!.eyes;
}
