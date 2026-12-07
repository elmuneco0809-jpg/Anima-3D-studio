/**
 * VOICE ENGINE 2.0 — Identidades vocales (personalidad) y actuación emocional multiparámetro.
 *
 * Una emoción NO es un cambio global de tono/velocidad: cada perfil actúa a la vez sobre registro,
 * rango tonal, forma y alineación de acentos, contorno final, tempo y su variabilidad, pausas,
 * duración de sílabas tónicas, sonoridad, calidad de voz (Rd), aire, jitter/shimmer, temblor,
 * voz crepitante (creak), precisión articulatoria, esfuerzo (F1), sonrisa (F2/F3), laringe,
 * vacilaciones y respiraciones. La intensidad (sutil / moderada / intensa) interpola desde neutro.
 */

import type { VoiceCharacterProfile, VoiceEmotionId } from '../voiceEngine';

export type ActingIntensityLevel = 'sutil' | 'moderada' | 'intensa';

export const ACTING_INTENSITY_LEVELS: readonly { id: ActingIntensityLevel; label: string; amount: number }[] = [
  { id: 'sutil', label: 'Sutil', amount: 0.35 },
  { id: 'moderada', label: 'Moderada', amount: 0.65 },
  { id: 'intensa', label: 'Intensa', amount: 1.0 },
];

export interface V2Identity {
  key: string;
  f0: number;
  /** Rango tonal conversacional en semitonos. */
  rangeSt: number;
  tempo: number;
  pauseMul: number;
  formantScale: [number, number, number, number, number];
  /** 1 = vocales plenas; <1 relajadas; >1 hiperarticuladas. */
  vowelPrecision: number;
  rd: number;
  aspiration: number;
  jitter: number;
  shimmer: number;
  creak: number;
  nasality: number;
  sibilantHz: number;
  /** Retraso del pico tonal (fracción de la sílabas postónica). */
  peakDelay: number;
  /** Probabilidad de acento tonal prenuclear en palabras de contenido. */
  accentDensity: number;
  /** Tendencia al contorno circunflejo mexicano en declarativas. */
  circumflex: number;
  /** Tendencia a finales ascendentes (uptalk). */
  uptalk: number;
  stressContrastDb: number;
  loudnessDb: number;
  /** Respiraciones audibles en pausas largas (0..1). */
  breathIntake: number;
}

export interface V2Acting {
  registerSt: number;
  rangeMul: number;
  declMul: number;
  rateMul: number;
  rateJitter: number;
  pauseMul: number;
  stressedLen: number;
  unstressedLen: number;
  finalLen: number;
  loudnessDb: number;
  rdMul: number;
  aspiration: number;
  jitterMul: number;
  shimmerMul: number;
  tremorSt: number;
  creak: number;
  precision: number;
  effort: number;
  smile: number;
  larynx: number;
  peakDelayAdd: number;
  accentStrength: number;
  circumflexAdd: number;
  uptalk: number;
  hesitation: number;
  preBreath: number;
  preSigh: number;
  whisper: number;
  laughVoice: number;
  /** Ataque glotal duro en inicios vocálicos (enojo, gritos). */
  hardOnset: number;
  /** Caída de energía al final de la frase (vergüenza, cansancio). */
  fadeOut: number;
}

export const NEUTRAL_ACTING: V2Acting = {
  registerSt: 0,
  rangeMul: 1,
  declMul: 1,
  rateMul: 1,
  rateJitter: 0.04,
  pauseMul: 1,
  stressedLen: 1,
  unstressedLen: 1,
  finalLen: 1,
  loudnessDb: 0,
  rdMul: 1,
  aspiration: 0,
  jitterMul: 1,
  shimmerMul: 1,
  tremorSt: 0,
  creak: 0,
  precision: 0,
  effort: 0,
  smile: 0,
  larynx: 0,
  peakDelayAdd: 0,
  accentStrength: 1,
  circumflexAdd: 0,
  uptalk: 0,
  hesitation: 0,
  preBreath: 0,
  preSigh: 0,
  whisper: 0,
  laughVoice: 0,
  hardOnset: 0,
  fadeOut: 0,
};

type ActingDelta = Partial<V2Acting>;

/** Perfiles de actuación a intensidad máxima (1.0). */
export const ACTING_PROFILES_V2: Record<string, { label: string; delta: ActingDelta }> = {
  neutralidad: { label: 'Neutralidad', delta: {} },
  alegria: {
    label: 'Alegría',
    delta: { registerSt: 2.4, rangeMul: 1.45, rateMul: 1.07, loudnessDb: 2.5, rdMul: 0.9, smile: 0.85, precision: 0.1, accentStrength: 1.18, circumflexAdd: 0.3, stressedLen: 1.05, aspiration: 0.01 },
  },
  tristeza: {
    label: 'Tristeza',
    delta: { registerSt: -2.2, rangeMul: 0.55, declMul: 0.7, rateMul: 0.82, pauseMul: 1.45, finalLen: 1.22, loudnessDb: -4.5, rdMul: 1.45, aspiration: 0.05, creak: 0.25, precision: -0.35, larynx: -0.6, accentStrength: 0.7, jitterMul: 1.3, fadeOut: 0.5 },
  },
  enojo: {
    label: 'Enojo',
    delta: { registerSt: 1.6, rangeMul: 1.3, rateMul: 1.06, stressedLen: 1.1, unstressedLen: 0.9, loudnessDb: 5, rdMul: 0.62, effort: 0.6, precision: 0.45, accentStrength: 1.3, peakDelayAdd: -0.18, jitterMul: 1.2, aspiration: -0.01, hardOnset: 0.8 },
  },
  miedo: {
    label: 'Miedo',
    delta: { registerSt: 3.6, rangeMul: 0.85, rateMul: 1.1, rateJitter: 0.14, pauseMul: 1.2, loudnessDb: -1.5, rdMul: 1.15, aspiration: 0.06, jitterMul: 1.9, shimmerMul: 1.5, tremorSt: 0.4, larynx: 0.6, precision: -0.1, hesitation: 0.25, preBreath: 0.8, uptalk: 0.3 },
  },
  nerviosismo: {
    label: 'Nerviosismo',
    delta: { registerSt: 2, rangeMul: 1.1, rateMul: 1.14, rateJitter: 0.18, pauseMul: 0.85, loudnessDb: -0.5, rdMul: 1.05, aspiration: 0.03, jitterMul: 1.5, tremorSt: 0.16, hesitation: 0.5, preBreath: 0.5, uptalk: 0.45, smile: 0.15 },
  },
  verguenza: {
    label: 'Vergüenza',
    delta: { registerSt: -1.3, rangeMul: 0.6, rateMul: 0.9, rateJitter: 0.1, pauseMul: 1.3, finalLen: 1.15, loudnessDb: -5, rdMul: 1.35, aspiration: 0.06, precision: -0.3, accentStrength: 0.7, hesitation: 0.55, creak: 0.15, smile: 0.2, fadeOut: 0.7 },
  },
  sorpresa: {
    label: 'Sorpresa',
    delta: { registerSt: 4, rangeMul: 1.8, stressedLen: 1.12, loudnessDb: 3, rdMul: 0.95, aspiration: 0.03, preBreath: 0.75, accentStrength: 1.4, smile: 0.2, precision: 0.1, uptalk: 0.25 },
  },
  afecto: {
    label: 'Afecto',
    delta: { registerSt: 0.6, rangeMul: 1.15, rateMul: 0.9, stressedLen: 1.12, loudnessDb: -2.5, rdMul: 1.3, aspiration: 0.04, smile: 0.6, precision: -0.05, circumflexAdd: 0.4, finalLen: 1.1 },
  },
  sarcasmo: {
    label: 'Sarcasmo',
    delta: { registerSt: -0.8, rangeMul: 1.5, rateMul: 0.88, stressedLen: 1.3, loudnessDb: 0.5, rdMul: 0.95, peakDelayAdd: 0.25, accentStrength: 1.25, circumflexAdd: 0.6, creak: 0.2, precision: 0.15, smile: 0.25 },
  },
  humor: {
    label: 'Humor',
    delta: { registerSt: 1.5, rangeMul: 1.35, rateMul: 1.04, rateJitter: 0.08, loudnessDb: 1.5, rdMul: 0.95, smile: 0.7, aspiration: 0.02, circumflexAdd: 0.35, laughVoice: 0.5 },
  },
  cansancio: {
    label: 'Cansancio',
    delta: { registerSt: -2.6, rangeMul: 0.5, declMul: 0.8, rateMul: 0.78, pauseMul: 1.5, finalLen: 1.25, loudnessDb: -4, rdMul: 1.5, aspiration: 0.06, creak: 0.5, precision: -0.45, accentStrength: 0.6, preSigh: 0.6, fadeOut: 0.5 },
  },
  alivio: {
    label: 'Alivio',
    delta: { registerSt: -0.5, rateMul: 0.9, loudnessDb: -1, rdMul: 1.25, aspiration: 0.05, preSigh: 0.9, finalLen: 1.2, smile: 0.3, circumflexAdd: -0.2 },
  },
  susurros: {
    label: 'Susurros',
    delta: { whisper: 1, rateMul: 0.92, loudnessDb: -11, precision: 0.15, rangeMul: 0.6, aspiration: 0.2 },
  },
  gritos: {
    label: 'Gritos',
    delta: { registerSt: 8, rangeMul: 1.2, rateMul: 0.95, stressedLen: 1.25, finalLen: 1.1, loudnessDb: 7, rdMul: 0.5, effort: 1, precision: 0.3, accentStrength: 1.2, jitterMul: 1.3, aspiration: -0.01, hardOnset: 0.6 },
  },
  // Emociones históricas / cinematográficas (compatibilidad 1.1) interpretadas por Voice 2.0
  calma: { label: 'Calma', delta: { rateMul: 0.95, rangeMul: 0.85, loudnessDb: -1, rdMul: 1.1, pauseMul: 1.1 } },
  serio: { label: 'Serio', delta: { precision: 0.2, rangeMul: 0.9, rdMul: 0.95, circumflexAdd: -0.3, registerSt: -0.5 } },
  provocador: { label: 'Provocador', delta: { registerSt: 1, rangeMul: 1.35, rateMul: 1.03, loudnessDb: 2, peakDelayAdd: 0.15, circumflexAdd: 0.4, smile: 0.3, accentStrength: 1.15 } },
  esfuerzo: { label: 'Esfuerzo', delta: { rdMul: 0.7, effort: 0.5, loudnessDb: 3, aspiration: 0.04, registerSt: 1.5, jitterMul: 1.3 } },
  cansado: { label: 'Cansado', delta: { registerSt: -2.2, rangeMul: 0.55, rateMul: 0.82, pauseMul: 1.4, loudnessDb: -3.5, rdMul: 1.45, aspiration: 0.06, creak: 0.45, precision: -0.4, preSigh: 0.4 } },
  incredulo: { label: 'Incrédulo', delta: { registerSt: 1.5, rangeMul: 1.5, stressedLen: 1.2, peakDelayAdd: 0.2, uptalk: 0.2, circumflexAdd: 0.4 } },
  risa: { label: 'Risa', delta: { registerSt: 2.5, rangeMul: 1.5, rateMul: 1.05, loudnessDb: 2.5, smile: 1, laughVoice: 1, aspiration: 0.03 } },
  confusion: { label: 'Confusión', delta: { registerSt: 1, rangeMul: 1.1, rateMul: 0.9, hesitation: 0.4, uptalk: 0.5, pauseMul: 1.15 } },
  amenaza: { label: 'Amenaza', delta: { registerSt: -2, rateMul: 0.85, loudnessDb: 1, rdMul: 0.8, precision: 0.3, rangeMul: 0.8 } },
};

/** Las 15 emociones de actuación pedidas para Voice Engine 2.0 (orden para la interfaz). */
export const ACTING_EMOTION_IDS_V2: readonly VoiceEmotionId[] = [
  'neutralidad',
  'alegria',
  'tristeza',
  'enojo',
  'miedo',
  'nerviosismo',
  'verguenza',
  'sorpresa',
  'afecto',
  'sarcasmo',
  'humor',
  'cansancio',
  'alivio',
  'susurros',
  'gritos',
];

const MULTIPLICATIVE: readonly (keyof V2Acting)[] = [
  'rangeMul',
  'declMul',
  'rateMul',
  'pauseMul',
  'stressedLen',
  'unstressedLen',
  'finalLen',
  'rdMul',
  'jitterMul',
  'shimmerMul',
  'accentStrength',
];

export function resolveActingAmount(intensity?: number, level?: ActingIntensityLevel | number): number {
  if (typeof level === 'number') return Math.max(0, Math.min(1.15, level));
  if (level) return ACTING_INTENSITY_LEVELS.find((l) => l.id === level)?.amount ?? 0.65;
  const i = typeof intensity === 'number' ? intensity : 1;
  // intensidad histórica 0.5..1.5 (1.0 = moderada)
  return Math.max(0.15, Math.min(1.1, 0.65 + (i - 1) * 1.15));
}

export function resolveActing(emotion: VoiceEmotionId | string, amount: number): V2Acting {
  const prof = ACTING_PROFILES_V2[emotion] ?? ACTING_PROFILES_V2.neutralidad!;
  const out: V2Acting = { ...NEUTRAL_ACTING };
  const a = Math.max(0, Math.min(1.15, amount));
  for (const key of Object.keys(prof.delta) as (keyof V2Acting)[]) {
    const target = prof.delta[key] as number;
    const base = NEUTRAL_ACTING[key];
    if (MULTIPLICATIVE.includes(key)) {
      out[key] = base * Math.pow(target / base, a);
    } else if (key === 'whisper') {
      // el susurro es categórico: sutil = voz muy soplada, moderada/intensa = susurro pleno
      out[key] = a >= 0.5 ? 1 : a * 1.6;
    } else {
      out[key] = base + (target - base) * a;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Identidades (personalidad vocal) — cada personaje con fuente, tracto y estilo propios.
// ---------------------------------------------------------------------------

interface IdentityTemplate extends V2Identity {
  /** Valores de referencia del perfil 1.x de los que deriva (para aplicar ediciones del usuario). */
  ref: { basePitchHz: number; baseSpeed: number; tractScale: number; breathiness: number; rasp: number; expressiveness: number; depth: number; energy: number };
}

const IDENTITY_TEMPLATES: Record<string, IdentityTemplate> = {
  pedro: {
    key: 'pedro',
    f0: 118,
    rangeSt: 4.4,
    tempo: 1.0,
    pauseMul: 1.0,
    formantScale: [1.0, 0.98, 0.97, 0.99, 1.0],
    vowelPrecision: 1.02,
    rd: 0.92,
    aspiration: 0.025,
    jitter: 0.006,
    shimmer: 0.035,
    creak: 0.3,
    nasality: 0.02,
    sibilantHz: 5600,
    peakDelay: 0.4,
    accentDensity: 0.85,
    circumflex: 0.3,
    uptalk: 0.0,
    stressContrastDb: 2.0,
    loudnessDb: 0,
    breathIntake: 0.6,
    ref: { basePitchHz: 118, baseSpeed: 0.98, tractScale: 0.97, breathiness: 0.06, rasp: 0.04, expressiveness: 4.2, depth: 0.44, energy: 1.02 },
  },
  'elena-adult-f': {
    key: 'elena',
    f0: 214,
    rangeSt: 5.2,
    tempo: 1.0,
    pauseMul: 0.95,
    formantScale: [1.17, 1.15, 1.13, 1.1, 1.08],
    vowelPrecision: 1.05,
    rd: 1.12,
    aspiration: 0.04,
    jitter: 0.005,
    shimmer: 0.03,
    creak: 0.12,
    nasality: 0.0,
    sibilantHz: 6900,
    peakDelay: 0.5,
    accentDensity: 0.9,
    circumflex: 0.5,
    uptalk: 0.05,
    stressContrastDb: 2.3,
    loudnessDb: 0,
    breathIntake: 0.7,
    ref: { basePitchHz: 216, baseSpeed: 0.99, tractScale: 1.19, breathiness: 0.09, rasp: 0.02, expressiveness: 5.0, depth: 0.28, energy: 1.0 },
  },
  daniel: {
    key: 'daniel',
    f0: 130,
    rangeSt: 4.8,
    tempo: 1.06,
    pauseMul: 0.9,
    formantScale: [1.03, 1.08, 1.06, 1.04, 1.03],
    vowelPrecision: 0.96,
    rd: 0.98,
    aspiration: 0.03,
    jitter: 0.006,
    shimmer: 0.035,
    creak: 0.1,
    nasality: 0.07,
    sibilantHz: 5900,
    peakDelay: 0.45,
    accentDensity: 0.8,
    circumflex: 0.45,
    uptalk: 0.25,
    stressContrastDb: 2.2,
    loudnessDb: 0.5,
    breathIntake: 0.5,
    ref: { basePitchHz: 130, baseSpeed: 1.01, tractScale: 1.01, breathiness: 0.06, rasp: 0.04, expressiveness: 4.6, depth: 0.36, energy: 1.03 },
  },
  mateo: {
    key: 'mateo',
    f0: 100,
    rangeSt: 3.3,
    tempo: 0.92,
    pauseMul: 1.25,
    formantScale: [0.92, 0.93, 0.92, 0.94, 0.95],
    vowelPrecision: 0.98,
    rd: 0.88,
    aspiration: 0.03,
    jitter: 0.009,
    shimmer: 0.045,
    creak: 0.55,
    nasality: 0.03,
    sibilantHz: 5200,
    peakDelay: 0.35,
    accentDensity: 0.7,
    circumflex: 0.15,
    uptalk: 0.0,
    stressContrastDb: 1.6,
    loudnessDb: -0.5,
    breathIntake: 0.7,
    ref: { basePitchHz: 102, baseSpeed: 0.94, tractScale: 0.92, breathiness: 0.07, rasp: 0.09, expressiveness: 3.6, depth: 0.56, energy: 0.98 },
  },
  bruno: {
    key: 'bruno',
    f0: 142,
    rangeSt: 5.8,
    tempo: 1.1,
    pauseMul: 0.85,
    formantScale: [1.06, 1.02, 1.03, 1.01, 1.0],
    vowelPrecision: 1.0,
    rd: 0.8,
    aspiration: 0.02,
    jitter: 0.007,
    shimmer: 0.035,
    creak: 0.15,
    nasality: 0.04,
    sibilantHz: 6000,
    peakDelay: 0.42,
    accentDensity: 0.95,
    circumflex: 0.45,
    uptalk: 0.1,
    stressContrastDb: 2.8,
    loudnessDb: 1,
    breathIntake: 0.4,
    ref: { basePitchHz: 142, baseSpeed: 1.06, tractScale: 1.05, breathiness: 0.05, rasp: 0.07, expressiveness: 5.4, depth: 0.3, energy: 1.0 },
  },
  narrador_doc: {
    key: 'narrador_doc',
    f0: 108,
    rangeSt: 4.0,
    tempo: 0.95,
    pauseMul: 1.15,
    formantScale: [0.97, 0.98, 0.98, 0.98, 0.98],
    vowelPrecision: 1.08,
    rd: 0.92,
    aspiration: 0.025,
    jitter: 0.005,
    shimmer: 0.03,
    creak: 0.25,
    nasality: 0.02,
    sibilantHz: 5500,
    peakDelay: 0.4,
    accentDensity: 0.85,
    circumflex: 0.2,
    uptalk: 0,
    stressContrastDb: 2.0,
    loudnessDb: 0,
    breathIntake: 0.6,
    ref: { basePitchHz: 108, baseSpeed: 0.9, tractScale: 0.95, breathiness: 0.06, rasp: 0.04, expressiveness: 3.8, depth: 0.4, energy: 1.0 },
  },
  narradora_cine: {
    key: 'narradora_cine',
    f0: 198,
    rangeSt: 4.6,
    tempo: 0.95,
    pauseMul: 1.1,
    formantScale: [1.14, 1.13, 1.11, 1.08, 1.06],
    vowelPrecision: 1.08,
    rd: 1.1,
    aspiration: 0.04,
    jitter: 0.005,
    shimmer: 0.03,
    creak: 0.1,
    nasality: 0,
    sibilantHz: 6700,
    peakDelay: 0.45,
    accentDensity: 0.85,
    circumflex: 0.3,
    uptalk: 0,
    stressContrastDb: 2.0,
    loudnessDb: 0,
    breathIntake: 0.6,
    ref: { basePitchHz: 198, baseSpeed: 0.92, tractScale: 1.15, breathiness: 0.09, rasp: 0.02, expressiveness: 4.4, depth: 0.3, energy: 1.0 },
  },
};

function genericTemplate(profile: VoiceCharacterProfile): IdentityTemplate {
  const female = profile.basePitchHz >= 165;
  const t = profile.tractScale;
  return {
    key: `generic_${profile.id}`,
    f0: profile.basePitchHz,
    rangeSt: profile.expressiveness,
    tempo: 1,
    pauseMul: 1,
    formantScale: [Math.pow(t, 1.05), t, Math.pow(t, 0.95), Math.pow(t, 0.9), Math.pow(t, 0.88)],
    vowelPrecision: 1,
    rd: female ? 1.1 : 0.92,
    aspiration: 0.03,
    jitter: 0.006,
    shimmer: 0.035,
    creak: female ? 0.1 : 0.25,
    nasality: 0.02,
    sibilantHz: female ? 6800 : 5600,
    peakDelay: 0.42,
    accentDensity: 0.85,
    circumflex: 0.3,
    uptalk: 0.05,
    stressContrastDb: 2,
    loudnessDb: 0,
    breathIntake: 0.5,
    ref: {
      basePitchHz: profile.basePitchHz,
      baseSpeed: profile.baseSpeed,
      tractScale: profile.tractScale,
      breathiness: profile.breathiness,
      rasp: profile.rasp,
      expressiveness: profile.expressiveness,
      depth: profile.depthBias ?? 0.3,
      energy: profile.energyBias ?? 1,
    },
  };
}

export function hasDedicatedIdentityV2(characterId: string): boolean {
  return Boolean(IDENTITY_TEMPLATES[characterId]);
}

/**
 * Construye la identidad 2.0 a partir de la plantilla del personaje y de los valores (posiblemente
 * editados por el usuario en Voice Studio) del perfil/identidad persistente.
 */
export function resolveIdentityV2(profile: VoiceCharacterProfile): V2Identity {
  const tpl = IDENTITY_TEMPLATES[profile.characterId] ?? genericTemplate(profile);
  const r = tpl.ref;
  const tractRatio = profile.tractScale / r.tractScale;
  const depth = profile.depthBias ?? r.depth;
  const energy = profile.energyBias ?? r.energy;
  const depthShift = 1 - (depth - r.depth) * 0.06;
  return {
    ...tpl,
    f0: profile.basePitchHz,
    rangeSt: tpl.rangeSt * (profile.expressiveness / r.expressiveness),
    tempo: tpl.tempo * (profile.baseSpeed / r.baseSpeed),
    formantScale: tpl.formantScale.map((k, i) => k * Math.pow(tractRatio, i === 0 ? 1.05 : 1) * (i < 2 ? depthShift : 1)) as V2Identity['formantScale'],
    aspiration: Math.max(0, tpl.aspiration + (profile.breathiness - r.breathiness) * 0.6),
    rd: Math.max(0.5, Math.min(2.4, tpl.rd + (profile.breathiness - r.breathiness) * 2.2 - (energy - r.energy) * 0.8)),
    jitter: Math.max(0.002, tpl.jitter + (profile.rasp - r.rasp) * 0.04),
    shimmer: Math.max(0.01, tpl.shimmer + (profile.rasp - r.rasp) * 0.15),
    creak: Math.max(0, Math.min(1, tpl.creak + (profile.rasp - r.rasp) * 2.5 + (depth - r.depth) * 0.5)),
    loudnessDb: tpl.loudnessDb + 20 * Math.log10(Math.max(0.5, energy) / r.energy),
  };
}
