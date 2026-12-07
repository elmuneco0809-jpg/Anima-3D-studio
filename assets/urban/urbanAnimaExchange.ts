import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  CITY_EVOLUTION_STATES,
  CITY_SECTORS,
  NARRATIVE_INTERIORS,
  URBAN_CHARACTER_ARCHETYPES,
  URBAN_EXPANSION_VERSION,
  URBAN_PERFORMANCE_PROFILES,
  URBAN_VEHICLES,
  URBAN_WARDROBE_PRESETS,
} from './urbanCatalog';
import { BRAIN_VISUAL_MODES } from './BrainSleepScienceBuilder';
import {
  CHARACTER_INTERACTIONS,
  DIRECTOR_CAMERA_PRESETS,
  FATIGUE_PRESETS,
  NARRATIVE_AUDIO_CHANNELS,
  NARRATIVE_EXPRESSIONS,
  NARRATIVE_GAZE_MODES,
  NARRATIVE_TRACKS,
  URBAN_ANIMATIONS,
  URBAN_NARRATIVE_DEMOS,
  createUrbanNarrativeDemoProject,
} from '../../src/narrative';

export const URBAN_ANIMA_EXCHANGE_FORMAT = 'anima-3d-urban-narrative-exchange' as const;

export interface UrbanExchangeAssetRecord {
  id: string;
  label: string;
  category:
    | 'city_sector'
    | 'interior'
    | 'character_archetype'
    | 'wardrobe'
    | 'vehicle'
    | 'brain_science'
    | 'tv_system';
  version: typeof URBAN_EXPANSION_VERSION;
  constructorModule: string;
  constructorExport: string;
  supportedAnimations: readonly string[];
  configurableParams: Record<string, unknown>;
  dependencies: readonly string[];
  engineMapping: {
    pedroVisor3D: string;
    anima3DStudioTarget: string;
    interoperableFormat: 'glTF/GLB + JSON';
  };
}

export interface UrbanAnimaExchangePackage {
  format: typeof URBAN_ANIMA_EXCHANGE_FORMAT;
  version: typeof URBAN_EXPANSION_VERSION;
  exportedAt: string;
  sourceEngine: 'Visualizador 3D de Pedro (React + Three.js)';
  targetEngine: 'ANIMA 3D Studio';
  engineDifferencesAndAdapters: readonly {
    area: string;
    pedroVisorImplementation: string;
    anima3DStudioAdapterRequired: string;
  }[];
  assets: UrbanExchangeAssetRecord[];
  performanceEngineCatalog: {
    expressions: typeof NARRATIVE_EXPRESSIONS;
    gazeModes: typeof NARRATIVE_GAZE_MODES;
    fatiguePresets: typeof FATIGUE_PRESETS;
    animations: typeof URBAN_ANIMATIONS;
    interactions: typeof CHARACTER_INTERACTIONS;
    directorCameras: typeof DIRECTOR_CAMERA_PRESETS;
    audioChannels: typeof NARRATIVE_AUDIO_CHANNELS;
    timelineTracks: typeof NARRATIVE_TRACKS;
    cityEvolutionStates: typeof CITY_EVOLUTION_STATES;
    performanceProfiles: typeof URBAN_PERFORMANCE_PROFILES;
  };
  includedDemoProjects: ReturnType<typeof createUrbanNarrativeDemoProject>[];
}

export function buildUrbanAnimaExchangePackage(): UrbanAnimaExchangePackage {
  const allAnimIds = URBAN_ANIMATIONS.map((a) => a.id);
  const assets: UrbanExchangeAssetRecord[] = [
    ...CITY_SECTORS.map((s) => ({
      id: s.id,
      label: s.label,
      category: 'city_sector' as const,
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/ModularCityBuilder.ts',
      constructorExport: 'buildModularCityStage',
      supportedAnimations: ['traffic_loop', 'window_lighting', 'crowd_instanced_walk'],
      configurableParams: { centerWorld: s.centerWorld, toggleable: true },
      dependencies: ['assets/urban/UrbanVehiclesBuilder.ts', 'assets/urban/urbanCatalog.ts'],
      engineMapping: {
        pedroVisor3D: `ModularCityStage/City_${s.id}`,
        anima3DStudioTarget: `World/ModularCity/${s.id}`,
        interoperableFormat: 'glTF/GLB + JSON' as const,
      },
    })),
    ...NARRATIVE_INTERIORS.map((i) => ({
      id: i.id,
      label: i.label,
      category: 'interior' as const,
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/UrbanInteriorsBuilder.ts',
      constructorExport: 'buildNarrativeInterior',
      supportedAnimations: ['door_articulation', 'curtain_slide', 'tv_broadcast', 'supermarket_stock'],
      configurableParams: { defaultCameraPos: i.defaultCameraPos, sectorLink: i.sectorLink },
      dependencies: ['assets/urban/TvBroadcastSystem.ts', 'assets/urban/urbanCatalog.ts'],
      engineMapping: {
        pedroVisor3D: `Interior_${i.id}`,
        anima3DStudioTarget: `Interiors/${i.id}`,
        interoperableFormat: 'glTF/GLB + JSON' as const,
      },
    })),
    ...URBAN_CHARACTER_ARCHETYPES.map((a) => ({
      id: a.id,
      label: a.label,
      category: 'character_archetype' as const,
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/urbanCatalog.ts',
      constructorExport: 'createUrbanArchetypeConfig',
      supportedAnimations: allAnimIds,
      configurableParams: {
        template: a.defaultTemplate,
        heightMeters: a.defaultHeightMeters,
        defaultWardrobe: a.defaultWardrobe,
      },
      dependencies: ['assets/characters/CustomHumanBuilder.ts', 'assets/wardrobe/wardrobeCatalog.ts'],
      engineMapping: {
        pedroVisor3D: `CustomHumanRig/urban-archetype-${a.id}`,
        anima3DStudioTarget: `Characters/Urban/${a.id}`,
        interoperableFormat: 'glTF/GLB + JSON' as const,
      },
    })),
    ...URBAN_WARDROBE_PRESETS.map((w) => ({
      id: w.id,
      label: w.label,
      category: 'wardrobe' as const,
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/urbanCatalog.ts',
      constructorExport: 'createUrbanWardrobeOutfit',
      supportedAnimations: [],
      configurableParams: { description: w.description },
      dependencies: ['assets/wardrobe/wardrobeCatalog.ts'],
      engineMapping: {
        pedroVisor3D: `WardrobeRigController/${w.id}`,
        anima3DStudioTarget: `Wardrobe/Urban/${w.id}`,
        interoperableFormat: 'glTF/GLB + JSON' as const,
      },
    })),
    ...URBAN_VEHICLES.map((v) => ({
      id: v.id,
      label: v.label,
      category: 'vehicle' as const,
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/UrbanVehiclesBuilder.ts',
      constructorExport: 'buildUrbanTrafficSystem',
      supportedAnimations: ['wheel_spin', 'door_open', 'hazard_blinkers', 'emergency_siren'],
      configurableParams: { lengthMeters: v.lengthMeters, hasEmergencySiren: v.hasEmergencySiren },
      dependencies: ['assets/urban/urbanCatalog.ts'],
      engineMapping: {
        pedroVisor3D: `UrbanTrafficSystem/Vehicle_${v.id}`,
        anima3DStudioTarget: `Vehicles/Urban/${v.id}`,
        interoperableFormat: 'glTF/GLB + JSON' as const,
      },
    })),
    {
      id: 'brain_sleep_science_stage',
      label: 'Visualización 3D Cerebro y Sueño',
      category: 'brain_science',
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/BrainSleepScienceBuilder.ts',
      constructorExport: 'buildBrainSleepScienceStage',
      supportedAnimations: BRAIN_VISUAL_MODES.map((m) => m.id),
      configurableParams: { anatomicalVsSymbolicSeparated: true, modes: BRAIN_VISUAL_MODES.length },
      dependencies: [],
      engineMapping: {
        pedroVisor3D: 'BrainSleepScienceStage',
        anima3DStudioTarget: 'Science/BrainSleep3D',
        interoperableFormat: 'glTF/GLB + JSON',
      },
    },
    {
      id: 'tv_broadcast_system',
      label: 'Sistema de TV y Noticiero 3D Ficticio',
      category: 'tv_system',
      version: URBAN_EXPANSION_VERSION,
      constructorModule: 'assets/urban/TvBroadcastSystem.ts',
      constructorExport: 'createTvBroadcastScreen',
      supportedAnimations: ['ticker_scroll', 'bars_telemetry', 'custom_media'],
      configurableParams: { fictionalNoticeRequired: true },
      dependencies: [],
      engineMapping: {
        pedroVisor3D: 'TvBroadcastScreen',
        anima3DStudioTarget: 'Props/FunctionalTV',
        interoperableFormat: 'glTF/GLB + JSON',
      },
    },
  ];

  return {
    format: URBAN_ANIMA_EXCHANGE_FORMAT,
    version: URBAN_EXPANSION_VERSION,
    exportedAt: new Date().toISOString(),
    sourceEngine: 'Visualizador 3D de Pedro (React + Three.js)',
    targetEngine: 'ANIMA 3D Studio',
    engineDifferencesAndAdapters: [
      {
        area: 'Human Rig & Facial Blend',
        pedroVisorImplementation: 'Procedural Three.js rigs driven by applyUrbanPoseToHumanRig and UniversalFacialState.',
        anima3DStudioAdapterRequired: 'Map UrbanRigPose bone Euler angles and UniversalFacialState weights to ANIMA Studio humanoid skeleton/morph targets.',
      },
      {
        area: 'Instanced Urban Scenery',
        pedroVisorImplementation: 'THREE.InstancedMesh for streetlights, trees, street trash, and background citizens.',
        anima3DStudioAdapterRequired: 'Import baked GLB scene or reconstruct instances from CityEnvironmentParams + ActiveCitySectorsMap.',
      },
      {
        area: 'Subjective POV Altered Perception',
        pedroVisorImplementation: 'EvaluatedPerceptionOutput driving optical CSS overlay + POV-only visibility of SubjectiveAmbiguousSilhouette.',
        anima3DStudioAdapterRequired: 'Bind EvaluatedPerceptionOutput to ANIMA Studio POV camera post-processing stack while leaving external cameras untouched.',
      },
    ],
    assets,
    performanceEngineCatalog: {
      expressions: NARRATIVE_EXPRESSIONS,
      gazeModes: NARRATIVE_GAZE_MODES,
      fatiguePresets: FATIGUE_PRESETS,
      animations: URBAN_ANIMATIONS,
      interactions: CHARACTER_INTERACTIONS,
      directorCameras: DIRECTOR_CAMERA_PRESETS,
      audioChannels: NARRATIVE_AUDIO_CHANNELS,
      timelineTracks: NARRATIVE_TRACKS,
      cityEvolutionStates: CITY_EVOLUTION_STATES,
      performanceProfiles: URBAN_PERFORMANCE_PROFILES,
    },
    includedDemoProjects: URBAN_NARRATIVE_DEMOS.map((d) => createUrbanNarrativeDemoProject(d.id)),
  };
}

export function exportObject3DToGlb(object: THREE.Object3D): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          const enc = new TextEncoder().encode(JSON.stringify(result));
          resolve(enc.buffer);
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}
