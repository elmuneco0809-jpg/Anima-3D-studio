/**
 * VOICE ENGINE 1.1 — Pedro Unified Studio
 *
 * Motor de voz permanente, modular y reutilizable con:
 * 1. Conversor Grafema-a-Fonema (G2P) completo para Español Latinoamericano (ES-MX / ES-LA):
 *    preserva vocales, diptongos/hiatos, oclusivas (p/t/k/b/d/g con espirantización intervocálica),
 *    nasales (m/n/ñ), fricativas calibradas (f/s/x), vibrante simple (ɾ) y múltiple (r),
 *    africada (tʃ), lateral (l), palatal (ʝ), acento léxico y entonación por cláusula.
 * 2. Sintetizador Klatt en Cascada de 4 Formantes (`formant_es_mx` — Voice Engine 1.1):
 *    tracto vocal en cascada (F1→F2→F3→F4) con filtro de radiación labial, transiciones de
 *    locus consonántico y balance espectral que evita sibilantes dominantes. Exportable 24 kHz WAV.
 * 3. Motor legado `formant_es_mx_v1` conservado intacto para reproducción histórica de
 *    Producción 01 — Original y comparación directa A/B en el Laboratorio de Pronunciación.
 * 4. Previsualización opcional Web Speech API (`web_speech_preview`) e importación de audio real
 *    (`imported_audio`).
 */

import type { HumanVisemeId } from '../humanStudio/humanTypes';
import { synthesizeHumanVoiceV2 } from './voiceEngine2';
import type { ActingIntensityLevel } from './voiceEngine2/performance';

export type VoiceEngineProviderId =
  | 'formant_es_mx_v2'
  | 'formant_es_mx'
  | 'formant_es_mx_v1'
  | 'web_speech_preview'
  | 'imported_audio';

export type VoiceSystemMode = 'human' | 'creature';

export type VoiceEmotionId =
  // Legacy / Cinema emotions (preserved 100% for existing productions)
  | 'calma'
  | 'serio'
  | 'provocador'
  | 'esfuerzo'
  | 'cansado'
  | 'incredulo'
  | 'humor'
  | 'alivio'
  | 'risa'
  // Human Performance V1.0 emotions (9 canonical)
  | 'neutralidad'
  | 'alegria'
  | 'tristeza'
  | 'miedo'
  | 'enojo'
  | 'confusion'
  | 'nerviosismo'
  | 'susurros'
  | 'gritos'
  // Voice Engine 2.0 — actuación humana ampliada
  | 'verguenza'
  | 'sorpresa'
  | 'afecto'
  | 'sarcasmo'
  | 'cansancio'
  // Creature Performance V1.0 intentions (7 canonical)
  | 'amenaza'
  | 'curiosidad'
  | 'imitacion_humana'
  | 'confusion_criatura'
  | 'calma_inquietante'
  | 'agresividad'
  | 'distorsion_progresiva';

export type VoiceCategoryId =
  | 'humanas'
  | 'narradores'
  | 'criaturas'
  | 'entidades_sobrenaturales'
  | 'extraterrestres'
  | 'robots'
  | 'objetos_conscientes'
  | 'voces_experimentales';

export const VOICE_CATEGORIES: readonly {
  id: VoiceCategoryId;
  label: string;
  description: string;
}[] = [
  { id: 'humanas', label: 'Humanas', description: 'Personajes humanos de Human Studio y protagonistas cinematográficos.' },
  { id: 'narradores', label: 'Narradores', description: 'Voces con dicción limpia para documentales, relatos y presentaciones.' },
  { id: 'criaturas', label: 'Criaturas', description: 'Imitadores, parásitos, bestias y fauna fantástica.' },
  { id: 'entidades_sobrenaturales', label: 'Entidades sobrenaturales', description: 'ENTIDAD-01 (voz original inquietante), ENTIDAD-02 y presencias.' },
  { id: 'extraterrestres', label: 'Extraterrestres', description: 'TRANSMISIÓN-09 y voces alienígenas con modulación armónica.' },
  { id: 'robots', label: 'Robots', description: 'MÁQUINA, unidades sintéticas y consolas IA.' },
  { id: 'objetos_conscientes', label: 'Objetos conscientes', description: 'ELECTRODOMÉSTICO y objetos cotidianos parlantes.' },
  { id: 'voces_experimentales', label: 'Voces experimentales', description: 'ECHO multicapa, texturas fractales y diseño sonoro abstracto.' },
];

export interface VocalEffectsConfig {
  /** Ambient room / hall reverb wet mix (0..0.85) */
  reverbWet: number;
  /** Echo / delay wet mix (0..0.75) */
  echoWet: number;
  /** Echo delay in milliseconds (80..450) */
  echoDelayMs: number;
  /** Harmonic overdrive / saturation (0..1) */
  distortion: number;
  /** Ring-modulator robotic effect (0..1) */
  roboticMod: number;
  /** Dark sub-layer / detuned eerie chorus for entities & creatures (0..1) */
  darkChorus: number;
  /** Pitch / amplitude tremolo modulation depth (0..1) */
  pitchModDepth: number;
  /** Radio / telephone bandpass character */
  radioFilter: boolean;
  /** Sub-octave vocal depth / chest weight (0..1) */
  depth?: number;
  /** Cavity / hollow metallic resonance (0..1) */
  resonance?: number;
  /** Turbulent whisper air blend (0..1) */
  whisperMix?: number;
  /** Multi-voice detuned layering / superposition (0..1) */
  voiceLayers?: number;
  /** Radio static, crackle & signal dropout interference (0..1) */
  interference?: number;
  /** Organic / eerie breath layers around phrases (0..1) */
  breathLayers?: number;
  /** Progressive distortion ramp across the utterance (0..1) */
  progressiveDistortion?: number;
}

export const DEFAULT_VOCAL_EFFECTS: VocalEffectsConfig = {
  reverbWet: 0,
  echoWet: 0,
  echoDelayMs: 185,
  distortion: 0,
  roboticMod: 0,
  darkChorus: 0,
  pitchModDepth: 0,
  radioFilter: false,
  depth: 0,
  resonance: 0,
  whisperMix: 0,
  voiceLayers: 0,
  interference: 0,
  breathLayers: 0,
  progressiveDistortion: 0,
};

export interface VoiceCharacterProfile {
  id: string;
  characterId: string;
  name: string;
  category?: VoiceCategoryId;
  /** Dual engine classification: Human Voice Engine vs Creature Voice Engine */
  voiceSystem?: VoiceSystemMode;
  /** Short badge code for Creature Voice Engine presets (e.g., ENTIDAD-01, IMITADOR) */
  creaturePresetCode?: string;
  /** When true, blends the authentic preserved original v1.0 eerie Mateo voice core */
  preserveOriginalEerieCore?: boolean;
  locale: 'es-MX';
  description: string;
  /** Fundamental pitch in Hz (e.g., Mateo ~102 Hz deeper/calm, Bruno ~140 Hz sharper/energetic) */
  basePitchHz: number;
  /** Formant tract scale (<1 larger/deeper male tract, >1 brighter/female tract) */
  tractScale: number;
  /** Default speaking rate multiplier (0.7..1.4) */
  baseSpeed: number;
  /** Breathiness / air texture (0..0.45) */
  breathiness: number;
  /** Vocal rasp / grit (0..0.35) */
  rasp: number;
  /** Prosodic pitch range in semitones */
  expressiveness: number;
  /** Vocal depth / warmth bias (0..1) for permanent Human Vocal Identities */
  depthBias?: number;
  /** Vocal energy / projection bias (0.6..1.35) for permanent Human Vocal Identities */
  energyBias?: number;
  defaultEmotion: VoiceEmotionId;
  defaultEffects?: Partial<VocalEffectsConfig>;
  builtIn?: boolean;
}

export interface VoiceVisemeCue {
  startSec: number;
  endSec: number;
  viseme: HumanVisemeId;
  strength: number;
  syllable: string;
}

export type SpanishPhonemeClass =
  | 'vowel'
  | 'glide'
  | 'plosive_voiceless'
  | 'plosive_voiced'
  | 'approximant'
  | 'nasal'
  | 'fricative'
  | 'affricate'
  | 'lateral'
  | 'tap'
  | 'trill'
  | 'pause';

export type SpanishPhonemeSymbol =
  | 'a'
  | 'e'
  | 'i'
  | 'o'
  | 'u'
  | 'j'
  | 'w'
  | 'p'
  | 't'
  | 'k'
  | 'b'
  | 'd'
  | 'g'
  | 'β'
  | 'ð'
  | 'ɣ'
  | 'm'
  | 'n'
  | 'ɲ'
  | 'f'
  | 's'
  | 'x'
  | 'tʃ'
  | 'l'
  | 'ɾ'
  | 'r'
  | 'ʝ'
  | '_';

export interface SpanishPhonemeToken {
  symbol: SpanishPhonemeSymbol;
  grapheme: string;
  phonemeClass: SpanishPhonemeClass;
  stressed: boolean;
  wordIndex: number;
  clauseType: 'statement' | 'question' | 'exclamation';
  pauseSec: number;
  viseme: HumanVisemeId;
}

export interface VoiceGenerationRequest {
  id: string;
  characterId: string;
  profileId: string;
  text: string;
  engine: VoiceEngineProviderId;
  emotion: VoiceEmotionId;
  speed: number; // 0.65..1.45
  pitchShiftSemitones: number; // -12..+12
  volume: number; // 0..1.5
  /** Optional acting intensity multiplier (0.5..1.5) */
  intensity?: number;
  /** Voice Engine 2.0: nivel de actuación explícito (sutil / moderada / intensa o 0..1). */
  emotionIntensity?: ActingIntensityLevel | number;
  /** Optional expressiveness override in semitones (0..10) */
  expressivenessOverride?: number;
  /** Optional pause duration multiplier (0.5..2.0) */
  pauseScale?: number;
  /** Optional vocal DSP effects chain (reverb, echo, distortion, robot, dark chorus, pitch mod, radio) */
  effects?: Partial<VocalEffectsConfig>;
  preBreathSec?: number; // subtle inhale/sigh before line
  reactionEffect?: 'none' | 'suspiro' | 'quejido' | 'risa_corta' | 'jadeo';
}

export interface GeneratedVoiceAsset {
  requestId: string;
  characterId: string;
  profileId: string;
  text: string;
  engine: VoiceEngineProviderId;
  sampleRate: number;
  durationSec: number;
  /** Mono PCM samples (-1..1) ready for Audio Mixer and WAV export. Null only for web_speech_preview. */
  pcm: Float32Array | null;
  visemeCues: VoiceVisemeCue[];
  /** Extracted Spanish-LA phoneme sequence (populated by Voice Engine 1.1) */
  phonemes?: SpanishPhonemeToken[];
  lipSyncMethod: 'phoneme_alignment' | 'syllable_alignment' | 'audio_amplitude_approx' | 'estimated_text';
  exportableToVideo: boolean;
  honestNotice: string;
  createdAt: string;
}

export interface SavedVoiceClipRecord {
  id: string;
  name: string;
  characterId: string;
  profileId: string;
  text: string;
  engine: VoiceEngineProviderId;
  emotion: VoiceEmotionId;
  speed: number;
  pitchShiftSemitones: number;
  volume: number;
  reactionEffect: NonNullable<VoiceGenerationRequest['reactionEffect']>;
  durationSec: number;
  createdAt: string;
}

export type PronunciationLabCategoryId =
  | 'vocales'
  | 'consonantes'
  | 'silabas'
  | 'palabras'
  | 'oraciones'
  | 'dialogos';

export interface PronunciationLabItem {
  id: string;
  category: PronunciationLabCategoryId;
  label: string;
  text: string;
  profileId: string;
  emotion: VoiceEmotionId;
  notes: string;
}

export const PRONUNCIATION_LAB_CATEGORIES: readonly {
  id: PronunciationLabCategoryId;
  label: string;
}[] = [
  { id: 'vocales', label: 'Vocales' },
  { id: 'consonantes', label: 'Consonantes' },
  { id: 'silabas', label: 'Sílabas' },
  { id: 'palabras', label: 'Palabras' },
  { id: 'oraciones', label: 'Oraciones' },
  { id: 'dialogos', label: 'Diálogos' },
];

export const PRONUNCIATION_LAB_PRESETS: readonly PronunciationLabItem[] = [
  // Vocales y diptongos
  {
    id: 'lab-voc-1',
    category: 'vocales',
    label: 'Cinco vocales puras',
    text: 'a, e, i, o, u.',
    profileId: 'voice-pedro',
    emotion: 'serio',
    notes: 'Verifica separación clara de formantes F1/F2 en vocales del español.',
  },
  {
    id: 'lab-voc-2',
    category: 'vocales',
    label: 'Diptongos e hiatos',
    text: 'Aire, fuego, ciudad, día, todavía.',
    profileId: 'voice-elena',
    emotion: 'calma',
    notes: 'Prueba transiciones continuas de diptongo frente a hiato acentuado.',
  },
  // Consonantes
  {
    id: 'lab-con-1',
    category: 'consonantes',
    label: 'Oclusivas y nasales',
    text: 'pa, ta, ka, ba, da, ga, ma, na, ña.',
    profileId: 'voice-mateo',
    emotion: 'serio',
    notes: 'Contraste de punto de articulación, sonoridad y murmullo nasal.',
  },
  {
    id: 'lab-con-2',
    category: 'consonantes',
    label: 'Fricativas, vibrante y africada',
    text: 'sa, fa, ja, cha, la, ra, rra, ya.',
    profileId: 'voice-bruno',
    emotion: 'calma',
    notes: 'Sibilantes equilibradas sin silbido excesivo, vibración de r/rr y ch.',
  },
  // Sílabas
  {
    id: 'lab-sil-1',
    category: 'silabas',
    label: 'Series silábicas abiertas',
    text: 'ma, me, mi, mo, mu. ta, te, ti, to, tu.',
    profileId: 'voice-pedro',
    emotion: 'serio',
    notes: 'Estabilidad vocálica y coarticulación entre consonante y vocal.',
  },
  {
    id: 'lab-sil-2',
    category: 'silabas',
    label: 'Grupos consonánticos',
    text: 'bra, bre, bri, bro, bru. cha, che, chi, cho, chu.',
    profileId: 'voice-daniel',
    emotion: 'humor',
    notes: 'Grupos trabados con vibrante simple y africada palatal.',
  },
  // Palabras
  {
    id: 'lab-pal-1',
    category: 'palabras',
    label: 'Palabras clave del español',
    text: 'Perro, calle, mañana, tacos, almacén, tiempo.',
    profileId: 'voice-mateo',
    emotion: 'serio',
    notes: 'Acentuación léxica, rr vibrante, ll palatal, ñ nasal y diptongo ie.',
  },
  {
    id: 'lab-pal-2',
    category: 'palabras',
    label: 'Pares mínimos',
    text: 'Pero, perro. Caro, carro. Mano, maño. Peso, beso.',
    profileId: 'voice-elena',
    emotion: 'calma',
    notes: 'Diferenciación entre ɾ/r, n/ñ y p/b.',
  },
  // Oraciones obligatorias de verificación
  {
    id: 'lab-ora-1',
    category: 'oraciones',
    label: 'Saludo interrogativo',
    text: 'Hola, ¿cómo estás?',
    profileId: 'voice-daniel',
    emotion: 'humor',
    notes: 'H muda, pausa de coma y elevación tonal interrogativa al final.',
  },
  {
    id: 'lab-ora-2',
    category: 'oraciones',
    label: 'Vibrante múltiple y ll',
    text: 'El perro corre por la calle',
    profileId: 'voice-pedro',
    emotion: 'serio',
    notes: 'Prueba rr en perro/corre, vibrante simple en por y ll en calle.',
  },
  {
    id: 'lab-ora-3',
    category: 'oraciones',
    label: 'Nasal palatal y fluidez',
    text: 'Mañana vamos a comer',
    profileId: 'voice-elena',
    emotion: 'alivio',
    notes: 'Prueba ñ en mañana, v bilabial en vamos y cadencia natural.',
  },
  {
    id: 'lab-ora-4',
    category: 'oraciones',
    label: 'Línea de Mateo (El último golpe)',
    text: 'Todavía estás a tiempo de irte',
    profileId: 'voice-mateo',
    emotion: 'calma',
    notes: 'Hiato í-a, s final balanceada y tono grave calmado de Mateo.',
  },
  {
    id: 'lab-ora-5',
    category: 'oraciones',
    label: 'Línea de Bruno (Tacos)',
    text: '¿Y si mejor vamos por unos tacos?',
    profileId: 'voice-bruno',
    emotion: 'humor',
    notes: 'Entonación interrogativa cómica, fricativa j en mejor y cierre claro.',
  },
  // Diálogos
  {
    id: 'lab-dia-1',
    category: 'dialogos',
    label: 'Mateo — Cierre seco',
    text: 'Bueno… luego no digas que no te avisé.',
    profileId: 'voice-mateo',
    emotion: 'calma',
    notes: 'Pausa dramática en puntos suspensivos y timbre grave característico.',
  },
  {
    id: 'lab-dia-2',
    category: 'dialogos',
    label: 'Bruno — Desafío enérgico',
    text: '¿Después de todo lo que pasó? Ni madres.',
    profileId: 'voice-bruno',
    emotion: 'provocador',
    notes: 'Dos cláusulas: pregunta ascendente seguida de respuesta seca descendente.',
  },
];

export const VOICE_ENGINE_CAPABILITIES: Record<
  VoiceEngineProviderId,
  {
    label: string;
    shortLabel: string;
    supportsPitch: boolean;
    supportsSpeed: boolean;
    supportsEmotion: boolean;
    supportsWavExport: boolean;
    supportsVideoMux: boolean;
    description: string;
  }
> = {
  formant_es_mx_v2: {
    label: 'Voice Engine 2.0 Human Voice Evolution (ES-MX, actuación)',
    shortLabel: 'Voice 2.0 Humana (Recomendado)',
    supportsPitch: true,
    supportsSpeed: true,
    supportsEmotion: true,
    supportsWavExport: true,
    supportsVideoMux: true,
    description:
      'Fuente glotal LF, coarticulación continua, prosodia ES-MX por frases (acentos, circunflejo, preguntas), 15 emociones con intensidad sutil/moderada/intensa e identidades vocales propias. Local, 24 kHz WAV. Criaturas y robots conservan su motor 1.1.',
  },
  formant_es_mx: {
    label: 'Voice Engine 1.1 ES-LA (Cascada Fonémica WAV/Video)',
    shortLabel: 'Voice 1.1 ES-LA (Actual)',
    supportsPitch: true,
    supportsSpeed: true,
    supportsEmotion: true,
    supportsWavExport: true,
    supportsVideoMux: true,
    description:
      'G2P español latinoamericano + tracto vocal Klatt en cascada (4 formantes), transiciones consonánticas y sibilantes balanceadas. 24 kHz WAV exportable al video.',
  },
  formant_es_mx_v1: {
    label: 'Voice Engine 1.0 Original (Legado / Comparación A/B)',
    shortLabel: 'Voice 1.0 Original (Legado)',
    supportsPitch: true,
    supportsSpeed: true,
    supportsEmotion: true,
    supportsWavExport: true,
    supportsVideoMux: true,
    description:
      'Motor silábico original de Producción 01 conservado intacto para reproducir la versión histórica y comparar mejoras frente a Voice Engine 1.1.',
  },
  web_speech_preview: {
    label: 'Voz del Navegador (Web Speech — Solo Vista Previa)',
    shortLabel: 'Voz del Navegador (Solo Preview)',
    supportsPitch: true,
    supportsSpeed: true,
    supportsEmotion: false,
    supportsWavExport: false,
    supportsVideoMux: false,
    description:
      'Usa las voces del sistema operativo (speechSynthesis) para escuchar una referencia natural en vivo. Limitación del navegador: no permite capturar audio para WAV ni video.',
  },
  imported_audio: {
    label: 'Audio Real Importado (WAV / MP3 / M4A)',
    shortLabel: 'Audio Real Importado',
    supportsPitch: false,
    supportsSpeed: true,
    supportsEmotion: false,
    supportsWavExport: true,
    supportsVideoMux: true,
    description:
      'Usa una grabación real de actor de voz subida por el usuario. Genera lip-sync automático por envolvente de amplitud y se mezcla en el audio maestro y video.',
  },
};

export interface VoiceEmotionMeta {
  id: VoiceEmotionId;
  label: string;
  domain: 'human' | 'creature' | 'legacy' | 'acting';
  pitchBiasHz: number;
  speedMul: number;
  energyMul: number;
  breathBonus: number;
  jitterBonus?: number;
  whisperFactor?: number;
  shoutFactor?: number;
  uncannyDrift?: number;
  progressiveDistortion?: number;
  contourStyle: 'flat' | 'rise' | 'drop' | 'strain' | 'laugh' | 'tremor' | 'uncanny' | 'whisper' | 'shout';
}

export const VOICE_EMOTIONS: readonly VoiceEmotionMeta[] = [
  // Legacy / Cinema emotions (preserved for backward compatibility)
  { id: 'calma', label: 'Calma / seca', domain: 'legacy', pitchBiasHz: -4, speedMul: 0.94, energyMul: 0.92, breathBonus: 0.03, contourStyle: 'flat' },
  { id: 'serio', label: 'Serio / firme', domain: 'legacy', pitchBiasHz: -5, speedMul: 0.96, energyMul: 1.0, breathBonus: 0.02, contourStyle: 'drop' },
  { id: 'provocador', label: 'Provocador / retador', domain: 'legacy', pitchBiasHz: 8, speedMul: 1.05, energyMul: 1.1, breathBonus: 0.03, contourStyle: 'rise' },
  { id: 'esfuerzo', label: 'Esfuerzo / tensión', domain: 'legacy', pitchBiasHz: 9, speedMul: 1.02, energyMul: 1.16, breathBonus: 0.1, contourStyle: 'strain' },
  { id: 'cansado', label: 'Cansado / jadeante', domain: 'legacy', pitchBiasHz: -9, speedMul: 0.85, energyMul: 0.88, breathBonus: 0.16, contourStyle: 'drop' },
  { id: 'incredulo', label: 'Incrédulo / sarcástico', domain: 'legacy', pitchBiasHz: 5, speedMul: 0.93, energyMul: 0.98, breathBonus: 0.04, contourStyle: 'rise' },
  { id: 'humor', label: 'Humor seco / cómplice', domain: 'legacy', pitchBiasHz: 3, speedMul: 0.98, energyMul: 1.02, breathBonus: 0.04, contourStyle: 'flat' },
  { id: 'alivio', label: 'Alivio / relajado', domain: 'legacy', pitchBiasHz: -2, speedMul: 0.92, energyMul: 0.94, breathBonus: 0.07, contourStyle: 'drop' },
  { id: 'risa', label: 'Risa / divertido', domain: 'legacy', pitchBiasHz: 12, speedMul: 1.06, energyMul: 1.08, breathBonus: 0.08, contourStyle: 'laugh' },

  // Human Performance V1.0 emotions (9 canonical)
  { id: 'neutralidad', label: 'Neutralidad (natural)', domain: 'human', pitchBiasHz: 0, speedMul: 0.98, energyMul: 0.98, breathBonus: 0.04, jitterBonus: 0.004, contourStyle: 'flat' },
  { id: 'alegria', label: 'Alegría', domain: 'human', pitchBiasHz: 11, speedMul: 1.05, energyMul: 1.08, breathBonus: 0.05, jitterBonus: 0.005, contourStyle: 'rise' },
  { id: 'tristeza', label: 'Tristeza', domain: 'human', pitchBiasHz: -11, speedMul: 0.84, energyMul: 0.82, breathBonus: 0.14, jitterBonus: 0.008, contourStyle: 'drop' },
  { id: 'miedo', label: 'Miedo', domain: 'human', pitchBiasHz: 14, speedMul: 0.92, energyMul: 0.9, breathBonus: 0.2, jitterBonus: 0.016, contourStyle: 'tremor' },
  { id: 'enojo', label: 'Enojo', domain: 'human', pitchBiasHz: 9, speedMul: 1.06, energyMul: 1.2, breathBonus: 0.06, jitterBonus: 0.01, shoutFactor: 0.35, contourStyle: 'strain' },
  { id: 'confusion', label: 'Confusión', domain: 'human', pitchBiasHz: 6, speedMul: 0.9, energyMul: 0.92, breathBonus: 0.08, jitterBonus: 0.007, contourStyle: 'rise' },
  { id: 'nerviosismo', label: 'Nerviosismo', domain: 'human', pitchBiasHz: 10, speedMul: 1.08, energyMul: 0.96, breathBonus: 0.16, jitterBonus: 0.014, contourStyle: 'tremor' },
  { id: 'susurros', label: 'Susurros', domain: 'human', pitchBiasHz: -6, speedMul: 0.84, energyMul: 0.72, breathBonus: 0.35, whisperFactor: 0.82, contourStyle: 'whisper' },
  { id: 'gritos', label: 'Gritos', domain: 'human', pitchBiasHz: 24, speedMul: 1.04, energyMul: 1.32, breathBonus: 0.1, jitterBonus: 0.015, shoutFactor: 0.85, contourStyle: 'shout' },

  // Voice Engine 2.0 — actuación ampliada (valores 1.x aproximados para comparación A/B/C)
  { id: 'verguenza', label: 'Vergüenza', domain: 'acting', pitchBiasHz: -5, speedMul: 0.9, energyMul: 0.8, breathBonus: 0.14, jitterBonus: 0.006, contourStyle: 'drop' },
  { id: 'sorpresa', label: 'Sorpresa', domain: 'acting', pitchBiasHz: 18, speedMul: 1.0, energyMul: 1.1, breathBonus: 0.08, contourStyle: 'rise' },
  { id: 'afecto', label: 'Afecto', domain: 'acting', pitchBiasHz: 2, speedMul: 0.9, energyMul: 0.9, breathBonus: 0.12, contourStyle: 'flat' },
  { id: 'sarcasmo', label: 'Sarcasmo', domain: 'acting', pitchBiasHz: -2, speedMul: 0.88, energyMul: 1.0, breathBonus: 0.04, contourStyle: 'rise' },
  { id: 'cansancio', label: 'Cansancio', domain: 'acting', pitchBiasHz: -10, speedMul: 0.8, energyMul: 0.85, breathBonus: 0.16, contourStyle: 'drop' },

  // Creature Performance V1.0 intentions (7 canonical)
  { id: 'amenaza', label: 'Amenaza', domain: 'creature', pitchBiasHz: -14, speedMul: 0.82, energyMul: 1.15, breathBonus: 0.12, jitterBonus: 0.012, contourStyle: 'drop' },
  { id: 'curiosidad', label: 'Curiosidad (inquietante)', domain: 'creature', pitchBiasHz: 7, speedMul: 0.88, energyMul: 0.96, breathBonus: 0.1, uncannyDrift: 0.25, contourStyle: 'rise' },
  { id: 'imitacion_humana', label: 'Imitación humana', domain: 'creature', pitchBiasHz: 3, speedMul: 0.86, energyMul: 0.98, breathBonus: 0.12, jitterBonus: 0.015, uncannyDrift: 0.55, contourStyle: 'uncanny' },
  { id: 'confusion_criatura', label: 'Confusión (entidad)', domain: 'creature', pitchBiasHz: 4, speedMul: 0.84, energyMul: 0.92, breathBonus: 0.14, uncannyDrift: 0.4, contourStyle: 'uncanny' },
  { id: 'calma_inquietante', label: 'Calma inquietante', domain: 'creature', pitchBiasHz: -7, speedMul: 0.8, energyMul: 0.95, breathBonus: 0.15, uncannyDrift: 0.3, contourStyle: 'flat' },
  { id: 'agresividad', label: 'Agresividad', domain: 'creature', pitchBiasHz: -10, speedMul: 1.04, energyMul: 1.28, breathBonus: 0.14, jitterBonus: 0.022, shoutFactor: 0.55, contourStyle: 'strain' },
  { id: 'distorsion_progresiva', label: 'Distorsión progresiva', domain: 'creature', pitchBiasHz: -6, speedMul: 0.86, energyMul: 1.08, breathBonus: 0.14, jitterBonus: 0.018, uncannyDrift: 0.45, progressiveDistortion: 0.78, contourStyle: 'uncanny' },
];

export const HUMAN_VOICE_EMOTIONS = VOICE_EMOTIONS.filter((e) => e.domain === 'human');
/** Las 15 emociones de actuación de Voice Engine 2.0 (Neutralidad … Gritos), en orden de interfaz. */
export const ACTING_VOICE_EMOTIONS_V2: readonly VoiceEmotionMeta[] = (
  [
    'neutralidad', 'alegria', 'tristeza', 'enojo', 'miedo', 'nerviosismo', 'verguenza', 'sorpresa',
    'afecto', 'sarcasmo', 'humor', 'cansancio', 'alivio', 'susurros', 'gritos',
  ] as const
).map((id) => {
  const meta = VOICE_EMOTIONS.find((e) => e.id === id)!;
  return id === 'humor' ? { ...meta, label: 'Humor' } : id === 'alivio' ? { ...meta, label: 'Alivio' } : meta;
});
export const CREATURE_VOICE_EMOTIONS = VOICE_EMOTIONS.filter((e) => e.domain === 'creature');

export const BUILT_IN_VOICE_PROFILES: readonly VoiceCharacterProfile[] = [
  // 1. Humanas (preservadas intactas en sus 5 primeros índices)
  {
    id: 'voice-mateo',
    characterId: 'mateo',
    name: 'Mateo (Grave calmado / humor seco)',
    category: 'humanas',
    locale: 'es-MX',
    description: 'Voz masculina grave, pausada y controlada con resonancia de pecho y matiz seco.',
    basePitchHz: 102,
    tractScale: 0.92,
    baseSpeed: 0.94,
    breathiness: 0.07,
    rasp: 0.1,
    expressiveness: 3.4,
    defaultEmotion: 'calma',
    builtIn: true,
  },
  {
    id: 'voice-bruno',
    characterId: 'bruno',
    name: 'Bruno (Ágil provocador / enérgico)',
    category: 'humanas',
    locale: 'es-MX',
    description: 'Voz masculina media-brillante, más rápida, incisiva y expresiva.',
    basePitchHz: 142,
    tractScale: 1.05,
    baseSpeed: 1.06,
    breathiness: 0.05,
    rasp: 0.07,
    expressiveness: 5.4,
    defaultEmotion: 'provocador',
    builtIn: true,
  },
  {
    id: 'voice-elena',
    characterId: 'elena-adult-f',
    name: 'Elena (Clara y decidida)',
    category: 'humanas',
    locale: 'es-MX',
    description: 'Voz femenina clara, expresiva y bien articulada de Human Studio.',
    basePitchHz: 214,
    tractScale: 1.19,
    baseSpeed: 1.0,
    breathiness: 0.08,
    rasp: 0.02,
    expressiveness: 4.8,
    defaultEmotion: 'serio',
    builtIn: true,
  },
  {
    id: 'voice-daniel',
    characterId: 'daniel',
    name: 'Daniel (Juvenil cálida)',
    category: 'humanas',
    locale: 'es-MX',
    description: 'Voz masculina juvenil, amigable y ágil de Human Studio.',
    basePitchHz: 128,
    tractScale: 1.01,
    baseSpeed: 1.01,
    breathiness: 0.06,
    rasp: 0.04,
    expressiveness: 4.5,
    defaultEmotion: 'humor',
    builtIn: true,
  },
  {
    id: 'voice-pedro',
    characterId: 'pedro',
    name: 'Pedro (Narrador / protagonista)',
    category: 'humanas',
    locale: 'es-MX',
    description: 'Voz masculina equilibrada con dicción limpia para escenas y narración.',
    basePitchHz: 118,
    tractScale: 0.97,
    baseSpeed: 0.98,
    breathiness: 0.06,
    rasp: 0.05,
    expressiveness: 4.1,
    defaultEmotion: 'serio',
    builtIn: true,
  },
  // 2. Narradores
  {
    id: 'voice-narrador-documental',
    characterId: 'narrador_doc',
    name: 'Narrador Documental (Cálido y sereno)',
    category: 'narradores',
    locale: 'es-MX',
    description: 'Locución pausada y clara orientada a documentales científicos e históricos.',
    basePitchHz: 108,
    tractScale: 0.95,
    baseSpeed: 0.9,
    breathiness: 0.06,
    rasp: 0.04,
    expressiveness: 3.8,
    defaultEmotion: 'calma',
    defaultEffects: { reverbWet: 0.08 },
    builtIn: true,
  },
  {
    id: 'voice-narradora-cine',
    characterId: 'narradora_cine',
    name: 'Narradora Cinematográfica',
    category: 'narradores',
    locale: 'es-MX',
    description: 'Voz femenina serena y articulada para introducciones, ensayos y ciencia.',
    basePitchHz: 198,
    tractScale: 1.15,
    baseSpeed: 0.92,
    breathiness: 0.09,
    rasp: 0.02,
    expressiveness: 4.4,
    defaultEmotion: 'calma',
    defaultEffects: { reverbWet: 0.1 },
    builtIn: true,
  },
  // 3. Criaturas
  {
    id: 'voice-bestia-profunda',
    characterId: 'criatura_bestia',
    name: 'Bestia Profunda (Grave resonante)',
    category: 'criaturas',
    locale: 'es-MX',
    description: 'Tracto vocal masivo con aspereza gutural y capa subarmónica para criaturas grandes.',
    basePitchHz: 72,
    tractScale: 0.78,
    baseSpeed: 0.82,
    breathiness: 0.14,
    rasp: 0.3,
    expressiveness: 3.2,
    defaultEmotion: 'esfuerzo',
    defaultEffects: { darkChorus: 0.55, reverbWet: 0.28, distortion: 0.18 },
    builtIn: true,
  },
  {
    id: 'voice-criatura-bosque',
    characterId: 'criatura_bosque',
    name: 'Criatura Pequeña / Duende',
    category: 'criaturas',
    locale: 'es-MX',
    description: 'Voz aguda, rápida y traviesa para pequeñas criaturas o compañeros fantásticos.',
    basePitchHz: 285,
    tractScale: 1.32,
    baseSpeed: 1.14,
    breathiness: 0.08,
    rasp: 0.12,
    expressiveness: 6.4,
    defaultEmotion: 'humor',
    defaultEffects: { pitchModDepth: 0.18 },
    builtIn: true,
  },
  // 4. Entidades sobrenaturales — Creature Voice Engine V1.0
  // ENTIDAD-01 preserva íntegramente el timbre artificial inquietante original de Mateo (v1.0)
  {
    id: 'voice-entidad-01',
    characterId: 'entidad-01',
    name: 'ENTIDAD-01 (Voz artificial inquietante original)',
    category: 'entidades_sobrenaturales',
    voiceSystem: 'creature',
    creaturePresetCode: 'ENTIDAD-01',
    preserveOriginalEerieCore: true,
    locale: 'es-MX',
    description:
      'Preserva el timbre artificial e inquietante original de Mateo (Voice 1.0) como entidad autónoma con eco espectral y capas sutiles.',
    basePitchHz: 102,
    tractScale: 0.92,
    baseSpeed: 0.86,
    breathiness: 0.16,
    rasp: 0.12,
    expressiveness: 3.4,
    defaultEmotion: 'calma_inquietante',
    defaultEffects: {
      reverbWet: 0.4,
      echoWet: 0.24,
      echoDelayMs: 215,
      darkChorus: 0.48,
      pitchModDepth: 0.18,
      roboticMod: 0.1,
      depth: 0.35,
      resonance: 0.28,
      breathLayers: 0.22,
    },
    builtIn: true,
  },
  {
    id: 'voice-entidad-02',
    characterId: 'entidad-02',
    name: 'ENTIDAD-02 (Presencia sobrenatural profunda)',
    category: 'entidades_sobrenaturales',
    voiceSystem: 'creature',
    creaturePresetCode: 'ENTIDAD-02',
    locale: 'es-MX',
    description: 'Presencia sobrenatural grave de gran profundidad, reverberación de cámara oscura y doble capa subarmónica.',
    basePitchHz: 76,
    tractScale: 0.79,
    baseSpeed: 0.78,
    breathiness: 0.22,
    rasp: 0.2,
    expressiveness: 2.9,
    defaultEmotion: 'amenaza',
    defaultEffects: {
      depth: 0.78,
      resonance: 0.45,
      reverbWet: 0.62,
      echoWet: 0.32,
      echoDelayMs: 290,
      darkChorus: 0.72,
      voiceLayers: 0.42,
      breathLayers: 0.35,
    },
    builtIn: true,
  },
  {
    id: 'voice-imitador',
    characterId: 'criatura_imitador',
    name: 'IMITADOR (Criatura imitando habla humana)',
    category: 'criaturas',
    voiceSystem: 'creature',
    creaturePresetCode: 'IMITADOR',
    locale: 'es-MX',
    description: 'Criatura que intenta reproducir el habla humana con derivas de formantes, cadencia antinatural y susurro oculto.',
    basePitchHz: 152,
    tractScale: 1.07,
    baseSpeed: 0.86,
    breathiness: 0.2,
    rasp: 0.1,
    expressiveness: 4.8,
    defaultEmotion: 'imitacion_humana',
    defaultEffects: {
      reverbWet: 0.32,
      echoWet: 0.18,
      echoDelayMs: 175,
      pitchModDepth: 0.34,
      darkChorus: 0.36,
      whisperMix: 0.24,
      voiceLayers: 0.38,
      breathLayers: 0.3,
    },
    builtIn: true,
  },
  {
    id: 'voice-parasito',
    characterId: 'criatura_parasito',
    name: 'PARÁSITO (Voz débil, irregular y perturbadora)',
    category: 'criaturas',
    voiceSystem: 'creature',
    creaturePresetCode: 'PARÁSITO',
    locale: 'es-MX',
    description: 'Voz frágil, rasposa e inestable con susurros quebrados, respiraciones húmedas y temblor irregular.',
    basePitchHz: 124,
    tractScale: 0.96,
    baseSpeed: 0.84,
    breathiness: 0.38,
    rasp: 0.28,
    expressiveness: 5.2,
    defaultEmotion: 'confusion_criatura',
    defaultEffects: {
      whisperMix: 0.52,
      pitchModDepth: 0.56,
      distortion: 0.24,
      resonance: 0.42,
      reverbWet: 0.28,
      breathLayers: 0.62,
      interference: 0.16,
    },
    builtIn: true,
  },
  {
    id: 'voice-transmision-09',
    characterId: 'alien_transmision_09',
    name: 'TRANSMISIÓN-09 (Comunicación extraterrestre)',
    category: 'extraterrestres',
    voiceSystem: 'creature',
    creaturePresetCode: 'TRANSMISIÓN-09',
    locale: 'es-MX',
    description: 'Señal extraterrestre modulada con filtro de banda espacial, interferencias de radio y armónicos desplazados.',
    basePitchHz: 162,
    tractScale: 1.24,
    baseSpeed: 0.9,
    breathiness: 0.1,
    rasp: 0.06,
    expressiveness: 5.0,
    defaultEmotion: 'curiosidad',
    defaultEffects: {
      radioFilter: true,
      interference: 0.54,
      pitchModDepth: 0.46,
      roboticMod: 0.36,
      resonance: 0.55,
      echoWet: 0.34,
      echoDelayMs: 165,
      reverbWet: 0.38,
    },
    builtIn: true,
  },
  {
    id: 'voice-maquina',
    characterId: 'ia_maquina',
    name: 'MÁQUINA (Inteligencia artificial)',
    category: 'robots',
    voiceSystem: 'creature',
    creaturePresetCode: 'MÁQUINA',
    locale: 'es-MX',
    description: 'Inteligencia artificial clínica y precisa con modulación en anillo, resonancia sintética y cadencia medida.',
    basePitchHz: 134,
    tractScale: 1.01,
    baseSpeed: 0.98,
    breathiness: 0.02,
    rasp: 0.03,
    expressiveness: 1.5,
    defaultEmotion: 'calma_inquietante',
    defaultEffects: {
      roboticMod: 0.62,
      resonance: 0.48,
      radioFilter: true,
      distortion: 0.12,
      reverbWet: 0.16,
    },
    builtIn: true,
  },
  {
    id: 'voice-echo',
    characterId: 'entidad_echo',
    name: 'ECHO (Voz con múltiples capas)',
    category: 'voces_experimentales',
    voiceSystem: 'creature',
    creaturePresetCode: 'ECHO',
    locale: 'es-MX',
    description: 'Superposición coral de múltiples capas vocales desfasadas con eco largo y reverberación envolvente.',
    basePitchHz: 112,
    tractScale: 0.95,
    baseSpeed: 0.85,
    breathiness: 0.18,
    rasp: 0.08,
    expressiveness: 4.4,
    defaultEmotion: 'calma_inquietante',
    defaultEffects: {
      voiceLayers: 0.86,
      echoWet: 0.6,
      echoDelayMs: 240,
      reverbWet: 0.58,
      darkChorus: 0.45,
      pitchModDepth: 0.24,
    },
    builtIn: true,
  },
  {
    id: 'voice-electrodomestico',
    characterId: 'objeto_electrodomestico',
    name: 'ELECTRODOMÉSTICO (Voz artificial humorística)',
    category: 'objetos_conscientes',
    voiceSystem: 'creature',
    creaturePresetCode: 'ELECTRODOMÉSTICO',
    locale: 'es-MX',
    description: 'Voz artificial cómica con caja resonante metálica, zumbido doméstico y expresividad exagerada.',
    basePitchHz: 176,
    tractScale: 1.15,
    baseSpeed: 1.06,
    breathiness: 0.04,
    rasp: 0.08,
    expressiveness: 6.2,
    defaultEmotion: 'humor',
    defaultEffects: {
      radioFilter: true,
      resonance: 0.74,
      roboticMod: 0.34,
      distortion: 0.18,
      pitchModDepth: 0.16,
    },
    builtIn: true,
  },
  {
    id: 'voice-entidad-sombras',
    characterId: 'entidad_sombras',
    name: 'Entidad de Sombras (Susurro Eco)',
    category: 'entidades_sobrenaturales',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Voz etérea y susurrada para escenas de terror psicológico y suspenso.',
    basePitchHz: 86,
    tractScale: 0.84,
    baseSpeed: 0.8,
    breathiness: 0.36,
    rasp: 0.18,
    expressiveness: 2.8,
    defaultEmotion: 'susurros',
    defaultEffects: {
      reverbWet: 0.56,
      echoWet: 0.35,
      echoDelayMs: 260,
      darkChorus: 0.72,
      whisperMix: 0.55,
    },
    builtIn: true,
  },
  // 5. Extraterrestres (legacy preserved)
  {
    id: 'voice-visitante-estelar',
    characterId: 'alien_estelar',
    name: 'Visitante Estelar (Armónico)',
    category: 'extraterrestres',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Tracto desplazado con modulación armónica y eco espacial para encuentros sci-fi.',
    basePitchHz: 158,
    tractScale: 1.26,
    baseSpeed: 0.92,
    breathiness: 0.12,
    rasp: 0.05,
    expressiveness: 5.5,
    defaultEmotion: 'calma',
    defaultEffects: {
      reverbWet: 0.36,
      echoWet: 0.22,
      echoDelayMs: 150,
      pitchModDepth: 0.48,
      roboticMod: 0.28,
    },
    builtIn: true,
  },
  // 6. Robots (legacy preserved)
  {
    id: 'voice-robot-ax7',
    characterId: 'robot_ax7',
    name: 'Unidad Robótica AX-7',
    category: 'robots',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Voz sintética precisa con modulación en anillo y filtro de altavoz metálico.',
    basePitchHz: 132,
    tractScale: 1.02,
    baseSpeed: 1.0,
    breathiness: 0.02,
    rasp: 0.04,
    expressiveness: 1.6,
    defaultEmotion: 'serio',
    defaultEffects: {
      roboticMod: 0.64,
      radioFilter: true,
      distortion: 0.14,
      reverbWet: 0.12,
    },
    builtIn: true,
  },
  {
    id: 'voice-ia-consola',
    characterId: 'ia_consola',
    name: 'Consola IA Estación',
    category: 'robots',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Voz femenina sintética limpia con timbre de cabina espacial o laboratorio.',
    basePitchHz: 204,
    tractScale: 1.16,
    baseSpeed: 0.98,
    breathiness: 0.03,
    rasp: 0.01,
    expressiveness: 2.2,
    defaultEmotion: 'calma',
    defaultEffects: {
      roboticMod: 0.34,
      radioFilter: true,
      reverbWet: 0.18,
    },
    builtIn: true,
  },
  // 7. Objetos conscientes (legacy preserved)
  {
    id: 'voice-objeto-radio',
    characterId: 'objeto_radio',
    name: 'Radio Vintage Consciente',
    category: 'objetos_conscientes',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Timbre cálido filtrado por bocina analógica para objetos cotidianos con personalidad.',
    basePitchHz: 146,
    tractScale: 1.08,
    baseSpeed: 1.03,
    breathiness: 0.06,
    rasp: 0.1,
    expressiveness: 5.2,
    defaultEmotion: 'humor',
    defaultEffects: {
      radioFilter: true,
      distortion: 0.22,
      reverbWet: 0.14,
    },
    builtIn: true,
  },
  {
    id: 'voice-objeto-reloj',
    characterId: 'objeto_reloj',
    name: 'Reloj Antiguo Consciente',
    category: 'objetos_conscientes',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Voz solemne y resonante como caja de madera y bronce para animación estilizada.',
    basePitchHz: 112,
    tractScale: 0.94,
    baseSpeed: 0.9,
    breathiness: 0.08,
    rasp: 0.08,
    expressiveness: 4.2,
    defaultEmotion: 'incredulo',
    defaultEffects: {
      reverbWet: 0.24,
      echoWet: 0.14,
      echoDelayMs: 130,
    },
    builtIn: true,
  },
  // 8. Voces experimentales (legacy preserved)
  {
    id: 'voice-eco-fractal',
    characterId: 'exp_fractal',
    name: 'Eco Fractal Experimental',
    category: 'voces_experimentales',
    voiceSystem: 'creature',
    locale: 'es-MX',
    description: 'Diseño vocal abstracto con eco profundo, modulación espectral y capa oscura.',
    basePitchHz: 124,
    tractScale: 1.12,
    baseSpeed: 0.86,
    breathiness: 0.16,
    rasp: 0.1,
    expressiveness: 6.2,
    defaultEmotion: 'incredulo',
    defaultEffects: {
      reverbWet: 0.62,
      echoWet: 0.52,
      echoDelayMs: 280,
      darkChorus: 0.48,
      pitchModDepth: 0.42,
      roboticMod: 0.22,
    },
    builtIn: true,
  },
];

export const CREATURE_VOICE_PRESET_IDS: readonly string[] = [
  'voice-entidad-01',
  'voice-entidad-02',
  'voice-imitador',
  'voice-parasito',
  'voice-transmision-09',
  'voice-maquina',
  'voice-echo',
  'voice-electrodomestico',
];

export const VOICE_SAMPLE_RATE = 24000;

// ============================================================================
// PERMANENT HUMAN VOCAL IDENTITIES (Elena, Daniel, Pedro, Mateo)
// ============================================================================

export interface HumanVocalIdentity {
  characterId: string;
  profileId: string;
  displayName: string;
  role: string;
  basePitchHz: number;
  baseSpeed: number;
  tractScale: number; // timbre
  depth: number; // 0..1 vocal chest warmth/depth
  energy: number; // 0.7..1.3 projection
  expressiveness: number; // 1..8 semitones
  breathiness: number; // 0.02..0.3
  rasp: number; // 0..0.25
  updatedAt: string;
}

export const HUMAN_VOCAL_IDENTITY_DEFAULTS: readonly HumanVocalIdentity[] = [
  {
    characterId: 'elena-adult-f',
    profileId: 'voice-elena',
    displayName: 'Elena',
    role: 'Protagonista femenina — Human Studio',
    basePitchHz: 216,
    baseSpeed: 0.99,
    tractScale: 1.19,
    depth: 0.28,
    energy: 1.0,
    expressiveness: 5.0,
    breathiness: 0.09,
    rasp: 0.02,
    updatedAt: '2026-12-04T00:00:00.000Z',
  },
  {
    characterId: 'daniel',
    profileId: 'voice-daniel',
    displayName: 'Daniel',
    role: 'Protagonista juvenil — Human Studio',
    basePitchHz: 130,
    baseSpeed: 1.01,
    tractScale: 1.01,
    depth: 0.36,
    energy: 1.03,
    expressiveness: 4.6,
    breathiness: 0.06,
    rasp: 0.04,
    updatedAt: '2026-12-04T00:00:00.000Z',
  },
  {
    characterId: 'pedro',
    profileId: 'voice-pedro',
    displayName: 'Pedro',
    role: 'Protagonista / Narrador — Unified Studio',
    basePitchHz: 118,
    baseSpeed: 0.98,
    tractScale: 0.97,
    depth: 0.44,
    energy: 1.02,
    expressiveness: 4.2,
    breathiness: 0.06,
    rasp: 0.04,
    updatedAt: '2026-12-04T00:00:00.000Z',
  },
  {
    characterId: 'mateo',
    profileId: 'voice-mateo',
    displayName: 'Mateo',
    role: 'Veterano calmado — Human Studio (voz humana mejorada)',
    basePitchHz: 102,
    baseSpeed: 0.94,
    tractScale: 0.92,
    depth: 0.56,
    energy: 0.98,
    expressiveness: 3.6,
    breathiness: 0.07,
    rasp: 0.09,
    updatedAt: '2026-12-04T00:00:00.000Z',
  },
];

const HUMAN_IDENTITIES_STORAGE_KEY = 'pedro_human_vocal_identities_v1';
let memoryHumanIdentities: Record<string, HumanVocalIdentity> = {};

export function loadHumanVocalIdentities(): HumanVocalIdentity[] {
  const map = new Map<string, HumanVocalIdentity>();
  for (const def of HUMAN_VOCAL_IDENTITY_DEFAULTS) {
    map.set(def.characterId, { ...def });
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(HUMAN_IDENTITIES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed as Record<string, HumanVocalIdentity>)) {
            if (v && typeof v.basePitchHz === 'number') {
              map.set(k, { ...(map.get(k) ?? v), ...v });
            }
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  for (const [k, v] of Object.entries(memoryHumanIdentities)) {
    map.set(k, { ...(map.get(k) ?? v), ...v });
  }
  return Array.from(map.values());
}

export function saveHumanVocalIdentity(identity: HumanVocalIdentity): HumanVocalIdentity[] {
  const stamped: HumanVocalIdentity = {
    ...identity,
    updatedAt: new Date().toISOString(),
  };
  memoryHumanIdentities[stamped.characterId] = stamped;
  const all = loadHumanVocalIdentities();
  const record: Record<string, HumanVocalIdentity> = {};
  for (const item of all) record[item.characterId] = item;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(HUMAN_IDENTITIES_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }
  }
  return all;
}

export function resetHumanVocalIdentity(characterId: string): HumanVocalIdentity[] {
  delete memoryHumanIdentities[characterId];
  const def = HUMAN_VOCAL_IDENTITY_DEFAULTS.find((d) => d.characterId === characterId);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(HUMAN_IDENTITIES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, HumanVocalIdentity>;
        delete parsed[characterId];
        window.localStorage.setItem(HUMAN_IDENTITIES_STORAGE_KEY, JSON.stringify(parsed));
      }
    } catch {
      // ignore
    }
  }
  if (def) {
    return loadHumanVocalIdentities();
  }
  return loadHumanVocalIdentities();
}

export function getHumanVocalIdentityForCharacter(characterId: string): HumanVocalIdentity | null {
  const list = loadHumanVocalIdentities();
  return list.find((i) => i.characterId === characterId || i.profileId === characterId) ?? null;
}

const CUSTOM_VOICE_PROFILES_KEY = 'pedro_audio_studio_voice_profiles_v2';

export function loadCustomVoiceProfiles(): VoiceCharacterProfile[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_VOICE_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomVoiceProfile(profile: VoiceCharacterProfile): VoiceCharacterProfile[] {
  const existing = loadCustomVoiceProfiles().filter((p) => p.id !== profile.id);
  const next = [{ ...profile, builtIn: false }, ...existing].slice(0, 40);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_VOICE_PROFILES_KEY, JSON.stringify(next));
    } catch {
      // Non-fatal
    }
  }
  return next;
}

export function deleteCustomVoiceProfile(profileId: string): VoiceCharacterProfile[] {
  const next = loadCustomVoiceProfiles().filter((p) => p.id !== profileId);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_VOICE_PROFILES_KEY, JSON.stringify(next));
    } catch {
      // Non-fatal
    }
  }
  return next;
}

function mergeIdentityIntoProfile(profile: VoiceCharacterProfile): VoiceCharacterProfile {
  if (profile.voiceSystem === 'creature' || profile.category !== 'humanas') return profile;
  const idRec = getHumanVocalIdentityForCharacter(profile.characterId);
  if (!idRec) return profile;
  return {
    ...profile,
    voiceSystem: 'human',
    basePitchHz: idRec.basePitchHz,
    baseSpeed: idRec.baseSpeed,
    tractScale: idRec.tractScale,
    depthBias: idRec.depth,
    energyBias: idRec.energy,
    expressiveness: idRec.expressiveness,
    breathiness: idRec.breathiness,
    rasp: idRec.rasp,
  };
}

export function getAllVoiceProfiles(): VoiceCharacterProfile[] {
  return [...BUILT_IN_VOICE_PROFILES.map(mergeIdentityIntoProfile), ...loadCustomVoiceProfiles()];
}

export function getVoiceProfileById(profileId: string): VoiceCharacterProfile {
  const all = getAllVoiceProfiles();
  return (
    all.find((p) => p.id === profileId || p.characterId === profileId) ??
    mergeIdentityIntoProfile(BUILT_IN_VOICE_PROFILES[0]!)
  );
}

/**
 * DSP Vocal Effects Chain (Voice Studio 2.0):
 * Applies radio filter, distortion, robotic ring modulation, dark sub-chorus,
 * pitch/amplitude modulation, echo/delay and stereo-like room reverb cleanly without clipping.
 */
export function applyVocalEffectsChain(
  input: Float32Array,
  sampleRate: number,
  effects?: Partial<VocalEffectsConfig>
): Float32Array {
  if (!effects) return input;
  const fx: VocalEffectsConfig = { ...DEFAULT_VOCAL_EFFECTS, ...effects };
  const depth = fx.depth ?? 0;
  const resonance = fx.resonance ?? 0;
  const whisperMix = fx.whisperMix ?? 0;
  const voiceLayers = fx.voiceLayers ?? 0;
  const interference = fx.interference ?? 0;
  const breathLayers = fx.breathLayers ?? 0;
  const progressiveDistortion = fx.progressiveDistortion ?? 0;

  const hasAny =
    fx.reverbWet > 0.01 ||
    fx.echoWet > 0.01 ||
    fx.distortion > 0.01 ||
    fx.roboticMod > 0.01 ||
    fx.darkChorus > 0.01 ||
    fx.pitchModDepth > 0.01 ||
    fx.radioFilter ||
    depth > 0.01 ||
    resonance > 0.01 ||
    whisperMix > 0.01 ||
    voiceLayers > 0.01 ||
    interference > 0.01 ||
    breathLayers > 0.01 ||
    progressiveDistortion > 0.01;
  if (!hasAny) return input;

  // Add subtle tail for echo/reverb/layers so endings never cut abruptly
  const tailSec = fx.reverbWet > 0.05 || fx.echoWet > 0.05 || voiceLayers > 0.2 ? 0.55 : 0;
  const extraSamples = Math.floor(tailSec * sampleRate);
  const out = new Float32Array(input.length + extraSamples);

  // Stage 1: Dry + Radio filter + Depth + Resonance + Whisper + Voice Layers + Distortion + Robot + Pitch/AM + Interference
  let hpPrevIn = 0;
  let hpPrevOut = 0;
  let lpOut = 0;
  let subLp = 0;
  let resY1 = 0;
  let resY2 = 0;
  let whispPrev = 0;
  let noiseState = 133791;
  const nextRand = () => {
    noiseState = (noiseState * 1664525 + 1013904223) >>> 0;
    return (noiseState / 0xffffffff) * 2 - 1;
  };

  const hpAlpha = Math.exp((-2 * Math.PI * 340) / sampleRate);
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 3100) / sampleRate);
  const subLpAlpha = 1 - Math.exp((-2 * Math.PI * 260) / sampleRate);

  // Resonant cavity 2-pole filter around ~940 Hz
  const resFreq = 860 + resonance * 320;
  const resR = Math.exp((-Math.PI * (220 - resonance * 145)) / sampleRate);
  const resA1 = -2 * resR * Math.cos((2 * Math.PI * resFreq) / sampleRate);
  const resA2 = resR * resR;

  const chorusDelaySamples = Math.max(12, Math.floor(0.019 * sampleRate));
  const darkDelaySamples = Math.max(18, Math.floor(0.031 * sampleRate));
  const layer2Delay = Math.max(24, Math.floor(0.043 * sampleRate));
  const layer3Delay = Math.max(36, Math.floor(0.071 * sampleRate));

  for (let i = 0; i < out.length; i++) {
    const dry = i < input.length ? input[i]! : 0;
    const progress = input.length > 0 ? Math.min(1, i / input.length) : 0;
    let s = dry;

    if (depth > 0.01) {
      // Sub-harmonic low-passed chest layer (0.76x pitched read)
      const subIdx = Math.floor(i * 0.76);
      const subRaw = subIdx < input.length ? input[subIdx]! : 0;
      subLp += (subRaw - subLp) * subLpAlpha;
      s += subLp * depth * 0.62;
    }

    if (resonance > 0.01) {
      const y = s * 0.25 - resA1 * resY1 - resA2 * resY2;
      resY2 = resY1;
      resY1 = Math.max(-2, Math.min(2, y));
      s = s * (1 - resonance * 0.24) + resY1 * resonance * 0.72;
    }

    if (whisperMix > 0.01) {
      const env = Math.min(1, Math.abs(dry) * 3.8);
      const n = nextRand();
      const shapedNoise = n - 0.55 * whispPrev;
      whispPrev = n;
      s = s * (1 - whisperMix * 0.62) + shapedNoise * env * whisperMix * 0.78;
    }

    if (fx.radioFilter) {
      const hp = hpAlpha * (hpPrevOut + s - hpPrevIn);
      hpPrevIn = s;
      hpPrevOut = hp;
      lpOut += (hp - lpOut) * lpAlpha;
      s = lpOut * 1.25;
    }

    if (fx.roboticMod > 0.01) {
      const t = i / sampleRate;
      const carrier =
        Math.sin(2 * Math.PI * 76 * t) * 0.65 + Math.sin(2 * Math.PI * 152 * t) * 0.35;
      const mod = s * carrier * 1.45;
      s = s * (1 - fx.roboticMod * 0.72) + mod * (fx.roboticMod * 0.85);
    }

    if (fx.pitchModDepth > 0.01) {
      const t = i / sampleRate;
      const lfo = Math.sin(2 * Math.PI * 6.2 * t);
      const readIdx = Math.max(
        0,
        Math.min(input.length - 1, Math.round(i + lfo * fx.pitchModDepth * 14))
      );
      const modSample = readIdx < input.length ? input[readIdx]! : 0;
      const am = 1 - fx.pitchModDepth * 0.22 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 4.7 * t));
      s = (s * (1 - fx.pitchModDepth * 0.5) + modSample * (fx.pitchModDepth * 0.5)) * am;
    }

    if (fx.darkChorus > 0.01) {
      // Sub-pitched eerie twin layer + detuned shadow tap
      const halfIdx = Math.floor(i * 0.84);
      const subLayer = halfIdx < input.length ? input[halfIdx]! : 0;
      const tap1 = i >= chorusDelaySamples && i - chorusDelaySamples < input.length
        ? input[i - chorusDelaySamples]!
        : 0;
      const tap2 = i >= darkDelaySamples && i - darkDelaySamples < input.length
        ? input[i - darkDelaySamples]!
        : 0;
      s = s + (subLayer * 0.42 + tap1 * 0.28 - tap2 * 0.22) * fx.darkChorus;
    }

    if (voiceLayers > 0.01) {
      // Multi-voice superposition: slightly higher twin + slightly lower twin + delayed ghost voice
      const upIdx = Math.min(input.length - 1, Math.floor(i * 1.045));
      const dnIdx = Math.min(input.length - 1, Math.floor(i * 0.955));
      const upS = i < input.length ? input[upIdx]! : 0;
      const dnS = i < input.length ? input[dnIdx]! : 0;
      const g1 = i >= layer2Delay && i - layer2Delay < input.length ? input[i - layer2Delay]! : 0;
      const g2 = i >= layer3Delay && i - layer3Delay < input.length ? input[i - layer3Delay]! : 0;
      s = s * (1 - voiceLayers * 0.15) + (upS * 0.34 + dnS * 0.34 + g1 * 0.24 + g2 * 0.18) * voiceLayers;
    }

    if (breathLayers > 0.01 && i < input.length) {
      // Subtle eerie exhalation layer swelling at utterance onset & phrase tail
      const onsetEnv = i < sampleRate * 0.26 ? Math.sin((i / (sampleRate * 0.26)) * Math.PI) : 0;
      const tailStart = Math.max(0, input.length - Math.floor(sampleRate * 0.32));
      const tailEnv =
        i >= tailStart
          ? Math.sin(((i - tailStart) / Math.max(1, input.length - tailStart)) * Math.PI)
          : 0;
      const bEnv = Math.max(onsetEnv, tailEnv * 0.85);
      if (bEnv > 0.001) {
        s += nextRand() * bEnv * breathLayers * 0.14;
      }
    }

    if (interference > 0.01) {
      const t = i / sampleRate;
      // Deterministic signal gate / stutter + crackle + carrier whine
      const gate = Math.sin(t * 29.3) * Math.sin(t * 11.7) > 0.86 - interference * 0.18 ? 0.22 : 1.0;
      const crackle = Math.abs(nextRand()) > 0.985 - interference * 0.025 ? nextRand() * 0.35 : 0;
      const staticFloor = nextRand() * 0.045 * interference;
      const carrier = Math.sin(2 * Math.PI * 1420 * t) * 0.025 * interference;
      s = s * gate + crackle * interference + staticFloor + carrier;
    }

    const effectiveDist = Math.min(1, fx.distortion + progressiveDistortion * progress * progress);
    if (effectiveDist > 0.01) {
      const drive = 1 + effectiveDist * 5.5;
      s = Math.tanh(s * drive) / Math.tanh(drive * 0.78);
    }

    out[i] = s;
  }

  // Stage 2: Feedback Echo / Delay
  if (fx.echoWet > 0.01) {
    const delaySamples = Math.max(
      1,
      Math.floor((Math.max(80, Math.min(450, fx.echoDelayMs)) / 1000) * sampleRate)
    );
    const echoBuf = new Float32Array(out.length);
    const feedback = Math.min(0.55, 0.25 + fx.echoWet * 0.35);
    for (let i = 0; i < out.length; i++) {
      const delayed = i >= delaySamples ? out[i - delaySamples]! + echoBuf[i - delaySamples]! * feedback : 0;
      echoBuf[i] = delayed;
    }
    for (let i = 0; i < out.length; i++) {
      out[i] = out[i]! + echoBuf[i]! * fx.echoWet * 0.65;
    }
  }

  // Stage 3: Multi-tap Hall / Entity Reverb
  if (fx.reverbWet > 0.01) {
    const taps = [
      { d: Math.floor(0.029 * sampleRate), g: 0.36 },
      { d: Math.floor(0.053 * sampleRate), g: 0.28 },
      { d: Math.floor(0.089 * sampleRate), g: 0.22 },
      { d: Math.floor(0.137 * sampleRate), g: 0.16 },
      { d: Math.floor(0.197 * sampleRate), g: 0.11 },
      { d: Math.floor(0.271 * sampleRate), g: 0.07 },
    ];
    const rev = new Float32Array(out.length);
    let damp = 0;
    for (let i = 0; i < out.length; i++) {
      let acc = 0;
      for (let t = 0; t < taps.length; t++) {
        const idx = i - taps[t]!.d;
        if (idx >= 0) acc += out[idx]! * taps[t]!.g;
      }
      damp = damp * 0.55 + acc * 0.45;
      rev[i] = damp;
    }
    for (let i = 0; i < out.length; i++) {
      out[i] = out[i]! * (1 - fx.reverbWet * 0.22) + rev[i]! * fx.reverbWet * 0.85;
    }
  }

  // Soft-knee limiter + clean fade-out on tail
  const fadeOutN = Math.min(out.length, Math.floor(0.04 * sampleRate));
  for (let i = 0; i < out.length; i++) {
    let v = Math.tanh(out[i]! * 1.05) * 0.94;
    if (i > out.length - fadeOutN) {
      v *= (out.length - i) / Math.max(1, fadeOutN);
    }
    out[i] = v;
  }

  return out;
}

// ============================================================================
// SPANISH-LA GRAPHEME-TO-PHONEME (G2P) ENGINE — VOICE ENGINE 1.1
// ============================================================================

interface FormantQuad {
  f1: number;
  f2: number;
  f3: number;
  f4: number;
  bw1: number;
  bw2: number;
  bw3: number;
  bw4: number;
  viseme: HumanVisemeId;
}

/** Standard Spanish 5-vowel system + glides + consonant acoustic targets (male reference tract = 1.0) */
const PHONEME_FORMANTS: Record<SpanishPhonemeSymbol, FormantQuad> = {
  // Pure Spanish vowels (widely separated F1/F2 for unambiguous recognition)
  a: { f1: 740, f2: 1280, f3: 2560, f4: 3500, bw1: 75, bw2: 95, bw3: 140, bw4: 220, viseme: 'A' },
  e: { f1: 460, f2: 1960, f3: 2660, f4: 3550, bw1: 65, bw2: 95, bw3: 145, bw4: 220, viseme: 'E' },
  i: { f1: 295, f2: 2380, f3: 3020, f4: 3720, bw1: 55, bw2: 95, bw3: 150, bw4: 240, viseme: 'I' },
  o: { f1: 485, f2: 880, f3: 2460, f4: 3420, bw1: 68, bw2: 88, bw3: 140, bw4: 220, viseme: 'O' },
  u: { f1: 315, f2: 710, f3: 2340, f4: 3360, bw1: 60, bw2: 82, bw3: 145, bw4: 220, viseme: 'U' },
  // Semivowels / glides
  j: { f1: 290, f2: 2340, f3: 2960, f4: 3650, bw1: 60, bw2: 100, bw3: 160, bw4: 230, viseme: 'I' },
  w: { f1: 310, f2: 680, f3: 2300, f4: 3340, bw1: 62, bw2: 88, bw3: 160, bw4: 230, viseme: 'U' },
  // Voiceless plosives (place-specific formant loci!)
  p: { f1: 240, f2: 720, f3: 2120, f4: 3300, bw1: 120, bw2: 160, bw3: 200, bw4: 260, viseme: 'MBP' },
  t: { f1: 260, f2: 1760, f3: 2680, f4: 3520, bw1: 110, bw2: 150, bw3: 190, bw4: 250, viseme: 'TDN' },
  k: { f1: 280, f2: 1380, f3: 2280, f4: 3420, bw1: 110, bw2: 160, bw3: 195, bw4: 250, viseme: 'TDN' },
  // Voiced plosives
  b: { f1: 220, f2: 740, f3: 2140, f4: 3300, bw1: 100, bw2: 145, bw3: 190, bw4: 250, viseme: 'MBP' },
  d: { f1: 240, f2: 1720, f3: 2640, f4: 3500, bw1: 95, bw2: 140, bw3: 185, bw4: 245, viseme: 'TDN' },
  g: { f1: 250, f2: 1320, f3: 2220, f4: 3400, bw1: 95, bw2: 145, bw3: 190, bw4: 245, viseme: 'TDN' },
  // Spanish intervocalic spirantized approximants
  β: { f1: 320, f2: 860, f3: 2260, f4: 3360, bw1: 90, bw2: 125, bw3: 175, bw4: 240, viseme: 'MBP' },
  ð: { f1: 340, f2: 1620, f3: 2580, f4: 3480, bw1: 88, bw2: 125, bw3: 175, bw4: 240, viseme: 'TDN' },
  ɣ: { f1: 340, f2: 1260, f3: 2240, f4: 3380, bw1: 90, bw2: 130, bw3: 180, bw4: 240, viseme: 'A' },
  // Nasals (low nasal pole + place-specific F2 transition)
  m: { f1: 265, f2: 960, f3: 2220, f4: 3320, bw1: 85, bw2: 130, bw3: 180, bw4: 240, viseme: 'MBP' },
  n: { f1: 270, f2: 1660, f3: 2580, f4: 3480, bw1: 85, bw2: 130, bw3: 180, bw4: 240, viseme: 'TDN' },
  ɲ: { f1: 275, f2: 2180, f3: 2920, f4: 3640, bw1: 85, bw2: 125, bw3: 180, bw4: 240, viseme: 'TDN' },
  // Fricatives
  f: { f1: 320, f2: 1080, f3: 2360, f4: 3420, bw1: 120, bw2: 170, bw3: 220, bw4: 280, viseme: 'FV' },
  s: { f1: 320, f2: 1740, f3: 2720, f4: 3600, bw1: 120, bw2: 160, bw3: 210, bw4: 270, viseme: 'S' },
  x: { f1: 380, f2: 1220, f3: 2380, f4: 3440, bw1: 130, bw2: 170, bw3: 220, bw4: 280, viseme: 'S' },
  // Affricate ch
  tʃ: { f1: 300, f2: 2080, f3: 2880, f4: 3620, bw1: 120, bw2: 160, bw3: 205, bw4: 265, viseme: 'SH' },
  // Lateral l
  l: { f1: 350, f2: 1480, f3: 2760, f4: 3520, bw1: 75, bw2: 115, bw3: 165, bw4: 230, viseme: 'L' },
  // Alveolar tap & trill
  ɾ: { f1: 320, f2: 1580, f3: 2420, f4: 3420, bw1: 85, bw2: 125, bw3: 175, bw4: 240, viseme: 'R' },
  r: { f1: 330, f2: 1600, f3: 2380, f4: 3400, bw1: 90, bw2: 135, bw3: 185, bw4: 245, viseme: 'R' },
  // Palatal y / ll
  ʝ: { f1: 305, f2: 2240, f3: 2940, f4: 3650, bw1: 75, bw2: 115, bw3: 170, bw4: 235, viseme: 'SH' },
  // Pause
  _: { f1: 500, f2: 1500, f3: 2500, f4: 3500, bw1: 120, bw2: 160, bw3: 200, bw4: 260, viseme: 'silencio' },
};

const SPANISH_UNSTRESSED_FUNCTION_WORDS = new Set([
  'a', 'de', 'el', 'la', 'los', 'las', 'un', 'una', 'y', 'o', 'e', 'u',
  'en', 'con', 'por', 'sin', 'que', 'se', 'te', 'me', 'le', 'lo', 'su', 'mi', 'tu', 'si',
]);

function stripAccent(ch: string): string {
  return ch
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isVowelChar(ch: string): boolean {
  return /[aeiouáéíóúü]/i.test(ch);
}

function isStrongVowel(ch: string): boolean {
  return /[aeoáéó]/i.test(ch);
}

function isAccentedVowel(ch: string): boolean {
  return /[áéíóú]/i.test(ch);
}

function classifyPhoneme(sym: SpanishPhonemeSymbol): SpanishPhonemeClass {
  if (sym === '_') return 'pause';
  if (sym === 'a' || sym === 'e' || sym === 'i' || sym === 'o' || sym === 'u') return 'vowel';
  if (sym === 'j' || sym === 'w') return 'glide';
  if (sym === 'p' || sym === 't' || sym === 'k') return 'plosive_voiceless';
  if (sym === 'b' || sym === 'd' || sym === 'g') return 'plosive_voiced';
  if (sym === 'β' || sym === 'ð' || sym === 'ɣ' || sym === 'ʝ') return 'approximant';
  if (sym === 'm' || sym === 'n' || sym === 'ɲ') return 'nasal';
  if (sym === 'f' || sym === 's' || sym === 'x') return 'fricative';
  if (sym === 'tʃ') return 'affricate';
  if (sym === 'l') return 'lateral';
  if (sym === 'ɾ') return 'tap';
  return 'trill';
}

/**
 * Full Latin-American Spanish Grapheme-to-Phoneme (G2P) converter.
 * Preserves every vowel, diphthong/hiatus, consonant place, intervocalic spirantization,
 * tap vs trill contrast, lexical stress, and clause-level intonation markers.
 */
export function textToSpanishPhonemes(rawText: string): SpanishPhonemeToken[] {
  const clean = rawText
    .replace(/[—–"«»()]/g, ' ')
    .replace(/\.\.\./g, '…')
    .trim();
  if (!clean) return [];

  const result: SpanishPhonemeToken[] = [];
  // Split into clauses while keeping punctuation so multi-clause dialogues get distinct contours
  const rawWords = clean.split(/\s+/).filter(Boolean);

  // Determine clause type per word by scanning ahead to next clause-ending punctuation
  const wordClauseTypes: ('statement' | 'question' | 'exclamation')[] = rawWords.map(() => 'statement');
  let clauseStart = 0;
  for (let wIdx = 0; wIdx < rawWords.length; wIdx++) {
    const w = rawWords[wIdx]!;
    const hasQ = w.includes('?') || w.includes('¿');
    const hasE = w.includes('!') || w.includes('¡');
    const endsClause = /[.?…!;]$/.test(w) || wIdx === rawWords.length - 1;
    if (hasQ) {
      for (let k = clauseStart; k <= wIdx; k++) wordClauseTypes[k] = 'question';
    } else if (hasE) {
      for (let k = clauseStart; k <= wIdx; k++) {
        if (wordClauseTypes[k] === 'statement') wordClauseTypes[k] = 'exclamation';
      }
    }
    if (endsClause) {
      // Back-propagate if opening ¿ or ¡ was earlier in clause
      let foundType: 'statement' | 'question' | 'exclamation' = 'statement';
      for (let k = clauseStart; k <= wIdx; k++) {
        if (rawWords[k]!.includes('¿') || rawWords[k]!.includes('?')) {
          foundType = 'question';
          break;
        }
        if (rawWords[k]!.includes('¡') || rawWords[k]!.includes('!')) {
          foundType = 'exclamation';
        }
      }
      for (let k = clauseStart; k <= wIdx; k++) wordClauseTypes[k] = foundType;
      clauseStart = wIdx + 1;
    }
  }

  for (let wIdx = 0; wIdx < rawWords.length; wIdx++) {
    const rawWord = rawWords[wIdx]!;
    const trailingPunct = rawWord.match(/([.,…?!;:]+)$/)?.[1] ?? '';
    const letters = rawWord.replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/g, '');
    if (!letters) continue;

    const lower = letters.toLowerCase();
    const clauseType = wordClauseTypes[wIdx] ?? 'statement';
    const wordPhonemes: {
      symbol: SpanishPhonemeSymbol;
      grapheme: string;
      explicitAccent: boolean;
      isNucleus: boolean;
    }[] = [];

    let i = 0;
    while (i < lower.length) {
      const ch = lower[i]!;
      const next = lower[i + 1] ?? '';
      const prev = i > 0 ? lower[i - 1]! : '';

      // Digraphs first
      if (ch === 'c' && next === 'h') {
        wordPhonemes.push({ symbol: 'tʃ', grapheme: 'ch', explicitAccent: false, isNucleus: false });
        i += 2;
        continue;
      }
      if (ch === 'l' && next === 'l') {
        wordPhonemes.push({ symbol: 'ʝ', grapheme: 'll', explicitAccent: false, isNucleus: false });
        i += 2;
        continue;
      }
      if (ch === 'r' && next === 'r') {
        wordPhonemes.push({ symbol: 'r', grapheme: 'rr', explicitAccent: false, isNucleus: false });
        i += 2;
        continue;
      }
      if (ch === 'q' && next === 'u' && /[eiéí]/.test(lower[i + 2] ?? '')) {
        wordPhonemes.push({ symbol: 'k', grapheme: 'qu', explicitAccent: false, isNucleus: false });
        i += 2;
        continue;
      }
      if (ch === 'g' && next === 'u' && /[eiéí]/.test(lower[i + 2] ?? '')) {
        const isIntervocalic = i > 0 && isVowelChar(prev);
        wordPhonemes.push({
          symbol: isIntervocalic ? 'ɣ' : 'g',
          grapheme: 'gu',
          explicitAccent: false,
          isNucleus: false,
        });
        i += 2;
        continue;
      }
      if (ch === 'g' && next === 'ü') {
        const isIntervocalic = i > 0 && isVowelChar(prev);
        wordPhonemes.push({ symbol: isIntervocalic ? 'ɣ' : 'g', grapheme: 'g', explicitAccent: false, isNucleus: false });
        wordPhonemes.push({ symbol: 'w', grapheme: 'ü', explicitAccent: false, isNucleus: false });
        i += 2;
        continue;
      }

      // Silent h
      if (ch === 'h') {
        i += 1;
        continue;
      }

      // Vowels & diphthongs/hiatus
      if (isVowelChar(ch)) {
        const baseV = stripAccent(ch) as 'a' | 'e' | 'i' | 'o' | 'u';
        const accented = isAccentedVowel(ch);

        // Unstressed weak vowel i/u adjacent to strong vowel forms a semivowel glide
        const adjacentStrong =
          (next !== '' && isStrongVowel(next)) || (prev !== '' && isStrongVowel(prev));
        if (!accented && (baseV === 'i' || baseV === 'u') && adjacentStrong) {
          wordPhonemes.push({
            symbol: baseV === 'i' ? 'j' : 'w',
            grapheme: ch,
            explicitAccent: false,
            isNucleus: false,
          });
        } else {
          wordPhonemes.push({
            symbol: baseV,
            grapheme: ch,
            explicitAccent: accented,
            isNucleus: true,
          });
        }
        i += 1;
        continue;
      }

      // Consonants (ES-LA seseo + natural intervocalic softening)
      const prevIsVowel = i > 0 && isVowelChar(prev);
      const nextIsVowel = next !== '' && isVowelChar(next);
      const intervocalic = prevIsVowel && nextIsVowel;

      switch (ch) {
        case 'c':
          wordPhonemes.push({
            symbol: /[eiéí]/.test(next) ? 's' : 'k',
            grapheme: ch,
            explicitAccent: false,
            isNucleus: false,
          });
          break;
        case 'z':
        case 's':
          wordPhonemes.push({ symbol: 's', grapheme: ch, explicitAccent: false, isNucleus: false });
          break;
        case 'g':
          if (/[eiéí]/.test(next)) {
            wordPhonemes.push({ symbol: 'x', grapheme: ch, explicitAccent: false, isNucleus: false });
          } else {
            wordPhonemes.push({
              symbol: intervocalic ? 'ɣ' : 'g',
              grapheme: ch,
              explicitAccent: false,
              isNucleus: false,
            });
          }
          break;
        case 'j':
          wordPhonemes.push({ symbol: 'x', grapheme: ch, explicitAccent: false, isNucleus: false });
          break;
        case 'ñ':
          wordPhonemes.push({ symbol: 'ɲ', grapheme: ch, explicitAccent: false, isNucleus: false });
          break;
        case 'b':
        case 'v':
          wordPhonemes.push({
            symbol: intervocalic ? 'β' : 'b',
            grapheme: ch,
            explicitAccent: false,
            isNucleus: false,
          });
          break;
        case 'd':
          wordPhonemes.push({
            symbol: intervocalic ? 'ð' : 'd',
            grapheme: ch,
            explicitAccent: false,
            isNucleus: false,
          });
          break;
        case 'r': {
          const isTrill = i === 0 || /[lns]/.test(prev);
          wordPhonemes.push({
            symbol: isTrill ? 'r' : 'ɾ',
            grapheme: ch,
            explicitAccent: false,
            isNucleus: false,
          });
          break;
        }
        case 'y':
          if (lower === 'y') {
            wordPhonemes.push({ symbol: 'i', grapheme: 'y', explicitAccent: false, isNucleus: true });
          } else if (i === lower.length - 1 || !nextIsVowel) {
            wordPhonemes.push({ symbol: 'j', grapheme: 'y', explicitAccent: false, isNucleus: false });
          } else {
            wordPhonemes.push({ symbol: 'ʝ', grapheme: 'y', explicitAccent: false, isNucleus: false });
          }
          break;
        case 'x':
          if (lower.startsWith('méxic') || lower.startsWith('mexic')) {
            wordPhonemes.push({ symbol: 'x', grapheme: 'x', explicitAccent: false, isNucleus: false });
          } else if (i === 0) {
            wordPhonemes.push({ symbol: 's', grapheme: 'x', explicitAccent: false, isNucleus: false });
          } else {
            wordPhonemes.push({ symbol: 'k', grapheme: 'x', explicitAccent: false, isNucleus: false });
            wordPhonemes.push({ symbol: 's', grapheme: 'x', explicitAccent: false, isNucleus: false });
          }
          break;
        case 'p':
        case 't':
        case 'k':
        case 'm':
        case 'n':
        case 'f':
        case 'l':
          wordPhonemes.push({ symbol: ch, grapheme: ch, explicitAccent: false, isNucleus: false });
          break;
        case 'w':
          wordPhonemes.push({ symbol: 'w', grapheme: ch, explicitAccent: false, isNucleus: false });
          break;
        default:
          break;
      }
      i += 1;
    }

    // Identify vowel nuclei to assign accurate Spanish lexical stress
    const nucleiIndices: number[] = [];
    wordPhonemes.forEach((p, idx) => {
      if (p.isNucleus) nucleiIndices.push(idx);
    });

    let stressedPhonemeIdx = -1;
    const isUnstressedFunc =
      nucleiIndices.length <= 1 &&
      SPANISH_UNSTRESSED_FUNCTION_WORDS.has(stripAccent(lower)) &&
      !trailingPunct;

    if (!isUnstressedFunc && nucleiIndices.length > 0) {
      const explicitIdx = wordPhonemes.findIndex((p) => p.explicitAccent);
      if (explicitIdx >= 0) {
        stressedPhonemeIdx = explicitIdx;
      } else if (nucleiIndices.length === 1) {
        stressedPhonemeIdx = nucleiIndices[0]!;
      } else {
        const plainEnd = stripAccent(lower[lower.length - 1] ?? '');
        const penultimate = /[aeiouns]/.test(plainEnd);
        stressedPhonemeIdx = penultimate
          ? nucleiIndices[Math.max(0, nucleiIndices.length - 2)]!
          : nucleiIndices[nucleiIndices.length - 1]!;
      }
    }

    // Emit tokens for this word
    wordPhonemes.forEach((p, idx) => {
      const isLast = idx === wordPhonemes.length - 1;
      let pauseSec = isLast ? 0.028 : 0;
      if (isLast && trailingPunct) {
        if (trailingPunct.includes('…')) pauseSec = 0.30;
        else if (trailingPunct.includes('?') || trailingPunct.includes('!')) pauseSec = 0.21;
        else if (trailingPunct.includes('.')) pauseSec = 0.24;
        else if (trailingPunct.includes(',') || trailingPunct.includes(';') || trailingPunct.includes(':')) {
          pauseSec = 0.15;
        }
      }
      result.push({
        symbol: p.symbol,
        grapheme: p.grapheme,
        phonemeClass: classifyPhoneme(p.symbol),
        stressed: idx === stressedPhonemeIdx,
        wordIndex: wIdx,
        clauseType,
        pauseSec,
        viseme: PHONEME_FORMANTS[p.symbol].viseme,
      });
    });
  }

  return result;
}

/** Formats phoneme array as readable Spanish IPA string for the Pronunciation Lab */
export function formatPhonemesAsIpa(phonemes: readonly SpanishPhonemeToken[]): string {
  if (phonemes.length === 0) return '';
  const parts: string[] = [];
  let prevWord = -1;
  for (const p of phonemes) {
    if (prevWord !== -1 && p.wordIndex !== prevWord) {
      parts.push(' ');
    }
    if (p.stressed) parts.push('ˈ');
    parts.push(p.symbol);
    prevWord = p.wordIndex;
  }
  return `/${parts.join('')}/`;
}

// ============================================================================
// LEGACY V1.0 SYLLABLE TOKENIZER (PRESERVED FOR PRODUCTION 01 ORIGINAL & TESTS)
// ============================================================================

interface FormantTriple {
  f1: number;
  f2: number;
  f3: number;
  bw1: number;
  bw2: number;
  bw3: number;
  viseme: HumanVisemeId;
}

const SPANISH_VOWEL_FORMANTS: Record<string, FormantTriple> = {
  a: { f1: 730, f2: 1250, f3: 2520, bw1: 90, bw2: 120, bw3: 180, viseme: 'A' },
  e: { f1: 480, f2: 1920, f3: 2620, bw1: 75, bw2: 120, bw3: 180, viseme: 'E' },
  i: { f1: 310, f2: 2320, f3: 2980, bw1: 65, bw2: 115, bw3: 190, viseme: 'I' },
  o: { f1: 500, f2: 920, f3: 2450, bw1: 80, bw2: 110, bw3: 180, viseme: 'O' },
  u: { f1: 330, f2: 760, f3: 2360, bw1: 70, bw2: 100, bw3: 180, viseme: 'U' },
};

interface ParsedSpeechToken {
  text: string;
  vowel: 'a' | 'e' | 'i' | 'o' | 'u' | null;
  onsetConsonant: string;
  codaConsonant: string;
  stressed: boolean;
  pauseSec: number;
  viseme: HumanVisemeId;
}

function consonantToViseme(c: string): HumanVisemeId {
  if (!c) return 'silencio';
  if (/[mbp]/.test(c)) return 'MBP';
  if (/[fv]/.test(c)) return 'FV';
  if (/ch|sh|y|ll/.test(c)) return 'SH';
  if (/[szcx]/.test(c)) return 'S';
  if (/[r]/.test(c)) return 'R';
  if (/[l]/.test(c)) return 'L';
  if (/[tdnñ]/.test(c)) return 'TDN';
  return 'A';
}

export function tokenizeSpanishSyllables(rawText: string): ParsedSpeechToken[] {
  const clean = rawText.replace(/[—–"«»]/g, ' ').trim();
  if (!clean) return [];

  const tokens: ParsedSpeechToken[] = [];
  const words = clean.split(/\s+/);

  for (const rawWord of words) {
    const trailingPunct = rawWord.match(/([.,…?!;]+)$/)?.[1] ?? '';
    const lettersOnly = rawWord.replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/g, '');
    if (!lettersOnly) continue;

    const syllables: { text: string; vowel: 'a' | 'e' | 'i' | 'o' | 'u'; onset: string; coda: string; accent: boolean }[] = [];
    let i = 0;
    while (i < lettersOnly.length) {
      let onset = '';
      while (i < lettersOnly.length && !/[aeiouáéíóúü]/i.test(lettersOnly[i]!)) {
        onset += stripAccent(lettersOnly[i]!);
        i++;
      }
      if (i >= lettersOnly.length) {
        if (syllables.length > 0) {
          syllables[syllables.length - 1]!.coda += onset;
          syllables[syllables.length - 1]!.text += onset;
        }
        break;
      }
      const rawV = lettersOnly[i]!;
      const hasAccent = /[áéíóú]/i.test(rawV);
      const vowel = stripAccent(rawV) as 'a' | 'e' | 'i' | 'o' | 'u';
      i++;

      let extraV = '';
      if (i < lettersOnly.length && /[iuíú]/i.test(lettersOnly[i]!) && !/[iu]/i.test(vowel)) {
        extraV = stripAccent(lettersOnly[i]!);
        i++;
      }

      let coda = '';
      if (i < lettersOnly.length && !/[aeiouáéíóúü]/i.test(lettersOnly[i]!)) {
        const nextIsCons = i + 1 < lettersOnly.length && !/[aeiouáéíóúü]/i.test(lettersOnly[i + 1]!);
        const atEnd = i + 1 === lettersOnly.length;
        if (atEnd || nextIsCons) {
          coda = stripAccent(lettersOnly[i]!);
          i++;
        }
      }

      syllables.push({
        text: onset + vowel + extraV + coda,
        vowel,
        onset,
        coda,
        accent: hasAccent,
      });
    }

    const explicitStressIdx = syllables.findIndex((s) => s.accent);
    const defaultStressIdx =
      syllables.length <= 1
        ? 0
        : /[nsaeiou]$/i.test(stripAccent(lettersOnly))
          ? Math.max(0, syllables.length - 2)
          : syllables.length - 1;
    const stressIdx = explicitStressIdx >= 0 ? explicitStressIdx : defaultStressIdx;

    syllables.forEach((syl, idx) => {
      const isLast = idx === syllables.length - 1;
      let pauseSec = isLast ? 0.045 : 0;
      if (isLast) {
        if (trailingPunct.includes('…') || trailingPunct.includes('...')) pauseSec = 0.32;
        else if (trailingPunct.includes('?') || trailingPunct.includes('!')) pauseSec = 0.2;
        else if (trailingPunct.includes('.')) pauseSec = 0.24;
        else if (trailingPunct.includes(',')) pauseSec = 0.16;
      }
      tokens.push({
        text: syl.text,
        vowel: syl.vowel,
        onsetConsonant: syl.onset,
        codaConsonant: syl.coda,
        stressed: idx === stressIdx,
        pauseSec,
        viseme: SPANISH_VOWEL_FORMANTS[syl.vowel]?.viseme ?? 'A',
      });
    });
  }

  return tokens;
}

// ============================================================================
// DSP FILTERS (KLATT CASCADE + BANDPASS RESONATORS)
// ============================================================================

function seededNoise(seed: number): () => number {
  let s = (seed | 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

/**
 * Klatt (1980) unity-DC-gain 2nd-order digital resonator for cascade vocal tract synthesis.
 * Satisfies a + b + c = 1 so cascading F1 -> F2 -> F3 -> F4 preserves exact spectral envelope
 * peaks without gain explosion or formant blurring.
 */
class KlattCascadeResonator {
  private y1 = 0;
  private y2 = 0;
  private a = 1;
  private b = 0;
  private c = 0;

  configure(freqHz: number, bwHz: number, sampleRate: number): void {
    const f = Math.max(85, Math.min(sampleRate * 0.44, freqHz));
    const bw = Math.max(35, Math.min(2400, bwHz));
    const r = Math.exp((-Math.PI * bw) / sampleRate);
    this.c = -(r * r);
    this.b = 2 * r * Math.cos((2 * Math.PI * f) / sampleRate);
    this.a = 1 - this.b - this.c;
  }

  process(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }

  reset(): void {
    this.y1 = 0;
    this.y2 = 0;
  }
}

/** Parallel resonant bandpass filter for fricatives, bursts, and legacy v1.0 synthesis */
class ResonatorFilter {
  private y1 = 0;
  private y2 = 0;
  private a1 = 0;
  private a2 = 0;
  private gain = 1;

  configure(freqHz: number, bwHz: number, sampleRate: number): void {
    const f = Math.max(80, Math.min(sampleRate * 0.45, freqHz));
    const r = Math.exp((-Math.PI * Math.max(30, bwHz)) / sampleRate);
    const w = (2 * Math.PI * f) / sampleRate;
    this.a1 = -2 * r * Math.cos(w);
    this.a2 = r * r;
    this.gain = (1 - r) * Math.sin(w) * 1.65;
  }

  process(x: number): number {
    const y = this.gain * x - this.a1 * this.y1 - this.a2 * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }

  reset(): void {
    this.y1 = 0;
    this.y2 = 0;
  }
}

function getBasePhonemeDurationSec(tok: SpanishPhonemeToken, isWordFinal: boolean): number {
  switch (tok.phonemeClass) {
    case 'vowel': {
      let dur = tok.stressed ? 0.132 : 0.088;
      if (isWordFinal) dur *= 1.12;
      return dur;
    }
    case 'glide':
      return 0.058;
    case 'plosive_voiceless':
      return 0.068; // ~48ms closure + ~20ms release burst/VOT
    case 'plosive_voiced':
      return 0.056; // ~40ms voice bar + ~16ms soft burst
    case 'approximant':
      return 0.052;
    case 'nasal':
      return tok.symbol === 'ɲ' ? 0.086 : 0.068;
    case 'fricative':
      return tok.symbol === 's' ? 0.082 : tok.symbol === 'x' ? 0.078 : 0.072;
    case 'affricate':
      return 0.098; // ~42ms closure + ~56ms palatal burst
    case 'lateral':
      return 0.064;
    case 'tap':
      return 0.036;
    case 'trill':
      return 0.095;
    case 'pause':
    default:
      return 0.06;
  }
}

/**
 * VOICE ENGINE 1.1 — Klatt Cascade Phonemic Spanish-LA Synthesizer (`formant_es_mx`)
 * Generates intelligible, balanced 24 kHz mono PCM speech + phoneme-aligned viseme cues.
 */
export function synthesizeSpanishVoiceV11(
  req: VoiceGenerationRequest,
  customProfile?: VoiceCharacterProfile
): GeneratedVoiceAsset {
  const profile = customProfile ?? getVoiceProfileById(req.profileId || req.characterId);
  const emotionMeta = VOICE_EMOTIONS.find((e) => e.id === req.emotion) ?? VOICE_EMOTIONS[0]!;
  const sr = VOICE_SAMPLE_RATE;
  const speed = Math.max(0.65, Math.min(1.45, req.speed * profile.baseSpeed * emotionMeta.speedMul));
  const pitchFactor = Math.pow(2, req.pitchShiftSemitones / 12);
  const baseF0 = Math.max(68, Math.min(340, (profile.basePitchHz + emotionMeta.pitchBiasHz) * pitchFactor));
  const tract = Math.max(0.76, Math.min(1.36, profile.tractScale * Math.pow(2, req.pitchShiftSemitones / 48)));

  const phonemes = textToSpanishPhonemes(req.text);
  const preBreathSec = Math.max(
    0,
    req.preBreathSec ?? (req.reactionEffect === 'suspiro' ? 0.38 : req.reactionEffect === 'jadeo' ? 0.24 : 0.03)
  );
  const tailEffectSec =
    req.reactionEffect === 'risa_corta'
      ? 0.58
      : req.reactionEffect === 'quejido'
        ? 0.34
        : 0.07;

  interface PlannedPhoneme {
    token: SpanishPhonemeToken;
    startSec: number;
    durSec: number;
    endSec: number;
    target: FormantQuad;
    clauseProgress: number;
  }

  // Group clause spans for accurate per-clause intonation contours
  const clauseRanges: { startIdx: number; endIdx: number }[] = [];
  if (phonemes.length > 0) {
    let cStart = 0;
    for (let i = 0; i < phonemes.length; i++) {
      const p = phonemes[i]!;
      const isBreak = p.pauseSec >= 0.14 || i === phonemes.length - 1;
      if (isBreak) {
        clauseRanges.push({ startIdx: cStart, endIdx: i });
        cStart = i + 1;
      }
    }
  }

  const planned: PlannedPhoneme[] = [];
  let cursor = preBreathSec;

  for (let i = 0; i < phonemes.length; i++) {
    const tok = phonemes[i]!;
    const nextTok = phonemes[i + 1];
    const isWordFinal = !nextTok || nextTok.wordIndex !== tok.wordIndex;
    const durSec = Math.max(0.024, getBasePhonemeDurationSec(tok, isWordFinal) / speed);

    // Velar coarticulation: k/g/x/ɣ shift F2 higher before front vowels (i, e, j)
    const baseQuad = PHONEME_FORMANTS[tok.symbol];
    let target: FormantQuad = { ...baseQuad };
    if (
      (tok.symbol === 'k' || tok.symbol === 'g' || tok.symbol === 'x' || tok.symbol === 'ɣ') &&
      nextTok &&
      (nextTok.symbol === 'i' || nextTok.symbol === 'e' || nextTok.symbol === 'j')
    ) {
      target = { ...baseQuad, f2: 2180, f3: 2780 };
    } else if (
      (tok.symbol === 'k' || tok.symbol === 'g' || tok.symbol === 'x' || tok.symbol === 'ɣ') &&
      nextTok &&
      (nextTok.symbol === 'o' || nextTok.symbol === 'u' || nextTok.symbol === 'w')
    ) {
      target = { ...baseQuad, f2: 960, f3: 2240 };
    }

    const cr = clauseRanges.find((r) => i >= r.startIdx && i <= r.endIdx) ?? {
      startIdx: 0,
      endIdx: Math.max(1, phonemes.length - 1),
    };
    const clauseProgress =
      cr.endIdx > cr.startIdx ? (i - cr.startIdx) / (cr.endIdx - cr.startIdx) : 0.5;

    const startSec = cursor;
    const endSec = startSec + durSec;
    planned.push({
      token: tok,
      startSec,
      durSec,
      endSec,
      target,
      clauseProgress,
    });
    cursor = endSec + tok.pauseSec / Math.max(0.8, speed * 0.92);
  }

  const totalDurSec = Math.max(0.4, cursor + tailEffectSec);
  const totalSamples = Math.ceil(totalDurSec * sr);
  const pcm = new Float32Array(totalSamples);
  const rand = seededNoise(
    req.text.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 29) + Math.round(baseF0 * 10)
  );

  // Build exact phoneme-aligned viseme cues
  const visemeCues: VoiceVisemeCue[] = [];
  for (const p of planned) {
    if (p.token.viseme === 'silencio') continue;
    visemeCues.push({
      startSec: Number(p.startSec.toFixed(3)),
      endSec: Number(p.endSec.toFixed(3)),
      viseme: p.token.viseme,
      strength:
        p.token.phonemeClass === 'vowel'
          ? p.token.stressed
            ? 0.96
            : 0.78
          : p.token.phonemeClass === 'glide'
            ? 0.68
            : 0.62,
      syllable: p.token.grapheme,
    });
  }

  // Synthesize gentle pre-breath / sigh
  if (preBreathSec > 0.08) {
    const breathN = Math.min(totalSamples, Math.floor(preBreathSec * sr));
    const breathFilter = new ResonatorFilter();
    breathFilter.configure(1180 * tract, 520, sr);
    for (let i = 0; i < breathN; i++) {
      const u = i / Math.max(1, breathN);
      const env = Math.sin(u * Math.PI) * (req.reactionEffect === 'suspiro' ? 0.16 : 0.09);
      pcm[i] = breathFilter.process(rand()) * env;
    }
  }

  // Cascade vocal tract filters (F1 -> F2 -> F3 -> F4) + Nasal pole + Parallel frication/burst filters
  const cf1 = new KlattCascadeResonator();
  const cf2 = new KlattCascadeResonator();
  const cf3 = new KlattCascadeResonator();
  const cf4 = new KlattCascadeResonator();
  const nasalPole = new KlattCascadeResonator();
  nasalPole.configure(265, 72, sr);

  const fricFilter1 = new ResonatorFilter();
  const fricFilter2 = new ResonatorFilter();

  let glottalPhase = 0;
  let prevRadIn = 0;
  let tiltLp = 0;
  let tiltLp2 = 0;
  let jitterLp = 0;
  let shimmerLp = 0;
  let prevSampleHpIn = 0;
  let prevSampleHpOut = 0;
  const emoScale = Math.max(0.35, Math.min(1.5, req.intensity ?? 1.0));
  const whisperAmt = Math.min(0.92, (emotionMeta.whisperFactor ?? 0) * Math.min(1.15, emoScale));
  const shoutAmt = Math.min(0.95, (emotionMeta.shoutFactor ?? 0) * Math.min(1.2, emoScale));
  const uncannyDrift = (emotionMeta.uncannyDrift ?? 0) * emoScale;
  const baseJitter = 0.0055 + (emotionMeta.jitterBonus ?? 0) * emoScale;
  const profileEnergy = profile.energyBias ?? 1.0;
  const profileDepth = profile.depthBias ?? 0;

  let curF1 = PHONEME_FORMANTS.a.f1 * tract;
  let curF2 = PHONEME_FORMANTS.a.f2 * tract;
  let curF3 = PHONEME_FORMANTS.a.f3 * tract;
  let curF4 = PHONEME_FORMANTS.a.f4 * tract;
  let curBw1 = 75;
  let curBw2 = 95;
  let curBw3 = 145;
  let curBw4 = 220;

  for (let pIdx = 0; pIdx < planned.length; pIdx++) {
    const seg = planned[pIdx]!;
    const prevSeg = pIdx > 0 ? planned[pIdx - 1] : null;
    const nextSeg = pIdx + 1 < planned.length ? planned[pIdx + 1] : null;

    const sStart = Math.floor(seg.startSec * sr);
    const sEnd = Math.min(totalSamples, Math.floor(seg.endSec * sr));
    const nSeg = Math.max(1, sEnd - sStart);
    const sym = seg.token.symbol;
    const cls = seg.token.phonemeClass;

    // Configure fricative / burst bandpass shaping per consonant place (calibrated so sibilants never overpower!)
    if (sym === 's') {
      fricFilter1.configure(4650, 950, sr);
      fricFilter2.configure(6400, 1200, sr);
    } else if (sym === 'tʃ') {
      fricFilter1.configure(3150, 750, sr);
      fricFilter2.configure(4700, 1000, sr);
    } else if (sym === 'f') {
      fricFilter1.configure(1850, 1200, sr);
      fricFilter2.configure(4400, 1800, sr);
    } else if (sym === 'x') {
      fricFilter1.configure(1550 * tract, 620, sr);
      fricFilter2.configure(2850 * tract, 900, sr);
    } else if (sym === 'p' || sym === 'b') {
      fricFilter1.configure(920, 520, sr);
      fricFilter2.configure(1950, 700, sr);
    } else if (sym === 't' || sym === 'd') {
      fricFilter1.configure(3450, 880, sr);
      fricFilter2.configure(4800, 1050, sr);
    } else if (sym === 'k' || sym === 'g') {
      const kFreq =
        nextSeg && (nextSeg.token.symbol === 'i' || nextSeg.token.symbol === 'e') ? 2650 : 1680;
      fricFilter1.configure(kFreq, 640, sr);
      fricFilter2.configure(kFreq * 1.45, 850, sr);
    } else {
      fricFilter1.configure(2600, 900, sr);
      fricFilter2.configure(4200, 1100, sr);
    }

    // Starting formants from previous segment for smooth coarticulation
    const prevT =
      prevSeg && prevSeg.startSec + prevSeg.durSec >= seg.startSec - 0.08
        ? prevSeg.target
        : seg.target;
    const nextT =
      nextSeg && seg.endSec >= nextSeg.startSec - 0.06
        ? nextSeg.target
        : seg.target;

    for (let k = 0; k < nSeg; k++) {
      const idx = sStart + k;
      if (idx >= totalSamples) break;
      const tGlobal = idx / sr;
      const uSeg = k / nSeg;

      // Smooth coarticulation trajectory:
      // Consonants glide from previous locus through their target toward the upcoming vowel;
      // Vowels settle quickly from onset consonant locus into pure target, then lean gently into coda.
      let tf1 = seg.target.f1;
      let tf2 = seg.target.f2;
      let tf3 = seg.target.f3;
      let tf4 = seg.target.f4;

      if (cls === 'vowel') {
        const onsetBlend = Math.min(1, uSeg / 0.26);
        const smoothIn = onsetBlend * onsetBlend * (3 - 2 * onsetBlend);
        tf1 = prevT.f1 + (seg.target.f1 - prevT.f1) * smoothIn;
        tf2 = prevT.f2 + (seg.target.f2 - prevT.f2) * smoothIn;
        tf3 = prevT.f3 + (seg.target.f3 - prevT.f3) * smoothIn;
        tf4 = prevT.f4 + (seg.target.f4 - prevT.f4) * smoothIn;

        if (uSeg > 0.78 && nextSeg && nextSeg.token.phonemeClass !== 'pause') {
          const outU = (uSeg - 0.78) / 0.22;
          const outW = outU * outU * 0.42;
          tf1 += (nextT.f1 - tf1) * outW;
          tf2 += (nextT.f2 - tf2) * outW;
          tf3 += (nextT.f3 - tf3) * outW;
        }
      } else if (cls === 'glide') {
        const blend = uSeg;
        tf1 = seg.target.f1 * (1 - blend * 0.45) + nextT.f1 * (blend * 0.45);
        tf2 = seg.target.f2 * (1 - blend * 0.45) + nextT.f2 * (blend * 0.45);
        tf3 = seg.target.f3 * (1 - blend * 0.4) + nextT.f3 * (blend * 0.4);
      } else {
        // Consonants hold their place locus then release cleanly into next vowel
        const rel = uSeg > 0.65 ? ((uSeg - 0.65) / 0.35) * 0.55 : 0;
        tf1 = seg.target.f1 + (nextT.f1 - seg.target.f1) * rel;
        tf2 = seg.target.f2 + (nextT.f2 - seg.target.f2) * rel;
        tf3 = seg.target.f3 + (nextT.f3 - seg.target.f3) * rel;
      }

      // Exponential smoothing prevents filter click artifacts during rapid transitions
      const alphaF = 0.085;
      curF1 += (tf1 * tract - curF1) * alphaF;
      curF2 += (tf2 * tract - curF2) * alphaF;
      curF3 += (tf3 * tract - curF3) * alphaF;
      curF4 += (tf4 * tract - curF4) * alphaF;
      curBw1 += (seg.target.bw1 - curBw1) * alphaF;
      curBw2 += (seg.target.bw2 - curBw2) * alphaF;
      curBw3 += (seg.target.bw3 - curBw3) * alphaF;
      curBw4 += (seg.target.bw4 - curBw4) * alphaF;

      if (k % 12 === 0) {
        cf1.configure(curF1, curBw1, sr);
        cf2.configure(curF2, curBw2, sr);
        cf3.configure(curF3, curBw3, sr);
        cf4.configure(curF4, curBw4, sr);
      }

      // Clause-aware Spanish prosodic F0 contour + Human micro-jitter & emotional expression
      const cProg = Math.min(1, Math.max(0, seg.clauseProgress + uSeg / Math.max(1, planned.length)));
      let pitchSemis = 0;
      if (seg.token.clauseType === 'question') {
        // Spanish yes/no & open question: steady mid-body then clear final rise
        pitchSemis += cProg < 0.68 ? 0.3 - cProg * 1.0 : -0.38 + Math.pow((cProg - 0.68) / 0.32, 1.35) * 6.8;
      } else if (seg.token.clauseType === 'exclamation') {
        pitchSemis += 2.4 - cProg * 3.4;
      } else {
        // Declarative Spanish: gentle initial lift, natural declination, crisp final cadence
        pitchSemis += 1.0 - cProg * 2.8;
      }
      if (seg.token.stressed && cls === 'vowel') {
        pitchSemis += Math.sin(uSeg * Math.PI) * (profile.expressiveness * 0.44 * Math.min(1.3, emoScale));
      }
      if (emotionMeta.contourStyle === 'strain' || emotionMeta.contourStyle === 'shout') {
        pitchSemis += Math.sin(tGlobal * 22) * 0.25 * emoScale + shoutAmt * 1.4;
      } else if (emotionMeta.contourStyle === 'laugh') {
        pitchSemis += Math.sin(tGlobal * 15) * 1.1;
      } else if (emotionMeta.contourStyle === 'tremor') {
        // Human fear / nervousness: fragile 8 Hz vocal cord tremor + slight catch
        pitchSemis += Math.sin(tGlobal * 50.2) * 0.48 * emoScale + Math.sin(tGlobal * 7.5) * 0.32;
      } else if (emotionMeta.contourStyle === 'uncanny') {
        // Creature imitation / eerie drift: unsettling slow pitch glide + micro-hesitation
        pitchSemis += Math.sin(tGlobal * 2.1) * 1.35 * uncannyDrift - Math.sin(tGlobal * 13.7) * 0.28 * uncannyDrift;
      } else if (emotionMeta.contourStyle === 'whisper') {
        pitchSemis *= 0.45;
      } else {
        pitchSemis += Math.sin(tGlobal * 5.2) * 0.14;
      }

      // Low-passed organic pitch micro-jitter & amplitude shimmer (breaks mechanical periodicity!)
      const rawNoise = rand();
      jitterLp = jitterLp * 0.965 + rawNoise * 0.035;
      shimmerLp = shimmerLp * 0.94 + rand() * 0.06;
      const jitterFactor = 1 + jitterLp * baseJitter * 2.6;
      const shimmerFactor = 1 + shimmerLp * (0.045 + (emotionMeta.jitterBonus ?? 0) * 1.8);

      const f0 = Math.max(58, baseF0 * Math.pow(2, pitchSemis / 12) * jitterFactor);
      glottalPhase += f0 / sr;
      if (glottalPhase >= 1) glottalPhase -= 1;

      // Smoother Rosenberg-Klatt glottal waveform with gender/emotion-aware open quotient
      const oq = shoutAmt > 0.2 ? 0.5 : whisperAmt > 0.2 ? 0.72 : tract > 1.1 ? 0.63 : 0.58;
      let glottalRaw = 0;
      if (glottalPhase < oq) {
        const g = glottalPhase / oq;
        glottalRaw = 0.5 * (1 - Math.cos(Math.PI * g)) - 0.36;
      } else {
        const g = (glottalPhase - oq) / (1 - oq);
        // Smooth cosine-squared return phase softens robotic buzz
        const c = Math.cos(Math.PI * 0.5 * g);
        glottalRaw = c * c * 0.64 - 0.36;
      }
      // Dual-stage spectral tilt: warmer female/human timbre, brighter when shouting
      const tiltCoeff = shoutAmt > 0.2 ? 0.3 : tract > 1.1 ? 0.5 : 0.45;
      tiltLp = tiltLp * tiltCoeff + glottalRaw * (1 - tiltCoeff);
      tiltLp2 = tiltLp2 * (tiltCoeff * 0.65) + tiltLp * (1 - tiltCoeff * 0.65);

      const noise = rawNoise;
      const breathMix = Math.min(0.45, profile.breathiness + emotionMeta.breathBonus * emoScale);
      const raspWave =
        profile.rasp > 0 || shoutAmt > 0.2
          ? Math.sin(glottalPhase * Math.PI * 4) * (profile.rasp * 0.14 + shoutAmt * 0.09)
          : 0;

      // Determine voicing amplitude, nasal blend, and frication/burst per phoneme class
      let voiceGain = 0;
      let nasalGain = 0;
      let fricGain = 0;
      let aspGain = 0;

      switch (cls) {
        case 'vowel': {
          const att = Math.min(1, uSeg / 0.12);
          const rel = Math.min(1, (1 - uSeg) / 0.14);
          voiceGain = (0.86 + 0.14 * Math.sin(uSeg * Math.PI)) * att * rel * (seg.token.stressed ? 1.16 : 0.94);
          break;
        }
        case 'glide': {
          voiceGain = 0.72 * Math.sin(Math.min(1, Math.max(0.08, uSeg)) * Math.PI * 0.85 + 0.15);
          break;
        }
        case 'plosive_voiceless': {
          // 0..0.68 silent closure, 0.68..0.86 place-specific burst, 0.86..1.0 brief Spanish VOT
          if (uSeg < 0.66) {
            voiceGain = 0;
            fricGain = 0;
          } else if (uSeg < 0.86) {
            const bu = (uSeg - 0.66) / 0.2;
            fricGain = Math.sin(bu * Math.PI) * (sym === 'p' ? 0.15 : sym === 't' ? 0.18 : 0.19);
            aspGain = 0.08;
          } else {
            const vu = (uSeg - 0.86) / 0.14;
            voiceGain = vu * 0.55;
            aspGain = (1 - vu) * 0.09;
          }
          break;
        }
        case 'plosive_voiced': {
          // Voiced pre-closure murmur -> soft burst -> smooth onset
          if (uSeg < 0.62) {
            voiceGain = 0.18;
            nasalGain = 0.12; // low-frequency voice bar through closed walls
          } else if (uSeg < 0.8) {
            const bu = (uSeg - 0.62) / 0.18;
            voiceGain = 0.28 + bu * 0.35;
            fricGain = Math.sin(bu * Math.PI) * 0.08;
          } else {
            voiceGain = 0.65 + ((uSeg - 0.8) / 0.2) * 0.25;
          }
          break;
        }
        case 'approximant': {
          // Soft intervocalic β / ð / ɣ / ʝ
          const dip = sym === 'ʝ' ? 0.58 : 0.46;
          voiceGain = dip + 0.36 * Math.abs(uSeg - 0.5) * 2;
          if (sym === 'ʝ') fricGain = 0.045 * Math.sin(uSeg * Math.PI);
          break;
        }
        case 'nasal': {
          const env = Math.sin(Math.min(1, Math.max(0.05, uSeg)) * Math.PI * 0.9 + 0.1);
          voiceGain = 0.22 * env;
          nasalGain = 0.62 * env;
          break;
        }
        case 'fricative': {
          const fEnv = Math.sin(uSeg * Math.PI);
          // Carefully calibrated amplitudes so 's' is crisp & intelligible without harsh hiss!
          if (sym === 's') {
            fricGain = 0.135 * Math.pow(fEnv, 0.75);
          } else if (sym === 'f') {
            fricGain = 0.115 * fEnv;
          } else {
            // Velar 'x' (j/g+e,i): voiced-tinted velar friction
            fricGain = 0.145 * fEnv;
            aspGain = 0.08 * fEnv;
          }
          break;
        }
        case 'affricate': {
          // 'ch': 42% silence closure -> 58% shaped palatal frication burst
          if (uSeg < 0.42) {
            voiceGain = 0;
            fricGain = 0;
          } else {
            const cu = (uSeg - 0.42) / 0.58;
            fricGain = Math.sin(cu * Math.PI) * 0.17;
          }
          break;
        }
        case 'lateral': {
          voiceGain = 0.68 * (0.78 + 0.22 * Math.sin(uSeg * Math.PI));
          break;
        }
        case 'tap': {
          // Single brief alveolar tongue tap dip (24-36ms)
          const tapDip = 1 - 0.76 * Math.sin(uSeg * Math.PI);
          voiceGain = 0.75 * tapDip;
          break;
        }
        case 'trill': {
          // 27 Hz Spanish alveolar trill (2-3 crisp tongue-tip contacts)
          const beats = 0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * 27 * (k / sr)), 1.6);
          voiceGain = 0.78 * beats;
          fricGain = 0.045 * (1 - beats);
          break;
        }
        case 'pause':
        default:
          break;
      }

      // Vocal tract cascade excitation -> F1 -> F2 -> F3 -> F4 -> lip radiation
      // Whisper mode shifts excitation from periodic glottal buzz to turbulent aspirated breath!
      const periodicVoice = (tiltLp2 + raspWave) * (1 - whisperAmt * 0.86);
      const aspiratedAir = noise * (breathMix * 0.32 + aspGain + whisperAmt * 0.56);
      const phraseTaper = 1 - Math.max(0, cProg - 0.82) * 0.42;
      const glottalExc = (periodicVoice + aspiratedAir) * voiceGain * shimmerFactor * phraseTaper;
      let oral = cf1.process(glottalExc);
      oral = cf2.process(oral);
      oral = cf3.process(oral);
      oral = cf4.process(oral);

      // Softer lip radiation (0.84 vs 0.88) keeps vowels warm & natural instead of harsh/buzzy
      const radCoeff = shoutAmt > 0.2 ? 0.89 : 0.84;
      const radiatedOral = oral - radCoeff * prevRadIn;
      prevRadIn = oral;

      // Dedicated nasal murmur branch for m/n/ñ and voiced stop pre-voicing
      const nasalOut = nasalGain > 0 ? nasalPole.process(tiltLp2 * nasalGain) * 1.15 : 0;

      // Parallel frication/burst branch (band-limited so no harsh wide-band static)
      const fricOut =
        fricGain > 0
          ? (fricFilter1.process(noise) * 0.68 + fricFilter2.process(noise) * 0.32) * fricGain
          : 0;

      // Gentle 75 Hz DC-blocking high-pass filter
      const rawMix =
        (radiatedOral * 1.58 + nasalOut + fricOut) * emotionMeta.energyMul * profileEnergy * req.volume;
      const hpOut = rawMix - prevSampleHpIn + 0.98 * prevSampleHpOut;
      prevSampleHpIn = rawMix;
      prevSampleHpOut = hpOut;

      pcm[idx] += hpOut;
    }
  }

  // Optional expressive reaction tail (short laugh or effort grunt)
  if (req.reactionEffect === 'risa_corta' || req.reactionEffect === 'quejido') {
    const startIdx = Math.min(totalSamples - 1, Math.floor(cursor * sr));
    const tailN = totalSamples - startIdx;
    const isLaugh = req.reactionEffect === 'risa_corta';
    cf1.configure(isLaugh ? 690 * tract : 440 * tract, 95, sr);
    cf2.configure(isLaugh ? 1480 * tract : 1120 * tract, 120, sr);
    cf3.configure(2550 * tract, 170, sr);
    cf4.configure(3480 * tract, 240, sr);
    for (let k = 0; k < tailN; k++) {
      const u = k / Math.max(1, tailN);
      const pulseEnv = isLaugh
        ? Math.max(0, Math.sin(u * Math.PI * 3.2)) * (1 - u * 0.4)
        : Math.sin(u * Math.PI);
      const f0 = baseF0 * (isLaugh ? 1.16 - u * 0.2 : 0.88 - u * 0.12);
      glottalPhase = (glottalPhase + f0 / sr) % 1;
      const g = Math.sin(glottalPhase * Math.PI * 2) * 0.55 + rand() * 0.16;
      const y = cf4.process(cf3.process(cf2.process(cf1.process(g * pulseEnv))));
      const rad = y - 0.88 * prevRadIn;
      prevRadIn = y;
      pcm[startIdx + k] += rad * 0.85 * req.volume;
    }
  }

  // Soft-normalize with headroom (preserving dynamic vowel/consonant contrast without clipping)
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]!);
    if (a > peak) peak = a;
  }
  const targetPeak = Math.min(0.9, 0.8 * Math.max(0.35, Math.min(1.25, req.volume)));
  if (peak > 1e-4) {
    const gain = Math.min(4.2, targetPeak / peak);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.tanh(pcm[i]! * gain * 1.05) * 0.96;
    }
  }

  // Voice Engine 2.0 + Human & Creature Performance V1.0:
  // Merge profile defaultEffects + profile depthBias + emotion progressiveDistortion + explicit request effects
  const emotionProgDist = emotionMeta.progressiveDistortion ?? 0;
  const needsEffects =
    Boolean(profile.defaultEffects) ||
    Boolean(req.effects) ||
    profileDepth > 0.08 ||
    emotionProgDist > 0.01;
  const mergedEffects: Partial<VocalEffectsConfig> | undefined = needsEffects
    ? {
        ...DEFAULT_VOCAL_EFFECTS,
        ...(profile.defaultEffects ?? {}),
        ...(profileDepth > 0.08 && profile.voiceSystem !== 'creature'
          ? { depth: Math.max(profile.defaultEffects?.depth ?? 0, profileDepth * 0.28) }
          : {}),
        ...(emotionProgDist > 0.01
          ? {
              progressiveDistortion: Math.max(
                profile.defaultEffects?.progressiveDistortion ?? 0,
                emotionProgDist * Math.min(1.2, emoScale)
              ),
            }
          : {}),
        ...(req.effects ?? {}),
      }
    : undefined;
  const finalPcm = applyVocalEffectsChain(pcm, sr, mergedEffects);
  const finalDurSec = finalPcm.length / sr;

  return {
    requestId: req.id,
    characterId: req.characterId,
    profileId: profile.id,
    text: req.text,
    engine: 'formant_es_mx',
    sampleRate: sr,
    durationSec: Number(finalDurSec.toFixed(3)),
    pcm: finalPcm,
    visemeCues,
    phonemes,
    lipSyncMethod: 'phoneme_alignment',
    exportableToVideo: true,
    honestNotice:
      'Voice Studio — Human & Creature Performance V1.0: síntesis local ES-LA en cascada Klatt (micro-jitter, shimmer, tilt espectral, susurros/gritos) + motor DSP de criaturas (24 kHz WAV). No usa ni simula modelos neuronales en la nube; admite importación WAV/MP3 externa.',
    createdAt: new Date().toISOString(),
  };
}

/**
 * LEGACY VOICE ENGINE 1.0 (`formant_es_mx_v1`)
 * Preserved intact for Production 01 — Original and direct A/B comparison in Pronunciation Lab.
 */
export function synthesizeSpanishVoiceV1Legacy(
  req: VoiceGenerationRequest,
  customProfile?: VoiceCharacterProfile
): GeneratedVoiceAsset {
  const profile = customProfile ?? getVoiceProfileById(req.profileId || req.characterId);
  const emotionMeta = VOICE_EMOTIONS.find((e) => e.id === req.emotion) ?? VOICE_EMOTIONS[0]!;
  const sr = VOICE_SAMPLE_RATE;
  const speed = Math.max(0.65, Math.min(1.45, req.speed * profile.baseSpeed * emotionMeta.speedMul));
  const pitchFactor = Math.pow(2, req.pitchShiftSemitones / 12);
  const baseF0 = Math.max(68, Math.min(340, (profile.basePitchHz + emotionMeta.pitchBiasHz) * pitchFactor));
  const tract = Math.max(0.75, Math.min(1.38, profile.tractScale * Math.pow(2, req.pitchShiftSemitones / 48)));
  const isQuestion = req.text.includes('?') || req.text.includes('¿');
  const isExclamation = req.text.includes('!') || req.text.includes('¡');

  const tokens = tokenizeSpanishSyllables(req.text);
  const preBreathSec = Math.max(
    0,
    req.preBreathSec ?? (req.reactionEffect === 'suspiro' ? 0.42 : req.reactionEffect === 'jadeo' ? 0.25 : 0.04)
  );
  const tailEffectSec =
    req.reactionEffect === 'risa_corta'
      ? 0.65
      : req.reactionEffect === 'quejido'
        ? 0.35
        : 0.08;

  interface PlannedSyllable {
    token: ParsedSpeechToken;
    startSec: number;
    onsetDurSec: number;
    vowelDurSec: number;
    codaDurSec: number;
    endSec: number;
  }

  const planned: PlannedSyllable[] = [];
  let cursor = preBreathSec;

  for (const tok of tokens) {
    const baseSylDur = (tok.stressed ? 0.165 : 0.125) / speed;
    const onsetDur = tok.onsetConsonant ? Math.min(0.055, (0.032 + tok.onsetConsonant.length * 0.014) / speed) : 0.008;
    const codaDur = tok.codaConsonant ? Math.min(0.05, 0.036 / speed) : 0.006;
    const vowelDur = Math.max(0.055, baseSylDur);
    const startSec = cursor;
    const endSec = startSec + onsetDur + vowelDur + codaDur;
    planned.push({
      token: tok,
      startSec,
      onsetDurSec: onsetDur,
      vowelDurSec: vowelDur,
      codaDurSec: codaDur,
      endSec,
    });
    cursor = endSec + tok.pauseSec / Math.max(0.8, speed * 0.9);
  }

  const totalDurSec = Math.max(0.45, cursor + tailEffectSec);
  const totalSamples = Math.ceil(totalDurSec * sr);
  const pcm = new Float32Array(totalSamples);
  const rand = seededNoise(
    req.text.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) + Math.round(baseF0 * 10)
  );

  const visemeCues: VoiceVisemeCue[] = [];
  for (const p of planned) {
    if (p.token.onsetConsonant) {
      visemeCues.push({
        startSec: Number(p.startSec.toFixed(3)),
        endSec: Number((p.startSec + p.onsetDurSec).toFixed(3)),
        viseme: consonantToViseme(p.token.onsetConsonant),
        strength: 0.72,
        syllable: p.token.onsetConsonant,
      });
    }
    visemeCues.push({
      startSec: Number((p.startSec + p.onsetDurSec).toFixed(3)),
      endSec: Number((p.startSec + p.onsetDurSec + p.vowelDurSec).toFixed(3)),
      viseme: p.token.viseme,
      strength: p.token.stressed ? 0.96 : 0.78,
      syllable: p.token.text,
    });
  }

  if (preBreathSec > 0.08) {
    const breathN = Math.min(totalSamples, Math.floor(preBreathSec * sr));
    const breathFilter = new ResonatorFilter();
    breathFilter.configure(1250 * tract, 480, sr);
    for (let i = 0; i < breathN; i++) {
      const u = i / breathN;
      const env = Math.sin(u * Math.PI) * (req.reactionEffect === 'suspiro' ? 0.28 : 0.14);
      pcm[i] = breathFilter.process(rand()) * env;
    }
  }

  const f1 = new ResonatorFilter();
  const f2 = new ResonatorFilter();
  const f3 = new ResonatorFilter();
  const fricFilter = new ResonatorFilter();
  let glottalPhase = 0;
  let lastVowel = SPANISH_VOWEL_FORMANTS.a!;

  const speechSpan = Math.max(0.25, cursor - preBreathSec);

  for (let pIdx = 0; pIdx < planned.length; pIdx++) {
    const seg = planned[pIdx]!;
    const targetVowel = SPANISH_VOWEL_FORMANTS[seg.token.vowel ?? 'a'] ?? SPANISH_VOWEL_FORMANTS.a!;
    const sStart = Math.floor(seg.startSec * sr);
    const sEnd = Math.min(totalSamples, Math.floor(seg.endSec * sr));
    const nSeg = Math.max(1, sEnd - sStart);
    const onsetSamples = Math.floor(seg.onsetDurSec * sr);
    const vowelEndSamples = Math.floor((seg.onsetDurSec + seg.vowelDurSec) * sr);

    const isFricOnset = /[sfzxjch]/.test(seg.token.onsetConsonant);
    const isPlosiveOnset = /[ptkbdg]/.test(seg.token.onsetConsonant);
    const isNasalOnset = /[mnñ]/.test(seg.token.onsetConsonant);
    const isSibilantCoda = /[szx]/.test(seg.token.codaConsonant);

    fricFilter.configure(
      seg.token.onsetConsonant.includes('s') ? 4600 : seg.token.onsetConsonant.includes('ch') ? 3200 : 2400,
      900,
      sr
    );

    for (let k = 0; k < nSeg; k++) {
      const idx = sStart + k;
      if (idx >= totalSamples) break;
      const tGlobal = idx / sr;
      const uLine = Math.max(0, Math.min(1, (tGlobal - preBreathSec) / speechSpan));
      const uSeg = k / nSeg;

      let pitchSemis = 0;
      if (isQuestion) {
        pitchSemis += uLine < 0.7 ? -0.5 + Math.sin(uLine * Math.PI * 1.4) * 1.1 : (uLine - 0.7) * 14.0;
      } else if (isExclamation) {
        pitchSemis += 2.2 - uLine * 3.0;
      } else {
        pitchSemis += 0.9 - uLine * 2.6;
      }
      if (seg.token.stressed) {
        pitchSemis += Math.sin(uSeg * Math.PI) * (profile.expressiveness * 0.42);
      }
      if (emotionMeta.contourStyle === 'strain') {
        pitchSemis += Math.sin(tGlobal * 26) * 0.35;
      } else if (emotionMeta.contourStyle === 'laugh') {
        pitchSemis += Math.sin(tGlobal * 18) * 1.4;
      } else {
        pitchSemis += Math.sin(tGlobal * 5.6) * 0.18;
      }

      const f0 = Math.max(62, baseF0 * Math.pow(2, pitchSemis / 12));
      glottalPhase += f0 / sr;
      if (glottalPhase >= 1) glottalPhase -= 1;

      const openFrac = 0.62;
      let glottal = 0;
      if (glottalPhase < openFrac) {
        const g = glottalPhase / openFrac;
        glottal = 0.5 * (1 - Math.cos(Math.PI * g)) - 0.32;
      } else {
        const g = (glottalPhase - openFrac) / (1 - openFrac);
        glottal = Math.cos(Math.PI * 0.5 * g) * 0.68 - 0.32;
      }
      const noise = rand();
      const breathMix = Math.min(0.45, profile.breathiness + emotionMeta.breathBonus);
      const raspWave = profile.rasp > 0 ? Math.sin(glottalPhase * Math.PI * 6) * profile.rasp * 0.25 : 0;
      const excitation = glottal * (1 - breathMix * 0.35) + raspWave + noise * breathMix * 0.42;

      const coart = Math.min(1, k / Math.max(1, onsetSamples + Math.floor(0.032 * sr)));
      const cf1v = (lastVowel.f1 + (targetVowel.f1 - lastVowel.f1) * coart) * tract;
      const cf2v = (lastVowel.f2 + (targetVowel.f2 - lastVowel.f2) * coart) * tract;
      const cf3v = (lastVowel.f3 + (targetVowel.f3 - lastVowel.f3) * coart) * tract;

      if (k % 24 === 0) {
        f1.configure(cf1v, targetVowel.bw1, sr);
        f2.configure(cf2v, targetVowel.bw2, sr);
        f3.configure(cf3v, targetVowel.bw3, sr);
      }

      let env = 1;
      let fricAmp = 0;
      if (k < onsetSamples) {
        const ou = k / Math.max(1, onsetSamples);
        if (isPlosiveOnset) {
          env = ou < 0.65 ? 0.08 : (ou - 0.65) / 0.35;
          fricAmp = ou > 0.6 && ou < 0.85 ? 0.55 : 0;
        } else if (isFricOnset) {
          env = 0.22 + 0.78 * ou;
          fricAmp = 0.42 * (1 - ou * 0.5);
        } else if (isNasalOnset) {
          env = 0.45 + 0.55 * ou;
        } else {
          env = 0.3 + 0.7 * ou;
        }
      } else if (k > vowelEndSamples) {
        const cu = (k - vowelEndSamples) / Math.max(1, nSeg - vowelEndSamples);
        env = Math.max(0.05, 1 - cu * 0.85);
        if (isSibilantCoda) fricAmp = 0.34 * Math.sin(cu * Math.PI);
      } else {
        const vu = (k - onsetSamples) / Math.max(1, vowelEndSamples - onsetSamples);
        env = 0.82 + 0.18 * Math.sin(vu * Math.PI);
      }

      if (seg.token.stressed) env *= 1.15;

      const voiced =
        f1.process(excitation) * 0.66 +
        f2.process(excitation) * 0.46 +
        f3.process(excitation) * 0.24;
      const unvoiced = fricAmp > 0 ? fricFilter.process(noise) * fricAmp : 0;

      pcm[idx] += (voiced * env + unvoiced) * 0.52 * emotionMeta.energyMul * req.volume;
    }

    lastVowel = targetVowel;
  }

  if (req.reactionEffect === 'risa_corta' || req.reactionEffect === 'quejido') {
    const startIdx = Math.min(totalSamples - 1, Math.floor(cursor * sr));
    const tailN = totalSamples - startIdx;
    const isLaugh = req.reactionEffect === 'risa_corta';
    f1.configure(isLaugh ? 680 * tract : 420 * tract, 100, sr);
    f2.configure(isLaugh ? 1450 * tract : 1080 * tract, 130, sr);
    for (let k = 0; k < tailN; k++) {
      const u = k / Math.max(1, tailN);
      const pulseEnv = isLaugh
        ? Math.max(0, Math.sin(u * Math.PI * 3.5)) * (1 - u * 0.45)
        : Math.sin(u * Math.PI);
      const f0 = baseF0 * (isLaugh ? 1.18 - u * 0.22 : 0.86 - u * 0.14);
      glottalPhase = (glottalPhase + f0 / sr) % 1;
      const g = Math.sin(glottalPhase * Math.PI * 2) * 0.6 + rand() * 0.28;
      const out = (f1.process(g) * 0.6 + f2.process(g) * 0.35) * pulseEnv * 0.45 * req.volume;
      pcm[startIdx + k] += out;
    }
  }

  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]!);
    if (a > peak) peak = a;
  }
  const targetPeak = Math.min(0.92, 0.78 * Math.max(0.3, Math.min(1.3, req.volume)));
  if (peak > 1e-4) {
    const gain = Math.min(3.5, targetPeak / peak);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.tanh(pcm[i]! * gain);
    }
  }

  return {
    requestId: req.id,
    characterId: req.characterId,
    profileId: profile.id,
    text: req.text,
    engine: 'formant_es_mx_v1',
    sampleRate: sr,
    durationSec: Number(totalDurSec.toFixed(3)),
    pcm,
    visemeCues,
    lipSyncMethod: 'syllable_alignment',
    exportableToVideo: true,
    honestNotice:
      'Voice Engine 1.0 Original (legado): síntesis silábica paralela conservada para historial y comparación A/B.',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Primary dispatcher: uses Voice Engine 2.0 (`synthesizeSpanishVoiceV11` + DSP FX) by default,
 * or routes to legacy v1.0 when `req.engine === 'formant_es_mx_v1'`.
 * Supports `[pausa]` and `[respiro]` inline markers and intensity/expressiveness overrides.
 */
/** Perfiles que deben conservar su carácter artificial (criaturas, robots, entidades, objetos). */
export function isVoiceV2HumanProfile(profile: VoiceCharacterProfile): boolean {
  if (profile.voiceSystem === 'creature') return false;
  const cat = profile.category ?? 'humanas';
  return cat === 'humanas' || cat === 'narradores';
}

export function synthesizeSpanishFormantVoice(
  req: VoiceGenerationRequest,
  customProfile?: VoiceCharacterProfile
): GeneratedVoiceAsset {
  if (req.engine === 'formant_es_mx_v2') {
    const v2Profile = customProfile ?? getVoiceProfileById(req.profileId || req.characterId);
    const withExpr: VoiceCharacterProfile =
      typeof req.expressivenessOverride === 'number'
        ? { ...v2Profile, expressiveness: req.expressivenessOverride }
        : v2Profile;
    if (isVoiceV2HumanProfile(withExpr)) {
      return synthesizeHumanVoiceV2(req, withExpr);
    }
    // Criaturas / robots / entidades: se preserva intencionalmente su motor artificial 1.1.
    return synthesizeSpanishFormantVoice({ ...req, engine: 'formant_es_mx' }, customProfile);
  }
  const normalizedText = req.text
    .replace(/\[pausa\]/gi, '… ')
    .replace(/\[respiro\]/gi, ', ');
  const baseProfile = customProfile ?? getVoiceProfileById(req.profileId || req.characterId);
  const effectiveProfile: VoiceCharacterProfile =
    typeof req.expressivenessOverride === 'number'
      ? { ...baseProfile, expressiveness: req.expressivenessOverride }
      : baseProfile;
  const effectiveVolume =
    typeof req.intensity === 'number'
      ? Math.max(0.2, Math.min(1.5, req.volume * req.intensity))
      : req.volume;
  const preparedReq: VoiceGenerationRequest = {
    ...req,
    text: normalizedText,
    volume: effectiveVolume,
    preBreathSec:
      req.preBreathSec ??
      (/\[respiro\]/i.test(req.text) ? 0.24 : undefined),
  };
  if (preparedReq.engine === 'formant_es_mx_v1') {
    return synthesizeSpanishVoiceV1Legacy(preparedReq, effectiveProfile);
  }
  // ENTIDAD-01 preserves the authentic uncanny original Mateo v1.0 acoustic foundation
  // blended with phonetic clarity and full Creature DSP effects!
  if (effectiveProfile.preserveOriginalEerieCore) {
    const legacyCore = synthesizeSpanishVoiceV1Legacy(preparedReq, {
      ...effectiveProfile,
      defaultEffects: undefined,
    });
    const cascadeClean = synthesizeSpanishVoiceV11(
      { ...preparedReq, effects: undefined },
      { ...effectiveProfile, defaultEffects: undefined }
    );
    const sr = VOICE_SAMPLE_RATE;
    const len = Math.max(legacyCore.pcm?.length ?? 0, cascadeClean.pcm?.length ?? 0);
    const blended = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const a = legacyCore.pcm && i < legacyCore.pcm.length ? legacyCore.pcm[i]! : 0;
      const b = cascadeClean.pcm && i < cascadeClean.pcm.length ? cascadeClean.pcm[i]! : 0;
      // 62% original uncanny v1.0 Mateo core + 38% crisp phonetic articulation
      blended[i] = a * 0.62 + b * 0.38;
    }
    const emotionMeta = VOICE_EMOTIONS.find((e) => e.id === preparedReq.emotion);
    const mergedFx: Partial<VocalEffectsConfig> = {
      ...DEFAULT_VOCAL_EFFECTS,
      ...(effectiveProfile.defaultEffects ?? {}),
      ...(emotionMeta?.progressiveDistortion
        ? { progressiveDistortion: emotionMeta.progressiveDistortion }
        : {}),
      ...(preparedReq.effects ?? {}),
    };
    const finalPcm = applyVocalEffectsChain(blended, sr, mergedFx);
    return {
      ...cascadeClean,
      pcm: finalPcm,
      durationSec: Number((finalPcm.length / sr).toFixed(3)),
      honestNotice:
        'ENTIDAD-01 (Creature Voice Engine V1.0): preserva el timbre artificial inquietante original de Mateo (Voice 1.0) combinado con articulación fonémica y cadena DSP sobrenatural.',
    };
  }
  return synthesizeSpanishVoiceV11(preparedReq, effectiveProfile);
}

const voiceSynthesisCache = new Map<string, GeneratedVoiceAsset>();
const MAX_VOICE_CACHE = 48;

export function synthesizeSpanishVoiceCached(
  req: VoiceGenerationRequest,
  customProfile?: VoiceCharacterProfile
): GeneratedVoiceAsset {
  const resolved = customProfile ?? getVoiceProfileById(req.profileId || req.characterId);
  const key = JSON.stringify({
    profileId: resolved.id,
    basePitch: resolved.basePitchHz,
    tract: resolved.tractScale,
    baseSpeed: resolved.baseSpeed,
    text: req.text,
    engine: req.engine,
    emotion: req.emotion,
    speed: Number(req.speed.toFixed(2)),
    pitch: Number(req.pitchShiftSemitones.toFixed(1)),
    vol: Number(req.volume.toFixed(2)),
    intensity: req.intensity ?? 1,
    level: req.emotionIntensity ?? null,
    pause: req.pauseScale ?? 1,
    breathiness: resolved.breathiness,
    rasp: resolved.rasp,
    depth: resolved.depthBias ?? null,
    energy: resolved.energyBias ?? null,
    expr: req.expressivenessOverride ?? resolved.expressiveness ?? null,
    fx: req.effects ?? null,
    rx: req.reactionEffect ?? 'none',
  });
  const hit = voiceSynthesisCache.get(key);
  if (hit) return hit;
  const generated = synthesizeSpanishFormantVoice(req, customProfile);
  voiceSynthesisCache.set(key, generated);
  if (voiceSynthesisCache.size > MAX_VOICE_CACHE) {
    const oldest = voiceSynthesisCache.keys().next().value;
    if (oldest) voiceSynthesisCache.delete(oldest);
  }
  return generated;
}

/**
 * Generates lip-sync viseme cues from an imported real audio buffer using RMS amplitude envelope.
 * Honestly tagged as `audio_amplitude_approx`.
 */
export function buildAmplitudeVisemeCues(
  pcm: Float32Array,
  sampleRate: number,
  windowSec = 0.06
): VoiceVisemeCue[] {
  const step = Math.max(1, Math.floor(sampleRate * windowSec));
  const cues: VoiceVisemeCue[] = [];
  for (let i = 0; i < pcm.length; i += step) {
    let sumSq = 0;
    const end = Math.min(pcm.length, i + step);
    for (let j = i; j < end; j++) {
      const s = pcm[j]!;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - i));
    let viseme: HumanVisemeId = 'silencio';
    let strength = 0;
    if (rms > 0.24) {
      viseme = 'A';
      strength = Math.min(1, rms * 2.2);
    } else if (rms > 0.13) {
      viseme = 'O';
      strength = Math.min(0.9, rms * 2.8);
    } else if (rms > 0.055) {
      viseme = 'E';
      strength = Math.min(0.75, rms * 3.6);
    } else if (rms > 0.022) {
      viseme = 'MBP';
      strength = 0.45;
    }
    cues.push({
      startSec: Number((i / sampleRate).toFixed(3)),
      endSec: Number((end / sampleRate).toFixed(3)),
      viseme,
      strength,
      syllable: '~',
    });
  }
  return cues;
}

export function sampleVoiceVisemeAt(
  cues: readonly VoiceVisemeCue[],
  localTimeSec: number
): { viseme: HumanVisemeId; strength: number } {
  if (localTimeSec < 0 || cues.length === 0) {
    return { viseme: 'silencio', strength: 0 };
  }
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i]!;
    if (localTimeSec >= c.startSec && localTimeSec <= c.endSec) {
      const span = Math.max(0.01, c.endSec - c.startSec);
      const u = (localTimeSec - c.startSec) / span;
      const env = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
      return {
        viseme: c.viseme,
        strength: Math.min(1, c.strength * (0.45 + 0.55 * env)),
      };
    }
  }
  return { viseme: 'silencio', strength: 0 };
}

export function previewWebSpeechVoice(
  req: VoiceGenerationRequest,
  profile?: VoiceCharacterProfile
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(req.text);
    utter.lang = 'es-MX';
    const prof = profile ?? getVoiceProfileById(req.profileId || req.characterId);
    const voices = window.speechSynthesis.getVoices();
    const esVoice =
      voices.find((v) => /es[-_]MX/i.test(v.lang)) ??
      voices.find((v) => /^es/i.test(v.lang)) ??
      null;
    if (esVoice) utter.voice = esVoice;
    utter.rate = Math.max(0.5, Math.min(2.0, req.speed * prof.baseSpeed));
    const pitchNorm = (prof.basePitchHz / 135) * Math.pow(2, req.pitchShiftSemitones / 12);
    utter.pitch = Math.max(0.5, Math.min(1.8, pitchNorm));
    utter.volume = Math.max(0, Math.min(1, req.volume));
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function encodePcmToWavBlob(
  channels: Float32Array[],
  sampleRate: number
): Blob {
  const numChannels = Math.max(1, Math.min(2, channels.length));
  const length = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch]?.[i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

const VOICE_CLIPS_STORAGE_KEY = 'pedro_unified_voice_studio_clips_v1';

export function loadSavedVoiceClips(): SavedVoiceClipRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VOICE_CLIPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVoiceClipRecord(record: SavedVoiceClipRecord): SavedVoiceClipRecord[] {
  const list = loadSavedVoiceClips().filter((c) => c.id !== record.id);
  const next = [record, ...list].slice(0, 60);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(VOICE_CLIPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota issues gracefully
    }
  }
  return next;
}

export function deleteSavedVoiceClip(id: string): SavedVoiceClipRecord[] {
  const next = loadSavedVoiceClips().filter((c) => c.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(VOICE_CLIPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}
