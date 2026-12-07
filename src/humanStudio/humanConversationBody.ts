/**
 * HUMAN PRESENCE 2.1 — Capa corporal conversacional (reutilizable por cualquier producción o estudio).
 *
 * Genera, de forma DETERMINISTA (mismo t → misma pose: reproducción, salto en la línea de tiempo y exportación
 * coinciden), la actuación corporal cotidiana de un personaje que conversa:
 *  - respiración (más rápida con nervios), cambios de peso irregulares entre piernas con contrapeso del torso,
 *    microbalanceo de baja frecuencia (nunca una pose congelada);
 *  - gestos de habla sincronizados con la energía de la voz (preparación → golpes en sílabas fuertes →
 *    retracción en pausas), con la mano dominante y a veces ambas;
 *  - escucha activa: inclinación hacia quien habla, asentimientos irregulares, cabeza ladeada;
 *  - acciones cotidianas con entrada/salida suaves: ajustar ropa, mirar y guardar el teléfono, manos nerviosas,
 *    manos juntas, saludar, risa, suspiro, mano a la nuca, tocar el brazo del otro, señalar con suavidad,
 *    sentarse/levantarse de una banca;
 *  - dedos vivos (curvatura y separación cambian con la acción y con microruido), sin manos congeladas;
 *  - temperamento por personaje (energía, nervios, calidez, tamaño de gesto, mano dominante) para que dos
 *    personajes nunca se muevan igual.
 *
 * Salida: piezas de `PhysicalActorFrame` (pelvis, rotaciones absolutas, IK de brazos en el marco raíz, poses y
 * dedos de manos) más sugerencias para cara y mirada. No conoce la escena: la producción decide posiciones,
 * diálogo y cámara.
 */
import * as THREE from 'three';
import { computeSeatedFurnitureKinematics, type Vec3Tuple } from './humanIK';
import { hash01, evaluateListeningNods, evaluateThinkingAversion, type SpeechProsodyCueLike } from './humanFacePerformance';
import { evaluateSpeechGestures, planSpeechGestures, type SpeechGestureUnit } from './humanSpeechGestures';
import type { HumanFaceChannels } from './humanFaceSolver';
import type {
  HumanComputedProportions,
  HumanExpressionId,
  HumanFingerPose,
  HumanHandPoseId,
  HumanJointId,
} from './humanTypes';

export type ConversationBodyActionId =
  | 'ajustar_ropa'
  | 'mirar_telefono'
  | 'guardar_telefono'
  | 'manos_nerviosas'
  | 'manos_juntas'
  | 'saludar'
  | 'risa'
  | 'suspiro'
  | 'nuca'
  | 'tocar_brazo'
  | 'senalar'
  | 'tomar_manija'
  | 'sentado';

export interface ConversationBodyAction {
  id: ConversationBodyActionId;
  startSec: number;
  endSec: number;
  /** 0..1.5 (por defecto 1). */
  intensity?: number;
  /** Objetivo en el marco raíz del personaje (tocar_brazo, senalar, tomar_manija). */
  targetLocal?: Vec3Tuple;
  /** Mano usada (por defecto la dominante del temperamento). */
  hand?: 'L' | 'R';
  /**
   * HP2.2 — punto de la MANO (marco de la mano: muñeca en el origen, dedos −Y, palma −lado·X; metros) que debe caer
   * en `targetLocal` (p. ej. el centro de la manija frente a las falanges, o la superficie de la palma sobre un brazo).
   * Sin él, el objetivo es el centro de la palma sobre el eje del antebrazo (el objeto quedaría DENTRO de la mano).
   */
  grip?: Vec3Tuple;
  /** HP2.2 — normal deseada de la palma (marco raíz): se logra girando el antebrazo (pronación/supinación). */
  palmFacing?: Vec3Tuple;
  /**
   * HP2.2 — apoyar la palma sobre una CÁPSULA (p. ej. el brazo de otra persona; marco raíz): el punto de contacto se
   * elige en el contorno, a la altura `k` (0 = a, 1 = b), donde la palma puede quedar plana con giros de antebrazo y
   * muñeca dentro del rango fisiológico (en vez de forzar un punto que exigiría torcer la muñeca).
   */
  surface?: { a: Vec3Tuple; b: Vec3Tuple; radius: number; k: number };
  /** Dirección preferida del codo (marco raíz; x se multiplica por el lado). */
  pole?: [number, number, number];
}

export interface ConversationTemperament {
  /** 0..1 energía general (amplitud y velocidad de gestos). */
  energy: number;
  /** 0..1 nervios (respiración, cambios de peso, inquietud de dedos, mirada esquiva). */
  nervousness: number;
  /** 0..1 calidez (inclinación hacia el otro, cabeza ladeada, gestos abiertos). */
  warmth: number;
  /** 0..1 tamaño de los gestos de habla. */
  gestureScale: number;
  /** Mano dominante. */
  dominant: 'L' | 'R';
}

/** Temperamentos de referencia (Daniel nervioso, Elena tranquila y sonriente). */
export const CONVERSATION_TEMPERAMENTS = {
  daniel_nervioso: { energy: 0.62, nervousness: 0.78, warmth: 0.55, gestureScale: 0.72, dominant: 'R' },
  elena_tranquila: { energy: 0.48, nervousness: 0.12, warmth: 0.88, gestureScale: 0.6, dominant: 'R' },
  neutro: { energy: 0.5, nervousness: 0.3, warmth: 0.5, gestureScale: 0.5, dominant: 'R' },
} as const satisfies Record<string, ConversationTemperament>;

export interface ConversationBodyInput {
  t: number;
  seed: number;
  props: HumanComputedProportions;
  temperament: ConversationTemperament;
  /** El personaje está hablando (turno activo). */
  speaking: boolean;
  /** 0..1 energía de la voz en t (p. ej. fuerza del visema activo). */
  speechEnergy: number;
  /** Segundos desde el inicio del turno actual (o -1). */
  speechTime: number;
  /**
   * HP2.2: cues de la línea (visemas con tónicas, tiempos relativos a la línea). Con ellos los gestos se PLANIFICAN
   * por frases y se alinean con las sílabas tónicas (humanSpeechGestures). Pueden seguir pasándose ~0.9 s después de
   * terminar la línea (speaking = false, speechTime > duración) para que el gesto se retire en vez de saltar.
   */
  speechCues?: readonly SpeechProsodyCueLike[];
  /** La línea es una pregunta (cierra con palmas arriba). */
  speechQuestion?: boolean;
  /** El interlocutor está hablando. */
  listening: boolean;
  /** Cabeza del interlocutor en el marco raíz del personaje (orienta torso/IK). */
  partnerHeadLocal?: Vec3Tuple;
  actions: readonly ConversationBodyAction[];
  /** Altura del asiento si existe una acción 'sentado' (m). */
  seatHeight?: number;
}

export interface ConversationBodyOutput {
  pelvisPos: [number, number, number];
  joints: Partial<Record<HumanJointId, [number, number, number]>>;
  leftArmIK: Vec3Tuple | null;
  rightArmIK: Vec3Tuple | null;
  leftHandPose: HumanHandPoseId;
  rightHandPose: HumanHandPoseId;
  leftHandFingers: Partial<HumanFingerPose>;
  rightHandFingers: Partial<HumanFingerPose>;
  /** Canales faciales sugeridos por el cuerpo (respiración/suspiro/risa); se combinan con los de la escena. */
  face: HumanFaceChannels;
  /** Expresiones que el cuerpo aporta (risa, alivio del suspiro…), pesos 0..1. */
  expressionHints: Partial<Record<HumanExpressionId, number>>;
  /** Desvío de mirada sugerido (grados) — al pensar, al mirar el teléfono. */
  gazeOffsetDeg: { yaw: number; pitch: number };
  /** 0..1 cuánto debe mirar al interlocutor (0 = mira el teléfono, 1 = contacto visual). */
  partnerGaze: number;
  /** Peso de seguimiento de cabeza hacia el objetivo de mirada. */
  headFollow: number;
  /** El teléfono está en la mano (para el accesorio). */
  holdingPhone: boolean;
  /** Peso con que una acción/gesto ocupa cada brazo (0 = libre: la marcha puede balancearlo). */
  armActive: { L: number; R: number };
  /**
   * Objetivo final de la palma de cada mano (marco raíz) cuando una acción la usa (null si cuelga libre).
   * Sirve a la cámara (planos de manos) y a la utilería (teléfono, puertas).
   */
  handTargets: { L: Vec3Tuple | null; R: Vec3Tuple | null };
}

// ── utilidades ───────────────────────────────────────────────────────────────
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Envolvente 0..1 con entrada/salida suaves. */
export function actionEnvelope(t: number, start: number, end: number, attack = 0.45, release = 0.5): number {
  if (t <= start || t >= end) return 0;
  const a = Math.min(attack, (end - start) * 0.45);
  const r = Math.min(release, (end - start) * 0.45);
  return Math.min(smooth((t - start) / a), smooth((end - t) / r));
}

/** Ruido suave determinista (suma de senos con fases por semilla) en -1..1. */
function softNoise(t: number, seed: number, k: number, baseHz: number): number {
  const p1 = hash01(seed, k * 13 + 1) * Math.PI * 2;
  const p2 = hash01(seed, k * 13 + 2) * Math.PI * 2;
  const p3 = hash01(seed, k * 13 + 3) * Math.PI * 2;
  return (
    Math.sin(t * baseHz * 6.283 + p1) * 0.55 +
    Math.sin(t * baseHz * 2.17 * 6.283 + p2) * 0.3 +
    Math.sin(t * baseHz * 4.31 * 6.283 + p3) * 0.15
  );
}

/**
 * Cambios de peso irregulares: devuelve -1 (peso en pierna derecha) .. 1 (izquierda) con transiciones de ~0.9 s.
 * Intervalos 3–9 s (más cortos con nervios).
 */
export function evaluateWeightShift(t: number, seed: number, nervousness: number): number {
  const slot = lerp(7.5, 3.6, nervousness);
  const k = Math.floor(t / slot);
  const sideOf = (j: number) => (hash01(seed, j * 17 + 5) < 0.5 ? -1 : 1) * (0.55 + hash01(seed, j * 17 + 6) * 0.45);
  const startOf = (j: number) => j * slot + hash01(seed, j * 17 + 7) * slot * 0.6;
  // Valor anterior y transición hacia el actual
  let prev = sideOf(k - 1);
  let cur = sideOf(k);
  let s = startOf(k);
  if (t < s) {
    cur = prev;
    prev = sideOf(k - 2);
    s = startOf(k - 1);
  }
  const u = smooth((t - s) / 0.9);
  return lerp(prev, cur, u);
}

interface ArmTarget {
  ik: Vec3Tuple;
  /**
   * 'torso' (por defecto): el objetivo se definió respecto al cuerpo de pie y acompaña a la pelvis (sentarse,
   * agacharse, cambiar el peso). 'root': objetivo absoluto en el marco raíz (brazo del otro, manija, muslos).
   */
  anchor?: 'torso' | 'root';
  /** Dirección preferida del codo (marco raíz; x se multiplica por el lado). */
  pole?: [number, number, number];
  pose: HumanHandPoseId;
  fingers: Partial<HumanFingerPose>;
  weight: number;
  /** Punto de la mano (marco de la mano) que debe caer en `ik` (ver ConversationBodyAction.grip). */
  grip?: Vec3Tuple;
  /** Normal deseada de la palma (marco raíz), por giro del antebrazo. */
  palmFacing?: Vec3Tuple;
  /** Cápsula sobre la que se apoya la palma (ver ConversationBodyAction.surface). */
  surface?: { a: Vec3Tuple; b: Vec3Tuple; radius: number; k: number };
}

function addFingers(a: Partial<HumanFingerPose>, b: Partial<HumanFingerPose>, w: number): Partial<HumanFingerPose> {
  const keys: (keyof HumanFingerPose)[] = ['thumb', 'index', 'middle', 'ring', 'pinky', 'spread'];
  const out: Partial<HumanFingerPose> = {};
  for (const k of keys) {
    const va = a[k] ?? 0.25;
    const vb = b[k] ?? va;
    out[k] = va + (vb - va) * w;
  }
  return out;
}

const RELAXED_FINGERS: HumanFingerPose = { thumb: 0.3, index: 0.28, middle: 0.34, ring: 0.4, pinky: 0.46, spread: 0.18 };

const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();

/**
 * IK analítico exacto de dos huesos para la jerarquía real del rig: raíz → pelvis → columna → hombro → codo →
 * muñeca (el hombro cuelga de la COLUMNA). El objetivo (palma) está en el marco raíz; se lleva al marco de la
 * columna con su rotación real, se coloca el codo con un vector polar y se construye la rotación del hombro
 * que lleva el brazo de reposo (−Y, flexión del codo hacia +Z) a la configuración resuelta.
 * (El IK heurístico del rig no llegaba a objetivos cerca de la línea media: manos juntas, teléfono al pecho.)
 */
export function solveArmJointsExact(params: {
  side: 1 | -1;
  target: Vec3Tuple;
  pelvisPos: readonly [number, number, number];
  spineRot: readonly [number, number, number];
  props: HumanComputedProportions;
  pole?: readonly [number, number, number];
}): { shoulder: [number, number, number]; elbow: [number, number, number]; reached: boolean } {
  const { side, target, pelvisPos, spineRot, props: p } = params;
  const pelvisH = Math.max(0.11, p.torsoH * 0.28);
  // Objetivo en el marco de la columna
  _v.set(target.x - pelvisPos[0], target.y - pelvisPos[1] - pelvisH * 0.45, target.z - pelvisPos[2]);
  _q1.setFromEuler(_e.set(spineRot[0], spineRot[1], spineRot[2], 'XYZ')).invert();
  _v.applyQuaternion(_q1);
  const sx = side * p.shoulderHalfW * 0.88;
  const sy = p.torsoH * 0.852;
  const d = new THREE.Vector3(_v.x - sx, _v.y - sy, _v.z);
  const L1 = Math.max(0.08, p.upperArmLen);
  const L2 = Math.max(0.08, p.forearmLen + 0.055); // muñeca → centro de la palma
  const raw = d.length();
  const dist = THREE.MathUtils.clamp(raw, Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.985);
  const dn = d.clone().normalize();
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pole = params.pole ?? [0.5, -0.8, -0.35];
  const pv = new THREE.Vector3(side * pole[0], pole[1], pole[2]);
  pv.sub(dn.clone().multiplyScalar(pv.dot(dn)));
  if (pv.lengthSq() < 1e-6) pv.set(side, 0, 0).sub(dn.clone().multiplyScalar(dn.x * side));
  pv.normalize();
  const elbow = dn.clone().multiplyScalar(a).add(pv.multiplyScalar(h));
  const u = elbow.clone().normalize();
  const hand = dn.clone().multiplyScalar(dist);
  const f = hand.sub(elbow).normalize();
  const cosT = THREE.MathUtils.clamp(u.dot(f), -1, 1);
  const theta = Math.acos(cosT);
  const b = f.clone().sub(u.clone().multiplyScalar(cosT));
  if (b.lengthSq() < 1e-8) b.set(0, 0, 1).sub(u.clone().multiplyScalar(u.z));
  b.normalize();
  const yAxis = u.clone().negate();
  const xAxis = new THREE.Vector3().crossVectors(yAxis, b).normalize();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
  _m.makeBasis(xAxis, yAxis, zAxis);
  _e.setFromRotationMatrix(_m, 'XYZ');
  return {
    shoulder: [_e.x, _e.y, _e.z],
    elbow: [-THREE.MathUtils.clamp(theta, 0.04, 2.45), 0, 0],
    reached: raw <= (L1 + L2) * 0.985 + 0.01,
  };
}

const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
/** Rotación del antebrazo (marco raíz) con el mismo modelo jerárquico que solveArmJointsExact. */
function forearmQuat(spineRot: readonly number[], shoulder: readonly number[], elbow: readonly number[], out: THREE.Quaternion): THREE.Quaternion {
  out.setFromEuler(_e.set(spineRot[0]!, spineRot[1]!, spineRot[2]!, 'XYZ'));
  out.multiply(_qa.setFromEuler(_e.set(shoulder[0]!, shoulder[1]!, shoulder[2]!, 'XYZ')));
  out.multiply(_qa.setFromEuler(_e.set(elbow[0]!, elbow[1]!, elbow[2]!, 'XYZ')));
  return out;
}

/**
 * HP2.2 — cinemática directa del brazo (mismo modelo que solveArmJointsExact): hombro, codo y muñeca en el marco
 * raíz a partir de la pose. Permite a una producción saber dónde está REALMENTE el brazo de un personaje (p. ej. para
 * que la mano del otro se apoye en él) sin depender del rig.
 */
export function armChainFromPose(params: {
  side: 1 | -1;
  pelvisPos: readonly [number, number, number];
  spineRot: readonly [number, number, number];
  shoulderRot: readonly [number, number, number];
  elbowRot: readonly [number, number, number];
  props: HumanComputedProportions;
}): { shoulder: Vec3Tuple; elbow: Vec3Tuple; wrist: Vec3Tuple } {
  const { side, pelvisPos, spineRot, props: p } = params;
  const pelvisH = Math.max(0.11, p.torsoH * 0.28);
  const qs = new THREE.Quaternion().setFromEuler(new THREE.Euler(spineRot[0], spineRot[1], spineRot[2], 'XYZ'));
  const origin = new THREE.Vector3(pelvisPos[0], pelvisPos[1] + pelvisH * 0.45, pelvisPos[2]);
  const sh = new THREE.Vector3(side * p.shoulderHalfW * 0.88, p.torsoH * 0.852, 0).applyQuaternion(qs).add(origin);
  const qsh = qs.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...params.shoulderRot, 'XYZ')));
  const el = new THREE.Vector3(0, -Math.max(0.08, p.upperArmLen), 0).applyQuaternion(qsh).add(sh);
  const qf = qsh.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...params.elbowRot, 'XYZ')));
  const wr = new THREE.Vector3(0, -Math.max(0.08, p.forearmLen), 0).applyQuaternion(qf).add(el);
  const v = (x: THREE.Vector3): Vec3Tuple => ({ x: x.x, y: x.y, z: x.z });
  return { shoulder: v(sh), elbow: v(el), wrist: v(wr) };
}

/** Mezcla de rotaciones Euler (XYZ) por cuaterniones. */
function slerpEuler(a: readonly [number, number, number], b: readonly [number, number, number], w: number): [number, number, number] {
  _q1.setFromEuler(_e.set(a[0], a[1], a[2], 'XYZ'));
  _q2.setFromEuler(_e.set(b[0], b[1], b[2], 'XYZ'));
  _q1.slerp(_q2, clamp01(w));
  _e.setFromQuaternion(_q1, 'XYZ');
  return [_e.x, _e.y, _e.z];
}

/**
 * Evalúa la capa corporal conversacional en t.
 */
const _gesturePlanCache = new WeakMap<readonly SpeechProsodyCueLike[], { key: string; plan: SpeechGestureUnit[] }>();
function cachedGesturePlan(cues: readonly SpeechProsodyCueLike[], o: Parameters<typeof planSpeechGestures>[1]): SpeechGestureUnit[] {
  const key = `${o.seed}|${o.gestureScale}|${o.energy}|${o.warmth}|${o.nervousness}|${o.question ? 1 : 0}`;
  const hit = _gesturePlanCache.get(cues);
  if (hit && hit.key === key) return hit.plan;
  const plan = planSpeechGestures(cues, o);
  _gesturePlanCache.set(cues, { key, plan });
  return plan;
}

export function evaluateConversationBody(input: ConversationBodyInput): ConversationBodyOutput {
  const { t, seed, props: p, temperament: tm } = input;
  const nerv = tm.nervousness;
  const face: HumanFaceChannels = {};
  const expressionHints: Partial<Record<HumanExpressionId, number>> = {};
  let gazeYaw = 0;
  let gazePitch = 0;
  let partnerGaze = 1;
  let headFollow = 0.45 + tm.warmth * 0.15;
  let holdingPhone = false;

  const actionW = (id: ConversationBodyActionId) => {
    let w = 0;
    let act: ConversationBodyAction | undefined;
    for (const a of input.actions) {
      if (a.id !== id) continue;
      // Ataque/relajación por acción: los recorridos largos del brazo (mano a la nuca, ~170°) necesitan más tiempo
      const [att, rel] =
        id === 'sentado' ? [0.9, 1.0] : id === 'nuca' ? [0.95, 0.8] : id === 'tocar_brazo' ? [0.9, 0.8] : id === 'saludar' ? [0.55, 0.65] : [0.45, 0.5];
      const e = actionEnvelope(t, a.startSec, a.endSec, att, rel) * (a.intensity ?? 1);
      if (e > w) {
        w = e;
        act = a;
      }
    }
    return { w, act };
  };

  // ── 1. Respiración y microbalanceo ──
  const breathHz = lerp(0.22, 0.34, nerv);
  const breath = Math.sin(t * breathHz * 6.283 + hash01(seed, 91) * 6.283);
  const sway = softNoise(t, seed, 1, 0.07);
  const swayB = softNoise(t, seed, 2, 0.05);

  // ── 2. Cambios de peso ──
  const shift = evaluateWeightShift(t, seed, nerv) * (0.75 + nerv * 0.35);
  const sit = actionW('sentado');
  const standW = 1 - sit.w;

  // ── 3. Estado de habla / escucha ──
  const speakW = input.speaking ? 1 : 0;
  const energy = clamp01(input.speechEnergy);
  const listenW = input.listening && !input.speaking ? 1 : 0;
  const partner = input.partnerHeadLocal;
  const towardYaw = partner ? Math.atan2(partner.x, Math.max(0.05, partner.z)) : 0;

  // Pelvis: desplazamiento lateral hacia la pierna de apoyo + bajada leve
  let pelvisX = shift * 0.028 * standW + sway * 0.006;
  let pelvisY = p.hipY - Math.abs(shift) * 0.008 + breath * 0.002;
  let pelvisZ = swayB * 0.005;

  const J: Partial<Record<HumanJointId, [number, number, number]>> = {};
  const set = (k: HumanJointId, x: number, y: number, z: number) => {
    J[k] = [x, y, z];
  };

  // Torso: contrapeso del cambio de peso, inclinación hacia quien habla al escuchar (calidez)
  const leanIn = listenW * (0.025 + tm.warmth * 0.035) + speakW * 0.012;
  let spineX = 0.02 + leanIn + swayB * 0.012 + nerv * 0.01;
  let spineY = towardYaw * 0.16 + sway * 0.01;
  let spineZ = -shift * 0.035 * standW;
  let chestX = breath * (0.012 + nerv * 0.008);
  let chestY = towardYaw * 0.1;
  let chestZ = -shift * 0.02;
  let neckX = 0.02;
  let neckY = 0;
  let neckZ = 0;
  let headX = 0;
  let headY = 0;
  let headZ = 0;

  // Hombros relajados (los brazos cuelgan con leve abducción) y codos casi rectos
  let shL: [number, number, number] = [0.04 + sway * 0.02, 0.06, 0.15 + nerv * 0.02];
  let shR: [number, number, number] = [0.04 - sway * 0.02, -0.06, -0.15 - nerv * 0.02];
  let elL: [number, number, number] = [-0.16 - nerv * 0.08, 0, -0.03];
  let elR: [number, number, number] = [-0.16 - nerv * 0.08, 0, 0.03];
  let wrL: [number, number, number] = [0, 0, 0];
  let wrR: [number, number, number] = [0, 0, 0];

  // Piernas: pierna de apoyo recta, la libre con rodilla flexionada y cadera adelantada
  const loadL = clamp01(0.5 + shift * 0.5);
  const loadR = 1 - loadL;
  let hipL: [number, number, number] = [-0.04 * loadR, 0, 0.03 + 0.02 * loadL];
  let hipR: [number, number, number] = [-0.04 * loadL, 0, -0.03 - 0.02 * loadR];
  let kneeL: [number, number, number] = [0.03 + 0.13 * loadR, 0, 0];
  let kneeR: [number, number, number] = [0.03 + 0.13 * loadL, 0, 0];
  let ankleL: [number, number, number] = [-0.03 - 0.06 * loadR, 0, -0.03 * loadL];
  let ankleR: [number, number, number] = [-0.03 - 0.06 * loadL, 0, 0.03 * loadR];

  // Brazos por IK (marco raíz). null = rotaciones directas.
  const arm: { L: ArmTarget | null; R: ArmTarget | null } = { L: null, R: null };
  const hand: { L: HumanHandPoseId; R: HumanHandPoseId } = { L: 'relajada', R: 'relajada' };
  const fingers: { L: Partial<HumanFingerPose>; R: Partial<HumanFingerPose> } = {
    L: { ...RELAXED_FINGERS },
    R: { ...RELAXED_FINGERS },
  };
  // Dedos vivos: microvariación permanente
  for (const side of ['L', 'R'] as const) {
    const k = side === 'L' ? 3 : 4;
    const n = softNoise(t, seed, k, 0.18 + nerv * 0.25);
    fingers[side] = {
      thumb: 0.3 + n * 0.05,
      index: 0.26 + n * 0.07,
      middle: 0.33 + n * 0.06,
      ring: 0.4 + n * 0.05,
      pinky: 0.46 + n * 0.05,
      spread: 0.18 + n * 0.04,
    };
  }

  const shoulderY = p.shoulderY;
  const chestFrontZ = 0.2;
  const sideSign = (s: 'L' | 'R') => (s === 'L' ? 1 : -1);
  const blendArm = (s: 'L' | 'R', target: ArmTarget) => {
    const cur = arm[s];
    if (!cur || target.weight >= cur.weight) arm[s] = target;
  };
  // Capa de gestos de habla (se compone ANTES que las acciones)
  const gestureArm: { L: ArmTarget | null; R: ArmTarget | null } = { L: null, R: null };
  const gestureTo = (s: 'L' | 'R', target: ArmTarget) => {
    const cur = gestureArm[s];
    if (!cur || target.weight >= cur.weight) gestureArm[s] = target;
  };

  // ── 4. Gestos de habla (preparación → golpes → retracción) ──
  const cuesIn = input.speechCues;
  if (cuesIn && cuesIn.length > 0 && input.speechTime >= 0) {
    // HP2.2: gestos planificados por frase y alineados con las tónicas (peso pleno: la mano llega al espacio de gesto)
    const opts = { seed, gestureScale: tm.gestureScale, energy: tm.energy, warmth: tm.warmth, nervousness: nerv, question: input.speechQuestion };
    const plan = cachedGesturePlan(cuesIn, opts);
    const gf = evaluateSpeechGestures({
      plan,
      cues: cuesIn,
      t: input.speechTime,
      props: p,
      options: opts,
      dominant: tm.dominant,
      restHandsTogether: nerv > 0.5 ? 0.55 + (nerv - 0.5) * 0.6 : 0,
    });
    for (const s of ['L', 'R'] as const) {
      const a = gf[s];
      if (!a) continue;
      gestureTo(s, { ik: a.ik, palmFacing: a.palmFacing, pole: a.pole, pose: a.pose, fingers: a.fingers, weight: a.weight });
    }
    // El torso acompaña: se inclina en la tónica y gira levemente hacia la mano que gesticula
    const domSg = sideSign(tm.dominant);
    spineX += gf.accent * 0.014 * (0.5 + tm.gestureScale) * gf.activity + energy * 0.008 * speakW;
    chestY += domSg * 0.035 * gf.activity * tm.gestureScale;
    if (speakW > 0) {
      const av = evaluateThinkingAversion(t, seed + 7, true, 0.16 + nerv * 0.2);
      gazeYaw += av.yawDeg * av.weight;
      gazePitch += -av.pitchDeg * av.weight;
      partnerGaze = Math.min(partnerGaze, 1 - av.weight * 0.85);
    }
  } else if (speakW > 0 && input.speechTime >= 0) {
    const st = input.speechTime;
    const turnK = Math.floor((t - st) * 10);
    const both = hash01(seed, turnK + 41) < 0.35 + tm.energy * 0.2;
    const prep = smooth(st / 0.45);
    const g = tm.gestureScale * (0.55 + tm.energy * 0.45);
    // Golpe: sigue la energía de la voz con una oscilación corta (sílabas tónicas)
    const beat = energy * (0.6 + 0.4 * Math.sin(st * 6.6 + hash01(seed, turnK) * 6.283));
    // Peso del gesto: la mano sube al espacio de gesto durante el habla y se apoya en la energía de la voz.
    const lift = prep * (0.5 + 0.38 * smooth(energy * 1.4)) * (0.62 + 0.38 * tm.gestureScale) * (0.85 + tm.energy * 0.25);
    const dom = tm.dominant;
    for (const s of [dom, dom === 'L' ? 'R' : 'L'] as const) {
      const isDom = s === dom;
      if (!isDom && !both) continue;
      const sg = sideSign(s);
      const amp = isDom ? 1 : 0.7;
      const w = lift * amp;
      gestureTo(s, {
        ik: {
          x: sg * (0.11 + 0.05 * w + 0.02 * beat),
          y: p.hipY + 0.14 + 0.13 * w - beat * 0.035 * g,
          z: chestFrontZ + 0.08 * w + beat * 0.02,
        },
        pose: w > 0.35 ? 'abierta' : 'relajada',
        fingers: { thumb: 0.22, index: 0.12 + (1 - w) * 0.2, middle: 0.18, ring: 0.26, pinky: 0.32, spread: 0.32 * w + 0.12 },
        weight: w * 0.9,
      });
      // Muñeca acompaña el golpe
      const wr: [number, number, number] = [beat * 0.18 * g, 0, sg * beat * 0.1];
      if (s === 'L') wrL = wr;
      else wrR = wr;
    }
    // La cabeza marca los acentos (pequeño cabeceo) y el torso se activa
    headX += -beat * 0.035 * g;
    spineX += energy * 0.012;
    // Desvío de mirada al formular (más con nervios)
    const av = evaluateThinkingAversion(t, seed + 7, true, 0.16 + nerv * 0.2);
    gazeYaw += av.yawDeg * av.weight;
    gazePitch += -av.pitchDeg * av.weight;
    partnerGaze = Math.min(partnerGaze, 1 - av.weight * 0.85);
  }

  // ── 5. Escucha activa ──
  if (listenW > 0) {
    const nod = evaluateListeningNods(t, seed + 3, 0.6 + tm.warmth * 0.6);
    headX += nod;
    headZ += sideSign(hash01(seed, 7) < 0.5 ? 'L' : 'R') * (0.05 + tm.warmth * 0.05);
    face.browLift = (face.browLift ?? 0) + 0.06 * tm.warmth;
  }

  // ── 6. Acciones cotidianas ──
  // Ajustar ropa: ambas manos tiran del borde de la camisa (dos tirones), mirada abajo
  {
    const { w } = actionW('ajustar_ropa');
    if (w > 0) {
      const tug = Math.max(0, Math.sin(t * 7.5)) * 0.03;
      for (const s of ['L', 'R'] as const) {
        blendArm(s, {
          ik: { x: sideSign(s) * 0.13, y: p.hipY + 0.06 - tug, z: 0.15 },
          pose: 'agarre_pequeno',
          fingers: { thumb: 0.62, index: 0.7, middle: 0.74, ring: 0.76, pinky: 0.78, spread: 0.08 },
          weight: w * 1.2,
        });
      }
      spineX += 0.05 * w;
      headX += 0.18 * w;
      partnerGaze = Math.min(partnerGaze, 1 - w);
      gazePitch += -22 * w;
    }
  }
  // Mirar el teléfono: mano derecha frente al pecho, cabeza baja, mirada al aparato
  {
    const { w } = actionW('mirar_telefono');
    if (w > 0) {
      holdingPhone = true;
      blendArm('R', {
        ik: { x: -0.06, y: shoulderY - 0.2, z: 0.27 },
        pose: 'sujetar_telefono',
        fingers: { thumb: 0.35 + Math.max(0, Math.sin(t * 9)) * 0.15, index: 0.55, middle: 0.6, ring: 0.62, pinky: 0.66, spread: 0.1 },
        weight: w * 1.3,
      });
      blendArm('L', {
        ik: { x: 0.04, y: shoulderY - 0.24, z: 0.24 },
        pose: 'relajada',
        fingers: { thumb: 0.3, index: 0.4, middle: 0.45, ring: 0.5, pinky: 0.55, spread: 0.12 },
        weight: w * 0.6,
      });
      // HP2.2: supinación — la palma (y el dorso del teléfono) mira hacia la cara; la pantalla queda frente a los ojos.
      wrR = [0, -1.45 * w, 0];
      headX += 0.34 * w;
      neckX += 0.14 * w;
      partnerGaze = Math.min(partnerGaze, 1 - w);
      gazePitch += -30 * w;
      headFollow *= 1 - w;
    }
  }
  // Guardar el teléfono: la mano viaja del pecho al bolsillo trasero/lateral
  {
    const { w, act } = actionW('guardar_telefono');
    if (w > 0 && act) {
      const u = smooth((t - act.startSec) / Math.max(0.3, act.endSec - act.startSec));
      holdingPhone = u < 0.82;
      blendArm('R', {
        ik: {
          x: lerp(-0.06, -0.19, u),
          y: lerp(shoulderY - 0.2, p.hipY - 0.03, u),
          z: lerp(0.27, -0.02, u),
        },
        pose: u < 0.82 ? 'sujetar_telefono' : 'relajada',
        fingers: { thumb: 0.4, index: 0.55, middle: 0.6, ring: 0.62, pinky: 0.66, spread: 0.1 },
        weight: w * 1.3,
      });
      headX += 0.2 * w * (1 - u);
      spineY += -0.06 * w * u;
      partnerGaze = Math.min(partnerGaze, 1 - w * (1 - u));
    }
  }
  // Manos nerviosas: frente al abdomen, dedos que se frotan/tamborilean, hombros algo tensos
  {
    const { w } = actionW('manos_nerviosas');
    if (w > 0) {
      for (const s of ['L', 'R'] as const) {
        const sg = sideSign(s);
        const fid = Math.sin(t * (9 + (s === 'L' ? 1.3 : 0)) + (s === 'L' ? 0 : 1.7));
        blendArm(s, {
          ik: { x: sg * 0.035, y: p.hipY + 0.1 + fid * 0.006, z: 0.19 },
          pose: 'relajada',
          fingers: {
            thumb: 0.45 + fid * 0.2,
            index: 0.35 + Math.max(0, fid) * 0.35,
            middle: 0.4 + Math.max(0, -fid) * 0.3,
            ring: 0.5,
            pinky: 0.55,
            spread: 0.1,
          },
          weight: w * 1.1,
        });
      }
      shL = [shL[0], shL[1], shL[2] - 0.03 * w];
      shR = [shR[0], shR[1], shR[2] + 0.03 * w];
      chestX += -0.015 * w;
    }
  }
  // Manos juntas (tranquilas, entrelazadas a la altura de la cintura)
  {
    const { w } = actionW('manos_juntas');
    if (w > 0) {
      for (const s of ['L', 'R'] as const) {
        blendArm(s, {
          ik: { x: sideSign(s) * 0.025, y: p.hipY + 0.05, z: 0.16 },
          pose: 'entrelazar_manos',
          fingers: { thumb: 0.4, index: 0.55, middle: 0.58, ring: 0.6, pinky: 0.62, spread: 0.06 },
          weight: w,
        });
      }
    }
  }
  // Saludar: mano a la altura de la cabeza con vaivén de muñeca
  {
    const { w, act } = actionW('saludar');
    if (w > 0) {
      const s = act?.hand ?? tm.dominant;
      const sg = sideSign(s);
      blendArm(s, {
        ik: { x: sg * 0.27, y: p.headY - 0.02, z: 0.14 },
        pole: [0.8, -0.55, 0.05],
        pose: 'saludar',
        fingers: { thumb: 0.15, index: 0.05, middle: 0.05, ring: 0.08, pinky: 0.1, spread: 0.45 },
        weight: w * 1.4,
      });
      const wave = Math.sin(t * 10.5) * 0.32 * w;
      if (s === 'L') wrL = [0, 0, wave];
      else wrR = [0, 0, wave];
      headZ += sg * 0.06 * w;
    }
  }
  // Risa: rebotes de hombros/pecho que decaen, cabeza atrás y luego adelante
  {
    const { w, act } = actionW('risa');
    if (w > 0 && act) {
      const lt = t - act.startSec;
      const decay = Math.exp(-lt * 0.9);
      const bounce = Math.abs(Math.sin(lt * 15)) * decay;
      chestX += -bounce * 0.05 * w;
      spineX += (0.04 * Math.sin(Math.min(1, lt / 1.2) * Math.PI) - 0.03 * decay) * w;
      headX += (-0.12 * decay + 0.05) * w;
      shL = [shL[0], shL[1], shL[2] - bounce * 0.06 * w];
      shR = [shR[0], shR[1], shR[2] + bounce * 0.06 * w];
      expressionHints.risa = Math.max(expressionHints.risa ?? 0, w * (0.55 + decay * 0.45));
      face.cheekSquint = (face.cheekSquint ?? 0) + 0.35 * w;
    }
  }
  // Suspiro: inhalación (pecho y hombros suben) y exhalación lenta (bajan, cabeza cae un poco)
  {
    const { w, act } = actionW('suspiro');
    if (w > 0 && act) {
      const u = clamp01((t - act.startSec) / Math.max(0.6, act.endSec - act.startSec));
      const inhale = Math.sin(Math.min(1, u / 0.4) * Math.PI * 0.5);
      const exhale = smooth((u - 0.4) / 0.6);
      const rise = inhale * (1 - exhale);
      chestX += -0.06 * rise * w;
      shL = [shL[0], shL[1], shL[2] - 0.05 * rise * w];
      shR = [shR[0], shR[1], shR[2] + 0.05 * rise * w];
      headX += (0.1 * exhale - 0.06 * rise) * w;
      pelvisY += 0.004 * rise * w;
      face.lidUpper = (face.lidUpper ?? 0) + 0.25 * exhale * w;
      expressionHints.alivio = Math.max(expressionHints.alivio ?? 0, 0.5 * exhale * w);
    }
  }
  // Mano a la nuca (vergüenza simpática): la mano sube detrás del cuello, cabeza ladeada y baja
  {
    const { w, act } = actionW('nuca');
    if (w > 0) {
      const s = act?.hand ?? tm.dominant;
      const sg = sideSign(s);
      const rub = Math.sin(t * 6) * 0.012 * smooth((w - 0.6) / 0.4);
      // Trayectoria, no interpolación de extremos: brazo colgando → nuca son ~180° de hombro y la interpolación
      // esférica directa cambia de camino de golpe. La mano sube por delante del hombro (IK con peso creciente,
      // ~100° desde el reposo) y desde ahí viaja a la nuca con IK completa (continua en el objetivo).
      const viaW = smooth(w / 0.55);
      const toNeck = smooth((w - 0.4) / 0.6);
      const via = { x: sg * 0.2, y: p.shoulderY + 0.16, z: 0.12 }; // por delante y por encima del hombro (no lo cruza)
      const neck = { x: sg * 0.07, y: p.headY - 0.15 + rub, z: -0.07 };
      blendArm(s, {
        ik: { x: lerp(via.x, neck.x, toNeck), y: lerp(via.y, neck.y, toNeck), z: lerp(via.z, neck.z, toNeck) },
        pole: [0.85, 0.35 * toNeck - 0.4 * (1 - toNeck), 0.35 * toNeck - 0.2 * (1 - toNeck)],
        pose: 'apoyar_palma',
        fingers: { thumb: 0.25, index: 0.2, middle: 0.22, ring: 0.25, pinky: 0.3, spread: 0.2 },
        weight: viaW,
      });
      headX += 0.1 * w;
      headZ += -sg * 0.1 * w;
      partnerGaze = Math.min(partnerGaze, 1 - w * 0.6);
      gazePitch += -10 * w;
      gazeYaw += -sg * 8 * w;
    }
  }
  // Tocar el brazo del otro (gesto afectuoso): IK hacia el objetivo, palma abierta
  {
    const { w, act } = actionW('tocar_brazo');
    if (w > 0 && act?.targetLocal) {
      const s = act.hand ?? (act.targetLocal.x >= 0 ? 'L' : 'R');
      blendArm(s, {
        ik: act.targetLocal,
        anchor: 'root',
        grip: act.grip,
        palmFacing: act.palmFacing,
        surface: act.surface,
        pole: act.pole,
        pose: 'apoyar_palma',
        fingers: { thumb: 0.2, index: 0.12, middle: 0.14, ring: 0.18, pinky: 0.22, spread: 0.18 },
        weight: w * 1.5,
      });
      spineY += Math.atan2(act.targetLocal.x, Math.max(0.1, act.targetLocal.z)) * 0.18 * w;
      spineX += 0.03 * w;
    }
  }
  // Tomar una manija / empujar una puerta: agarre cilíndrico + inclinación del torso según la distancia
  {
    const { w, act } = actionW('tomar_manija');
    if (w > 0 && act?.targetLocal) {
      const s = act.hand ?? tm.dominant;
      const d = act.targetLocal;
      const horiz = Math.hypot(d.x - sideSign(s) * p.shoulderHalfW * 0.88, d.z);
      const lean = Math.min(0.16, Math.max(0, (horiz - 0.3) * 0.6));
      blendArm(s, {
        ik: d,
        anchor: 'root',
        grip: act.grip,
        palmFacing: act.palmFacing,
        pose: 'agarre_cilindrico',
        fingers: { thumb: 0.62, index: 0.7, middle: 0.74, ring: 0.76, pinky: 0.78, spread: 0.06 },
        weight: w * 1.6,
      });
      spineX += lean * w;
      spineY += Math.atan2(d.x, Math.max(0.1, d.z)) * 0.12 * w;
    }
  }
  // Señalar con suavidad
  {
    const { w, act } = actionW('senalar');
    if (w > 0 && act?.targetLocal) {
      const s = act.hand ?? tm.dominant;
      const d = act.targetLocal;
      const len = Math.hypot(d.x, d.y - shoulderY, d.z) || 1;
      const reach = 0.42;
      blendArm(s, {
        ik: {
          x: sideSign(s) * p.shoulderHalfW * 0.9 + (d.x / len) * reach * 0.9,
          y: shoulderY - 0.18 + ((d.y - shoulderY) / len) * reach * 0.5,
          z: (d.z / len) * reach,
        },
        pose: 'senalar',
        fingers: { thumb: 0.5, index: 0.02, middle: 0.85, ring: 0.9, pinky: 0.92, spread: 0.05 },
        weight: w * 1.3,
      });
    }
  }

  // ── 7. Sentado (banca): cinemática real de asiento + manos sobre los muslos ──
  if (sit.w > 0) {
    const seat = computeSeatedFurnitureKinematics({
      seatHeightMeters: input.seatHeight ?? 0.46,
      seatBackOffsetZ: -0.08,
      reclineRad: 0.04,
      thighLength: p.thighLength,
      shinLength: p.shinLength,
      footHeight: p.footHeight,
      pelvisHalfDepth: p.pelvisD * 0.5,
    });
    const a = sit.w;
    const anticip = Math.sin(a * Math.PI) * 0.22; // inclinación al sentarse/levantarse
    pelvisX = lerp(pelvisX, 0, a);
    pelvisY = lerp(pelvisY, seat.pelvisY, a);
    pelvisZ = lerp(pelvisZ, seat.pelvisZ, a);
    spineX = lerp(spineX, seat.spineRx + 0.06, a) + anticip;
    spineZ = lerp(spineZ, 0, a);
    hipL = [lerp(hipL[0], seat.hipRx, a), 0, lerp(hipL[2], 0.06, a)];
    hipR = [lerp(hipR[0], seat.hipRx, a), 0, lerp(hipR[2], -0.06, a)];
    kneeL = [lerp(kneeL[0], seat.kneeRx, a), 0, 0];
    kneeR = [lerp(kneeR[0], seat.kneeRx, a), 0, 0];
    ankleL = [lerp(ankleL[0], seat.ankleRx, a), 0, 0];
    ankleR = [lerp(ankleR[0], seat.ankleRx, a), 0, 0];
    // Manos descansando sobre los muslos (antebrazos sobre las piernas)
    const thighY = seat.pelvisY + 0.06;
    for (const s of ['L', 'R'] as const) {
      blendArm(s, {
        ik: { x: sideSign(s) * 0.12, y: thighY, z: seat.pelvisZ + 0.26 },
        anchor: 'root',
        pose: 'relajada',
        fingers: { thumb: 0.3, index: 0.3, middle: 0.34, ring: 0.38, pinky: 0.42, spread: 0.12 },
        weight: a * 0.95,
      });
    }
  }

  // ── Composición de brazos: IK analítico exacto, mezclado por cuaterniones desde la pose colgante ──
  const pelvisNow: [number, number, number] = [pelvisX, pelvisY, pelvisZ];
  const spineNow: [number, number, number] = [spineX, spineY, spineZ];
  // Los objetivos «de torso» se definieron con la pelvis de pie en (0, hipY, 0): acompañan su desplazamiento real
  const torsoShift = { x: pelvisX, y: pelvisY - p.hipY, z: pelvisZ };
  const handTargets: { L: Vec3Tuple | null; R: Vec3Tuple | null } = { L: null, R: null };
  // Dos capas: 1) gestos de habla desde el brazo colgante; 2) acciones desde la pose resultante (una acción que entra
  // —tocar, agarrar— parte del gesto en curso y lo reemplaza de forma continua, sin competir por peso).
  const composeArm = (s: 'L' | 'R', a: ArmTarget | null) => {
    if (!a) return;
    const wRaw = clamp01(a.weight);
    if (wRaw < 0.01) return;
    // HP2.2: apoyo sobre superficie → al llegar/retirarse la mano viaja por FUERA (despegue según la normal con IK
    // completa) y solo lejos de la superficie se mezcla con el reposo: la mezcla de articulaciones no la arrastra a través.
    const w = a.surface ? clamp01(wRaw / 0.4) : wRaw;
    const liftOff = a.surface ? (1 - clamp01((wRaw - 0.4) / 0.6)) * 0.09 : 0;
    const ik: Vec3Tuple =
      a.anchor === 'root' ? a.ik : { x: a.ik.x + torsoShift.x, y: a.ik.y + torsoShift.y, z: a.ik.z + torsoShift.z };
    handTargets[s] = ik;
    const sg = sideSign(s) as 1 | -1;
    const solve = (target: Vec3Tuple) =>
      solveArmJointsExact({ side: sg, target, pelvisPos: pelvisNow, spineRot: spineNow, props: p, pole: a.pole });
    let sol = solve(ik);
    // HP2.2: agarre real — el antebrazo gira para orientar la palma y el brazo se re-resuelve para que el punto de
    // agarre de la MANO (no el eje del antebrazo) caiga en el objeto. Converge en 3-4 iteraciones (offset de cm).
    let twist = 0;
    let bend = 0;
    if (a.grip || a.palmFacing) {
      const wr0 = s === 'L' ? wrL : wrR;
      const qf = new THREE.Quaternion();
      const qh = new THREE.Quaternion();
      for (let it = 0; it < 4; it++) {
        forearmQuat(spineNow, sol.shoulder, sol.elbow, qf);
        if (a.palmFacing) {
          const d = new THREE.Vector3(a.palmFacing.x, a.palmFacing.y, a.palmFacing.z).applyQuaternion(_qb.copy(qf).invert());
          // palma(φ, ψ) = Ry(φ)·Rz(ψ)·(−lado, 0, 0) = (−lado·cosψ·cosφ, −lado·sinψ, lado·cosψ·sinφ) = d:
          // φ = giro del antebrazo (pronación/supinación), ψ = flexión/extensión de la muñeca (rango fisiológico).
          d.normalize();
          twist = THREE.MathUtils.clamp(Math.atan2(sg * d.z, -sg * d.x) - wr0[1], -1.45, 1.45);
          bend = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(-sg * d.y, -1, 1)) - wr0[2], -1.0, 1.0);
        }
        if (!a.grip) break;
        qh.copy(qf).multiply(_qa.setFromEuler(_e.set(wr0[0], wr0[1] + twist, wr0[2] + bend, 'XYZ')));
        let goal = ik;
        if (a.surface) {
          // Contacto donde la normal de la superficie es opuesta a la palma ALCANZABLE (palma plana sobre la cápsula)
          const S = a.surface;
          const A = new THREE.Vector3(S.a.x, S.a.y, S.a.z);
          const ax = new THREE.Vector3(S.b.x, S.b.y, S.b.z).sub(A);
          const axisPt = A.clone().addScaledVector(ax, S.k);
          ax.normalize();
          const pn = new THREE.Vector3(-sg, 0, 0).applyQuaternion(qh);
          const nS = pn.addScaledVector(ax, -pn.dot(ax)).negate();
          if (nS.lengthSq() > 1e-6) {
            nS.normalize();
            const rr = S.radius + liftOff;
            goal = { x: axisPt.x + nS.x * rr, y: axisPt.y + nS.y * rr, z: axisPt.z + nS.z * rr };
          }
        }
        const off = new THREE.Vector3(a.grip.x, a.grip.y, a.grip.z).applyQuaternion(qh);
        const palmPt = new THREE.Vector3(0, -0.055, 0).applyQuaternion(qf);
        sol = solve({ x: goal.x - off.x + palmPt.x, y: goal.y - off.y + palmPt.y, z: goal.z - off.z + palmPt.z });
        if (it === 3) handTargets[s] = goal;
      }
      const wrNew: [number, number, number] = [wr0[0], wr0[1] + twist * w, wr0[2] + bend * w];
      if (s === 'L') wrL = wrNew;
      else wrR = wrNew;
    }
    if (s === 'L') {
      shL = slerpEuler(shL, sol.shoulder, w);
      elL = [lerp(elL[0], sol.elbow[0], w), 0, elL[2] * (1 - w)];
    } else {
      shR = slerpEuler(shR, sol.shoulder, w);
      elR = [lerp(elR[0], sol.elbow[0], w), 0, elR[2] * (1 - w)];
    }
    hand[s] = w > 0.4 ? a.pose : hand[s];
    fingers[s] = addFingers(fingers[s], a.fingers, w);
  };
  // Una acción que entra en un brazo que gesticula NO se interpola por rotación desde el gesto: dos poses de brazo
  // lejanas (p. ej. mano al frente → mano en la nuca, ~170°) hacen que la interpolación esférica cambie de camino
  // de golpe. Se secuencia: el gesto se retira durante el primer 30 % de la entrada de la acción y la acción parte
  // del brazo en reposo (continuo en ambos tramos). Con gesto débil (≈ reposo) se mezcla como siempre.
  // La secuenciación solo actúa en la medida en que las dos poses estén lejos (ángulo del hombro entre ambas
  // soluciones IK: < 70° mezcla directa, > 120° secuencia completa); el ángulo varía de forma continua.
  const targetOf = (a: ArmTarget): Vec3Tuple =>
    a.anchor === 'root' ? a.ik : { x: a.ik.x + torsoShift.x, y: a.ik.y + torsoShift.y, z: a.ik.z + torsoShift.z };
  for (const s of ['L', 'R'] as const) {
    const gA = gestureArm[s];
    const aA = arm[s];
    if (!gA || !aA) continue;
    const wa = clamp01(aA.weight);
    const sgn = sideSign(s) as 1 | -1;
    const solG = solveArmJointsExact({ side: sgn, target: targetOf(gA), pelvisPos: pelvisNow, spineRot: spineNow, props: p, pole: gA.pole });
    const solA = solveArmJointsExact({ side: sgn, target: targetOf(aA), pelvisPos: pelvisNow, spineRot: spineNow, props: p, pole: aA.pole });
    _q1.setFromEuler(_e.set(solG.shoulder[0], solG.shoulder[1], solG.shoulder[2], 'XYZ'));
    _q2.setFromEuler(_e.set(solA.shoulder[0], solA.shoulder[1], solA.shoulder[2], 'XYZ'));
    const far = smooth((_q1.angleTo(_q2) - 1.22) / 0.87);
    const k = smooth(clamp01(gA.weight) / 0.25) * far;
    const seq = smooth((wa - 0.3) / 0.7);
    gestureArm[s] = { ...gA, weight: gA.weight * (1 - far * smooth(wa / 0.3)) };
    arm[s] = { ...aA, weight: wa * (1 - k) + seq * k };
  }
  for (const layer of [gestureArm, arm]) for (const s of ['L', 'R'] as const) composeArm(s, layer[s]);
  const leftIK: Vec3Tuple | null = null;
  const rightIK: Vec3Tuple | null = null;

  set('spine', spineX, spineY, spineZ);
  set('chest', chestX, chestY, chestZ);
  set('neck', neckX, neckY, neckZ);
  set('head', headX, headY, headZ);
  set('shoulderL', ...shL);
  set('shoulderR', ...shR);
  set('elbowL', ...elL);
  set('elbowR', ...elR);
  set('wristL', ...wrL);
  set('wristR', ...wrR);
  set('hipL', ...hipL);
  set('hipR', ...hipR);
  set('kneeL', ...kneeL);
  set('kneeR', ...kneeR);
  set('ankleL', ...ankleL);
  set('ankleR', ...ankleR);

  return {
    pelvisPos: [pelvisX, pelvisY, pelvisZ],
    joints: J,
    leftArmIK: leftIK,
    rightArmIK: rightIK,
    leftHandPose: hand.L,
    rightHandPose: hand.R,
    leftHandFingers: fingers.L,
    rightHandFingers: fingers.R,
    face,
    expressionHints,
    gazeOffsetDeg: { yaw: gazeYaw, pitch: gazePitch },
    partnerGaze: clamp01(partnerGaze),
    headFollow: clamp01(headFollow),
    holdingPhone,
    armActive: {
      L: clamp01(Math.max(arm.L?.weight ?? 0, gestureArm.L?.weight ?? 0)),
      R: clamp01(Math.max(arm.R?.weight ?? 0, gestureArm.R?.weight ?? 0)),
    },
    handTargets,
  };
}
