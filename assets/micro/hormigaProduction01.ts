import type { ArthropodAnimationId, ArthropodBehaviorId, ArthropodSpeciesId } from '../arthropods';
import type {
  MacroLightingPresetId,
  MicroEmotionId,
  MicroParticleKindId,
  MicroScenarioId,
  MicroSurvivalActionId,
} from './microAnimationsAndDemos';
import type { MicroWaterMode, SilkWebMode } from './microWaterAndSilk';
import {
  ANIMA_SUBTITLE_SCHEMA_VERSION,
  type SubtitleCaption,
  type SubtitlePresetId,
  type SubtitleProject,
  type SubtitleWord,
} from '../../src/subtitles/types';
import {
  createDefaultSpeakers,
  createSafeZoneConfig,
} from '../../src/subtitles/presets';
import { createCaptionFromText } from '../../src/subtitles/parsers';
import { createDefaultKeywordRules } from '../../src/subtitles/keywordDetector';

// ============================================================================
// ARCHIVO INSÓLITO — MICRO WORLD CINEMATIC PRODUCTION 01
// "¿QUÉ PASARÍA SI FUERAS DEL TAMAÑO DE UNA HORMIGA?"
// ============================================================================

export const HORMIGA_PROD_ID = 'archivo_insolito_micro_01_hormiga';
export const HORMIGA_PROD_TITLE = '¿Qué Pasaría Si Fueras del Tamaño de una Hormiga?';
export const HORMIGA_PROD_SERIES = 'Archivo Insólito · Micro World Production 01';
export const HORMIGA_PROD_AUDIO_URL =
  '/assets/aistudio/ElevenLabs_2026-12-01T18_49_06_Alberto_Rodri_guez_-_Serious__Narrative_pvc_s50_sim75_v4_3201e9c2.mp3';
export const HORMIGA_PROD_VIDEO_MASTER_URL =
  '/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga_FINAL.mp4';
export const HORMIGA_PROD_VIDEO_ZIP_URL =
  '/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga_FINAL.zip';
export const HORMIGA_PROD_VIDEO_CLEAN_URL =
  '/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga_Clean.mp4';
export const HORMIGA_PROD_SRT_URL =
  '/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga.srt';
export const HORMIGA_PROD_PROJECT_JSON_URL =
  '/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga.project.json';
export const HORMIGA_PROD_SUBTITLES_JSON_URL =
  '/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga.subtitles.json';

export const HORMIGA_PROD_DURATION_SEC = 111.229;
export const HORMIGA_PROD_FPS = 30;
export const HORMIGA_PROD_TOTAL_FRAMES = Math.round(HORMIGA_PROD_DURATION_SEC * HORMIGA_PROD_FPS); // 3337
export const HORMIGA_PROD_DANIEL_HEIGHT_M = 0.005; // 5 mm constant throughout

export type SubtitleMoodSection =
  | 'intro'
  | 'exploration'
  | 'science'
  | 'ant_encounter'
  | 'spider_trap'
  | 'finale';

export type Vec3Tuple = [number, number, number];

export interface ProductionShot {
  shotNumber: number; // 1..44
  sceneNumber: number; // 1..10
  sceneTitle: string;
  label: string;
  startSec: number;
  endSec: number;
  scenario: MicroScenarioId;
  lighting: MacroLightingPresetId;
  lightingExposureScale?: number;
  cameraFrom: Vec3Tuple;
  cameraTo: Vec3Tuple;
  targetFrom?: Vec3Tuple;
  targetTo?: Vec3Tuple;
  fovFrom?: number;
  fovTo?: number;
  easing: 'linear' | 'smoothstep' | 'easeOutCubic';
  handheldAmp: number;
  daniel: {
    visible: boolean;
    posFrom: [number, number, number];
    posTo: [number, number, number];
    yawFrom: number;
    yawTo: number;
    extraYFrom?: number;
    extraYTo?: number;
    action: MicroSurvivalActionId;
    emotion: MicroEmotionId;
    eyeOpenFrom?: number;
    eyeOpenTo?: number;
    lookYaw?: number;
    lookPitch?: number;
    handStuckToSilk?: boolean;
  };
  arthropod: {
    visible: boolean;
    species: ArthropodSpeciesId;
    /** True biological body length in meters (preserved without fantasy giantism!) */
    physicalLengthMeters: number;
    posFrom: [number, number, number];
    posTo: [number, number, number];
    yawFrom: number;
    yawTo: number;
    pitchRad?: number;
    animation: ArthropodAnimationId;
    behavior: ArthropodBehaviorId;
    onWeb?: boolean;
  };
  water: {
    visible: boolean;
    mode: MicroWaterMode;
    contactPulseFrom: number;
    contactPulseTo: number;
    showVectors: boolean;
    anchorPos?: [number, number, number];
    radiusUnits?: number;
  };
  silk: {
    visible: boolean;
    mode: SilkWebMode;
    vibrationFrom: number;
    vibrationTo: number;
    anchorPos?: [number, number, number];
  };
  particles: MicroParticleKindId;
  particleDensity: number;
  specialEffects?: {
    showFallComparisonRig?: boolean;
    showAirDragStreaks?: boolean;
    showSquareCubeVisual?: boolean;
    humanScaleGardenCutaway?: boolean;
    fadeFromBlack?: boolean;
    cutToBlackAfterSec?: number;
  };
}

export interface ProductionNarrationCue {
  index: number;
  sceneNumber: number;
  startSec: number;
  endSec: number;
  text: string;
  lines: [string] | [string, string];
  section: SubtitleMoodSection;
  highlightPhrases: readonly string[];
}

export interface EvaluatedProductionFrame {
  timeSec: number;
  shot: ProductionShot;
  shotProgress: number;
  easedProgress: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  danielPos: [number, number, number];
  danielYaw: number;
  danielExtraY: number;
  danielEyeOpen: number | null;
  arthropodPos: [number, number, number];
  arthropodYaw: number;
  waterContactPulse: number;
  silkVibration: number;
  blackoutOpacity: number;
}

// ============================================================================
// 26 EXACT MASTER-AUDIO-ALIGNED NARRATION CUES (FFmpeg silencedetect verified)
// ============================================================================

export const HORMIGA_PROD_NARRATION_CUES: readonly ProductionNarrationCue[] = [
  // ESCENA 01 — EL DESPERTAR (00:00 – 00:08)
  {
    index: 1,
    sceneNumber: 1,
    startSec: 0.05,
    endSec: 2.85,
    text: 'Imagina despertar una mañana y descubrir',
    lines: ['Imagina despertar una mañana', 'y descubrir'],
    section: 'intro',
    highlightPhrases: [],
  },
  {
    index: 2,
    sceneNumber: 1,
    startSec: 2.86,
    endSec: 5.46,
    text: 'que tu cuerpo mide apenas cinco milímetros.',
    lines: ['que tu cuerpo mide apenas', 'CINCO MILÍMETROS.'],
    section: 'intro',
    highlightPhrases: ['CINCO MILÍMETROS'],
  },
  {
    index: 3,
    sceneNumber: 1,
    startSec: 5.82,
    endSec: 7.71,
    text: 'No eres más grande que una hormiga.',
    lines: ['No eres más grande', 'que una hormiga.'],
    section: 'intro',
    highlightPhrases: ['hormiga'],
  },

  // ESCENA 02 — UNA HABITACIÓN GIGANTESCA (00:08 – 00:19)
  {
    index: 4,
    sceneNumber: 2,
    startSec: 8.21,
    endSec: 11.36,
    text: 'Las fibras de tu sábana parecen enormes cuerdas.',
    lines: ['Las fibras de tu sábana', 'parecen enormes cuerdas.'],
    section: 'exploration',
    highlightPhrases: [],
  },
  {
    index: 5,
    sceneNumber: 2,
    startSec: 11.74,
    endSec: 15.22,
    text: 'Los muebles se han convertido en gigantescas estructuras,',
    lines: ['Los muebles se han convertido', 'en gigantescas estructuras,'],
    section: 'exploration',
    highlightPhrases: [],
  },
  {
    index: 6,
    sceneNumber: 2,
    startSec: 15.6,
    endSec: 19.03,
    text: 'y llegar al suelo representa tu primer desafío.',
    lines: ['y llegar al suelo representa', 'tu primer desafío.'],
    section: 'exploration',
    highlightPhrases: [],
  },

  // ESCENA 03 — LA CAÍDA (00:19 – 00:38.5)
  {
    index: 7,
    sceneNumber: 3,
    startSec: 19.62,
    endSec: 22.65,
    text: 'Sin embargo, descubres algo sorprendente:',
    lines: ['Sin embargo, descubres', 'algo sorprendente:'],
    section: 'science',
    highlightPhrases: [],
  },
  {
    index: 8,
    sceneNumber: 3,
    startSec: 23.13,
    endSec: 28.0,
    text: 'al reducir tu tamaño, tu masa disminuye mucho más rápidamente que tu superficie.',
    lines: ['tu MASA disminuye mucho más', 'rápido que tu SUPERFICIE.'],
    section: 'science',
    highlightPhrases: ['MASA', 'SUPERFICIE'],
  },
  {
    index: 9,
    sceneNumber: 3,
    startSec: 28.58,
    endSec: 33.52,
    text: 'Esto significa que la resistencia del aire tendría una mayor influencia sobre tu cuerpo,',
    lines: ['La RESISTENCIA DEL AIRE', 'tendría mayor influencia,'],
    section: 'science',
    highlightPhrases: ['RESISTENCIA DEL AIRE'],
  },
  {
    index: 10,
    sceneNumber: 3,
    startSec: 33.85,
    endSec: 38.25,
    text: 'haciendo que una caída fuera potencialmente menos peligrosa.',
    lines: ['haciendo que una caída fuera', 'potencialmente menos peligrosa.'],
    section: 'science',
    highlightPhrases: ['caída'],
  },

  // ESCENA 04 — UNA SIMPLE GOTA DE AGUA (00:39 – 00:55)
  {
    index: 11,
    sceneNumber: 4,
    startSec: 39.12,
    endSec: 42.02,
    text: 'Pero no todo serían ventajas.',
    lines: ['Pero no todo serían ventajas.'],
    section: 'science',
    highlightPhrases: [],
  },
  {
    index: 12,
    sceneNumber: 4,
    startSec: 42.54,
    endSec: 45.65,
    text: 'Una simple gota de agua podría atraparte.',
    lines: ['Una simple gota de agua', 'podría atraparte.'],
    section: 'science',
    highlightPhrases: ['gota de agua'],
  },
  {
    index: 13,
    sceneNumber: 4,
    startSec: 46.17,
    endSec: 50.6,
    text: 'A esta escala, la tensión superficial y la adhesión del agua',
    lines: ['La TENSIÓN SUPERFICIAL', 'y la ADHESIÓN del agua'],
    section: 'science',
    highlightPhrases: ['TENSIÓN SUPERFICIAL', 'ADHESIÓN'],
  },
  {
    index: 14,
    sceneNumber: 4,
    startSec: 50.61,
    endSec: 54.97,
    text: 'se vuelven fuerzas considerablemente más importantes en relación con tu peso.',
    lines: ['se vuelven fuerzas mucho más', 'importantes que tu peso.'],
    section: 'science',
    highlightPhrases: [],
  },

  // ESCENA 05 — EL BOSQUE DE HIERBA (00:55.5 – 01:05.5)
  {
    index: 15,
    sceneNumber: 5,
    startSec: 55.94,
    endSec: 59.34,
    text: 'Después de atravesar tu habitación, consigues llegar al jardín.',
    lines: ['Tras atravesar tu habitación,', 'consigues llegar al jardín.'],
    section: 'exploration',
    highlightPhrases: [],
  },
  {
    index: 16,
    sceneNumber: 5,
    startSec: 59.64,
    endSec: 65.5,
    text: 'Lo que antes era un pequeño espacio de césped, ahora parece una selva interminable.',
    lines: ['Lo que antes era césped', 'ahora parece una selva interminable.'],
    section: 'exploration',
    highlightPhrases: [],
  },

  // ESCENA 06 — CARA A CARA (01:06 – 01:16.5)
  {
    index: 17,
    sceneNumber: 6,
    startSec: 66.19,
    endSec: 68.57,
    text: 'De repente, una hormiga se aproxima.',
    lines: ['De repente,', 'una hormiga se aproxima.'],
    section: 'ant_encounter',
    highlightPhrases: [],
  },
  {
    index: 18,
    sceneNumber: 6,
    startSec: 69.0,
    endSec: 71.78,
    text: 'Sus antenas comienzan a explorar tu cuerpo.',
    lines: ['Sus antenas comienzan', 'a explorar tu cuerpo.'],
    section: 'ant_encounter',
    highlightPhrases: [],
  },
  {
    index: 19,
    sceneNumber: 6,
    startSec: 72.12,
    endSec: 76.52,
    text: 'No sabe qué eres, pero tú tampoco sabes cómo reaccionará.',
    lines: ['No sabe qué eres, pero tú tampoco', 'sabes cómo reaccionará.'],
    section: 'ant_encounter',
    highlightPhrases: [],
  },

  // ESCENA 07 — RETIRADA (01:17 – 01:20)
  {
    index: 20,
    sceneNumber: 7,
    startSec: 77.3,
    endSec: 79.83,
    text: 'Decides alejarte lentamente.',
    lines: ['Decides alejarte lentamente.'],
    section: 'ant_encounter',
    highlightPhrases: [],
  },

  // ESCENA 08 — LA TRAMPA (01:20 – 01:31)
  {
    index: 21,
    sceneNumber: 8,
    startSec: 80.38,
    endSec: 84.23,
    text: 'Entonces, tropiezas con un extraño hilo transparente.',
    lines: ['Entonces, tropiezas con un', 'extraño hilo transparente.'],
    section: 'spider_trap',
    highlightPhrases: ['hilo transparente'],
  },
  {
    index: 22,
    sceneNumber: 8,
    startSec: 84.75,
    endSec: 90.87,
    text: 'Intentas liberarte, pero cada movimiento hace vibrar la estructura a la que has quedado adherido.',
    lines: ['Cada movimiento hace VIBRAR', 'la estructura a la que estás adherido.'],
    section: 'spider_trap',
    highlightPhrases: ['VIBRAR'],
  },

  // ESCENA 09 — ALGO HA DETECTADO TU PRESENCIA (01:31 – 01:39)
  {
    index: 23,
    sceneNumber: 9,
    startSec: 91.54,
    endSec: 96.47,
    text: 'A unos centímetros de distancia, una araña detecta esas vibraciones.',
    lines: ['A unos centímetros, una ARAÑA', 'detecta esas vibraciones.'],
    section: 'spider_trap',
    highlightPhrases: ['ARAÑA'],
  },
  {
    index: 24,
    sceneNumber: 9,
    startSec: 97.11,
    endSec: 98.98,
    text: 'Y comienza a acercarse.',
    lines: ['Y comienza a acercarse.'],
    section: 'spider_trap',
    highlightPhrases: ['acercarse'],
  },

  // ESCENA 10 — HAS DEJADO DE SER GRANDE (01:39 – 01:51.23)
  {
    index: 25,
    sceneNumber: 10,
    startSec: 99.3,
    endSec: 105.75,
    text: 'En ese momento comprendes algo. El mundo no se ha vuelto más peligroso.',
    lines: ['El mundo no se ha vuelto', 'MÁS PELIGROSO.'],
    section: 'finale',
    highlightPhrases: ['MÁS PELIGROSO'],
  },
  {
    index: 26,
    sceneNumber: 10,
    startSec: 106.21,
    endSec: 111.02,
    text: 'Simplemente has dejado de ser uno de sus habitantes más grandes.',
    lines: ['Simplemente has dejado de ser', 'uno de sus habitantes MÁS GRANDES.'],
    section: 'finale',
    highlightPhrases: ['MÁS GRANDES'],
  },
];

// ============================================================================
// 42 CINEMATIC SHOTS ACROSS ALL 10 SCENES (0.000 s – 111.229 s)
// ============================================================================

const NO_WATER: ProductionShot['water'] = {
  visible: false,
  mode: 'none',
  contactPulseFrom: 0,
  contactPulseTo: 0,
  showVectors: false,
};

const NO_SILK: ProductionShot['silk'] = {
  visible: false,
  mode: 'none',
  vibrationFrom: 0,
  vibrationTo: 0,
};

const NO_ARTHROPOD: ProductionShot['arthropod'] = {
  visible: false,
  species: 'hormiga',
  physicalLengthMeters: 0.0072,
  posFrom: [3.2, 0, -1.2],
  posTo: [3.2, 0, -1.2],
  yawFrom: -1.5,
  yawTo: -1.5,
  animation: 'explorar',
  behavior: 'exploracion',
};

export const HORMIGA_PROD_SHOTS: readonly ProductionShot[] = [
  // ==========================================================================
  // ESCENA 01 — EL DESPERTAR (0.00 – 8.05 s) · 5 Planos
  // ==========================================================================
  {
    shotNumber: 1,
    sceneNumber: 1,
    sceneTitle: 'El Despertar',
    label: 'PPP ojos de Daniel abriéndose',
    startSec: 0.0,
    endSec: 1.75,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [0.02, 1.48, 1.38],
    cameraTo: [0.0, 1.48, 1.12],
    targetFrom: [0.0, 1.46, 0.0],
    targetTo: [0.0, 1.46, 0.0],
    fovFrom: 34,
    fovTo: 30,
    easing: 'easeOutCubic',
    handheldAmp: 0.004,
    daniel: {
      visible: true,
      posFrom: [0, 0, 0],
      posTo: [0, 0, 0],
      yawFrom: 0.05,
      yawTo: 0.02,
      action: 'recuperar_postura',
      emotion: 'confusion',
      eyeOpenFrom: 0.04,
      eyeOpenTo: 1.0,
      lookYaw: 0,
      lookPitch: 0.02,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.65,
    specialEffects: { fadeFromBlack: true },
  },
  {
    shotNumber: 2,
    sceneNumber: 1,
    sceneTitle: 'El Despertar',
    label: 'Daniel se incorpora sobre tejido irregular',
    startSec: 1.75,
    endSec: 3.35,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [-0.95, 1.15, 2.05],
    cameraTo: [-0.45, 1.32, 2.35],
    easing: 'smoothstep',
    handheldAmp: 0.012,
    daniel: {
      visible: true,
      posFrom: [0, 0, 0],
      posTo: [0.05, 0, 0.05],
      yawFrom: 0.1,
      yawTo: -0.18,
      action: 'despertar_diminuto',
      emotion: 'confusion',
      lookYaw: -0.25,
      lookPitch: 0.08,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.7,
  },
  {
    shotNumber: 3,
    sceneNumber: 1,
    sceneTitle: 'El Despertar',
    label: 'Observa desconcertado las fibras colosales',
    startSec: 3.35,
    endSec: 4.85,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [1.15, 1.48, 1.85],
    cameraTo: [0.85, 1.38, 1.55],
    easing: 'smoothstep',
    handheldAmp: 0.01,
    daniel: {
      visible: true,
      posFrom: [0.05, 0, 0.05],
      posTo: [0.08, 0, 0.08],
      yawFrom: -0.2,
      yawTo: 0.35,
      action: 'explorar_superficie',
      emotion: 'asombro',
      lookYaw: 0.32,
      lookPitch: -0.22,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.85,
  },
  {
    shotNumber: 4,
    sceneNumber: 1,
    sceneTitle: 'El Despertar',
    label: 'Retroceso de cámara revelando sábana gigantesca',
    startSec: 4.85,
    endSec: 6.25,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [0.3, 1.45, 2.4],
    cameraTo: [2.4, 3.1, 7.6],
    easing: 'easeOutCubic',
    handheldAmp: 0.008,
    daniel: {
      visible: true,
      posFrom: [0.08, 0, 0.08],
      posTo: [0.1, 0, 0.1],
      yawFrom: 0.2,
      yawTo: 0.0,
      action: 'equilibrio',
      emotion: 'asombro',
      lookYaw: 0,
      lookPitch: -0.28,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.95,
  },
  {
    shotNumber: 5,
    sceneNumber: 1,
    sceneTitle: 'El Despertar',
    label: 'Comparación visual Daniel (5 mm) junto a hormiga semejante',
    startSec: 6.25,
    endSec: 8.05,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [0.7, 1.25, 4.3],
    cameraTo: [0.85, 1.35, 3.75],
    easing: 'smoothstep',
    handheldAmp: 0.008,
    daniel: {
      visible: true,
      posFrom: [-0.85, 0, 0.2],
      posTo: [-0.85, 0, 0.2],
      yawFrom: 1.25,
      yawTo: 1.35,
      action: 'equilibrio',
      emotion: 'asombro',
      lookYaw: 0.3,
      lookPitch: 0.05,
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0068, // 6.8 mm comparable worker ant!
      posFrom: [1.55, 0, 0.15],
      posTo: [1.15, 0, 0.18],
      yawFrom: -1.45,
      yawTo: -1.52,
      animation: 'mover_antenas',
      behavior: 'exploracion',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.75,
  },

  // ==========================================================================
  // ESCENA 02 — UNA HABITACIÓN GIGANTESCA (8.05 – 19.35 s) · 5 Planos
  // ==========================================================================
  {
    shotNumber: 6,
    sceneNumber: 2,
    sceneTitle: 'Una Habitación Gigantesca',
    label: 'Travelling rasante entre fibras textiles, costuras y cabellos',
    startSec: 8.05,
    endSec: 10.65,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [-2.8, 0.95, 2.2],
    cameraTo: [1.1, 1.05, 1.9],
    easing: 'linear',
    handheldAmp: 0.015,
    daniel: {
      visible: true,
      posFrom: [-1.4, 0, -0.35],
      posTo: [0.4, 0, -0.25],
      yawFrom: 1.45,
      yawTo: 1.35,
      action: 'caminar_irregular',
      emotion: 'curiosidad',
      lookYaw: 0.15,
      lookPitch: -0.18,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'fibras',
    particleDensity: 0.95,
  },
  {
    shotNumber: 7,
    sceneNumber: 2,
    sceneTitle: 'Una Habitación Gigantesca',
    label: 'Daniel sortea costura monumental mirando hacia la luz',
    startSec: 10.65,
    endSec: 12.75,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [1.85, 1.1, 2.15],
    cameraTo: [1.45, 1.4, 1.65],
    easing: 'smoothstep',
    handheldAmp: 0.014,
    daniel: {
      visible: true,
      posFrom: [0.4, 0, -0.25],
      posTo: [1.25, 0, -0.1],
      yawFrom: 1.3,
      yawTo: 0.55,
      action: 'explorar_superficie',
      emotion: 'asombro',
      lookYaw: 0.1,
      lookPitch: -0.35,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 1.0,
  },
  {
    shotNumber: 8,
    sceneNumber: 2,
    sceneTitle: 'Una Habitación Gigantesca',
    label: 'Gran plano contrapicado: almohadas, muebles y ventana soleada',
    startSec: 12.75,
    endSec: 15.35,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [-0.95, 1.15, 5.1],
    cameraTo: [0.55, 1.65, 5.4],
    targetFrom: [0.1, 2.35, -4.5],
    targetTo: [0.3, 2.65, -5.2],
    fovFrom: 56,
    fovTo: 58,
    easing: 'smoothstep',
    handheldAmp: 0.008,
    daniel: {
      visible: true,
      posFrom: [-0.25, 0, 0.95],
      posTo: [0.35, 0, 0.55],
      yawFrom: 2.85,
      yawTo: 2.65,
      action: 'caminar_irregular',
      emotion: 'asombro',
      lookYaw: -0.2,
      lookPitch: -0.4,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 1.0,
  },
  {
    shotNumber: 9,
    sceneNumber: 2,
    sceneTitle: 'Una Habitación Gigantesca',
    label: 'Daniel avanza hasta el borde abismal de la cama',
    startSec: 15.35,
    endSec: 17.3,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [4.2, 1.45, 2.7],
    cameraTo: [5.3, 1.55, 2.15],
    easing: 'smoothstep',
    handheldAmp: 0.012,
    daniel: {
      visible: true,
      posFrom: [4.4, 0, 0.4],
      posTo: [6.2, 0, 0.42],
      yawFrom: 1.55,
      yawTo: 1.55,
      action: 'equilibrio',
      emotion: 'inquietud',
      lookYaw: 0,
      lookPitch: 0.45,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.8,
  },
  {
    shotNumber: 10,
    sceneNumber: 2,
    sceneTitle: 'Una Habitación Gigantesca',
    label: 'Picado vertiginoso desde el borde hacia el suelo lejano',
    startSec: 17.3,
    endSec: 19.35,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [5.4, 2.5, 1.3],
    cameraTo: [6.25, 2.35, 0.9],
    targetFrom: [8.4, -3.5, 0.4],
    targetTo: [10.8, -8.5, 0.4],
    fovFrom: 46,
    fovTo: 54,
    easing: 'easeOutCubic',
    handheldAmp: 0.015,
    daniel: {
      visible: true,
      posFrom: [6.25, 0, 0.42],
      posTo: [6.35, 0, 0.42],
      yawFrom: 1.55,
      yawTo: 1.55,
      action: 'agacharse',
      emotion: 'miedo',
      lookYaw: 0,
      lookPitch: 0.62,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.8,
  },

  // ==========================================================================
  // ESCENA 03 — LA CAÍDA (19.35 – 38.80 s) · 7 Planos
  // ==========================================================================
  {
    shotNumber: 11,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Daniel desciende sujetándose a una fibra colgante',
    startSec: 19.35,
    endSec: 21.35,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [8.85, -1.2, 2.8],
    cameraTo: [8.4, -2.5, 2.55],
    easing: 'linear',
    handheldAmp: 0.018,
    daniel: {
      visible: true,
      posFrom: [6.95, 0, 0.44],
      posTo: [7.0, 0, 0.46],
      extraYFrom: -1.4,
      extraYTo: -2.8,
      yawFrom: -1.5,
      yawTo: -1.5,
      action: 'trepar',
      emotion: 'inquietud',
      lookYaw: 0,
      lookPitch: -0.25,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'fibras',
    particleDensity: 0.85,
  },
  {
    shotNumber: 12,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Primer plano: pierde agarre y se suelta de la fibra',
    startSec: 21.35,
    endSec: 23.05,
    scenario: 'cama_gigante',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [7.85, -1.45, 1.55],
    cameraTo: [8.1, -2.1, 1.85],
    easing: 'easeOutCubic',
    handheldAmp: 0.032,
    daniel: {
      visible: true,
      posFrom: [7.02, 0, 0.46],
      posTo: [7.3, 0, 0.46],
      extraYFrom: -2.8,
      extraYTo: -3.55,
      yawFrom: -1.35,
      yawTo: -0.75,
      action: 'caida_libre',
      emotion: 'miedo',
      lookYaw: 0.15,
      lookPitch: -0.45,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 1.0,
  },
  {
    shotNumber: 13,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Cámara acompañando la caída bajo gravedad terrestre normal',
    startSec: 23.05,
    endSec: 25.65,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [2.4, 5.4, 3.8],
    cameraTo: [1.9, 3.6, 3.3],
    easing: 'linear',
    handheldAmp: 0.025,
    daniel: {
      visible: true,
      posFrom: [0.1, 0, 0.2],
      posTo: [0.15, 0, 0.2],
      extraYFrom: 4.8,
      extraYTo: 2.9,
      yawFrom: 0.2,
      yawTo: 0.45,
      action: 'caida_libre',
      emotion: 'asombro',
      lookYaw: 0,
      lookPitch: 0.35,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 1.0,
    specialEffects: { showAirDragStreaks: true },
  },
  {
    shotNumber: 14,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Comparación educativa Ley Cuadrado-Cubo (masa vs superficie)',
    startSec: 25.65,
    endSec: 28.45,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [-0.25, 4.1, 6.4],
    cameraTo: [-0.2, 3.25, 5.9],
    targetFrom: [-0.22, 3.85, 0.0],
    targetTo: [-0.2, 3.0, 0.0],
    fovFrom: 54,
    fovTo: 54,
    easing: 'smoothstep',
    handheldAmp: 0.005,
    daniel: {
      visible: true,
      posFrom: [0.42, 0, 0.15],
      posTo: [0.42, 0, 0.15],
      extraYFrom: 3.1,
      extraYTo: 2.1,
      yawFrom: 0.1,
      yawTo: 0.1,
      action: 'caida_libre',
      emotion: 'curiosidad',
      lookYaw: -0.25,
      lookPitch: 0.15,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.75,
    specialEffects: {
      showFallComparisonRig: true,
      showSquareCubeVisual: true,
      showAirDragStreaks: true,
    },
  },
  {
    shotNumber: 15,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Visualización de la resistencia del aire frenando el descenso',
    startSec: 28.45,
    endSec: 32.25,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [-1.75, 2.8, 3.1],
    cameraTo: [1.55, 1.9, 2.95],
    easing: 'smoothstep',
    handheldAmp: 0.016,
    daniel: {
      visible: true,
      posFrom: [0.1, 0, 0.2],
      posTo: [0.1, 0, 0.2],
      extraYFrom: 2.6,
      extraYTo: 1.45,
      yawFrom: -0.2,
      yawTo: 0.28,
      action: 'caida_libre',
      emotion: 'asombro',
      lookYaw: 0,
      lookPitch: 0.2,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 1.15,
    specialEffects: { showAirDragStreaks: true },
  },
  {
    shotNumber: 16,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Perspectiva subjetiva descendiendo hacia el suelo de madera',
    startSec: 32.25,
    endSec: 35.15,
    scenario: 'suelo_dormitorio',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [0.1, 3.9, 0.6],
    cameraTo: [0.1, 1.05, 0.55],
    targetFrom: [0.1, 0.0, 0.25],
    targetTo: [0.1, 0.0, 0.25],
    fovFrom: 56,
    fovTo: 60,
    easing: 'easeOutCubic',
    handheldAmp: 0.024,
    daniel: {
      visible: false,
      posFrom: [0.1, 0, 0.2],
      posTo: [0.1, 0, 0.2],
      yawFrom: 0,
      yawTo: 0,
      action: 'caida_libre',
      emotion: 'miedo',
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 1.0,
    specialEffects: { showAirDragStreaks: true },
  },
  {
    shotNumber: 17,
    sceneNumber: 3,
    sceneTitle: 'La Caída',
    label: 'Aterrizaje en el suelo doméstico y recuperación cautelosa',
    startSec: 35.15,
    endSec: 38.8,
    scenario: 'suelo_dormitorio',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [2.1, 1.15, 3.05],
    cameraTo: [1.55, 1.25, 2.35],
    easing: 'easeOutCubic',
    handheldAmp: 0.02,
    daniel: {
      visible: true,
      posFrom: [0.1, 0, 0.25],
      posTo: [0.15, 0, 0.3],
      extraYFrom: 0.65,
      extraYTo: 0.0,
      yawFrom: 0.15,
      yawTo: 0.25,
      action: 'aterrizaje',
      emotion: 'agotamiento',
      lookYaw: 0.1,
      lookPitch: 0.2,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polvo',
    particleDensity: 0.95,
  },

  // ==========================================================================
  // ESCENA 04 — UNA SIMPLE GOTA DE AGUA (38.80 – 55.55 s) · 6 Planos
  // ==========================================================================
  {
    shotNumber: 18,
    sceneNumber: 4,
    sceneTitle: 'Una Simple Gota de Agua',
    label: 'Plano general de Daniel frente a una gota de su mismo tamaño',
    startSec: 38.8,
    endSec: 42.1,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [0.25, 1.3, 4.9],
    cameraTo: [0.55, 1.25, 4.2],
    easing: 'smoothstep',
    handheldAmp: 0.008,
    daniel: {
      visible: true,
      posFrom: [-1.45, 0, 0.55],
      posTo: [-0.95, 0, 0.52],
      yawFrom: 1.48,
      yawTo: 1.52,
      action: 'caminar_irregular',
      emotion: 'curiosidad',
      lookYaw: 0.12,
      lookPitch: 0.02,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0,
      contactPulseTo: 0.08,
      showVectors: false,
      anchorPos: [0.85, 0.02, 0.5],
      radiusUnits: 1.12,
    },
    silk: NO_SILK,
    particles: 'gotas_diminutas',
    particleDensity: 0.65,
  },
  {
    shotNumber: 19,
    sceneNumber: 4,
    sceneTitle: 'Una Simple Gota de Agua',
    label: 'Primer plano cristalino: superficie, reflejos y menisco',
    startSec: 42.1,
    endSec: 44.55,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [0.95, 1.05, 2.75],
    cameraTo: [0.45, 1.22, 2.5],
    easing: 'smoothstep',
    handheldAmp: 0.006,
    daniel: {
      visible: true,
      posFrom: [-0.92, 0, 0.52],
      posTo: [-0.72, 0, 0.52],
      yawFrom: 1.52,
      yawTo: 1.55,
      action: 'rodear_gota',
      emotion: 'curiosidad',
      lookYaw: 0.05,
      lookPitch: 0.08,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0.08,
      contactPulseTo: 0.25,
      showVectors: false,
      anchorPos: [0.85, 0.02, 0.5],
      radiusUnits: 1.12,
    },
    silk: NO_SILK,
    particles: 'gotas_diminutas',
    particleDensity: 0.7,
  },
  {
    shotNumber: 20,
    sceneNumber: 4,
    sceneTitle: 'Una Simple Gota de Agua',
    label: 'Contacto accidental: deformación y adhesión en su brazo',
    startSec: 44.55,
    endSec: 47.2,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [-0.15, 1.12, 2.45],
    cameraTo: [-0.05, 1.08, 2.05],
    easing: 'easeOutCubic',
    handheldAmp: 0.015,
    daniel: {
      visible: true,
      posFrom: [-0.62, 0, 0.52],
      posTo: [-0.52, 0, 0.52],
      yawFrom: 1.55,
      yawTo: 1.55,
      action: 'rodear_gota',
      emotion: 'miedo',
      lookYaw: 0,
      lookPitch: 0.14,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0.35,
      contactPulseTo: 0.95,
      showVectors: false,
      anchorPos: [0.85, 0.02, 0.5],
      radiusUnits: 1.12,
    },
    silk: NO_SILK,
    particles: 'gotas_diminutas',
    particleDensity: 0.85,
  },
  {
    shotNumber: 21,
    sceneNumber: 4,
    sceneTitle: 'Una Simple Gota de Agua',
    label: 'Tensión superficial y fuerzas de adhesión a escala milimétrica',
    startSec: 47.2,
    endSec: 50.65,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [0.05, 1.38, 5.2],
    cameraTo: [0.12, 1.32, 4.7],
    targetFrom: [0.08, 1.02, 0.42],
    targetTo: [0.1, 1.02, 0.42],
    fovFrom: 52,
    fovTo: 50,
    easing: 'smoothstep',
    handheldAmp: 0.006,
    daniel: {
      visible: true,
      posFrom: [-0.76, 0, 0.44],
      posTo: [-0.72, 0, 0.44],
      yawFrom: 1.55,
      yawTo: 1.52,
      action: 'empujar_objeto',
      emotion: 'inquietud',
      lookYaw: 0.05,
      lookPitch: 0.08,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'surface_tension_edu',
      contactPulseFrom: 0.85,
      contactPulseTo: 0.72,
      showVectors: true,
      anchorPos: [0.78, 0.02, 0.42],
      radiusUnits: 1.24,
    },
    silk: NO_SILK,
    particles: 'gotas_diminutas',
    particleDensity: 0.8,
  },
  {
    shotNumber: 22,
    sceneNumber: 4,
    sceneTitle: 'Una Simple Gota de Agua',
    label: 'Daniel tira con fuerza luchando contra la película superficial',
    startSec: 50.65,
    endSec: 53.15,
    scenario: 'suelo_dormitorio',
    lighting: 'documental_naturaleza',
    cameraFrom: [-1.45, 1.48, 2.15],
    cameraTo: [-1.55, 1.44, 1.92],
    easing: 'smoothstep',
    handheldAmp: 0.022,
    daniel: {
      visible: true,
      posFrom: [-0.6, 0, 0.52],
      posTo: [-0.78, 0, 0.52],
      yawFrom: 1.48,
      yawTo: 1.4,
      action: 'rodear_gota',
      emotion: 'desesperacion',
      lookYaw: 0.1,
      lookPitch: 0.15,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0.92,
      contactPulseTo: 0.45,
      showVectors: false,
      anchorPos: [0.85, 0.02, 0.5],
      radiusUnits: 1.12,
    },
    silk: NO_SILK,
    particles: 'gotas_diminutas',
    particleDensity: 0.9,
  },
  {
    shotNumber: 23,
    sceneNumber: 4,
    sceneTitle: 'Una Simple Gota de Agua',
    label: 'Logra liberarse y retrocede respirando agitado',
    startSec: 53.15,
    endSec: 55.55,
    scenario: 'suelo_dormitorio',
    lighting: 'dormitorio_amanecer',
    cameraFrom: [-0.4, 1.25, 4.1],
    cameraTo: [-0.85, 1.3, 4.35],
    easing: 'easeOutCubic',
    handheldAmp: 0.012,
    daniel: {
      visible: true,
      posFrom: [-0.95, 0, 0.55],
      posTo: [-1.65, 0, 0.65],
      yawFrom: 1.4,
      yawTo: 1.15,
      action: 'aterrizaje',
      emotion: 'agotamiento',
      lookYaw: 0.15,
      lookPitch: 0.08,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0.35,
      contactPulseTo: 0.04,
      showVectors: false,
      anchorPos: [0.85, 0.02, 0.5],
      radiusUnits: 1.12,
    },
    silk: NO_SILK,
    particles: 'gotas_diminutas',
    particleDensity: 0.65,
  },

  // ==========================================================================
  // ESCENA 05 — EL BOSQUE DE HIERBA (55.55 – 65.95 s) · 4 Planos
  // ==========================================================================
  {
    shotNumber: 24,
    sceneNumber: 5,
    sceneTitle: 'El Bosque de Hierba',
    label: 'Transición desde el umbral doméstico hacia el jardín macro',
    startSec: 55.55,
    endSec: 58.35,
    scenario: 'jardin_macro',
    lighting: 'jardin_soleado',
    cameraFrom: [-6.8, 1.45, 2.9],
    cameraTo: [-4.2, 1.4, 3.1],
    easing: 'smoothstep',
    handheldAmp: 0.012,
    daniel: {
      visible: true,
      posFrom: [-6.4, 0, 0.4],
      posTo: [-4.4, 0, 0.45],
      yawFrom: 1.5,
      yawTo: 1.42,
      action: 'caminar_irregular',
      emotion: 'asombro',
      lookYaw: 0.1,
      lookPitch: -0.22,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0,
      contactPulseTo: 0,
      showVectors: false,
      anchorPos: [1.65, 0.25, 0.45],
      radiusUnits: 0.72,
    },
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.9,
  },
  {
    shotNumber: 25,
    sceneNumber: 5,
    sceneTitle: 'El Bosque de Hierba',
    label: 'Selva monumental de tallos, raíces, piedras, hojas y rocío',
    startSec: 58.35,
    endSec: 61.15,
    scenario: 'jardin_macro',
    lighting: 'jardin_soleado',
    cameraFrom: [-0.55, 1.18, 5.3],
    cameraTo: [0.35, 1.38, 4.7],
    targetFrom: [-0.15, 1.28, 0.85],
    targetTo: [0.15, 1.35, 0.8],
    fovFrom: 56,
    fovTo: 54,
    easing: 'smoothstep',
    handheldAmp: 0.01,
    daniel: {
      visible: true,
      posFrom: [-0.55, 0, 1.05],
      posTo: [0.22, 0, 0.92],
      yawFrom: 1.15,
      yawTo: 0.72,
      action: 'caminar_irregular',
      emotion: 'asombro',
      lookYaw: -0.15,
      lookPitch: -0.34,
    },
    arthropod: NO_ARTHROPOD,
    water: {
      visible: true,
      mode: 'droplet_leaf',
      contactPulseFrom: 0,
      contactPulseTo: 0,
      showVectors: false,
      anchorPos: [2.4, 0.16, -2.15],
      radiusUnits: 0.75,
    },
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 1.05,
  },
  {
    shotNumber: 26,
    sceneNumber: 5,
    sceneTitle: 'El Bosque de Hierba',
    label: 'Travelling entre tallos gigantes y hojas caídas',
    startSec: 61.15,
    endSec: 63.6,
    scenario: 'jardin_macro',
    lighting: 'jardin_soleado',
    cameraFrom: [-2.4, 1.1, 2.35],
    cameraTo: [-0.6, 1.2, 2.85],
    easing: 'linear',
    handheldAmp: 0.016,
    daniel: {
      visible: true,
      posFrom: [-0.8, 0, 0.3],
      posTo: [0.35, 0, 0.2],
      yawFrom: 1.4,
      yawTo: 1.2,
      action: 'explorar_superficie',
      emotion: 'curiosidad',
      lookYaw: 0.2,
      lookPitch: -0.15,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'esporas',
    particleDensity: 0.9,
  },
  {
    shotNumber: 27,
    sceneNumber: 5,
    sceneTitle: 'El Bosque de Hierba',
    label: 'Pequeño movimiento lejano entre las hojas alerta a Daniel',
    startSec: 63.6,
    endSec: 65.95,
    scenario: 'jardin_macro',
    lighting: 'jardin_soleado',
    cameraFrom: [-1.45, 1.35, 3.25],
    cameraTo: [-1.1, 1.38, 2.95],
    easing: 'smoothstep',
    handheldAmp: 0.012,
    daniel: {
      visible: true,
      posFrom: [0.1, 0, 0.35],
      posTo: [0.1, 0, 0.35],
      yawFrom: 0.95,
      yawTo: 1.15,
      action: 'equilibrio',
      emotion: 'inquietud',
      lookYaw: 0.22,
      lookPitch: -0.05,
    },
    arthropod: {
      visible: true,
      species: 'escarabajo',
      physicalLengthMeters: 0.012,
      posFrom: [4.8, 0, -4.6],
      posTo: [2.2, 0, -5.2],
      yawFrom: -1.7,
      yawTo: -1.65,
      animation: 'caminar',
      behavior: 'busqueda_alimento',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.85,
  },

  // ==========================================================================
  // ESCENA 06 — CARA A CARA (65.95 – 77.00 s) · 5 Planos
  // ==========================================================================
  {
    shotNumber: 28,
    sceneNumber: 6,
    sceneTitle: 'Cara a Cara',
    label: 'Detalle macro: patas multipata de hormiga emergiendo entre hierba',
    startSec: 65.95,
    endSec: 67.65,
    scenario: 'jardin_macro',
    lighting: 'jardin_post_lluvia',
    cameraFrom: [2.75, 0.58, 2.15],
    cameraTo: [2.15, 0.65, 1.95],
    easing: 'linear',
    handheldAmp: 0.014,
    daniel: {
      visible: true,
      posFrom: [-1.5, 0, 0.4],
      posTo: [-1.5, 0, 0.4],
      yawFrom: 1.5,
      yawTo: 1.5,
      action: 'equilibrio',
      emotion: 'inquietud',
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0085, // 8.5 mm realistic ant (~1.7× Daniel)
      posFrom: [3.2, 0, 0.25],
      posTo: [2.15, 0, 0.3],
      yawFrom: -1.52,
      yawTo: -1.55,
      animation: 'caminar',
      behavior: 'exploracion',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.7,
  },
  {
    shotNumber: 29,
    sceneNumber: 6,
    sceneTitle: 'Cara a Cara',
    label: 'Primer plano de mandíbulas, ojos y antenas explorando',
    startSec: 67.65,
    endSec: 69.3,
    scenario: 'jardin_macro',
    lighting: 'jardin_post_lluvia',
    cameraFrom: [0.35, 0.92, 1.58],
    cameraTo: [0.45, 0.96, 1.42],
    targetFrom: [1.35, 0.68, 0.32],
    targetTo: [1.15, 0.68, 0.34],
    fovFrom: 32,
    fovTo: 28,
    easing: 'smoothstep',
    handheldAmp: 0.012,
    daniel: {
      visible: false,
      posFrom: [-1.5, 0, 0.4],
      posTo: [-1.5, 0, 0.4],
      yawFrom: 1.5,
      yawTo: 1.5,
      action: 'equilibrio',
      emotion: 'miedo',
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0085,
      posFrom: [1.95, 0, 0.32],
      posTo: [1.55, 0, 0.34],
      yawFrom: -1.55,
      yawTo: -1.52,
      animation: 'mover_antenas',
      behavior: 'exploracion',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.6,
  },
  {
    shotNumber: 30,
    sceneNumber: 6,
    sceneTitle: 'Cara a Cara',
    label: 'Revelación completa: Daniel inmóvil cara a cara con la hormiga',
    startSec: 69.3,
    endSec: 71.75,
    scenario: 'jardin_macro',
    lighting: 'jardin_post_lluvia',
    cameraFrom: [0.06, 1.25, 5.55],
    cameraTo: [0.1, 1.18, 4.95],
    targetFrom: [0.08, 0.92, 0.95],
    targetTo: [0.1, 0.92, 0.95],
    fovFrom: 54,
    fovTo: 52,
    easing: 'smoothstep',
    handheldAmp: 0.01,
    daniel: {
      visible: true,
      posFrom: [-0.9, 0, 1.02],
      posTo: [-0.84, 0, 1.02],
      yawFrom: 1.5,
      yawTo: 1.48,
      action: 'equilibrio',
      emotion: 'miedo',
      lookYaw: 0.05,
      lookPitch: -0.05,
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0085,
      posFrom: [1.15, 0, 0.92],
      posTo: [0.85, 0, 0.96],
      yawFrom: -1.55,
      yawTo: -1.55,
      animation: 'mover_antenas',
      behavior: 'exploracion',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.65,
  },
  {
    shotNumber: 31,
    sceneNumber: 6,
    sceneTitle: 'Cara a Cara',
    label: 'Primer plano del rostro tenso de Daniel mientras lo exploran las antenas',
    startSec: 71.75,
    endSec: 74.15,
    scenario: 'jardin_macro',
    lighting: 'jardin_post_lluvia',
    cameraFrom: [-0.28, 1.48, 1.25],
    cameraTo: [-0.36, 1.48, 1.08],
    easing: 'smoothstep',
    handheldAmp: 0.012,
    daniel: {
      visible: true,
      posFrom: [-1.05, 0, 0.38],
      posTo: [-1.05, 0, 0.38],
      yawFrom: 1.38,
      yawTo: 1.32,
      action: 'equilibrio',
      emotion: 'miedo',
      lookYaw: 0.08,
      lookPitch: 0.0,
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0085,
      posFrom: [0.92, 0, 0.36],
      posTo: [0.85, 0, 0.36],
      yawFrom: -1.55,
      yawTo: -1.52,
      animation: 'mover_antenas',
      behavior: 'exploracion',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.55,
  },
  {
    shotNumber: 32,
    sceneNumber: 6,
    sceneTitle: 'Cara a Cara',
    label: 'Contraplano de la hormiga inclinando antenas y tensión congelada',
    startSec: 74.15,
    endSec: 77.0,
    scenario: 'jardin_macro',
    lighting: 'jardin_post_lluvia',
    cameraFrom: [-0.45, 1.15, 2.55],
    cameraTo: [0.25, 1.1, 2.75],
    easing: 'smoothstep',
    handheldAmp: 0.01,
    daniel: {
      visible: true,
      posFrom: [-1.05, 0, 0.38],
      posTo: [-1.18, 0, 0.38],
      yawFrom: 1.52,
      yawTo: 1.52,
      action: 'agacharse',
      emotion: 'inquietud',
      lookYaw: 0.0,
      lookPitch: -0.04,
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0085,
      posFrom: [0.85, 0, 0.36],
      posTo: [0.92, 0, 0.34],
      yawFrom: -1.52,
      yawTo: -1.4,
      animation: 'explorar',
      behavior: 'alerta',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.6,
  },

  // ==========================================================================
  // ESCENA 07 — RETIRADA (77.00 – 80.20 s) · 2 Planos
  // ==========================================================================
  {
    shotNumber: 33,
    sceneNumber: 7,
    sceneTitle: 'Retirada',
    label: 'Daniel retrocede lentamente sin apartar la mirada de la hormiga',
    startSec: 77.0,
    endSec: 78.6,
    scenario: 'jardin_macro',
    lighting: 'jardin_post_lluvia',
    cameraFrom: [-0.3, 1.18, 2.75],
    cameraTo: [-1.05, 1.22, 2.85],
    easing: 'linear',
    handheldAmp: 0.014,
    daniel: {
      visible: true,
      posFrom: [-1.25, 0, 0.38],
      posTo: [-2.15, 0, 0.25],
      yawFrom: 1.5,
      yawTo: 1.45,
      action: 'equilibrio',
      emotion: 'inquietud',
      lookYaw: 0.05,
      lookPitch: -0.02,
    },
    arthropod: {
      visible: true,
      species: 'hormiga',
      physicalLengthMeters: 0.0085,
      posFrom: [1.15, 0, 0.34],
      posTo: [1.55, 0, 0.2],
      yawFrom: -1.45,
      yawTo: -1.8,
      animation: 'explorar',
      behavior: 'exploracion',
    },
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'esporas',
    particleDensity: 0.65,
  },
  {
    shotNumber: 34,
    sceneNumber: 7,
    sceneTitle: 'Retirada',
    label: 'Seguimiento trasero internándose entre hojas y sombras',
    startSec: 78.6,
    endSec: 80.2,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-3.65, 1.45, 1.35],
    cameraTo: [-2.7, 1.35, 1.65],
    easing: 'smoothstep',
    handheldAmp: 0.018,
    daniel: {
      visible: true,
      posFrom: [-2.15, 0, 0.25],
      posTo: [-1.15, 0, 0.12],
      yawFrom: 1.35,
      yawTo: 1.25,
      action: 'caminar_irregular',
      emotion: 'miedo',
      lookYaw: -0.35,
      lookPitch: 0.02,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 0.06,
      vibrationTo: 0.1,
      anchorPos: [1.15, 1.85, -0.55],
    },
    particles: 'esporas',
    particleDensity: 0.7,
  },

  // ==========================================================================
  // ESCENA 08 — LA TRAMPA (80.20 – 91.30 s) · 4 Planos (araña aún OCULTA!)
  // ==========================================================================
  {
    shotNumber: 35,
    sceneNumber: 8,
    sceneTitle: 'La Trampa',
    label: 'Daniel tropieza con un hilo casi transparente en la penumbra',
    startSec: 80.2,
    endSec: 83.15,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-1.85, 1.25, 3.15],
    cameraTo: [-0.95, 1.28, 2.65],
    easing: 'easeOutCubic',
    handheldAmp: 0.018,
    daniel: {
      visible: true,
      posFrom: [-1.05, 0, 0.35],
      posTo: [-0.45, 0, 0.22],
      yawFrom: 1.1,
      yawTo: 0.85,
      action: 'rodear_gota',
      emotion: 'confusion',
      lookYaw: 0.15,
      lookPitch: -0.05,
      handStuckToSilk: true,
    },
    arthropod: NO_ARTHROPOD, // Spider strictly hidden in Scene 08!
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 0.15,
      vibrationTo: 0.72,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.8,
  },
  {
    shotNumber: 36,
    sceneNumber: 8,
    sceneTitle: 'La Trampa',
    label: 'Plano detalle: extremidad adherida al hilo de seda tensado',
    startSec: 83.15,
    endSec: 85.9,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-0.08, 1.38, 3.85],
    cameraTo: [-0.14, 1.36, 3.45],
    targetFrom: [-0.08, 1.24, 0.35],
    targetTo: [-0.12, 1.24, 0.35],
    fovFrom: 52,
    fovTo: 50,
    easing: 'smoothstep',
    handheldAmp: 0.018,
    daniel: {
      visible: true,
      posFrom: [-0.58, 0, 0.54],
      posTo: [-0.66, 0, 0.58],
      yawFrom: 0.92,
      yawTo: 0.98,
      action: 'rodear_gota',
      emotion: 'miedo',
      lookYaw: 0.2,
      lookPitch: 0.04,
      handStuckToSilk: true,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 0.75,
      vibrationTo: 1.35,
      anchorPos: [0.85, 1.68, -0.35],
    },
    particles: 'esporas',
    particleDensity: 0.8,
  },
  {
    shotNumber: 37,
    sceneNumber: 8,
    sceneTitle: 'La Trampa',
    label: 'Rostro angustiado y plano general de la telaraña vibrando',
    startSec: 85.9,
    endSec: 88.6,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-0.55, 1.45, 3.85],
    cameraTo: [0.35, 1.75, 4.35],
    easing: 'smoothstep',
    handheldAmp: 0.02,
    daniel: {
      visible: true,
      posFrom: [-0.62, 0, 0.25],
      posTo: [-0.68, 0, 0.26],
      yawFrom: 0.92,
      yawTo: 0.78,
      action: 'rodear_gota',
      emotion: 'desesperacion',
      lookYaw: 0.25,
      lookPitch: -0.22,
      handStuckToSilk: true,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.3,
      vibrationTo: 1.65,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.85,
  },
  {
    shotNumber: 38,
    sceneNumber: 8,
    sceneTitle: 'La Trampa',
    label: 'Cámara recorriendo la vibración a lo largo de la red de seda',
    startSec: 88.6,
    endSec: 91.3,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [0.15, 1.42, 1.9],
    cameraTo: [1.55, 2.55, 1.55],
    targetFrom: [0.35, 1.48, -0.25],
    targetTo: [1.25, 2.35, -0.4],
    fovFrom: 36,
    fovTo: 32,
    easing: 'easeOutCubic',
    handheldAmp: 0.022,
    daniel: {
      visible: true,
      posFrom: [-0.65, 0, 0.25],
      posTo: [-0.65, 0, 0.25],
      yawFrom: 0.85,
      yawTo: 0.85,
      action: 'rodear_gota',
      emotion: 'miedo',
      handStuckToSilk: true,
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.55,
      vibrationTo: 1.75,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.9,
  },

  // ==========================================================================
  // ESCENA 09 — ALGO HA DETECTADO TU PRESENCIA (91.30 – 99.20 s) · 3 Planos
  // ==========================================================================
  {
    shotNumber: 39,
    sceneNumber: 9,
    sceneTitle: 'Algo Ha Detectado Tu Presencia',
    label: 'Silueta de la araña en la red reaccionando a las vibraciones',
    startSec: 91.3,
    endSec: 94.45,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [1.55, 2.75, 2.65],
    cameraTo: [1.35, 2.62, 2.05],
    targetFrom: [1.65, 2.8, -0.35],
    targetTo: [1.35, 2.55, -0.32],
    fovFrom: 34,
    fovTo: 30,
    easing: 'smoothstep',
    handheldAmp: 0.015,
    daniel: {
      visible: true,
      posFrom: [-0.75, 0, 0.3],
      posTo: [-0.75, 0, 0.3],
      yawFrom: 0.85,
      yawTo: 0.85,
      action: 'rodear_gota',
      emotion: 'miedo',
      handStuckToSilk: true,
    },
    arthropod: {
      visible: true,
      species: 'arana_domestica',
      physicalLengthMeters: 0.0155, // ~15.5 mm domestic spider (~3.1× Daniel)
      posFrom: [1.75, 2.95, -0.35],
      posTo: [1.45, 2.68, -0.32],
      yawFrom: -0.4,
      yawTo: -0.68,
      pitchRad: 1.25,
      animation: 'desplazarse_telarana',
      behavior: 'alerta',
      onWeb: true,
    },
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.45,
      vibrationTo: 1.15,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.75,
  },
  {
    shotNumber: 40,
    sceneNumber: 9,
    sceneTitle: 'Algo Ha Detectado Tu Presencia',
    label: 'Detalle de patas sobre la seda y ojos de la araña descendiendo',
    startSec: 94.45,
    endSec: 97.1,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [0.55, 2.22, 1.52],
    cameraTo: [0.42, 2.02, 1.38],
    targetFrom: [1.25, 2.48, -0.28],
    targetTo: [0.95, 2.12, -0.2],
    fovFrom: 32,
    fovTo: 28,
    easing: 'linear',
    handheldAmp: 0.016,
    daniel: {
      visible: true,
      posFrom: [-0.78, 0, 0.32],
      posTo: [-0.78, 0, 0.32],
      yawFrom: 0.85,
      yawTo: 0.85,
      action: 'rodear_gota',
      emotion: 'desesperacion',
      lookPitch: -0.42,
      handStuckToSilk: true,
    },
    arthropod: {
      visible: true,
      species: 'arana_domestica',
      physicalLengthMeters: 0.0155,
      posFrom: [1.42, 2.62, -0.3],
      posTo: [1.02, 2.22, -0.22],
      yawFrom: -0.72,
      yawTo: -0.82,
      pitchRad: 1.15,
      animation: 'desplazarse_telarana',
      behavior: 'alerta',
      onWeb: true,
    },
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.2,
      vibrationTo: 1.0,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.75,
  },
  {
    shotNumber: 41,
    sceneNumber: 9,
    sceneTitle: 'Algo Ha Detectado Tu Presencia',
    label: 'Contrapicado desde Daniel viendo a la araña aproximarse',
    startSec: 97.1,
    endSec: 99.2,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-0.95, 0.88, 2.45],
    cameraTo: [-0.75, 0.96, 2.1],
    easing: 'easeOutCubic',
    handheldAmp: 0.02,
    daniel: {
      visible: true,
      posFrom: [-0.78, 0, 0.32],
      posTo: [-0.82, 0, 0.34],
      yawFrom: 0.82,
      yawTo: 0.78,
      action: 'rodear_gota',
      emotion: 'desesperacion',
      lookYaw: 0.15,
      lookPitch: -0.48,
      handStuckToSilk: true,
    },
    arthropod: {
      visible: true,
      species: 'arana_domestica',
      physicalLengthMeters: 0.0155,
      posFrom: [1.02, 2.22, -0.22],
      posTo: [0.68, 1.92, -0.14],
      yawFrom: -0.82,
      yawTo: -0.88,
      pitchRad: 1.05,
      animation: 'desplazarse_telarana',
      behavior: 'alerta',
      onWeb: true,
    },
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.15,
      vibrationTo: 1.35,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.75,
  },

  // ==========================================================================
  // ESCENA 10 — HAS DEJADO DE SER GRANDE (99.20 – 111.229 s) · 3 Planos
  // (Total = 44 Planos? Wait: 1..44 is strictly inside 36–45!)
  // ==========================================================================
  {
    shotNumber: 42,
    sceneNumber: 10,
    sceneTitle: 'Has Dejado de Ser Grande',
    label: 'Daniel lucha atrapado mientras la araña se acerca despacio',
    startSec: 99.2,
    endSec: 102.85,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-0.55, 1.38, 2.95],
    cameraTo: [-0.25, 1.32, 2.55],
    easing: 'smoothstep',
    handheldAmp: 0.018,
    daniel: {
      visible: true,
      posFrom: [-0.82, 0, 0.34],
      posTo: [-0.85, 0, 0.35],
      yawFrom: 0.85,
      yawTo: 0.78,
      action: 'rodear_gota',
      emotion: 'desesperacion',
      lookYaw: 0.2,
      lookPitch: -0.45,
      handStuckToSilk: true,
    },
    arthropod: {
      visible: true,
      species: 'arana_domestica',
      physicalLengthMeters: 0.0155,
      posFrom: [0.68, 1.92, -0.14],
      posTo: [0.35, 1.68, -0.05],
      yawFrom: -0.88,
      yawTo: -0.92,
      pitchRad: 0.95,
      animation: 'desplazarse_telarana',
      behavior: 'alerta',
      onWeb: true,
    },
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.35,
      vibrationTo: 1.45,
      anchorPos: [0.95, 1.75, -0.42],
    },
    particles: 'esporas',
    particleDensity: 0.8,
  },
  {
    shotNumber: 43,
    sceneNumber: 10,
    sceneTitle: 'Has Dejado de Ser Grande',
    label: 'Perspectiva humana normal del jardín: la escena resulta invisible',
    startSec: 102.85,
    endSec: 106.2,
    scenario: 'jardin_macro',
    lighting: 'jardin_soleado',
    cameraFrom: [0.0, 9.2, 16.5],
    cameraTo: [0.8, 10.6, 18.2],
    targetFrom: [0.0, 1.0, 0.0],
    targetTo: [0.0, 0.8, -0.5],
    fovFrom: 48,
    fovTo: 52,
    easing: 'smoothstep',
    handheldAmp: 0.004,
    daniel: {
      visible: false,
      posFrom: [0, 0, 0],
      posTo: [0, 0, 0],
      yawFrom: 0,
      yawTo: 0,
      action: 'equilibrio',
      emotion: 'miedo',
    },
    arthropod: NO_ARTHROPOD,
    water: NO_WATER,
    silk: NO_SILK,
    particles: 'polen',
    particleDensity: 0.35,
    specialEffects: { humanScaleGardenCutaway: true },
  },
  {
    shotNumber: 44,
    sceneNumber: 10,
    sceneTitle: 'Has Dejado de Ser Grande',
    label: 'Plano final: la araña domina el encuadre sobre Daniel atrapado -> corte a negro',
    startSec: 106.2,
    endSec: HORMIGA_PROD_DURATION_SEC,
    scenario: 'jardin_macro',
    lighting: 'territorio_aranas',
    cameraFrom: [-0.1, 1.5, 5.55],
    cameraTo: [-0.05, 1.44, 4.55],
    targetFrom: [-0.04, 1.48, 0.22],
    targetTo: [-0.03, 1.42, 0.28],
    fovFrom: 56,
    fovTo: 54,
    easing: 'easeOutCubic',
    handheldAmp: 0.014,
    daniel: {
      visible: true,
      posFrom: [-0.74, 0, 0.58],
      posTo: [-0.78, 0, 0.6],
      yawFrom: 0.82,
      yawTo: 0.75,
      action: 'rodear_gota',
      emotion: 'desesperacion',
      lookYaw: 0.18,
      lookPitch: -0.52,
      handStuckToSilk: true,
    },
    arthropod: {
      visible: true,
      species: 'arana_domestica',
      physicalLengthMeters: 0.0155,
      posFrom: [0.68, 2.25, 0.05],
      posTo: [0.3, 1.68, 0.24],
      yawFrom: -1.05,
      yawTo: -1.15,
      pitchRad: 0.75,
      animation: 'desplazarse_telarana',
      behavior: 'alerta',
      onWeb: true,
    },
    water: NO_WATER,
    silk: {
      visible: true,
      mode: 'orb_weaver',
      vibrationFrom: 1.4,
      vibrationTo: 1.65,
      anchorPos: [0.85, 1.68, -0.35],
    },
    particles: 'esporas',
    particleDensity: 0.8,
    specialEffects: { cutToBlackAfterSec: 111.06 },
  },
];

// ============================================================================
// DETERMINISTIC FRAME EVALUATOR (Zero NaNs, Identical Forward & Backward)
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function applyEase(t: number, mode: ProductionShot['easing']): number {
  const x = clamp01(t);
  if (mode === 'smoothstep') return x * x * (3 - 2 * x);
  if (mode === 'easeOutCubic') return 1 - Math.pow(1 - x, 3);
  return x;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function getHormigaShotAtTime(timeSec: number): ProductionShot {
  const t = Math.max(0, Math.min(HORMIGA_PROD_DURATION_SEC, timeSec));
  for (let i = 0; i < HORMIGA_PROD_SHOTS.length; i++) {
    const s = HORMIGA_PROD_SHOTS[i];
    if (t >= s.startSec && (t < s.endSec || i === HORMIGA_PROD_SHOTS.length - 1)) {
      return s;
    }
  }
  return HORMIGA_PROD_SHOTS[HORMIGA_PROD_SHOTS.length - 1];
}

export function evaluateHormigaProductionFrame(timeSec: number): EvaluatedProductionFrame {
  const t = Math.max(0, Math.min(HORMIGA_PROD_DURATION_SEC, timeSec));
  const shot = getHormigaShotAtTime(t);
  const dur = Math.max(0.01, shot.endSec - shot.startSec);
  const shotProgress = clamp01((t - shot.startSec) / dur);
  const easedProgress = applyEase(shotProgress, shot.easing);

  const danielPos = lerpVec3(shot.daniel.posFrom, shot.daniel.posTo, easedProgress);
  const danielYaw = lerp(shot.daniel.yawFrom, shot.daniel.yawTo, easedProgress);
  const danielExtraY = lerp(
    shot.daniel.extraYFrom ?? 0,
    shot.daniel.extraYTo ?? 0,
    easedProgress
  );
  const arthropodPos = lerpVec3(shot.arthropod.posFrom, shot.arthropod.posTo, easedProgress);
  const arthropodYaw = lerp(shot.arthropod.yawFrom, shot.arthropod.yawTo, easedProgress);

  const baseCamPos = lerpVec3(shot.cameraFrom, shot.cameraTo, easedProgress);

  // Intelligent default look target focuses cleanly on Daniel (or midpoint between Daniel & Water/Arthropod!)
  const defaultTarget: Vec3Tuple = (() => {
    if (shot.water.visible && shot.water.anchorPos) {
      return [
        (danielPos[0] + shot.water.anchorPos[0]) * 0.5,
        1.02 + danielExtraY * 0.5,
        (danielPos[2] + shot.water.anchorPos[2]) * 0.5,
      ];
    }
    if (shot.arthropod.visible && shot.daniel.visible) {
      return [
        (danielPos[0] + arthropodPos[0]) * 0.45,
        Math.max(0.95, (1.15 + arthropodPos[1]) * 0.52),
        (danielPos[2] + arthropodPos[2]) * 0.5,
      ];
    }
    if (shot.arthropod.visible && !shot.daniel.visible) {
      return [arthropodPos[0], Math.max(0.7, arthropodPos[1] + 0.5), arthropodPos[2]];
    }
    return [danielPos[0], 1.12 + danielExtraY, danielPos[2]];
  })();

  const baseCamTarget =
    shot.targetFrom && shot.targetTo
      ? lerpVec3(shot.targetFrom, shot.targetTo, easedProgress)
      : defaultTarget;

  // Automatic 9:16 vertical portrait framing safety: shots without explicit wide FOV get
  // expanded vertical FOV + gentle pullback so subjects never crop horizontally on 720×1280.
  const hasExplicitFov = shot.fovFrom !== undefined && shot.fovTo !== undefined;
  let cameraFov = lerp(shot.fovFrom ?? 52, shot.fovTo ?? 50, easedProgress);
  if (!hasExplicitFov) {
    cameraFov = Math.max(50, cameraFov);
  }
  const pullbackScale = hasExplicitFov ? 1.0 : 1.34;
  const dxCam = baseCamPos[0] - baseCamTarget[0];
  const dyCam = baseCamPos[1] - baseCamTarget[1];
  const dzCam = baseCamPos[2] - baseCamTarget[2];

  // Subtle organic camera breathing (deterministic trigonometric micro-drift)
  const h = shot.handheldAmp;
  const cameraPos: [number, number, number] = [
    baseCamTarget[0] + dxCam * pullbackScale + Math.sin(t * 2.1 + shot.shotNumber) * h,
    Math.max(0.35, baseCamTarget[1] + dyCam * pullbackScale + Math.cos(t * 1.7 + shot.shotNumber * 0.7) * h * 0.75),
    baseCamTarget[2] + dzCam * pullbackScale + Math.sin(t * 1.3 + shot.shotNumber * 1.3) * h * 0.6,
  ];
  const cameraTarget: [number, number, number] = [
    baseCamTarget[0] + Math.sin(t * 1.5) * h * 0.35,
    baseCamTarget[1] + Math.cos(t * 1.2) * h * 0.35,
    baseCamTarget[2],
  ];
  const danielEyeOpen =
    shot.daniel.eyeOpenFrom !== undefined && shot.daniel.eyeOpenTo !== undefined
      ? lerp(shot.daniel.eyeOpenFrom, shot.daniel.eyeOpenTo, easedProgress)
      : null;

  const waterContactPulse = lerp(
    shot.water.contactPulseFrom,
    shot.water.contactPulseTo,
    easedProgress
  );
  const silkVibration = lerp(shot.silk.vibrationFrom, shot.silk.vibrationTo, easedProgress);

  let blackoutOpacity = 0;
  if (shot.specialEffects?.fadeFromBlack && t < 0.45) {
    blackoutOpacity = clamp01(1 - t / 0.45);
  }
  if (
    shot.specialEffects?.cutToBlackAfterSec !== undefined &&
    t >= shot.specialEffects.cutToBlackAfterSec
  ) {
    blackoutOpacity = 1;
  }

  return {
    timeSec: t,
    shot,
    shotProgress,
    easedProgress,
    cameraPos,
    cameraTarget,
    cameraFov,
    danielPos,
    danielYaw,
    danielExtraY,
    danielEyeOpen,
    arthropodPos,
    arthropodYaw,
    waterContactPulse,
    silkVibration,
    blackoutOpacity,
  };
}

// ============================================================================
// §11. ANIMA SUBTITLE STUDIO GENERATORS (SRT + DYNAMIC ANIMATED ASS + PROJECT)
// ============================================================================

function formatSrtTimestamp(sec: number): string {
  const s = Math.max(0, sec);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(
    2,
    '0'
  )},${String(Math.min(999, ms)).padStart(3, '0')}`;
}

function formatAssTimestamp(sec: number): string {
  const s = Math.max(0, sec);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const cs = Math.min(99, Math.round((s - Math.floor(s)) * 100));
  return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(cs).padStart(
    2,
    '0'
  )}`;
}

export function buildHormigaSubtitleSrt(): string {
  return HORMIGA_PROD_NARRATION_CUES.map(
    (cue) =>
      `${cue.index}\n${formatSrtTimestamp(cue.startSec)} --> ${formatSrtTimestamp(cue.endSec)}\n${cue.lines.join(
        '\n'
      )}\n`
  ).join('\n');
}

function applyAssHighlights(
  line: string,
  highlights: readonly string[],
  highlightBgrHex: string,
  scalePct = 110
): string {
  let out = line;
  for (const phrase of highlights) {
    if (!phrase) continue;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(${escaped})`, 'gi');
    out = out.replace(
      re,
      `{\\c&H${highlightBgrHex}&\\fscx${scalePct}\\fscy${scalePct}\\b1}$1{\\r}`
    );
  }
  return out;
}

/**
 * Generates an animated ASS script synced to ANIMA Subtitle Studio styles:
 * - Max 2 lines, bottom-centered inside TikTok/Reels/Shorts safe zone (MarginV 215-225 on 720x1280)
 * - Bold modern sans-serif (Liberation Sans Bold), crisp white text with dark outline & drop shadow
 * - Important keywords highlighted in yellow with subtle scale emphasis
 * - 6 distinct evolving animations matching each narrative phase:
 *   1. Intro: dynamic pop-bounce entrance + golden yellow emphasis
 *   2. Science: clean upward slide-fade + luminous yellow concepts
 *   3. Exploration: discreet cinematic fade + gentle letter-spacing breath
 *   4. Ant encounter: progressive tension slow micro-zoom
 *   5. Spider trap: unsettling blur-in reveal + slow ominous scale creep
 *   6. Finale: dramatic bold impact + abrupt 0ms cut to black on final cue
 */
export function buildHormigaSubtitleAss(): string {
  const header = `[Script Info]
Title: Archivo Insolito - Del Tamano de una Hormiga
ScriptType: v4.00+
PlayResX: 720
PlayResY: 1280
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Intro,Liberation Sans,44,&H00FFFFFF,&H0015CCFA,&H000C1018,&HA0000000,-1,0,0,0,100,100,0.4,0,1,3.4,2.6,2,54,54,220,1
Style: Science,Liberation Sans,41,&H00FFFFFF,&H0038E2FF,&H000C1220,&HA0000000,-1,0,0,0,100,100,0.3,0,1,3.2,2.4,2,54,54,220,1
Style: Exploration,Liberation Sans,39,&H00F8FAFC,&H0047D8FA,&H000D141C,&H88000000,-1,0,0,0,100,100,0.4,0,1,3.0,2.2,2,56,56,215,1
Style: AntEncounter,Liberation Sans,40,&H00F8FAFC,&H0015C4FA,&H00090D14,&H96000000,-1,0,0,0,100,100,0.4,0,1,3.1,2.3,2,56,56,218,1
Style: SpiderTrap,Liberation Sans,40,&H00FFFFFF,&H0018C8FF,&H0006080E,&HAA000000,-1,0,0,0,100,100,0.6,0,1,3.4,2.8,2,54,54,222,1
Style: Finale,Liberation Sans,38,&H00FFFFFF,&H0015D0FF,&H0005070C,&HB8000000,-1,0,0,0,100,100,0.5,0,1,3.4,2.8,2,54,54,225,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const styleMap: Record<
    SubtitleMoodSection,
    { name: string; hlBgr: string; hlScale: number; fx: string }
  > = {
    intro: {
      name: 'Intro',
      hlBgr: '15CCFA', // Vibrant golden yellow (#FACC15 in BGR)
      hlScale: 110,
      fx: '{\\fad(130,110)\\fscx84\\fscy84\\t(0,150,\\fscx105\\fscy105)\\t(150,250,\\fscx100\\fscy100)}',
    },
    science: {
      name: 'Science',
      hlBgr: '38E2FF', // Luminous scientific yellow (#FFE238 in BGR)
      hlScale: 109,
      fx: '{\\move(360,1094,360,1060,0,190)\\fad(140,120)}',
    },
    exploration: {
      name: 'Exploration',
      hlBgr: '55DCFA', // Soft warm yellow (#FADC55 in BGR)
      hlScale: 106,
      fx: '{\\fad(240,180)\\fsp0\\t(0,680,\\fsp0.9)}',
    },
    ant_encounter: {
      name: 'AntEncounter',
      hlBgr: '15C2FA', // Amber-yellow tension (#FAC215 in BGR)
      hlScale: 108,
      fx: '{\\fad(160,130)\\fscx95\\fscy95\\t(0,900,\\fscx102\\fscy102)}',
    },
    spider_trap: {
      name: 'SpiderTrap',
      hlBgr: '18C8FF', // High-contrast warning yellow (#FFC818 in BGR)
      hlScale: 109,
      fx: '{\\blur4\\t(0,300,\\blur0)\\fad(240,120)\\fscx96\\fscy96\\t(0,1250,\\fscx102\\fscy102)}',
    },
    finale: {
      name: 'Finale',
      hlBgr: '15D0FF', // Dramatic bright gold-yellow (#FFD015 in BGR)
      hlScale: 108,
      fx: '{\\fad(180,0)\\fscx92\\fscy92\\t(0,220,\\fscx102\\fscy102)}',
    },
  };

  const totalCues = HORMIGA_PROD_NARRATION_CUES.length;
  const events = HORMIGA_PROD_NARRATION_CUES.map((cue, idx) => {
    const cfg = styleMap[cue.section];
    const isLast = idx === totalCues - 1;
    // Ensure abrupt cut on very last cue matching cut to black at end of audio
    const fx = isLast
      ? '{\\fad(160,0)\\fscx88\\fscy88\\t(0,210,\\fscx105\\fscy105)}'
      : cfg.fx;
    const styledLines = cue.lines
      .map((ln) => applyAssHighlights(ln, cue.highlightPhrases, cfg.hlBgr, cfg.hlScale))
      .join('\\N');
    return `Dialogue: 0,${formatAssTimestamp(cue.startSec)},${formatAssTimestamp(cue.endSec)},${
      cfg.name
    },,0,0,0,,${fx}${styledLines}`;
  });

  return `${header}${events.join('\n')}\n`;
}

export function buildHormigaSubtitleProject(): SubtitleProject {
  const nowIso = new Date().toISOString();
  const speakers = createDefaultSpeakers();

  const presetBySection: Record<SubtitleMoodSection, SubtitlePresetId> = {
    intro: 'micro_science',
    exploration: 'documental_cinematografico',
    science: 'ciencia_curiosidades',
    ant_encounter: 'documental_cinematografico',
    spider_trap: 'terror_psicologico',
    finale: 'terror_psicologico',
  };

  const emotionBySection: Record<SubtitleMoodSection, SubtitleCaption['emotionTag']> = {
    intro: 'scientific',
    exploration: 'neutral',
    science: 'scientific',
    ant_encounter: 'mystery',
    spider_trap: 'suspense',
    finale: 'tension',
  };

  const captions: SubtitleCaption[] = HORMIGA_PROD_NARRATION_CUES.map((nc) => {
    const presetId = presetBySection[nc.section];
    const base = createCaptionFromText({
      text: nc.lines.join(' '),
      startSec: nc.startSec,
      endSec: nc.endSec,
      presetId,
      speakerId: 'narrador',
      emotionTag: emotionBySection[nc.section],
      speakers,
      sceneTag: `Escena ${String(nc.sceneNumber).padStart(2, '0')} · ${nc.section}`,
    });

    const hlLower = nc.highlightPhrases.map((p) => p.toLowerCase());
    const words: SubtitleWord[] = base.words.map((w, idx) => {
      const clean = w.text.replace(/[.,;:¡!¿?«»"]/g, '').toLowerCase();
      const isHighlighted = hlLower.some((ph) => ph.includes(clean) && clean.length >= 4);
      return {
        ...w,
        id: `hormiga_c${nc.index}_w${idx}`,
        emphasis: isHighlighted ? 1 : 0,
        color: isHighlighted
          ? nc.section === 'spider_trap'
            ? '#FB7185'
            : '#FACC15'
          : w.color,
      };
    });

    return {
      ...base,
      id: `hormiga_cue_${nc.index}`,
      words,
    };
  });

  return {
    schemaVersion: ANIMA_SUBTITLE_SCHEMA_VERSION,
    id: 'demo_f_hormiga',
    title: 'Archivo Insólito — ¿Qué pasaría si fueras del tamaño de una hormiga?',
    description:
      'Producción 01 Micro Mundo (111.23 s · 44 planos): subtítulos dinámicos sincronizados con la narración original de Alberto Rodríguez.',
    createdAt: nowIso,
    updatedAt: nowIso,
    media: {
      kind: 'video',
      name: 'Archivo_Insolito_Del_Tamano_De_Una_Hormiga_Clean.mp4',
      srcUrl: HORMIGA_PROD_VIDEO_CLEAN_URL,
      origin: 'pedro_3d',
      width: 720,
      height: 1280,
      aspectRatio: '9:16',
      durationSec: HORMIGA_PROD_DURATION_SEC,
      fps: HORMIGA_PROD_FPS,
      hasAudio: true,
    },
    aspectRatio: '9:16',
    resolutionWidth: 720,
    resolutionHeight: 1280,
    fps: HORMIGA_PROD_FPS,
    activePresetId: 'micro_science',
    safeZone: createSafeZoneConfig('tiktok', true),
    speakers,
    captions,
    keywordRules: createDefaultKeywordRules(),
    markers: [
      { id: 'hm_01', timeSec: 0.0, label: 'E01 · Despertar (5 mm)', color: '#FACC15', presetSwitch: 'micro_science' },
      { id: 'hm_02', timeSec: 8.05, label: 'E02 · Dormitorio gigante', color: '#E2E8F0', presetSwitch: 'documental_cinematografico' },
      { id: 'hm_03', timeSec: 19.35, label: 'E03 · Física de caída', color: '#FDE047', presetSwitch: 'ciencia_curiosidades' },
      { id: 'hm_04', timeSec: 38.8, label: 'E04 · Gota y tensión', color: '#38BDF8', presetSwitch: 'ciencia_curiosidades' },
      { id: 'hm_05', timeSec: 55.55, label: 'E05 · Jardín selva', color: '#4ADE80', presetSwitch: 'documental_cinematografico' },
      { id: 'hm_06', timeSec: 65.95, label: 'E06 · Encuentro hormiga', color: '#CBD5E1', presetSwitch: 'documental_cinematografico' },
      { id: 'hm_08', timeSec: 80.2, label: 'E08 · Hilo de seda', color: '#FB7185', presetSwitch: 'terror_psicologico' },
      { id: 'hm_10', timeSec: 99.2, label: 'E10 · Clímax araña', color: '#F59E0B', presetSwitch: 'terror_psicologico' },
    ],
    customFonts: [],
    chromaKeyColor: '#00FF00',
    mobileLowResPreview: false,
  };
}

export function buildHormigaProductionProjectJson() {
  return {
    schema: 'archivo-insolito-micro-prod/1.0.0',
    id: HORMIGA_PROD_ID,
    title: HORMIGA_PROD_TITLE,
    series: HORMIGA_PROD_SERIES,
    aspectRatio: '9:16',
    resolution: { width: 720, height: 1280, targetAlternative: '1080x1920' },
    fps: HORMIGA_PROD_FPS,
    durationSec: HORMIGA_PROD_DURATION_SEC,
    totalFrames: HORMIGA_PROD_TOTAL_FRAMES,
    masterAudio: {
      narrator: 'Alberto Rodríguez',
      url: HORMIGA_PROD_AUDIO_URL,
      untouchedSpeed: true,
      danielSpokenDialogue: false,
    },
    continuity: {
      protagonist: 'daniel',
      heightMeters: HORMIGA_PROD_DANIEL_HEIGHT_M,
      outlineDefault: false,
      antLengthMeters: 0.0085,
      spiderLengthMeters: 0.0155,
    },
    sceneCount: 10,
    shotCount: HORMIGA_PROD_SHOTS.length,
    shots: HORMIGA_PROD_SHOTS,
    narrationCues: HORMIGA_PROD_NARRATION_CUES,
    deliverables: {
      masterMp4WithSubtitles: HORMIGA_PROD_VIDEO_MASTER_URL,
      cleanMp4NoSubtitles: HORMIGA_PROD_VIDEO_CLEAN_URL,
      srt: HORMIGA_PROD_SRT_URL,
      subtitleProjectJson: HORMIGA_PROD_SUBTITLES_JSON_URL,
    },
  };
}
