/**
 * Biblioteca de gestos y estados faciales reutilizable (SILLA 04/07) — sirve a cualquier humano de la fábrica.
 *
 * Los gestos se planifican SOBRE EL CUERPO REAL: las muñecas se llevan con IK (`solveArm`) a objetivos medidos en
 * el propio rig (barbilla, costado de la cabeza, caderas, frente al pecho, dirección a señalar), así que valen para
 * un niño o un adulto alto sin retocar ángulos. La columna y la cabeza se suman a la pose base (de pie, sentado,
 * caminando). En tiempo de ejecución `applyGesture` mezcla con envolvente de ataque/relajación y movimiento
 * secundario (bombeo al celebrar, aplauso, rascarse).
 */
import * as THREE from 'three';
import type { HumanExpressionId, HumanHandPoseId, HumanJointId } from './humanTypes';
import type { HumanFaceChannels } from './humanFaceSolver';
import { applyBodyPose, solveArm, type BodyPose, type JointRot, type SeatRig, type V3 } from './humanSeatInteraction';

export type HumanGestureId = 'observar' | 'senalar' | 'sorpresa' | 'celebrar' | 'confusion' | 'orgullo' | 'aplaudir' | 'buscar' | 'palmada_frente' | 'martillar' | 'pulgar_arriba';
export const HUMAN_GESTURE_IDS: readonly HumanGestureId[] = ['observar', 'senalar', 'sorpresa', 'celebrar', 'confusion', 'orgullo', 'aplaudir', 'buscar', 'palmada_frente', 'martillar', 'pulgar_arriba'];
/** Golpes por segundo del gesto «martillar» por defecto; el golpe cae en local = (k + MARTILLAR_STRIKE_PHASE) / rate. */
export const MARTILLAR_STRIKE_PHASE = 0.78;

export const HUMAN_GESTURE_LABELS: Record<HumanGestureId, string> = {
  observar: 'Observar (mano en la barbilla)',
  senalar: 'Señalar',
  sorpresa: 'Sorpresa',
  celebrar: 'Celebrar (brazos arriba)',
  confusion: 'Confusión (rascarse la cabeza)',
  orgullo: 'Orgullo (manos en la cadera)',
  aplaudir: 'Aplaudir',
  buscar: 'Buscar (mano de visera, mira a los lados)',
  palmada_frente: 'Palmada en la frente (¡no puede ser!)',
  martillar: 'Martillar (mano derecha con herramienta)',
  pulgar_arriba: 'Pulgar arriba',
};

export interface GestureKeyPose {
  /** Rotaciones absolutas de brazos (sustituyen a las de la base con el peso del gesto). */
  arms: Partial<Record<HumanJointId, JointRot>>;
  /** Segunda pose de brazos para gestos cíclicos (aplauso abierto, rascado). */
  armsAlt?: Partial<Record<HumanJointId, JointRot>>;
  /** Suma sobre la base (tronco/cabeza). */
  additive: Partial<Record<HumanJointId, JointRot>>;
  handL?: HumanHandPoseId;
  handR?: HumanHandPoseId;
}

export interface GesturePlanOptions {
  /** Punto a señalar (espacio de la raíz del personaje). Por defecto, al frente a la altura del pecho. */
  pointTargetLocal?: V3;
  /** Sentado: el orgullo conserva las manos donde están (sin manos en la cadera). */
  seated?: boolean;
}

const ARM_JOINTS: readonly HumanJointId[] = ['shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR'];
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Planifica las poses clave de todos los gestos para un cuerpo y una pose base (determinista, ~ms). */
export function planGestureKeyPoses(rig: SeatRig, base: BodyPose, opts: GesturePlanOptions = {}): Record<HumanGestureId, GestureKeyPose> {
  applyBodyPose(rig, base);
  const J = rig.joints;
  const P = rig.proportions as unknown as { headH: number; upperArmLen: number; forearmLen: number };
  const W = (id: HumanJointId) => J[id].getWorldPosition(new THREE.Vector3());
  const head = W('head');
  const chest = W('chest');
  const pelvis = W('pelvis');
  const shL = W('shoulderL');
  const shR = W('shoulderR');
  const hh = P.headH;
  const reach = (P.upperArmLen + P.forearmLen) * 0.93;
  const baseArm = (s: 'L' | 'R'): [JointRot, JointRot] => [
    (base.joints[`shoulder${s}`] ?? [0, 0, 0]) as JointRot,
    (base.joints[`elbow${s}`] ?? [0, 0, 0]) as JointRot,
  ];
  const ik = (s: 'L' | 'R', wrist: THREE.Vector3, hint: THREE.Vector3, w = 0.25) => {
    applyBodyPose(rig, base);
    const [sh, el] = solveArm(rig, s, wrist, hint, baseArm(s), w);
    return { [`shoulder${s}`]: sh, [`elbow${s}`]: el, [`wrist${s}`]: [0, 0, 0] as JointRot } as Partial<Record<HumanJointId, JointRot>>;
  };
  const sideOut = (s: 'L' | 'R') => (s === 'L' ? 1 : -1);

  // señalar: brazo derecho extendido hacia el objetivo
  const tgt = opts.pointTargetLocal ? v(...opts.pointTargetLocal) : v(-0.2, chest.y + 0.05, 2);
  const dir = tgt.clone().sub(shR).normalize();
  const senalar = ik('R', shR.clone().addScaledVector(dir, reach), shR.clone().addScaledVector(dir, P.upperArmLen * 0.55).add(v(0, -0.06, 0)), 0.2);

  // observar: mano derecha a la barbilla, brazo izquierdo cruzado sosteniendo el codo
  const chin = head.clone().add(v(-0.005, -hh * 0.2, hh * 0.42));
  const obsR = ik('R', chin, v(chin.x - 0.05, chest.y - 0.2, chest.z + 0.16), 0.3);
  const obsL = ik('L', v(-0.03, chest.y - 0.24, chest.z + 0.17), v(0.2, chest.y - 0.3, chest.z + 0.05), 0.25);

  // sorpresa: manos abiertas a la altura del pecho, palmas al frente; el tronco retrocede
  const sorp = { ...ik('L', shL.clone().add(v(0.06, -0.1, 0.24)), shL.clone().add(v(0.16, -0.24, 0.04))), ...ik('R', shR.clone().add(v(-0.06, -0.1, 0.24)), shR.clone().add(v(-0.16, -0.24, 0.04))) };

  // confusión: mano derecha rasca el costado de la cabeza; izquierda con la palma arriba (encogerse)
  const scratch = head.clone().add(v(-hh * 0.42, hh * 0.18, -hh * 0.05));
  const confR = ik('R', scratch, v(-0.38, chest.y + 0.12, chest.z + 0.02), 0.35);
  const confRAlt = ik('R', scratch.clone().add(v(0, -0.03, 0.03)), v(-0.38, chest.y + 0.1, chest.z + 0.04), 0.35);
  const confL = ik('L', pelvis.clone().add(v(0.3, 0.16, 0.26)), pelvis.clone().add(v(0.24, 0.2, 0.0)), 0.3);

  // aplaudir: palmas juntas frente al pecho (y separadas para el ciclo)
  const clapZ = chest.z + 0.3;
  const clapY = chest.y - 0.02;
  const clapIn = { ...ik('L', v(0.025, clapY, clapZ), v(0.25, clapY - 0.18, chest.z + 0.06)), ...ik('R', v(-0.025, clapY, clapZ), v(-0.25, clapY - 0.18, chest.z + 0.06)) };
  const clapOut = { ...ik('L', v(0.14, clapY + 0.02, clapZ - 0.03), v(0.27, clapY - 0.18, chest.z + 0.04)), ...ik('R', v(-0.14, clapY + 0.02, clapZ - 0.03), v(-0.27, clapY - 0.18, chest.z + 0.04)) };

  // orgullo: puños en la cadera, codos afuera (de pie); sentado conserva las manos
  const hipW = Math.abs(W('hipL').x - W('hipR').x) * 0.5;
  const prideArms = opts.seated
    ? {}
    : {
        ...ik('L', pelvis.clone().add(v(hipW + 0.09, 0.1, -0.01)), v(hipW + 0.36, chest.y - 0.12, pelvis.z - 0.08), 0.4),
        ...ik('R', pelvis.clone().add(v(-hipW - 0.09, 0.1, -0.01)), v(-hipW - 0.36, chest.y - 0.12, pelvis.z - 0.08), 0.4),
      };

  // buscar: mano derecha de visera sobre las cejas (palma abajo); la izquierda descansa en la cadera
  const brow = head.clone().add(v(-0.01, hh * 0.2, hh * 0.62));
  const visorR = ik('R', brow, v(-0.34, chest.y + 0.08, chest.z + 0.12), 0.35);
  const restL = opts.seated ? {} : ik('L', pelvis.clone().add(v(hipW + 0.08, 0.1, 0.0)), v(hipW + 0.34, chest.y - 0.12, pelvis.z - 0.08), 0.4);

  // palmada en la frente: la palma derecha cubre la frente; cabeza vencida hacia la mano. El IK coloca la MUÑECA:
  // va delante de la cara a la altura de la nariz para que la palma (que sigue al antebrazo hacia arriba) caiga
  // sobre la frente; la cabeza, al vencerse ~0,36 rad, se apoya en ella.
  const palmWrist = head.clone().add(v(-0.02, -hh * 0.2, hh * 1.3));
  const palmR = ik('R', palmWrist, v(-0.3, chest.y - 0.06, chest.z + 0.2), 0.35);

  // martillar: arriba (detrás de la oreja) ↔ golpe al frente a la altura de la cintura; la izquierda sujeta la pieza
  const hamUp = ik('R', shR.clone().add(v(-0.1, 0.12, 0.06)), shR.clone().add(v(-0.26, -0.06, -0.12)), 0.3);
  const hamDown = ik('R', v(-0.08, pelvis.y + 0.14, chest.z + 0.42), shR.clone().add(v(-0.18, -0.3, 0.16)), 0.3);
  const holdL = ik('L', v(0.1, pelvis.y + 0.1, chest.z + 0.4), shL.clone().add(v(0.2, -0.3, 0.14)), 0.3);

  // pulgar arriba: antebrazo derecho vertical frente al pecho
  const thumbR = ik('R', shR.clone().add(v(0.02, -0.08, 0.34)), shR.clone().add(v(-0.12, -0.3, 0.12)), 0.3);

  // celebrar: brazos en V por encima de la cabeza (ángulos explícitos: fuera del rango de la IK de alcance)
  const up = (s: 'L' | 'R') => ({ [`shoulder${s}`]: [0.3, 0, 2.5 * sideOut(s)], [`elbow${s}`]: [-0.45, 0, 0], [`wrist${s}`]: [0, 0, 0] }) as Partial<Record<HumanJointId, JointRot>>;

  applyBodyPose(rig, base);
  return {
    senalar: { arms: senalar, additive: { chest: [0, -0.08, 0], head: [0, 0, 0] }, handR: 'senalar' },
    observar: { arms: { ...obsR, ...obsL }, additive: { spine: [0.08, 0, 0], chest: [0.07, 0, 0], neck: [0.08, 0, 0], head: [0.14, 0, 0.07] }, handR: 'relajada', handL: 'relajada' },
    sorpresa: { arms: sorp, additive: { spine: [-0.07, 0, 0], chest: [-0.05, 0, 0], head: [-0.12, 0, 0] }, handL: 'abierta', handR: 'abierta' },
    confusion: { arms: { ...confR, ...confL }, armsAlt: { ...confRAlt, ...confL }, additive: { head: [0.04, 0, 0.16], neck: [0, 0, 0.05] }, handR: 'relajada', handL: 'abierta' },
    aplaudir: { arms: clapOut, armsAlt: clapIn, additive: { chest: [0.03, 0, 0] }, handL: 'abierta', handR: 'abierta' },
    orgullo: { arms: prideArms, additive: { spine: [-0.09, 0, 0], chest: [-0.07, 0, 0], head: [-0.14, 0, 0] }, handL: opts.seated ? undefined : 'puno', handR: opts.seated ? undefined : 'puno' },
    celebrar: { arms: { ...up('L'), ...up('R') }, additive: { spine: [-0.05, 0, 0], head: [-0.16, 0, 0] }, handL: 'puno', handR: 'puno' },
    buscar: { arms: { ...visorR, ...restL }, additive: { chest: [-0.02, 0, 0], head: [-0.06, 0, 0] }, handR: 'abierta', handL: opts.seated ? undefined : 'puno' },
    palmada_frente: { arms: palmR, additive: { spine: [0.06, 0, 0], chest: [0.05, 0, 0], neck: [0.14, 0, 0], head: [0.22, 0, 0] }, handR: 'abierta' },
    martillar: { arms: { ...hamUp, ...holdL }, armsAlt: { ...hamDown, ...holdL }, additive: { spine: [0.12, 0, 0], chest: [0.08, 0, 0], head: [0.2, 0, 0] }, handR: 'sujetar_herramienta', handL: 'agarre_pequeno' },
    pulgar_arriba: { arms: thumbR, additive: { head: [-0.05, 0, 0.06] }, handR: 'pulgar_arriba' },
  };
}

const smooth = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** Envolvente 0..1 de un gesto de duración `dur` (ataque y relajación suaves; nunca salta). */
export function gestureEnvelope(local: number, dur: number, attack = 0.35, release = 0.45): number {
  if (local <= 0 || local >= dur) return 0;
  const a = Math.min(attack, dur * 0.45);
  const r = Math.min(release, dur * 0.45);
  return smooth(local / a) * (1 - smooth((local - (dur - r)) / r));
}

export interface GestureApplication {
  pose: BodyPose;
  handL?: HumanHandPoseId;
  handR?: HumanHandPoseId;
}

/** Ciclo del martillo (0 = arriba, 1 = golpe): sube despacio, baja de golpe en la fase MARTILLAR_STRIKE_PHASE. */
function hammerCycle(ph: number): number {
  const s0 = MARTILLAR_STRIKE_PHASE - 0.14;
  if (ph < s0) return 0.85 * (1 - smooth(ph / s0)); // levanta (desde el rebote)
  if (ph < MARTILLAR_STRIKE_PHASE) return smooth((ph - s0) / 0.14) ** 2; // baja con aceleración
  return 1 - 0.15 * smooth((ph - MARTILLAR_STRIKE_PHASE) / (1 - MARTILLAR_STRIKE_PHASE)); // rebote
}

/** Mezcla un gesto sobre una pose base con peso `w` y movimiento secundario según el tiempo local. */
export function applyGesture(base: BodyPose, id: HumanGestureId, key: GestureKeyPose, w: number, local: number, opts: { rateHz?: number } = {}): GestureApplication {
  if (w <= 1e-4) return { pose: base };
  const joints = { ...base.joints };
  // ciclo: aplauso (por defecto 3,2 golpes/s; palmas juntas en local = (k + ½)/rate), rascado ~4 Hz
  const rate = opts.rateHz ?? 3.2;
  const cyc =
    id === 'aplaudir'
      ? Math.abs(Math.sin(local * Math.PI * rate))
      : id === 'confusion'
        ? 0.5 + 0.5 * Math.sin(local * Math.PI * 8)
        : id === 'martillar'
          ? hammerCycle((local * (opts.rateHz ?? 1.8)) % 1)
          : 0;
  for (const j of ARM_JOINTS) {
    const a = key.arms[j];
    if (!a) continue;
    const alt = key.armsAlt?.[j];
    const tgt: JointRot = alt ? [a[0] + (alt[0] - a[0]) * cyc, a[1] + (alt[1] - a[1]) * cyc, a[2] + (alt[2] - a[2]) * cyc] : [a[0], a[1], a[2]];
    if (id === 'celebrar') {
      // bombeo de puños (2 por segundo) amortiguado
      const pump = Math.sin(local * Math.PI * 4) * 0.12 * w;
      if (j.startsWith('shoulder')) tgt[2] += pump * Math.sign(tgt[2]);
      if (j.startsWith('elbow')) tgt[0] -= Math.abs(pump) * 1.4;
    }
    const b = (joints[j] ?? [0, 0, 0]) as JointRot;
    joints[j] = [b[0] + (tgt[0] - b[0]) * w, b[1] + (tgt[1] - b[1]) * w, b[2] + (tgt[2] - b[2]) * w];
  }
  for (const [j, d] of Object.entries(key.additive) as [HumanJointId, JointRot][]) {
    const b = (joints[j] ?? [0, 0, 0]) as JointRot;
    joints[j] = [b[0] + d[0] * w, b[1] + d[1] * w, b[2] + d[2] * w];
  }
  if (id === 'buscar') {
    // barrido de la mirada: izquierda → derecha → izquierda (0,45 Hz), repartido entre pecho, cuello y cabeza
    const yaw = Math.sin(local * Math.PI * 0.9) * 0.55 * w;
    for (const [j, f] of [['chest', 0.25], ['neck', 0.35], ['head', 0.4]] as const) {
      const b = (joints[j] ?? [0, 0, 0]) as JointRot;
      joints[j] = [b[0], b[1] + yaw * f, b[2]];
    }
  }
  if (id === 'martillar') {
    // el tronco acompaña el golpe
    const b = (joints.spine ?? [0, 0, 0]) as JointRot;
    joints.spine = [b[0] + 0.06 * cyc * w, b[1], b[2]];
  }
  return { pose: { pelvisPos: base.pelvisPos, joints }, handL: w > 0.45 ? key.handL : undefined, handR: w > 0.45 ? key.handR : undefined };
}

// ───────────────────────────── estados faciales ─────────────────────────────

export type HumanMoodId = 'neutral' | 'curiosidad' | 'concentracion' | 'confusion' | 'sorpresa' | 'satisfaccion' | 'orgullo_exagerado' | 'fastidio';
export const HUMAN_MOOD_IDS: readonly HumanMoodId[] = ['neutral', 'curiosidad', 'concentracion', 'confusion', 'sorpresa', 'satisfaccion', 'orgullo_exagerado', 'fastidio'];

/** Cada estado = mezcla de expresiones del rig facial + canales directos (cejas, párpados, mentón) sin abrir la boca. */
export const HUMAN_MOODS: Record<HumanMoodId, { blend: Partial<Record<HumanExpressionId, number>>; face: Partial<HumanFaceChannels> }> = {
  neutral: { blend: { neutral: 1 }, face: {} },
  curiosidad: { blend: { curiosidad: 0.85 }, face: { browL: 0.25, browR: 0.05, lidUpper: 0.12 } },
  concentracion: { blend: { concentracion: 0.8, determinacion: 0.25 }, face: { browFurrow: 0.35, lidLower: 0.25, press: 0.3 } },
  confusion: { blend: { confusion: 0.85 }, face: { browL: 0.35, browR: -0.15, browFurrow: 0.2 } },
  sorpresa: { blend: { sorpresa: 0.75, asombro: 0.25 }, face: { lidUpper: 0.3, browLift: 0.45 } },
  satisfaccion: { blend: { sonrisa_leve: 0.75, alivio: 0.3 }, face: { lidLower: 0.15 } },
  orgullo_exagerado: { blend: { sonrisa: 0.9, determinacion: 0.3 }, face: { chinRaise: 0.35, browLift: 0.2, lidLower: 0.2 } },
  fastidio: { blend: { frustracion: 0.6, cansancio: 0.35 }, face: { browFurrow: 0.45, lidLower: 0.3, lidUpper: 0.2, press: 0.35 } },
};

/** Mezcla ponderada de estados (los pesos se normalizan si suman > 1). Boca cerrada: sin visemas. */
export function blendMoods(list: readonly { mood: HumanMoodId; w: number }[]): { blend: Partial<Record<HumanExpressionId, number>>; face: Partial<HumanFaceChannels> } {
  const tot = list.reduce((a, m) => a + Math.max(0, m.w), 0);
  const k = tot > 1 ? 1 / tot : 1;
  const blend: Partial<Record<HumanExpressionId, number>> = {};
  const face: Record<string, number> = {};
  for (const { mood, w } of list) {
    const ww = Math.max(0, w) * k;
    if (ww <= 0) continue;
    const m = HUMAN_MOODS[mood];
    for (const [e, x] of Object.entries(m.blend)) blend[e as HumanExpressionId] = (blend[e as HumanExpressionId] ?? 0) + x! * ww;
    for (const [c, x] of Object.entries(m.face)) face[c] = (face[c] ?? 0) + (x as number) * ww;
  }
  return { blend, face: face as Partial<HumanFaceChannels> };
}
