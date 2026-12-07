import type { AnimaActionId, AnimaCharacterDescriptor } from '../characters/animaCharactersData';

export const ANIMAL_CONFIG_SCHEMA_VERSION = 1 as const;
export const CUSTOM_ANIMALS_STORAGE_KEY = 'pedro_anima_custom_animals_v1';

export type AnimalCategoryId = 'domesticos' | 'granja' | 'silvestres';

export type AnimalSpeciesId =
  | 'gato'
  | 'perro'
  | 'conejo'
  | 'caballo'
  | 'burro'
  | 'vaca'
  | 'cerdo'
  | 'oveja'
  | 'cabra'
  | 'lobo'
  | 'zorro'
  | 'venado'
  | 'oso'
  | 'leon'
  | 'tigre';

export type AnimalRigFamily =
  | 'felido'
  | 'canido'
  | 'equido'
  | 'rumiante'
  | 'suido'
  | 'ursido'
  | 'lagomorfo';

export type AnimalAgeStage = 'cria' | 'juvenil' | 'adulto' | 'adulto_mayor';

export type AnimalCoatType =
  | 'pelo_corto'
  | 'pelo_largo'
  | 'pelo_abundante'
  | 'sin_pelo'
  | 'lana';

export type AnimalCoatPattern =
  | 'solido'
  | 'atigrado'
  | 'manchado'
  | 'bicolor'
  | 'tricolor'
  | 'rayado'
  | 'moteado'
  | 'degradado';

export type AnimalGeneralAnimationId =
  | 'reposo'
  | 'respirar'
  | 'caminar'
  | 'trotar'
  | 'correr'
  | 'dormir'
  | 'acostarse'
  | 'levantarse'
  | 'comer'
  | 'beber'
  | 'mirar_alrededor'
  | 'olfatear'
  | 'rascarse'
  | 'sacudirse';

export type AnimalSpecificAnimationId =
  | 'acicalarse'
  | 'arquear_lomo'
  | 'acechar'
  | 'saltar'
  | 'mover_cola'
  | 'sentarse'
  | 'jadear'
  | 'ladrar'
  | 'excavar'
  | 'galopar'
  | 'pastar'
  | 'sacudir_crin'
  | 'mover_orejas'
  | 'rumiar';

export type AnimalAnimationId = AnimalGeneralAnimationId | AnimalSpecificAnimationId;

export type AnimalBehaviorId =
  | 'relajado'
  | 'alerta'
  | 'curioso'
  | 'asustado'
  | 'defensivo'
  | 'jugueton'
  | 'cansado';

export type AnimalCameraViewId = 'frontal' | 'lateral' | 'posterior' | 'superior';

export type AnimalEarOrientation = 'erguidas' | 'semicaidas' | 'caidas' | 'laterales';

export interface AnimalAnatomyConfig {
  /** Overall scale factor within species bounds (e.g. 0.72..1.32) */
  overallSize: number;
  /** Build / musculature mass (0.72 slim .. 1.38 heavy) */
  build: number;
  /** Torso length multiplier */
  bodyLength: number;
  /** Torso width multiplier */
  torsoWidth: number;
  /** Head size multiplier */
  headSize: number;
  /** Neck length multiplier */
  neckLength: number;
  /** Leg length multiplier */
  limbLength: number;
  /** Paw / hoof size multiplier */
  pawSize: number;
  /** Snout / muzzle length multiplier */
  snoutLength: number;
  /** Ear size multiplier */
  earSize: number;
  /** Ear orientation style */
  earOrientation: AnimalEarOrientation;
  /** Tail length multiplier */
  tailLength: number;
  /** Tail thickness / fluffiness multiplier */
  tailThickness: number;
  /** Iris eye color hex */
  eyeColor: string;
}

export interface AnimalCoatConfig {
  coatType: AnimalCoatType;
  pattern: AnimalCoatPattern;
  primaryColor: string;
  secondaryColor: string;
  tertiaryColor: string;
}

export interface AnimalAccessoriesConfig {
  collar: boolean;
  collarColor: string;
  tag: boolean;
  tagColor: string;
  harness: boolean;
  harnessColor: string;
  leash: boolean;
  leashColor: string;
  saddle: boolean;
  saddleColor: string;
  halter: boolean;
  halterColor: string;
}

export interface AnimalConfig {
  schemaVersion: typeof ANIMAL_CONFIG_SCHEMA_VERSION;
  id: string;
  name: string;
  shortName: string;
  species: AnimalSpeciesId;
  breedId: string;
  ageStage: AnimalAgeStage;
  anatomy: AnimalAnatomyConfig;
  coat: AnimalCoatConfig;
  accessories: AnimalAccessoriesConfig;
  defaultAnimation: AnimalAnimationId;
  behavior: AnimalBehaviorId;
  outlineDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnimalSpeciesLimits {
  overallSize: [number, number];
  build: [number, number];
  bodyLength: [number, number];
  torsoWidth: [number, number];
  headSize: [number, number];
  neckLength: [number, number];
  limbLength: [number, number];
  pawSize: [number, number];
  snoutLength: [number, number];
  earSize: [number, number];
  tailLength: [number, number];
  tailThickness: [number, number];
}

export interface AnimalComputedProportions {
  species: AnimalSpeciesId;
  rigFamily: AnimalRigFamily;
  /** Total standing height at top of head/ears in meters */
  totalHeight: number;
  /** Standing height at withers/shoulders in meters */
  shoulderHeight: number;
  /** Horizontal spine length from chest to rump in meters */
  bodyLength: number;
  /** Torso width (X) in meters */
  bodyWidth: number;
  /** Torso depth (Y chest height) in meters */
  chestHeight: number;
  /** Rump / hip width (X) */
  rumpWidth: number;
  /** Center Y of the spine root when standing */
  bodyCenterY: number;
  /** Neck length and radius */
  neckLength: number;
  neckRadius: number;
  /** Neck forward pitch angle in radians (higher = more upright like horse/deer) */
  neckBasePitch: number;
  /** Cranium dimensions */
  headW: number;
  headH: number;
  headD: number;
  /** Muzzle / snout dimensions */
  snoutW: number;
  snoutH: number;
  snoutL: number;
  snoutDropY: number;
  /** Ear dimensions */
  earLen: number;
  earWidth: number;
  earDepth: number;
  earOrientation: AnimalEarOrientation;
  earShape: 'pointed' | 'rounded' | 'long' | 'floppy' | 'lateral' | 'tufted';
  /** Leg dimensions */
  legLength: number;
  frontLegSpreadX: number;
  hindLegSpreadX: number;
  frontHipZ: number;
  hindHipZ: number;
  upperLegThick: number;
  lowerLegThick: number;
  pawW: number;
  pawH: number;
  pawL: number;
  footHalfH: number;
  footType: 'paw' | 'hoof' | 'cloven' | 'bear_paw' | 'rabbit_paw';
  /** Tail dimensions */
  tailLength: number;
  tailBaseRadius: number;
  tailSegments: number;
  tailStyle: 'sleek' | 'bushy' | 'plume' | 'curled' | 'pom' | 'horse' | 'tufted' | 'stub' | 'corkscrew';
  /** Eye size */
  eyeScale: number;
  eyeSideOffset: number;
  /** Species anatomical features scaled by age */
  maneScale: number;
  hasHorseMane: boolean;
  hasLionMane: boolean;
  hasHorns: 'none' | 'cow' | 'goat';
  hornScale: number;
  hasAntlers: boolean;
  antlerScale: number;
  hasUdder: boolean;
  hasPigSnout: boolean;
  hasWoolFleece: boolean;
  hasShoulderHump: boolean;
  hasChinBeard: boolean;
  hasCheekRuff: boolean;
  /** Age posture modifiers */
  agePostureDrop: number;
  ageGaitSpeed: number;
  coatFluffScale: number;
}

export interface AnimalCameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
}

export const ANIMAL_AGE_STAGES: readonly {
  id: AnimalAgeStage;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  { id: 'cria', label: 'Cría', shortLabel: 'Cría', description: 'Cabeza grande, hocico corto y cuerpo compacto' },
  { id: 'juvenil', label: 'Juvenil', shortLabel: 'Juvenil', description: 'Extremidades largas y complexión ágil' },
  { id: 'adulto', label: 'Adulto', shortLabel: 'Adulto', description: 'Proporciones completas de la especie' },
  { id: 'adulto_mayor', label: 'Adulto mayor', shortLabel: 'Mayor', description: 'Postura serena y complexión asentada' },
];

export const ANIMAL_COAT_TYPES: readonly {
  id: AnimalCoatType;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'pelo_corto', label: 'Pelo corto', shortLabel: 'Corto' },
  { id: 'pelo_largo', label: 'Pelo largo', shortLabel: 'Largo' },
  { id: 'pelo_abundante', label: 'Pelo abundante', shortLabel: 'Abundante' },
  { id: 'sin_pelo', label: 'Piel sin pelo', shortLabel: 'Sin pelo' },
  { id: 'lana', label: 'Lana', shortLabel: 'Lana' },
];

export const ANIMAL_COAT_PATTERNS: readonly {
  id: AnimalCoatPattern;
  label: string;
  shortLabel: string;
  usesSecondary: boolean;
  usesTertiary: boolean;
}[] = [
  { id: 'solido', label: 'Color sólido', shortLabel: 'Sólido', usesSecondary: false, usesTertiary: false },
  { id: 'atigrado', label: 'Atigrado', shortLabel: 'Atigrado', usesSecondary: true, usesTertiary: false },
  { id: 'manchado', label: 'Manchado', shortLabel: 'Manchado', usesSecondary: true, usesTertiary: false },
  { id: 'bicolor', label: 'Bicolor', shortLabel: 'Bicolor', usesSecondary: true, usesTertiary: false },
  { id: 'tricolor', label: 'Tricolor', shortLabel: 'Tricolor', usesSecondary: true, usesTertiary: true },
  { id: 'rayado', label: 'Rayado', shortLabel: 'Rayado', usesSecondary: true, usesTertiary: true },
  { id: 'moteado', label: 'Moteado', shortLabel: 'Moteado', usesSecondary: true, usesTertiary: false },
  { id: 'degradado', label: 'Degradado', shortLabel: 'Degradado', usesSecondary: true, usesTertiary: false },
];

export const ANIMAL_EAR_ORIENTATIONS: readonly {
  id: AnimalEarOrientation;
  label: string;
}[] = [
  { id: 'erguidas', label: 'Erguidas' },
  { id: 'semicaidas', label: 'Semicaídas' },
  { id: 'caidas', label: 'Caídas' },
  { id: 'laterales', label: 'Laterales' },
];

export const ANIMAL_CAMERA_VIEWS: readonly {
  id: AnimalCameraViewId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'frontal', label: 'Frontal', shortLabel: 'Frontal' },
  { id: 'lateral', label: 'Lateral', shortLabel: 'Lateral' },
  { id: 'posterior', label: 'Posterior', shortLabel: 'Atrás' },
  { id: 'superior', label: 'Superior', shortLabel: 'Arriba' },
];

export const ANIMAL_FUR_SWATCHES: readonly string[] = [
  '#f4efe7',
  '#e3d0b5',
  '#d29a58',
  '#c86f34',
  '#a66a3c',
  '#8c5330',
  '#63412d',
  '#45342b',
  '#242326',
  '#8b8c8e',
  '#b8b2a6',
  '#d48d88',
  '#e6b99c',
  '#5d5044',
];

export const ANIMAL_EYE_SWATCHES: readonly string[] = [
  '#4b3424',
  '#8d5b28',
  '#c78d2c',
  '#6f9446',
  '#4b84a8',
  '#7cc0e0',
  '#232124',
  '#a84c45',
];

export const ANIMAL_ACCESSORY_SWATCHES: readonly string[] = [
  '#c73b32',
  '#2563a8',
  '#2e7d52',
  '#d97706',
  '#6b4226',
  '#26262a',
  '#7c3aed',
  '#d4a534',
  '#e2e8f0',
];

export function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return (min + max) * 0.5;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function makeShortAnimalName(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'Animal';
  return cleaned.length <= 13 ? cleaned : `${cleaned.slice(0, 12).trimEnd()}…`;
}

export function generateCustomAnimalId(prefix = 'animal'): string {
  const slug = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 14) || 'animal';
  const rand = Math.random().toString(36).slice(2, 7);
  return `custom-animal-${slug}-${Date.now().toString(36).slice(-4)}${rand}`;
}

export function cloneAnimalConfig(config: AnimalConfig): AnimalConfig {
  return {
    ...config,
    anatomy: { ...config.anatomy },
    coat: { ...config.coat },
    accessories: { ...config.accessories },
  };
}

export function duplicateAnimalConfig(source: AnimalConfig): AnimalConfig {
  const now = new Date().toISOString();
  const baseName = source.name.replace(/\s+\(copia(?:\s+\d+)?\)$/i, '').trim() || 'Animal';
  const nextName = `${baseName} (copia)`;
  return {
    ...cloneAnimalConfig(source),
    id: generateCustomAnimalId(source.species),
    name: nextName,
    shortName: makeShortAnimalName(nextName),
    createdAt: now,
    updatedAt: now,
  };
}

export function serializeAnimalConfig(config: AnimalConfig): string {
  return JSON.stringify(config, null, 2);
}

/** Maps ANIMA Cast/House actions to equivalent AnimalAnimationId values. */
export function mapAnimaActionToAnimalAnimation(
  action: AnimaActionId,
  supported: readonly AnimalAnimationId[]
): AnimalAnimationId {
  const map: Partial<Record<AnimaActionId, AnimalAnimationId[]>> = {
    idle: ['reposo', 'respirar'],
    walk: ['caminar', 'trotar'],
    run: ['correr', 'galopar', 'trotar'],
    sit: ['sentarse', 'acostarse', 'reposo'],
    stand: ['levantarse', 'reposo'],
    look: ['mirar_alrededor', 'olfatear'],
    lie: ['acostarse', 'dormir'],
    groom: ['acicalarse', 'sacudirse', 'rascarse'],
    tail: ['mover_cola', 'mover_orejas', 'sacudir_crin', 'reposo'],
    blink: ['respirar', 'reposo'],
  };
  const candidates = map[action] ?? ['reposo'];
  for (const candidate of candidates) {
    if (supported.includes(candidate)) return candidate;
  }
  return supported[0] ?? 'reposo';
}

/** Maps an AnimalConfig to an AnimaCharacterDescriptor so it registers in Elenco & Casa seamlessly. */
export function animalConfigToDescriptor(
  config: AnimalConfig,
  computedHeightMeters: number,
  speciesLabel: string,
  breedLabel: string | null,
  supportedAnimalAnims: readonly AnimalAnimationId[]
): AnimaCharacterDescriptor {
  const supportedActions: AnimaActionId[] = ['idle', 'walk', 'run'];
  if (supportedAnimalAnims.includes('sentarse')) supportedActions.push('sit');
  supportedActions.push('lie', 'look');
  if (supportedAnimalAnims.includes('acicalarse')) supportedActions.push('groom');
  if (supportedAnimalAnims.includes('mover_cola')) supportedActions.push('tail');
  supportedActions.push('blink');

  const role = breedLabel ? `${speciesLabel} · ${breedLabel}` : speciesLabel;
  return {
    id: config.id,
    name: config.name,
    shortName: makeShortAnimalName(config.shortName || config.name),
    role,
    sourceType: 'procedural',
    heightMeters: Number(computedHeightMeters.toFixed(2)),
    kind: config.species === 'gato' ? 'cat' : config.species === 'perro' ? 'dog' : 'animal',
    supportedAnimations: supportedActions,
    palette: {
      skin: config.coat.primaryColor,
      hair: config.coat.secondaryColor,
      shirt: config.coat.primaryColor,
      pants: config.coat.secondaryColor,
      shoes: config.coat.tertiaryColor,
    },
    isCustom: true,
    animalConfig: cloneAnimalConfig(config),
  };
}

export function loadCustomAnimals(
  normalizeFn: (raw: unknown) => AnimalConfig | null,
  storage?: Pick<Storage, 'getItem'>
): AnimalConfig[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(CUSTOM_ANIMALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: AnimalConfig[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const normalized = normalizeFn(item);
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id);
        out.push(normalized);
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCustomAnimals(
  animals: readonly AnimalConfig[],
  storage?: Pick<Storage, 'setItem'>
): boolean {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return false;
  try {
    target.setItem(CUSTOM_ANIMALS_STORAGE_KEY, JSON.stringify(animals));
    return true;
  } catch {
    return false;
  }
}

/**
 * Computes a clean framing camera for any quadruped mammal (from 0.24 m Chihuahua to 1.9 m Horse)
 * so the animal sits cleanly in the upper unobstructed viewport above the collapsible bottom dock.
 */
export function computeAnimalCreatorCamera(
  proportions: AnimalComputedProportions,
  view: AnimalCameraViewId,
  viewportAspect: number
): AnimalCameraPose {
  const aspect = Math.max(0.35, Math.min(3, Number.isFinite(viewportAspect) ? viewportAspect : 16 / 9));
  const isPortrait = aspect < 0.85;
  const fullLengthSpan =
    proportions.bodyLength * 1.18 +
    proportions.neckLength * 0.55 +
    proportions.headD +
    proportions.snoutL * 0.8 +
    proportions.tailLength * 0.52;
  const span = Math.max(proportions.totalHeight * 1.15, proportions.bodyLength * 1.38, fullLengthSpan * 0.72, 0.44);
  const portraitAspectScale = isPortrait ? Math.min(2.25, 1.04 / Math.max(0.44, aspect)) : aspect < 1.1 ? 1.1 : 1.0;
  const dist = span * 2.55 * (isPortrait ? Math.max(1.38, portraitAspectScale * 0.88) : portraitAspectScale);
  const lateralDist = isPortrait
    ? Math.max(dist, fullLengthSpan * 1.62 * portraitAspectScale)
    : dist;
  const centerY = proportions.totalHeight * (isPortrait ? 0.34 : 0.27);
  const camY = proportions.totalHeight * (isPortrait ? 0.54 : 0.48) + span * 0.26;
  const minDist = Math.max(0.45, span * 0.72);
  const maxDist = Math.max(4.5, Math.max(dist, lateralDist) * 2.6);

  if (view === 'frontal') {
    return {
      position: [Number((dist * 0.22).toFixed(2)), Number(camY.toFixed(2)), Number(dist.toFixed(2))],
      target: [0, Number(centerY.toFixed(2)), 0],
      fov: 36,
      minDistance: minDist,
      maxDistance: maxDist,
    };
  }
  if (view === 'posterior') {
    return {
      position: [Number((-dist * 0.26).toFixed(2)), Number(camY.toFixed(2)), Number((-dist).toFixed(2))],
      target: [0, Number(centerY.toFixed(2)), 0],
      fov: 36,
      minDistance: minDist,
      maxDistance: maxDist,
    };
  }
  if (view === 'superior') {
    const topDist = Math.max(dist, lateralDist * 0.88) * 1.06;
    return {
      position: [Number((topDist * 0.34).toFixed(2)), Number((topDist * 1.05).toFixed(2)), Number((topDist * 0.42).toFixed(2))],
      target: [0, Number((proportions.bodyCenterY * 0.65).toFixed(2)), 0],
      fov: 38,
      minDistance: minDist,
      maxDistance: maxDist,
    };
  }
  // 'lateral' (classic 3/4 side silhouette that best showcases quadruped anatomy, legs, snout & tail)
  return {
    position: [Number((lateralDist * 0.94).toFixed(2)), Number(camY.toFixed(2)), Number((lateralDist * 0.48).toFixed(2))],
    target: [0, Number(centerY.toFixed(2)), 0],
    fov: 36,
    minDistance: minDist,
    maxDistance: maxDist,
  };
}
