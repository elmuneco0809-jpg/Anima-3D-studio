import {
  clampFacial,
  createNeutralUniversalFacialState,
  type UniversalFacialState,
} from '../facial/facialTypes';

// ─────────────────────────────────────────────────────────────────────────────
// 1. 17 BLENDABLE NARRATIVE EXPRESSIONS + MICRO-EXPRESSIONS
// ─────────────────────────────────────────────────────────────────────────────
export type NarrativeExpressionId =
  | 'neutral'
  | 'alegria'
  | 'confusion'
  | 'preocupacion'
  | 'agotamiento'
  | 'irritacion'
  | 'enojo'
  | 'tristeza'
  | 'miedo'
  | 'desorientacion'
  | 'panico'
  | 'alivio'
  | 'sorpresa'
  | 'sospecha'
  | 'incredulidad'
  | 'concentracion'
  | 'mirada_vacia';

export interface NarrativeExpressionMeta {
  id: NarrativeExpressionId;
  label: string;
  shortLabel: string;
  category: 'neutra' | 'positiva' | 'tension' | 'agotamiento' | 'crisis';
  baseState: Partial<UniversalFacialState>;
}

export interface ExpressionMixEntry {
  expression: NarrativeExpressionId;
  weight: number;
}

export const NARRATIVE_EXPRESSIONS: readonly NarrativeExpressionMeta[] = [
  { id: 'neutral', label: 'Neutral', shortLabel: 'Neutral', category: 'neutra', baseState: {} },
  { id: 'alegria', label: 'Alegría', shortLabel: 'Alegría', category: 'positiva', baseState: { smileL: 0.76, smileR: 0.76, cheekL: 0.56, cheekR: 0.56, eyeSquintL: 0.4, eyeSquintR: 0.4, browRaiseL: 0.24, browRaiseR: 0.24 } },
  { id: 'confusion', label: 'Confusión', shortLabel: 'Confusión', category: 'tension', baseState: { browRaiseL: 0.36, browRaiseR: -0.22, browTiltL: -0.35, browTiltR: 0.45, eyeSquintR: 0.32, smileL: -0.14, smileR: -0.05, headRoll: 0.1 } },
  { id: 'preocupacion', label: 'Preocupación', shortLabel: 'Preocup.', category: 'tension', baseState: { browRaiseL: 0.26, browRaiseR: 0.26, browTiltL: -0.58, browTiltR: -0.58, smileL: -0.26, smileR: -0.26, lipPress: 0.24, tension: 0.35 } },
  { id: 'agotamiento', label: 'Agotamiento', shortLabel: 'Agotado', category: 'agotamiento', baseState: { eyeOpenL: 0.52, eyeOpenR: 0.52, browRaiseL: -0.28, browRaiseR: -0.28, browTiltL: -0.22, browTiltR: -0.22, smileL: -0.22, smileR: -0.22, jawOpen: 0.08, headPitch: 0.14 } },
  { id: 'irritacion', label: 'Irritación', shortLabel: 'Irritación', category: 'tension', baseState: { browRaiseL: -0.35, browRaiseR: -0.35, browTiltL: 0.55, browTiltR: 0.55, eyeSquintL: 0.4, eyeSquintR: 0.4, lipPress: 0.48, smileL: -0.28, smileR: -0.18, tension: 0.48 } },
  { id: 'enojo', label: 'Enojo', shortLabel: 'Enojo', category: 'crisis', baseState: { browRaiseL: -0.58, browRaiseR: -0.58, browTiltL: 0.85, browTiltR: 0.85, eyeSquintL: 0.52, eyeSquintR: 0.52, teethClench: 0.55, upperLipLift: 0.32, smileL: -0.45, smileR: -0.45, tension: 0.82 } },
  { id: 'tristeza', label: 'Tristeza', shortLabel: 'Tristeza', category: 'agotamiento', baseState: { browRaiseL: 0.34, browRaiseR: 0.34, browTiltL: -0.78, browTiltR: -0.78, eyeOpenL: 0.78, eyeOpenR: 0.78, smileL: -0.55, smileR: -0.55, headPitch: 0.16 } },
  { id: 'miedo', label: 'Miedo', shortLabel: 'Miedo', category: 'crisis', baseState: { eyeOpenL: 1.0, eyeOpenR: 1.0, browRaiseL: 0.78, browRaiseR: 0.78, browTiltL: -0.45, browTiltR: -0.45, jawOpen: 0.28, mouthWidth: -0.25, tension: 0.76 } },
  { id: 'desorientacion', label: 'Desorientación', shortLabel: 'Desorient.', category: 'agotamiento', baseState: { eyeOpenL: 0.68, eyeOpenR: 0.76, browRaiseL: 0.22, browRaiseR: -0.12, browTiltL: -0.35, jawOpen: 0.14, smileL: -0.15, smileR: -0.15, headRoll: -0.14 } },
  { id: 'panico', label: 'Pánico', shortLabel: 'Pánico', category: 'crisis', baseState: { eyeOpenL: 1.0, eyeOpenR: 1.0, browRaiseL: 0.92, browRaiseR: 0.92, browTiltL: -0.62, browTiltR: -0.62, jawOpen: 0.54, lowerLipDrop: 0.45, tension: 0.95 } },
  { id: 'alivio', label: 'Alivio', shortLabel: 'Alivio', category: 'positiva', baseState: { eyeOpenL: 0.72, eyeOpenR: 0.72, browRaiseL: 0.14, browRaiseR: 0.14, smileL: 0.38, smileR: 0.38, jawOpen: 0.06, headPitch: -0.05 } },
  { id: 'sorpresa', label: 'Sorpresa', shortLabel: 'Sorpresa', category: 'tension', baseState: { eyeOpenL: 1.0, eyeOpenR: 1.0, browRaiseL: 0.86, browRaiseR: 0.86, jawOpen: 0.42, lipRound: 0.48 } },
  { id: 'sospecha', label: 'Sospecha', shortLabel: 'Sospecha', category: 'tension', baseState: { eyeSquintL: 0.58, eyeSquintR: 0.28, browRaiseL: -0.28, browRaiseR: 0.32, browTiltL: 0.42, lipPress: 0.36, headYaw: 0.12 } },
  { id: 'incredulidad', label: 'Incredulidad', shortLabel: 'Incrédulo', category: 'tension', baseState: { browRaiseL: 0.62, browRaiseR: -0.08, eyeOpenL: 0.96, eyeOpenR: 0.82, jawOpen: 0.18, smileL: -0.12, smileR: 0.08 } },
  { id: 'concentracion', label: 'Concentración', shortLabel: 'Concentr.', category: 'neutra', baseState: { eyeSquintL: 0.32, eyeSquintR: 0.32, browRaiseL: -0.22, browRaiseR: -0.22, browTiltL: 0.38, browTiltR: 0.38, lipPress: 0.25 } },
  { id: 'mirada_vacia', label: 'Mirada vacía', shortLabel: 'Vacía', category: 'agotamiento', baseState: { eyeOpenL: 0.6, eyeOpenR: 0.6, browRaiseL: -0.1, browRaiseR: -0.1, smileL: -0.1, smileR: -0.1, jawOpen: 0.05, tension: 0.0 } },
];

// ─────────────────────────────────────────────────────────────────────────────
// 2. 8 GAZE MODES (INDEPENDENT EYE / HEAD / TORSO)
// ─────────────────────────────────────────────────────────────────────────────
export type NarrativeGazeModeId =
  | 'mirar_otro_personaje'
  | 'mirar_camara'
  | 'mirar_objeto'
  | 'mirar_ventana'
  | 'mirar_suelo'
  | 'mirar_horizonte'
  | 'evitar_contacto_visual'
  | 'mirada_perdida';

export const NARRATIVE_GAZE_MODES: readonly { id: NarrativeGazeModeId; label: string; shortLabel: string }[] = [
  { id: 'mirar_otro_personaje', label: 'Mirar a otro personaje', shortLabel: 'Otro personaje' },
  { id: 'mirar_camara', label: 'Mirar a cámara', shortLabel: 'A cámara' },
  { id: 'mirar_objeto', label: 'Mirar a un objeto', shortLabel: 'Objeto' },
  { id: 'mirar_ventana', label: 'Mirar hacia la ventana', shortLabel: 'Ventana' },
  { id: 'mirar_suelo', label: 'Mirar al suelo', shortLabel: 'Al suelo' },
  { id: 'mirar_horizonte', label: 'Mirar al horizonte', shortLabel: 'Horizonte' },
  { id: 'evitar_contacto_visual', label: 'Evitar contacto visual', shortLabel: 'Evitar mirada' },
  { id: 'mirada_perdida', label: 'Mirada perdida / ausente', shortLabel: 'Perdida' },
];

export interface EvaluatedGazeOffsets {
  eyeX: number;
  eyeY: number;
  headYaw: number;
  headPitch: number;
  torsoYaw: number;
}

export function evaluateNarrativeGaze(params: {
  mode: NarrativeGazeModeId;
  timeSec: number;
  actorPos: [number, number, number];
  actorYaw: number;
  targetWorldPos?: [number, number, number];
  attentionDrift?: number;
  seed?: number;
}): EvaluatedGazeOffsets {
  const { mode, timeSec, actorPos, actorYaw, targetWorldPos, attentionDrift = 0, seed = 0 } = params;
  const t = timeSec + seed * 1.37;

  const computeRelativeAngles = (target: [number, number, number]) => {
    const dx = target[0] - actorPos[0];
    const dz = target[2] - actorPos[2];
    const dy = target[1] - (actorPos[1] + 1.52);
    const worldAngle = Math.atan2(dx, dz);
    let relYaw = worldAngle - actorYaw;
    while (relYaw > Math.PI) relYaw -= Math.PI * 2;
    while (relYaw < -Math.PI) relYaw += Math.PI * 2;
    const horiz = Math.max(0.25, Math.hypot(dx, dz));
    const relPitch = Math.atan2(-dy, horiz);
    return { relYaw, relPitch };
  };

  let eyeX = 0;
  let eyeY = 0;
  let headYaw = 0;
  let headPitch = 0;
  let torsoYaw = 0;

  if (
    (mode === 'mirar_otro_personaje' || mode === 'mirar_camara' || mode === 'mirar_objeto') &&
    targetWorldPos
  ) {
    const { relYaw, relPitch } = computeRelativeAngles(targetWorldPos);
    torsoYaw = clampFacial(relYaw * 0.22, -0.35, 0.35);
    headYaw = clampFacial((relYaw - torsoYaw) * 0.68, -0.68, 0.68);
    eyeX = clampFacial((relYaw - torsoYaw - headYaw) * 1.15, -0.85, 0.85);
    headPitch = clampFacial(relPitch * 0.62, -0.45, 0.45);
    eyeY = clampFacial(-(relPitch - headPitch) * 1.1, -0.75, 0.75);
  } else if (mode === 'mirar_ventana') {
    headYaw = 0.42 + Math.sin(t * 0.25) * 0.06;
    headPitch = -0.06;
    eyeX = 0.28;
    eyeY = 0.08;
    torsoYaw = 0.14;
  } else if (mode === 'mirar_suelo') {
    headPitch = 0.36 + Math.sin(t * 0.4) * 0.03;
    eyeY = -0.52;
    eyeX = Math.sin(t * 0.35) * 0.12;
  } else if (mode === 'mirar_horizonte') {
    headYaw = Math.sin(t * 0.22) * 0.16;
    headPitch = -0.04;
    eyeX = Math.sin(t * 0.45) * 0.18;
    eyeY = 0.04;
  } else if (mode === 'evitar_contacto_visual') {
    const side = Math.sin(seed + 1) >= 0 ? 1 : -1;
    headYaw = side * (0.34 + Math.sin(t * 0.6) * 0.08);
    headPitch = 0.16;
    eyeX = side * 0.55;
    eyeY = -0.32;
  } else if (mode === 'mirada_perdida') {
    headYaw = Math.sin(t * 0.18) * 0.08;
    headPitch = 0.1 + Math.sin(t * 0.27) * 0.05;
    eyeX = Math.sin(t * 0.15) * 0.12;
    eyeY = -0.15;
  }

  // Natural micro-saccades + fatigue attention drift
  const saccadeX = Math.sin(t * 1.9) * 0.04 + Math.sin(t * 0.55) * 0.18 * attentionDrift;
  const saccadeY = Math.cos(t * 1.4) * 0.03 - 0.16 * attentionDrift;
  return {
    eyeX: clampFacial(eyeX + saccadeX, -0.95, 0.95),
    eyeY: clampFacial(eyeY + saccadeY, -0.85, 0.85),
    headYaw: clampFacial(headYaw, -0.78, 0.78),
    headPitch: clampFacial(headPitch, -0.52, 0.55),
    torsoYaw: clampFacial(torsoYaw, -0.45, 0.45),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. 0-100% PROGRESSIVE FATIGUE SYSTEM (5 NON-HOUR-BOUND PRESETS + 12 PARAMS)
// ─────────────────────────────────────────────────────────────────────────────
export type FatiguePresetId =
  | 'descansado'
  | 'cansancio_leve'
  | 'cansancio_moderado'
  | 'agotamiento_severo'
  | 'colapso_fisico';

export interface FatigueProfile {
  /** 0..100 overall fatigue index */
  levelPercent: number;
  presetId: FatiguePresetId;
  /** 0..1 visual dark circles under eyes */
  darkCircles: number;
  /** 0..1 heavy upper eyelids */
  eyelidDroop: number;
  /** 0..1 hunched/slumped spine posture */
  postureSlump: number;
  /** 0.3..1.0 movement velocity multiplier */
  movementSpeed: number;
  /** 0..1 slower / prolonged blinking */
  blinkRate: number;
  /** 0..1 (1 = normal coordination, 0 = clumsy) */
  coordination: number;
  /** 0..1 (1 = stable balance, 0 = swaying/unsteady) */
  stability: number;
  /** 0..1 heavy/deep breathing amplitude */
  breathing: number;
  /** 0..1 facial muscle slackness & fatigue */
  facialFatigue: number;
  /** 0..1 head droop / micro-nods */
  headDroop: number;
  /** 0..1 visual attention loss / drift */
  attentionDrift: number;
  /** 0..1 disheveled hair/wardrobe wear */
  hairWardrobeDishevel: number;
}

export interface FatiguePresetMeta {
  id: FatiguePresetId;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  profile: FatigueProfile;
}

export const FATIGUE_PRESETS: readonly FatiguePresetMeta[] = [
  {
    id: 'descansado',
    code: 'F0',
    label: 'Descansado',
    shortLabel: 'Descansado',
    description: 'Postura erguida, parpadeo ágil, mirada firme y coordinación plena.',
    profile: {
      levelPercent: 0,
      presetId: 'descansado',
      darkCircles: 0.0,
      eyelidDroop: 0.0,
      postureSlump: 0.0,
      movementSpeed: 1.0,
      blinkRate: 0.1,
      coordination: 1.0,
      stability: 1.0,
      breathing: 0.15,
      facialFatigue: 0.0,
      headDroop: 0.0,
      attentionDrift: 0.0,
      hairWardrobeDishevel: 0.0,
    },
  },
  {
    id: 'cansancio_leve',
    code: 'F1',
    label: 'Cansancio leve',
    shortLabel: 'Leve',
    description: 'Primeras ojeras sutiles, párpados ligeramente cargados y bostezos ocasionales.',
    profile: {
      levelPercent: 25,
      presetId: 'cansancio_leve',
      darkCircles: 0.22,
      eyelidDroop: 0.22,
      postureSlump: 0.18,
      movementSpeed: 0.88,
      blinkRate: 0.32,
      coordination: 0.88,
      stability: 0.9,
      breathing: 0.32,
      facialFatigue: 0.22,
      headDroop: 0.15,
      attentionDrift: 0.18,
      hairWardrobeDishevel: 0.12,
    },
  },
  {
    id: 'cansancio_moderado',
    code: 'F2',
    label: 'Cansancio moderado',
    shortLabel: 'Moderado',
    description: 'Ojeras marcadas, hombros caídos, ritmo motor reducido y atención intermitente.',
    profile: {
      levelPercent: 50,
      presetId: 'cansancio_moderado',
      darkCircles: 0.48,
      eyelidDroop: 0.46,
      postureSlump: 0.44,
      movementSpeed: 0.72,
      blinkRate: 0.54,
      coordination: 0.68,
      stability: 0.72,
      breathing: 0.55,
      facialFatigue: 0.48,
      headDroop: 0.38,
      attentionDrift: 0.44,
      hairWardrobeDishevel: 0.36,
    },
  },
  {
    id: 'agotamiento_severo',
    code: 'F3',
    label: 'Agotamiento severo',
    shortLabel: 'Severo',
    description: 'Párpados muy pesados, parpadeo lento, micro-cabeceos y pérdida visible de equilibrio.',
    profile: {
      levelPercent: 78,
      presetId: 'agotamiento_severo',
      darkCircles: 0.78,
      eyelidDroop: 0.72,
      postureSlump: 0.74,
      movementSpeed: 0.52,
      blinkRate: 0.78,
      coordination: 0.4,
      stability: 0.42,
      breathing: 0.78,
      facialFatigue: 0.76,
      headDroop: 0.68,
      attentionDrift: 0.74,
      hairWardrobeDishevel: 0.68,
    },
  },
  {
    id: 'colapso_fisico',
    code: 'F4',
    label: 'Colapso físico extremo',
    shortLabel: 'Colapso',
    description: 'Agotamiento límite: cuerpo vencido, respiración honda, coordinación mínima y microsueños.',
    profile: {
      levelPercent: 96,
      presetId: 'colapso_fisico',
      darkCircles: 0.96,
      eyelidDroop: 0.88,
      postureSlump: 0.94,
      movementSpeed: 0.35,
      blinkRate: 0.95,
      coordination: 0.16,
      stability: 0.18,
      breathing: 0.95,
      facialFatigue: 0.94,
      headDroop: 0.9,
      attentionDrift: 0.92,
      hairWardrobeDishevel: 0.9,
    },
  },
];

export function createFatigueProfileFromPreset(id: FatiguePresetId): FatigueProfile {
  const found = FATIGUE_PRESETS.find((p) => p.id === id) ?? FATIGUE_PRESETS[0];
  return { ...found.profile };
}

export function createFatigueProfileFromPercent(levelPctRaw: number): FatigueProfile {
  const pct = Math.max(0, Math.min(100, Number.isFinite(levelPctRaw) ? levelPctRaw : 0));
  const f = pct / 100;
  const presetId: FatiguePresetId =
    pct < 12
      ? 'descansado'
      : pct < 38
        ? 'cansancio_leve'
        : pct < 64
          ? 'cansancio_moderado'
          : pct < 88
            ? 'agotamiento_severo'
            : 'colapso_fisico';
  return {
    levelPercent: Math.round(pct),
    presetId,
    darkCircles: Number(clampFacial(f * 0.98, 0, 1).toFixed(3)),
    eyelidDroop: Number(clampFacial(f * 0.9, 0, 1).toFixed(3)),
    postureSlump: Number(clampFacial(f * 0.95, 0, 1).toFixed(3)),
    movementSpeed: Number(clampFacial(1 - f * 0.65, 0.3, 1).toFixed(3)),
    blinkRate: Number(clampFacial(0.1 + f * 0.88, 0, 1).toFixed(3)),
    coordination: Number(clampFacial(1 - f * 0.84, 0.1, 1).toFixed(3)),
    stability: Number(clampFacial(1 - f * 0.82, 0.1, 1).toFixed(3)),
    breathing: Number(clampFacial(0.15 + f * 0.82, 0, 1).toFixed(3)),
    facialFatigue: Number(clampFacial(f * 0.96, 0, 1).toFixed(3)),
    headDroop: Number(clampFacial(f * 0.92, 0, 1).toFixed(3)),
    attentionDrift: Number(clampFacial(f * 0.94, 0, 1).toFixed(3)),
    hairWardrobeDishevel: Number(clampFacial(f * 0.9, 0, 1).toFixed(3)),
  };
}

/**
 * Blends multiple narrative expressions + physiological micro-expressions + fatigue + gaze
 * into a clean anatomically-bounded UniversalFacialState.
 */
export function evaluateNarrativeFacialState(params: {
  expressions: readonly ExpressionMixEntry[];
  fatigue: FatigueProfile;
  gaze: EvaluatedGazeOffsets;
  timeSec: number;
  visemeOverlay?: Partial<UniversalFacialState> | null;
  seed?: number;
}): UniversalFacialState {
  const state = createNeutralUniversalFacialState();
  const { expressions, fatigue, gaze, timeSec, visemeOverlay, seed = 0 } = params;
  const t = timeSec + seed * 1.91;

  for (const entry of expressions) {
    const w = clampFacial(entry.weight, 0, 1);
    if (w <= 0.001) continue;
    const meta = NARRATIVE_EXPRESSIONS.find((e) => e.id === entry.expression);
    if (!meta) continue;
    const b = meta.baseState;
    if (b.jawOpen !== undefined) state.jawOpen += b.jawOpen * w;
    if (b.mouthWidth !== undefined) state.mouthWidth += b.mouthWidth * w;
    if (b.lipRound !== undefined) state.lipRound += b.lipRound * w;
    if (b.upperLipLift !== undefined) state.upperLipLift += b.upperLipLift * w;
    if (b.lowerLipDrop !== undefined) state.lowerLipDrop += b.lowerLipDrop * w;
    if (b.smileL !== undefined) state.smileL += (b.smileL - 0.08) * w;
    if (b.smileR !== undefined) state.smileR += (b.smileR - 0.08) * w;
    if (b.lipPress !== undefined) state.lipPress += b.lipPress * w;
    if (b.teethClench !== undefined) state.teethClench += b.teethClench * w;
    if (b.cheekL !== undefined) state.cheekL += b.cheekL * w;
    if (b.cheekR !== undefined) state.cheekR += b.cheekR * w;
    if (b.eyeOpenL !== undefined) state.eyeOpenL += (b.eyeOpenL - 0.94) * w;
    if (b.eyeOpenR !== undefined) state.eyeOpenR += (b.eyeOpenR - 0.94) * w;
    if (b.eyeSquintL !== undefined) state.eyeSquintL += b.eyeSquintL * w;
    if (b.eyeSquintR !== undefined) state.eyeSquintR += b.eyeSquintR * w;
    if (b.browRaiseL !== undefined) state.browRaiseL += b.browRaiseL * w;
    if (b.browRaiseR !== undefined) state.browRaiseR += b.browRaiseR * w;
    if (b.browTiltL !== undefined) state.browTiltL += b.browTiltL * w;
    if (b.browTiltR !== undefined) state.browTiltR += b.browTiltR * w;
    if (b.headPitch !== undefined) state.headPitch += b.headPitch * w;
    if (b.headYaw !== undefined) state.headYaw += b.headYaw * w;
    if (b.headRoll !== undefined) state.headRoll += b.headRoll * w;
    if (b.tension !== undefined) state.tension += b.tension * w;
  }

  // Fatigue eyelid droop, slow prolonged blinking, and facial slackness
  state.eyeOpenL -= fatigue.eyelidDroop * 0.44;
  state.eyeOpenR -= fatigue.eyelidDroop * 0.44;
  state.smileL -= fatigue.facialFatigue * 0.16;
  state.smileR -= fatigue.facialFatigue * 0.16;
  state.browRaiseL -= fatigue.facialFatigue * 0.14;
  state.browRaiseR -= fatigue.facialFatigue * 0.14;

  // Natural blink cycle (prolonged duration when fatigued)
  const blinkPeriod = 3.8 - fatigue.blinkRate * 0.9;
  const blinkDuration = 0.14 + fatigue.blinkRate * 0.34;
  const cyclePos = ((t % blinkPeriod) + blinkPeriod) % blinkPeriod;
  if (cyclePos < blinkDuration) {
    const blinkAmt = Math.sin((cyclePos / blinkDuration) * Math.PI);
    state.eyeOpenL *= 1 - blinkAmt * 0.92;
    state.eyeOpenR *= 1 - blinkAmt * 0.92;
  }

  // Subtle living micro-expressions
  state.browRaiseL += Math.sin(t * 0.85) * 0.04;
  state.browRaiseR += Math.sin(t * 0.85 + 0.25) * 0.04;
  state.gazeX = gaze.eyeX;
  state.gazeY = gaze.eyeY;
  state.headYaw += gaze.headYaw;
  state.headPitch += gaze.headPitch + fatigue.headDroop * 0.18;

  // Dialogue viseme overlay
  if (visemeOverlay) {
    if (visemeOverlay.jawOpen !== undefined) state.jawOpen = Math.max(state.jawOpen, visemeOverlay.jawOpen);
    if (visemeOverlay.mouthWidth !== undefined) state.mouthWidth += visemeOverlay.mouthWidth;
    if (visemeOverlay.lipRound !== undefined) state.lipRound = Math.max(state.lipRound, visemeOverlay.lipRound);
    if (visemeOverlay.upperLipLift !== undefined) state.upperLipLift += visemeOverlay.upperLipLift;
    if (visemeOverlay.lowerLipDrop !== undefined) state.lowerLipDrop += visemeOverlay.lowerLipDrop;
    if (visemeOverlay.tongueHeight !== undefined) state.tongueHeight = visemeOverlay.tongueHeight;
    if (visemeOverlay.lipPress !== undefined) state.lipPress = Math.max(state.lipPress, visemeOverlay.lipPress);
  }

  state.jawOpen = clampFacial(state.jawOpen, 0, 1);
  state.mouthWidth = clampFacial(state.mouthWidth, -1, 1);
  state.lipRound = clampFacial(state.lipRound, 0, 1);
  state.eyeOpenL = clampFacial(state.eyeOpenL, 0.04, 1);
  state.eyeOpenR = clampFacial(state.eyeOpenR, 0.04, 1);
  state.browRaiseL = clampFacial(state.browRaiseL, -1, 1);
  state.browRaiseR = clampFacial(state.browRaiseR, -1, 1);
  state.browTiltL = clampFacial(state.browTiltL, -1, 1);
  state.browTiltR = clampFacial(state.browTiltR, -1, 1);
  state.smileL = clampFacial(state.smileL, -1, 1);
  state.smileR = clampFacial(state.smileR, -1, 1);
  state.tension = clampFacial(state.tension, 0, 1);
  return state;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. 45 ADVANCED URBAN NARRATIVE ANIMATIONS (4 CATEGORIES)
// ─────────────────────────────────────────────────────────────────────────────
export type UrbanAnimationCategoryId = 'domesticas' | 'agotamiento' | 'emocionales' | 'medicas';

export type UrbanAnimationId =
  // Domésticas (14)
  | 'acostarse'
  | 'intentar_dormir'
  | 'dar_vueltas_cama'
  | 'despertar_bruscamente'
  | 'sentarse_borde_cama'
  | 'levantarse_cama'
  | 'caminar_descalzo_casa'
  | 'mirar_reloj'
  | 'mirar_ventana'
  | 'abrir_cerrar_cortina'
  | 'encender_apagar_lampara'
  | 'preparar_cafe'
  | 'beber_agua_cafe'
  | 'usar_telefono'
  // Agotamiento y sueño (12)
  | 'bostezar'
  | 'frotarse_ojos'
  | 'masajearse_sienes'
  | 'apoyarse_pared'
  | 'apoyarse_mesa'
  | 'cabecear_sueno'
  | 'microsueno_sentado'
  | 'caminar_agotado'
  | 'perder_equilibrio'
  | 'sentarse_desplomado'
  | 'respirar_pesadamente'
  | 'colapsar_cansancio'
  // Emocionales y sociales (11)
  | 'escuchar_atento'
  | 'conversar_gestos'
  | 'asentir'
  | 'negar_cabeza'
  | 'encogerse_hombros'
  | 'discutir_tenso'
  | 'calmar_alguien'
  | 'mirar_alrededor_inquieto'
  | 'detenerse_sobresalto'
  | 'retroceder_miedo'
  | 'cubrirse_rostro'
  // Médicas y urbanas (8)
  | 'revisar_pulso'
  | 'examinar_pupilas'
  | 'tomar_notas_clinicas'
  | 'esperar_impaciente'
  | 'hacer_fila'
  | 'comprar_supermercado'
  | 'reportar_noticias_camara'
  | 'conducir_vehiculo';

export interface UrbanAnimationMeta {
  id: UrbanAnimationId;
  category: UrbanAnimationCategoryId;
  label: string;
  shortLabel: string;
  defaultDurationSec: number;
  loopable: boolean;
}

export const URBAN_ANIMATION_CATEGORIES: readonly { id: UrbanAnimationCategoryId; label: string }[] = [
  { id: 'domesticas', label: 'Domésticas (14)' },
  { id: 'agotamiento', label: 'Agotamiento (12)' },
  { id: 'emocionales', label: 'Emocionales (11)' },
  { id: 'medicas', label: 'Médicas y urbanas (8)' },
];

export const URBAN_ANIMATIONS: readonly UrbanAnimationMeta[] = [
  // Domésticas (14)
  { id: 'acostarse', category: 'domesticas', label: 'Acostarse en cama', shortLabel: 'Acostarse', defaultDurationSec: 3.5, loopable: true },
  { id: 'intentar_dormir', category: 'domesticas', label: 'Intentar dormir', shortLabel: 'Intentar dormir', defaultDurationSec: 4.5, loopable: true },
  { id: 'dar_vueltas_cama', category: 'domesticas', label: 'Dar vueltas en la cama', shortLabel: 'Dar vueltas', defaultDurationSec: 5.0, loopable: true },
  { id: 'despertar_bruscamente', category: 'domesticas', label: 'Despertar bruscamente', shortLabel: 'Despertar', defaultDurationSec: 2.8, loopable: false },
  { id: 'sentarse_borde_cama', category: 'domesticas', label: 'Sentarse en el borde de la cama', shortLabel: 'Borde cama', defaultDurationSec: 4.0, loopable: true },
  { id: 'levantarse_cama', category: 'domesticas', label: 'Levantarse de la cama', shortLabel: 'Levantarse', defaultDurationSec: 3.2, loopable: false },
  { id: 'caminar_descalzo_casa', category: 'domesticas', label: 'Caminar despacio por casa', shortLabel: 'Caminar casa', defaultDurationSec: 5.0, loopable: true },
  { id: 'mirar_reloj', category: 'domesticas', label: 'Mirar el reloj', shortLabel: 'Mirar reloj', defaultDurationSec: 3.0, loopable: true },
  { id: 'mirar_ventana', category: 'domesticas', label: 'Mirar por la ventana', shortLabel: 'Ventana', defaultDurationSec: 4.5, loopable: true },
  { id: 'abrir_cerrar_cortina', category: 'domesticas', label: 'Abrir / cerrar cortina', shortLabel: 'Cortina', defaultDurationSec: 3.2, loopable: false },
  { id: 'encender_apagar_lampara', category: 'domesticas', label: 'Encender / apagar lámpara', shortLabel: 'Lámpara', defaultDurationSec: 2.5, loopable: false },
  { id: 'preparar_cafe', category: 'domesticas', label: 'Preparar café', shortLabel: 'Preparar café', defaultDurationSec: 4.5, loopable: true },
  { id: 'beber_agua_cafe', category: 'domesticas', label: 'Beber agua o café', shortLabel: 'Beber taza', defaultDurationSec: 3.8, loopable: true },
  { id: 'usar_telefono', category: 'domesticas', label: 'Usar el teléfono móvil', shortLabel: 'Teléfono', defaultDurationSec: 4.0, loopable: true },
  // Agotamiento (12)
  { id: 'bostezar', category: 'agotamiento', label: 'Bostezar profundamente', shortLabel: 'Bostezar', defaultDurationSec: 3.6, loopable: true },
  { id: 'frotarse_ojos', category: 'agotamiento', label: 'Frotarse los ojos', shortLabel: 'Frotar ojos', defaultDurationSec: 3.6, loopable: true },
  { id: 'masajearse_sienes', category: 'agotamiento', label: 'Masajearse las sienes', shortLabel: 'Sienes', defaultDurationSec: 4.0, loopable: true },
  { id: 'apoyarse_pared', category: 'agotamiento', label: 'Apoyarse en la pared', shortLabel: 'Apoyo pared', defaultDurationSec: 4.5, loopable: true },
  { id: 'apoyarse_mesa', category: 'agotamiento', label: 'Apoyarse sobre una mesa', shortLabel: 'Apoyo mesa', defaultDurationSec: 4.5, loopable: true },
  { id: 'cabecear_sueno', category: 'agotamiento', label: 'Cabecear de sueño', shortLabel: 'Cabecear', defaultDurationSec: 4.2, loopable: true },
  { id: 'microsueno_sentado', category: 'agotamiento', label: 'Microsueño sentado', shortLabel: 'Microsueño', defaultDurationSec: 4.8, loopable: true },
  { id: 'caminar_agotado', category: 'agotamiento', label: 'Caminar agotado', shortLabel: 'Paso agotado', defaultDurationSec: 5.0, loopable: true },
  { id: 'perder_equilibrio', category: 'agotamiento', label: 'Perder el equilibrio', shortLabel: 'Tambalear', defaultDurationSec: 3.2, loopable: true },
  { id: 'sentarse_desplomado', category: 'agotamiento', label: 'Sentarse desplomado', shortLabel: 'Desplomado', defaultDurationSec: 4.5, loopable: true },
  { id: 'respirar_pesadamente', category: 'agotamiento', label: 'Respirar pesadamente', shortLabel: 'Respiración', defaultDurationSec: 4.2, loopable: true },
  { id: 'colapsar_cansancio', category: 'agotamiento', label: 'Colapsar por cansancio', shortLabel: 'Colapsar', defaultDurationSec: 4.0, loopable: false },
  // Emocionales y sociales (11)
  { id: 'escuchar_atento', category: 'emocionales', label: 'Escuchar atentamente', shortLabel: 'Escuchar', defaultDurationSec: 4.0, loopable: true },
  { id: 'conversar_gestos', category: 'emocionales', label: 'Conversar con gestos', shortLabel: 'Conversar', defaultDurationSec: 4.5, loopable: true },
  { id: 'asentir', category: 'emocionales', label: 'Asentir con la cabeza', shortLabel: 'Asentir', defaultDurationSec: 2.5, loopable: true },
  { id: 'negar_cabeza', category: 'emocionales', label: 'Negar con la cabeza', shortLabel: 'Negar', defaultDurationSec: 2.6, loopable: true },
  { id: 'encogerse_hombros', category: 'emocionales', label: 'Encogerse de hombros', shortLabel: 'Hombros', defaultDurationSec: 2.8, loopable: false },
  { id: 'discutir_tenso', category: 'emocionales', label: 'Discutir tenso', shortLabel: 'Discutir', defaultDurationSec: 4.2, loopable: true },
  { id: 'calmar_alguien', category: 'emocionales', label: 'Calmar a alguien', shortLabel: 'Calmar', defaultDurationSec: 4.0, loopable: true },
  { id: 'mirar_alrededor_inquieto', category: 'emocionales', label: 'Mirar alrededor inquieto', shortLabel: 'Inquieto', defaultDurationSec: 4.0, loopable: true },
  { id: 'detenerse_sobresalto', category: 'emocionales', label: 'Detenerse sobresaltado', shortLabel: 'Sobresalto', defaultDurationSec: 2.8, loopable: false },
  { id: 'retroceder_miedo', category: 'emocionales', label: 'Retroceder con miedo', shortLabel: 'Retroceder', defaultDurationSec: 3.2, loopable: false },
  { id: 'cubrirse_rostro', category: 'emocionales', label: 'Cubrirse el rostro', shortLabel: 'Cubrir rostro', defaultDurationSec: 4.0, loopable: true },
  // Médicas y urbanas (8)
  { id: 'revisar_pulso', category: 'medicas', label: 'Revisar el pulso', shortLabel: 'Pulso', defaultDurationSec: 4.2, loopable: true },
  { id: 'examinar_pupilas', category: 'medicas', label: 'Examinar pupilas', shortLabel: 'Pupilas', defaultDurationSec: 4.2, loopable: true },
  { id: 'tomar_notas_clinicas', category: 'medicas', label: 'Tomar notas clínicas', shortLabel: 'Notas', defaultDurationSec: 4.0, loopable: true },
  { id: 'esperar_impaciente', category: 'medicas', label: 'Esperar impaciente', shortLabel: 'Esperar', defaultDurationSec: 4.5, loopable: true },
  { id: 'hacer_fila', category: 'medicas', label: 'Hacer fila', shortLabel: 'Fila', defaultDurationSec: 4.5, loopable: true },
  { id: 'comprar_supermercado', category: 'medicas', label: 'Comprar en supermercado', shortLabel: 'Supermercado', defaultDurationSec: 4.5, loopable: true },
  { id: 'reportar_noticias_camara', category: 'medicas', label: 'Reportar noticias a cámara', shortLabel: 'Noticiero', defaultDurationSec: 5.0, loopable: true },
  { id: 'conducir_vehiculo', category: 'medicas', label: 'Conducir vehículo', shortLabel: 'Conducir', defaultDurationSec: 4.5, loopable: true },
];

export interface ArmPoseAngles {
  pitch: number;
  yaw: number;
  out: number;
  elbowFlex: number;
}

export interface UrbanRigPose {
  actionId: UrbanAnimationId;
  pelvisOffsetY: number;
  pelvisPitch: number;
  pelvisRoll: number;
  spinePitch: number;
  spineYaw: number;
  spineRoll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  leftArm: ArmPoseAngles;
  rightArm: ArmPoseAngles;
  walkAmplitude: number;
  walkFreq: number;
  sitWeight: number;
  lieWeight: number;
  rootYawOffset: number;
  rootOffsetZ: number;
  facialMouthBoost?: number;
}

function createBaseUrbanPose(actionId: UrbanAnimationId): UrbanRigPose {
  return {
    actionId,
    pelvisOffsetY: 0,
    pelvisPitch: 0,
    pelvisRoll: 0,
    spinePitch: 0.02,
    spineYaw: 0,
    spineRoll: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    leftArm: { pitch: 0.04, yaw: 0, out: 0.08, elbowFlex: 0.12 },
    rightArm: { pitch: 0.04, yaw: 0, out: 0.08, elbowFlex: 0.12 },
    walkAmplitude: 0,
    walkFreq: 3.2,
    sitWeight: 0,
    lieWeight: 0,
    rootYawOffset: 0,
    rootOffsetZ: 0,
  };
}

export function evaluateUrbanAnimationPose(params: {
  actionId: UrbanAnimationId;
  timeSec: number;
  fatigue?: FatigueProfile;
  speed?: number;
  intensity?: number;
  gaze?: EvaluatedGazeOffsets;
  seed?: number;
}): UrbanRigPose {
  const {
    actionId,
    timeSec,
    fatigue = FATIGUE_PRESETS[0].profile,
    speed = 1,
    intensity = 1,
    gaze,
    seed = 0,
  } = params;

  const p = createBaseUrbanPose(actionId);
  const effSpeed = clampFacial(speed * fatigue.movementSpeed, 0.25, 2.2);
  const t = timeSec * effSpeed + seed * 1.13;
  const amp = clampFacial(intensity, 0.2, 1.4);
  const breath = Math.sin(t * (1.55 + fatigue.breathing * 0.65)) * (0.015 + fatigue.breathing * 0.04);
  const slump = fatigue.postureSlump * 0.28;
  const sway = (1 - fatigue.stability) * 0.12 * Math.sin(t * 1.1);

  p.spinePitch += slump + breath;
  p.headPitch += fatigue.headDroop * 0.22;
  p.spineRoll += sway;

  switch (actionId) {
    case 'acostarse':
      p.lieWeight = 1;
      p.pelvisOffsetY = -0.35;
      p.leftArm = { pitch: 0.15, yaw: 0.1, out: 0.22, elbowFlex: 0.35 };
      p.rightArm = { pitch: 0.2, yaw: -0.1, out: 0.2, elbowFlex: 0.42 };
      break;
    case 'intentar_dormir':
      p.lieWeight = 1;
      p.pelvisOffsetY = -0.35;
      p.headYaw = Math.sin(t * 0.7) * 0.28 * amp;
      p.spineRoll = Math.sin(t * 0.45) * 0.16;
      p.rightArm = { pitch: -0.75, yaw: -0.2, out: 0.18, elbowFlex: 1.05 };
      break;
    case 'dar_vueltas_cama':
      p.lieWeight = 1;
      p.pelvisOffsetY = -0.35;
      p.pelvisRoll = Math.sin(t * 1.15) * 0.55 * amp;
      p.spineRoll = Math.sin(t * 1.15 - 0.3) * 0.4;
      p.headYaw = Math.sin(t * 1.15) * 0.45;
      p.leftArm = { pitch: -0.5, yaw: 0.25, out: 0.24, elbowFlex: 0.85 };
      break;
    case 'despertar_bruscamente': {
      const rise = Math.min(1, Math.max(0, timeSec * 1.1));
      p.lieWeight = 1 - rise;
      p.sitWeight = rise;
      p.spinePitch = (1 - rise) * -0.1 + rise * 0.22;
      p.headPitch = -0.15 * rise;
      p.leftArm = { pitch: -0.45 * rise, yaw: 0.15, out: 0.28, elbowFlex: 0.7 };
      p.rightArm = { pitch: -0.45 * rise, yaw: -0.15, out: 0.28, elbowFlex: 0.7 };
      break;
    }
    case 'sentarse_borde_cama':
      p.sitWeight = 1;
      p.spinePitch += 0.18;
      p.headPitch += 0.14 + Math.sin(t * 0.7) * 0.05;
      p.leftArm = { pitch: -0.42, yaw: 0.08, out: 0.16, elbowFlex: 0.65 };
      p.rightArm = { pitch: -0.45, yaw: -0.08, out: 0.16, elbowFlex: 0.68 };
      break;
    case 'levantarse_cama': {
      const stand = Math.min(1, Math.max(0, timeSec * 0.55));
      p.sitWeight = 1 - stand;
      p.spinePitch += (1 - stand) * 0.25;
      p.pelvisOffsetY = -0.12 * (1 - stand);
      p.leftArm = { pitch: -0.25 * (1 - stand), yaw: 0, out: 0.14, elbowFlex: 0.3 };
      break;
    }
    case 'caminar_descalzo_casa':
      p.walkAmplitude = 0.42 * amp;
      p.walkFreq = 2.4;
      p.spinePitch += 0.08;
      p.leftArm = { pitch: Math.sin(t * 2.4) * 0.22, yaw: 0, out: 0.1, elbowFlex: 0.22 };
      p.rightArm = { pitch: -Math.sin(t * 2.4) * 0.22, yaw: 0, out: 0.1, elbowFlex: 0.22 };
      break;
    case 'mirar_reloj':
      p.sitWeight = 0.55;
      p.headPitch = 0.28;
      p.headYaw = -0.22;
      p.leftArm = { pitch: -0.82, yaw: 0.42, out: 0.12, elbowFlex: 1.25 };
      p.rightArm = { pitch: -0.2, yaw: 0, out: 0.1, elbowFlex: 0.35 };
      break;
    case 'mirar_ventana':
      p.spinePitch += 0.06;
      p.headPitch = -0.08 + Math.sin(t * 0.5) * 0.04;
      p.headYaw = Math.sin(t * 0.35) * 0.18;
      p.leftArm = { pitch: -0.35, yaw: 0.25, out: 0.1, elbowFlex: 0.85 };
      p.rightArm = { pitch: -0.35, yaw: -0.25, out: 0.1, elbowFlex: 0.85 };
      break;
    case 'abrir_cerrar_cortina': {
      const sweep = Math.sin(t * 1.4) * 0.45 * amp;
      p.rightArm = { pitch: -1.12, yaw: -0.15 + sweep, out: 0.24, elbowFlex: 0.55 };
      p.leftArm = { pitch: -1.05, yaw: 0.15 - sweep, out: 0.24, elbowFlex: 0.58 };
      break;
    }
    case 'encender_apagar_lampara':
      p.spineYaw = -0.25;
      p.rightArm = { pitch: -0.78, yaw: -0.32, out: 0.24, elbowFlex: 0.52 };
      break;
    case 'preparar_cafe':
      p.spinePitch += 0.12;
      p.leftArm = { pitch: -0.68, yaw: 0.22, out: 0.14, elbowFlex: 0.92 };
      p.rightArm = { pitch: -0.76 + Math.sin(t * 2.2) * 0.12, yaw: -0.18, out: 0.16, elbowFlex: 0.98 };
      break;
    case 'beber_agua_cafe': {
      const sip = 0.5 + 0.5 * Math.sin(t * 1.3);
      p.rightArm = { pitch: -0.62 - sip * 0.65, yaw: -0.28, out: 0.12, elbowFlex: 0.8 + sip * 0.72 };
      p.headPitch = -0.12 * sip;
      break;
    }
    case 'usar_telefono':
      p.headPitch = 0.34;
      p.leftArm = { pitch: -0.72, yaw: 0.28, out: 0.12, elbowFlex: 1.15 };
      p.rightArm = { pitch: -0.76 + Math.sin(t * 3.1) * 0.04, yaw: -0.24, out: 0.12, elbowFlex: 1.18 };
      break;
    case 'bostezar': {
      const yw = Math.pow(Math.max(0, Math.sin(t * 1.2)), 2);
      p.headPitch = -0.22 * yw;
      p.spinePitch -= 0.08 * yw;
      p.rightArm = { pitch: -1.15 * yw, yaw: -0.3 * yw, out: 0.18, elbowFlex: 1.35 * yw };
      p.facialMouthBoost = 0.78 * yw;
      break;
    }
    case 'frotarse_ojos': {
      const rub = Math.sin(t * 4.2) * 0.09;
      p.headPitch = 0.14;
      p.leftArm = { pitch: -1.28, yaw: 0.34 + rub, out: 0.16, elbowFlex: 1.52 };
      p.rightArm = { pitch: -1.28, yaw: -0.34 - rub, out: 0.16, elbowFlex: 1.52 };
      break;
    }
    case 'masajearse_sienes': {
      const cir = Math.sin(t * 3.5) * 0.07;
      p.headPitch = 0.18;
      p.leftArm = { pitch: -1.32 + cir, yaw: 0.22, out: 0.36, elbowFlex: 1.55 };
      p.rightArm = { pitch: -1.32 - cir, yaw: -0.22, out: 0.36, elbowFlex: 1.55 };
      break;
    }
    case 'apoyarse_pared':
      p.spineRoll = 0.18;
      p.spinePitch += 0.1;
      p.rightArm = { pitch: -0.78, yaw: -0.25, out: 0.42, elbowFlex: 0.35 };
      break;
    case 'apoyarse_mesa':
      p.spinePitch += 0.38;
      p.leftArm = { pitch: -0.72, yaw: 0.1, out: 0.18, elbowFlex: 0.32 };
      p.rightArm = { pitch: -0.72, yaw: -0.1, out: 0.18, elbowFlex: 0.32 };
      break;
    case 'cabecear_sueno': {
      const drop = Math.pow(Math.max(0, Math.sin(t * 1.15)), 3);
      p.sitWeight = 0.9;
      p.headPitch = 0.12 + drop * 0.48 * amp;
      p.spinePitch += 0.14 + drop * 0.14;
      break;
    }
    case 'microsueno_sentado': {
      const cycle = ((t * 0.45) % 1 + 1) % 1;
      const slumpPhase = cycle < 0.78 ? cycle / 0.78 : Math.max(0, 1 - (cycle - 0.78) * 5);
      p.sitWeight = 1;
      p.headPitch = 0.08 + slumpPhase * 0.56;
      p.headRoll = slumpPhase * 0.24;
      p.spinePitch += 0.16 + slumpPhase * 0.22;
      break;
    }
    case 'caminar_agotado':
      p.walkAmplitude = 0.36 * amp;
      p.walkFreq = 2.0;
      p.spinePitch += 0.24;
      p.headPitch += 0.22;
      p.pelvisRoll = Math.sin(t * 2.0) * 0.07;
      p.leftArm = { pitch: Math.sin(t * 2.0) * 0.15, yaw: 0, out: 0.12, elbowFlex: 0.18 };
      p.rightArm = { pitch: -Math.sin(t * 2.0) * 0.15, yaw: 0, out: 0.12, elbowFlex: 0.18 };
      break;
    case 'perder_equilibrio':
      p.pelvisRoll = Math.sin(t * 2.3) * 0.22 * amp;
      p.spineRoll = Math.sin(t * 2.3 + 0.4) * 0.24 * amp;
      p.leftArm = { pitch: -0.35, yaw: 0, out: 0.55, elbowFlex: 0.35 };
      p.rightArm = { pitch: -0.25, yaw: 0, out: 0.48, elbowFlex: 0.42 };
      break;
    case 'sentarse_desplomado':
      p.sitWeight = 1;
      p.pelvisOffsetY = -0.06;
      p.spinePitch += 0.34;
      p.headPitch += 0.28;
      p.leftArm = { pitch: -0.22, yaw: 0.12, out: 0.22, elbowFlex: 0.45 };
      p.rightArm = { pitch: -0.22, yaw: -0.12, out: 0.22, elbowFlex: 0.45 };
      break;
    case 'respirar_pesadamente': {
      const heave = Math.sin(t * 2.2) * 0.11 * amp;
      p.spinePitch += 0.18 + heave;
      p.headPitch += 0.12 - heave * 0.6;
      p.leftArm = { pitch: -0.25, yaw: 0.1, out: 0.18 + heave * 0.5, elbowFlex: 0.42 };
      p.rightArm = { pitch: -0.25, yaw: -0.1, out: 0.18 + heave * 0.5, elbowFlex: 0.42 };
      break;
    }
    case 'colapsar_cansancio': {
      const drop = Math.min(1, Math.max(0, timeSec * 0.65));
      p.pelvisOffsetY = -0.68 * drop;
      p.sitWeight = drop;
      p.spinePitch += 0.48 * drop;
      p.headPitch += 0.36 * drop;
      p.leftArm = { pitch: -0.55 * drop, yaw: 0.15, out: 0.26, elbowFlex: 0.55 };
      p.rightArm = { pitch: -0.55 * drop, yaw: -0.15, out: 0.26, elbowFlex: 0.55 };
      break;
    }
    case 'escuchar_atento':
      p.spinePitch += 0.06;
      p.headRoll = 0.08;
      p.headPitch = Math.sin(t * 1.4) * 0.06;
      break;
    case 'conversar_gestos': {
      const g1 = Math.sin(t * 2.4) * 0.26 * amp;
      const g2 = Math.cos(t * 1.9) * 0.22 * amp;
      p.headYaw = Math.sin(t * 1.1) * 0.1;
      p.leftArm = { pitch: -0.55 + g1, yaw: 0.18, out: 0.22, elbowFlex: 0.92 + g2 * 0.4 };
      p.rightArm = { pitch: -0.62 - g2, yaw: -0.18, out: 0.24, elbowFlex: 0.98 + g1 * 0.4 };
      break;
    }
    case 'asentir':
      p.headPitch = Math.sin(t * 4.2) * 0.22 * amp;
      break;
    case 'negar_cabeza':
      p.headYaw = Math.sin(t * 4.4) * 0.32 * amp;
      break;
    case 'encogerse_hombros': {
      const sh = Math.sin(Math.min(Math.PI, timeSec * 2.2));
      p.leftArm = { pitch: -0.45 * sh, yaw: 0.18, out: 0.35 * sh, elbowFlex: 0.95 * sh };
      p.rightArm = { pitch: -0.45 * sh, yaw: -0.18, out: 0.35 * sh, elbowFlex: 0.95 * sh };
      p.headRoll = 0.14 * sh;
      break;
    }
    case 'discutir_tenso': {
      const jab = Math.sin(t * 3.6) * 0.32 * amp;
      p.spinePitch += 0.16;
      p.rightArm = { pitch: -0.92 + jab, yaw: -0.15, out: 0.26, elbowFlex: 0.72 };
      p.leftArm = { pitch: -0.68 - jab * 0.5, yaw: 0.22, out: 0.28, elbowFlex: 0.85 };
      break;
    }
    case 'calmar_alguien':
      p.spinePitch += 0.08;
      p.leftArm = { pitch: -0.68, yaw: 0.2, out: 0.2, elbowFlex: 0.58 + Math.sin(t * 1.8) * 0.12 };
      p.rightArm = { pitch: -0.68, yaw: -0.2, out: 0.2, elbowFlex: 0.58 + Math.sin(t * 1.8) * 0.12 };
      break;
    case 'mirar_alrededor_inquieto':
      p.headYaw = Math.sin(t * 1.8) * 0.58 * amp;
      p.spineYaw = Math.sin(t * 1.8) * 0.22 * amp;
      p.leftArm = { pitch: -0.22, yaw: 0, out: 0.16, elbowFlex: 0.45 };
      p.rightArm = { pitch: -0.22, yaw: 0, out: 0.16, elbowFlex: 0.45 };
      break;
    case 'detenerse_sobresalto': {
      const jolt = Math.exp(-timeSec * 1.6);
      p.spinePitch -= 0.18 * jolt;
      p.leftArm = { pitch: -0.65 * jolt, yaw: 0.12, out: 0.38 * jolt, elbowFlex: 0.8 };
      p.rightArm = { pitch: -0.65 * jolt, yaw: -0.12, out: 0.38 * jolt, elbowFlex: 0.8 };
      break;
    }
    case 'retroceder_miedo': {
      const step = Math.min(1, timeSec * 0.65);
      p.rootOffsetZ = -0.55 * step;
      p.walkAmplitude = step < 0.95 ? 0.35 : 0;
      p.spinePitch -= 0.12;
      p.leftArm = { pitch: -0.82, yaw: 0.15, out: 0.22, elbowFlex: 0.72 };
      p.rightArm = { pitch: -0.82, yaw: -0.15, out: 0.22, elbowFlex: 0.72 };
      break;
    }
    case 'cubrirse_rostro':
      p.headPitch = 0.26;
      p.spinePitch += 0.22;
      p.leftArm = { pitch: -1.35, yaw: 0.32, out: 0.16, elbowFlex: 1.56 };
      p.rightArm = { pitch: -1.35, yaw: -0.32, out: 0.16, elbowFlex: 1.56 };
      break;
    case 'revisar_pulso':
      p.spinePitch += 0.16;
      p.headPitch = 0.24;
      p.leftArm = { pitch: -0.78, yaw: 0.24, out: 0.16, elbowFlex: 0.65 };
      p.rightArm = { pitch: -0.84, yaw: -0.26, out: 0.14, elbowFlex: 0.72 };
      break;
    case 'examinar_pupilas':
      p.spinePitch += 0.18;
      p.rightArm = { pitch: -1.08 + Math.sin(t * 1.4) * 0.08, yaw: -0.14, out: 0.12, elbowFlex: 0.48 };
      p.leftArm = { pitch: -0.42, yaw: 0.18, out: 0.14, elbowFlex: 0.8 };
      break;
    case 'tomar_notas_clinicas':
      p.headPitch = 0.26;
      p.leftArm = { pitch: -0.74, yaw: 0.32, out: 0.14, elbowFlex: 1.12 };
      p.rightArm = { pitch: -0.78 + Math.sin(t * 5.2) * 0.05, yaw: -0.3, out: 0.14, elbowFlex: 1.15 };
      break;
    case 'esperar_impaciente':
      p.sitWeight = 0.85;
      p.headYaw = Math.sin(t * 1.2) * 0.28;
      p.spineRoll = Math.sin(t * 2.1) * 0.05;
      p.leftArm = { pitch: -0.5, yaw: 0.35, out: 0.12, elbowFlex: 1.1 };
      p.rightArm = { pitch: -0.5, yaw: -0.35, out: 0.12, elbowFlex: 1.1 };
      break;
    case 'hacer_fila':
      p.spineRoll = Math.sin(t * 0.9) * 0.06;
      p.headYaw = Math.sin(t * 0.7) * 0.18;
      break;
    case 'comprar_supermercado':
      p.walkAmplitude = 0.24;
      p.rightArm = { pitch: -0.82 + Math.sin(t * 1.5) * 0.2, yaw: -0.1, out: 0.16, elbowFlex: 0.55 };
      p.leftArm = { pitch: -0.45, yaw: 0.18, out: 0.14, elbowFlex: 0.88 };
      break;
    case 'reportar_noticias_camara':
      p.sitWeight = 0.9;
      p.spinePitch = 0.04;
      p.leftArm = { pitch: -0.56 + Math.sin(t * 1.8) * 0.14, yaw: 0.22, out: 0.18, elbowFlex: 0.95 };
      p.rightArm = { pitch: -0.62 - Math.cos(t * 1.6) * 0.14, yaw: -0.22, out: 0.18, elbowFlex: 0.98 };
      break;
    case 'conducir_vehiculo':
      p.sitWeight = 1;
      p.leftArm = { pitch: -0.88, yaw: 0.18, out: 0.14, elbowFlex: 0.55 };
      p.rightArm = { pitch: -0.88, yaw: -0.18, out: 0.14, elbowFlex: 0.55 };
      break;
  }

  if (gaze) {
    p.headYaw += gaze.headYaw * 0.65;
    p.headPitch += gaze.headPitch * 0.65;
    p.spineYaw += gaze.torsoYaw * 0.55;
  }
  return p;
}

export function blendUrbanPoses(a: UrbanRigPose, b: UrbanRigPose, alphaRaw: number): UrbanRigPose {
  const t = clampFacial(alphaRaw, 0, 1);
  const lerp = (x: number, y: number) => x + (y - x) * t;
  const lerpArm = (u: ArmPoseAngles, v: ArmPoseAngles): ArmPoseAngles => ({
    pitch: lerp(u.pitch, v.pitch),
    yaw: lerp(u.yaw, v.yaw),
    out: lerp(u.out, v.out),
    elbowFlex: lerp(u.elbowFlex, v.elbowFlex),
  });
  return {
    actionId: t >= 0.5 ? b.actionId : a.actionId,
    pelvisOffsetY: lerp(a.pelvisOffsetY, b.pelvisOffsetY),
    pelvisPitch: lerp(a.pelvisPitch, b.pelvisPitch),
    pelvisRoll: lerp(a.pelvisRoll, b.pelvisRoll),
    spinePitch: lerp(a.spinePitch, b.spinePitch),
    spineYaw: lerp(a.spineYaw, b.spineYaw),
    spineRoll: lerp(a.spineRoll, b.spineRoll),
    headPitch: lerp(a.headPitch, b.headPitch),
    headYaw: lerp(a.headYaw, b.headYaw),
    headRoll: lerp(a.headRoll, b.headRoll),
    leftArm: lerpArm(a.leftArm, b.leftArm),
    rightArm: lerpArm(a.rightArm, b.rightArm),
    walkAmplitude: lerp(a.walkAmplitude, b.walkAmplitude),
    walkFreq: lerp(a.walkFreq, b.walkFreq),
    sitWeight: lerp(a.sitWeight, b.sitWeight),
    lieWeight: lerp(a.lieWeight, b.lieWeight),
    rootYawOffset: lerp(a.rootYawOffset, b.rootYawOffset),
    rootOffsetZ: lerp(a.rootOffsetZ, b.rootOffsetZ),
    facialMouthBoost: lerp(a.facialMouthBoost ?? 0, b.facialMouthBoost ?? 0),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. 16 SYNCHRONIZED 2-CHARACTER INTERACTIONS + 2-BONE ARM IK SOLVER
// ─────────────────────────────────────────────────────────────────────────────
export type CharacterInteractionId =
  | 'conversacion_cara_a_cara'
  | 'mirarse_silencio'
  | 'sentarse_juntos_hablar'
  | 'caminar_conversando'
  | 'tomar_mano'
  | 'poner_mano_hombro'
  | 'abrazar_consolar'
  | 'ayudar_levantarse'
  | 'sostener_agotado'
  | 'entregar_objeto'
  | 'recibir_objeto'
  | 'discutir_confrontacion'
  | 'calmar_crisis'
  | 'medico_examinar_paciente'
  | 'observar_pantalla_juntos'
  | 'despedida_preocupada';

export interface CharacterInteractionMeta {
  id: CharacterInteractionId;
  label: string;
  shortLabel: string;
  usesPhysicalContactIK: boolean;
  defaultDistanceMeters: number;
}

export const CHARACTER_INTERACTIONS: readonly CharacterInteractionMeta[] = [
  { id: 'conversacion_cara_a_cara', label: 'Conversación cara a cara', shortLabel: 'Conversar', usesPhysicalContactIK: false, defaultDistanceMeters: 1.05 },
  { id: 'mirarse_silencio', label: 'Mirarse en silencio', shortLabel: 'Silencio', usesPhysicalContactIK: false, defaultDistanceMeters: 0.95 },
  { id: 'sentarse_juntos_hablar', label: 'Sentarse juntos a hablar', shortLabel: 'Sentados', usesPhysicalContactIK: false, defaultDistanceMeters: 0.72 },
  { id: 'caminar_conversando', label: 'Caminar conversando', shortLabel: 'Caminar juntos', usesPhysicalContactIK: false, defaultDistanceMeters: 0.78 },
  { id: 'tomar_mano', label: 'Tomar la mano', shortLabel: 'Tomar mano', usesPhysicalContactIK: true, defaultDistanceMeters: 0.72 },
  { id: 'poner_mano_hombro', label: 'Poner mano en el hombro', shortLabel: 'Mano hombro', usesPhysicalContactIK: true, defaultDistanceMeters: 0.74 },
  { id: 'abrazar_consolar', label: 'Abrazar / consolar', shortLabel: 'Abrazar', usesPhysicalContactIK: true, defaultDistanceMeters: 0.56 },
  { id: 'ayudar_levantarse', label: 'Ayudar a levantarse', shortLabel: 'Ayudar', usesPhysicalContactIK: true, defaultDistanceMeters: 0.74 },
  { id: 'sostener_agotado', label: 'Sostener a alguien agotado', shortLabel: 'Sostener', usesPhysicalContactIK: true, defaultDistanceMeters: 0.62 },
  { id: 'entregar_objeto', label: 'Entregar objeto', shortLabel: 'Entregar', usesPhysicalContactIK: true, defaultDistanceMeters: 0.88 },
  { id: 'recibir_objeto', label: 'Recibir objeto', shortLabel: 'Recibir', usesPhysicalContactIK: true, defaultDistanceMeters: 0.88 },
  { id: 'discutir_confrontacion', label: 'Discutir / confrontación', shortLabel: 'Discutir', usesPhysicalContactIK: false, defaultDistanceMeters: 1.05 },
  { id: 'calmar_crisis', label: 'Calmar en crisis', shortLabel: 'Calmar crisis', usesPhysicalContactIK: true, defaultDistanceMeters: 0.76 },
  { id: 'medico_examinar_paciente', label: 'Médico examinar paciente', shortLabel: 'Examen médico', usesPhysicalContactIK: true, defaultDistanceMeters: 0.84 },
  { id: 'observar_pantalla_juntos', label: 'Observar pantalla juntos', shortLabel: 'Ver pantalla', usesPhysicalContactIK: false, defaultDistanceMeters: 0.78 },
  { id: 'despedida_preocupada', label: 'Despedida preocupada', shortLabel: 'Despedida', usesPhysicalContactIK: true, defaultDistanceMeters: 0.82 },
];

export interface ArmIKResult {
  angles: ArmPoseAngles;
  achievedHandWorld: [number, number, number];
  distanceErrorMeters: number;
}

/**
 * Analytical 2-bone arm IK solver in character local space (shoulder -> elbow -> hand)
 * so hands physically reach shoulder, hand, or clinical contact targets cleanly.
 */
export function solveArmContactIK(params: {
  shoulderWorld: [number, number, number];
  targetWorld: [number, number, number];
  actorYaw: number;
  side: 'left' | 'right';
  upperArmLen?: number;
  forearmLen?: number;
}): ArmIKResult {
  const upperLen = params.upperArmLen ?? 0.28;
  const foreLen = params.forearmLen ?? 0.27;
  const maxReach = (upperLen + foreLen) * 0.97;

  const dx = params.targetWorld[0] - params.shoulderWorld[0];
  const dy = params.targetWorld[1] - params.shoulderWorld[1];
  const dz = params.targetWorld[2] - params.shoulderWorld[2];
  const cosY = Math.cos(-params.actorYaw);
  const sinY = Math.sin(-params.actorYaw);
  const lx = dx * cosY + dz * sinY;
  const ly = dy;
  const lz = -dx * sinY + dz * cosY;

  const distRaw = Math.max(0.08, Math.hypot(lx, ly, lz));
  const dist = Math.min(distRaw, maxReach);
  const scale = dist / distRaw;
  const tx = lx * scale;
  const ty = ly * scale;
  const tz = lz * scale;

  const cosElbow = clampFacial(
    (upperLen * upperLen + foreLen * foreLen - dist * dist) / (2 * upperLen * foreLen),
    -0.98,
    0.98
  );
  const elbowFlex = Math.PI - Math.acos(cosElbow);
  const horiz = Math.max(0.02, Math.hypot(tx, tz));
  const basePitch = -Math.atan2(tz, -ty);
  const cosShoulderOffset = clampFacial(
    (upperLen * upperLen + dist * dist - foreLen * foreLen) / (2 * upperLen * dist),
    -0.98,
    0.98
  );
  const pitch = clampFacial(basePitch - Math.acos(cosShoulderOffset) * 0.5, -1.8, 0.9);
  const sideSign = params.side === 'left' ? 1 : -1;
  const out = clampFacial(sideSign * Math.atan2(tx, horiz) * 0.65 + 0.12, -0.35, 1.05);
  const yaw = clampFacial(Math.atan2(tx, Math.max(0.1, Math.abs(tz))) * 0.55, -0.85, 0.85);

  // Reconstruct achieved world position from clipped reach distance
  const invCos = Math.cos(params.actorYaw);
  const invSin = Math.sin(params.actorYaw);
  const achievedHandWorld: [number, number, number] = [
    params.shoulderWorld[0] + (tx * invCos + tz * invSin),
    params.shoulderWorld[1] + ty,
    params.shoulderWorld[2] + (-tx * invSin + tz * invCos),
  ];
  const distanceErrorMeters = Math.hypot(
    params.targetWorld[0] - achievedHandWorld[0],
    params.targetWorld[1] - achievedHandWorld[1],
    params.targetWorld[2] - achievedHandWorld[2]
  );

  return {
    angles: { pitch, yaw, out, elbowFlex: clampFacial(elbowFlex, 0.08, 2.2) },
    achievedHandWorld,
    distanceErrorMeters,
  };
}

export interface CharacterInteractionConfig {
  interactionId: CharacterInteractionId;
  initiatorId: string;
  receiverId: string;
  anchorPosition: [number, number, number];
  anchorYaw: number;
  distanceMeters?: number;
}

export interface EvaluatedCharacterInteraction {
  initiatorPos: [number, number, number];
  initiatorYaw: number;
  receiverPos: [number, number, number];
  receiverYaw: number;
  initiatorPose: UrbanRigPose;
  receiverPose: UrbanRigPose;
  initiatorExpression: NarrativeExpressionId;
  receiverExpression: NarrativeExpressionId;
  contactPointWorld: [number, number, number] | null;
  ikErrorMeters: number;
}

export function evaluateCharacterInteraction(params: {
  config: CharacterInteractionConfig;
  timeSec: number;
  initiatorFatigue: FatigueProfile;
  receiverFatigue: FatigueProfile;
}): EvaluatedCharacterInteraction {
  const { config, timeSec, initiatorFatigue, receiverFatigue } = params;
  const meta =
    CHARACTER_INTERACTIONS.find((i) => i.id === config.interactionId) ?? CHARACTER_INTERACTIONS[0];
  const dist = config.distanceMeters ?? meta.defaultDistanceMeters;
  const [ax, ay, az] = config.anchorPosition;
  const dirX = Math.sin(config.anchorYaw);
  const dirZ = Math.cos(config.anchorYaw);
  const rightX = Math.cos(config.anchorYaw);
  const rightZ = -Math.sin(config.anchorYaw);

  const sideBySide =
    config.interactionId === 'caminar_conversando' ||
    config.interactionId === 'observar_pantalla_juntos' ||
    config.interactionId === 'sostener_agotado' ||
    config.interactionId === 'sentarse_juntos_hablar';

  let initPos: [number, number, number];
  let recPos: [number, number, number];
  let initYaw: number;
  let recYaw: number;

  if (sideBySide) {
    initPos = [ax - rightX * (dist * 0.5), ay, az - rightZ * (dist * 0.5)];
    recPos = [ax + rightX * (dist * 0.5), ay, az + rightZ * (dist * 0.5)];
    initYaw = config.anchorYaw + 0.14;
    recYaw = config.anchorYaw - 0.14;
  } else {
    initPos = [ax - dirX * (dist * 0.5), ay, az - dirZ * (dist * 0.5)];
    recPos = [ax + dirX * (dist * 0.5), ay, az + dirZ * (dist * 0.5)];
    initYaw = config.anchorYaw;
    recYaw = config.anchorYaw + Math.PI;
  }

  let initiatorAction: UrbanAnimationId = 'conversar_gestos';
  let receiverAction: UrbanAnimationId = 'escuchar_atento';
  let initiatorExpression: NarrativeExpressionId = 'preocupacion';
  let receiverExpression: NarrativeExpressionId = 'agotamiento';

  switch (config.interactionId) {
    case 'mirarse_silencio':
      initiatorAction = 'escuchar_atento';
      receiverAction = 'escuchar_atento';
      break;
    case 'sentarse_juntos_hablar':
      initiatorAction = 'sentarse_borde_cama';
      receiverAction = 'sentarse_borde_cama';
      break;
    case 'caminar_conversando':
      initiatorAction = 'caminar_descalzo_casa';
      receiverAction = 'caminar_agotado';
      break;
    case 'discutir_confrontacion':
      initiatorAction = 'discutir_tenso';
      receiverAction = 'discutir_tenso';
      initiatorExpression = 'enojo';
      receiverExpression = 'irritacion';
      break;
    case 'calmar_crisis':
      initiatorAction = 'calmar_alguien';
      receiverAction = 'respirar_pesadamente';
      initiatorExpression = 'preocupacion';
      receiverExpression = 'panico';
      break;
    case 'medico_examinar_paciente':
      initiatorAction = 'examinar_pupilas';
      receiverAction = 'sentarse_desplomado';
      initiatorExpression = 'concentracion';
      receiverExpression = 'agotamiento';
      break;
    case 'observar_pantalla_juntos':
      initiatorAction = 'escuchar_atento';
      receiverAction = 'escuchar_atento';
      initiatorExpression = 'sorpresa';
      receiverExpression = 'preocupacion';
      break;
    default:
      break;
  }

  const initiatorPose = evaluateUrbanAnimationPose({
    actionId: initiatorAction,
    timeSec,
    fatigue: initiatorFatigue,
  });
  const receiverPose = evaluateUrbanAnimationPose({
    actionId: receiverAction,
    timeSec,
    fatigue: receiverFatigue,
  });

  let contactPointWorld: [number, number, number] | null = null;
  let ikErrorMeters = 0;

  if (meta.usesPhysicalContactIK) {
    const contactHeight =
      config.interactionId === 'tomar_mano' ||
      config.interactionId === 'entregar_objeto' ||
      config.interactionId === 'recibir_objeto'
        ? ay + 1.02
        : ay + 1.32;
    contactPointWorld = [
      (initPos[0] + recPos[0]) * 0.5,
      contactHeight,
      (initPos[2] + recPos[2]) * 0.5,
    ];
    const shoulderInit: [number, number, number] = [initPos[0], initPos[1] + 1.38, initPos[2]];
    const ik = solveArmContactIK({
      shoulderWorld: shoulderInit,
      targetWorld: contactPointWorld,
      actorYaw: initYaw,
      side: 'right',
    });
    initiatorPose.rightArm = ik.angles;
    ikErrorMeters = ik.distanceErrorMeters;
  }

  return {
    initiatorPos: initPos,
    initiatorYaw: initYaw,
    receiverPos: recPos,
    receiverYaw: recYaw,
    initiatorPose,
    receiverPose,
    initiatorExpression,
    receiverExpression,
    contactPointWorld,
    ikErrorMeters,
  };
}
