/**
 * VeterinaryAnatomyConfig.ts
 * Versioned schemas, defaults, species physiological ranges, clamping, and JSON
 * serialization for PEDRO 3D STUDIO — Actualización 12.2 (Veterinary Anatomy Engine 1.0).
 * Ready for direct integration in ANIMA 3D Studio.
 */

import { clampNumber, type AnatomyQualityLevel, type CutPlaneAxis } from '../anatomy/AnatomyConfig';

export const VET_ANATOMY_CONFIG_VERSION = '1.0.0' as const;
export const VET_ANIMATION_CONFIG_VERSION = '1.0.0' as const;
export const COMPARATIVE_ANATOMY_CONFIG_VERSION = '1.0.0' as const;
export const VET_SEQUENCE_CONFIG_VERSION = '1.0.0' as const;

export const VET_STORAGE_KEY = 'pedro3d.vet_anatomy.config.v1';
export const VET_COMPARATIVE_STORAGE_KEY = 'pedro3d.vet_anatomy.comparative.v1';
export const VET_SAVED_CONFIGS_KEY = 'pedro3d.vet_anatomy.saved.v1';
export const VET_SEQUENCES_STORAGE_KEY = 'pedro3d.vet_anatomy.sequences.v1';

export type VeterinarySpeciesId = 'perro' | 'gato' | 'caballo' | 'vaca' | 'gallina';
export type ComparativeSpeciesId = 'humano' | VeterinarySpeciesId;

export const VETERINARY_SPECIES_IDS: readonly VeterinarySpeciesId[] = [
  'perro',
  'gato',
  'caballo',
  'vaca',
  'gallina',
] as const;

export const COMPARATIVE_SPECIES_IDS: readonly ComparativeSpeciesId[] = [
  'humano',
  'perro',
  'gato',
  'caballo',
  'vaca',
  'gallina',
] as const;

export type VeterinaryLayerId =
  | 'piel'
  | 'pelaje_plumaje'
  | 'tejido_adiposo'
  | 'musculatura_superficial'
  | 'musculatura_profunda'
  | 'esqueleto'
  | 'organos_internos'
  | 'sistema_digestivo'
  | 'sistema_respiratorio'
  | 'sistema_circulatorio'
  | 'sistema_nervioso'
  | 'sistema_urinario';

export const VETERINARY_LAYER_IDS: readonly VeterinaryLayerId[] = [
  'piel',
  'pelaje_plumaje',
  'tejido_adiposo',
  'musculatura_superficial',
  'musculatura_profunda',
  'esqueleto',
  'organos_internos',
  'sistema_digestivo',
  'sistema_respiratorio',
  'sistema_circulatorio',
  'sistema_nervioso',
  'sistema_urinario',
] as const;

export type VeterinarySystemId =
  | 'todos'
  | 'esqueletico'
  | 'muscular'
  | 'digestivo'
  | 'respiratorio'
  | 'circulatorio'
  | 'nervioso'
  | 'urinario';

export type VeterinaryViewMode =
  | 'animal_completo'
  | 'transparencia_corporal'
  | 'rayos_x'
  | 'organo_aislado'
  | 'por_sistemas'
  | 'vista_explosionada'
  | 'corte_anatomico'
  | 'camara_macro';

export type SensoryStructureId =
  | 'ojo_felino'
  | 'oido_canino'
  | 'nariz_canina'
  | 'ojo_equino'
  | 'ojo_aviar';

export type VeterinaryCameraPresetId =
  | 'libre'
  | 'lateral'
  | 'frontal'
  | 'posterior'
  | 'dorsal'
  | 'macro';

export type VeterinaryLocomotionId =
  | 'reposo'
  | 'respiracion'
  | 'caminar'
  | 'trotar'
  | 'correr'
  | 'saltar'
  | 'rumia'
  | 'mover_alas';

export type VeterinaryDigestiveMode =
  | 'inactivo'
  | 'transito'
  | 'fermentacion_posterior'
  | 'ingestion_rumia'
  | 'trituracion_molleja';

export type VeterinaryNervousMode =
  | 'inactivo'
  | 'movimiento_voluntario'
  | 'reflejo'
  | 'procesamiento_sensorial'
  | 'coordinacion_motora'
  | 'cerebro_musculos';

export type VeterinaryDemoId =
  | 'perro_esqueleto_caminando'
  | 'gato_musculatura_salto'
  | 'caballo_extremidades_trote'
  | 'vaca_recorrido_digestivo'
  | 'vaca_proceso_rumia'
  | 'gallina_molleja'
  | 'gallina_respiracion_sacos'
  | 'perro_corazon_latiendo'
  | 'comparacion_humano_felino'
  | 'transicion_cinematografica_animal';

export type ComparativeFocusId =
  | 'esqueletos'
  | 'extremidades'
  | 'craneos'
  | 'denticion'
  | 'digestivo'
  | 'respiratorio'
  | 'corazones'
  | 'cerebros';

export type ComparativeScaleMode = 'real_relativa' | 'normalizada';

export type AnatomyWorkspaceTab = 'humana' | 'veterinaria' | 'comparada';

export interface VeterinaryLayerState {
  visible: boolean;
  opacity: number; // 0..1
}

export type VeterinaryLayerMap = Record<VeterinaryLayerId, VeterinaryLayerState>;

export interface VeterinaryCutPlaneConfig {
  enabled: boolean;
  axis: CutPlaneAxis;
  depth: number; // -1..1
  inverted: boolean;
}

export interface SpeciesPhysiologicalRange {
  heartRateMin: number;
  heartRateMax: number;
  heartRateDefault: number;
  heartRateNote: string;
  breathingMin: number;
  breathingMax: number;
  breathingDefault: number;
  heightMeters: number;
  bodyLengthMeters: number;
}

export const SPECIES_PHYSIOLOGY: Record<VeterinarySpeciesId, SpeciesPhysiologicalRange> = {
  perro: {
    heartRateMin: 60,
    heartRateMax: 140,
    heartRateDefault: 88,
    heartRateNote: 'Perro adulto mediano en reposo: ~60–120 lpm (varía según talla).',
    breathingMin: 12,
    breathingMax: 36,
    breathingDefault: 20,
    heightMeters: 0.62,
    bodyLengthMeters: 0.96,
  },
  gato: {
    heartRateMin: 120,
    heartRateMax: 240,
    heartRateDefault: 170,
    heartRateNote: 'Gato doméstico adulto en reposo: ~140–220 lpm.',
    breathingMin: 16,
    breathingMax: 40,
    breathingDefault: 24,
    heightMeters: 0.3,
    bodyLengthMeters: 0.56,
  },
  caballo: {
    heartRateMin: 24,
    heartRateMax: 80,
    heartRateDefault: 36,
    heartRateNote: 'Caballo adulto en reposo: ~28–44 lpm (frecuencia baja y gran volumen sistólico).',
    breathingMin: 8,
    breathingMax: 24,
    breathingDefault: 12,
    heightMeters: 1.68,
    bodyLengthMeters: 2.28,
  },
  vaca: {
    heartRateMin: 40,
    heartRateMax: 100,
    heartRateDefault: 64,
    heartRateNote: 'Bovino adulto en reposo: ~48–84 lpm.',
    breathingMin: 14,
    breathingMax: 40,
    breathingDefault: 26,
    heightMeters: 1.48,
    bodyLengthMeters: 2.18,
  },
  gallina: {
    heartRateMin: 180,
    heartRateMax: 380,
    heartRateDefault: 280,
    heartRateNote: 'Gallina doméstica adulta: ~250–350 lpm (metabolismo aviar elevado).',
    breathingMin: 15,
    breathingMax: 42,
    breathingDefault: 24,
    heightMeters: 0.42,
    bodyLengthMeters: 0.44,
  },
};

export interface VeterinaryAnimationConfig {
  version: typeof VET_ANIMATION_CONFIG_VERSION;
  playing: boolean;
  speedMultiplier: number; // 0.25..2.0
  locomotion: VeterinaryLocomotionId;
  highlightActiveMuscles: boolean;
  heartRateBpm: number;
  breathingRateRpm: number;
  digestiveMode: VeterinaryDigestiveMode;
  nervousMode: VeterinaryNervousMode;
  circulationFlowActive: boolean;
  urinaryFlowActive: boolean;
  respiratoryFlowActive: boolean;
}

export interface VeterinarySequenceKeyframe {
  timeSec: number;
  label: string;
  cameraAzimuthDeg: number;
  cameraElevationDeg: number;
  cameraDistanceFactor: number;
  targetYNormalized: number;
  viewMode: VeterinaryViewMode;
  explodeAmount: number;
  cutPlaneDepth: number;
  layerOpacities: Partial<Record<VeterinaryLayerId, number>>;
  highlightOrganId?: string | null;
}

export interface VeterinarySequenceConfig {
  version: typeof VET_SEQUENCE_CONFIG_VERSION;
  id: string;
  name: string;
  species: VeterinarySpeciesId;
  description: string;
  durationSec: number;
  loop: boolean;
  keyframes: VeterinarySequenceKeyframe[];
}

export interface VeterinaryAnatomyConfig {
  version: typeof VET_ANATOMY_CONFIG_VERSION;
  name: string;
  species: VeterinarySpeciesId;
  activeSystem: VeterinarySystemId;
  viewMode: VeterinaryViewMode;
  sensoryStructure: SensoryStructureId;
  sensoryCutaway: boolean;
  sensoryTransparency: number; // 0..1
  selectedOrganId: string | null;
  isolatedOrganId: string | null;
  layers: VeterinaryLayerMap;
  hiddenOrganIds: string[];
  cutPlane: VeterinaryCutPlaneConfig;
  explodeAmount: number; // 0..1
  showLabels: boolean;
  cameraPreset: VeterinaryCameraPresetId;
  quality: AnatomyQualityLevel;
  animation: VeterinaryAnimationConfig;
  activeDemoId: VeterinaryDemoId | null;
  activeSequenceId: string | null;
}

export interface ComparativeAnatomyConfig {
  version: typeof COMPARATIVE_ANATOMY_CONFIG_VERSION;
  name: string;
  leftSpecies: ComparativeSpeciesId;
  rightSpecies: ComparativeSpeciesId;
  focus: ComparativeFocusId;
  scaleMode: ComparativeScaleMode;
  viewStyle: 'transparencia' | 'rayos_x' | 'solido';
  showLabels: boolean;
  playing: boolean;
  speedMultiplier: number;
  quality: AnatomyQualityLevel;
}

export interface VeterinarySavedPreset {
  id: string;
  savedAt: string;
  config: VeterinaryAnatomyConfig;
}

export interface VeterinaryBundleExport {
  schema: 'anima3d.veterinary_anatomy_bundle.v1';
  exportedAt: string;
  veterinaryAnatomyConfig: VeterinaryAnatomyConfig;
  veterinaryAnimationConfig: VeterinaryAnimationConfig;
  comparativeAnatomyConfig: ComparativeAnatomyConfig;
  sequenceConfig: VeterinarySequenceConfig | null;
}

export function createDefaultVeterinaryLayerMap(): VeterinaryLayerMap {
  return {
    piel: { visible: true, opacity: 0.2 },
    pelaje_plumaje: { visible: true, opacity: 0.24 },
    tejido_adiposo: { visible: false, opacity: 0.3 },
    musculatura_superficial: { visible: false, opacity: 0.65 },
    musculatura_profunda: { visible: false, opacity: 0.7 },
    esqueleto: { visible: true, opacity: 0.94 },
    organos_internos: { visible: true, opacity: 1.0 },
    sistema_digestivo: { visible: true, opacity: 0.96 },
    sistema_respiratorio: { visible: true, opacity: 0.92 },
    sistema_circulatorio: { visible: true, opacity: 1.0 },
    sistema_nervioso: { visible: true, opacity: 0.94 },
    sistema_urinario: { visible: true, opacity: 0.95 },
  };
}

export function defaultDigestiveModeForSpecies(species: VeterinarySpeciesId): VeterinaryDigestiveMode {
  switch (species) {
    case 'caballo':
      return 'fermentacion_posterior';
    case 'vaca':
      return 'ingestion_rumia';
    case 'gallina':
      return 'trituracion_molleja';
    default:
      return 'transito';
  }
}

export function defaultSensoryForSpecies(species: VeterinarySpeciesId): SensoryStructureId {
  switch (species) {
    case 'gato':
      return 'ojo_felino';
    case 'caballo':
      return 'ojo_equino';
    case 'gallina':
      return 'ojo_aviar';
    case 'vaca':
      return 'ojo_equino';
    default:
      return 'oido_canino';
  }
}

export function createDefaultVeterinaryAnimationConfig(
  species: VeterinarySpeciesId = 'perro',
): VeterinaryAnimationConfig {
  const phys = SPECIES_PHYSIOLOGY[species];
  return {
    version: VET_ANIMATION_CONFIG_VERSION,
    playing: true,
    speedMultiplier: 1,
    locomotion: 'respiracion',
    highlightActiveMuscles: true,
    heartRateBpm: phys.heartRateDefault,
    breathingRateRpm: phys.breathingDefault,
    digestiveMode: defaultDigestiveModeForSpecies(species),
    nervousMode: 'cerebro_musculos',
    circulationFlowActive: true,
    urinaryFlowActive: true,
    respiratoryFlowActive: true,
  };
}

export function createDefaultVeterinaryAnatomyConfig(
  species: VeterinarySpeciesId = 'perro',
): VeterinaryAnatomyConfig {
  return {
    version: VET_ANATOMY_CONFIG_VERSION,
    name: `Estudio veterinario (${species})`,
    species,
    activeSystem: 'todos',
    viewMode: 'transparencia_corporal',
    sensoryStructure: defaultSensoryForSpecies(species),
    sensoryCutaway: true,
    sensoryTransparency: 0.35,
    selectedOrganId: 'corazon',
    isolatedOrganId: null,
    layers: createDefaultVeterinaryLayerMap(),
    hiddenOrganIds: [],
    cutPlane: {
      enabled: false,
      axis: 'sagital',
      depth: 0,
      inverted: false,
    },
    explodeAmount: 0,
    showLabels: true,
    cameraPreset: 'lateral',
    quality: 'movil',
    animation: createDefaultVeterinaryAnimationConfig(species),
    activeDemoId: null,
    activeSequenceId: null,
  };
}

export function createDefaultComparativeAnatomyConfig(): ComparativeAnatomyConfig {
  return {
    version: COMPARATIVE_ANATOMY_CONFIG_VERSION,
    name: 'Comparación Humano vs Gato',
    leftSpecies: 'humano',
    rightSpecies: 'gato',
    focus: 'esqueletos',
    scaleMode: 'normalizada',
    viewStyle: 'transparencia',
    showLabels: true,
    playing: true,
    speedMultiplier: 1,
    quality: 'movil',
  };
}

export function getCompatibleLocomotionsForSpecies(
  species: VeterinarySpeciesId,
): readonly VeterinaryLocomotionId[] {
  switch (species) {
    case 'perro':
      return ['reposo', 'respiracion', 'caminar', 'trotar', 'correr', 'saltar'];
    case 'gato':
      return ['reposo', 'respiracion', 'caminar', 'correr', 'saltar'];
    case 'caballo':
      return ['reposo', 'respiracion', 'caminar', 'trotar', 'correr'];
    case 'vaca':
      return ['reposo', 'respiracion', 'caminar', 'rumia'];
    case 'gallina':
      return ['reposo', 'respiracion', 'caminar', 'mover_alas'];
  }
}

export function clampVeterinaryAnimationConfig(
  raw?: Partial<VeterinaryAnimationConfig> | null,
  species: VeterinarySpeciesId = 'perro',
): VeterinaryAnimationConfig {
  const base = createDefaultVeterinaryAnimationConfig(species);
  if (!raw || typeof raw !== 'object') return base;
  const phys = SPECIES_PHYSIOLOGY[species];
  const validLocs: VeterinaryLocomotionId[] = [
    'reposo',
    'respiracion',
    'caminar',
    'trotar',
    'correr',
    'saltar',
    'rumia',
    'mover_alas',
  ];
  const validDig: VeterinaryDigestiveMode[] = [
    'inactivo',
    'transito',
    'fermentacion_posterior',
    'ingestion_rumia',
    'trituracion_molleja',
  ];
  const validNerv: VeterinaryNervousMode[] = [
    'inactivo',
    'movimiento_voluntario',
    'reflejo',
    'procesamiento_sensorial',
    'coordinacion_motora',
    'cerebro_musculos',
  ];

  const candidateLoc = validLocs.includes(raw.locomotion as VeterinaryLocomotionId)
    ? (raw.locomotion as VeterinaryLocomotionId)
    : base.locomotion;
  const allowed = getCompatibleLocomotionsForSpecies(species);
  const locomotion = allowed.includes(candidateLoc) ? candidateLoc : 'respiracion';

  return {
    version: VET_ANIMATION_CONFIG_VERSION,
    playing: typeof raw.playing === 'boolean' ? raw.playing : base.playing,
    speedMultiplier: clampNumber(Number(raw.speedMultiplier ?? base.speedMultiplier), 0.15, 2.5, base.speedMultiplier),
    locomotion,
    highlightActiveMuscles:
      typeof raw.highlightActiveMuscles === 'boolean' ? raw.highlightActiveMuscles : base.highlightActiveMuscles,
    heartRateBpm: Math.round(
      clampNumber(
        Number(raw.heartRateBpm ?? base.heartRateBpm),
        Math.max(18, phys.heartRateMin - 10),
        phys.heartRateMax + 60,
        phys.heartRateDefault,
      ),
    ),
    breathingRateRpm: Math.round(
      clampNumber(
        Number(raw.breathingRateRpm ?? base.breathingRateRpm),
        6,
        55,
        phys.breathingDefault,
      ),
    ),
    digestiveMode: validDig.includes(raw.digestiveMode as VeterinaryDigestiveMode)
      ? (raw.digestiveMode as VeterinaryDigestiveMode)
      : base.digestiveMode,
    nervousMode: validNerv.includes(raw.nervousMode as VeterinaryNervousMode)
      ? (raw.nervousMode as VeterinaryNervousMode)
      : base.nervousMode,
    circulationFlowActive:
      typeof raw.circulationFlowActive === 'boolean' ? raw.circulationFlowActive : base.circulationFlowActive,
    urinaryFlowActive:
      typeof raw.urinaryFlowActive === 'boolean' ? raw.urinaryFlowActive : base.urinaryFlowActive,
    respiratoryFlowActive:
      typeof raw.respiratoryFlowActive === 'boolean' ? raw.respiratoryFlowActive : base.respiratoryFlowActive,
  };
}

export function clampVeterinaryAnatomyConfig(
  raw?: Partial<VeterinaryAnatomyConfig> | null,
): VeterinaryAnatomyConfig {
  const species: VeterinarySpeciesId = VETERINARY_SPECIES_IDS.includes(raw?.species as VeterinarySpeciesId)
    ? (raw!.species as VeterinarySpeciesId)
    : 'perro';
  const base = createDefaultVeterinaryAnatomyConfig(species);
  if (!raw || typeof raw !== 'object') return base;

  const validSystems: VeterinarySystemId[] = [
    'todos',
    'esqueletico',
    'muscular',
    'digestivo',
    'respiratorio',
    'circulatorio',
    'nervioso',
    'urinario',
  ];
  const validModes: VeterinaryViewMode[] = [
    'animal_completo',
    'transparencia_corporal',
    'rayos_x',
    'organo_aislado',
    'por_sistemas',
    'vista_explosionada',
    'corte_anatomico',
    'camara_macro',
  ];
  const validSensory: SensoryStructureId[] = [
    'ojo_felino',
    'oido_canino',
    'nariz_canina',
    'ojo_equino',
    'ojo_aviar',
  ];
  const validCameras: VeterinaryCameraPresetId[] = [
    'libre',
    'lateral',
    'frontal',
    'posterior',
    'dorsal',
    'macro',
  ];
  const validAxes: CutPlaneAxis[] = ['sagital', 'coronal', 'transversal'];
  const validQuality: AnatomyQualityLevel[] = ['movil', 'equilibrado', 'alto'];

  const layers = createDefaultVeterinaryLayerMap();
  if (raw.layers && typeof raw.layers === 'object') {
    for (const id of VETERINARY_LAYER_IDS) {
      const inc = raw.layers[id];
      if (inc && typeof inc === 'object') {
        layers[id] = {
          visible: typeof inc.visible === 'boolean' ? inc.visible : layers[id].visible,
          opacity: clampNumber(Number(inc.opacity), 0, 1, layers[id].opacity),
        };
      }
    }
  }

  return {
    version: VET_ANATOMY_CONFIG_VERSION,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : base.name,
    species,
    activeSystem: validSystems.includes(raw.activeSystem as VeterinarySystemId)
      ? (raw.activeSystem as VeterinarySystemId)
      : base.activeSystem,
    viewMode: validModes.includes(raw.viewMode as VeterinaryViewMode)
      ? (raw.viewMode as VeterinaryViewMode)
      : base.viewMode,
    sensoryStructure: validSensory.includes(raw.sensoryStructure as SensoryStructureId)
      ? (raw.sensoryStructure as SensoryStructureId)
      : base.sensoryStructure,
    sensoryCutaway: typeof raw.sensoryCutaway === 'boolean' ? raw.sensoryCutaway : base.sensoryCutaway,
    sensoryTransparency: clampNumber(Number(raw.sensoryTransparency ?? base.sensoryTransparency), 0, 1, base.sensoryTransparency),
    selectedOrganId: typeof raw.selectedOrganId === 'string' ? raw.selectedOrganId : null,
    isolatedOrganId: typeof raw.isolatedOrganId === 'string' ? raw.isolatedOrganId : null,
    layers,
    hiddenOrganIds: Array.isArray(raw.hiddenOrganIds)
      ? Array.from(new Set(raw.hiddenOrganIds.filter((s): s is string => typeof s === 'string')))
      : [],
    cutPlane: {
      enabled: typeof raw.cutPlane?.enabled === 'boolean' ? raw.cutPlane.enabled : false,
      axis: validAxes.includes(raw.cutPlane?.axis as CutPlaneAxis)
        ? (raw.cutPlane!.axis as CutPlaneAxis)
        : 'sagital',
      depth: clampNumber(Number(raw.cutPlane?.depth ?? 0), -1, 1, 0),
      inverted: typeof raw.cutPlane?.inverted === 'boolean' ? raw.cutPlane.inverted : false,
    },
    explodeAmount: clampNumber(Number(raw.explodeAmount ?? 0), 0, 1, 0),
    showLabels: typeof raw.showLabels === 'boolean' ? raw.showLabels : base.showLabels,
    cameraPreset: validCameras.includes(raw.cameraPreset as VeterinaryCameraPresetId)
      ? (raw.cameraPreset as VeterinaryCameraPresetId)
      : base.cameraPreset,
    quality: validQuality.includes(raw.quality as AnatomyQualityLevel)
      ? (raw.quality as AnatomyQualityLevel)
      : base.quality,
    animation: clampVeterinaryAnimationConfig(raw.animation, species),
    activeDemoId: typeof raw.activeDemoId === 'string' ? (raw.activeDemoId as VeterinaryDemoId) : null,
    activeSequenceId: typeof raw.activeSequenceId === 'string' ? raw.activeSequenceId : null,
  };
}

export function clampComparativeAnatomyConfig(
  raw?: Partial<ComparativeAnatomyConfig> | null,
): ComparativeAnatomyConfig {
  const base = createDefaultComparativeAnatomyConfig();
  if (!raw || typeof raw !== 'object') return base;
  const validFocus: ComparativeFocusId[] = [
    'esqueletos',
    'extremidades',
    'craneos',
    'denticion',
    'digestivo',
    'respiratorio',
    'corazones',
    'cerebros',
  ];
  const validScale: ComparativeScaleMode[] = ['real_relativa', 'normalizada'];
  const validStyle = ['transparencia', 'rayos_x', 'solido'] as const;
  const validQuality: AnatomyQualityLevel[] = ['movil', 'equilibrado', 'alto'];

  return {
    version: COMPARATIVE_ANATOMY_CONFIG_VERSION,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : base.name,
    leftSpecies: COMPARATIVE_SPECIES_IDS.includes(raw.leftSpecies as ComparativeSpeciesId)
      ? (raw.leftSpecies as ComparativeSpeciesId)
      : base.leftSpecies,
    rightSpecies: COMPARATIVE_SPECIES_IDS.includes(raw.rightSpecies as ComparativeSpeciesId)
      ? (raw.rightSpecies as ComparativeSpeciesId)
      : base.rightSpecies,
    focus: validFocus.includes(raw.focus as ComparativeFocusId)
      ? (raw.focus as ComparativeFocusId)
      : base.focus,
    scaleMode: validScale.includes(raw.scaleMode as ComparativeScaleMode)
      ? (raw.scaleMode as ComparativeScaleMode)
      : base.scaleMode,
    viewStyle: validStyle.includes(raw.viewStyle as typeof validStyle[number])
      ? (raw.viewStyle as typeof validStyle[number])
      : base.viewStyle,
    showLabels: typeof raw.showLabels === 'boolean' ? raw.showLabels : base.showLabels,
    playing: typeof raw.playing === 'boolean' ? raw.playing : base.playing,
    speedMultiplier: clampNumber(Number(raw.speedMultiplier ?? 1), 0.15, 2.5, 1),
    quality: validQuality.includes(raw.quality as AnatomyQualityLevel)
      ? (raw.quality as AnatomyQualityLevel)
      : base.quality,
  };
}

export function clampVeterinarySequenceConfig(
  raw?: Partial<VeterinarySequenceConfig> | null,
): VeterinarySequenceConfig | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.keyframes) || raw.keyframes.length === 0) {
    return null;
  }
  const species: VeterinarySpeciesId = VETERINARY_SPECIES_IDS.includes(raw.species as VeterinarySpeciesId)
    ? (raw.species as VeterinarySpeciesId)
    : 'perro';
  const durationSec = clampNumber(Number(raw.durationSec ?? 8), 1, 120, 8);
  const keyframes: VeterinarySequenceKeyframe[] = raw.keyframes
    .map((kf, idx): VeterinarySequenceKeyframe => ({
      timeSec: clampNumber(Number(kf?.timeSec ?? idx * 2), 0, durationSec, 0),
      label: typeof kf?.label === 'string' && kf.label.trim() ? kf.label.trim().slice(0, 60) : `Fotograma ${idx + 1}`,
      cameraAzimuthDeg: clampNumber(Number(kf?.cameraAzimuthDeg ?? 78), -360, 360, 78),
      cameraElevationDeg: clampNumber(Number(kf?.cameraElevationDeg ?? 10), -45, 75, 10),
      cameraDistanceFactor: clampNumber(Number(kf?.cameraDistanceFactor ?? 1), 0.3, 3.0, 1),
      targetYNormalized: clampNumber(Number(kf?.targetYNormalized ?? 0.45), 0.08, 0.98, 0.45),
      viewMode: (kf?.viewMode as VeterinaryViewMode) || 'transparencia_corporal',
      explodeAmount: clampNumber(Number(kf?.explodeAmount ?? 0), 0, 1, 0),
      cutPlaneDepth: clampNumber(Number(kf?.cutPlaneDepth ?? 0), -1, 1, 0),
      layerOpacities: kf?.layerOpacities && typeof kf.layerOpacities === 'object' ? { ...kf.layerOpacities } : {},
      highlightOrganId: typeof kf?.highlightOrganId === 'string' ? kf.highlightOrganId : null,
    }))
    .sort((a, b) => a.timeSec - b.timeSec);

  return {
    version: VET_SEQUENCE_CONFIG_VERSION,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `vet_seq_${Date.now()}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : 'Secuencia veterinaria',
    species,
    description: typeof raw.description === 'string' ? raw.description.slice(0, 240) : '',
    durationSec,
    loop: typeof raw.loop === 'boolean' ? raw.loop : true,
    keyframes,
  };
}

export function serializeVeterinaryAnatomyConfig(config: VeterinaryAnatomyConfig): string {
  return JSON.stringify(clampVeterinaryAnatomyConfig(config), null, 2);
}

export function parseVeterinaryAnatomyConfig(
  json: string,
): { ok: true; config: VeterinaryAnatomyConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'El JSON no contiene un VeterinaryAnatomyConfig válido.' };
    }
    return { ok: true, config: clampVeterinaryAnatomyConfig(parsed) };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para VeterinaryAnatomyConfig.' };
  }
}

export function serializeVeterinaryAnimationConfig(anim: VeterinaryAnimationConfig): string {
  return JSON.stringify(anim, null, 2);
}

export function parseVeterinaryAnimationConfig(
  json: string,
  species: VeterinarySpeciesId = 'perro',
): { ok: true; animation: VeterinaryAnimationConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'El JSON no contiene un VeterinaryAnimationConfig válido.' };
    }
    return { ok: true, animation: clampVeterinaryAnimationConfig(parsed, species) };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para VeterinaryAnimationConfig.' };
  }
}

export function serializeComparativeAnatomyConfig(comp: ComparativeAnatomyConfig): string {
  return JSON.stringify(clampComparativeAnatomyConfig(comp), null, 2);
}

export function parseComparativeAnatomyConfig(
  json: string,
): { ok: true; comparative: ComparativeAnatomyConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'El JSON no contiene un ComparativeAnatomyConfig válido.' };
    }
    return { ok: true, comparative: clampComparativeAnatomyConfig(parsed) };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para ComparativeAnatomyConfig.' };
  }
}

export function serializeVeterinarySequenceConfig(seq: VeterinarySequenceConfig): string {
  return JSON.stringify(seq, null, 2);
}

export function parseVeterinarySequenceConfig(
  json: string,
): { ok: true; sequence: VeterinarySequenceConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    const clamped = clampVeterinarySequenceConfig(parsed);
    if (!clamped) {
      return { ok: false, error: 'La secuencia veterinaria no contiene fotogramas clave válidos.' };
    }
    return { ok: true, sequence: clamped };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para VeterinarySequenceConfig.' };
  }
}

export function serializeVeterinaryBundle(
  config: VeterinaryAnatomyConfig,
  comparative: ComparativeAnatomyConfig,
  sequence: VeterinarySequenceConfig | null,
): string {
  const payload: VeterinaryBundleExport = {
    schema: 'anima3d.veterinary_anatomy_bundle.v1',
    exportedAt: new Date().toISOString(),
    veterinaryAnatomyConfig: clampVeterinaryAnatomyConfig(config),
    veterinaryAnimationConfig: clampVeterinaryAnimationConfig(config.animation, config.species),
    comparativeAnatomyConfig: clampComparativeAnatomyConfig(comparative),
    sequenceConfig: sequence,
  };
  return JSON.stringify(payload, null, 2);
}

export function getVetParticleBudgetForQuality(quality: AnatomyQualityLevel): number {
  if (quality === 'movil') return 22;
  if (quality === 'equilibrado') return 40;
  return 64;
}
