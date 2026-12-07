/**
 * HORROR CINEMA & ANOMALOUS MIRROR LIBRARY — Pedro Unified Studio
 *
 * Recursos permanentes y reutilizables para producciones de terror psicológico,
 * ciencia ficción atmosférica y suspenso en ANIMA 3D Studio:
 *  1. Presets de iluminación de terror y parpadeo eléctrico determinista.
 *  2. Presets de actuación facial y corporal de miedo, parálisis, retroceso y sonrisa anómala.
 *  3. Generadores procedurales de sonido ambiental nocturno y foley espacializado (24 kHz estéreo).
 *  4. Motor de reflejo anómalo 3D (`evaluateAnomalousReflection`) que permite desacoplar un
 *     reflejo en el espejo respecto al personaje real (inmovilidad y sonrisa independiente).
 */

import type { HumanExpressionId, HumanHandPoseId } from '../../humanStudio/humanTypes';
import type { PhysicalActorFrame } from '../../humanStudio/humanAnimationEngine';

export type HorrorLightingPresetId =
  | 'medianoche_dormitorio'
  | 'pasillo_parpadeo'
  | 'espejo_anomalo'
  | 'corte_negro';

export interface HorrorLightingPreset {
  id: HorrorLightingPresetId;
  label: string;
  description: string;
  backgroundHex: string;
  fogHex: string;
  fogDensity: number;
  ambientHex: string;
  ambientIntensity: number;
  moonlightHex: string;
  moonlightIntensity: number;
  lampHex: string;
  lampBaseIntensity: number;
  hallBulbHex: string;
  hallBulbBaseIntensity: number;
  mirrorGlowHex: string;
  mirrorGlowIntensity: number;
  exposure: number;
}

export const HORROR_LIGHTING_PRESETS: readonly HorrorLightingPreset[] = [
  {
    id: 'medianoche_dormitorio',
    label: 'Medianoche en Dormitorio',
    description: 'Penumbra azulada lunar contrastada con lámpara cálida de mesa de noche.',
    backgroundHex: '#070a12',
    fogHex: '#080c16',
    fogDensity: 0.065,
    ambientHex: '#253554',
    ambientIntensity: 0.34,
    moonlightHex: '#7fa8d8',
    moonlightIntensity: 0.85,
    lampHex: '#ffb96b',
    lampBaseIntensity: 2.35,
    hallBulbHex: '#d3e2f5',
    hallBulbBaseIntensity: 0.35,
    mirrorGlowHex: '#7da6c8',
    mirrorGlowIntensity: 0.4,
    exposure: 1.05,
  },
  {
    id: 'pasillo_parpadeo',
    label: 'Pasillo Oscuro con Parpadeo',
    description: 'Foco de techo inestable con sombras profundas hacia la cocina y contraste frío.',
    backgroundHex: '#05070d',
    fogHex: '#060911',
    fogDensity: 0.088,
    ambientHex: '#1b273e',
    ambientIntensity: 0.24,
    moonlightHex: '#6c92be',
    moonlightIntensity: 0.55,
    lampHex: '#ffae58',
    lampBaseIntensity: 1.15,
    hallBulbHex: '#dbe9ff',
    hallBulbBaseIntensity: 2.15,
    mirrorGlowHex: '#8ab4d6',
    mirrorGlowIntensity: 0.65,
    exposure: 1.02,
  },
  {
    id: 'espejo_anomalo',
    label: 'Espejo Anómalo (Clímax)',
    description: 'Luz fría rasante sobre el marco del espejo que resalta el rostro del reflejo independiente.',
    backgroundHex: '#04060b',
    fogHex: '#05080f',
    fogDensity: 0.082,
    ambientHex: '#1d2b42',
    ambientIntensity: 0.28,
    moonlightHex: '#8cb6de',
    moonlightIntensity: 0.72,
    lampHex: '#ffb05e',
    lampBaseIntensity: 0.85,
    hallBulbHex: '#c8dbf2',
    hallBulbBaseIntensity: 1.35,
    mirrorGlowHex: '#a8d1f0',
    mirrorGlowIntensity: 1.85,
    exposure: 1.08,
  },
  {
    id: 'corte_negro',
    label: 'Corte a Negro Absoluto',
    description: 'Oscuridad total para tensión acústica final y cierre cinematográfico.',
    backgroundHex: '#000000',
    fogHex: '#000000',
    fogDensity: 0.2,
    ambientHex: '#000000',
    ambientIntensity: 0,
    moonlightHex: '#000000',
    moonlightIntensity: 0,
    lampHex: '#000000',
    lampBaseIntensity: 0,
    hallBulbHex: '#000000',
    hallBulbBaseIntensity: 0,
    mirrorGlowHex: '#000000',
    mirrorGlowIntensity: 0,
    exposure: 0.05,
  },
];

export function getHorrorLightingPreset(id: HorrorLightingPresetId): HorrorLightingPreset {
  return HORROR_LIGHTING_PRESETS.find((p) => p.id === id) ?? HORROR_LIGHTING_PRESETS[0]!;
}

/**
 * Deterministic electric bulb flicker envelope (0..1) for psychological horror scenes.
 * Avoids jarring strobe flashing while delivering realistic voltage stutter and brief drops.
 */
export function evaluateFlickerIntensity(
  timeSec: number,
  flickerAmount: number,
  seed = 13.7
): number {
  const amt = Math.max(0, Math.min(1, flickerAmount));
  if (amt <= 0.001) return 1;
  const w1 = Math.sin(timeSec * 17.3 + seed);
  const w2 = Math.sin(timeSec * 31.7 + seed * 1.9);
  const w3 = Math.cos(timeSec * 7.1 + seed * 0.6);
  const combined = w1 * 0.45 + w2 * 0.35 + w3 * 0.2;
  // Brief dark dips when combined dips below -0.35
  const dip = combined < -0.35 ? 0.14 + Math.max(0, (combined + 0.85) * 0.4) : 0.72 + combined * 0.28;
  const clampedDip = Math.max(0.08, Math.min(1.08, dip));
  return 1 * (1 - amt) + clampedDip * amt;
}

// ============================================================================
// REUSABLE HORROR ACTING PRESETS (Fear, Paralysis, Retreat, Anomalous Smile)
// ============================================================================

export type HorrorActingPresetId =
  | 'caminar_cauteloso'
  | 'observacion_tensa'
  | 'miedo_paralisis'
  | 'retroceso_asustado'
  | 'sonrisa_anomala_reflejo';

export interface HorrorActingPreset {
  id: HorrorActingPresetId;
  label: string;
  description: string;
  expression: HumanExpressionId;
  handPose: HumanHandPoseId;
  spinePitch: number;
  shoulderTension: number;
  trembleAmp: number;
  breathRateHz: number;
  headTiltZ: number;
}

export const HORROR_ACTING_PRESETS: readonly HorrorActingPreset[] = [
  {
    id: 'caminar_cauteloso',
    label: 'Caminar cauteloso nocturno',
    description: 'Pasos lentos, torso inclinado hacia delante y hombros en alerta escuchando la oscuridad.',
    expression: 'preocupacion',
    handPose: 'abierta',
    spinePitch: 0.08,
    shoulderTension: 0.35,
    trembleAmp: 0.008,
    breathRateHz: 0.34,
    headTiltZ: 0.03,
  },
  {
    id: 'observacion_tensa',
    label: 'Observación tensa hacia la sombra',
    description: 'Postura contenida al borde del pasillo oscuro con respiración audible y cuello extendido.',
    expression: 'sorpresa',
    handPose: 'abierta',
    spinePitch: 0.06,
    shoulderTension: 0.55,
    trembleAmp: 0.015,
    breathRateHz: 0.48,
    headTiltZ: -0.04,
  },
  {
    id: 'miedo_paralisis',
    label: 'Miedo / parálisis por impacto',
    description: 'Cuerpo inmóvil, respiración acelerada, hombros retraídos y mirada fija de terror.',
    expression: 'sorpresa',
    handPose: 'abierta',
    spinePitch: -0.04,
    shoulderTension: 0.85,
    trembleAmp: 0.024,
    breathRateHz: 0.72,
    headTiltZ: 0.02,
  },
  {
    id: 'retroceso_asustado',
    label: 'Retroceso asustado',
    description: 'Pasos hacia atrás defensivos con brazos recogidos al pecho y rostro de miedo.',
    expression: 'sorpresa',
    handPose: 'abierta',
    spinePitch: -0.09,
    shoulderTension: 0.92,
    trembleAmp: 0.028,
    breathRateHz: 0.78,
    headTiltZ: -0.05,
  },
  {
    id: 'sonrisa_anomala_reflejo',
    label: 'Reflejo inmóvil con sonrisa anómala',
    description: 'Cuerpo completamente quieto frente al cristal mientras el rostro adopta una sonrisa lenta e imposible.',
    expression: 'sonrisa',
    handPose: 'relajada',
    spinePitch: 0.01,
    shoulderTension: 0.05,
    trembleAmp: 0,
    breathRateHz: 0.04,
    headTiltZ: 0.06,
  },
];

// ============================================================================
// ANOMALOUS 3D MIRROR REFLECTION ENGINE (Reusable across future films)
// ============================================================================

export interface AnomalousReflectionInput {
  /** Real actor world position [x, y, z] */
  realPos: [number, number, number];
  /** Real actor world yaw (radians) */
  realYaw: number;
  /** Real actor evaluated PhysicalActorFrame */
  realFrame: PhysicalActorFrame;
  /** World Z coordinate of the mirror glass plane (reflection sits behind it at z < mirrorZ) */
  mirrorPlaneZ: number;
  /** World X coordinate center of the mirror */
  mirrorCenterX: number;
  /** 0 = synchronized faithful reflection, 1 = completely independent detached reflection */
  decoupleWeight: number;
  /** World position of real actor at the moment the reflection froze */
  frozenRealPos: [number, number, number];
  /** World yaw of real actor at the moment the reflection froze */
  frozenRealYaw: number;
  /** 0..1 intensity of the anomalous slow eerie smile formed by the reflection */
  anomalousSmileWeight: number;
  /** Subtle head tilt of the reflection watching the real actor back away */
  anomalousHeadTiltRad?: number;
  /** Time in seconds for subtle micro-life */
  timeSec: number;
}

export interface EvaluatedAnomalousReflection {
  worldPos: [number, number, number];
  worldYaw: number;
  frame: PhysicalActorFrame;
  decoupleWeight: number;
  anomalousSmileWeight: number;
  distanceDeltaMeters: number;
  statusLabel: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function getJoint(
  src: PhysicalActorFrame['jointOverrides'],
  key: string
): [number, number, number] {
  const v = src[key as keyof typeof src];
  if (v) return [v[0], v[1], v[2]];
  return [0, 0, 0];
}

/**
 * Computes the 3D transform and PhysicalActorFrame of an actor's mirror reflection.
 * - When `decoupleWeight === 0`: faithfully mirrors position across `mirrorPlaneZ`, yaw, arms, and expression.
 * - When `decoupleWeight > 0`: locks the reflection close to the glass at `frozenRealPos` while the real actor
 *   retreats backward, replaces fear with rigid stillness, and slowly shifts the face into an unsettling smile.
 */
export function evaluateAnomalousReflection(
  input: AnomalousReflectionInput
): EvaluatedAnomalousReflection {
  const d = clamp01(input.decoupleWeight);
  const smile = clamp01(input.anomalousSmileWeight);

  // Faithful mirrored coordinates across Z = mirrorPlaneZ
  const coupledDist = Math.max(0.32, input.realPos[2] - input.mirrorPlaneZ);
  const coupledPos: [number, number, number] = [
    input.realPos[0],
    input.realPos[1],
    input.mirrorPlaneZ - coupledDist,
  ];
  // Real actor facing mirror (-Z -> yaw ~PI) => reflection faces out of mirror (+Z -> yaw ~0)
  const coupledYaw = Math.PI - input.realYaw;

  // Frozen coordinates (stays ominously close to the mirror glass!)
  const frozenDist = Math.max(0.34, input.frozenRealPos[2] - input.mirrorPlaneZ);
  const frozenPos: [number, number, number] = [
    lerp(input.frozenRealPos[0], input.mirrorCenterX, 0.35),
    input.frozenRealPos[1],
    input.mirrorPlaneZ - frozenDist + smile * 0.08, // subtly leans closer to glass as smile grows
  ];
  const frozenYaw = 0;

  const worldPos: [number, number, number] = [
    lerp(coupledPos[0], frozenPos[0], d),
    lerp(coupledPos[1], frozenPos[1], d),
    lerp(coupledPos[2], frozenPos[2], d),
  ];
  const worldYaw = lerp(coupledYaw, frozenYaw, d);

  const srcJ = input.realFrame.jointOverrides;
  const sL = getJoint(srcJ, 'shoulderL');
  const eL = getJoint(srcJ, 'elbowL');
  const wL = getJoint(srcJ, 'wristL');
  const sR = getJoint(srcJ, 'shoulderR');
  const eR = getJoint(srcJ, 'elbowR');
  const wR = getJoint(srcJ, 'wristR');
  const spine = getJoint(srcJ, 'spine');
  const chest = getJoint(srcJ, 'chest');
  const neck = getJoint(srcJ, 'neck');
  const head = getJoint(srcJ, 'head');
  const hipL = getJoint(srcJ, 'hipL');
  const kneeL = getJoint(srcJ, 'kneeL');
  const ankleL = getJoint(srcJ, 'ankleL');
  const hipR = getJoint(srcJ, 'hipR');
  const kneeR = getJoint(srcJ, 'kneeR');
  const ankleR = getJoint(srcJ, 'ankleR');

  // Mirror left/right limbs when coupled, then transition to uncanny rigid stillness when decoupled
  const mirroredSL: [number, number, number] = [sR[0], -sR[1], -sR[2]];
  const mirroredEL: [number, number, number] = [eR[0], -eR[1], -eR[2]];
  const mirroredWL: [number, number, number] = [wR[0], -wR[1], -wR[2]];
  const mirroredSR: [number, number, number] = [sL[0], -sL[1], -sL[2]];
  const mirroredER: [number, number, number] = [eL[0], -eL[1], -eL[2]];
  const mirroredWR: [number, number, number] = [wL[0], -wL[1], -wL[2]];

  const tiltZ = (input.anomalousHeadTiltRad ?? 0.14) * smile;
  const microNod = Math.sin(input.timeSec * 0.55) * 0.012 * d;

  const decoupledExpression: HumanExpressionId =
    smile >= 0.2 ? 'sonrisa' : d > 0.35 ? 'neutral' : input.realFrame.expression;

  const frame: PhysicalActorFrame = {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [
      lerp(input.realFrame.pelvisPos[0], 0, d),
      input.realFrame.pelvisPos[1],
      lerp(input.realFrame.pelvisPos[2], 0, d),
    ],
    jointOverrides: {
      spine: lerpVec3([spine[0], -spine[1], -spine[2]], [0.03 + smile * 0.04, 0, 0], d),
      chest: lerpVec3([chest[0], -chest[1], -chest[2]], [0.01, 0, 0], d),
      neck: lerpVec3([neck[0], -neck[1], -neck[2]], [0.02, 0, tiltZ * 0.45], d),
      head: lerpVec3(
        [head[0], -head[1], -head[2]],
        [-0.03 + smile * 0.05 + microNod, 0, tiltZ],
        d
      ),
      shoulderL: lerpVec3(mirroredSL, [-0.06, 0.02, 0.08], d),
      elbowL: lerpVec3(mirroredEL, [-0.12, 0, -0.02], d),
      wristL: lerpVec3(mirroredWL, [0, 0, 0], d),
      shoulderR: lerpVec3(mirroredSR, [-0.06, -0.02, -0.08], d),
      elbowR: lerpVec3(mirroredER, [-0.12, 0, 0.02], d),
      wristR: lerpVec3(mirroredWR, [0, 0, 0], d),
      hipL: lerpVec3([hipR[0], -hipR[1], -hipR[2]], [0, 0, 0.02], d),
      kneeL: lerpVec3(kneeR, [0.04, 0, 0], d),
      ankleL: lerpVec3(ankleR, [-0.04, 0, 0], d),
      hipR: lerpVec3([hipL[0], -hipL[1], -hipL[2]], [0, 0, -0.02], d),
      kneeR: lerpVec3(kneeL, [0.04, 0, 0], d),
      ankleR: lerpVec3(ankleL, [-0.04, 0, 0], d),
    },
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: d > 0.5 ? 'relajada' : input.realFrame.rightHandPose,
    rightHandPose: d > 0.5 ? 'relajada' : input.realFrame.leftHandPose,
    expression: decoupledExpression,
    expressionWeight: smile >= 0.2 ? 0.55 + smile * 0.45 : lerp(input.realFrame.expressionWeight, 0.3, d),
    viseme: smile >= 0.35 ? (smile > 0.68 ? 'E' : 'A') : d > 0.4 ? 'silencio' : input.realFrame.viseme,
    visemeStrength: smile >= 0.35 ? 0.25 + smile * 0.48 : lerp(input.realFrame.visemeStrength ?? 0, 0, d),
    gazeYawDeg: lerp(-(input.realFrame.gazeYawDeg ?? 0), 0, d),
    gazePitchDeg: lerp(input.realFrame.gazePitchDeg ?? 0, 2, d),
  };

  const realMirrorDist = Math.abs(input.realPos[2] - input.mirrorPlaneZ);
  const reflMirrorDist = Math.abs(worldPos[2] - input.mirrorPlaneZ);
  const distanceDeltaMeters = Math.max(0, Number((realMirrorDist - reflMirrorDist).toFixed(2)));

  let statusLabel = 'Sincronizado';
  if (smile >= 0.35) {
    statusLabel = 'ANOMALÍA: Reflejo inmóvil sonriendo';
  } else if (d >= 0.45) {
    statusLabel = 'DESACOPLADO: Reflejo detenido en el cristal';
  } else if (d > 0.05) {
    statusLabel = 'Retraso sutil en reflejo';
  }

  return {
    worldPos,
    worldYaw,
    frame,
    decoupleWeight: d,
    anomalousSmileWeight: smile,
    distanceDeltaMeters,
    statusLabel,
  };
}

// ============================================================================
// PROCEDURAL HORROR AMBIENCE & FOLEY SOUND GENERATORS (24 kHz Stereo)
// ============================================================================

export type HorrorFoleyCueId =
  | 'kitchen_metallic_clink'
  | 'lamp_switch_click'
  | 'door_creak_slow'
  | 'wood_floor_creak'
  | 'bulb_flicker_buzz'
  | 'mirror_tension_sting'
  | 'blackout_thud';

export interface HorrorFoleyPresetMeta {
  id: HorrorFoleyCueId;
  label: string;
  description: string;
  defaultDurationSec: number;
  defaultPan: number;
}

export const HORROR_FOLEY_PRESETS: readonly HorrorFoleyPresetMeta[] = [
  {
    id: 'kitchen_metallic_clink',
    label: 'Ruido lejano en la cocina',
    description: 'Golpe metálico y resonancia de objeto cayendo al fondo del pasillo nocturno.',
    defaultDurationSec: 1.65,
    defaultPan: 0.58,
  },
  {
    id: 'lamp_switch_click',
    label: 'Clic de lámpara de noche',
    description: 'Interruptor mecánico seco al encender la lámpara del dormitorio.',
    defaultDurationSec: 0.28,
    defaultPan: -0.22,
  },
  {
    id: 'door_creak_slow',
    label: 'Puerta abriéndose lento',
    description: 'Crujido de bisagra de madera en silencio nocturno.',
    defaultDurationSec: 1.9,
    defaultPan: 0.14,
  },
  {
    id: 'wood_floor_creak',
    label: 'Crujido de madera bajo paso',
    description: 'Tabla del pasillo crujiendo suavemente al caminar o retroceder.',
    defaultDurationSec: 0.72,
    defaultPan: -0.08,
  },
  {
    id: 'bulb_flicker_buzz',
    label: 'Zumbido y parpadeo de foco',
    description: 'Interferencia eléctrica de 60 Hz con chisporroteo irregular en el techo.',
    defaultDurationSec: 3.4,
    defaultPan: 0.05,
  },
  {
    id: 'mirror_tension_sting',
    label: 'Resonancia psicológica del espejo',
    description: 'Armónico vítreo y grave sutil al desacoplarse el reflejo.',
    defaultDurationSec: 5.5,
    defaultPan: 0.0,
  },
  {
    id: 'blackout_thud',
    label: 'Corte a negro seco',
    description: 'Impulso subgrave amortiguado que corta la escena a silencio absoluto.',
    defaultDurationSec: 0.9,
    defaultPan: 0.0,
  },
];

function createDetRng(seed: number): () => number {
  let s = seed >>> 0 || 0x12345678;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s & 0xfffffff) / 0x10000000;
  };
}

export function synthesizeHorrorFoleyCue(
  cueId: HorrorFoleyCueId,
  sampleRate = 24000,
  panOverride?: number
): { left: Float32Array; right: Float32Array; durationSec: number } {
  const meta = HORROR_FOLEY_PRESETS.find((p) => p.id === cueId) ?? HORROR_FOLEY_PRESETS[0]!;
  const durationSec = meta.defaultDurationSec;
  const total = Math.max(128, Math.round(durationSec * sampleRate));
  const mono = new Float32Array(total);
  const rand = createDetRng(cueId.length * 7919 + 404);

  if (cueId === 'kitchen_metallic_clink') {
    // Distant muffled metallic object hitting counter + corridor echo
    let lp = 0;
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const env1 = Math.exp(-t * 8.5);
      const env2 = t > 0.24 ? Math.exp(-(t - 0.24) * 11.5) * 0.52 : 0;
      const metallic =
        (Math.sin(2 * Math.PI * 1140 * t) * 0.45 +
          Math.sin(2 * Math.PI * 1895 * t) * 0.35 +
          Math.sin(2 * Math.PI * 2670 * t) * 0.2) *
          env1 +
        (Math.sin(2 * Math.PI * 980 * t) * 0.5 + Math.sin(2 * Math.PI * 1610 * t) * 0.35) * env2;
      const thud = Math.sin(2 * Math.PI * 135 * t) * Math.exp(-t * 22) * 0.55;
      const noise = (rand() * 2 - 1) * Math.exp(-t * 28) * 0.28;
      const raw = metallic * 0.48 + thud + noise;
      // Distant wall lowpass damping
      lp += 0.32 * (raw - lp);
      mono[i] = lp * 0.72;
    }
    // Corridor slapback echo at 170ms
    const d1 = Math.round(0.17 * sampleRate);
    for (let i = d1; i < total; i++) {
      mono[i] += mono[i - d1]! * 0.34;
    }
  } else if (cueId === 'lamp_switch_click') {
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const snap1 = (rand() * 2 - 1) * Math.exp(-t * 160) * 0.72;
      const snap2 = t > 0.038 ? (rand() * 2 - 1) * Math.exp(-(t - 0.038) * 210) * 0.55 : 0;
      const body = Math.sin(2 * Math.PI * 1450 * t) * Math.exp(-t * 95) * 0.35;
      mono[i] = (snap1 + snap2 + body) * 0.75;
    }
  } else if (cueId === 'door_creak_slow') {
    let phase = 0;
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const u = t / durationSec;
      const env = Math.sin(Math.PI * u) * (0.65 + 0.35 * Math.sin(t * 9.5));
      const freq = 260 + 185 * Math.sin(u * Math.PI * 1.4) + 28 * Math.sin(t * 24);
      phase += (2 * Math.PI * freq) / sampleRate;
      const stickSlip = Math.tanh(Math.sin(phase) * 2.4) * 0.5 + Math.sin(phase * 2.02) * 0.25;
      mono[i] = stickSlip * env * 0.36;
    }
  } else if (cueId === 'wood_floor_creak') {
    let phase = 0;
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const u = t / durationSec;
      const env = Math.sin(Math.PI * u) * Math.exp(-t * 2.1);
      const freq = 148 + 75 * Math.exp(-t * 4) + 18 * Math.sin(t * 32);
      phase += (2 * Math.PI * freq) / sampleRate;
      const thump = Math.sin(2 * Math.PI * 76 * t) * Math.exp(-t * 14) * 0.45;
      mono[i] = (Math.tanh(Math.sin(phase) * 1.9) * 0.4 + thump) * env * 0.58;
    }
  } else if (cueId === 'bulb_flicker_buzz') {
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const flick = evaluateFlickerIntensity(t, 0.95, 5.1);
      const env = Math.min(1, t / 0.12) * Math.min(1, (durationSec - t) / 0.25);
      const hum =
        Math.sin(2 * Math.PI * 60 * t) * 0.35 +
        Math.sin(2 * Math.PI * 120 * t) * 0.28 +
        Math.sin(2 * Math.PI * 180 * t) * 0.14;
      const spark = flick < 0.32 ? (rand() * 2 - 1) * 0.52 : (rand() * 2 - 1) * 0.04;
      mono[i] = (hum * (0.35 + flick * 0.65) + spark) * env * 0.38;
    }
  } else if (cueId === 'mirror_tension_sting') {
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const u = t / durationSec;
      const env = Math.pow(Math.min(1, u / 0.35), 1.4) * Math.min(1, (1 - u) / 0.18);
      // Cold bowed glass overtones + deep sub-bass pressure
      const sub = Math.sin(2 * Math.PI * (44 - u * 4) * t) * 0.55;
      const glass =
        Math.sin(2 * Math.PI * (528 + Math.sin(t * 1.4) * 3.5) * t) * 0.14 +
        Math.sin(2 * Math.PI * (791 + Math.cos(t * 0.9) * 4.2) * t) * 0.08 +
        Math.sin(2 * Math.PI * (1186) * t) * 0.04 * u;
      mono[i] = (sub + glass) * env * 0.48;
    }
  } else if (cueId === 'blackout_thud') {
    for (let i = 0; i < total; i++) {
      const t = i / sampleRate;
      const freq = 92 * Math.exp(-t * 4.5) + 30;
      const thump = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 5.2);
      const click = (rand() * 2 - 1) * Math.exp(-t * 85) * 0.32;
      mono[i] = (thump * 0.78 + click) * 0.82;
    }
  }

  const pan = Math.max(-0.95, Math.min(0.95, panOverride ?? meta.defaultPan));
  const lGain = Math.cos(((pan + 1) * Math.PI) / 4);
  const rGain = Math.sin(((pan + 1) * Math.PI) / 4);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    left[i] = mono[i]! * lGain;
    right[i] = mono[i]! * rGain;
  }
  return { left, right, durationSec };
}

export interface HorrorAmbientBedConfig {
  durationSec: number;
  sampleRate?: number;
  /** Time ranges [start, end] where silence should drop extra low for psychological dread */
  silencePockets?: readonly [number, number][];
  /** Time window where sub-bass tension gradually rises toward the mirror climax */
  tensionRiseWindow?: [number, number];
  /** Hard cut to dead silence timestamp */
  hardCutSec?: number;
}

/**
 * Generates an atmospheric nocturnal apartment soundscape with intentional silence pockets
 * and subtle psychological sub-bass tension (never cheesy jump-scare noise).
 */
export function renderHorrorAmbientBed(config: HorrorAmbientBedConfig): {
  left: Float32Array;
  right: Float32Array;
} {
  const sr = config.sampleRate ?? 24000;
  const total = Math.max(sr, Math.round(config.durationSec * sr));
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const randL = createDetRng(90210);
  const randR = createDetRng(90211);

  let lpL = 0;
  let lpR = 0;
  let windL = 0;
  let windR = 0;

  const [tStart, tEnd] = config.tensionRiseWindow ?? [28, 67.5];
  const hardCut = config.hardCutSec ?? config.durationSec;

  for (let i = 0; i < total; i++) {
    const t = i / sr;

    // Dead silence right at and briefly after hard cut, then faint abyss room-tone
    let silenceMul = 1;
    if (t >= hardCut && t < hardCut + 1.8) {
      silenceMul = 0.04;
    } else if (t >= hardCut + 1.8) {
      silenceMul = 0.22;
    }

    if (config.silencePockets) {
      for (const [s0, s1] of config.silencePockets) {
        if (t >= s0 && t <= s1) {
          silenceMul = Math.min(silenceMul, 0.25);
        }
      }
    }

    // Gentle nocturnal room tone (low-passed pink-ish air)
    const nL = randL() * 2 - 1;
    const nR = randR() * 2 - 1;
    lpL += 0.018 * (nL - lpL);
    lpR += 0.018 * (nR - lpR);
    windL += 0.004 * (lpL - windL);
    windR += 0.004 * (lpR - windR);

    const windSwell = 0.55 + 0.45 * Math.sin(t * 0.23);
    const roomToneL = (lpL * 0.045 + windL * 0.075 * windSwell) * silenceMul;
    const roomToneR = (lpR * 0.045 + windR * 0.075 * windSwell) * silenceMul;

    // Subtle rising psychological sub-bass drone during hallway & mirror confrontation
    let tension = 0;
    if (t > tStart && t < hardCut) {
      tension = clamp01((t - tStart) / Math.max(1, tEnd - tStart));
    }
    const drone =
      tension > 0
        ? (Math.sin(2 * Math.PI * 42 * t) * 0.55 +
            Math.sin(2 * Math.PI * 63.5 * t) * 0.25 +
            Math.sin(2 * Math.PI * 126.2 * t) * 0.08 * tension) *
          (0.03 + tension * 0.14) *
          silenceMul
        : 0;

    // Distant slow house refrigerator / night electrical hum (very quiet, authentic)
    const houseHum =
      (Math.sin(2 * Math.PI * 58 * t) * 0.014 + Math.sin(2 * Math.PI * 116 * t) * 0.006) *
      silenceMul;

    left[i] = roomToneL + drone + houseHum;
    right[i] = roomToneR + drone * 0.96 + houseHum;
  }

  return { left, right };
}
