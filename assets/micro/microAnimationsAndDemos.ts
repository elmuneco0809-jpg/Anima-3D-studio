import type { ArthropodAnimationId, ArthropodBehaviorId, ArthropodSpeciesId } from '../arthropods';
import type { UrbanRigPose } from '../../src/narrative/humanPerformance';
import {
  createNeutralUniversalFacialState,
  type UniversalFacialState,
} from '../../src/facial/facialTypes';
import type { ScalePresetId, ComparisonPresetId } from './microScaleEngine';

// ============================================================================
// §6–§8. SCENARIO & PERFORMANCE PROFILE IDS
// ============================================================================

export type MicroScenarioId =
  | 'cama_gigante'
  | 'suelo_dormitorio'
  | 'bosque_alfombra'
  | 'cocina_gigante'
  | 'bano_gigante'
  | 'jardin_macro'
  | 'hormiguero';

export type GardenSectorId = 'sector_pradera' | 'sector_roca_musgo' | 'sector_charco_hojas';

export type AnthillViewMode = 'cinematic' | 'scientific_cutaway';

export type MicroPerformanceProfileId =
  | 'mobile_preview'
  | 'balanced'
  | 'macro_cinematic_high'
  | 'offline_frame_step';

export interface MicroPerformanceProfile {
  id: MicroPerformanceProfileId;
  label: string;
  summary: string;
  maxPixelRatio: number;
  fiberInstanceCount: number;
  grassInstanceCount: number;
  particleCount: number;
  shadowMapSize: number;
  enableTransmission: boolean;
  renderScaleFactor: number;
}

export const MICRO_PERFORMANCE_PROFILES: Record<MicroPerformanceProfileId, MicroPerformanceProfile> = {
  mobile_preview: {
    id: 'mobile_preview',
    label: 'Mobile Preview (iPhone 11)',
    summary: 'Geometrías instanciadas ligeras y sombras optimizadas para edición fluida en iPhone 11.',
    maxPixelRatio: 1.25,
    fiberInstanceCount: 420,
    grassInstanceCount: 460,
    particleCount: 140,
    shadowMapSize: 512,
    enableTransmission: false,
    renderScaleFactor: 0.78,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    summary: 'Equilibrio entre detalle macroscópico, densidad vegetal y fluidez interactiva.',
    maxPixelRatio: 1.5,
    fiberInstanceCount: 820,
    grassInstanceCount: 920,
    particleCount: 280,
    shadowMapSize: 1024,
    enableTransmission: true,
    renderScaleFactor: 1.0,
  },
  macro_cinematic_high: {
    id: 'macro_cinematic_high',
    label: 'Macro Cinematic High',
    summary: 'Máxima densidad de fibras, hierba, partículas, sombras nítidas y refracción de gotas.',
    maxPixelRatio: 2.0,
    fiberInstanceCount: 1500,
    grassInstanceCount: 1600,
    particleCount: 460,
    shadowMapSize: 2048,
    enableTransmission: true,
    renderScaleFactor: 1.0,
  },
  offline_frame_step: {
    id: 'offline_frame_step',
    label: 'Offline Frame Step',
    summary: 'Avance determinista fotograma a fotograma (cuando se captura vía motor externo o PNG secuencial).',
    maxPixelRatio: 2.0,
    fiberInstanceCount: 1500,
    grassInstanceCount: 1600,
    particleCount: 460,
    shadowMapSize: 2048,
    enableTransmission: true,
    renderScaleFactor: 1.0,
  },
};

export interface GardenProceduralConfig {
  sector: GardenSectorId;
  vegetationDensity: number; // 0.2..1.5
  grassHeight: number; // 0.5..1.8
  moisture: number; // 0..1
  stoneCount: number; // 4..28
  leafDistribution: number; // 0.2..1.5
  terrainRoughness: number; // 0.1..1.5
  insectCount: number; // 1..6
  windIntensity: number; // 0..1.5
  dewAmount: number; // 0..1.5
  timeOfDay: 'amanecer' | 'mediodia' | 'atardecer' | 'post_lluvia';
}

export const DEFAULT_GARDEN_CONFIG: GardenProceduralConfig = {
  sector: 'sector_pradera',
  vegetationDensity: 1.0,
  grassHeight: 1.0,
  moisture: 0.55,
  stoneCount: 12,
  leafDistribution: 1.0,
  terrainRoughness: 0.75,
  insectCount: 3,
  windIntensity: 0.55,
  dewAmount: 0.9,
  timeOfDay: 'mediodia',
};

export interface AnthillConfig {
  viewMode: AnthillViewMode;
  depthLevels: number; // 2..5
  tunnelCount: number; // 3..8
  chamberSize: number; // 0.7..1.4
  antCount: number; // 4..14
  colonyActivity: number; // 0.2..1.5
  includeQueen: boolean;
  lightingIntensity: number; // 0.5..1.6
}

export const DEFAULT_ANTHILL_CONFIG: AnthillConfig = {
  viewMode: 'scientific_cutaway',
  depthLevels: 3,
  tunnelCount: 5,
  chamberSize: 1.0,
  antCount: 7,
  colonyActivity: 0.85,
  includeQueen: true,
  lightingIntensity: 1.0,
};

export interface MicroScenarioMeta {
  id: MicroScenarioId;
  label: string;
  shortLabel: string;
  category: 'domestico' | 'natural' | 'subterraneo';
  summary: string;
  defaultLighting: MacroLightingPresetId;
  defaultCamera: MacroCameraPresetId;
  defaultArthropod: ArthropodSpeciesId;
}

export const MICRO_SCENARIOS: readonly MicroScenarioMeta[] = [
  {
    id: 'cama_gigante',
    label: 'Escenario A — La cama gigantesca',
    shortLabel: 'Cama gigante',
    category: 'domestico',
    summary: 'Fibras textiles entrelazadas, pliegues de sábanas, costuras, cabellos y polvo suspendido.',
    defaultLighting: 'dormitorio_amanecer',
    defaultCamera: 'macro_ras_suelo',
    defaultArthropod: 'hormiga',
  },
  {
    id: 'suelo_dormitorio',
    label: 'Escenario B — Suelo de dormitorio',
    shortLabel: 'Suelo',
    category: 'domestico',
    summary: 'Grietas como barrancos, tablas de madera, moneda monumental, botón, migajas y zapato colosal.',
    defaultLighting: 'dormitorio_amanecer',
    defaultCamera: 'revelacion_monumental',
    defaultArthropod: 'hormiga',
  },
  {
    id: 'bosque_alfombra',
    label: 'Escenario C — Bosque de alfombra',
    shortLabel: 'Alfombra',
    category: 'domestico',
    summary: 'Bosque denso de fibras textiles curvadas con senderos interiores, polvo y objetos caídos.',
    defaultLighting: 'bosque_alfombra',
    defaultCamera: 'seguimiento_fibras',
    defaultArthropod: 'arana_domestica',
  },
  {
    id: 'cocina_gigante',
    label: 'Escenario D — Cocina gigantesca',
    shortLabel: 'Cocina',
    category: 'domestico',
    summary: 'Granos de azúcar cristalinos, migajas, gotas sobre encimera mojada y cubierto reflectante.',
    defaultLighting: 'documental_naturaleza',
    defaultCamera: 'entre_gotas',
    defaultArthropod: 'hormiga',
  },
  {
    id: 'bano_gigante',
    label: 'Escenario E — Baño gigantesco',
    shortLabel: 'Baño',
    category: 'domestico',
    summary: 'Baldosas, juntas profundas, corrientes de agua, espuma, monolito de jabón y desagüe.',
    defaultLighting: 'jardin_post_lluvia',
    defaultCamera: 'entre_gotas',
    defaultArthropod: 'mosca',
  },
  {
    id: 'jardin_macro',
    label: 'Escenario F — Jardín macroscópico',
    shortLabel: 'Jardín',
    category: 'natural',
    summary: 'Hierba individual, tierra irregular, hojas gigantes, piedras con musgo, rocío y artrópodos.',
    defaultLighting: 'jardin_soleado',
    defaultCamera: 'seguimiento_hojas',
    defaultArthropod: 'hormiga',
  },
  {
    id: 'hormiguero',
    label: 'Escenario G — Hormiguero modular',
    shortLabel: 'Hormiguero',
    category: 'subterraneo',
    summary: 'Túneles, cámaras de cría (huevos, larvas, pupas), depósito de alimento, obreras y reina opcional.',
    defaultLighting: 'hormiguero',
    defaultCamera: 'exploracion_subterranea',
    defaultArthropod: 'hormiga',
  },
];

// ============================================================================
// §14. MICRO SURVIVAL ANIMATION PACK (24 Actions + 8 Emotional Performances)
// ============================================================================

export type MicroSurvivalActionId =
  // Locomotion (10)
  | 'caminar_irregular'
  | 'correr_obstaculos'
  | 'saltar'
  | 'trepar'
  | 'descender'
  | 'equilibrio'
  | 'agacharse'
  | 'arrastrarse'
  | 'esconderse'
  | 'sujetarse_superficie'
  // Falls (6)
  | 'perder_equilibrio'
  | 'resbalon'
  | 'caida_libre'
  | 'aterrizaje'
  | 'rodar_aterrizaje'
  | 'recuperar_postura'
  // Environmental interaction (7)
  | 'apartar_fibra'
  | 'empujar_objeto'
  | 'sujetarse_hoja'
  | 'caminar_rama'
  | 'rodear_gota'
  | 'saltar_grieta'
  | 'explorar_superficie'
  // Wake / inspect
  | 'despertar_diminuto';

export type MicroEmotionId =
  | 'asombro'
  | 'confusion'
  | 'miedo'
  | 'inquietud'
  | 'curiosidad'
  | 'alivio'
  | 'agotamiento'
  | 'desesperacion';

export const MICRO_SURVIVAL_ACTIONS: readonly {
  id: MicroSurvivalActionId;
  label: string;
  category: 'locomocion' | 'caidas' | 'interaccion';
}[] = [
  { id: 'despertar_diminuto', label: 'Despertar aturdido', category: 'interaccion' },
  { id: 'caminar_irregular', label: 'Caminar terreno irregular', category: 'locomocion' },
  { id: 'correr_obstaculos', label: 'Correr entre obstáculos', category: 'locomocion' },
  { id: 'saltar', label: 'Saltar', category: 'locomocion' },
  { id: 'trepar', label: 'Trepar', category: 'locomocion' },
  { id: 'descender', label: 'Descender con cuidado', category: 'locomocion' },
  { id: 'equilibrio', label: 'Mantener el equilibrio', category: 'locomocion' },
  { id: 'agacharse', label: 'Agacharse', category: 'locomocion' },
  { id: 'arrastrarse', label: 'Arrastrarse', category: 'locomocion' },
  { id: 'esconderse', label: 'Esconderse detrás de piedra', category: 'locomocion' },
  { id: 'sujetarse_superficie', label: 'Sujetarse a superficie', category: 'locomocion' },
  { id: 'perder_equilibrio', label: 'Perder equilibrio', category: 'caidas' },
  { id: 'resbalon', label: 'Resbalón', category: 'caidas' },
  { id: 'caida_libre', label: 'Caída libre', category: 'caidas' },
  { id: 'aterrizaje', label: 'Aterrizaje', category: 'caidas' },
  { id: 'rodar_aterrizaje', label: 'Rodar al aterrizar', category: 'caidas' },
  { id: 'recuperar_postura', label: 'Recuperar postura', category: 'caidas' },
  { id: 'apartar_fibra', label: 'Apartar una fibra', category: 'interaccion' },
  { id: 'empujar_objeto', label: 'Empujar objeto pequeño', category: 'interaccion' },
  { id: 'sujetarse_hoja', label: 'Sujetarse de una hoja', category: 'interaccion' },
  { id: 'caminar_rama', label: 'Caminar sobre una rama', category: 'interaccion' },
  { id: 'rodear_gota', label: 'Rodear / tocar gota de agua', category: 'interaccion' },
  { id: 'saltar_grieta', label: 'Saltar una grieta', category: 'interaccion' },
  { id: 'explorar_superficie', label: 'Explorar superficie', category: 'interaccion' },
];

export const MICRO_EMOTIONS: readonly { id: MicroEmotionId; label: string }[] = [
  { id: 'asombro', label: 'Asombro' },
  { id: 'confusion', label: 'Confusión' },
  { id: 'miedo', label: 'Miedo' },
  { id: 'inquietud', label: 'Inquietud' },
  { id: 'curiosidad', label: 'Curiosidad' },
  { id: 'alivio', label: 'Alivio' },
  { id: 'agotamiento', label: 'Agotamiento' },
  { id: 'desesperacion', label: 'Desesperación' },
];

/**
 * Evaluates a Micro Survival animation directly into the existing UrbanRigPose format
 * (reusing applyUrbanPoseToHumanRig on Daniel/Elena with zero duplicated skeleton logic!).
 */
export function evaluateMicroSurvivalPose(
  action: MicroSurvivalActionId,
  emotion: MicroEmotionId,
  timeSec: number,
  slopePitchRad = 0,
  lookAtYawRad = 0,
  lookAtPitchRad = 0
): UrbanRigPose {
  const s = Math.sin(timeSec * 3.2);
  const sFast = Math.sin(timeSec * 6.8);
  const breath = Math.sin(timeSec * 2.1) * 0.022;

  const base: UrbanRigPose = {
    actionId: 'despertar_bruscamente',
    pelvisOffsetY: breath * 0.5,
    pelvisPitch: slopePitchRad * 0.35,
    pelvisRoll: 0,
    spinePitch: 0.06 + breath,
    spineYaw: lookAtYawRad * 0.25,
    spineRoll: 0,
    headPitch: lookAtPitchRad,
    headYaw: lookAtYawRad * 0.75,
    headRoll: 0,
    leftArm: { pitch: 0.08, yaw: 0, out: 0.14, elbowFlex: 0.28 },
    rightArm: { pitch: 0.08, yaw: 0, out: 0.14, elbowFlex: 0.28 },
    walkFreq: 3.4,
    walkAmplitude: 0,
    sitWeight: 0,
    lieWeight: 0,
    rootOffsetZ: 0,
    rootYawOffset: 0,
  };

  // Subtle emotional posture modulation
  if (emotion === 'miedo' || emotion === 'desesperacion') {
    base.spinePitch += 0.14;
    base.leftArm.out += 0.18;
    base.rightArm.out += 0.18;
    base.leftArm.elbowFlex += 0.45;
    base.rightArm.elbowFlex += 0.45;
  } else if (emotion === 'asombro' || emotion === 'curiosidad') {
    base.headPitch -= 0.18;
    base.spinePitch -= 0.05;
  } else if (emotion === 'agotamiento') {
    base.spinePitch += 0.24;
    base.headPitch += 0.18;
  } else if (emotion === 'confusion') {
    base.headRoll = 0.22 * Math.sin(timeSec * 1.4);
  }

  switch (action) {
    case 'despertar_diminuto': {
      const rise = Math.min(1, Math.max(0, (timeSec % 10) / 3.8));
      base.lieWeight = Math.max(0, 1 - rise * 1.45);
      base.sitWeight = rise < 0.75 ? Math.sin(rise * Math.PI) * 0.85 : Math.max(0, (1 - rise) * 2.5);
      base.headYaw = Math.sin(timeSec * 1.8) * 0.55;
      base.headPitch = -0.22 * rise;
      base.leftArm = { pitch: -0.45 * rise, yaw: 0.15, out: 0.35, elbowFlex: 0.55 };
      base.rightArm = { pitch: -0.55 * rise, yaw: -0.15, out: 0.3, elbowFlex: 0.65 };
      break;
    }
    case 'caminar_irregular':
      base.walkFreq = 5.4;
      base.walkAmplitude = 0.72;
      base.spinePitch += 0.1 + Math.max(0, slopePitchRad * 0.45);
      base.pelvisRoll = s * 0.08;
      base.leftArm = { pitch: -s * 0.42, yaw: 0, out: 0.22, elbowFlex: 0.45 };
      base.rightArm = { pitch: s * 0.42, yaw: 0, out: 0.22, elbowFlex: 0.45 };
      break;
    case 'correr_obstaculos':
      base.walkFreq = 9.2;
      base.walkAmplitude = 1.05;
      base.spinePitch += 0.26;
      base.pelvisOffsetY = Math.abs(Math.sin(timeSec * 9.2)) * 0.08 - 0.05;
      base.leftArm = { pitch: -sFast * 0.85, yaw: 0.1, out: 0.2, elbowFlex: 1.15 };
      base.rightArm = { pitch: sFast * 0.85, yaw: -0.1, out: 0.2, elbowFlex: 1.15 };
      break;
    case 'saltar':
    case 'saltar_grieta': {
      const p = (timeSec * 0.75) % 1;
      const arc = Math.sin(p * Math.PI);
      base.pelvisOffsetY = arc * 0.55 - (p < 0.15 || p > 0.85 ? 0.16 : 0);
      base.spinePitch += p < 0.2 ? 0.35 : -0.1 * arc;
      base.leftArm = { pitch: -1.1 * arc, yaw: 0, out: 0.42, elbowFlex: 0.5 };
      base.rightArm = { pitch: -1.1 * arc, yaw: 0, out: 0.42, elbowFlex: 0.5 };
      base.walkAmplitude = 0.5 * arc;
      break;
    }
    case 'trepar':
    case 'sujetarse_hoja':
    case 'sujetarse_superficie':
      base.spinePitch = 0.32;
      base.walkFreq = 4.6;
      base.walkAmplitude = 0.55;
      base.leftArm = { pitch: -1.35 + s * 0.42, yaw: 0.12, out: 0.35, elbowFlex: 0.85 - s * 0.3 };
      base.rightArm = { pitch: -1.35 - s * 0.42, yaw: -0.12, out: 0.35, elbowFlex: 0.85 + s * 0.3 };
      break;
    case 'descender':
      base.sitWeight = 0.32;
      base.spinePitch = -0.12;
      base.walkFreq = 4.0;
      base.walkAmplitude = 0.45;
      base.leftArm = { pitch: -0.35, yaw: 0, out: 0.65, elbowFlex: 0.4 };
      base.rightArm = { pitch: -0.35, yaw: 0, out: 0.65, elbowFlex: 0.4 };
      break;
    case 'equilibrio':
    case 'caminar_rama':
      base.walkFreq = 3.6;
      base.walkAmplitude = 0.48;
      base.spineRoll = Math.sin(timeSec * 2.4) * 0.16;
      base.leftArm = { pitch: 0.05, yaw: 0, out: 1.22 + Math.sin(timeSec * 2.4) * 0.15, elbowFlex: 0.18 };
      base.rightArm = { pitch: 0.05, yaw: 0, out: 1.22 - Math.sin(timeSec * 2.4) * 0.15, elbowFlex: 0.18 };
      break;
    case 'agacharse':
    case 'esconderse':
      base.sitWeight = 0.72;
      base.spinePitch = 0.48;
      base.headPitch = -0.25;
      base.headYaw = Math.sin(timeSec * 1.4) * 0.4;
      base.leftArm = { pitch: -0.4, yaw: 0.25, out: 0.15, elbowFlex: 1.15 };
      base.rightArm = { pitch: -0.4, yaw: -0.25, out: 0.15, elbowFlex: 1.15 };
      break;
    case 'arrastrarse':
      base.lieWeight = 0.78;
      base.pelvisPitch = 0.25;
      base.leftArm = { pitch: -1.1 + s * 0.45, yaw: 0, out: 0.45, elbowFlex: 0.9 };
      base.rightArm = { pitch: -1.1 - s * 0.45, yaw: 0, out: 0.45, elbowFlex: 0.9 };
      break;
    case 'perder_equilibrio':
    case 'resbalon':
      base.spinePitch = -0.35 + Math.sin(timeSec * 6) * 0.18;
      base.pelvisRoll = Math.sin(timeSec * 5.2) * 0.24;
      base.leftArm = { pitch: -0.95 + sFast * 0.55, yaw: 0, out: 0.95, elbowFlex: 0.35 };
      base.rightArm = { pitch: -0.95 - sFast * 0.55, yaw: 0, out: 0.95, elbowFlex: 0.35 };
      break;
    case 'caida_libre':
      base.spinePitch = -0.18 + Math.sin(timeSec * 7.5) * 0.12;
      base.pelvisRoll = Math.sin(timeSec * 4.5) * 0.18;
      base.walkFreq = 8.5;
      base.walkAmplitude = 0.45;
      base.leftArm = { pitch: -1.3 + sFast * 0.35, yaw: 0, out: 1.1, elbowFlex: 0.42 };
      base.rightArm = { pitch: -1.3 - sFast * 0.35, yaw: 0, out: 1.1, elbowFlex: 0.42 };
      break;
    case 'aterrizaje':
    case 'rodar_aterrizaje':
      base.sitWeight = 0.78;
      base.spinePitch = 0.65;
      base.leftArm = { pitch: -0.75, yaw: 0.2, out: 0.45, elbowFlex: 0.95 };
      base.rightArm = { pitch: -0.75, yaw: -0.2, out: 0.45, elbowFlex: 0.95 };
      break;
    case 'recuperar_postura': {
      const k = Math.min(1, (timeSec % 4) / 2.2);
      base.sitWeight = (1 - k) * 0.7;
      base.spinePitch = (1 - k) * 0.45;
      break;
    }
    case 'apartar_fibra':
      base.walkFreq = 4.2;
      base.walkAmplitude = 0.42;
      base.spineYaw += Math.sin(timeSec * 2.2) * 0.28;
      base.leftArm = { pitch: -0.95, yaw: -0.35, out: 0.7 + Math.sin(timeSec * 2.2) * 0.35, elbowFlex: 0.45 };
      base.rightArm = { pitch: -0.95, yaw: 0.35, out: 0.7 - Math.sin(timeSec * 2.2) * 0.35, elbowFlex: 0.45 };
      break;
    case 'empujar_objeto':
      base.spinePitch = 0.38;
      base.walkFreq = 3.8;
      base.walkAmplitude = 0.35;
      base.leftArm = { pitch: -1.25, yaw: 0.12, out: 0.18, elbowFlex: 0.35 };
      base.rightArm = { pitch: -1.25, yaw: -0.12, out: 0.18, elbowFlex: 0.35 };
      break;
    case 'rodear_gota':
    case 'explorar_superficie':
      base.spinePitch = 0.22;
      base.rightArm = {
        pitch: -0.95 - Math.sin(timeSec * 1.9) * 0.18,
        yaw: -0.12,
        out: 0.24,
        elbowFlex: 0.35,
      };
      base.leftArm = { pitch: 0.12, yaw: 0, out: 0.25, elbowFlex: 0.4 };
      break;
  }

  return base;
}

export function buildMicroEmotionFacialState(
  emotion: MicroEmotionId,
  timeSec: number,
  lookYawNorm = 0,
  lookPitchNorm = 0
): UniversalFacialState {
  const isBlinking = (timeSec % 4.3) > 4.14;
  const base = createNeutralUniversalFacialState();
  base.eyeOpenL = isBlinking ? 0.08 : 1.0;
  base.eyeOpenR = isBlinking ? 0.08 : 1.0;
  base.gazeX = Math.max(-1, Math.min(1, lookYawNorm));
  base.gazeY = Math.max(-1, Math.min(1, lookPitchNorm));

  switch (emotion) {
    case 'asombro':
      base.eyeOpenL = isBlinking ? 0.1 : 1.32;
      base.eyeOpenR = isBlinking ? 0.1 : 1.32;
      base.browRaiseL = 0.85;
      base.browRaiseR = 0.85;
      base.jawOpen = 0.44;
      base.lipRound = 0.35;
      break;
    case 'confusion':
      base.browRaiseL = 0.36;
      base.browRaiseR = -0.24;
      base.browTiltL = -0.35;
      base.browTiltR = 0.45;
      base.eyeSquintR = 0.3;
      base.smileL = -0.18;
      base.smileR = -0.06;
      base.headRoll = 0.12;
      break;
    case 'miedo':
      base.eyeOpenL = isBlinking ? 0.1 : 1.3;
      base.eyeOpenR = isBlinking ? 0.1 : 1.3;
      base.browRaiseL = 0.78;
      base.browRaiseR = 0.78;
      base.browTiltL = -0.68;
      base.browTiltR = -0.68;
      base.jawOpen = 0.34;
      base.mouthWidth = 0.35;
      base.smileL = -0.52;
      base.smileR = -0.52;
      base.tension = 0.72;
      break;
    case 'inquietud':
      base.browRaiseL = 0.35;
      base.browRaiseR = 0.35;
      base.browTiltL = -0.45;
      base.browTiltR = -0.45;
      base.smileL = -0.28;
      base.smileR = -0.28;
      base.tension = 0.42;
      break;
    case 'curiosidad':
      base.eyeOpenL = isBlinking ? 0.1 : 1.15;
      base.eyeOpenR = isBlinking ? 0.1 : 1.15;
      base.browRaiseL = 0.48;
      base.browRaiseR = 0.38;
      base.smileL = 0.18;
      base.smileR = 0.18;
      break;
    case 'alivio':
      base.smileL = 0.56;
      base.smileR = 0.56;
      base.cheekL = 0.35;
      base.cheekR = 0.35;
      base.eyeSquintL = 0.32;
      base.eyeSquintR = 0.32;
      break;
    case 'agotamiento':
      base.eyeOpenL = Math.min(base.eyeOpenL, 0.52);
      base.eyeOpenR = Math.min(base.eyeOpenR, 0.52);
      base.browRaiseL = -0.25;
      base.browRaiseR = -0.25;
      base.jawOpen = 0.18;
      base.smileL = -0.35;
      base.smileR = -0.35;
      break;
    case 'desesperacion':
      base.eyeOpenL = isBlinking ? 0.1 : 1.24;
      base.eyeOpenR = isBlinking ? 0.1 : 1.24;
      base.browRaiseL = 0.9;
      base.browRaiseR = 0.9;
      base.browTiltL = -0.82;
      base.browTiltR = -0.82;
      base.jawOpen = 0.58;
      base.smileL = -0.74;
      base.smileR = -0.74;
      base.tension = 0.85;
      break;
  }
  return base;
}

// ============================================================================
// §9–§10. UNIFIED HUMAN + ARTHROPOD INTERACTIONS (Biologically Inspired vs Directed)
// ============================================================================

export type MicroInteractionId =
  | 'ant_approaches'
  | 'ant_antenna_explore'
  | 'daniel_observes_ant'
  | 'daniel_avoids_arthropod'
  | 'beetle_pushes_object'
  | 'spider_reacts_vibration'
  | 'daniel_hides_stone'
  | 'fly_lands_near'
  | 'insect_crosses_camera';

export interface MicroInteractionMeta {
  id: MicroInteractionId;
  label: string;
  species: ArthropodSpeciesId;
  arthropodAnimation: ArthropodAnimationId;
  arthropodBehavior: ArthropodBehaviorId;
  behaviorBasis: 'biologically_inspired' | 'user_directed_fiction';
  danielAction: MicroSurvivalActionId;
  danielEmotion: MicroEmotionId;
  summary: string;
}

export const MICRO_INTERACTIONS: readonly MicroInteractionMeta[] = [
  {
    id: 'ant_approaches',
    label: 'Hormiga se aproxima explorando',
    species: 'hormiga',
    arthropodAnimation: 'explorar',
    arthropodBehavior: 'exploracion',
    behaviorBasis: 'biologically_inspired',
    danielAction: 'equilibrio',
    danielEmotion: 'inquietud',
    summary: 'Una hormiga obrera investiga feromonas y obstáculos sin agresividad automática.',
  },
  {
    id: 'ant_antenna_explore',
    label: 'Hormiga explora con antenas',
    species: 'hormiga',
    arthropodAnimation: 'mover_antenas',
    arthropodBehavior: 'exploracion',
    behaviorBasis: 'biologically_inspired',
    danielAction: 'explorar_superficie',
    danielEmotion: 'curiosidad',
    summary: 'Barrido sensorial de antenas frente a un obstáculo desconocido.',
  },
  {
    id: 'daniel_observes_ant',
    label: 'Daniel observa a una hormiga',
    species: 'hormiga',
    arthropodAnimation: 'transportar_objeto',
    arthropodBehavior: 'busqueda_alimento',
    behaviorBasis: 'biologically_inspired',
    danielAction: 'agacharse',
    danielEmotion: 'asombro',
    summary: 'Daniel observa desde corta distancia a una obrera siguiendo una ruta de recolección.',
  },
  {
    id: 'daniel_avoids_arthropod',
    label: 'Daniel evita el contacto',
    species: 'arana_domestica',
    arthropodAnimation: 'caminar',
    arthropodBehavior: 'exploracion',
    behaviorBasis: 'user_directed_fiction',
    danielAction: 'correr_obstaculos',
    danielEmotion: 'miedo',
    summary: 'Secuencia dirigida: Daniel retrocede y rodea al artrópodo para evitar contacto directo.',
  },
  {
    id: 'beetle_pushes_object',
    label: 'Escarabajo desplaza objeto',
    species: 'escarabajo',
    arthropodAnimation: 'caminar',
    arthropodBehavior: 'busqueda_alimento',
    behaviorBasis: 'biologically_inspired',
    danielAction: 'explorar_superficie',
    danielEmotion: 'curiosidad',
    summary: 'Un escarabajo empuja un fragmento orgánico a través del terreno irregular.',
  },
  {
    id: 'spider_reacts_vibration',
    label: 'Araña reacciona a vibraciones',
    species: 'arana_domestica',
    arthropodAnimation: 'desplazarse_telarana',
    arthropodBehavior: 'alerta',
    behaviorBasis: 'biologically_inspired',
    danielAction: 'esconderse',
    danielEmotion: 'inquietud',
    summary: 'La araña detecta oscilaciones mecánicas en los hilos de seda y orienta su postura.',
  },
  {
    id: 'daniel_hides_stone',
    label: 'Daniel se esconde tras una piedra',
    species: 'escarabajo',
    arthropodAnimation: 'explorar',
    arthropodBehavior: 'busqueda_alimento',
    behaviorBasis: 'user_directed_fiction',
    danielAction: 'esconderse',
    danielEmotion: 'miedo',
    summary: 'Daniel busca refugio detrás de una roca cubierta de musgo mientras pasa un insecto.',
  },
  {
    id: 'fly_lands_near',
    label: 'Mosca aterriza cerca',
    species: 'mosca',
    arthropodAnimation: 'aterrizar_vuelo',
    arthropodBehavior: 'exploracion',
    behaviorBasis: 'biologically_inspired',
    danielAction: 'agacharse',
    danielEmotion: 'asombro',
    summary: 'Aproximación aérea y aterrizaje rápido de un díptero cerca del personaje.',
  },
  {
    id: 'insect_crosses_camera',
    label: 'Insecto cruza el plano de cámara',
    species: 'abeja',
    arthropodAnimation: 'volar',
    arthropodBehavior: 'busqueda_alimento',
    behaviorBasis: 'user_directed_fiction',
    danielAction: 'caminar_irregular',
    danielEmotion: 'asombro',
    summary: 'Un insecto volador cruza en primer plano generando dinamismo cinematográfico macro.',
  },
];

// ============================================================================
// §16. MACRO CINEMATIC CAMERA ENGINE (14 Presets)
// ============================================================================

export type MacroCameraPresetId =
  | 'macro_ras_suelo'
  | 'pov_diminuto'
  | 'seguimiento_fibras'
  | 'seguimiento_hojas'
  | 'camara_insecto'
  | 'primerisimo_plano_artropodo'
  | 'exploracion_subterranea'
  | 'entre_gotas'
  | 'camara_caida'
  | 'persecucion'
  | 'comparacion_escala'
  | 'zoom_humano_a_mm'
  | 'revelacion_monumental'
  | 'travelling_terreno';

export interface MacroCameraPreset {
  id: MacroCameraPresetId;
  label: string;
  focalLengthMm: number;
  fovDeg: number;
  minFocusUnits: number;
  dofStrength: number; // 0..1 configurable
  offset: [number, number, number];
  lookOffset: [number, number, number];
  orbitSpeed: number;
  stabilization: number; // 0..1
}

export const MACRO_CAMERA_PRESETS: readonly MacroCameraPreset[] = [
  { id: 'macro_ras_suelo', label: 'Macro a ras del suelo', focalLengthMm: 65, fovDeg: 40, minFocusUnits: 0.4, dofStrength: 0.25, offset: [2.4, 1.35, 5.2], lookOffset: [0, 0.72, 0], orbitSpeed: 0.08, stabilization: 0.92 },
  { id: 'pov_diminuto', label: 'POV personaje diminuto', focalLengthMm: 28, fovDeg: 58, minFocusUnits: 0.25, dofStrength: 0.15, offset: [0.0, 1.56, 0.28], lookOffset: [0, 1.65, 6.5], orbitSpeed: 0, stabilization: 0.78 },
  { id: 'seguimiento_fibras', label: 'Seguimiento entre fibras', focalLengthMm: 50, fovDeg: 44, minFocusUnits: 0.35, dofStrength: 0.32, offset: [-2.4, 1.65, 5.2], lookOffset: [0.3, 0.9, -0.5], orbitSpeed: 0.12, stabilization: 0.88 },
  { id: 'seguimiento_hojas', label: 'Seguimiento entre hojas', focalLengthMm: 55, fovDeg: 42, minFocusUnits: 0.45, dofStrength: 0.28, offset: [3.2, 2.0, 6.2], lookOffset: [0.3, 0.8, 0], orbitSpeed: 0.1, stabilization: 0.9 },
  { id: 'camara_insecto', label: 'Cámara de insecto', focalLengthMm: 65, fovDeg: 38, minFocusUnits: 0.5, dofStrength: 0.32, offset: [0.4, 2.1, 7.6], lookOffset: [1.1, 0.75, 0], orbitSpeed: 0.05, stabilization: 0.94 },
  { id: 'primerisimo_plano_artropodo', label: 'Primerísimo plano artrópodo', focalLengthMm: 70, fovDeg: 38, minFocusUnits: 0.3, dofStrength: 0.34, offset: [0.4, 2.2, 7.2], lookOffset: [0.9, 1.35, -1.0], orbitSpeed: 0.04, stabilization: 0.96 },
  { id: 'exploracion_subterranea', label: 'Exploración subterránea', focalLengthMm: 35, fovDeg: 48, minFocusUnits: 0.3, dofStrength: 0.2, offset: [0.4, 3.0, 11.8], lookOffset: [0, 1.8, -1.5], orbitSpeed: 0.04, stabilization: 0.95 },
  { id: 'entre_gotas', label: 'Cámara entre gotas de agua', focalLengthMm: 65, fovDeg: 38, minFocusUnits: 0.35, dofStrength: 0.3, offset: [-0.8, 1.65, 5.4], lookOffset: [0.85, 0.65, 0.3], orbitSpeed: 0.06, stabilization: 0.93 },
  { id: 'camara_caida', label: 'Cámara de caída comparativa', focalLengthMm: 42, fovDeg: 48, minFocusUnits: 0.5, dofStrength: 0.18, offset: [-0.4, 3.6, 10.6], lookOffset: [-0.8, 2.2, 0], orbitSpeed: 0.02, stabilization: 0.85 },
  { id: 'persecucion', label: 'Cámara de persecución', focalLengthMm: 32, fovDeg: 52, minFocusUnits: 0.35, dofStrength: 0.22, offset: [-1.4, 1.8, -4.4], lookOffset: [0.2, 0.9, 2.4], orbitSpeed: 0, stabilization: 0.8 },
  { id: 'comparacion_escala', label: 'Comparación de escala', focalLengthMm: 65, fovDeg: 36, minFocusUnits: 0.5, dofStrength: 0.08, offset: [0.6, 2.2, 9.2], lookOffset: [0.6, 1.2, 0], orbitSpeed: 0, stabilization: 1.0 },
  { id: 'zoom_humano_a_mm', label: 'Zoom humano → milimétrico', focalLengthMm: 50, fovDeg: 42, minFocusUnits: 0.35, dofStrength: 0.2, offset: [2.2, 2.6, 7.6], lookOffset: [0, 0.85, 0], orbitSpeed: 0.05, stabilization: 0.95 },
  { id: 'revelacion_monumental', label: 'Revelación monumental', focalLengthMm: 28, fovDeg: 54, minFocusUnits: 0.3, dofStrength: 0.2, offset: [3.4, 1.15, 6.4], lookOffset: [-0.4, 1.6, -1.8], orbitSpeed: 0.07, stabilization: 0.94 },
  { id: 'travelling_terreno', label: 'Travelling terreno irregular', focalLengthMm: 45, fovDeg: 44, minFocusUnits: 0.4, dofStrength: 0.26, offset: [3.2, 2.15, 6.8], lookOffset: [0.4, 0.8, 0], orbitSpeed: 0.1, stabilization: 0.9 },
];

export function getMacroCameraPreset(id: MacroCameraPresetId): MacroCameraPreset {
  return MACRO_CAMERA_PRESETS.find((c) => c.id === id) ?? MACRO_CAMERA_PRESETS[0];
}

// ============================================================================
// §17. MACRO LIGHTING PRESETS (8 Presets)
// ============================================================================

export type MacroLightingPresetId =
  | 'dormitorio_amanecer'
  | 'bosque_alfombra'
  | 'jardin_soleado'
  | 'jardin_post_lluvia'
  | 'hormiguero'
  | 'territorio_aranas'
  | 'documental_naturaleza'
  | 'supervivencia';

export interface MacroLightingPreset {
  id: MacroLightingPresetId;
  label: string;
  backgroundHex: string;
  fogHex: string;
  keyColorHex: string;
  keyIntensity: number;
  keyPosition: [number, number, number];
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimColorHex: string;
  rimIntensity: number;
  exposure: number;
}

export const MACRO_LIGHTING_PRESETS: readonly MacroLightingPreset[] = [
  { id: 'dormitorio_amanecer', label: '01 · Dormitorio al amanecer', backgroundHex: '#1d2230', fogHex: '#252a3a', keyColorHex: '#ffd8a8', keyIntensity: 2.3, keyPosition: [9, 11, 6], hemiSkyHex: '#89a8d8', hemiGroundHex: '#46372d', hemiIntensity: 0.95, rimColorHex: '#93c5fd', rimIntensity: 0.85, exposure: 1.08 },
  { id: 'bosque_alfombra', label: '02 · Bosque de alfombra', backgroundHex: '#17131f', fogHex: '#221a2d', keyColorHex: '#ffe2b8', keyIntensity: 2.2, keyPosition: [6, 13, 4], hemiSkyHex: '#9886c4', hemiGroundHex: '#2a1e2e', hemiIntensity: 0.82, rimColorHex: '#fbbf24', rimIntensity: 1.0, exposure: 1.05 },
  { id: 'jardin_soleado', label: '03 · Jardín soleado', backgroundHex: '#7fb3d5', fogHex: '#9fc9d8', keyColorHex: '#fff3cc', keyIntensity: 2.6, keyPosition: [10, 14, 7], hemiSkyHex: '#bfe6ff', hemiGroundHex: '#3f5a2e', hemiIntensity: 1.15, rimColorHex: '#fde68a', rimIntensity: 0.75, exposure: 1.08 },
  { id: 'jardin_post_lluvia', label: '04 · Jardín después de la lluvia', backgroundHex: '#425866', fogHex: '#516a78', keyColorHex: '#d8f1ff', keyIntensity: 2.0, keyPosition: [-7, 12, 8], hemiSkyHex: '#a5c8db', hemiGroundHex: '#283d32', hemiIntensity: 1.05, rimColorHex: '#38bdf8', rimIntensity: 1.1, exposure: 1.06 },
  { id: 'hormiguero', label: '05 · Hormiguero subterráneo', backgroundHex: '#1a110b', fogHex: '#24170f', keyColorHex: '#f6b36b', keyIntensity: 1.9, keyPosition: [4, 9, 10], hemiSkyHex: '#a36b43', hemiGroundHex: '#24140a', hemiIntensity: 0.92, rimColorHex: '#fb923c', rimIntensity: 0.95, exposure: 1.05 },
  { id: 'territorio_aranas', label: '06 · Territorio de arañas', backgroundHex: '#0b101b', fogHex: '#111828', keyColorHex: '#b8d4ff', keyIntensity: 1.85, keyPosition: [-8, 10, 5], hemiSkyHex: '#4f6d9a', hemiGroundHex: '#151822', hemiIntensity: 0.72, rimColorHex: '#7dd3fc', rimIntensity: 1.35, exposure: 1.04 },
  { id: 'documental_naturaleza', label: '07 · Documental de naturaleza', backgroundHex: '#2c3d47', fogHex: '#374c58', keyColorHex: '#ffffff', keyIntensity: 2.4, keyPosition: [8, 13, 9], hemiSkyHex: '#d7ecfa', hemiGroundHex: '#4a4e42', hemiIntensity: 1.1, rimColorHex: '#bae6fd', rimIntensity: 0.7, exposure: 1.05 },
  { id: 'supervivencia', label: '08 · Supervivencia cinematográfica', backgroundHex: '#10141c', fogHex: '#181f2c', keyColorHex: '#ffbe7d', keyIntensity: 2.45, keyPosition: [-9, 9, 6], hemiSkyHex: '#4b6691', hemiGroundHex: '#231c18', hemiIntensity: 0.68, rimColorHex: '#38bdf8', rimIntensity: 1.25, exposure: 1.06 },
];

export function getMacroLightingPreset(id: MacroLightingPresetId): MacroLightingPreset {
  return MACRO_LIGHTING_PRESETS.find((l) => l.id === id) ?? MACRO_LIGHTING_PRESETS[0];
}

// ============================================================================
// §18. MICRO PARTICLES & DETAILS (12 Particle Classes)
// ============================================================================

export type MicroParticleKindId =
  | 'polvo'
  | 'polen'
  | 'fibras'
  | 'cabellos'
  | 'arena'
  | 'migajas'
  | 'azucar'
  | 'gotas_diminutas'
  | 'tierra'
  | 'fragmentos_vegetales'
  | 'semillas'
  | 'esporas';

export interface MicroParticleConfig {
  kind: MicroParticleKindId;
  density: number; // 0..1.5
  sizeScale: number; // 0.4..2.0
  speed: number; // 0..2.0
  /** If true, particles only become clearly visible at millimeter/micrometer scales */
  requiresMicroScale: boolean;
}

export const MICRO_PARTICLE_META: Record<
  MicroParticleKindId,
  { label: string; colorHex: string; requiresMicroScale: boolean }
> = {
  polvo: { label: 'Polvo suspendido', colorHex: '#e2d9c8', requiresMicroScale: false },
  polen: { label: 'Polen dorado', colorHex: '#facc15', requiresMicroScale: false },
  fibras: { label: 'Fibras sueltas', colorHex: '#cbd5e1', requiresMicroScale: false },
  cabellos: { label: 'Cabellos diminutos', colorHex: '#47362b', requiresMicroScale: false },
  arena: { label: 'Granos de arena', colorHex: '#d6b483', requiresMicroScale: false },
  migajas: { label: 'Migajas', colorHex: '#d9a05b', requiresMicroScale: false },
  azucar: { label: 'Granos de azúcar', colorHex: '#f8fafc', requiresMicroScale: false },
  gotas_diminutas: { label: 'Microgotas de rocío', colorHex: '#7dd3fc', requiresMicroScale: false },
  tierra: { label: 'Tierra desprendida', colorHex: '#78573b', requiresMicroScale: false },
  fragmentos_vegetales: { label: 'Fragmentos vegetales', colorHex: '#65a30d', requiresMicroScale: false },
  semillas: { label: 'Semillas ligeras', colorHex: '#fef08a', requiresMicroScale: false },
  esporas: { label: 'Esporas ilustrativas (escala micro)', colorHex: '#a7f3d0', requiresMicroScale: true },
};

// ============================================================================
// §22. ALL 6 MANDATORY EDITABLE DEMOS (A–F)
// ============================================================================

export type MicroDemoId =
  | 'demo_a_despertar'
  | 'demo_b_caida'
  | 'demo_c_gota'
  | 'demo_d_hormiga'
  | 'demo_e_bosque_hierba'
  | 'demo_f_arana';

export interface MicroDemoProject {
  id: MicroDemoId;
  code: string;
  title: string;
  durationSec: number;
  summary: string;
  scenario: MicroScenarioId;
  scalePreset: ScalePresetId;
  characterHeightMeters: number;
  lighting: MacroLightingPresetId;
  camera: MacroCameraPresetId;
  danielAction: MicroSurvivalActionId;
  danielEmotion: MicroEmotionId;
  showElena: boolean;
  showArthropod: boolean;
  arthropodSpecies: ArthropodSpeciesId;
  interaction: MicroInteractionId;
  particleKind: MicroParticleKindId;
  waterMode: 'none' | 'droplet_leaf' | 'surface_tension_edu' | 'stream';
  silkWebMode: 'none' | 'orb_weaver' | 'domestic_cobweb';
  showScaleComparison: boolean;
  comparisonPreset: ComparisonPresetId;
  showPhysicsOverlay: boolean;
  /** Optional smooth scale transition during playback (e.g. normal -> 5 mm) */
  scaleTransition?: { fromMeters: number; toMeters: number; startSec: number; endSec: number };
  /** Validated checklist items shown to director */
  validations: readonly string[];
}

export const MICRO_DEMOS: readonly MicroDemoProject[] = [
  {
    id: 'demo_a_despertar',
    code: 'DEMO A',
    title: 'El despertar diminuto',
    durationSec: 10,
    summary: 'Daniel despierta a 5 mm sobre una cama gigantesca rodeado de fibras textiles y polvo iluminado.',
    scenario: 'cama_gigante',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'dormitorio_amanecer',
    camera: 'macro_ras_suelo',
    danielAction: 'despertar_diminuto',
    danielEmotion: 'asombro',
    showElena: false,
    showArthropod: false,
    arthropodSpecies: 'hormiga',
    interaction: 'daniel_observes_ant',
    particleKind: 'polvo',
    waterMode: 'none',
    silkWebMode: 'none',
    showScaleComparison: false,
    comparisonPreset: 'daniel_vs_fibra',
    showPhysicsOverlay: false,
    scaleTransition: { fromMeters: 0.08, toMeters: 0.005, startSec: 0, endSec: 2.8 },
    validations: ['Escala 5 mm', 'Fibras textiles macro', 'Iluminación amanecer', 'Animación facial'],
  },
  {
    id: 'demo_b_caida',
    code: 'DEMO B',
    title: 'Una caída diferente',
    durationSec: 10,
    summary: 'Comparación educativa simplificada de caída entre escala normal y 5 mm bajo resistencia del aire.',
    scenario: 'suelo_dormitorio',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'documental_naturaleza',
    camera: 'camara_caida',
    danielAction: 'caida_libre',
    danielEmotion: 'confusion',
    showElena: false,
    showArthropod: false,
    arthropodSpecies: 'hormiga',
    interaction: 'ant_approaches',
    particleKind: 'polvo',
    waterMode: 'none',
    silkWebMode: 'none',
    showScaleComparison: true,
    comparisonPreset: 'daniel_vs_moneda',
    showPhysicsOverlay: true,
    validations: ['Resistencia del aire', 'Ley cuadrado-cubo', 'Etiquetas honestas', 'Cámara de caída'],
  },
  {
    id: 'demo_c_gota',
    code: 'DEMO C',
    title: 'La gota de agua',
    durationSec: 10,
    summary: 'Daniel se aproxima a una gota deformable sobre una hoja gigante y observa la tensión superficial al contacto.',
    scenario: 'jardin_macro',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'jardin_post_lluvia',
    camera: 'entre_gotas',
    danielAction: 'rodear_gota',
    danielEmotion: 'curiosidad',
    showElena: false,
    showArthropod: false,
    arthropodSpecies: 'hormiga',
    interaction: 'daniel_observes_ant',
    particleKind: 'gotas_diminutas',
    waterMode: 'surface_tension_edu',
    silkWebMode: 'none',
    showScaleComparison: false,
    comparisonPreset: 'daniel_vs_gota',
    showPhysicsOverlay: true,
    validations: ['Gota deformable', 'Menisco y cohesión', 'Contacto dirigido', 'Reflejos'],
  },
  {
    id: 'demo_d_hormiga',
    code: 'DEMO D',
    title: 'Cara a cara con una hormiga',
    durationSec: 12,
    summary: 'Encuentro en el jardín: una hormiga real de 14 mm explora con antenas mientras Daniel reacciona.',
    scenario: 'jardin_macro',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'jardin_soleado',
    camera: 'camara_insecto',
    danielAction: 'equilibrio',
    danielEmotion: 'inquietud',
    showElena: false,
    showArthropod: true,
    arthropodSpecies: 'hormiga',
    interaction: 'ant_antenna_explore',
    particleKind: 'polen',
    waterMode: 'droplet_leaf',
    silkWebMode: 'none',
    showScaleComparison: true,
    comparisonPreset: 'daniel_vs_hormiga',
    showPhysicsOverlay: false,
    validations: ['Rigs unificados', 'Locomoción 6 patas', 'Antenas activas', 'Tamaño real 14 mm'],
  },
  {
    id: 'demo_e_bosque_hierba',
    code: 'DEMO E',
    title: 'El bosque de hierba',
    durationSec: 12,
    summary: 'Daniel recorre terreno irregular entre torres de hierba, hojas caídas, piedras, ramitas y artrópodos.',
    scenario: 'jardin_macro',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'jardin_soleado',
    camera: 'travelling_terreno',
    danielAction: 'caminar_irregular',
    danielEmotion: 'asombro',
    showElena: true,
    showArthropod: true,
    arthropodSpecies: 'escarabajo',
    interaction: 'beetle_pushes_object',
    particleKind: 'semillas',
    waterMode: 'droplet_leaf',
    silkWebMode: 'none',
    showScaleComparison: false,
    comparisonPreset: 'daniel_vs_fibra',
    showPhysicsOverlay: false,
    validations: ['Navegación terreno', 'Vegetación instanciada', 'Travelling macro', 'Profundidad'],
  },
  {
    id: 'demo_f_arana',
    code: 'DEMO F',
    title: 'El territorio de la araña',
    durationSec: 12,
    summary: 'Daniel observa una araña doméstica sobre una telaraña con rocío vibrante bajo iluminación dramática.',
    scenario: 'bosque_alfombra',
    scalePreset: 'human_5mm',
    characterHeightMeters: 0.005,
    lighting: 'territorio_aranas',
    camera: 'primerisimo_plano_artropodo',
    danielAction: 'esconderse',
    danielEmotion: 'miedo',
    showElena: false,
    showArthropod: true,
    arthropodSpecies: 'arana_domestica',
    interaction: 'spider_reacts_vibration',
    particleKind: 'polvo',
    waterMode: 'none',
    silkWebMode: 'orb_weaver',
    showScaleComparison: false,
    comparisonPreset: 'daniel_vs_arana',
    showPhysicsOverlay: false,
    validations: ['Locomoción 8 patas', 'Telaraña vibrante', 'Rocío en seda', 'Luz dramática'],
  },
];

export function getMicroDemo(id: MicroDemoId): MicroDemoProject {
  return MICRO_DEMOS.find((d) => d.id === id) ?? MICRO_DEMOS[0];
}
