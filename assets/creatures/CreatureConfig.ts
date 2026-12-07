import type { AnimaCharacterDescriptor } from '../characters/animaCharactersData';

export const CREATURE_CONFIG_FORMAT = 'anima-creature-config' as const;
export const CREATURE_CONFIG_SCHEMA_VERSION = 1 as const;
export const CREATURE_ANIMATION_CONFIG_FORMAT = 'anima-creature-animation-config' as const;
export const CREATURE_ANIMATION_CONFIG_SCHEMA_VERSION = 1 as const;
export const CUSTOM_CREATURES_STORAGE_KEY = 'pedro_visor_custom_creatures_v1';

export type CreatureTemplateId =
  | 'bipedo_humanoide'
  | 'cuadrupedo'
  | 'hexapodo'
  | 'serpentino'
  | 'alado'
  | 'flotante';

export type CreatureCategoryId =
  | 'zombis'
  | 'esqueletos'
  | 'humanoides'
  | 'bestias'
  | 'sobrenaturales'
  | 'extraterrestres';

export type CreatureSpeciesId =
  // Zombis e infectados (5)
  | 'zombi_clasico'
  | 'infectado_reciente'
  | 'infectado_deteriorado'
  | 'infectado_corredor'
  | 'infectado_cuadrupedo'
  // Esqueletos (3)
  | 'esqueleto_humano'
  | 'esqueleto_canino'
  | 'esqueleto_ficticio'
  // Criaturas humanoides (5)
  | 'humanoide_alargado'
  | 'acechador_bosque'
  | 'criatura_sin_rostro'
  | 'humanoide_palido'
  | 'gigante'
  // Bestias y mutantes (5)
  | 'hombre_lobo'
  | 'bestia_cuadrupeda'
  | 'mutante_humanoide'
  | 'criatura_reptiliana'
  | 'criatura_insectoide'
  // Entidades sobrenaturales (4)
  | 'fantasma'
  | 'entidad_sombras'
  | 'aparicion_luminosa'
  | 'entidad_flotante'
  // Extraterrestres (3)
  | 'extraterrestre_humanoide'
  | 'extraterrestre_multibrazos'
  | 'alienigena_cuadrupedo';

export type CreatureAttachmentTypeId =
  | 'cuernos'
  | 'garras'
  | 'colmillos'
  | 'espinas_dorsales'
  | 'alas_membranosas'
  | 'alas_emplumadas'
  | 'cola'
  | 'tentaculos'
  | 'antenas'
  | 'mandibulas_extra'
  | 'orejas_puntiagudas'
  | 'placas_oseas'
  | 'protuberancias'
  | 'ojos_adicionales';

export type CreatureAttachmentAnchorId =
  | 'cabeza'
  | 'mandibula'
  | 'torso_espalda'
  | 'torso_pecho'
  | 'hombros'
  | 'brazos'
  | 'manos'
  | 'cadera';

export interface CreatureAttachmentItem {
  id: string;
  type: CreatureAttachmentTypeId;
  anchor: CreatureAttachmentAnchorId;
  size: number;
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  color: string;
  symmetrical: boolean;
  count: number;
}

export type CreatureMaterialTypeId =
  | 'piel_palida'
  | 'piel_agrietada'
  | 'piel_reptiliana'
  | 'pelaje'
  | 'hueso'
  | 'quitina'
  | 'superficie_oscura'
  | 'piel_humeda'
  | 'transparencia_espectral'
  | 'bioluminiscencia'
  | 'ojos_luminosos';

export interface CreatureMaterialConfig {
  type: CreatureMaterialTypeId;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  eyeColor: string;
  emissionColor: string;
  emissionIntensity: number;
  eyeGlowIntensity: number;
  opacity: number;
  roughness: number;
}

export interface CreatureAnatomyConfig {
  /** Estatura total o altura de referencia en metros (0.75 - 3.20 m). */
  heightMeters: number;
  /** Complexión general (0.55 delgada - 1.65 masiva). */
  build: number;
  /** Longitud corporal / torso (0.70 - 1.65). */
  bodyLength: number;
  /** Tamaño de cabeza (0.65 - 1.60). */
  headScale: number;
  /** Longitud del cuello (0.55 - 1.85). */
  neckLength: number;
  /** Anchura de hombros (0.65 - 1.65). */
  shoulderWidth: number;
  /** Longitud de brazos o extremidades delanteras (0.70 - 1.85). */
  armLength: number;
  /** Longitud de piernas o extremidades traseras (0.70 - 1.85). */
  legLength: number;
  /** Longitud de dedos / garras (0.70 - 2.00). */
  fingerLength: number;
  /** Curvatura de columna (-0.35 erguida a 1.0 muy encorvada). */
  spineCurvature: number;
  /** Postura corporal inclinación hacia adelante (-0.25 a 0.85). */
  postureLean: number;
  /** Tamaño de mandíbula (0.60 - 1.65). */
  jawSize: number;
  /** Tamaño de ojos (0.45 - 1.90). */
  eyeSize: number;
  /** Separación de ojos (0.65 - 1.45). */
  eyeSpacing: number;
  /** Longitud de cola (0 = sin cola, 0.3 - 1.8). */
  tailLength: number;
}

export type ZombificationEyeStyleId =
  | 'natural'
  | 'palido'
  | 'inyectado'
  | 'turbio'
  | 'luminoso';

export interface ZombifiedHumanSnapshot {
  sourceId: string;
  sourceName: string;
  heightMeters: number;
  baseSkinColor: string;
  hairStyle: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  shoesColor: string;
  eyeColor: string;
  isChild?: boolean;
  isOlder?: boolean;
}

export interface ZombificationConfig {
  enabled: boolean;
  stage: 1 | 2 | 3;
  paleness: number;
  skinTint: string;
  darkCircles: number;
  sickliness: number;
  dirt: number;
  scars: number;
  scrapes: number;
  clothingWear: number;
  eyeAppearance: ZombificationEyeStyleId;
  hunch: number;
  asymmetry: number;
  intensity: number;
  sourceSnapshot: ZombifiedHumanSnapshot | null;
}

export type CreatureExpressionId =
  | 'neutral'
  | 'acecho'
  | 'ira'
  | 'terror'
  | 'vacio'
  | 'rugido';

export interface CreatureFaceControls {
  useHumanoidFaceRig: boolean;
  expression: CreatureExpressionId;
  jawOpen: number;
  lipSpread: number;
  lipPucker: number;
  eyeYaw: number;
  eyePitch: number;
  independentEyes: boolean;
  eyeYawR: number;
  eyePitchR: number;
  blink: number;
  roarIntensity: number;
  lipSyncEnabled: boolean;
  lipSyncLevel: number;
  nonHumanoidMandibleFlare: number;
}

export type CreatureAnimationId =
  // Animaciones generales de terror (18)
  | 'caminar_lento'
  | 'caminar_irregular'
  | 'arrastrar_pierna'
  | 'correr'
  | 'gatear'
  | 'arrastrarse'
  | 'agachado'
  | 'acechar'
  | 'girar_cabeza'
  | 'respirar_agitado'
  | 'temblar'
  | 'contorsionarse'
  | 'aparecer'
  | 'desaparecer'
  | 'caer'
  | 'levantarse'
  | 'inmovil'
  | 'postura_amenazante'
  // Específicas: Zombis
  | 'tambalear'
  | 'extender_brazos'
  | 'levantarse_suelo'
  | 'correr_irregular'
  // Específicas: Esqueletos
  | 'girar_articulaciones'
  | 'desmontarse'
  | 'reconstruirse'
  // Específicas: Bestias
  | 'caminar_cuatro_patas'
  | 'saltar'
  | 'rugir'
  | 'postura_defensiva'
  // Específicas: Entidades sobrenaturales
  | 'flotar'
  | 'desplazar_silencio'
  | 'desvanecerse'
  | 'materializarse'
  | 'oscilar'
  | 'emitir_particulas'
  // Específicas: Extraterrestres
  | 'observar_objetivo'
  | 'extremidades_independientes'
  | 'interactuar_objeto';

export interface CreatureAnimationConfig {
  format: typeof CREATURE_ANIMATION_CONFIG_FORMAT;
  schemaVersion: typeof CREATURE_ANIMATION_CONFIG_SCHEMA_VERSION;
  animationId: CreatureAnimationId;
  speed: number;
  intensity: number;
  asymmetry: number;
  loop: boolean;
  audioCueRef: string;
}

export type CreatureBehaviorId =
  | 'ninguno'
  | 'oculto'
  | 'observar_objetivo'
  | 'seguir_trayectoria'
  | 'acechar_personaje'
  | 'aproximarse'
  | 'retroceder'
  | 'patrullar'
  | 'reaccionar_sonido'
  | 'aparecer_oscuridad'
  | 'perseguir_objetivo';

export interface CreatureWaypoint {
  id: string;
  x: number;
  z: number;
}

export interface CreatureBehaviorConfig {
  mode: CreatureBehaviorId;
  manualControl: boolean;
  manualProgress: number;
  targetX: number;
  targetZ: number;
  soundX: number;
  soundZ: number;
  soundPulseTime: number;
  speedFactor: number;
  waypoints: CreatureWaypoint[];
}

export type CreatureTransformationPresetId =
  | 'ninguna'
  | 'humano_a_infectado'
  | 'humanoide_a_sombras'
  | 'aparicion_fantasma'
  | 'ojos_luminosos'
  | 'cambio_postura';

export interface CreatureTransformationConfig {
  preset: CreatureTransformationPresetId;
  progress: number;
  durationSec: number;
  autoPlay: boolean;
  pingPong: boolean;
  targetColor: string;
  targetEyeColor: string;
  targetHunch: number;
}

export type CreatureVfxTypeId =
  | 'humo_oscuro'
  | 'niebla'
  | 'particulas_flotantes'
  | 'emision_luminosa'
  | 'distorsion_estilizada'
  | 'transparencia_variable'
  | 'pulsaciones_luz'
  | 'rastros_espectrales';

export interface CreatureVfxChannel {
  enabled: boolean;
  intensity: number;
  durationSec: number;
  color: string;
}

export type CreatureQualityLevel = 'movil' | 'equilibrado' | 'alto';

export interface CreatureVfxConfig {
  quality: CreatureQualityLevel;
  channels: Record<CreatureVfxTypeId, CreatureVfxChannel>;
}

export type CreatureStageId =
  | 'estudio'
  | 'bosque_nocturno'
  | 'habitacion_abandonada'
  | 'pasillo_laboratorio';

export type CreatureCameraPresetId =
  | 'libre'
  | 'cuerpo'
  | 'primer_plano'
  | 'perfil'
  | 'espalda';

export interface CreatureConfig {
  format: typeof CREATURE_CONFIG_FORMAT;
  schemaVersion: typeof CREATURE_CONFIG_SCHEMA_VERSION;
  id: string;
  name: string;
  shortName: string;
  category: CreatureCategoryId;
  species: CreatureSpeciesId;
  template: CreatureTemplateId;
  anatomy: CreatureAnatomyConfig;
  attachments: CreatureAttachmentItem[];
  material: CreatureMaterialConfig;
  zombification: ZombificationConfig;
  face: CreatureFaceControls;
  animation: CreatureAnimationConfig;
  behavior: CreatureBehaviorConfig;
  transformation: CreatureTransformationConfig;
  vfx: CreatureVfxConfig;
  stage: CreatureStageId;
  audioRef: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreatureExportBundle {
  format: 'anima-creature-bundle';
  schemaVersion: 1;
  creature: CreatureConfig;
  animation: CreatureAnimationConfig;
}

export const CREATURE_TEMPLATE_META: readonly {
  id: CreatureTemplateId;
  label: string;
  shortLabel: string;
  limbSummary: string;
}[] = [
  { id: 'bipedo_humanoide', label: 'Bípedo humanoide', shortLabel: 'Bípedo', limbSummary: '2 brazos · 2 piernas' },
  { id: 'cuadrupedo', label: 'Cuadrúpedo', shortLabel: 'Cuadrúpedo', limbSummary: '4 patas · columna horizontal' },
  { id: 'hexapodo', label: 'Hexápodo / Múltiple', shortLabel: 'Hexápodo', limbSummary: '6 extremidades articuladas' },
  { id: 'serpentino', label: 'Cuerpo serpentino', shortLabel: 'Serpentino', limbSummary: 'Torso + cadena caudal' },
  { id: 'alado', label: 'Criatura alada', shortLabel: 'Alada', limbSummary: 'Extremidades + 2 alas' },
  { id: 'flotante', label: 'Entidad flotante', shortLabel: 'Flotante', limbSummary: 'Levitación + sudario' },
];

export const CREATURE_CATEGORY_META: readonly {
  id: CreatureCategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'zombis', label: 'Zombis e infectados', shortLabel: 'Zombis (5)' },
  { id: 'esqueletos', label: 'Esqueletos', shortLabel: 'Esqueletos (3)' },
  { id: 'humanoides', label: 'Criaturas humanoides', shortLabel: 'Humanoides (5)' },
  { id: 'bestias', label: 'Bestias y mutantes', shortLabel: 'Bestias (5)' },
  { id: 'sobrenaturales', label: 'Entidades sobrenaturales', shortLabel: 'Sobrenatural (4)' },
  { id: 'extraterrestres', label: 'Extraterrestres', shortLabel: 'Aliens (3)' },
];

export const CREATURE_MATERIAL_META: readonly {
  id: CreatureMaterialTypeId;
  label: string;
  defaultColor: string;
  defaultRoughness: number;
}[] = [
  { id: 'piel_palida', label: 'Piel pálida', defaultColor: '#cbd1c7', defaultRoughness: 0.78 },
  { id: 'piel_agrietada', label: 'Piel agrietada', defaultColor: '#8f9384', defaultRoughness: 0.92 },
  { id: 'piel_reptiliana', label: 'Piel reptiliana', defaultColor: '#4c6d52', defaultRoughness: 0.56 },
  { id: 'pelaje', label: 'Pelaje', defaultColor: '#4c433c', defaultRoughness: 0.94 },
  { id: 'hueso', label: 'Hueso', defaultColor: '#e4dcc9', defaultRoughness: 0.72 },
  { id: 'quitina', label: 'Quitina', defaultColor: '#363b47', defaultRoughness: 0.34 },
  { id: 'superficie_oscura', label: 'Superficie oscura', defaultColor: '#191b22', defaultRoughness: 0.85 },
  { id: 'piel_humeda', label: 'Piel húmeda', defaultColor: '#6f7d78', defaultRoughness: 0.28 },
  { id: 'transparencia_espectral', label: 'Transparencia espectral', defaultColor: '#b7d4e6', defaultRoughness: 0.42 },
  { id: 'bioluminiscencia', label: 'Bioluminiscencia', defaultColor: '#2c4d5b', defaultRoughness: 0.45 },
  { id: 'ojos_luminosos', label: 'Ojos luminosos', defaultColor: '#3b424d', defaultRoughness: 0.68 },
];

export const CREATURE_ATTACHMENT_META: readonly {
  id: CreatureAttachmentTypeId;
  label: string;
  defaultAnchor: CreatureAttachmentAnchorId;
  defaultColor: string;
  defaultSymmetrical: boolean;
}[] = [
  { id: 'cuernos', label: 'Cuernos', defaultAnchor: 'cabeza', defaultColor: '#38302b', defaultSymmetrical: true },
  { id: 'garras', label: 'Garras', defaultAnchor: 'manos', defaultColor: '#262120', defaultSymmetrical: true },
  { id: 'colmillos', label: 'Colmillos', defaultAnchor: 'mandibula', defaultColor: '#ede6d5', defaultSymmetrical: true },
  { id: 'espinas_dorsales', label: 'Espinas dorsales', defaultAnchor: 'torso_espalda', defaultColor: '#3d3733', defaultSymmetrical: false },
  { id: 'alas_membranosas', label: 'Alas membranosas', defaultAnchor: 'torso_espalda', defaultColor: '#352b34', defaultSymmetrical: true },
  { id: 'alas_emplumadas', label: 'Alas emplumadas', defaultAnchor: 'torso_espalda', defaultColor: '#3f3d44', defaultSymmetrical: true },
  { id: 'cola', label: 'Cola modular', defaultAnchor: 'cadera', defaultColor: '#564d47', defaultSymmetrical: false },
  { id: 'tentaculos', label: 'Tentáculos', defaultAnchor: 'torso_espalda', defaultColor: '#46384d', defaultSymmetrical: true },
  { id: 'antenas', label: 'Antenas', defaultAnchor: 'cabeza', defaultColor: '#3a424d', defaultSymmetrical: true },
  { id: 'mandibulas_extra', label: 'Mandíbulas extra', defaultAnchor: 'mandibula', defaultColor: '#4a3d3b', defaultSymmetrical: true },
  { id: 'orejas_puntiagudas', label: 'Orejas puntiagudas', defaultAnchor: 'cabeza', defaultColor: '#6f665f', defaultSymmetrical: true },
  { id: 'placas_oseas', label: 'Placas óseas', defaultAnchor: 'hombros', defaultColor: '#d9d0bd', defaultSymmetrical: true },
  { id: 'protuberancias', label: 'Protuberancias', defaultAnchor: 'torso_pecho', defaultColor: '#6d5e58', defaultSymmetrical: true },
  { id: 'ojos_adicionales', label: 'Ojos adicionales', defaultAnchor: 'cabeza', defaultColor: '#f59e0b', defaultSymmetrical: true },
];

export const CREATURE_ANCHOR_LABELS: Record<CreatureAttachmentAnchorId, string> = {
  cabeza: 'Cabeza',
  mandibula: 'Mandíbula',
  torso_espalda: 'Espalda',
  torso_pecho: 'Pecho',
  hombros: 'Hombros',
  brazos: 'Brazos',
  manos: 'Manos / patas',
  cadera: 'Cadera',
};

export const CREATURE_ANIMATION_LABELS: Record<CreatureAnimationId, string> = {
  caminar_lento: 'Caminar lentamente',
  caminar_irregular: 'Caminar irregular',
  arrastrar_pierna: 'Arrastrar una pierna',
  correr: 'Correr',
  gatear: 'Gatear',
  arrastrarse: 'Arrastrarse',
  agachado: 'Permanecer agachado',
  acechar: 'Acechar',
  girar_cabeza: 'Girar cabeza lento',
  respirar_agitado: 'Respirar agitado',
  temblar: 'Temblar',
  contorsionarse: 'Contorsionarse',
  aparecer: 'Aparecer',
  desaparecer: 'Desaparecer',
  caer: 'Caer',
  levantarse: 'Levantarse',
  inmovil: 'Permanecer inmóvil',
  postura_amenazante: 'Postura amenazante',
  tambalear: 'Tambalearse (zombi)',
  extender_brazos: 'Extender brazos',
  levantarse_suelo: 'Levantarse del suelo',
  correr_irregular: 'Correr irregular',
  girar_articulaciones: 'Girar articulaciones',
  desmontarse: 'Desmontarse (huesos)',
  reconstruirse: 'Reconstruirse',
  caminar_cuatro_patas: 'Caminar en 4 patas',
  saltar: 'Saltar',
  rugir: 'Rugir',
  postura_defensiva: 'Postura defensiva',
  flotar: 'Flotar',
  desplazar_silencio: 'Desplazarse en silencio',
  desvanecerse: 'Desvanecerse',
  materializarse: 'Materializarse',
  oscilar: 'Oscilar suavemente',
  emitir_particulas: 'Emitir partículas',
  observar_objetivo: 'Observar objetivo',
  extremidades_independientes: 'Extremidades extra',
  interactuar_objeto: 'Interactuar con objeto',
};

export const CREATURE_BEHAVIOR_META: readonly {
  id: CreatureBehaviorId;
  label: string;
  description: string;
}[] = [
  { id: 'ninguno', label: 'Estático (centro)', description: 'Permanece en el origen de estudio.' },
  { id: 'oculto', label: 'Permanecer oculto', description: 'Se agacha y se mantiene parcialmente velado.' },
  { id: 'observar_objetivo', label: 'Observar un objetivo', description: 'Gira cabeza y torso siguiendo un punto objetivo.' },
  { id: 'seguir_trayectoria', label: 'Seguir trayectoria', description: 'Avanza por puntos de recorrido configurables.' },
  { id: 'acechar_personaje', label: 'Acechar personaje', description: 'Rodea en arco lento manteniendo mirada fija.' },
  { id: 'aproximarse', label: 'Aproximarse', description: 'Se acerca progresivamente hacia el frente.' },
  { id: 'retroceder', label: 'Retroceder', description: 'Se retira despacio sin perder contacto visual.' },
  { id: 'patrullar', label: 'Patrullar', description: 'Recorre un segmento en ida y vuelta continua.' },
  { id: 'reaccionar_sonido', label: 'Reaccionar a sonido', description: 'Voltea bruscamente al detectar un pulso sonoro.' },
  { id: 'aparecer_oscuridad', label: 'Aparecer desde oscuridad', description: 'Emerge desde el fondo velado hacia la luz.' },
  { id: 'perseguir_objetivo', label: 'Perseguir objetivo', description: 'Acelera inclinándose hacia el objetivo.' },
];

export const CREATURE_VFX_META: readonly {
  id: CreatureVfxTypeId;
  label: string;
  defaultColor: string;
}[] = [
  { id: 'humo_oscuro', label: 'Humo oscuro', defaultColor: '#1b1d24' },
  { id: 'niebla', label: 'Niebla envolvente', defaultColor: '#9fb4c7' },
  { id: 'particulas_flotantes', label: 'Partículas flotantes', defaultColor: '#7dd3fc' },
  { id: 'emision_luminosa', label: 'Emisión luminosa', defaultColor: '#38bdf8' },
  { id: 'distorsion_estilizada', label: 'Distorsión estilizada', defaultColor: '#a78bfa' },
  { id: 'transparencia_variable', label: 'Transparencia variable', defaultColor: '#cbd5e1' },
  { id: 'pulsaciones_luz', label: 'Pulsaciones de luz', defaultColor: '#f59e0b' },
  { id: 'rastros_espectrales', label: 'Rastros espectrales', defaultColor: '#94a3b8' },
];

export const CREATURE_STAGE_META: readonly {
  id: CreatureStageId;
  label: string;
  shortLabel: string;
  isDark: boolean;
}[] = [
  { id: 'estudio', label: 'Estudio claro', shortLabel: 'Estudio', isDark: false },
  { id: 'bosque_nocturno', label: 'Bosque nocturno', shortLabel: 'Bosque', isDark: true },
  { id: 'habitacion_abandonada', label: 'Habitación abandonada', shortLabel: 'Habitación', isDark: true },
  { id: 'pasillo_laboratorio', label: 'Pasillo de laboratorio', shortLabel: 'Laboratorio', isDark: true },
];

export const CREATURE_CAMERA_PRESETS: readonly {
  id: CreatureCameraPresetId;
  label: string;
}[] = [
  { id: 'cuerpo', label: 'Cuerpo' },
  { id: 'primer_plano', label: 'Primer plano' },
  { id: 'perfil', label: 'Perfil' },
  { id: 'espalda', label: 'Espalda' },
  { id: 'libre', label: 'Libre' },
];

export const CREATURE_QUALITY_LIMITS: Record<
  CreatureQualityLevel,
  { maxParticles: number; maxAttachments: number; trailSegments: number }
> = {
  movil: { maxParticles: 18, maxAttachments: 6, trailSegments: 3 },
  equilibrado: { maxParticles: 34, maxAttachments: 10, trailSegments: 5 },
  alto: { maxParticles: 56, maxAttachments: 14, trailSegments: 8 },
};

export function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return fallback;
}

export function makeShortCreatureName(name: string, fallback = 'Criatura'): string {
  const clean = name.trim();
  if (!clean) return fallback;
  const firstWord = clean.split(/\s+/)[0] ?? clean;
  return firstWord.length > 14 ? `${firstWord.slice(0, 13)}…` : firstWord;
}

export function generateCreatureId(prefix = 'creatura'): string {
  const slug = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const rand = Math.random().toString(36).slice(2, 7);
  return `creature-${slug || 'entidad'}-${Date.now().toString(36)}-${rand}`;
}

export function createDefaultVfxConfig(quality: CreatureQualityLevel = 'movil'): CreatureVfxConfig {
  const channels = {} as Record<CreatureVfxTypeId, CreatureVfxChannel>;
  for (const meta of CREATURE_VFX_META) {
    channels[meta.id] = {
      enabled: false,
      intensity: 0.65,
      durationSec: 4,
      color: meta.defaultColor,
    };
  }
  return { quality, channels };
}

export function createDefaultZombificationConfig(): ZombificationConfig {
  return {
    enabled: false,
    stage: 1,
    paleness: 0.45,
    skinTint: '#8d9b85',
    darkCircles: 0.55,
    sickliness: 0.45,
    dirt: 0.35,
    scars: 0.3,
    scrapes: 0.35,
    clothingWear: 0.4,
    eyeAppearance: 'palido',
    hunch: 0.32,
    asymmetry: 0.28,
    intensity: 0.6,
    sourceSnapshot: null,
  };
}

export function createDefaultFaceControls(useHumanoidFaceRig = true): CreatureFaceControls {
  return {
    useHumanoidFaceRig,
    expression: 'neutral',
    jawOpen: 0.08,
    lipSpread: 0,
    lipPucker: 0,
    eyeYaw: 0,
    eyePitch: 0,
    independentEyes: false,
    eyeYawR: 0,
    eyePitchR: 0,
    blink: 0,
    roarIntensity: 0,
    lipSyncEnabled: false,
    lipSyncLevel: 0,
    nonHumanoidMandibleFlare: 0.12,
  };
}

export function createDefaultBehaviorConfig(): CreatureBehaviorConfig {
  return {
    mode: 'ninguno',
    manualControl: false,
    manualProgress: 0,
    targetX: 0,
    targetZ: 2.2,
    soundX: 1.8,
    soundZ: 0.6,
    soundPulseTime: 1.5,
    speedFactor: 1.0,
    waypoints: [
      { id: 'wp-1', x: -1.4, z: -1.2 },
      { id: 'wp-2', x: 0.2, z: 0.2 },
      { id: 'wp-3', x: 1.1, z: 1.4 },
    ],
  };
}

export function createDefaultTransformationConfig(): CreatureTransformationConfig {
  return {
    preset: 'ninguna',
    progress: 0,
    durationSec: 5.0,
    autoPlay: false,
    pingPong: true,
    targetColor: '#6f7e6c',
    targetEyeColor: '#d9f99d',
    targetHunch: 0.65,
  };
}

export function createDefaultAnimationConfig(
  animationId: CreatureAnimationId = 'caminar_lento'
): CreatureAnimationConfig {
  return {
    format: CREATURE_ANIMATION_CONFIG_FORMAT,
    schemaVersion: CREATURE_ANIMATION_CONFIG_SCHEMA_VERSION,
    animationId,
    speed: 1.0,
    intensity: 0.85,
    asymmetry: 0.25,
    loop: true,
    audioCueRef: '',
  };
}

export function cloneCreatureConfig(config: CreatureConfig): CreatureConfig {
  return {
    ...config,
    anatomy: { ...config.anatomy },
    attachments: config.attachments.map((a) => ({ ...a })),
    material: { ...config.material },
    zombification: {
      ...config.zombification,
      sourceSnapshot: config.zombification.sourceSnapshot
        ? { ...config.zombification.sourceSnapshot }
        : null,
    },
    face: { ...config.face },
    animation: { ...config.animation },
    behavior: {
      ...config.behavior,
      waypoints: config.behavior.waypoints.map((w) => ({ ...w })),
    },
    transformation: { ...config.transformation },
    vfx: {
      quality: config.vfx.quality,
      channels: Object.fromEntries(
        Object.entries(config.vfx.channels).map(([k, v]) => [k, { ...v }])
      ) as Record<CreatureVfxTypeId, CreatureVfxChannel>,
    },
  };
}

export function getCreatureStructureKey(config: CreatureConfig): string {
  const attSig = config.attachments
    .map(
      (a) =>
        `${a.id}:${a.type}:${a.anchor}:${a.size.toFixed(2)}:${a.pitchDeg}:${a.yawDeg}:${a.rollDeg}:${a.color}:${a.symmetrical ? 1 : 0}:${a.count}`
    )
    .join('|');
  const z = config.zombification;
  const snap = z.sourceSnapshot;
  return [
    config.species,
    config.template,
    config.anatomy.heightMeters.toFixed(2),
    config.anatomy.build.toFixed(2),
    config.anatomy.bodyLength.toFixed(2),
    config.anatomy.headScale.toFixed(2),
    config.anatomy.neckLength.toFixed(2),
    config.anatomy.shoulderWidth.toFixed(2),
    config.anatomy.armLength.toFixed(2),
    config.anatomy.legLength.toFixed(2),
    config.anatomy.fingerLength.toFixed(2),
    config.anatomy.jawSize.toFixed(2),
    config.anatomy.eyeSize.toFixed(2),
    config.anatomy.eyeSpacing.toFixed(2),
    config.anatomy.tailLength.toFixed(2),
    config.material.type,
    config.material.primaryColor,
    config.material.secondaryColor,
    config.material.accentColor,
    config.material.eyeColor,
    config.material.emissionColor,
    config.face.useHumanoidFaceRig ? 'hf' : 'nf',
    z.enabled ? `z${z.stage}:${z.eyeAppearance}:${z.clothingWear.toFixed(2)}:${z.dirt.toFixed(2)}:${z.scars.toFixed(2)}:${z.scrapes.toFixed(2)}` : 'z0',
    snap ? `${snap.sourceId}:${snap.hairStyle}:${snap.hairColor}:${snap.shirtColor}:${snap.pantsColor}` : 'nosnap',
    config.vfx.quality,
    attSig,
  ].join('#');
}

export function serializeCreatureConfig(config: CreatureConfig): string {
  const bundle: CreatureExportBundle = {
    format: 'anima-creature-bundle',
    schemaVersion: 1,
    creature: config,
    animation: config.animation,
  };
  return JSON.stringify(bundle, null, 2);
}

export function loadRawCreaturesFromStorage(): unknown[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CREATURES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCreaturesToStorage(list: readonly CreatureConfig[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CUSTOM_CREATURES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function buildCreatureDescriptor(config: CreatureConfig): AnimaCharacterDescriptor {
  const supported: CreatureAnimationId[] = [
    config.animation.animationId,
    'caminar_lento',
    'acechar',
    'postura_amenazante',
    'respirar_agitado',
    'girar_cabeza',
  ];
  const uniqueAnims = Array.from(new Set(supported));
  const specializedAnimationLabels: Record<string, string> = {};
  for (const id of uniqueAnims) {
    specializedAnimationLabels[id] = CREATURE_ANIMATION_LABELS[id] ?? id;
  }

  return {
    id: config.id,
    name: config.name,
    shortName: config.shortName || makeShortCreatureName(config.name),
    role: `Criatura · ${config.category}`,
    sourceType: 'procedural',
    heightMeters: config.anatomy.heightMeters,
    kind: 'creature',
    supportedAnimations: uniqueAnims,
    specializedAnimationLabels,
    palette: {
      skin: config.material.primaryColor,
      hair: config.material.secondaryColor,
      shirt: config.material.accentColor,
      pants: config.material.secondaryColor,
      shoes: config.material.eyeColor,
    },
    isCustom: true,
    creatureConfig: config,
  };
}
