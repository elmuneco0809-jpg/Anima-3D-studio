import type {
  AnimaActionId,
  AnimaCharacterDescriptor,
} from '../characters/animaCharactersData';

export const BIRD_CONFIG_FORMAT = 'anima-bird-config' as const;
export const BIRD_CONFIG_VERSION = 1 as const;
export const SAVED_BIRDS_STORAGE_KEY = 'pedro_viewer_custom_birds_v1';

export type BirdCategoryId = 'domesticas' | 'tropicales' | 'rapaces' | 'pequenas';

export type BirdSpeciesId =
  // Domésticas
  | 'gallina'
  | 'gallo'
  | 'pollito'
  | 'pato'
  | 'pavo'
  // Tropicales
  | 'loro_amazonico'
  | 'guacamaya_roja'
  | 'guacamaya_azul_amarilla'
  | 'periquito'
  // Rapaces
  | 'aguila'
  | 'halcon'
  | 'buho'
  // Pequeñas
  | 'gorrion'
  | 'paloma'
  | 'colibri';

export type BirdAgeStage = 'juvenil' | 'adulto';

export type BirdPlumagePattern =
  | 'solido'
  | 'bicolor'
  | 'tricolor'
  | 'rayado'
  | 'moteado'
  | 'degradado'
  | 'iridiscente';

export type BirdWingPoseId =
  | 'plegadas'
  | 'semiabiertas'
  | 'extendidas'
  | 'aleteo'
  | 'estiramiento';

export type BirdPerchSurface = 'suelo' | 'rama' | 'percha' | 'mueble';

export type BirdBehaviorId =
  | 'relajado'
  | 'curioso'
  | 'alerta'
  | 'asustado'
  | 'defensivo'
  | 'somnoliento';

export type BirdAnimationId =
  // Terrestres / generales
  | 'reposo'
  | 'respiracion'
  | 'parpadeo'
  | 'caminar'
  | 'correr'
  | 'picotear'
  | 'comer'
  | 'beber'
  | 'dormir'
  | 'acicalar'
  | 'sacudir'
  | 'estirar_alas'
  | 'girar_cabeza'
  | 'posarse_rama'
  | 'abrir_pico'
  | 'vocalizar'
  // Gallinas y gallos
  | 'escarbar'
  | 'buscar_alimento'
  | 'cacarear_cantar'
  | 'acomodar_plumaje'
  // Loros y guacamayas
  | 'inclinar_cabeza'
  | 'trepar'
  | 'sujetar_alimento'
  // Búhos
  | 'girar_cabeza_buho'
  | 'postura_alerta_buho'
  | 'cerrar_ojos_lento'
  // Palomas
  | 'caminar_paloma';

export type BirdCameraViewId =
  | 'tres_cuartos'
  | 'frente'
  | 'perfil'
  | 'espalda'
  | 'cabeza'
  | 'alas'
  | 'patas';

export interface BirdAnatomyConfig {
  overallSize: number; // 0.65..1.45 (clamped per species)
  build: number; // 0.72..1.35 (complexión)
  neckLength: number; // 0.65..1.45
  headSize: number; // 0.75..1.35
  beakLength: number; // 0.65..1.45
  beakThickness: number; // 0.65..1.45
  eyeSize: number; // 0.75..1.35
  wingLength: number; // 0.70..1.40
  tailLength: number; // 0.65..1.50
  legLength: number; // 0.70..1.40
  clawSize: number; // 0.65..1.45
  eyeColor: string;
  beakColor: string;
  legColor: string;
}

export interface BirdPlumageConfig {
  pattern: BirdPlumagePattern;
  headColor: string;
  neckColor: string;
  chestColor: string;
  backColor: string;
  wingColor: string;
  tailColor: string;
  accentColor: string;
  patternIntensity: number; // 0.1..1.0
}

export interface BirdConfig {
  format: typeof BIRD_CONFIG_FORMAT;
  version: typeof BIRD_CONFIG_VERSION;
  id: string;
  name: string;
  species: BirdSpeciesId;
  ageStage: BirdAgeStage;
  anatomy: BirdAnatomyConfig;
  plumage: BirdPlumageConfig;
  wingPose: BirdWingPoseId;
  perchSurface: BirdPerchSurface;
  behavior: BirdBehaviorId;
  defaultAnimation: BirdAnimationId;
  outlineDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BirdComputedProportions {
  totalHeight: number;
  standingHipY: number;
  torsoLength: number;
  torsoWidth: number;
  torsoDepth: number;
  torsoTiltRad: number;
  neckLength: number;
  neckRadius: number;
  headRadiusX: number;
  headRadiusY: number;
  headRadiusZ: number;
  beakLength: number;
  beakWidth: number;
  beakHeight: number;
  eyeRadius: number;
  wingSpanOneSide: number;
  wingChord: number;
  wingThickness: number;
  tailLength: number;
  tailWidth: number;
  thighLength: number;
  shinLength: number;
  footLength: number;
  toeLength: number;
  clawLength: number;
  visualScaleFactor: number;
}

export interface BirdScenarioAnchor {
  id: string;
  scenario: 'casa' | 'ultimo_tren';
  roomOrZone: string;
  label: string;
  surface: BirdPerchSurface;
  position: [number, number, number];
  yaw: number;
  barRadius: number;
  needsVisualPerch: boolean;
}

export const BIRD_SCENARIO_ANCHORS: readonly BirdScenarioAnchor[] = [
  // Casa — interiores y patio exterior (coordenadas reales de houseLayout.ts)
  {
    id: 'casa_patio_rama',
    scenario: 'casa',
    roomOrZone: 'patio',
    label: 'Rama del patio (exterior)',
    surface: 'rama',
    position: [13.85, 1.42, -0.35],
    yaw: -0.65,
    barRadius: 0.032,
    needsVisualPerch: true,
  },
  {
    id: 'casa_patio_suelo',
    scenario: 'casa',
    roomOrZone: 'patio',
    label: 'Suelo del patio (exterior)',
    surface: 'suelo',
    position: [12.55, 0.0, 0.78],
    yaw: -0.35,
    barRadius: 0,
    needsVisualPerch: false,
  },
  {
    id: 'casa_sala_percha',
    scenario: 'casa',
    roomOrZone: 'sala',
    label: 'Percha de sala (interior)',
    surface: 'percha',
    position: [-1.45, 1.15, 0.85],
    yaw: 0.72,
    barRadius: 0.022,
    needsVisualPerch: true,
  },
  {
    id: 'casa_cocina_mueble',
    scenario: 'casa',
    roomOrZone: 'cocina',
    label: 'Barra de cocina (mueble)',
    surface: 'mueble',
    position: [7.45, 0.90, -1.65],
    yaw: -0.25,
    barRadius: 0,
    needsVisualPerch: false,
  },
  {
    id: 'casa_dormitorio_mueble',
    scenario: 'casa',
    roomOrZone: 'dormitorio',
    label: 'Mesa del dormitorio (mueble)',
    surface: 'mueble',
    position: [3.25, 0.72, -3.15],
    yaw: 0.45,
    barRadius: 0,
    needsVisualPerch: false,
  },
  // El Último Tren — exterior vías y vegetación (coordenadas reales de trainLayout.ts)
  {
    id: 'tren_rama_pino',
    scenario: 'ultimo_tren',
    roomOrZone: 'exterior',
    label: 'Rama de pino (exterior)',
    surface: 'rama',
    position: [2.95, 1.45, 3.65],
    yaw: -0.85,
    barRadius: 0.035,
    needsVisualPerch: true,
  },
  {
    id: 'tren_barandal_percha',
    scenario: 'ultimo_tren',
    roomOrZone: 'exterior',
    label: 'Percha junto a vías (exterior)',
    surface: 'percha',
    position: [-1.65, 1.12, 3.15],
    yaw: 0.45,
    barRadius: 0.024,
    needsVisualPerch: true,
  },
  {
    id: 'tren_suelo_anden',
    scenario: 'ultimo_tren',
    roomOrZone: 'exterior',
    label: 'Suelo junto a vías (exterior)',
    surface: 'suelo',
    position: [1.65, -0.295, 3.45],
    yaw: -0.25,
    barRadius: 0,
    needsVisualPerch: false,
  },
];

export function findBirdScenarioAnchor(id: string): BirdScenarioAnchor | undefined {
  return BIRD_SCENARIO_ANCHORS.find((a) => a.id === id);
}

export function getBirdAnchorsForScenario(
  scenario: 'casa' | 'ultimo_tren'
): readonly BirdScenarioAnchor[] {
  return BIRD_SCENARIO_ANCHORS.filter((a) => a.scenario === scenario);
}

export function clampBirdNum(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeBirdHex(value: unknown, fallback: string): string {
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

export function cloneBirdConfig(config: BirdConfig): BirdConfig {
  return {
    ...config,
    anatomy: { ...config.anatomy },
    plumage: { ...config.plumage },
  };
}

export function makeShortBirdName(name: string): string {
  const clean = name.trim();
  if (!clean) return 'Ave';
  const first = clean.split(/\s+/)[0];
  return first.length > 13 ? `${first.slice(0, 12)}…` : first;
}

export function generateBirdId(species: BirdSpeciesId): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `bird-${species}-${Date.now().toString(36)}-${rand}`;
}

export const BIRD_SUPPORTED_ANIMA_ACTIONS: readonly AnimaActionId[] = [
  'idle',
  'walk',
  'run',
  'sit',
  'look',
  'groom',
  'tail',
  'blink',
];

export function mapAnimaActionToBirdAnimation(
  action: AnimaActionId,
  defaultAnim: BirdAnimationId = 'reposo'
): BirdAnimationId {
  switch (action) {
    case 'walk':
      return 'caminar';
    case 'run':
      return 'correr';
    case 'sit':
      return 'posarse_rama';
    case 'lie':
      return 'dormir';
    case 'look':
      return 'girar_cabeza';
    case 'groom':
      return 'acicalar';
    case 'tail':
      return 'estirar_alas';
    case 'blink':
      return 'parpadeo';
    case 'wave':
    case 'point':
      return 'vocalizar';
    case 'idle':
    default:
      return defaultAnim || 'reposo';
  }
}

export function birdConfigToDescriptor(
  config: BirdConfig,
  speciesDisplayName: string,
  totalHeightMeters: number
): AnimaCharacterDescriptor {
  return {
    id: config.id,
    name: config.name.trim() || speciesDisplayName,
    shortName: makeShortBirdName(config.name.trim() || speciesDisplayName),
    role: `${speciesDisplayName} · Ave personalizada`,
    sourceType: 'procedural',
    heightMeters: Number(Math.max(0.14, totalHeightMeters).toFixed(2)),
    kind: 'bird',
    supportedAnimations: BIRD_SUPPORTED_ANIMA_ACTIONS,
    palette: {
      skin: config.plumage.chestColor,
      hair: config.plumage.headColor,
      shirt: config.plumage.wingColor,
      pants: config.plumage.tailColor,
      shoes: config.anatomy.legColor,
    },
    isCustom: true,
    birdConfig: cloneBirdConfig(config),
  };
}

export interface BirdPersistenceResult {
  ok: boolean;
  savedCount: number;
  error?: string;
}

export function saveBirdsToStorage(birds: readonly BirdConfig[]): BirdPersistenceResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, savedCount: 0, error: 'Almacenamiento local no disponible.' };
    }
    const payload = JSON.stringify({
      format: BIRD_CONFIG_FORMAT,
      version: BIRD_CONFIG_VERSION,
      items: birds,
    });
    window.localStorage.setItem(SAVED_BIRDS_STORAGE_KEY, payload);
    // Verify read-back before reporting success (Requirement 11)
    const verify = window.localStorage.getItem(SAVED_BIRDS_STORAGE_KEY);
    if (!verify) {
      return { ok: false, savedCount: 0, error: 'No se pudo verificar el guardado en almacenamiento local.' };
    }
    const parsed = JSON.parse(verify) as { items?: unknown[] };
    if (!Array.isArray(parsed.items) || parsed.items.length !== birds.length) {
      return { ok: false, savedCount: 0, error: 'Los datos guardados no coinciden con la verificación.' };
    }
    return { ok: true, savedCount: parsed.items.length };
  } catch (err) {
    return {
      ok: false,
      savedCount: 0,
      error: err instanceof Error ? err.message : 'Error al guardar aves.',
    };
  }
}

export function loadRawBirdsFromStorage(): unknown[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SAVED_BIRDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown[] }).items)) {
      return (parsed as { items: unknown[] }).items;
    }
    return [];
  } catch {
    return [];
  }
}

export function serializeBirdConfig(config: BirdConfig): string {
  return JSON.stringify(
    {
      ...cloneBirdConfig(config),
      format: BIRD_CONFIG_FORMAT,
      version: BIRD_CONFIG_VERSION,
    },
    null,
    2
  );
}
