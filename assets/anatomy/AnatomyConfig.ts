/**
 * AnatomyConfig.ts
 * Schemas, defaults, character compatibility validation, clamping, and versioned JSON
 * serialization for the Human Anatomy Laboratory (Actualización 12.1 — ANIMA 3D Studio).
 */

export const ANATOMY_CONFIG_VERSION = '1.0.0' as const;
export const ANATOMY_ANIMATION_VERSION = '1.0.0' as const;
export const ANATOMY_SEQUENCE_VERSION = '1.0.0' as const;

export const ANATOMY_STORAGE_KEY = 'pedro3d.anatomy.config.v1';
export const ANATOMY_SAVED_CONFIGS_KEY = 'pedro3d.anatomy.saved.v1';
export const ANATOMY_SEQUENCES_STORAGE_KEY = 'pedro3d.anatomy.sequences.v1';

export type AnatomyLayerId =
  | 'piel'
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

export const ANATOMY_LAYER_IDS: readonly AnatomyLayerId[] = [
  'piel',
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

export type BiologicalSystemId =
  | 'todos'
  | 'esqueletico'
  | 'muscular'
  | 'digestivo'
  | 'respiratorio'
  | 'circulatorio'
  | 'nervioso'
  | 'urinario';

export type AnatomyViewMode =
  | 'cuerpo_completo'
  | 'rayos_x'
  | 'piel_transparente'
  | 'organo_aislado'
  | 'por_sistemas'
  | 'vista_ampliada'
  | 'corte_anatomico'
  | 'vista_explosionada';

export type MagnifiedStructureId = 'alveolos' | 'neurona' | 'nefrona';

export type CutPlaneAxis = 'sagital' | 'coronal' | 'transversal';

export type AnatomyCameraPresetId =
  | 'libre'
  | 'frontal'
  | 'posterior'
  | 'lateral'
  | 'primer_plano';

export type AnatomyQualityLevel = 'movil' | 'equilibrado' | 'alto';

export type AnatomyPostureAnimationId =
  | 'reposo'
  | 'respiracion_lenta'
  | 'respiracion_acelerada'
  | 'flexion_brazo'
  | 'caminar'
  | 'sentadilla';

export type DigestiveAnimationMode =
  | 'inactivo'
  | 'deglucion'
  | 'peristaltismo'
  | 'transito_completo'
  | 'secrecion_biliar';

export type NervousSignalMode =
  | 'inactivo'
  | 'movimiento_voluntario'
  | 'reflejo'
  | 'procesamiento_sensorial'
  | 'cerebro_musculos';

export type AnatomyDemoId =
  | 'corazon_circulacion'
  | 'pulmones_respiracion'
  | 'recorrido_digestivo'
  | 'contraccion_biceps'
  | 'esqueleto_caminando'
  | 'transmision_nerviosa'
  | 'sistema_urinario'
  | 'transicion_cinematografica';

export interface AnatomyLayerState {
  visible: boolean;
  opacity: number; // 0..1
}

export type AnatomyLayerMap = Record<AnatomyLayerId, AnatomyLayerState>;

export interface AnatomyCutPlaneConfig {
  enabled: boolean;
  axis: CutPlaneAxis;
  /** Normalized depth from -1 to 1 across the anatomical bounding box */
  depth: number;
  inverted: boolean;
}

export interface AnatomyBodyProportions {
  heightMeters: number;
  shoulderWidthScale: number;
  hipWidthScale: number;
  torsoDepthScale: number;
  headScale: number;
  limbThicknessScale: number;
  skinHex: string;
}

export interface AnatomyCharacterOption {
  id: string;
  label: string;
  subtitle: string;
  source: 'plantilla' | 'elenco' | 'creador' | 'incompatible_demo';
  compatible: boolean;
  incompatibilityReason?: string;
  proportions: AnatomyBodyProportions;
}

export interface AnatomyCompatibilityResult {
  compatible: boolean;
  reason?: string;
}

export interface AnatomyAnimationConfig {
  version: typeof ANATOMY_ANIMATION_VERSION;
  playing: boolean;
  speedMultiplier: number; // 0.25 | 0.5 | 1 | 1.5
  posture: AnatomyPostureAnimationId;
  heartRateBpm: number; // 45..160
  breathingRateRpm: number; // 8..34
  digestiveMode: DigestiveAnimationMode;
  nervousMode: NervousSignalMode;
  urinaryFlowActive: boolean;
  circulationFlowActive: boolean;
  gasExchangeActive: boolean;
}

export interface AnatomySequenceKeyframe {
  timeSec: number;
  label: string;
  cameraPreset: AnatomyCameraPresetId;
  cameraAzimuthDeg: number;
  cameraElevationDeg: number;
  cameraDistanceFactor: number;
  targetYNormalized: number;
  viewMode: AnatomyViewMode;
  explodeAmount: number;
  cutPlaneDepth: number;
  layerOpacities: Partial<Record<AnatomyLayerId, number>>;
  highlightOrganId?: string | null;
}

export interface AnatomySequenceConfig {
  version: typeof ANATOMY_SEQUENCE_VERSION;
  id: string;
  name: string;
  description: string;
  durationSec: number;
  loop: boolean;
  keyframes: AnatomySequenceKeyframe[];
}

export interface AnatomyConfig {
  version: typeof ANATOMY_CONFIG_VERSION;
  name: string;
  characterId: string;
  activeSystem: BiologicalSystemId;
  viewMode: AnatomyViewMode;
  magnifiedStructure: MagnifiedStructureId;
  selectedOrganId: string | null;
  isolatedOrganId: string | null;
  layers: AnatomyLayerMap;
  hiddenOrganIds: string[];
  cutPlane: AnatomyCutPlaneConfig;
  explodeAmount: number; // 0..1
  showLabels: boolean;
  cameraPreset: AnatomyCameraPresetId;
  quality: AnatomyQualityLevel;
  animation: AnatomyAnimationConfig;
  activeDemoId: AnatomyDemoId | null;
  activeSequenceId: string | null;
}

export interface AnatomySavedPreset {
  id: string;
  savedAt: string;
  config: AnatomyConfig;
}

export interface CustomHumanInputLike {
  id: string;
  name: string;
  heightMeters?: number;
  proportions?: {
    height?: number;
    shoulderWidth?: number;
    hipWidth?: number;
    headScale?: number;
    muscleBulk?: number;
    bodyFat?: number;
  };
  appearance?: {
    skinColor?: string;
  };
  ageGroup?: string;
}

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function createDefaultLayerMap(): AnatomyLayerMap {
  return {
    piel: { visible: true, opacity: 0.24 },
    tejido_adiposo: { visible: false, opacity: 0.35 },
    musculatura_superficial: { visible: false, opacity: 0.65 },
    musculatura_profunda: { visible: false, opacity: 0.72 },
    esqueleto: { visible: true, opacity: 0.92 },
    organos_internos: { visible: true, opacity: 1.0 },
    sistema_digestivo: { visible: true, opacity: 0.95 },
    sistema_respiratorio: { visible: true, opacity: 0.92 },
    sistema_circulatorio: { visible: true, opacity: 1.0 },
    sistema_nervioso: { visible: true, opacity: 0.95 },
    sistema_urinario: { visible: true, opacity: 0.95 },
  };
}

export function createDefaultAnimationConfig(): AnatomyAnimationConfig {
  return {
    version: ANATOMY_ANIMATION_VERSION,
    playing: true,
    speedMultiplier: 1,
    posture: 'respiracion_lenta',
    heartRateBpm: 72,
    breathingRateRpm: 14,
    digestiveMode: 'peristaltismo',
    nervousMode: 'cerebro_musculos',
    urinaryFlowActive: true,
    circulationFlowActive: true,
    gasExchangeActive: true,
  };
}

export function createDefaultAnatomyConfig(): AnatomyConfig {
  return {
    version: ANATOMY_CONFIG_VERSION,
    name: 'Estudio anatómico estándar',
    characterId: 'referencia_adulto',
    activeSystem: 'todos',
    viewMode: 'piel_transparente',
    magnifiedStructure: 'alveolos',
    selectedOrganId: 'corazon',
    isolatedOrganId: null,
    layers: createDefaultLayerMap(),
    hiddenOrganIds: [],
    cutPlane: {
      enabled: false,
      axis: 'sagital',
      depth: 0,
      inverted: false,
    },
    explodeAmount: 0,
    showLabels: true,
    cameraPreset: 'frontal',
    quality: 'movil',
    animation: createDefaultAnimationConfig(),
    activeDemoId: null,
    activeSequenceId: null,
  };
}

export const BUILTIN_ANATOMY_CHARACTERS: readonly AnatomyCharacterOption[] = [
  {
    id: 'referencia_adulto',
    label: 'Plantilla adulta de referencia',
    subtitle: '1.75 m · Proporción anatómica neutra',
    source: 'plantilla',
    compatible: true,
    proportions: {
      heightMeters: 1.75,
      shoulderWidthScale: 1.0,
      hipWidthScale: 1.0,
      torsoDepthScale: 1.0,
      headScale: 1.0,
      limbThicknessScale: 1.0,
      skinHex: '#d9b194',
    },
  },
  {
    id: 'pedro',
    label: 'Pedro',
    subtitle: '1.75 m · Elenco principal (compatible)',
    source: 'elenco',
    compatible: true,
    proportions: {
      heightMeters: 1.75,
      shoulderWidthScale: 1.04,
      hipWidthScale: 0.96,
      torsoDepthScale: 1.02,
      headScale: 1.0,
      limbThicknessScale: 1.02,
      skinHex: '#cfa180',
    },
  },
  {
    id: 'elena-adult-f',
    label: 'Elena',
    subtitle: '1.68 m · Elenco principal (compatible)',
    source: 'elenco',
    compatible: true,
    proportions: {
      heightMeters: 1.68,
      shoulderWidthScale: 0.92,
      hipWidthScale: 1.05,
      torsoDepthScale: 0.94,
      headScale: 0.97,
      limbThicknessScale: 0.92,
      skinHex: '#dcb698',
    },
  },
  {
    id: 'daniel',
    label: 'Daniel',
    subtitle: '1.80 m · Elenco principal (compatible)',
    source: 'elenco',
    compatible: true,
    proportions: {
      heightMeters: 1.8,
      shoulderWidthScale: 1.08,
      hipWidthScale: 0.98,
      torsoDepthScale: 1.06,
      headScale: 1.01,
      limbThicknessScale: 1.07,
      skinHex: '#c59676',
    },
  },
  {
    id: 'leo-nino',
    label: 'Leo (infantil)',
    subtitle: '1.18 m · No compatible con plantilla adulta',
    source: 'incompatible_demo',
    compatible: false,
    incompatibilityReason:
      'Leo posee proporciones infantiles (1.18 m). El Laboratorio anatómico 12.1 requiere anatomía humana adulta (1.45 m – 2.05 m) para evitar distorsiones de órganos y esqueleto.',
    proportions: {
      heightMeters: 1.75,
      shoulderWidthScale: 1.0,
      hipWidthScale: 1.0,
      torsoDepthScale: 1.0,
      headScale: 1.0,
      limbThicknessScale: 1.0,
      skinHex: '#d9b194',
    },
  },
];

/**
 * Validates whether a human character has anatomical proportions within supported adult bounds.
 * Incompatible characters (children, cartoon extremes, non-humans) are explicitly rejected
 * rather than stretching or clipping internal organs.
 */
export function validateCharacterAnatomyCompatibility(input: {
  heightMeters?: number;
  headScale?: number;
  shoulderWidthScale?: number;
  hipWidthScale?: number;
  ageGroup?: string;
}): AnatomyCompatibilityResult {
  if (input.ageGroup && ['child', 'kid', 'toddler', 'nino', 'infantil', 'bebe'].includes(input.ageGroup.toLowerCase())) {
    return {
      compatible: false,
      reason:
        'Los personajes infantiles o juveniles no son compatibles con la plantilla anatómica adulta para evitar deformaciones irreales.',
    };
  }
  const height = input.heightMeters ?? 1.75;
  if (height < 1.45 || height > 2.05) {
    return {
      compatible: false,
      reason: `Estatura fuera de rango compatible (${height.toFixed(2)} m). Se admiten proporciones humanas adultas entre 1.45 m y 2.05 m.`,
    };
  }
  const headScale = input.headScale ?? 1.0;
  if (headScale < 0.78 || headScale > 1.25) {
    return {
      compatible: false,
      reason:
        'Proporción craneal estilizada fuera de rango anatómico. Se conserva la plantilla adulta sin distorsionar el cráneo ni el encéfalo.',
    };
  }
  const shoulder = input.shoulderWidthScale ?? 1.0;
  const hip = input.hipWidthScale ?? 1.0;
  if (shoulder < 0.75 || shoulder > 1.32 || hip < 0.75 || hip > 1.32) {
    return {
      compatible: false,
      reason:
        'Ancho de torso o pelvis extremo para ajuste automático de vísceras y caja torácica.',
    };
  }
  return { compatible: true };
}

export function buildAnatomyCharacterOptions(
  customHumans: readonly CustomHumanInputLike[] = [],
): AnatomyCharacterOption[] {
  const result: AnatomyCharacterOption[] = [...BUILTIN_ANATOMY_CHARACTERS];
  for (const ch of customHumans) {
    const heightMeters = ch.heightMeters ?? ch.proportions?.height ?? 1.74;
    const shoulderWidthScale = ch.proportions?.shoulderWidth ?? 1.0;
    const hipWidthScale = ch.proportions?.hipWidth ?? 1.0;
    const headScale = ch.proportions?.headScale ?? 1.0;
    const check = validateCharacterAnatomyCompatibility({
      heightMeters,
      headScale,
      shoulderWidthScale,
      hipWidthScale,
      ageGroup: ch.ageGroup,
    });
    const limbScale = clampNumber(
      1 + ((ch.proportions?.muscleBulk ?? 0) * 0.14) + ((ch.proportions?.bodyFat ?? 0) * 0.1),
      0.84,
      1.18,
      1.0,
    );
    result.push({
      id: `custom:${ch.id}`,
      label: ch.name || 'Personaje personalizado',
      subtitle: check.compatible
        ? `${heightMeters.toFixed(2)} m · Personaje del Creador`
        : `${heightMeters.toFixed(2)} m · Proporción incompatible`,
      source: 'creador',
      compatible: check.compatible,
      incompatibilityReason: check.reason,
      proportions: check.compatible
        ? {
            heightMeters: clampNumber(heightMeters, 1.45, 2.05, 1.75),
            shoulderWidthScale: clampNumber(shoulderWidthScale, 0.82, 1.22, 1.0),
            hipWidthScale: clampNumber(hipWidthScale, 0.82, 1.22, 1.0),
            torsoDepthScale: clampNumber(1 + (ch.proportions?.bodyFat ?? 0) * 0.14, 0.85, 1.2, 1.0),
            headScale: clampNumber(headScale, 0.85, 1.15, 1.0),
            limbThicknessScale: limbScale,
            skinHex: ch.appearance?.skinColor || '#d7ad8d',
          }
        : BUILTIN_ANATOMY_CHARACTERS[0].proportions,
    });
  }
  return result;
}

export function resolveAnatomyCharacter(
  characterId: string,
  options: readonly AnatomyCharacterOption[] = BUILTIN_ANATOMY_CHARACTERS,
): AnatomyCharacterOption {
  return options.find((o) => o.id === characterId) ?? BUILTIN_ANATOMY_CHARACTERS[0];
}

export function clampAnatomyAnimationConfig(
  raw?: Partial<AnatomyAnimationConfig> | null,
): AnatomyAnimationConfig {
  const base = createDefaultAnimationConfig();
  if (!raw || typeof raw !== 'object') return base;
  const validPostures: AnatomyPostureAnimationId[] = [
    'reposo',
    'respiracion_lenta',
    'respiracion_acelerada',
    'flexion_brazo',
    'caminar',
    'sentadilla',
  ];
  const validDigestive: DigestiveAnimationMode[] = [
    'inactivo',
    'deglucion',
    'peristaltismo',
    'transito_completo',
    'secrecion_biliar',
  ];
  const validNervous: NervousSignalMode[] = [
    'inactivo',
    'movimiento_voluntario',
    'reflejo',
    'procesamiento_sensorial',
    'cerebro_musculos',
  ];
  return {
    version: ANATOMY_ANIMATION_VERSION,
    playing: typeof raw.playing === 'boolean' ? raw.playing : base.playing,
    speedMultiplier: clampNumber(Number(raw.speedMultiplier ?? base.speedMultiplier), 0.1, 2.5, base.speedMultiplier),
    posture: validPostures.includes(raw.posture as AnatomyPostureAnimationId)
      ? (raw.posture as AnatomyPostureAnimationId)
      : base.posture,
    heartRateBpm: Math.round(clampNumber(Number(raw.heartRateBpm ?? base.heartRateBpm), 40, 170, base.heartRateBpm)),
    breathingRateRpm: Math.round(
      clampNumber(Number(raw.breathingRateRpm ?? base.breathingRateRpm), 6, 36, base.breathingRateRpm),
    ),
    digestiveMode: validDigestive.includes(raw.digestiveMode as DigestiveAnimationMode)
      ? (raw.digestiveMode as DigestiveAnimationMode)
      : base.digestiveMode,
    nervousMode: validNervous.includes(raw.nervousMode as NervousSignalMode)
      ? (raw.nervousMode as NervousSignalMode)
      : base.nervousMode,
    urinaryFlowActive:
      typeof raw.urinaryFlowActive === 'boolean' ? raw.urinaryFlowActive : base.urinaryFlowActive,
    circulationFlowActive:
      typeof raw.circulationFlowActive === 'boolean' ? raw.circulationFlowActive : base.circulationFlowActive,
    gasExchangeActive:
      typeof raw.gasExchangeActive === 'boolean' ? raw.gasExchangeActive : base.gasExchangeActive,
  };
}

export function clampAnatomyConfig(raw?: Partial<AnatomyConfig> | null): AnatomyConfig {
  const base = createDefaultAnatomyConfig();
  if (!raw || typeof raw !== 'object') return base;

  const validSystems: BiologicalSystemId[] = [
    'todos',
    'esqueletico',
    'muscular',
    'digestivo',
    'respiratorio',
    'circulatorio',
    'nervioso',
    'urinario',
  ];
  const validModes: AnatomyViewMode[] = [
    'cuerpo_completo',
    'rayos_x',
    'piel_transparente',
    'organo_aislado',
    'por_sistemas',
    'vista_ampliada',
    'corte_anatomico',
    'vista_explosionada',
  ];
  const validMagnified: MagnifiedStructureId[] = ['alveolos', 'neurona', 'nefrona'];
  const validAxes: CutPlaneAxis[] = ['sagital', 'coronal', 'transversal'];
  const validCameras: AnatomyCameraPresetId[] = ['libre', 'frontal', 'posterior', 'lateral', 'primer_plano'];
  const validQualities: AnatomyQualityLevel[] = ['movil', 'equilibrado', 'alto'];

  const layers = createDefaultLayerMap();
  if (raw.layers && typeof raw.layers === 'object') {
    for (const id of ANATOMY_LAYER_IDS) {
      const incoming = raw.layers[id];
      if (incoming && typeof incoming === 'object') {
        layers[id] = {
          visible: typeof incoming.visible === 'boolean' ? incoming.visible : layers[id].visible,
          opacity: clampNumber(Number(incoming.opacity), 0, 1, layers[id].opacity),
        };
      }
    }
  }

  return {
    version: ANATOMY_CONFIG_VERSION,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : base.name,
    characterId: typeof raw.characterId === 'string' && raw.characterId.trim() ? raw.characterId : base.characterId,
    activeSystem: validSystems.includes(raw.activeSystem as BiologicalSystemId)
      ? (raw.activeSystem as BiologicalSystemId)
      : base.activeSystem,
    viewMode: validModes.includes(raw.viewMode as AnatomyViewMode)
      ? (raw.viewMode as AnatomyViewMode)
      : base.viewMode,
    magnifiedStructure: validMagnified.includes(raw.magnifiedStructure as MagnifiedStructureId)
      ? (raw.magnifiedStructure as MagnifiedStructureId)
      : base.magnifiedStructure,
    selectedOrganId: typeof raw.selectedOrganId === 'string' ? raw.selectedOrganId : null,
    isolatedOrganId: typeof raw.isolatedOrganId === 'string' ? raw.isolatedOrganId : null,
    layers,
    hiddenOrganIds: Array.isArray(raw.hiddenOrganIds)
      ? Array.from(new Set(raw.hiddenOrganIds.filter((s): s is string => typeof s === 'string')))
      : [],
    cutPlane: {
      enabled: typeof raw.cutPlane?.enabled === 'boolean' ? raw.cutPlane.enabled : base.cutPlane.enabled,
      axis: validAxes.includes(raw.cutPlane?.axis as CutPlaneAxis) ? (raw.cutPlane!.axis as CutPlaneAxis) : base.cutPlane.axis,
      depth: clampNumber(Number(raw.cutPlane?.depth ?? 0), -1, 1, 0),
      inverted: typeof raw.cutPlane?.inverted === 'boolean' ? raw.cutPlane.inverted : false,
    },
    explodeAmount: clampNumber(Number(raw.explodeAmount ?? 0), 0, 1, 0),
    showLabels: typeof raw.showLabels === 'boolean' ? raw.showLabels : base.showLabels,
    cameraPreset: validCameras.includes(raw.cameraPreset as AnatomyCameraPresetId)
      ? (raw.cameraPreset as AnatomyCameraPresetId)
      : base.cameraPreset,
    quality: validQualities.includes(raw.quality as AnatomyQualityLevel)
      ? (raw.quality as AnatomyQualityLevel)
      : base.quality,
    animation: clampAnatomyAnimationConfig(raw.animation),
    activeDemoId: typeof raw.activeDemoId === 'string' ? (raw.activeDemoId as AnatomyDemoId) : null,
    activeSequenceId: typeof raw.activeSequenceId === 'string' ? raw.activeSequenceId : null,
  };
}

export function clampAnatomySequenceConfig(raw?: Partial<AnatomySequenceConfig> | null): AnatomySequenceConfig | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.keyframes) || raw.keyframes.length === 0) {
    return null;
  }
  const durationSec = clampNumber(Number(raw.durationSec ?? 8), 1, 120, 8);
  const keyframes: AnatomySequenceKeyframe[] = raw.keyframes
    .map((kf, idx): AnatomySequenceKeyframe => ({
      timeSec: clampNumber(Number(kf?.timeSec ?? idx * 2), 0, durationSec, 0),
      label: typeof kf?.label === 'string' && kf.label.trim() ? kf.label.trim().slice(0, 60) : `Fotograma ${idx + 1}`,
      cameraPreset: (kf?.cameraPreset as AnatomyCameraPresetId) || 'frontal',
      cameraAzimuthDeg: clampNumber(Number(kf?.cameraAzimuthDeg ?? 0), -360, 360, 0),
      cameraElevationDeg: clampNumber(Number(kf?.cameraElevationDeg ?? 8), -45, 75, 8),
      cameraDistanceFactor: clampNumber(Number(kf?.cameraDistanceFactor ?? 1), 0.3, 3.0, 1),
      targetYNormalized: clampNumber(Number(kf?.targetYNormalized ?? 0.52), 0.08, 0.98, 0.52),
      viewMode: (kf?.viewMode as AnatomyViewMode) || 'piel_transparente',
      explodeAmount: clampNumber(Number(kf?.explodeAmount ?? 0), 0, 1, 0),
      cutPlaneDepth: clampNumber(Number(kf?.cutPlaneDepth ?? 0), -1, 1, 0),
      layerOpacities: kf?.layerOpacities && typeof kf.layerOpacities === 'object' ? { ...kf.layerOpacities } : {},
      highlightOrganId: typeof kf?.highlightOrganId === 'string' ? kf.highlightOrganId : null,
    }))
    .sort((a, b) => a.timeSec - b.timeSec);

  return {
    version: ANATOMY_SEQUENCE_VERSION,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `seq_${Date.now()}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : 'Secuencia anatómica',
    description: typeof raw.description === 'string' ? raw.description.slice(0, 220) : '',
    durationSec,
    loop: typeof raw.loop === 'boolean' ? raw.loop : true,
    keyframes,
  };
}

export function serializeAnatomyConfig(config: AnatomyConfig): string {
  return JSON.stringify(clampAnatomyConfig(config), null, 2);
}

export function parseAnatomyConfig(json: string): { ok: true; config: AnatomyConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'El archivo JSON no contiene un objeto AnatomyConfig válido.' };
    }
    return { ok: true, config: clampAnatomyConfig(parsed) };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para AnatomyConfig.' };
  }
}

export function serializeAnatomyAnimationConfig(anim: AnatomyAnimationConfig): string {
  return JSON.stringify(clampAnatomyAnimationConfig(anim), null, 2);
}

export function parseAnatomyAnimationConfig(
  json: string,
): { ok: true; animation: AnatomyAnimationConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'El JSON no contiene una configuración de animación válida.' };
    }
    return { ok: true, animation: clampAnatomyAnimationConfig(parsed) };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para AnatomyAnimationConfig.' };
  }
}

export function serializeAnatomySequenceConfig(seq: AnatomySequenceConfig): string {
  return JSON.stringify(seq, null, 2);
}

export function parseAnatomySequenceConfig(
  json: string,
): { ok: true; sequence: AnatomySequenceConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    const clamped = clampAnatomySequenceConfig(parsed);
    if (!clamped) {
      return { ok: false, error: 'La secuencia no contiene fotogramas clave válidos.' };
    }
    return { ok: true, sequence: clamped };
  } catch {
    return { ok: false, error: 'Formato JSON inválido para AnatomySequenceConfig.' };
  }
}

export interface AnatomyBundleExport {
  schema: 'anima3d.human_anatomy_bundle.v1';
  exportedAt: string;
  anatomyConfig: AnatomyConfig;
  animationConfig: AnatomyAnimationConfig;
  sequenceConfig: AnatomySequenceConfig | null;
}

export function serializeAnatomyBundle(
  config: AnatomyConfig,
  sequence: AnatomySequenceConfig | null,
): string {
  const payload: AnatomyBundleExport = {
    schema: 'anima3d.human_anatomy_bundle.v1',
    exportedAt: new Date().toISOString(),
    anatomyConfig: clampAnatomyConfig(config),
    animationConfig: clampAnatomyAnimationConfig(config.animation),
    sequenceConfig: sequence,
  };
  return JSON.stringify(payload, null, 2);
}

export function getParticleBudgetForQuality(quality: AnatomyQualityLevel): number {
  if (quality === 'movil') return 28;
  if (quality === 'equilibrado') return 52;
  return 80;
}
