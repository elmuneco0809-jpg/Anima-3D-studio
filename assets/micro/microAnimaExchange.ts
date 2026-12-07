import type * as THREE from 'three';
import { exportObject3DToGlb } from '../urban/urbanAnimaExchange';
import {
  computeScalePhysicsReport,
  formatPhysicalDimension,
  type ComparisonPresetId,
  type ScalePresetId,
} from './microScaleEngine';
import {
  MICRO_DEMOS,
  MICRO_EMOTIONS,
  MICRO_INTERACTIONS,
  MICRO_SURVIVAL_ACTIONS,
  type AnthillConfig,
  type GardenProceduralConfig,
  type MacroCameraPresetId,
  type MacroLightingPresetId,
  type MicroDemoId,
  type MicroEmotionId,
  type MicroInteractionId,
  type MicroParticleKindId,
  type MicroPerformanceProfileId,
  type MicroScenarioId,
  type MicroSurvivalActionId,
} from './microAnimationsAndDemos';
import type { ArthropodSpeciesId } from '../arthropods';
import type { MicroWaterMode, SilkWebMode } from './microWaterAndSilk';

// ============================================================================
// §24. ANIMA 3D STUDIO EXCHANGE — Stable IDs, Physical Meters & Full Configs
// ============================================================================

export const ANIMA_MICRO_EXCHANGE_SCHEMA_VERSION = 'anima-micro-world/1.0.0';

export interface MicroWorldStateSnapshot {
  activeDemoId: MicroDemoId;
  scenario: MicroScenarioId;
  scalePreset: ScalePresetId;
  characterHeightMeters: number;
  lighting: MacroLightingPresetId;
  camera: MacroCameraPresetId;
  danielAction: MicroSurvivalActionId;
  danielEmotion: MicroEmotionId;
  showElena: boolean;
  arthropodSpecies: ArthropodSpeciesId;
  interaction: MicroInteractionId;
  particleKind: MicroParticleKindId;
  particleDensity: number;
  waterMode: MicroWaterMode;
  silkWebMode: SilkWebMode;
  showScaleComparison: boolean;
  comparisonPreset: ComparisonPresetId;
  showPhysicsOverlay: boolean;
  performanceProfile: MicroPerformanceProfileId;
  gardenConfig: GardenProceduralConfig;
  anthillConfig: AnthillConfig;
  currentTimeSec: number;
}

export interface MicroAnimaExchangePackage {
  schemaVersion: typeof ANIMA_MICRO_EXCHANGE_SCHEMA_VERSION;
  exportedAt: string;
  sourceEngine: 'Visualizador 3D de Pedro — Micro World & Scale Physics Vol. 01';
  targetStudio: 'ANIMA 3D Studio';
  productionContext: {
    series: 'Archivo Insólito';
    workingTitle: '¿Qué pasaría si fueras del tamaño de una hormiga?';
    status: 'production_engine_ready_awaiting_final_script';
  };
  canonicalUnit: 'meter';
  stableAssetIds: {
    scenarioId: string;
    protagonistId: string;
    secondaryHumanId: string | null;
    arthropodRigId: string;
    waterSystemId: string;
    silkWebId: string;
  };
  physicalScale: {
    scalePreset: ScalePresetId;
    characterHeightMeters: number;
    formattedHeight: string;
    physicsReport: ReturnType<typeof computeScalePhysicsReport>;
  };
  sceneConfiguration: {
    scenario: MicroScenarioId;
    lighting: MacroLightingPresetId;
    camera: MacroCameraPresetId;
    performanceProfile: MicroPerformanceProfileId;
    gardenProceduralConfig: GardenProceduralConfig;
    anthillConfig: AnthillConfig;
    waterMode: MicroWaterMode;
    silkWebMode: SilkWebMode;
    particleKind: MicroParticleKindId;
    particleDensity: number;
  };
  rigsAndPerformance: {
    protagonistRig: 'AnimaCharacterBuilder:daniel';
    actionId: MicroSurvivalActionId;
    emotionId: MicroEmotionId;
    arthropodSpeciesId: ArthropodSpeciesId;
    interactionId: MicroInteractionId;
    availableSurvivalActions: readonly MicroSurvivalActionId[];
    availableEmotions: readonly MicroEmotionId[];
    availableInteractions: readonly MicroInteractionId[];
  };
  subtitleStudioIntegration: {
    recommendedPresetId: 'micro_science';
    supportedFormats: readonly string[];
  };
  includedDemos: readonly { id: MicroDemoId; code: string; title: string; durationSec: number }[];
  compatibility: {
    coordinateSystem: 'Y-up right-handed';
    glbExportSupported: true;
    outlineDefault: false;
    preservesExistingPedroAssets: true;
  };
}

export function buildMicroAnimaExchangePackage(
  state: MicroWorldStateSnapshot
): MicroAnimaExchangePackage {
  return {
    schemaVersion: ANIMA_MICRO_EXCHANGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    sourceEngine: 'Visualizador 3D de Pedro — Micro World & Scale Physics Vol. 01',
    targetStudio: 'ANIMA 3D Studio',
    productionContext: {
      series: 'Archivo Insólito',
      workingTitle: '¿Qué pasaría si fueras del tamaño de una hormiga?',
      status: 'production_engine_ready_awaiting_final_script',
    },
    canonicalUnit: 'meter',
    stableAssetIds: {
      scenarioId: `pedro.micro.scenario.${state.scenario}`,
      protagonistId: 'pedro.anima.human.daniel',
      secondaryHumanId: state.showElena ? 'pedro.anima.human.elena' : null,
      arthropodRigId: `pedro.arthropod.species.${state.arthropodSpecies}`,
      waterSystemId: `pedro.micro.water.${state.waterMode}`,
      silkWebId: `pedro.micro.silk.${state.silkWebMode}`,
    },
    physicalScale: {
      scalePreset: state.scalePreset,
      characterHeightMeters: state.characterHeightMeters,
      formattedHeight: formatPhysicalDimension(state.characterHeightMeters),
      physicsReport: computeScalePhysicsReport(state.characterHeightMeters),
    },
    sceneConfiguration: {
      scenario: state.scenario,
      lighting: state.lighting,
      camera: state.camera,
      performanceProfile: state.performanceProfile,
      gardenProceduralConfig: { ...state.gardenConfig },
      anthillConfig: { ...state.anthillConfig },
      waterMode: state.waterMode,
      silkWebMode: state.silkWebMode,
      particleKind: state.particleKind,
      particleDensity: state.particleDensity,
    },
    rigsAndPerformance: {
      protagonistRig: 'AnimaCharacterBuilder:daniel',
      actionId: state.danielAction,
      emotionId: state.danielEmotion,
      arthropodSpeciesId: state.arthropodSpecies,
      interactionId: state.interaction,
      availableSurvivalActions: MICRO_SURVIVAL_ACTIONS.map((a) => a.id),
      availableEmotions: MICRO_EMOTIONS.map((e) => e.id),
      availableInteractions: MICRO_INTERACTIONS.map((i) => i.id),
    },
    subtitleStudioIntegration: {
      recommendedPresetId: 'micro_science',
      supportedFormats: ['SRT', 'VTT', 'ASS', 'TXT', 'JSON', '.animaSubtitle.json'],
    },
    includedDemos: MICRO_DEMOS.map((d) => ({
      id: d.id,
      code: d.code,
      title: d.title,
      durationSec: d.durationSec,
    })),
    compatibility: {
      coordinateSystem: 'Y-up right-handed',
      glbExportSupported: true,
      outlineDefault: false,
      preservesExistingPedroAssets: true,
    },
  };
}

export async function exportMicroSceneToGlb(
  sceneRoot: THREE.Object3D,
  filename = 'micro_world_vol01_scene.glb'
): Promise<Blob> {
  const buffer = await exportObject3DToGlb(sceneRoot);
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  if (typeof document !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return blob;
}
