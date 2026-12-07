import {
  clampFacial,
  createDefaultAudioLipSyncSettings,
  createDefaultGazeTarget,
  createNeutralUniversalFacialState,
  FACIAL_ANIMATION_FORMAT,
  FACIAL_ANIMATION_SCHEMA_VERSION,
  type FacialAnimationConfig,
  type FacialGestureId,
  type FacialGestureMeta,
  type FacialKeyframe,
  type FacialLabDemoId,
  type MultiCharacterDialogueConfig,
  type UniversalExpressionId,
  type UniversalExpressionMeta,
  type UniversalFacialState,
  type UniversalVisemeId,
  type UniversalVisemeMeta,
  type VisemeKeyframe,
} from './facialTypes';

// ============================================================================
// 1. 15 LATIN-AMERICAN SPANISH VISEMES
// ============================================================================

export const UNIVERSAL_VISEME_ORDER: readonly UniversalVisemeId[] = [
  'silencio',
  'A',
  'E',
  'I',
  'O',
  'U',
  'MPB',
  'F',
  'L',
  'TDN',
  'SZ',
  'CH',
  'KGJ',
  'RR',
  'NY',
] as const;

export const UNIVERSAL_VISEME_CATALOG: Record<UniversalVisemeId, UniversalVisemeMeta> = {
  silencio: {
    id: 'silencio',
    label: 'Silencio',
    shortLabel: 'Sil',
    sounds: 'Pausa / Reposo',
    example: '—',
    shape: {
      jawOpen: 0,
      mouthWidth: 0,
      lipRound: 0,
      upperLipLift: 0,
      lowerLipDrop: 0,
      tongueHeight: 0,
      tongueOut: 0,
      lipPress: 0,
    },
  },
  A: {
    id: 'A',
    label: 'A (Abierta)',
    shortLabel: 'A',
    sounds: 'A, Á',
    example: 'casa, agua',
    shape: {
      jawOpen: 0.88,
      mouthWidth: 0.14,
      lipRound: 0.08,
      upperLipLift: 0.34,
      lowerLipDrop: 0.38,
      tongueHeight: 0.06,
      tongueOut: 0.04,
      lipPress: 0,
    },
  },
  E: {
    id: 'E',
    label: 'E (Media abierta)',
    shortLabel: 'E',
    sounds: 'E, É',
    example: 'peso, gente',
    shape: {
      jawOpen: 0.44,
      mouthWidth: 0.62,
      lipRound: 0,
      upperLipLift: 0.24,
      lowerLipDrop: 0.18,
      tongueHeight: 0.36,
      tongueOut: 0.12,
      lipPress: 0,
    },
  },
  I: {
    id: 'I',
    label: 'I (Estirada)',
    shortLabel: 'I',
    sounds: 'I, Í, Y vocálica',
    example: 'sí, mirar',
    shape: {
      jawOpen: 0.22,
      mouthWidth: 0.88,
      lipRound: 0,
      upperLipLift: 0.3,
      lowerLipDrop: 0.14,
      tongueHeight: 0.56,
      tongueOut: 0.14,
      lipPress: 0,
    },
  },
  O: {
    id: 'O',
    label: 'O (Redondeada)',
    shortLabel: 'O',
    sounds: 'O, Ó',
    example: 'hola, todo',
    shape: {
      jawOpen: 0.56,
      mouthWidth: -0.62,
      lipRound: 0.84,
      upperLipLift: 0.14,
      lowerLipDrop: 0.22,
      tongueHeight: 0.14,
      tongueOut: 0,
      lipPress: 0,
    },
  },
  U: {
    id: 'U',
    label: 'U (Proyectada)',
    shortLabel: 'U',
    sounds: 'U, Ú, W',
    example: 'uno, mundo',
    shape: {
      jawOpen: 0.24,
      mouthWidth: -0.88,
      lipRound: 1.0,
      upperLipLift: 0.08,
      lowerLipDrop: 0.06,
      tongueHeight: 0.2,
      tongueOut: 0,
      lipPress: 0.14,
    },
  },
  MPB: {
    id: 'MPB',
    label: 'M / P / B (Bilabial)',
    shortLabel: 'M·P·B',
    sounds: 'M, P, B, V bilabial',
    example: 'mamá, paso, bien',
    shape: {
      jawOpen: 0,
      mouthWidth: -0.1,
      lipRound: 0.08,
      upperLipLift: -0.14,
      lowerLipDrop: -0.12,
      tongueHeight: 0,
      tongueOut: 0,
      lipPress: 0.82,
    },
  },
  F: {
    id: 'F',
    label: 'F (Labiodental)',
    shortLabel: 'F',
    sounds: 'F',
    example: 'fuego, fácil',
    shape: {
      jawOpen: 0.12,
      mouthWidth: 0.24,
      lipRound: 0,
      upperLipLift: 0.38,
      lowerLipDrop: -0.32,
      tongueHeight: 0.12,
      tongueOut: 0,
      lipPress: 0.55,
    },
  },
  L: {
    id: 'L',
    label: 'L (Alveolar lateral)',
    shortLabel: 'L',
    sounds: 'L',
    example: 'luna, lado',
    shape: {
      jawOpen: 0.34,
      mouthWidth: 0.2,
      lipRound: 0.04,
      upperLipLift: 0.18,
      lowerLipDrop: 0.12,
      tongueHeight: 0.96,
      tongueOut: 0.42,
      lipPress: 0,
    },
  },
  TDN: {
    id: 'TDN',
    label: 'T / D / N (Dental)',
    shortLabel: 'T·D·N',
    sounds: 'T, D, N',
    example: 'todo, día, nada',
    shape: {
      jawOpen: 0.24,
      mouthWidth: 0.34,
      lipRound: 0,
      upperLipLift: 0.2,
      lowerLipDrop: 0.1,
      tongueHeight: 0.82,
      tongueOut: 0.32,
      lipPress: 0,
    },
  },
  SZ: {
    id: 'SZ',
    label: 'S / Z / C (Sibilante)',
    shortLabel: 'S·Z',
    sounds: 'S, Z, C(e/i) latam',
    example: 'sol, cielo, azul',
    shape: {
      jawOpen: 0.14,
      mouthWidth: 0.64,
      lipRound: 0,
      upperLipLift: 0.28,
      lowerLipDrop: 0.12,
      tongueHeight: 0.48,
      tongueOut: 0.18,
      lipPress: 0.1,
    },
  },
  CH: {
    id: 'CH',
    label: 'CH / LL / Y (Palatal)',
    shortLabel: 'CH',
    sounds: 'CH, LL, Y consonántica',
    example: 'chico, lluvia, ya',
    shape: {
      jawOpen: 0.26,
      mouthWidth: -0.28,
      lipRound: 0.64,
      upperLipLift: 0.26,
      lowerLipDrop: 0.12,
      tongueHeight: 0.68,
      tongueOut: 0.14,
      lipPress: 0,
    },
  },
  KGJ: {
    id: 'KGJ',
    label: 'K / G / J (Velar)',
    shortLabel: 'K·G·J',
    sounds: 'K, C(a/o/u), Q, G, J',
    example: 'casa, gente, juego',
    shape: {
      jawOpen: 0.46,
      mouthWidth: 0.08,
      lipRound: 0.16,
      upperLipLift: 0.18,
      lowerLipDrop: 0.22,
      tongueHeight: 0.32,
      tongueOut: 0,
      lipPress: 0,
    },
  },
  RR: {
    id: 'RR',
    label: 'R / RR (Vibrante)',
    shortLabel: 'R·RR',
    sounds: 'R, RR',
    example: 'perro, rápido',
    shape: {
      jawOpen: 0.3,
      mouthWidth: -0.22,
      lipRound: 0.42,
      upperLipLift: 0.18,
      lowerLipDrop: 0.14,
      tongueHeight: 0.88,
      tongueOut: 0.24,
      lipPress: 0,
    },
  },
  NY: {
    id: 'NY',
    label: 'Ñ (Nasal palatal)',
    shortLabel: 'Ñ',
    sounds: 'Ñ',
    example: 'niño, mañana',
    shape: {
      jawOpen: 0.26,
      mouthWidth: 0.48,
      lipRound: 0.04,
      upperLipLift: 0.22,
      lowerLipDrop: 0.1,
      tongueHeight: 0.86,
      tongueOut: 0.28,
      lipPress: 0.06,
    },
  },
};

// ============================================================================
// 2. 20 FULL-FACE EMOTIONAL EXPRESSIONS
// ============================================================================

export const UNIVERSAL_EXPRESSION_ORDER: readonly UniversalExpressionId[] = [
  'neutral',
  'felicidad',
  'sonrisa_leve',
  'risa',
  'tristeza',
  'llanto',
  'enojo',
  'miedo',
  'terror',
  'sorpresa',
  'confusion',
  'preocupacion',
  'asco',
  'dolor',
  'cansancio',
  'aburrimiento',
  'verguenza',
  'desconfianza',
  'concentracion',
  'alivio',
] as const;

export const UNIVERSAL_EXPRESSION_CATALOG: Record<UniversalExpressionId, UniversalExpressionMeta> = {
  neutral: {
    id: 'neutral',
    label: 'Neutral',
    shortLabel: 'Neutral',
    category: 'neutras_cognitivas',
    description: 'Rostro relajado y equilibrado en reposo',
    state: {},
  },
  felicidad: {
    id: 'felicidad',
    label: 'Felicidad',
    shortLabel: 'Feliz',
    category: 'positivas',
    description: 'Sonrisa amplia, mejillas elevadas y mirada cálida',
    state: {
      jawOpen: 0.16,
      mouthWidth: 0.46,
      smileL: 0.92,
      smileR: 0.92,
      upperLipLift: 0.22,
      cheekL: 0.72,
      cheekR: 0.72,
      browRaiseL: 0.3,
      browRaiseR: 0.3,
      browTiltL: -0.08,
      browTiltR: -0.08,
      eyeOpenL: 0.92,
      eyeOpenR: 0.92,
      eyeSquintL: 0.46,
      eyeSquintR: 0.46,
      headPitch: -0.04,
    },
  },
  sonrisa_leve: {
    id: 'sonrisa_leve',
    label: 'Sonrisa leve',
    shortLabel: 'Sonrisa',
    category: 'positivas',
    description: 'Comisuras suaves y cejas amables sin abrir la boca',
    state: {
      mouthWidth: 0.22,
      smileL: 0.56,
      smileR: 0.56,
      cheekL: 0.32,
      cheekR: 0.32,
      browRaiseL: 0.14,
      browRaiseR: 0.14,
      eyeSquintL: 0.22,
      eyeSquintR: 0.22,
    },
  },
  risa: {
    id: 'risa',
    label: 'Risa',
    shortLabel: 'Risa',
    category: 'positivas',
    description: 'Boca abierta alegre, mejillas muy altas y ojos entrecerrados',
    state: {
      jawOpen: 0.62,
      mouthWidth: 0.68,
      smileL: 1.0,
      smileR: 1.0,
      upperLipLift: 0.44,
      lowerLipDrop: 0.28,
      cheekL: 0.95,
      cheekR: 0.95,
      browRaiseL: 0.44,
      browRaiseR: 0.44,
      eyeOpenL: 0.72,
      eyeOpenR: 0.72,
      eyeSquintL: 0.76,
      eyeSquintR: 0.76,
      headPitch: -0.08,
    },
  },
  tristeza: {
    id: 'tristeza',
    label: 'Tristeza',
    shortLabel: 'Triste',
    category: 'negativas',
    description: 'Cejas caídas hacia el centro, comisuras bajas y mirada decaída',
    state: {
      mouthWidth: -0.18,
      smileL: -0.76,
      smileR: -0.76,
      lowerLipDrop: 0.08,
      browRaiseL: 0.16,
      browRaiseR: 0.16,
      browTiltL: -0.92,
      browTiltR: -0.92,
      eyeOpenL: 0.78,
      eyeOpenR: 0.78,
      eyeSquintL: 0.22,
      eyeSquintR: 0.22,
      gazeY: -0.22,
      headPitch: 0.1,
    },
  },
  llanto: {
    id: 'llanto',
    label: 'Llanto',
    shortLabel: 'Llanto',
    category: 'negativas',
    description: 'Tensión intensa en cejas y ojos con mandíbula temblorosa abierta',
    state: {
      jawOpen: 0.46,
      mouthWidth: -0.28,
      smileL: -0.95,
      smileR: -0.95,
      upperLipLift: 0.22,
      lowerLipDrop: 0.34,
      cheekL: 0.44,
      cheekR: 0.44,
      browRaiseL: 0.22,
      browRaiseR: 0.22,
      browTiltL: -1.0,
      browTiltR: -1.0,
      eyeOpenL: 0.42,
      eyeOpenR: 0.42,
      eyeSquintL: 0.78,
      eyeSquintR: 0.78,
      tension: 0.84,
      headPitch: 0.12,
    },
  },
  enojo: {
    id: 'enojo',
    label: 'Enojo',
    shortLabel: 'Enojo',
    category: 'negativas',
    description: 'Ceño fruncido profundo, mirada firme y boca tensa',
    state: {
      jawOpen: 0.14,
      mouthWidth: 0.24,
      smileL: -0.64,
      smileR: -0.64,
      upperLipLift: 0.38,
      lowerLipDrop: 0.24,
      browRaiseL: -0.74,
      browRaiseR: -0.74,
      browTiltL: 0.96,
      browTiltR: 0.96,
      eyeOpenL: 0.78,
      eyeOpenR: 0.78,
      eyeSquintL: 0.56,
      eyeSquintR: 0.56,
      tension: 0.92,
      teethClench: 0.65,
      headPitch: 0.08,
    },
  },
  miedo: {
    id: 'miedo',
    label: 'Miedo',
    shortLabel: 'Miedo',
    category: 'negativas',
    description: 'Ojos muy abiertos, cejas altas juntas y boca tensa entreabierta',
    state: {
      jawOpen: 0.38,
      mouthWidth: 0.34,
      lipRound: 0.16,
      smileL: -0.58,
      smileR: -0.58,
      upperLipLift: 0.22,
      lowerLipDrop: 0.22,
      browRaiseL: 0.86,
      browRaiseR: 0.86,
      browTiltL: -0.76,
      browTiltR: -0.76,
      eyeOpenL: 1.28,
      eyeOpenR: 1.28,
      tension: 0.74,
      headPitch: -0.05,
    },
  },
  terror: {
    id: 'terror',
    label: 'Terror',
    shortLabel: 'Terror',
    category: 'negativas',
    description: 'Mandíbula abierta en sobresalto máximo y ojos desorbitados',
    state: {
      jawOpen: 0.84,
      mouthWidth: 0.22,
      lipRound: 0.34,
      smileL: -0.82,
      smileR: -0.82,
      upperLipLift: 0.42,
      lowerLipDrop: 0.46,
      browRaiseL: 1.0,
      browRaiseR: 1.0,
      browTiltL: -0.88,
      browTiltR: -0.88,
      eyeOpenL: 1.35,
      eyeOpenR: 1.35,
      tension: 1.0,
      headPitch: -0.1,
    },
  },
  sorpresa: {
    id: 'sorpresa',
    label: 'Sorpresa',
    shortLabel: 'Sorpresa',
    category: 'neutras_cognitivas',
    description: 'Cejas elevadas, ojos amplios y boca redondeada abierta',
    state: {
      jawOpen: 0.68,
      mouthWidth: -0.44,
      lipRound: 0.78,
      smileL: 0.04,
      smileR: 0.04,
      upperLipLift: 0.24,
      browRaiseL: 0.96,
      browRaiseR: 0.96,
      browTiltL: -0.1,
      browTiltR: -0.1,
      eyeOpenL: 1.32,
      eyeOpenR: 1.32,
      headPitch: -0.07,
    },
  },
  confusion: {
    id: 'confusion',
    label: 'Confusión',
    shortLabel: 'Confusión',
    category: 'neutras_cognitivas',
    description: 'Asimetría clara en cejas, boca ligeramente ladeada y mirada inquisitiva',
    state: {
      jawOpen: 0.08,
      mouthWidth: -0.24,
      lipRound: 0.26,
      smileL: -0.34,
      smileR: 0.08,
      browRaiseL: 0.78,
      browRaiseR: -0.36,
      browTiltL: -0.26,
      browTiltR: 0.62,
      eyeOpenL: 1.08,
      eyeOpenR: 0.82,
      eyeSquintR: 0.28,
      gazeX: 0.26,
      headRoll: 0.09,
    },
  },
  preocupacion: {
    id: 'preocupacion',
    label: 'Preocupación',
    shortLabel: 'Preocup.',
    category: 'negativas',
    description: 'Cejas inclinadas hacia adentro con mirada empática y boca contenida',
    state: {
      mouthWidth: -0.14,
      lipRound: 0.1,
      smileL: -0.62,
      smileR: -0.62,
      browRaiseL: 0.34,
      browRaiseR: 0.34,
      browTiltL: -0.84,
      browTiltR: -0.84,
      eyeOpenL: 0.92,
      eyeOpenR: 0.92,
      eyeSquintL: 0.18,
      eyeSquintR: 0.18,
      headPitch: 0.05,
    },
  },
  asco: {
    id: 'asco',
    label: 'Asco',
    shortLabel: 'Asco',
    category: 'negativas',
    description: 'Labio superior muy elevado, ojos entrecerrados y cejas fruncidas',
    state: {
      jawOpen: 0.24,
      mouthWidth: -0.22,
      smileL: -0.78,
      smileR: -0.52,
      upperLipLift: 0.84,
      lowerLipDrop: 0.14,
      cheekL: 0.62,
      cheekR: 0.44,
      browRaiseL: -0.56,
      browRaiseR: -0.46,
      browTiltL: 0.68,
      browTiltR: 0.54,
      eyeOpenL: 0.62,
      eyeOpenR: 0.68,
      eyeSquintL: 0.72,
      eyeSquintR: 0.64,
      tension: 0.78,
      headRoll: -0.07,
    },
  },
  dolor: {
    id: 'dolor',
    label: 'Dolor',
    shortLabel: 'Dolor',
    category: 'negativas',
    description: 'Ojos apretados, dientes tensos y cejas contraídas',
    state: {
      jawOpen: 0.32,
      mouthWidth: 0.56,
      smileL: -0.74,
      smileR: -0.74,
      upperLipLift: 0.52,
      lowerLipDrop: 0.42,
      cheekL: 0.66,
      cheekR: 0.66,
      browRaiseL: -0.34,
      browRaiseR: -0.34,
      browTiltL: -0.64,
      browTiltR: -0.64,
      eyeOpenL: 0.28,
      eyeOpenR: 0.28,
      eyeSquintL: 0.92,
      eyeSquintR: 0.92,
      tension: 0.96,
      teethClench: 0.85,
      headPitch: 0.07,
    },
  },
  cansancio: {
    id: 'cansancio',
    label: 'Cansancio',
    shortLabel: 'Cansado',
    category: 'neutras_cognitivas',
    description: 'Párpados pesados semicerrados, cejas caídas y boca entreabierta',
    state: {
      jawOpen: 0.14,
      mouthWidth: -0.1,
      smileL: -0.24,
      smileR: -0.24,
      browRaiseL: -0.28,
      browRaiseR: -0.28,
      browTiltL: -0.28,
      browTiltR: -0.28,
      eyeOpenL: 0.46,
      eyeOpenR: 0.46,
      gazeY: -0.2,
      headPitch: 0.12,
    },
  },
  aburrimiento: {
    id: 'aburrimiento',
    label: 'Aburrimiento',
    shortLabel: 'Aburrido',
    category: 'neutras_cognitivas',
    description: 'Párpados a media altura, mirada desviada y expresión apática',
    state: {
      mouthWidth: -0.16,
      smileL: -0.2,
      smileR: -0.12,
      browRaiseL: -0.14,
      browRaiseR: -0.14,
      eyeOpenL: 0.58,
      eyeOpenR: 0.58,
      gazeX: -0.28,
      gazeY: 0.14,
      headRoll: -0.08,
    },
  },
  verguenza: {
    id: 'verguenza',
    label: 'Vergüenza',
    shortLabel: 'Vergüenza',
    category: 'negativas',
    description: 'Mirada esquiva hacia abajo, sonrisa nerviosa contenida y cejas suaves',
    state: {
      mouthWidth: -0.22,
      smileL: 0.26,
      smileR: 0.26,
      lipPress: 0.42,
      cheekL: 0.46,
      cheekR: 0.46,
      browRaiseL: 0.26,
      browRaiseR: 0.26,
      browTiltL: -0.52,
      browTiltR: -0.52,
      eyeOpenL: 0.76,
      eyeOpenR: 0.76,
      gazeX: -0.34,
      gazeY: -0.38,
      headPitch: 0.14,
      headYaw: -0.09,
    },
  },
  desconfianza: {
    id: 'desconfianza',
    label: 'Desconfianza',
    shortLabel: 'Desconf.',
    category: 'negativas',
    description: 'Ojos entrecerrados, mirada de reojo y comisura asimétrica',
    state: {
      mouthWidth: -0.14,
      smileL: -0.36,
      smileR: -0.06,
      lipPress: 0.34,
      browRaiseL: -0.42,
      browRaiseR: 0.22,
      browTiltL: 0.62,
      browTiltR: 0.26,
      eyeOpenL: 0.64,
      eyeOpenR: 0.72,
      eyeSquintL: 0.54,
      eyeSquintR: 0.44,
      gazeX: 0.44,
      headYaw: -0.1,
    },
  },
  concentracion: {
    id: 'concentracion',
    label: 'Concentración',
    shortLabel: 'Enfoque',
    category: 'neutras_cognitivas',
    description: 'Cejas ligeramente juntas, ojos enfocados y labios firmes',
    state: {
      mouthWidth: -0.12,
      smileL: -0.06,
      smileR: -0.06,
      lipPress: 0.28,
      browRaiseL: -0.32,
      browRaiseR: -0.32,
      browTiltL: 0.52,
      browTiltR: 0.52,
      eyeOpenL: 0.84,
      eyeOpenR: 0.84,
      eyeSquintL: 0.3,
      eyeSquintR: 0.3,
      tension: 0.32,
      headPitch: 0.04,
    },
  },
  alivio: {
    id: 'alivio',
    label: 'Alivio',
    shortLabel: 'Alivio',
    category: 'positivas',
    description: 'Suspiro suave, cejas relajadas, ojos serenos y sonrisa tranquila',
    state: {
      jawOpen: 0.18,
      lipRound: 0.28,
      smileL: 0.52,
      smileR: 0.52,
      cheekL: 0.28,
      cheekR: 0.28,
      browRaiseL: 0.22,
      browRaiseR: 0.22,
      browTiltL: -0.18,
      browTiltR: -0.18,
      eyeOpenL: 0.74,
      eyeOpenR: 0.74,
      eyeSquintL: 0.28,
      eyeSquintR: 0.28,
      headPitch: -0.05,
    },
  },
};

export function resolveFullExpressionState(id: UniversalExpressionId): UniversalFacialState {
  const neutral = createNeutralUniversalFacialState();
  const patch = UNIVERSAL_EXPRESSION_CATALOG[id]?.state ?? {};
  return { ...neutral, ...patch };
}

/**
 * Interpolates a primary expression (scaled by intensity 0..1) and an optional secondary
 * expression (blended by secondaryWeight 0..1) smoothly from Neutral.
 */
export function composeExpressionBlend(
  primaryId: UniversalExpressionId,
  intensity: number,
  secondaryId: UniversalExpressionId = 'neutral',
  secondaryWeight = 0
): UniversalFacialState {
  const neutral = createNeutralUniversalFacialState();
  const primary = resolveFullExpressionState(primaryId);
  const secondary = resolveFullExpressionState(secondaryId);
  const pWeight = clampFacial(intensity, 0, 1);
  const sWeight = secondaryId === 'neutral' ? 0 : clampFacial(secondaryWeight, 0, 1);

  const out = createNeutralUniversalFacialState();
  const keys = Object.keys(neutral) as (keyof UniversalFacialState)[];
  for (const key of keys) {
    const baseVal = neutral[key];
    const pDelta = (primary[key] - baseVal) * pWeight;
    const sDelta = (secondary[key] - baseVal) * sWeight;
    // Weighted blend preventing runaway stacking when two strong emotions combine
    const totalW = pWeight + sWeight;
    const normFactor = totalW > 1 ? 1 / totalW : 1;
    out[key] = baseVal + (pDelta + sDelta) * normFactor;
  }
  return clampUniversalFacialState(out);
}

export function clampUniversalFacialState(s: UniversalFacialState): UniversalFacialState {
  return {
    jawOpen: clampFacial(s.jawOpen, 0, 1),
    mouthWidth: clampFacial(s.mouthWidth, -1, 1),
    lipRound: clampFacial(s.lipRound, 0, 1),
    upperLipLift: clampFacial(s.upperLipLift, -0.35, 1),
    lowerLipDrop: clampFacial(s.lowerLipDrop, -0.35, 1),
    smileL: clampFacial(s.smileL, -1, 1),
    smileR: clampFacial(s.smileR, -1, 1),
    cheekL: clampFacial(s.cheekL, -0.5, 1),
    cheekR: clampFacial(s.cheekR, -0.5, 1),
    tongueHeight: clampFacial(s.tongueHeight, 0, 1),
    tongueOut: clampFacial(s.tongueOut, 0, 1),
    browRaiseL: clampFacial(s.browRaiseL, -1, 1),
    browRaiseR: clampFacial(s.browRaiseR, -1, 1),
    browTiltL: clampFacial(s.browTiltL, -1, 1),
    browTiltR: clampFacial(s.browTiltR, -1, 1),
    eyeOpenL: clampFacial(s.eyeOpenL, 0, 1.35),
    eyeOpenR: clampFacial(s.eyeOpenR, 0, 1.35),
    eyeSquintL: clampFacial(s.eyeSquintL, 0, 1),
    eyeSquintR: clampFacial(s.eyeSquintR, 0, 1),
    gazeX: clampFacial(s.gazeX, -1, 1),
    gazeY: clampFacial(s.gazeY, -1, 1),
    tension: clampFacial(s.tension, 0, 1),
    headYaw: clampFacial(s.headYaw, -0.45, 0.45),
    headPitch: clampFacial(s.headPitch, -0.32, 0.34),
    headRoll: clampFacial(s.headRoll, -0.26, 0.26),
    lipPress: clampFacial(s.lipPress, 0, 1),
    cheekPuff: clampFacial(s.cheekPuff, 0, 1),
    teethClench: clampFacial(s.teethClench, 0, 1),
  };
}

// ============================================================================
// 3. 14 PROCEDURAL ANIMATED FACIAL GESTURES
// ============================================================================

export const FACIAL_GESTURE_ORDER: readonly FacialGestureId[] = [
  'reir',
  'sollozar',
  'bostezar',
  'suspirar',
  'tragar',
  'respirar_boca',
  'fruncir_ceno',
  'morder_labio',
  'inflar_mejillas',
  'sonreir_progresivo',
  'apretar_dientes',
  'reaccion_sorpresa',
  'mirar_nervioso',
  'cerrar_ojos_lento',
] as const;

export const FACIAL_GESTURE_CATALOG: Record<FacialGestureId, FacialGestureMeta> = {
  reir: {
    id: 'reir',
    label: 'Reír',
    shortLabel: 'Reír',
    defaultDurationSec: 2.2,
    description: 'Carcajada rítmica con rebote mandibular, mejillas altas y ojos alegres',
  },
  sollozar: {
    id: 'sollozar',
    label: 'Sollozar',
    shortLabel: 'Sollozar',
    defaultDurationSec: 2.6,
    description: 'Respiración entrecortada con cejas contraídas y mentón tembloroso',
  },
  bostezar: {
    id: 'bostezar',
    label: 'Bostezar',
    shortLabel: 'Bostezar',
    defaultDurationSec: 2.8,
    description: 'Apertura lenta y profunda con ojos cerrándose y alivio al final',
  },
  suspirar: {
    id: 'suspirar',
    label: 'Suspirar',
    shortLabel: 'Suspirar',
    defaultDurationSec: 2.0,
    description: 'Inhalación suave y exhalación por labios redondeados con cabeza relajada',
  },
  tragar: {
    id: 'tragar',
    label: 'Tragar saliva',
    shortLabel: 'Tragar',
    defaultDurationSec: 1.4,
    description: 'Cierre labial firme, leve elevación de lengua y ligera inclinación de cabeza',
  },
  respirar_boca: {
    id: 'respirar_boca',
    label: 'Respirar por la boca',
    shortLabel: 'Respirar',
    defaultDurationSec: 2.4,
    description: 'Ciclo continuo de respiración agitada con boca entreabierta',
  },
  fruncir_ceno: {
    id: 'fruncir_ceno',
    label: 'Fruncir el ceño',
    shortLabel: 'Fruncir ceño',
    defaultDurationSec: 1.8,
    description: 'Contracción progresiva de cejas y párpados inferiores en alerta',
  },
  morder_labio: {
    id: 'morder_labio',
    label: 'Morderse el labio',
    shortLabel: 'Morder labio',
    defaultDurationSec: 2.0,
    description: 'Labio inferior recogido suavemente bajo los dientes superiores',
  },
  inflar_mejillas: {
    id: 'inflar_mejillas',
    label: 'Inflar las mejillas',
    shortLabel: 'Inflar mej.',
    defaultDurationSec: 2.2,
    description: 'Retención de aire con labios sellados y mejillas infladas al máximo',
  },
  sonreir_progresivo: {
    id: 'sonreir_progresivo',
    label: 'Sonreír progresivamente',
    shortLabel: 'Sonrisa prog.',
    defaultDurationSec: 2.2,
    description: 'Evolución natural desde reposo hasta sonrisa cálida con ojos risueños',
  },
  apretar_dientes: {
    id: 'apretar_dientes',
    label: 'Apretar los dientes',
    shortLabel: 'Apretar dient.',
    defaultDurationSec: 1.9,
    description: 'Tensión mandibular con labios estirados mostrando dientes apretados',
  },
  reaccion_sorpresa: {
    id: 'reaccion_sorpresa',
    label: 'Reaccionar con sorpresa',
    shortLabel: 'Sobresalto',
    defaultDurationSec: 1.7,
    description: 'Impulso rápido de ojos/cejas y apertura de boca con asentamiento suave',
  },
  mirar_nervioso: {
    id: 'mirar_nervioso',
    label: 'Mirar nerviosamente alrededor',
    shortLabel: 'Mirar nerv.',
    defaultDurationSec: 2.8,
    description: 'Barridos rápidos de ojos y cabeza izquierda-derecha con tensión',
  },
  cerrar_ojos_lento: {
    id: 'cerrar_ojos_lento',
    label: 'Cerrar lentamente los ojos',
    shortLabel: 'Cerrar ojos',
    defaultDurationSec: 2.4,
    description: 'Descenso pausado y sereno de párpados con ligera inclinación de cabeza',
  },
};

function smoothEnvelope(u: number, attackFrac = 0.18, releaseFrac = 0.24): number {
  const t = clampFacial(u, 0, 1);
  if (t < attackFrac) {
    const a = t / Math.max(0.001, attackFrac);
    return a * a * (3 - 2 * a);
  }
  if (t > 1 - releaseFrac) {
    const r = (1 - t) / Math.max(0.001, releaseFrac);
    return r * r * (3 - 2 * r);
  }
  return 1;
}

/**
 * Evaluates a procedural gesture delta at any deterministic local timestamp.
 * Returns additive offsets applied cleanly on top of the current facial state.
 */
export function evaluateFacialGestureDelta(
  gestureId: FacialGestureId,
  localTimeSec: number,
  durationSec: number,
  loop = false,
  intensity = 1
): Partial<UniversalFacialState> {
  const dur = Math.max(0.3, durationSec);
  if (localTimeSec < 0) return {};
  if (!loop && localTimeSec > dur) return {};
  const u = loop ? (localTimeSec % dur) / dur : clampFacial(localTimeSec / dur, 0, 1);
  const env = smoothEnvelope(u, 0.16, 0.22) * clampFacial(intensity, 0, 1);
  if (env <= 0.0005) return {};

  switch (gestureId) {
    case 'reir': {
      const pulse = 0.55 + 0.45 * Math.sin(u * Math.PI * 8);
      return {
        jawOpen: (0.28 + 0.46 * pulse) * env,
        mouthWidth: 0.52 * env,
        smileL: 0.85 * env,
        smileR: 0.85 * env,
        cheekL: 0.82 * env,
        cheekR: 0.82 * env,
        upperLipLift: 0.34 * env,
        eyeOpenL: -0.32 * env,
        eyeOpenR: -0.32 * env,
        eyeSquintL: 0.65 * env,
        eyeSquintR: 0.65 * env,
        headPitch: (-0.09 - 0.05 * pulse) * env,
      };
    }
    case 'sollozar': {
      const hiccup = Math.pow(Math.max(0, Math.sin(u * Math.PI * 5)), 2);
      return {
        jawOpen: (0.16 + 0.34 * hiccup) * env,
        smileL: -0.78 * env,
        smileR: -0.78 * env,
        browTiltL: -0.92 * env,
        browTiltR: -0.92 * env,
        browRaiseL: 0.22 * env,
        browRaiseR: 0.22 * env,
        eyeOpenL: (-0.42 - 0.16 * hiccup) * env,
        eyeOpenR: (-0.42 - 0.16 * hiccup) * env,
        eyeSquintL: 0.72 * env,
        eyeSquintR: 0.72 * env,
        headPitch: (0.08 + 0.06 * hiccup) * env,
        tension: 0.75 * env,
      };
    }
    case 'bostezar': {
      const peak = Math.sin(u * Math.PI);
      const wide = Math.pow(Math.max(0, peak), 0.75) * clampFacial(intensity, 0, 1);
      return {
        jawOpen: 0.96 * wide,
        mouthWidth: -0.26 * wide,
        lipRound: 0.58 * wide,
        lowerLipDrop: 0.42 * wide,
        browRaiseL: 0.32 * wide,
        browRaiseR: 0.32 * wide,
        eyeOpenL: -0.76 * wide,
        eyeOpenR: -0.76 * wide,
        eyeSquintL: 0.55 * wide,
        eyeSquintR: 0.55 * wide,
        headPitch: -0.14 * wide,
      };
    }
    case 'suspirar': {
      const exhale = u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65;
      const w = clampFacial(exhale, 0, 1) * clampFacial(intensity, 0, 1);
      return {
        jawOpen: 0.26 * w,
        mouthWidth: -0.34 * w,
        lipRound: 0.56 * w,
        browRaiseL: (u < 0.35 ? 0.34 : -0.16) * w,
        browRaiseR: (u < 0.35 ? 0.34 : -0.16) * w,
        eyeOpenL: -0.34 * w,
        eyeOpenR: -0.34 * w,
        headPitch: (u < 0.35 ? -0.06 : 0.1) * w,
      };
    }
    case 'tragar': {
      const gulp = Math.sin(u * Math.PI);
      const w = gulp * clampFacial(intensity, 0, 1);
      return {
        jawOpen: 0,
        lipPress: 0.72 * w,
        tongueHeight: 0.82 * w,
        cheekL: -0.24 * w,
        cheekR: -0.24 * w,
        eyeOpenL: -0.24 * w,
        eyeOpenR: -0.24 * w,
        headPitch: 0.08 * w,
        tension: 0.4 * w,
      };
    }
    case 'respirar_boca': {
      const breath = 0.5 + 0.5 * Math.sin(u * Math.PI * 4 - Math.PI * 0.5);
      return {
        jawOpen: (0.14 + 0.34 * breath) * env,
        lipRound: (0.18 + 0.2 * breath) * env,
        upperLipLift: 0.14 * breath * env,
        headPitch: -0.04 * breath * env,
      };
    }
    case 'fruncir_ceno': {
      return {
        browRaiseL: -0.78 * env,
        browRaiseR: -0.78 * env,
        browTiltL: 0.94 * env,
        browTiltR: 0.94 * env,
        eyeOpenL: -0.28 * env,
        eyeOpenR: -0.28 * env,
        eyeSquintL: 0.58 * env,
        eyeSquintR: 0.58 * env,
        lipPress: 0.35 * env,
        tension: 0.8 * env,
      };
    }
    case 'morder_labio': {
      return {
        jawOpen: 0.06 * env,
        upperLipLift: 0.26 * env,
        lowerLipDrop: -0.34 * env,
        lipPress: 0.76 * env,
        browTiltL: -0.28 * env,
        browTiltR: -0.28 * env,
        gazeX: 0.22 * env,
        tension: 0.48 * env,
      };
    }
    case 'inflar_mejillas': {
      return {
        jawOpen: 0,
        mouthWidth: -0.38 * env,
        lipRound: 0.35 * env,
        lipPress: 0.95 * env,
        cheekL: 0.95 * env,
        cheekR: 0.95 * env,
        cheekPuff: 1.0 * env,
        browRaiseL: 0.24 * env,
        browRaiseR: 0.24 * env,
      };
    }
    case 'sonreir_progresivo': {
      const ramp = u < 0.78 ? smoothEnvelope(u / 0.78, 0.99, 0.01) : smoothEnvelope(u, 0.05, 0.22);
      const w = ramp * clampFacial(intensity, 0, 1);
      return {
        mouthWidth: 0.44 * w,
        smileL: 0.88 * w,
        smileR: 0.88 * w,
        cheekL: 0.68 * w,
        cheekR: 0.68 * w,
        browRaiseL: 0.22 * w,
        browRaiseR: 0.22 * w,
        eyeSquintL: 0.46 * w,
        eyeSquintR: 0.46 * w,
      };
    }
    case 'apretar_dientes': {
      return {
        jawOpen: 0.14 * env,
        mouthWidth: 0.56 * env,
        upperLipLift: 0.54 * env,
        lowerLipDrop: 0.38 * env,
        browRaiseL: -0.42 * env,
        browRaiseR: -0.42 * env,
        browTiltL: 0.68 * env,
        browTiltR: 0.68 * env,
        eyeSquintL: 0.58 * env,
        eyeSquintR: 0.58 * env,
        tension: 0.95 * env,
        teethClench: 0.95 * env,
      };
    }
    case 'reaccion_sorpresa': {
      const pop = smoothEnvelope(u, 0.08, 0.45) * clampFacial(intensity, 0, 1);
      return {
        jawOpen: 0.76 * pop,
        mouthWidth: -0.38 * pop,
        lipRound: 0.72 * pop,
        browRaiseL: 0.96 * pop,
        browRaiseR: 0.96 * pop,
        eyeOpenL: 0.35 * pop,
        eyeOpenR: 0.35 * pop,
        headPitch: -0.1 * pop,
      };
    }
    case 'mirar_nervioso': {
      const dart = Math.sin(u * Math.PI * 5);
      const dartY = Math.cos(u * Math.PI * 3) * 0.24;
      return {
        gazeX: dart * 0.82 * env,
        gazeY: dartY * env,
        headYaw: dart * 0.2 * env,
        browRaiseL: 0.34 * env,
        browRaiseR: 0.34 * env,
        browTiltL: -0.46 * env,
        browTiltR: -0.46 * env,
        eyeOpenL: 0.18 * env,
        eyeOpenR: 0.18 * env,
        tension: 0.55 * env,
      };
    }
    case 'cerrar_ojos_lento': {
      const slowEnv = smoothEnvelope(u, 0.38, 0.32) * clampFacial(intensity, 0, 1);
      return {
        eyeOpenL: -1.0 * slowEnv,
        eyeOpenR: -1.0 * slowEnv,
        browRaiseL: -0.12 * slowEnv,
        browRaiseR: -0.12 * slowEnv,
        headPitch: 0.09 * slowEnv,
      };
    }
  }
}

// ============================================================================
// 4. SPANISH LATIN-AMERICAN TRANSCRIPT -> VISEME APPROXIMATION (MODE B)
// ============================================================================

/**
 * Converts Spanish text into a sequence of Latin-American Spanish visemes.
 * Explicitly a grapheme-to-viseme temporal approximation (NOT forced acoustic alignment),
 * producing editable VisemeKeyframes whose timing and duration can be refined by the user.
 */
export function spanishTextToVisemeSequence(text: string): UniversalVisemeId[] {
  const clean = text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[¡!¿?.,;:()"\-—]/g, ' | ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return [];

  const tokens: UniversalVisemeId[] = [];
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    const next = clean[i + 1] ?? '';

    if (ch === ' ') {
      i += 1;
      continue;
    }
    if (ch === '|') {
      if (tokens.length > 0 && tokens[tokens.length - 1] !== 'silencio') {
        tokens.push('silencio');
      }
      i += 1;
      continue;
    }

    // Spanish digraphs first
    if (ch === 'c' && next === 'h') {
      tokens.push('CH');
      i += 2;
      continue;
    }
    if (ch === 'l' && next === 'l') {
      tokens.push('CH');
      i += 2;
      continue;
    }
    if (ch === 'r' && next === 'r') {
      tokens.push('RR');
      i += 2;
      continue;
    }
    if (ch === 'q' && next === 'u') {
      tokens.push('KGJ');
      i += 2;
      continue;
    }
    if (ch === 'g' && next === 'u' && (clean[i + 2] === 'e' || clean[i + 2] === 'i' || clean[i + 2] === 'é' || clean[i + 2] === 'í')) {
      tokens.push('KGJ');
      i += 2;
      continue;
    }
    if (ch === 'h') {
      // Silent 'h' in Spanish
      i += 1;
      continue;
    }

    // Single letters (Latin-American Spanish seseo: c(e/i), s, z -> SZ)
    let v: UniversalVisemeId | null = null;
    if (ch === 'a' || ch === 'á') v = 'A';
    else if (ch === 'e' || ch === 'é') v = 'E';
    else if (ch === 'i' || ch === 'í') v = 'I';
    else if (ch === 'o' || ch === 'ó') v = 'O';
    else if (ch === 'u' || ch === 'ú' || ch === 'ü' || ch === 'w') v = 'U';
    else if (ch === 'm' || ch === 'p' || ch === 'b' || ch === 'v') v = 'MPB';
    else if (ch === 'f') v = 'F';
    else if (ch === 'l') v = 'L';
    else if (ch === 't' || ch === 'd' || ch === 'n') v = 'TDN';
    else if (ch === 's' || ch === 'z' || ch === 'x') v = 'SZ';
    else if (ch === 'c') {
      v = next === 'e' || next === 'i' || next === 'é' || next === 'í' ? 'SZ' : 'KGJ';
    } else if (ch === 'k' || ch === 'g' || ch === 'j') v = 'KGJ';
    else if (ch === 'r') v = 'RR';
    else if (ch === 'ñ') v = 'NY';
    else if (ch === 'y') {
      const prevIsSpace = i === 0 || clean[i - 1] === ' ';
      const nextIsSpace = !next || next === ' ' || next === '|';
      v = prevIsSpace && nextIsSpace ? 'I' : 'CH';
    }

    if (v && tokens[tokens.length - 1] !== v) {
      tokens.push(v);
    }
    i += 1;
  }

  return tokens;
}

const VOWEL_SET = new Set<UniversalVisemeId>(['A', 'E', 'I', 'O', 'U']);

/**
 * Generates editable VisemeKeyframes distributed across `durationSec` using
 * natural syllable weighting (vowels hold slightly longer than consonants, punctuation adds pauses).
 */
export function generateSpanishTranscriptVisemes(
  transcript: string,
  durationSec: number,
  startOffsetSec = 0.18
): VisemeKeyframe[] {
  const seq = spanishTextToVisemeSequence(transcript);
  if (seq.length === 0) return [];

  const usableDur = Math.max(0.5, durationSec - startOffsetSec - 0.25);
  const weights = seq.map((v) =>
    v === 'silencio' ? 1.85 : VOWEL_SET.has(v) ? 1.35 : 0.72
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

  const frames: VisemeKeyframe[] = [];
  let cursor = startOffsetSec;
  for (let i = 0; i < seq.length; i++) {
    const v = seq[i];
    const dur = Math.max(0.055, (weights[i] / totalWeight) * usableDur);
    frames.push({
      id: `vis-tx-${i}-${v}`,
      track: 'visemas',
      timeSec: Number(cursor.toFixed(3)),
      durationSec: Number(dur.toFixed(3)),
      curve: 'suave',
      viseme: v,
      weight: v === 'silencio' ? 1 : VOWEL_SET.has(v) ? 0.94 : 0.82,
      label: UNIVERSAL_VISEME_CATALOG[v].shortLabel,
    });
    cursor += dur;
  }

  // Always close cleanly to silence at the tail
  frames.push({
    id: `vis-tx-end`,
    track: 'visemas',
    timeSec: Number(Math.min(durationSec - 0.08, cursor).toFixed(3)),
    durationSec: 0.2,
    curve: 'suave',
    viseme: 'silencio',
    weight: 1,
    label: 'Fin',
  });

  return frames;
}

// ============================================================================
// 5. 5 BUILT-IN REAL DEMONSTRATIONS (USING REAL ENGINE TRACKS)
// ============================================================================

export interface FacialDemoDescriptor {
  id: FacialLabDemoId;
  label: string;
  shortLabel: string;
  description: string;
  isMultiCharacter: boolean;
  isSyntheticAudio: boolean;
}

export const FACIAL_LAB_DEMOS: readonly FacialDemoDescriptor[] = [
  {
    id: 'conversacion_cotidiana',
    label: '1. Conversación cotidiana',
    shortLabel: 'Cotidiana',
    description: 'Diálogo natural con visemas españoles, mirada viva y parpadeos reales (audio sintético de prueba).',
    isMultiCharacter: false,
    isSyntheticAudio: true,
  },
  {
    id: 'personaje_asustado',
    label: '2. Personaje asustado',
    shortLabel: 'Asustado',
    description: 'Mezcla de miedo + confusión, miradas nerviosas y respiración agitada mientras habla.',
    isMultiCharacter: false,
    isSyntheticAudio: true,
  },
  {
    id: 'personaje_llorando',
    label: '3. Personaje llorando',
    shortLabel: 'Llorando',
    description: 'Tristeza intensa + llanto con sollozos animados, cejas contraídas y habla entrecortada.',
    isMultiCharacter: false,
    isSyntheticAudio: true,
  },
  {
    id: 'explicando_entusiasmo',
    label: '4. Explicando con entusiasmo',
    shortLabel: 'Entusiasmo',
    description: 'Felicidad + sonrisa amplia, énfasis de cejas, cabeza expresiva y articulación clara.',
    isMultiCharacter: false,
    isSyntheticAudio: true,
  },
  {
    id: 'conversacion_dos_personajes',
    label: '5. Conversación entre dos personajes',
    shortLabel: 'Dos personajes',
    description: 'Daniel habla confundido mientras Elena escucha preocupada; luego Elena responde y Daniel reacciona.',
    isMultiCharacter: true,
    isSyntheticAudio: true,
  },
];

export function createEmptyFacialAnimationConfig(
  characterId: string,
  name = 'Nueva actuación facial',
  durationSec = 6.0
): FacialAnimationConfig {
  const now = new Date().toISOString();
  return {
    format: FACIAL_ANIMATION_FORMAT,
    schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
    id: `face-anim-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`,
    name,
    characterId,
    durationSec,
    createdAt: now,
    updatedAt: now,
    lipSyncMode: 'manual',
    transcript: '',
    primaryExpression: 'neutral',
    expressionIntensity: 0.85,
    secondaryExpression: 'neutral',
    secondaryWeight: 0,
    gazeTarget: createDefaultGazeTarget(),
    audioSettings: createDefaultAudioLipSyncSettings(),
    audioRef: null,
    manualOffsets: {},
    keyframes: [],
  };
}

export function buildDemoPerformance(
  demoId: FacialLabDemoId,
  characterId: string
): MultiCharacterDialogueConfig {
  const now = new Date().toISOString();

  if (demoId === 'conversacion_cotidiana') {
    const transcript = 'Hola, qué gusto verte hoy. Todo salió mucho mejor de lo que pensábamos.';
    const duration = 5.4;
    const visemes = generateSpanishTranscriptVisemes(transcript, duration, 0.25);
    const keyframes: FacialKeyframe[] = [
      ...visemes,
      { id: 'd1-e1', track: 'expresiones', timeSec: 0, durationSec: 2.2, curve: 'suave', expression: 'sonrisa_leve', label: 'Saludo' },
      { id: 'd1-e2', track: 'expresiones', timeSec: 2.3, durationSec: 3.0, curve: 'suave', expression: 'felicidad', secondaryExpression: 'alivio', secondaryWeight: 0.25, label: 'Calidez' },
      { id: 'd1-i1', track: 'intensidad', timeSec: 0, durationSec: 2.0, curve: 'suave', intensity: 0.72 },
      { id: 'd1-i2', track: 'intensidad', timeSec: 2.4, durationSec: 2.8, curve: 'suave', intensity: 0.88 },
      { id: 'd1-b1', track: 'parpadeos', timeSec: 1.4, durationSec: 0.16, curve: 'suave', side: 'ambos', label: 'Parpadeo' },
      { id: 'd1-b2', track: 'parpadeos', timeSec: 3.9, durationSec: 0.16, curve: 'suave', side: 'ambos', label: 'Parpadeo' },
      { id: 'd1-h1', track: 'cabeza', timeSec: 0.4, durationSec: 1.5, curve: 'suave', headYaw: 0.08, headPitch: -0.04, headRoll: 0.04, label: 'Asentir' },
      { id: 'd1-h2', track: 'cabeza', timeSec: 2.6, durationSec: 2.0, curve: 'suave', headYaw: -0.06, headPitch: -0.02, headRoll: -0.03, label: 'Natural' },
      { id: 'd1-g1', track: 'gestos', timeSec: 3.4, durationSec: 1.6, curve: 'suave', gesture: 'sonreir_progresivo', intensity: 0.65, label: 'Sonrisa prog.' },
    ];
    return {
      id: 'demo-conversacion-cotidiana',
      name: 'Demo 1 · Conversación cotidiana',
      description: 'Actuación cotidiana con visemas de español y audio sintético de prueba.',
      durationSec: duration,
      actors: [
        {
          format: FACIAL_ANIMATION_FORMAT,
          schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
          id: 'demo-actor-cotidiana',
          name: 'Conversación cotidiana',
          characterId,
          durationSec: duration,
          createdAt: now,
          updatedAt: now,
          lipSyncMode: 'audio_texto',
          transcript,
          primaryExpression: 'sonrisa_leve',
          expressionIntensity: 0.8,
          secondaryExpression: 'neutral',
          secondaryWeight: 0,
          gazeTarget: { kind: 'camara', headFollow: 0.45, microMovements: true, autoBlink: true },
          audioSettings: createDefaultAudioLipSyncSettings(),
          audioRef: {
            label: 'Audio sintético de prueba · Cotidiana',
            durationSec: duration,
            offsetSec: 0,
            isSyntheticDemo: true,
          },
          manualOffsets: {},
          keyframes,
        },
      ],
    };
  }

  if (demoId === 'personaje_asustado') {
    const transcript = '¿Escuchaste ese ruido? No estoy seguro de quién está allá afuera...';
    const duration = 5.6;
    const visemes = generateSpanishTranscriptVisemes(transcript, duration, 0.35);
    const keyframes: FacialKeyframe[] = [
      ...visemes,
      { id: 'd2-e1', track: 'expresiones', timeSec: 0, durationSec: 1.6, curve: 'suave', expression: 'miedo', secondaryExpression: 'confusion', secondaryWeight: 0.45, label: 'Miedo + Confusión' },
      { id: 'd2-e2', track: 'expresiones', timeSec: 2.0, durationSec: 1.8, curve: 'suave', expression: 'terror', secondaryExpression: 'miedo', secondaryWeight: 0.35, label: 'Sobresalto' },
      { id: 'd2-e3', track: 'expresiones', timeSec: 4.0, durationSec: 1.5, curve: 'suave', expression: 'miedo', secondaryExpression: 'preocupacion', secondaryWeight: 0.4, label: 'Alerta' },
      { id: 'd2-i1', track: 'intensidad', timeSec: 0, durationSec: 1.8, curve: 'suave', intensity: 0.82 },
      { id: 'd2-i2', track: 'intensidad', timeSec: 2.0, durationSec: 2.0, curve: 'suave', intensity: 0.96 },
      { id: 'd2-g1', track: 'gestos', timeSec: 0.3, durationSec: 2.5, curve: 'suave', gesture: 'mirar_nervioso', intensity: 0.82, label: 'Mirar nervioso' },
      { id: 'd2-g2', track: 'gestos', timeSec: 3.1, durationSec: 2.1, curve: 'suave', gesture: 'respirar_boca', intensity: 0.72, label: 'Respiración' },
    ];
    return {
      id: 'demo-personaje-asustado',
      name: 'Demo 2 · Personaje asustado',
      description: 'Miedo y confusión combinados con mirada nerviosa (audio sintético de prueba).',
      durationSec: duration,
      actors: [
        {
          format: FACIAL_ANIMATION_FORMAT,
          schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
          id: 'demo-actor-asustado',
          name: 'Personaje asustado',
          characterId,
          durationSec: duration,
          createdAt: now,
          updatedAt: now,
          lipSyncMode: 'audio_texto',
          transcript,
          primaryExpression: 'miedo',
          expressionIntensity: 0.9,
          secondaryExpression: 'confusion',
          secondaryWeight: 0.4,
          gazeTarget: { kind: 'manual', headFollow: 0.55, microMovements: true, autoBlink: true },
          audioSettings: createDefaultAudioLipSyncSettings(),
          audioRef: {
            label: 'Audio sintético de prueba · Asustado',
            durationSec: duration,
            offsetSec: 0,
            isSyntheticDemo: true,
          },
          manualOffsets: {},
          keyframes,
        },
      ],
    };
  }

  if (demoId === 'personaje_llorando') {
    const transcript = 'Lo intenté con todas mis fuerzas... pero no pude evitarlo.';
    const duration = 5.8;
    const visemes = generateSpanishTranscriptVisemes(transcript, duration, 0.45);
    const keyframes: FacialKeyframe[] = [
      ...visemes,
      { id: 'd3-e1', track: 'expresiones', timeSec: 0, durationSec: 2.0, curve: 'suave', expression: 'tristeza', secondaryExpression: 'preocupacion', secondaryWeight: 0.3, label: 'Tristeza' },
      { id: 'd3-e2', track: 'expresiones', timeSec: 2.2, durationSec: 3.4, curve: 'suave', expression: 'llanto', secondaryExpression: 'tristeza', secondaryWeight: 0.45, label: 'Llanto' },
      { id: 'd3-i1', track: 'intensidad', timeSec: 0, durationSec: 2.0, curve: 'suave', intensity: 0.82 },
      { id: 'd3-i2', track: 'intensidad', timeSec: 2.2, durationSec: 3.4, curve: 'suave', intensity: 0.95 },
      { id: 'd3-g1', track: 'gestos', timeSec: 1.6, durationSec: 2.8, curve: 'suave', gesture: 'sollozar', intensity: 0.85, label: 'Sollozar' },
      { id: 'd3-g2', track: 'gestos', timeSec: 4.5, durationSec: 1.2, curve: 'suave', gesture: 'suspirar', intensity: 0.72, label: 'Suspiro' },
      { id: 'd3-h1', track: 'cabeza', timeSec: 0.8, durationSec: 3.8, curve: 'suave', headYaw: -0.08, headPitch: 0.14, headRoll: 0.08, label: 'Abatido' },
    ];
    return {
      id: 'demo-personaje-llorando',
      name: 'Demo 3 · Personaje llorando',
      description: 'Llanto expresivo coexistiendo con diálogo y sollozos (audio sintético de prueba).',
      durationSec: duration,
      actors: [
        {
          format: FACIAL_ANIMATION_FORMAT,
          schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
          id: 'demo-actor-llorando',
          name: 'Personaje llorando',
          characterId,
          durationSec: duration,
          createdAt: now,
          updatedAt: now,
          lipSyncMode: 'audio_texto',
          transcript,
          primaryExpression: 'llanto',
          expressionIntensity: 0.92,
          secondaryExpression: 'tristeza',
          secondaryWeight: 0.4,
          gazeTarget: { kind: 'manual', headFollow: 0.3, microMovements: true, autoBlink: true },
          audioSettings: createDefaultAudioLipSyncSettings(),
          audioRef: {
            label: 'Audio sintético de prueba · Llanto',
            durationSec: duration,
            offsetSec: 0,
            isSyntheticDemo: true,
          },
          manualOffsets: {},
          keyframes,
        },
      ],
    };
  }

  if (demoId === 'explicando_entusiasmo') {
    const transcript = '¡Mira esto! Si ajustamos las luces y la cámara, toda la escena cobra vida al instante.';
    const duration = 5.6;
    const visemes = generateSpanishTranscriptVisemes(transcript, duration, 0.2);
    const keyframes: FacialKeyframe[] = [
      ...visemes,
      { id: 'd4-e1', track: 'expresiones', timeSec: 0, durationSec: 1.4, curve: 'suave', expression: 'sorpresa', secondaryExpression: 'felicidad', secondaryWeight: 0.65, label: 'Entusiasmo inicial' },
      { id: 'd4-e2', track: 'expresiones', timeSec: 1.6, durationSec: 2.6, curve: 'suave', expression: 'felicidad', label: 'Explicación viva' },
      { id: 'd4-e3', track: 'expresiones', timeSec: 4.2, durationSec: 1.3, curve: 'suave', expression: 'risa', secondaryExpression: 'felicidad', secondaryWeight: 0.5, label: 'Cierre alegre' },
      { id: 'd4-c1', track: 'cejas', timeSec: 0.5, durationSec: 1.2, curve: 'suave', browRaiseL: 0.68, browRaiseR: 0.68, browTiltL: -0.06, browTiltR: -0.06, label: 'Énfasis cejas' },
      { id: 'd4-h1', track: 'cabeza', timeSec: 0.4, durationSec: 1.6, curve: 'suave', headYaw: 0.14, headPitch: -0.07, headRoll: -0.05, label: 'Énfasis 1' },
      { id: 'd4-h2', track: 'cabeza', timeSec: 2.3, durationSec: 1.8, curve: 'suave', headYaw: -0.12, headPitch: -0.05, headRoll: 0.06, label: 'Énfasis 2' },
      { id: 'd4-g1', track: 'gestos', timeSec: 4.3, durationSec: 1.2, curve: 'suave', gesture: 'reir', intensity: 0.52, label: 'Risa breve' },
    ];
    return {
      id: 'demo-explicando-entusiasmo',
      name: 'Demo 4 · Explicando con entusiasmo',
      description: 'Diálogo energético con felicidad, énfasis de cejas y risa final (audio sintético de prueba).',
      durationSec: duration,
      actors: [
        {
          format: FACIAL_ANIMATION_FORMAT,
          schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
          id: 'demo-actor-entusiasmo',
          name: 'Explicando con entusiasmo',
          characterId,
          durationSec: duration,
          createdAt: now,
          updatedAt: now,
          lipSyncMode: 'audio_texto',
          transcript,
          primaryExpression: 'felicidad',
          expressionIntensity: 0.9,
          secondaryExpression: 'sorpresa',
          secondaryWeight: 0.25,
          gazeTarget: { kind: 'camara', headFollow: 0.5, microMovements: true, autoBlink: true },
          audioSettings: createDefaultAudioLipSyncSettings(),
          audioRef: {
            label: 'Audio sintético de prueba · Entusiasmo',
            durationSec: duration,
            offsetSec: 0,
            isSyntheticDemo: true,
          },
          manualOffsets: {},
          keyframes,
        },
      ],
    };
  }

  // Demo 5: Multi-character dialogue — Daniel (confused) speaks 0.3..3.4s while Elena listens worried,
  // then Elena replies 3.7..6.9s while Daniel blinks and reacts with relief!
  const totalDuration = 7.4;
  const danielText = 'Elena, no entiendo por qué el tren se detuvo justo antes del puente.';
  const elenaText = 'Tranquilo Daniel, revisemos las señales juntos; vamos a encontrar la salida.';
  const danielVisemes = generateSpanishTranscriptVisemes(danielText, 3.45, 0.28);
  const elenaVisemes = generateSpanishTranscriptVisemes(elenaText, 7.1, 3.75);

  const danielConfig: FacialAnimationConfig = {
    format: FACIAL_ANIMATION_FORMAT,
    schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
    id: 'demo-dialogue-daniel',
    name: 'Daniel · Diálogo confuso',
    characterId: 'daniel',
    durationSec: totalDuration,
    createdAt: now,
    updatedAt: now,
    lipSyncMode: 'audio_texto',
    transcript: danielText,
    primaryExpression: 'confusion',
    expressionIntensity: 0.88,
    secondaryExpression: 'preocupacion',
    secondaryWeight: 0.35,
    gazeTarget: {
      kind: 'personaje',
      targetCharacterId: 'elena-adult-f',
      headFollow: 0.58,
      microMovements: true,
      autoBlink: true,
    },
    audioSettings: createDefaultAudioLipSyncSettings(),
    audioRef: {
      label: 'Audio sintético de prueba · Daniel',
      durationSec: 3.3,
      offsetSec: 0.2,
      isSyntheticDemo: true,
    },
    manualOffsets: {},
    keyframes: [
      ...danielVisemes,
      { id: 'dd-e1', track: 'expresiones', timeSec: 0, durationSec: 3.5, curve: 'suave', expression: 'confusion', secondaryExpression: 'preocupacion', secondaryWeight: 0.38, label: 'Confusión' },
      { id: 'dd-e2', track: 'expresiones', timeSec: 3.8, durationSec: 1.8, curve: 'suave', expression: 'concentracion', label: 'Escuchando' },
      { id: 'dd-e3', track: 'expresiones', timeSec: 5.7, durationSec: 1.6, curve: 'suave', expression: 'alivio', secondaryExpression: 'sonrisa_leve', secondaryWeight: 0.4, label: 'Alivio' },
      { id: 'dd-b1', track: 'parpadeos', timeSec: 4.3, durationSec: 0.16, curve: 'suave', side: 'ambos', label: 'Parpadeo' },
      { id: 'dd-b2', track: 'parpadeos', timeSec: 6.1, durationSec: 0.16, curve: 'suave', side: 'ambos', label: 'Parpadeo' },
      { id: 'dd-g1', track: 'gestos', timeSec: 5.8, durationSec: 1.4, curve: 'suave', gesture: 'suspirar', intensity: 0.52, label: 'Suspiro alivio' },
    ],
  };

  const elenaConfig: FacialAnimationConfig = {
    format: FACIAL_ANIMATION_FORMAT,
    schemaVersion: FACIAL_ANIMATION_SCHEMA_VERSION,
    id: 'demo-dialogue-elena',
    name: 'Elena · Respuesta empática',
    characterId: 'elena-adult-f',
    durationSec: totalDuration,
    createdAt: now,
    updatedAt: now,
    lipSyncMode: 'audio_texto',
    transcript: elenaText,
    primaryExpression: 'preocupacion',
    expressionIntensity: 0.85,
    secondaryExpression: 'neutral',
    secondaryWeight: 0,
    gazeTarget: {
      kind: 'personaje',
      targetCharacterId: 'daniel',
      headFollow: 0.58,
      microMovements: true,
      autoBlink: true,
    },
    audioSettings: createDefaultAudioLipSyncSettings(),
    audioRef: {
      label: 'Audio sintético de prueba · Elena',
      durationSec: 3.4,
      offsetSec: 3.7,
      isSyntheticDemo: true,
    },
    manualOffsets: {},
    keyframes: [
      ...elenaVisemes,
      { id: 'de-e1', track: 'expresiones', timeSec: 0, durationSec: 3.4, curve: 'suave', expression: 'preocupacion', label: 'Escucha preocupada' },
      { id: 'de-e2', track: 'expresiones', timeSec: 3.6, durationSec: 2.1, curve: 'suave', expression: 'concentracion', secondaryExpression: 'preocupacion', secondaryWeight: 0.35, label: 'Responde firme' },
      { id: 'de-e3', track: 'expresiones', timeSec: 5.8, durationSec: 1.5, curve: 'suave', expression: 'sonrisa_leve', secondaryExpression: 'alivio', secondaryWeight: 0.35, label: 'Calma' },
      { id: 'de-b1', track: 'parpadeos', timeSec: 1.8, durationSec: 0.16, curve: 'suave', side: 'ambos', label: 'Parpadeo' },
      { id: 'de-b2', track: 'parpadeos', timeSec: 5.2, durationSec: 0.16, curve: 'suave', side: 'ambos', label: 'Parpadeo' },
      { id: 'de-g1', track: 'gestos', timeSec: 1.4, durationSec: 1.6, curve: 'suave', gesture: 'fruncir_ceno', intensity: 0.35, label: 'Atención' },
    ],
  };

  return {
    id: 'demo-conversacion-dos-personajes',
    name: 'Demo 5 · Conversación entre Daniel y Elena',
    description: 'Dos personajes con estados faciales, audios sintéticos y seguimiento de mirada independientes.',
    durationSec: totalDuration,
    actors: [danielConfig, elenaConfig],
  };
}
