import type { AnimaActionId, AnimaCharacterDescriptor } from '../characters/animaCharactersData';

export type AquaticCategoryId =
  | 'agua_dulce'
  | 'marinos'
  | 'cartilaginosos'
  | 'mamiferos_marinos'
  | 'otros_marinos';

export type AquaticSpeciesId =
  // Peces de agua dulce (7)
  | 'pez_dorado'
  | 'betta'
  | 'guppy'
  | 'tilapia'
  | 'carpa_koi'
  | 'bagre'
  | 'pirana'
  // Peces marinos (5)
  | 'pez_payaso'
  | 'cirujano_azul'
  | 'atun'
  | 'caballito_mar'
  | 'morena'
  // Peces cartilaginosos (3)
  | 'tiburon_blanco'
  | 'tiburon_martillo'
  | 'manta_raya'
  // Mamíferos marinos (3)
  | 'delfin'
  | 'orca'
  | 'ballena_azul'
  // Otros animales marinos (2)
  | 'pulpo'
  | 'medusa';

/** Existing animals from earlier updates that integrate cleanly with SwimmingEngine */
export type AquaticCrossSpeciesId = 'ajolote' | 'tortuga_acuatica' | 'cocodrilo' | 'pato';

export type AquaticSubjectId =
  | { source: 'aquatic'; species: AquaticSpeciesId }
  | { source: 'cross'; species: AquaticCrossSpeciesId };

export type AquaticLocomotionPattern =
  | 'ondulacion_pez'
  | 'ondulacion_morena'
  | 'aleteo_manta'
  | 'cola_vertical_cetaceo'
  | 'propulsion_chorro_pulpo'
  | 'pulsacion_medusa'
  | 'aleta_dorsal_caballito';

export type AquaticTailOrientation = 'vertical' | 'horizontal' | 'latigo' | 'prensil' | 'ninguna';

export type AquaticSkinFinish =
  | 'escamas'
  | 'piel_lisa'
  | 'piel_rugosa'
  | 'iridiscente'
  | 'semitransparente'
  | 'bioluminiscente';

export type AquaticPatternId = 'liso' | 'rayado' | 'manchas' | 'degradado' | 'moteado';

export type AquaticEnvironmentId =
  | 'acuario'
  | 'rio_dulce'
  | 'arrecife_coral'
  | 'oceano_abierto'
  | 'fondo_marino';

export type AquaticBehaviorId =
  | 'relajado'
  | 'explorando'
  | 'cazando'
  | 'alerta'
  | 'escondido'
  | 'huyendo'
  | 'descansando'
  | 'respirando';

export type AquaticAnimationId =
  | 'reposo'
  | 'nadar_lento'
  | 'nadar_rapido'
  | 'girar'
  | 'ascender'
  | 'descender'
  | 'frenar'
  | 'mantener_posicion'
  | 'explorar'
  | 'alimentarse'
  | 'abrir_boca'
  | 'respirar_branquias'
  | 'esconderse'
  | 'huir'
  | 'descansar_fondo'
  // Comportamientos especializados
  | 'respirar_superficie'
  | 'saltar_agua'
  | 'sumergirse'
  | 'extender_brazos'
  | 'caminar_fondo_pulpo'
  | 'agarrarse_roca'
  | 'cambiar_color_pulpo'
  | 'pulsacion_medusa'
  | 'deriva_corriente';

export type AquaticCameraMode = 'libre' | 'seguimiento' | 'lateral' | 'frontal' | 'superior' | 'cabeza';

export interface AquaticAnatomyConfig {
  overallSize: number;
  bodyLength: number;
  build: number;
  headSize: number;
  eyeSize: number;
  finLength: number;
  finWidth: number;
  tailSize: number;
  armTentacleLength: number;
}

export interface AquaticSkinConfig {
  finish: AquaticSkinFinish;
  pattern: AquaticPatternId;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  finColor: string;
  eyeColor: string;
  scaleDensity: number;
  transparency: number;
  iridescence: number;
  bioluminescence: number;
  octopusShiftAmount: number;
  octopusShiftColor: string;
}

export interface AquaticConfig {
  format: 'anima-aquatic-config';
  schemaVersion: 1;
  id: string;
  name: string;
  shortName: string;
  species: AquaticSpeciesId;
  anatomy: AquaticAnatomyConfig;
  skin: AquaticSkinConfig;
  defaultAnimation: AquaticAnimationId;
  behavior: AquaticBehaviorId;
  environment: AquaticEnvironmentId;
  outlineDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SwimmingWaypoint {
  id: string;
  x: number;
  y: number;
  z: number;
  speedMultiplier: number;
}

export type SwimmingRepeatMode = 'loop' | 'pingpong' | 'once';
export type SwimmingOrientationMode = 'tangente' | 'nivelado' | 'superficie';

export interface SwimmingSequenceConfig {
  format: 'anima-swimming-sequence';
  schemaVersion: 1;
  id: string;
  name: string;
  subjectSpecies: AquaticSpeciesId | AquaticCrossSpeciesId;
  subjectSource: 'aquatic' | 'cross';
  environment: AquaticEnvironmentId;
  durationSec: number;
  baseSpeed: number;
  depthOffset: number;
  undulationFreq: number;
  undulationAmp: number;
  bodyPitchBias: number;
  orientationMode: SwimmingOrientationMode;
  repeatMode: SwimmingRepeatMode;
  followTrajectory: boolean;
  showTrajectoryLine: boolean;
  causticsEnabled: boolean;
  waypoints: SwimmingWaypoint[];
  createdAt: number;
  updatedAt: number;
}

export const AQUATIC_STORAGE_KEY = 'pedro_studio_custom_aquatic_v1';
export const SWIMMING_SEQUENCE_STORAGE_KEY = 'pedro_studio_swimming_sequences_v1';

export const AQUATIC_CATEGORIES: readonly {
  id: AquaticCategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'agua_dulce', label: 'Peces de agua dulce', shortLabel: 'Agua dulce (7)' },
  { id: 'marinos', label: 'Peces marinos', shortLabel: 'Marinos (5)' },
  { id: 'cartilaginosos', label: 'Cartilaginosos', shortLabel: 'Tiburones y manta (3)' },
  { id: 'mamiferos_marinos', label: 'Mamíferos marinos', shortLabel: 'Cetáceos (3)' },
  { id: 'otros_marinos', label: 'Otros marinos', shortLabel: 'Pulpo y medusa (2)' },
];

export const AQUATIC_ENVIRONMENTS: readonly {
  id: AquaticEnvironmentId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'acuario',
    label: 'Acuario',
    shortLabel: 'Acuario',
    description: 'Estanque cristalino iluminado con grava, plantas y columna de burbujas.',
  },
  {
    id: 'rio_dulce',
    label: 'Río de agua dulce',
    shortLabel: 'Río dulce',
    description: 'Cauce verdoso con piedras lisas de río, juncos y tronco sumergido.',
  },
  {
    id: 'arrecife_coral',
    label: 'Arrecife de coral',
    shortLabel: 'Arrecife',
    description: 'Aguas turquesa luminosas con corales ramificados, anémonas y rocas.',
  },
  {
    id: 'oceano_abierto',
    label: 'Océano abierto',
    shortLabel: 'Océano',
    description: 'Azul pelágico profundo con superficie marina abierta para respiraciones y saltos.',
  },
  {
    id: 'fondo_marino',
    label: 'Fondo marino',
    shortLabel: 'Fondo',
    description: 'Lecho arenoso con rocas volcánicas, algas kelp y corrientes profundas.',
  },
];

export const AQUATIC_CAMERA_MODES: readonly {
  id: AquaticCameraMode;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'seguimiento', label: 'Cámara seguimiento', shortLabel: 'Seguir' },
  { id: 'libre', label: 'Cámara libre 3/4', shortLabel: 'Libre' },
  { id: 'lateral', label: 'Perfil lateral', shortLabel: 'Perfil' },
  { id: 'frontal', label: 'Vista frontal', shortLabel: 'Frente' },
  { id: 'superior', label: 'Vista superior', shortLabel: 'Arriba' },
  { id: 'cabeza', label: 'Detalle cabeza', shortLabel: 'Cabeza' },
];

export const AQUATIC_SKIN_FINISHES: readonly { id: AquaticSkinFinish; label: string }[] = [
  { id: 'escamas', label: 'Escamas' },
  { id: 'piel_lisa', label: 'Piel lisa' },
  { id: 'piel_rugosa', label: 'Piel rugosa' },
  { id: 'iridiscente', label: 'Iridiscencia' },
  { id: 'semitransparente', label: 'Semitransparente' },
  { id: 'bioluminiscente', label: 'Bioluminiscente' },
];

export const AQUATIC_PATTERNS: readonly {
  id: AquaticPatternId;
  label: string;
  usesSecondary: boolean;
}[] = [
  { id: 'liso', label: 'Liso', usesSecondary: false },
  { id: 'rayado', label: 'Rayado', usesSecondary: true },
  { id: 'manchas', label: 'Manchas', usesSecondary: true },
  { id: 'degradado', label: 'Degradado', usesSecondary: true },
  { id: 'moteado', label: 'Moteado', usesSecondary: true },
];

export const AQUATIC_ANIMATION_LABELS: Record<AquaticAnimationId, string> = {
  reposo: 'Reposo',
  nadar_lento: 'Nadar lento',
  nadar_rapido: 'Nadar rápido',
  girar: 'Girar',
  ascender: 'Ascender',
  descender: 'Descender',
  frenar: 'Frenar',
  mantener_posicion: 'Mantener posición',
  explorar: 'Explorar',
  alimentarse: 'Alimentarse',
  abrir_boca: 'Abrir boca',
  respirar_branquias: 'Respiración branquial',
  esconderse: 'Esconderse',
  huir: 'Huir',
  descansar_fondo: 'Descansar en fondo',
  respirar_superficie: 'Subir a respirar',
  saltar_agua: 'Saltar del agua',
  sumergirse: 'Sumergirse',
  extender_brazos: 'Extender brazos',
  caminar_fondo_pulpo: 'Caminar por el fondo',
  agarrarse_roca: 'Agarrarse a roca',
  cambiar_color_pulpo: 'Cambiar de color',
  pulsacion_medusa: 'Pulsaciones',
  deriva_corriente: 'Deriva en corriente',
};

export function generateAquaticId(species: AquaticSpeciesId): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `acuatico-${species}-${Date.now().toString(36)}-${rand}`;
}

export function generateSwimmingSequenceId(species: string): string {
  const rand = Math.random().toString(36).slice(2, 6);
  return `ruta-${species}-${Date.now().toString(36)}-${rand}`;
}

export function makeShortAquaticName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Acuático';
  return trimmed.length <= 16 ? trimmed : `${trimmed.slice(0, 15).trim()}…`;
}

export function cloneAquaticConfig(config: AquaticConfig): AquaticConfig {
  return {
    ...config,
    anatomy: { ...config.anatomy },
    skin: { ...config.skin },
  };
}

export function cloneSwimmingSequenceConfig(seq: SwimmingSequenceConfig): SwimmingSequenceConfig {
  return {
    ...seq,
    waypoints: seq.waypoints.map((w) => ({ ...w })),
  };
}

export function serializeAquaticConfig(config: AquaticConfig): string {
  return JSON.stringify(config, null, 2);
}

export function serializeSwimmingSequenceConfig(seq: SwimmingSequenceConfig): string {
  return JSON.stringify(seq, null, 2);
}

export function loadRawAquaticFromStorage(): unknown[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(AQUATIC_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAquaticToStorage(
  list: readonly AquaticConfig[]
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'Almacenamiento local no disponible.' };
  }
  try {
    const serialized = JSON.stringify(list);
    window.localStorage.setItem(AQUATIC_STORAGE_KEY, serialized);
    const verify = window.localStorage.getItem(AQUATIC_STORAGE_KEY);
    if (verify !== serialized) {
      return { ok: false, error: 'No se pudo verificar el guardado local de animales acuáticos.' };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Sin espacio o permisos para guardar animales acuáticos en este navegador.',
    };
  }
}

export function loadRawSwimmingSequencesFromStorage(): unknown[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SWIMMING_SEQUENCE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSwimmingSequencesToStorage(
  list: readonly SwimmingSequenceConfig[]
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'Almacenamiento local no disponible.' };
  }
  try {
    const serialized = JSON.stringify(list);
    window.localStorage.setItem(SWIMMING_SEQUENCE_STORAGE_KEY, serialized);
    const verify = window.localStorage.getItem(SWIMMING_SEQUENCE_STORAGE_KEY);
    if (verify !== serialized) {
      return { ok: false, error: 'No se pudo verificar el guardado de trayectorias submarinas.' };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Sin espacio o permisos para guardar trayectorias en este navegador.',
    };
  }
}

export function aquaticConfigToDescriptor(
  config: AquaticConfig,
  speciesName: string,
  displayHeightMeters: number,
  compatibleAnimations: readonly AquaticAnimationId[]
): AnimaCharacterDescriptor {
  const specializedIds = compatibleAnimations.slice(0, 8) as readonly AnimaActionId[];
  const specializedLabels: Record<string, string> = {};
  for (const id of compatibleAnimations) {
    specializedLabels[id] = AQUATIC_ANIMATION_LABELS[id];
  }
  return {
    id: config.id,
    name: config.name,
    shortName: config.shortName || makeShortAquaticName(config.name),
    role: `${speciesName} · Vida acuática`,
    sourceType: 'procedural',
    heightMeters: Number(Math.max(0.18, Math.min(2.6, displayHeightMeters)).toFixed(2)),
    kind: 'aquatic',
    supportedAnimations: specializedIds.length > 0 ? specializedIds : ['nadar_lento', 'reposo'],
    specializedAnimationLabels: specializedLabels,
    palette: {
      skin: config.skin.primaryColor,
      hair: config.skin.secondaryColor,
      shirt: config.skin.finColor,
      pants: config.skin.bellyColor,
      shoes: config.skin.eyeColor,
    },
    isCustom: true,
    aquaticConfig: cloneAquaticConfig(config),
  };
}
