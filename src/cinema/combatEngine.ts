/**
 * CINEMATIC COMBAT ENGINE 1.0 + SYNCHRONIZED MULTI-ACTOR INTERACTION SYSTEM
 * Pedro Unified Studio — Human Evolution 2.0
 *
 * Sistema permanente y reutilizable de coreografía de acción y actuación física corporal
 * compatible con CUALQUIER personaje de Human Evolution (Mateo, Bruno, Elena, Daniel, Pedro y personalizados).
 *
 * Principios biomecánicos:
 * - Coordinación de cuerpo completo (pelvis, columna, pecho, hombros, brazos, caderas, rodillas, pies).
 * - Anticipación, aceleración, punto de impacto, recuperación y seguimiento.
 * - Transferencia de peso realista y postura progresiva de manos (dedos con transición gradual).
 * - Fatiga acumulativa, intensidad, velocidad y estilización configurables.
 * - Sincronización espacial y temporal entre dos actores (atacante y defensor).
 */

import type {
  HumanComputedProportions,
  HumanExpressionId,
  HumanFingerPose,
  HumanHandPoseId,
  HumanJointId,
  HumanLocomotionModeId,
  HumanVisemeId,
} from '../humanStudio/humanTypes';
import type { PhysicalActorFrame } from '../humanStudio/humanAnimationEngine';
import { computeGroundedPelvisY } from '../humanStudio/humanIK';
import { evaluateControlledBodyFall } from '../physics/worldPhysics';

export type CombatActionId =
  | 'guardia_defensiva'
  | 'jab_rapido'
  | 'golpe_cruzado'
  | 'gancho_lateral'
  | 'bloqueo_alto'
  | 'bloqueo_cruzado'
  | 'esquiva_lateral'
  | 'esquiva_atras'
  | 'patada_frontal'
  | 'empujon_pecho'
  | 'retroceso_impacto'
  | 'tropezar_caer'
  | 'levantarse_cansado'
  | 'quitarse_chamarra'
  | 'sentado_agotado'
  | 'ayudar_levantarse_duo';

export interface CombatActionSpec {
  id: CombatActionId;
  label: string;
  category: 'guardia' | 'ataque' | 'defensa' | 'reaccion' | 'actuacion';
  defaultDurationSec: number;
  apexNormalized: number; // 0..1 moment of peak impact / contact
  description: string;
  reusableOnAllHumans: true;
}

export const COMBAT_ACTION_CATALOG: readonly CombatActionSpec[] = [
  {
    id: 'guardia_defensiva',
    label: 'Guardia defensiva',
    category: 'guardia',
    defaultDurationSec: 2.0,
    apexNormalized: 0.5,
    description: 'Postura equilibrada de combate con peso bajo, guardia activa y respiración viva.',
    reusableOnAllHumans: true,
  },
  {
    id: 'jab_rapido',
    label: 'Jab rápido',
    category: 'ataque',
    defaultDurationSec: 0.65,
    apexNormalized: 0.42,
    description: 'Golpe directo rápido con proyección de hombro, giro de cadera y guardia protegida.',
    reusableOnAllHumans: true,
  },
  {
    id: 'golpe_cruzado',
    label: 'Golpe cruzado potente',
    category: 'ataque',
    defaultDurationSec: 0.85,
    apexNormalized: 0.48,
    description: 'Directo trasero con anticipación, torsión completa de torso y recuperación controlada.',
    reusableOnAllHumans: true,
  },
  {
    id: 'gancho_lateral',
    label: 'Gancho lateral cinematográfico',
    category: 'ataque',
    defaultDurationSec: 0.9,
    apexNormalized: 0.5,
    description: 'Gancho amplio legible en plano general con pivote de cadera y seguimiento.',
    reusableOnAllHumans: true,
  },
  {
    id: 'bloqueo_alto',
    label: 'Bloqueo alto con antebrazo',
    category: 'defensa',
    defaultDurationSec: 0.72,
    apexNormalized: 0.46,
    description: 'Defensa firme elevando antebrazo y absorbiendo energía con flexión de rodillas.',
    reusableOnAllHumans: true,
  },
  {
    id: 'bloqueo_cruzado',
    label: 'Bloqueo cruzado / desvío',
    category: 'defensa',
    defaultDurationSec: 0.75,
    apexNormalized: 0.45,
    description: 'Desvío lateral con palma y antebrazo redirigiendo la trayectoria del ataque.',
    reusableOnAllHumans: true,
  },
  {
    id: 'esquiva_lateral',
    label: 'Esquiva lateral (slip)',
    category: 'defensa',
    defaultDurationSec: 0.7,
    apexNormalized: 0.48,
    description: 'Desplazamiento de cabeza y torso fuera de línea con flexión baja de rodillas.',
    reusableOnAllHumans: true,
  },
  {
    id: 'esquiva_atras',
    label: 'Esquiva hacia atrás',
    category: 'defensa',
    defaultDurationSec: 0.75,
    apexNormalized: 0.46,
    description: 'Inclinación rápida hacia atrás con transferencia de peso al pie trasero.',
    reusableOnAllHumans: true,
  },
  {
    id: 'patada_frontal',
    label: 'Patada frontal de empuje',
    category: 'ataque',
    defaultDurationSec: 0.95,
    apexNormalized: 0.48,
    description: 'Patada controlada con elevación de rodilla, extensión, equilibrio en pierna de apoyo y retorno.',
    reusableOnAllHumans: true,
  },
  {
    id: 'empujon_pecho',
    label: 'Empujón al pecho (2 manos)',
    category: 'ataque',
    defaultDurationSec: 0.85,
    apexNormalized: 0.45,
    description: 'Empuje firme con ambas palmas e impulso desde las piernas y cadera.',
    reusableOnAllHumans: true,
  },
  {
    id: 'retroceso_impacto',
    label: 'Retroceso tras impacto',
    category: 'reaccion',
    defaultDurationSec: 0.95,
    apexNormalized: 0.35,
    description: 'Reacción corporal completa al recibir un golpe o empujón recuperando el equilibrio.',
    reusableOnAllHumans: true,
  },
  {
    id: 'tropezar_caer',
    label: 'Tropezar y caer al suelo',
    category: 'reaccion',
    defaultDurationSec: 1.55,
    apexNormalized: 0.55,
    description: 'Pérdida progresiva de equilibrio y caída física controlada sobre concreto.',
    reusableOnAllHumans: true,
  },
  {
    id: 'levantarse_cansado',
    label: 'Levantarse cansado del suelo',
    category: 'actuacion',
    defaultDurationSec: 2.3,
    apexNormalized: 0.65,
    description: 'Incorporación lenta apoyando manos y rodilla con peso real y fatiga visible.',
    reusableOnAllHumans: true,
  },
  {
    id: 'quitarse_chamarra',
    label: 'Quitarse chamarra y dejarla',
    category: 'actuacion',
    defaultDurationSec: 3.4,
    apexNormalized: 0.56,
    description: 'Actuación física natural: retirar chamarra de hombros y colocarla sobre una caja.',
    reusableOnAllHumans: true,
  },
  {
    id: 'sentado_agotado',
    label: 'Sentado agotado contra caja',
    category: 'actuacion',
    defaultDurationSec: 4.0,
    apexNormalized: 0.5,
    description: 'Postura sentada en suelo recargada contra una caja con respiración agitada y comedia.',
    reusableOnAllHumans: true,
  },
  {
    id: 'ayudar_levantarse_duo',
    label: 'Ayudarse a levantar (dúo)',
    category: 'actuacion',
    defaultDurationSec: 2.4,
    apexNormalized: 0.48,
    description: 'Agarre mutuo de mano y tracción coordinada para ponerse de pie juntos.',
    reusableOnAllHumans: true,
  },
];

export interface CombatEvaluationOptions {
  intensity?: number; // 0.4..1.5 (default 1.0)
  exaggeration?: number; // 0.5..1.5 (default 1.0)
  fatigue?: number; // 0..1 (default 0)
  mirrored?: boolean; // swap left/right side
  expressionOverride?: HumanExpressionId;
  expressionWeight?: number;
  viseme?: HumanVisemeId;
  visemeStrength?: number;
  gazeYawDeg?: number;
  gazePitchDeg?: number;
  locomotionOverride?: HumanLocomotionModeId;
}

export interface CombatActorFrame extends PhysicalActorFrame {
  rootOffsetLocal: [number, number, number];
  rootYawOffsetRad: number;
  leftFingerOverride?: Partial<HumanFingerPose>;
  rightFingerOverride?: Partial<HumanFingerPose>;
  impactApexWeight: number; // 0..1 peak around contact moment
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Asymmetric bell curve: fast rise to apex, organic recovery */
function strikeBell(u: number, riseStart: number, apex: number, fallEnd: number): number {
  if (u <= riseStart || u >= fallEnd) return 0;
  if (u < apex) {
    const k = (u - riseStart) / Math.max(1e-4, apex - riseStart);
    return 1 - Math.pow(1 - k, 3);
  }
  const k = (u - apex) / Math.max(1e-4, fallEnd - apex);
  return Math.pow(1 - k, 2.1);
}

function createEmptyJoints(): Partial<Record<HumanJointId, [number, number, number]>> {
  return {
    pelvis: [0, 0, 0],
    spine: [0, 0, 0],
    chest: [0, 0, 0],
    neck: [0, 0, 0],
    head: [0, 0, 0],
    shoulderL: [0.02, 0, 0.16],
    elbowL: [-0.08, 0, -0.04],
    wristL: [0, 0, 0],
    shoulderR: [0.02, 0, -0.16],
    elbowR: [-0.08, 0, 0.04],
    wristR: [0, 0, 0],
    hipL: [0, 0, 0],
    kneeL: [0, 0, 0],
    ankleL: [0, 0, 0],
    hipR: [0, 0, 0],
    kneeR: [0, 0, 0],
    ankleR: [0, 0, 0],
  };
}

function mirrorJoints(
  joints: Partial<Record<HumanJointId, [number, number, number]>>
): Partial<Record<HumanJointId, [number, number, number]>> {
  const swapPair = (a: HumanJointId, b: HumanJointId) => {
    const va = joints[a] ?? [0, 0, 0];
    const vb = joints[b] ?? [0, 0, 0];
    joints[a] = [vb[0], -vb[1], -vb[2]];
    joints[b] = [va[0], -va[1], -va[2]];
  };
  for (const center of ['pelvis', 'spine', 'chest', 'neck', 'head'] as HumanJointId[]) {
    const v = joints[center];
    if (v) joints[center] = [v[0], -v[1], -v[2]];
  }
  swapPair('shoulderL', 'shoulderR');
  swapPair('elbowL', 'elbowR');
  swapPair('wristL', 'wristR');
  swapPair('hipL', 'hipR');
  swapPair('kneeL', 'kneeR');
  swapPair('ankleL', 'ankleR');
  return joints;
}

/**
 * Evaluates any of the 16 reusable Combat & Physical Acting clips at normalized progress `u` (0..1)
 * and continuous clock `timeSec` (for breathing/fatigue micro-motion).
 */
export function evaluateCombatAction(
  actionId: CombatActionId,
  progress: number,
  timeSec: number,
  props: HumanComputedProportions,
  options?: CombatEvaluationOptions
): CombatActorFrame {
  const u = clamp(progress, 0, 1);
  const intensity = clamp(options?.intensity ?? 1.0, 0.4, 1.5);
  const exag = clamp(options?.exaggeration ?? 1.0, 0.5, 1.5);
  const fatigue = clamp(options?.fatigue ?? 0, 0, 1);
  const amp = intensity * exag;

  const j = createEmptyJoints();
  let pelvisY = props.hipY;
  let pelvisX = 0;
  let pelvisZ = 0;
  let rootOffsetLocal: [number, number, number] = [0, 0, 0];
  let rootYawOffsetRad = 0;
  let leftHandPose: HumanHandPoseId = 'puno';
  let rightHandPose: HumanHandPoseId = 'puno';
  let leftFingerOverride: Partial<HumanFingerPose> | undefined;
  let rightFingerOverride: Partial<HumanFingerPose> | undefined;
  let expression: HumanExpressionId = 'concentracion';
  let expressionWeight = 0.78;
  let impactApexWeight = 0;
  let grounded = true;

  // Heavy breathing & shoulder drop scaling with fatigue
  const breathFreq = 2.2 + fatigue * 3.4;
  const breathAmp = 0.015 + fatigue * 0.055;
  const breathWave = Math.sin(timeSec * breathFreq);

  // Baseline athletic combat guard (used as start/end anchor for combat strikes & defenses)
  const applyGuardBase = (weight = 1) => {
    const bob = Math.sin(timeSec * (2.9 - fatigue * 1.0)) * (0.018 * (1 - fatigue * 0.35));
    const sway = Math.sin(timeSec * (1.45 - fatigue * 0.4)) * 0.032;
    const fatigueDroop = fatigue * 0.17;
    j.pelvis = [0.06 * weight, (-0.34 + sway * 1.2) * weight, (0.02 + sway * 0.5) * weight];
    j.spine = [(0.11 + fatigueDroop) * weight + breathWave * breathAmp, (0.14 - sway * 0.6) * weight, -sway * 0.35 * weight];
    j.chest = [(0.06 + fatigueDroop * 0.55) * weight + breathWave * breathAmp * 0.9, 0.12 * weight, 0];
    j.neck = [-0.07 * weight, 0.08 * weight, 0];
    j.head = [(-0.07 - fatigueDroop * 0.55) * weight, 0.1 * weight, 0];

    // Lead left guard arm & rear right guard arm (slight organic bounce)
    const armBob = bob * 1.8;
    j.shoulderL = [(-0.78 + fatigueDroop * 0.8 + armBob) * weight, 0.28 * weight, 0.28 * weight];
    j.elbowL = [(-1.42 - armBob * 0.8) * weight, 0.18 * weight, -0.18 * weight];
    j.wristL = [0.08 * weight, 0, 0.1 * weight];
    j.shoulderR = [(-0.62 + fatigueDroop * 0.9 - armBob * 0.6) * weight, -0.32 * weight, -0.26 * weight];
    j.elbowR = [(-1.62 + armBob * 0.5) * weight, -0.22 * weight, 0.18 * weight];
    j.wristR = [0.08 * weight, 0, -0.1 * weight];

    // Athletic staggered stance (left foot forward, right foot back)
    j.hipL = [(-0.32 - bob * 1.2) * weight, -0.06 * weight, 0.08 * weight];
    j.kneeL = [(0.46 + bob * 1.8) * weight, 0, 0];
    j.ankleL = [(-0.14 - bob * 0.6) * weight, 0, 0];
    j.hipR = [(0.22 - bob * 0.9) * weight, 0.14 * weight, -0.1 * weight];
    j.kneeR = [(0.34 + bob * 1.4) * weight, 0, 0];
    j.ankleR = [(-0.22 - bob * 0.5) * weight, 0, 0];

    pelvisX += sway * 0.65 * weight;
    pelvisY = props.hipY - (0.068 + fatigue * 0.024) * weight + bob * weight;
  };

  switch (actionId) {
    case 'guardia_defensiva': {
      applyGuardBase(1);
      const shift = Math.sin(timeSec * 1.85) * 0.052;
      pelvisZ += shift;
      j.pelvis![2] += shift * 0.55;
      leftHandPose = 'puno';
      rightHandPose = 'puno';
      // Progressive slightly-open alert lead hand when not mid-punch
      leftFingerOverride = { thumb: 0.58, index: 0.68, middle: 0.74, ring: 0.8, pinky: 0.84, spread: 0.1 };
      expression = fatigue > 0.55 ? 'cansancio' : 'determinacion';
      expressionWeight = 0.72 + fatigue * 0.22;
      break;
    }

    case 'jab_rapido': {
      applyGuardBase(1);
      const wind = strikeBell(u, 0.0, 0.18, 0.34);
      const strike = strikeBell(u, 0.18, 0.42, 0.88);
      impactApexWeight = strikeBell(u, 0.32, 0.42, 0.58);

      // Lead arm snaps forward with shoulder protraction + hip torque
      j.pelvis![1] += (-0.12 * wind + 0.36 * strike) * amp;
      j.spine![1] += (-0.1 * wind + 0.28 * strike) * amp;
      j.chest![1] += (-0.08 * wind + 0.24 * strike) * amp;
      j.head![1] -= (0.24 * strike) * amp;

      j.shoulderL = [
        -0.78 + 0.25 * wind - 0.82 * strike * amp,
        0.28 - 0.18 * strike * amp,
        0.28 - 0.16 * strike * amp,
      ];
      j.elbowL = [-1.42 - 0.24 * wind + 1.24 * strike * amp, 0.12 * (1 - strike), -0.1 * (1 - strike)];
      j.wristL = [0.06, -0.55 * strike, 0.04];

      // Right hand stays glued to chin in guard
      j.shoulderR![0] -= 0.14 * strike;
      j.elbowR![0] -= 0.18 * strike;

      // Forward step drive
      j.hipL![0] -= 0.18 * strike * amp;
      j.kneeL![0] += 0.22 * strike * amp;
      rootOffsetLocal = [0, 0, 0.26 * strike * amp];
      expression = 'determinacion';
      expressionWeight = 0.85;
      leftHandPose = 'puno';
      rightHandPose = 'puno';
      break;
    }

    case 'golpe_cruzado': {
      applyGuardBase(1);
      const wind = strikeBell(u, 0.0, 0.22, 0.42);
      const strike = strikeBell(u, 0.22, 0.48, 0.94);
      impactApexWeight = strikeBell(u, 0.38, 0.48, 0.64);

      // Deep coil then explosive cross rotation
      j.pelvis![1] += (-0.28 * wind + 0.68 * strike) * amp;
      j.spine![0] += (0.04 * wind + 0.18 * strike) * amp;
      j.spine![1] += (-0.24 * wind + 0.48 * strike) * amp;
      j.chest![1] += (-0.18 * wind + 0.38 * strike) * amp;
      j.head![1] -= (0.42 * strike) * amp;

      j.shoulderR = [
        -0.62 + 0.52 * wind - 1.02 * strike * amp,
        -0.32 + 0.25 * strike * amp,
        -0.26 - 0.15 * wind + 0.18 * strike,
      ];
      j.elbowR = [-1.62 - 0.22 * wind + 1.48 * strike * amp, -0.18 * (1 - strike), 0.12 * (1 - strike)];
      j.wristR = [0.05, 0.62 * strike, -0.05];

      // Left arm retracts counter-balance
      j.shoulderL = [-0.58 + 0.32 * strike, 0.35, 0.32];
      j.elbowL = [-1.65, 0.2, -0.2];

      // Weight transfer onto front leg
      j.hipL![0] -= 0.26 * strike * amp;
      j.kneeL![0] += 0.34 * strike * amp;
      j.hipR![0] += 0.28 * strike * amp;
      j.ankleR![0] -= 0.28 * strike * amp;
      pelvisY -= 0.04 * strike;
      rootOffsetLocal = [0, 0, 0.38 * strike * amp];
      expression = fatigue > 0.6 ? 'frustracion' : 'enojo';
      expressionWeight = 0.88;
      break;
    }

    case 'gancho_lateral': {
      applyGuardBase(1);
      const wind = strikeBell(u, 0.0, 0.24, 0.44);
      const swing = strikeBell(u, 0.24, 0.5, 0.95);
      impactApexWeight = strikeBell(u, 0.4, 0.5, 0.66);

      j.pelvis![1] += (0.28 * wind - 0.72 * swing) * amp;
      j.spine![1] += (0.24 * wind - 0.54 * swing) * amp;
      j.chest![1] += (0.16 * wind - 0.38 * swing) * amp;
      j.head![1] += 0.48 * swing * amp;

      // Sweeping wide horizontal hook with bent elbow
      j.shoulderL = [
        -0.65 - 0.55 * swing * amp,
        -0.45 * wind + 0.95 * swing * amp,
        0.55 + 0.62 * swing * amp,
      ];
      j.elbowL = [-1.45, -0.35 * swing, -0.28];
      j.shoulderR = [-0.55, -0.34, -0.22];
      j.elbowR = [-1.72, -0.24, 0.22];

      rootOffsetLocal = [0.08 * swing, 0, 0.28 * swing * amp];
      expression = 'enojo';
      expressionWeight = 0.9;
      break;
    }

    case 'bloqueo_alto': {
      applyGuardBase(1);
      const block = strikeBell(u, 0.06, 0.46, 0.92);
      const absorb = strikeBell(u, 0.38, 0.54, 0.84);
      impactApexWeight = strikeBell(u, 0.38, 0.48, 0.6);

      // Left forearm rises across temple/brow, knees flex to absorb shock
      j.spine![0] += -0.06 * block + 0.14 * absorb;
      j.spine![1] += -0.18 * block;
      j.chest![2] += -0.14 * absorb;
      j.head![0] += 0.14 * block;
      j.head![1] += 0.12 * block;

      j.shoulderL = [-1.62 * block - 0.45 * (1 - block), 0.42 * block, 0.48 * block];
      j.elbowL = [-1.52, 0.45 * block, -0.45 * block];
      j.shoulderR = [-1.18 * block - 0.5 * (1 - block), -0.38 * block, -0.32];
      j.elbowR = [-1.68, -0.32 * block, 0.26];

      j.kneeL![0] += 0.24 * absorb;
      j.kneeR![0] += 0.24 * absorb;
      pelvisY -= 0.055 * absorb;
      rootOffsetLocal = [0, 0, -0.16 * absorb * amp];
      leftHandPose = 'abierta';
      rightHandPose = 'puno';
      expression = 'concentracion';
      expressionWeight = 0.92;
      break;
    }

    case 'bloqueo_cruzado': {
      applyGuardBase(1);
      const parry = strikeBell(u, 0.08, 0.45, 0.9);
      impactApexWeight = strikeBell(u, 0.36, 0.46, 0.58);

      j.pelvis![1] += 0.22 * parry;
      j.spine![1] += 0.28 * parry;
      j.shoulderR = [-1.18 * parry - 0.48 * (1 - parry), 0.46 * parry, -0.22 - 0.22 * parry];
      j.elbowR = [-1.08, 0.35 * parry, 0.16];
      j.wristR = [-0.24 * parry, 0.32 * parry, 0];
      j.shoulderL = [-0.88, 0.34, 0.26];
      j.elbowL = [-1.58, 0.18, -0.18];
      rightHandPose = 'abierta';
      leftHandPose = 'puno';
      expression = 'determinacion';
      expressionWeight = 0.85;
      break;
    }

    case 'esquiva_lateral': {
      applyGuardBase(1);
      const slip = strikeBell(u, 0.08, 0.48, 0.94);
      pelvisX = 0.26 * slip * amp;
      pelvisY -= 0.16 * slip * amp;
      j.pelvis![2] = -0.14 * slip * amp;
      j.spine![0] += 0.28 * slip * amp;
      j.spine![2] = -0.26 * slip * amp;
      j.chest![2] = -0.18 * slip * amp;
      j.head![2] = 0.24 * slip * amp;
      j.head![0] -= 0.18 * slip;

      j.hipL![0] -= 0.34 * slip;
      j.kneeL![0] += 0.54 * slip;
      j.hipR![0] -= 0.28 * slip;
      j.kneeR![0] += 0.48 * slip;
      rootOffsetLocal = [0.22 * slip * amp, 0, 0.06 * slip];
      expression = 'concentracion';
      expressionWeight = 0.82;
      break;
    }

    case 'esquiva_atras': {
      applyGuardBase(1);
      const lean = strikeBell(u, 0.08, 0.46, 0.94);
      j.pelvis![0] = -0.14 * lean * amp;
      j.spine![0] = -0.36 * lean * amp;
      j.chest![0] = -0.22 * lean * amp;
      j.head![0] = 0.32 * lean * amp;

      j.shoulderL = [-0.92, 0.22, 0.42 + 0.22 * lean];
      j.elbowL = [-1.18, 0, -0.15];
      j.shoulderR = [-0.82, -0.24, -0.38 - 0.22 * lean];
      j.elbowR = [-1.24, 0, 0.15];

      j.hipR![0] = 0.36 * lean;
      j.kneeR![0] = 0.44 * lean;
      j.hipL![0] = -0.42 * lean;
      j.kneeL![0] = 0.28 * lean;
      rootOffsetLocal = [0, 0, -0.34 * lean * amp];
      leftHandPose = 'abierta';
      rightHandPose = 'abierta';
      expression = 'sorpresa';
      expressionWeight = 0.55;
      break;
    }

    case 'patada_frontal': {
      applyGuardBase(1);
      const chamber = strikeBell(u, 0.06, 0.28, 0.68);
      const extend = strikeBell(u, 0.24, 0.48, 0.86);
      impactApexWeight = strikeBell(u, 0.38, 0.48, 0.62);

      // Lean back cleanly to counter-balance kicking leg
      j.pelvis![0] = -0.18 * extend * amp;
      j.pelvis![1] = -0.16 + 0.22 * extend;
      j.spine![0] = -0.24 * extend * amp;
      j.chest![0] = -0.14 * extend * amp;
      j.head![0] = 0.28 * extend * amp;

      // Support leg (left) plants firm; right leg chambers & kicks forward
      j.hipL = [-0.08 * extend, 0, 0.06];
      j.kneeL = [0.16 + 0.08 * chamber, 0, 0];
      j.ankleL = [-0.08, 0, 0];

      j.hipR = [-1.22 * chamber - 0.48 * extend * amp, 0.06, -0.04];
      j.kneeR = [Math.max(0.05, 1.58 * chamber - 1.38 * extend * amp), 0, 0];
      j.ankleR = [0.42 * extend, 0, 0];

      // Counter-balance guard arms
      j.shoulderL = [-0.62, 0.25, 0.42 + 0.26 * extend];
      j.elbowL = [-1.35, 0, -0.15];
      j.shoulderR = [-0.35 + 0.42 * extend, -0.22, -0.45 - 0.25 * extend];
      j.elbowR = [-1.1, 0, 0.15];

      pelvisY = props.hipY - 0.03;
      rootOffsetLocal = [0, 0, 0.24 * extend * amp];
      expression = 'determinacion';
      expressionWeight = 0.9;
      break;
    }

    case 'empujon_pecho': {
      applyGuardBase(1);
      const wind = strikeBell(u, 0.0, 0.22, 0.42);
      const push = strikeBell(u, 0.22, 0.46, 0.92);
      impactApexWeight = strikeBell(u, 0.36, 0.46, 0.62);

      j.spine![0] = (-0.08 * wind + 0.24 * push) * amp;
      j.chest![0] = 0.12 * push * amp;
      j.head![0] = -0.14 * push;

      j.shoulderL = [-0.72 + 0.25 * wind - 0.78 * push * amp, 0.16 * (1 - push), 0.22];
      j.elbowL = [-1.52 - 0.2 * wind + 1.38 * push * amp, 0, -0.06];
      j.wristL = [-0.72 * push, 0, 0];

      j.shoulderR = [-0.72 + 0.25 * wind - 0.78 * push * amp, -0.16 * (1 - push), -0.22];
      j.elbowR = [-1.52 - 0.2 * wind + 1.38 * push * amp, 0, 0.06];
      j.wristR = [-0.72 * push, 0, 0];

      j.hipL![0] -= 0.28 * push;
      j.kneeL![0] += 0.34 * push;
      j.hipR![0] += 0.32 * push;
      rootOffsetLocal = [0, 0, 0.44 * push * amp];
      leftHandPose = 'apoyar_palma';
      rightHandPose = 'apoyar_palma';
      expression = 'enojo';
      expressionWeight = 0.88;
      break;
    }

    case 'retroceso_impacto': {
      applyGuardBase(1);
      const hit = strikeBell(u, 0.0, 0.32, 0.88);
      const recover = smoothstep(0.55, 1.0, u);
      impactApexWeight = strikeBell(u, 0.05, 0.24, 0.45);

      j.pelvis![0] = -0.18 * hit * amp;
      j.spine![0] = -0.34 * hit * amp + 0.08 * recover;
      j.chest![0] = -0.2 * hit * amp;
      j.chest![1] = 0.26 * hit * amp;
      j.head![0] = -0.28 * hit * amp;
      j.head![1] = 0.32 * hit * amp;

      // Arms fling out reflexively then re-establish guard
      j.shoulderL = [-0.45 - 0.32 * hit, -0.2 * hit, 0.42 + 0.65 * hit];
      j.elbowL = [-0.55 - 0.75 * recover, 0, -0.1];
      j.shoulderR = [-0.45 - 0.25 * hit, 0.2 * hit, -0.42 - 0.65 * hit];
      j.elbowR = [-0.55 - 0.85 * recover, 0, 0.1];

      // Stagger step backwards
      const stepPhase = Math.sin(u * Math.PI * 2) * (1 - recover * 0.6);
      j.hipL = [-0.28 + 0.38 * stepPhase, 0, 0.08];
      j.kneeL = [0.46 + 0.25 * Math.abs(stepPhase), 0, 0];
      j.hipR = [0.22 - 0.36 * stepPhase, 0, -0.08];
      j.kneeR = [0.42 + 0.22 * Math.abs(stepPhase), 0, 0];

      pelvisY -= 0.08 * hit;
      rootOffsetLocal = [0, 0, -0.78 * smoothstep(0.0, 0.72, u) * amp];
      leftHandPose = 'abierta';
      rightHandPose = 'abierta';
      expression = 'dolor_estilizado';
      expressionWeight = 0.92 * hit + 0.25;
      break;
    }

    case 'tropezar_caer': {
      grounded = false;
      const fall = evaluateControlledBodyFall({
        progress: u,
        standingHipY: props.hipY,
        floorPelvisY: 0.17,
        initialHorizontalSpeed: 1.55 * amp,
        floorFriction: 0.78,
      });
      impactApexWeight = fall.impactWeight;

      const stumble = strikeBell(u, 0.0, 0.26, 0.56);
      const onFloor = smoothstep(0.46, 0.72, u);

      pelvisY = fall.pelvisY;
      j.pelvis = [fall.torsoPitchRad, 0.12 * onFloor, 0.08 * stumble];
      j.spine = [0.16 * onFloor - 0.18 * stumble, 0.08 * onFloor, 0];
      j.chest = [0.14 * onFloor, 0, 0];
      j.head = [0.34 * onFloor - 0.22 * stumble, -0.14 * onFloor, 0.08 * onFloor];

      // Windmill flail during stumble → bracing palms on concrete floor
      j.shoulderL = [-0.85 * stumble + 0.38 * onFloor, 0, 0.75 * stumble + 0.42 * onFloor];
      j.elbowL = [-0.35 * stumble - 0.72 * onFloor, 0, -0.12];
      j.shoulderR = [-1.05 * stumble + 0.42 * onFloor, 0, -0.82 * stumble - 0.38 * onFloor];
      j.elbowR = [-0.42 * stumble - 0.65 * onFloor, 0, 0.12];

      // Legs kick up during stumble then settle bent on floor
      j.hipL = [-0.55 * stumble + 0.42 * onFloor, 0, 0.16 * onFloor];
      j.kneeL = [0.75 * stumble + 0.68 * onFloor, 0, 0];
      j.ankleL = [0.22 * onFloor, 0, 0];
      j.hipR = [0.28 * stumble + 0.24 * onFloor, 0, -0.18 * onFloor];
      j.kneeR = [0.42 * stumble + 0.44 * onFloor, 0, 0];
      j.ankleR = [0.18 * onFloor, 0, 0];

      rootOffsetLocal = [0, 0, -fall.slideDistance];
      leftHandPose = onFloor > 0.5 ? 'apoyar_palma' : 'abierta';
      rightHandPose = onFloor > 0.5 ? 'apoyar_palma' : 'abierta';
      expression = 'dolor_estilizado';
      expressionWeight = 0.92;
      break;
    }

    case 'levantarse_cansado': {
      grounded = false;
      // 0..0.32: sitting up pushing hands on concrete
      // 0.32..0.72: one knee plant, heavy torso heave
      // 0.72..1.0: standing up exhausted, brief shoulder wince
      const sitUp = smoothstep(0.0, 0.34, u);
      const rise = smoothstep(0.32, 0.84, u);
      const stand = smoothstep(0.76, 1.0, u);
      const wince = strikeBell(u, 0.78, 0.9, 1.0);

      pelvisY = 0.18 + 0.24 * sitUp + (props.hipY - 0.45) * rise;
      j.pelvis = [-1.25 * (1 - sitUp) + 0.14 * (1 - stand), 0.1 * (1 - stand), 0];
      j.spine = [0.42 * (1 - stand) + 0.16 * fatigue + breathWave * breathAmp, 0.08 * wince, 0.06 * wince];
      j.chest = [0.18 * (1 - stand) + breathWave * breathAmp, 0, 0];
      j.head = [0.28 * (1 - stand) + 0.08 * fatigue, -0.12 * wince, 0.14 * wince];

      // Hands push off floor then knee, then left hand touches sore right shoulder on stand
      j.shoulderL = [
        -0.45 * (1 - stand) - 0.72 * wince,
        0.52 * wince,
        0.34 * (1 - stand) + 0.22 * stand,
      ];
      j.elbowL = [-0.65 * (1 - stand) - 1.38 * wince, 0.35 * wince, -0.18];
      j.shoulderR = [-0.35 * (1 - stand) + 0.05 * stand, -0.12 * wince, -0.34 * (1 - stand) - 0.16 * stand];
      j.elbowR = [-0.55 * (1 - stand) - 0.28 * stand, 0, 0.08];

      // Knees unfold from floor to standing
      j.hipL = [-1.35 * (1 - rise) - 0.25 * (1 - stand), 0, 0.12 * (1 - stand)];
      j.kneeL = [1.55 * (1 - rise) + 0.35 * (1 - stand), 0, 0];
      j.ankleL = [-0.22 * (1 - stand), 0, 0];
      j.hipR = [-0.95 * (1 - rise) - 0.12 * (1 - stand), 0, -0.12 * (1 - stand)];
      j.kneeR = [1.22 * (1 - rise) + 0.22 * (1 - stand), 0, 0];
      j.ankleR = [-0.18 * (1 - stand), 0, 0];

      leftHandPose = rise < 0.7 ? 'apoyar_palma' : 'relajada';
      rightHandPose = rise < 0.7 ? 'apoyar_palma' : 'relajada';
      expression = wince > 0.3 ? 'dolor_estilizado' : 'cansancio';
      expressionWeight = 0.84;
      break;
    }

    case 'quitarse_chamarra': {
      // 0..0.28: resigned sigh + look down
      // 0.28..0.62: reach lapels & slide jacket off shoulders
      // 0.62..0.84: lean over & place folded jacket onto nearby crate
      // 0.84..1.0: straighten back up calmly
      const sigh = strikeBell(u, 0.0, 0.14, 0.3);
      const slideOff = strikeBell(u, 0.24, 0.48, 0.72);
      const placeOnCrate = strikeBell(u, 0.56, 0.74, 0.94);

      j.spine = [0.08 * sigh + 0.36 * placeOnCrate + breathWave * 0.025, -0.58 * placeOnCrate, 0];
      j.chest = [0.06 * sigh + 0.14 * placeOnCrate, -0.24 * placeOnCrate, 0];
      j.head = [0.28 * sigh + 0.18 * placeOnCrate, -0.35 * placeOnCrate, 0.06 * sigh];

      // Reach shoulders, pull sleeves back, then extend toward crate on left/front
      j.shoulderL = [
        -0.62 * slideOff - 0.96 * placeOnCrate,
        0.38 * slideOff + 0.22 * placeOnCrate,
        0.38 + 0.42 * slideOff,
      ];
      j.elbowL = [-1.42 * slideOff - 0.48 * placeOnCrate, 0.25 * slideOff, -0.12];
      j.shoulderR = [
        -0.66 * slideOff - 0.82 * placeOnCrate,
        -0.38 * slideOff + 0.34 * placeOnCrate,
        -0.38 - 0.42 * slideOff,
      ];
      j.elbowR = [-1.45 * slideOff - 0.55 * placeOnCrate, -0.25 * slideOff, 0.12];

      j.hipL = [-0.26 * placeOnCrate, 0, 0.06];
      j.kneeL = [0.36 * placeOnCrate, 0, 0];
      j.hipR = [-0.22 * placeOnCrate, 0, -0.06];
      j.kneeR = [0.3 * placeOnCrate, 0, 0];

      pelvisY = props.hipY - 0.08 * placeOnCrate;
      rootYawOffsetRad = -0.52 * placeOnCrate;
      leftHandPose = slideOff > 0.25 || placeOnCrate > 0.25 ? 'agarre_cilindrico' : 'relajada';
      rightHandPose = slideOff > 0.25 || placeOnCrate > 0.25 ? 'agarre_cilindrico' : 'relajada';
      expression = sigh > 0.3 ? 'cansancio' : 'concentracion';
      expressionWeight = 0.65;
      break;
    }

    case 'sentado_agotado': {
      grounded = false;
      pelvisY = 0.19;
      const heave = Math.sin(timeSec * (2.6 + fatigue * 2.2)) * (0.028 + fatigue * 0.042);

      // Slumped sitting on warehouse concrete leaning back against crates
      j.pelvis = [-0.22, 0, 0];
      j.spine = [0.16 + heave, 0, 0];
      j.chest = [0.12 + heave * 1.1, 0, 0];
      j.neck = [-0.08, 0, 0];
      j.head = [-0.06 - heave * 0.5, 0, 0.04 * Math.sin(timeSec * 0.9)];

      // Forearms resting loosely over bent knees / floor
      j.shoulderL = [-0.36, 0.14, 0.28];
      j.elbowL = [-0.88, 0.12, -0.12];
      j.wristL = [0.18, 0, 0];
      j.shoulderR = [-0.34, -0.14, -0.28];
      j.elbowR = [-0.84, -0.12, 0.12];
      j.wristR = [0.18, 0, 0];

      // Seated legs bent forward with natural splay
      j.hipL = [-1.24, 0.16, 0.22];
      j.kneeL = [1.18, 0, 0];
      j.ankleL = [0.22, 0, 0];
      j.hipR = [-1.18, -0.18, -0.24];
      j.kneeR = [0.96, 0, 0];
      j.ankleR = [0.26, 0, 0];

      leftHandPose = 'relajada';
      rightHandPose = 'relajada';
      expression = fatigue > 0.5 ? 'agotamiento' : 'alivio';
      expressionWeight = 0.78;
      break;
    }

    case 'ayudar_levantarse_duo': {
      grounded = false;
      const reach = strikeBell(u, 0.05, 0.34, 0.78);
      const pull = smoothstep(0.28, 0.85, u);
      const stand = smoothstep(0.75, 1.0, u);

      pelvisY = 0.22 + (props.hipY - 0.24) * pull;
      j.pelvis = [-0.2 * (1 - pull), 0, 0];
      j.spine = [0.28 * (1 - stand) + 0.1 * reach, -0.14 * reach, 0];
      j.chest = [0.12 * (1 - stand), -0.1 * reach, 0];
      j.head = [-0.12 * (1 - stand), 0.12 * reach, 0];

      // Right hand extends forward for mutual forearm/hand grip
      j.shoulderR = [-1.12 * reach - 0.15 * (1 - reach), 0.18 * reach, -0.22];
      j.elbowR = [-0.42 * reach - 0.45 * (1 - reach), 0, 0.08];
      j.shoulderL = [-0.28 * (1 - stand), 0.12, 0.22];
      j.elbowL = [-0.52 * (1 - stand), 0, -0.06];

      j.hipL = [-1.18 * (1 - pull) - 0.14 * (1 - stand), 0, 0.14 * (1 - stand)];
      j.kneeL = [1.28 * (1 - pull) + 0.22 * (1 - stand), 0, 0];
      j.hipR = [-1.05 * (1 - pull) - 0.12 * (1 - stand), 0, -0.14 * (1 - stand)];
      j.kneeR = [1.14 * (1 - pull) + 0.18 * (1 - stand), 0, 0];

      rightHandPose = reach > 0.2 ? 'agarre_cilindrico' : 'relajada';
      leftHandPose = 'relajada';
      expression = 'sonrisa';
      expressionWeight = 0.76;
      break;
    }
  }

  // Ground standing feet accurately when grounded
  if (grounded) {
    pelvisY = computeGroundedPelvisY({
      thighLength: props.thighLength,
      shinLength: props.shinLength,
      footHeight: props.footHeight,
      footLength: props.footLength,
      leftHipRx: j.hipL?.[0] ?? 0,
      leftKneeRx: j.kneeL?.[0] ?? 0,
      leftAnkleRx: j.ankleL?.[0] ?? 0,
      rightHipRx: j.hipR?.[0] ?? 0,
      rightKneeRx: j.kneeR?.[0] ?? 0,
      rightAnkleRx: j.ankleR?.[0] ?? 0,
      desiredPelvisY: pelvisY,
    });
  }

  // Mirror if southpaw/opposite orientation requested
  if (options?.mirrored) {
    mirrorJoints(j);
    pelvisX = -pelvisX;
    rootOffsetLocal = [-rootOffsetLocal[0], rootOffsetLocal[1], rootOffsetLocal[2]];
    rootYawOffsetRad = -rootYawOffsetRad;
    const tmpHand = leftHandPose;
    leftHandPose = rightHandPose;
    rightHandPose = tmpHand;
    const tmpF = leftFingerOverride;
    leftFingerOverride = rightFingerOverride;
    rightFingerOverride = tmpF;
  }

  if (j.kneeL) j.kneeL[0] = Math.max(0, j.kneeL[0]);
  if (j.kneeR) j.kneeR[0] = Math.max(0, j.kneeR[0]);

  return {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [pelvisX, pelvisY, pelvisZ],
    jointOverrides: j,
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose,
    rightHandPose,
    leftFingerOverride,
    rightFingerOverride,
    expression: options?.expressionOverride ?? expression,
    expressionWeight: options?.expressionWeight ?? expressionWeight,
    viseme: options?.viseme ?? 'silencio',
    visemeStrength: options?.visemeStrength ?? 0,
    gazeYawDeg: options?.gazeYawDeg ?? 0,
    gazePitchDeg: options?.gazePitchDeg ?? 0,
    locomotionOverride: options?.locomotionOverride,
    rootOffsetLocal,
    rootYawOffsetRad,
    impactApexWeight,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smoothly blends two CombatActorFrames so transitions between stances, strikes,
 * falls, and acting beats never snap abruptly.
 */
export function blendCombatFrames(
  a: CombatActorFrame,
  b: CombatActorFrame,
  alpha: number
): CombatActorFrame {
  const t = smoothstep(0, 1, alpha);
  const joints: Partial<Record<HumanJointId, [number, number, number]>> = {};
  const keys = new Set<HumanJointId>([
    ...(Object.keys(a.jointOverrides) as HumanJointId[]),
    ...(Object.keys(b.jointOverrides) as HumanJointId[]),
  ]);
  for (const k of keys) {
    const va = a.jointOverrides[k] ?? [0, 0, 0];
    const vb = b.jointOverrides[k] ?? [0, 0, 0];
    joints[k] = [
      lerp(va[0], vb[0], t),
      lerp(va[1], vb[1], t),
      lerp(va[2], vb[2], t),
    ];
  }
  return {
    rootPos: [
      lerp(a.rootPos[0], b.rootPos[0], t),
      lerp(a.rootPos[1], b.rootPos[1], t),
      lerp(a.rootPos[2], b.rootPos[2], t),
    ],
    rootRotY: lerp(a.rootRotY, b.rootRotY, t),
    pelvisPos: [
      lerp(a.pelvisPos[0], b.pelvisPos[0], t),
      lerp(a.pelvisPos[1], b.pelvisPos[1], t),
      lerp(a.pelvisPos[2], b.pelvisPos[2], t),
    ],
    jointOverrides: joints,
    leftArmIK: t < 0.5 ? a.leftArmIK : b.leftArmIK,
    rightArmIK: t < 0.5 ? a.rightArmIK : b.rightArmIK,
    leftHandPose: t < 0.5 ? a.leftHandPose : b.leftHandPose,
    rightHandPose: t < 0.5 ? a.rightHandPose : b.rightHandPose,
    leftFingerOverride: t < 0.5 ? a.leftFingerOverride : b.leftFingerOverride,
    rightFingerOverride: t < 0.5 ? a.rightFingerOverride : b.rightFingerOverride,
    expression: t < 0.5 ? a.expression : b.expression,
    expressionWeight: lerp(a.expressionWeight, b.expressionWeight, t),
    viseme: b.viseme && (b.visemeStrength ?? 0) > 0.05 ? b.viseme : a.viseme,
    visemeStrength: Math.max(a.visemeStrength ?? 0, b.visemeStrength ?? 0),
    gazeYawDeg: lerp(a.gazeYawDeg ?? 0, b.gazeYawDeg ?? 0, t),
    gazePitchDeg: lerp(a.gazePitchDeg ?? 0, b.gazePitchDeg ?? 0, t),
    locomotionOverride: t < 0.5 ? a.locomotionOverride : b.locomotionOverride,
    rootOffsetLocal: [
      lerp(a.rootOffsetLocal[0], b.rootOffsetLocal[0], t),
      lerp(a.rootOffsetLocal[1], b.rootOffsetLocal[1], t),
      lerp(a.rootOffsetLocal[2], b.rootOffsetLocal[2], t),
    ],
    rootYawOffsetRad: lerp(a.rootYawOffsetRad, b.rootYawOffsetRad, t),
    impactApexWeight: Math.max(a.impactApexWeight, b.impactApexWeight),
  };
}

/**
 * SYNCHRONIZED MULTI-ACTOR INTERACTION SYSTEM
 * Coordinates attacker & defender positions, facing angles, shared contact point,
 * and synchronized apex timing so strikes, blocks, dodges, shoves, and mutual pull-ups align in 3D space.
 */
export interface SynchronizedExchangeSpec {
  id: string;
  label: string;
  attackerAction: CombatActionId;
  defenderAction: CombatActionId;
  /** Ideal center-to-center distance in meters during contact */
  contactDistanceMeters: number;
  /** Time lag (normalized 0..0.3) of defender reaction relative to attacker */
  defenderReactionLag: number;
  /** World-space anchor midpoint [x, z] and axis angle (radians, 0 = +Z) */
  anchorXZ: [number, number];
  axisYawRad: number;
  intensity?: number;
  fatigue?: number;
}

export interface SynchronizedExchangeResult {
  attackerFrame: CombatActorFrame;
  defenderFrame: CombatActorFrame;
  attackerWorldPos: [number, number, number];
  attackerWorldYaw: number;
  defenderWorldPos: [number, number, number];
  defenderWorldYaw: number;
  sharedContactWorldPos: [number, number, number];
  contactWeight: number;
}

export function evaluateSynchronizedCombatExchange(
  spec: SynchronizedExchangeSpec,
  progress: number,
  timeSec: number,
  attackerProps: HumanComputedProportions,
  defenderProps: HumanComputedProportions
): SynchronizedExchangeResult {
  const u = clamp(progress, 0, 1);
  const defU = clamp((u - spec.defenderReactionLag) / Math.max(0.2, 1 - spec.defenderReactionLag), 0, 1);

  const attackerFrame = evaluateCombatAction(spec.attackerAction, u, timeSec, attackerProps, {
    intensity: spec.intensity ?? 1.0,
    fatigue: spec.fatigue ?? 0,
  });
  const defenderFrame = evaluateCombatAction(spec.defenderAction, defU, timeSec, defenderProps, {
    intensity: spec.intensity ?? 1.0,
    fatigue: spec.fatigue ?? 0,
    mirrored: false,
  });

  const dirX = Math.sin(spec.axisYawRad);
  const dirZ = Math.cos(spec.axisYawRad);
  const rightX = Math.cos(spec.axisYawRad);
  const rightZ = -Math.sin(spec.axisYawRad);
  const halfDist = spec.contactDistanceMeters * 0.5;

  // Attacker faces +axis, Defender faces -axis
  const attBaseX = spec.anchorXZ[0] - dirX * halfDist;
  const attBaseZ = spec.anchorXZ[1] - dirZ * halfDist;
  const defBaseX = spec.anchorXZ[0] + dirX * halfDist;
  const defBaseZ = spec.anchorXZ[1] + dirZ * halfDist;

  const attWorldPos: [number, number, number] = [
    attBaseX + rightX * attackerFrame.rootOffsetLocal[0] + dirX * attackerFrame.rootOffsetLocal[2],
    attackerFrame.rootOffsetLocal[1],
    attBaseZ + rightZ * attackerFrame.rootOffsetLocal[0] + dirZ * attackerFrame.rootOffsetLocal[2],
  ];
  const defWorldPos: [number, number, number] = [
    defBaseX - rightX * defenderFrame.rootOffsetLocal[0] - dirX * defenderFrame.rootOffsetLocal[2],
    defenderFrame.rootOffsetLocal[1],
    defBaseZ - rightZ * defenderFrame.rootOffsetLocal[0] - dirZ * defenderFrame.rootOffsetLocal[2],
  ];

  const sharedContactWorldPos: [number, number, number] = [
    (attWorldPos[0] + defWorldPos[0]) * 0.5,
    (attackerProps.shoulderY + defenderProps.shoulderY) * 0.48,
    (attWorldPos[2] + defWorldPos[2]) * 0.5,
  ];

  return {
    attackerFrame,
    defenderFrame,
    attackerWorldPos: attWorldPos,
    attackerWorldYaw: spec.axisYawRad + attackerFrame.rootYawOffsetRad,
    defenderWorldPos: defWorldPos,
    defenderWorldYaw: spec.axisYawRad + Math.PI + defenderFrame.rootYawOffsetRad,
    sharedContactWorldPos,
    contactWeight: Math.max(attackerFrame.impactApexWeight, defenderFrame.impactApexWeight),
  };
}
