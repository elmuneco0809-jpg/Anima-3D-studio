import type { AnimaCharacterDescriptor } from '../characters/animaCharactersData';

export type ReptileGroupId = 'serpientes' | 'lagartos' | 'otros_reptiles';

export type ReptileSpeciesId =
  | 'serpiente_cascabel'
  | 'cobra'
  | 'boa_constrictora'
  | 'iguana_verde'
  | 'camaleon'
  | 'gecko'
  | 'lagartija'
  | 'dragon_komodo'
  | 'cocodrilo'
  | 'tortuga_terrestre'
  | 'tortuga_acuatica';

export type ReptilePupilShape = 'redonda' | 'vertical' | 'horizontal';

export type ReptileSkinFinish =
  | 'escamas_lisas'
  | 'escamas_rugosas'
  | 'escamas_dorsales'
  | 'caparazon';

export type ReptilePatternId =
  | 'liso'
  | 'moteado'
  | 'rayas'
  | 'anillos'
  | 'manchas'
  | 'degradado';

export type HerpSurfaceId =
  | 'suelo'
  | 'roca'
  | 'rama'
  | 'tronco'
  | 'pared'
  | 'inclinada'
  | 'techo';

export type HerpBehaviorId =
  | 'relajado'
  | 'curioso'
  | 'alerta'
  | 'defensivo'
  | 'asustado'
  | 'descansando'
  | 'buscando_alimento'
  | 'tomando_sol';

export type ReptileAnimationId =
  // General & lizard
  | 'reposo'
  | 'caminar'
  | 'correr'
  | 'girar'
  | 'trepar'
  | 'mover_cabeza'
  | 'mover_cola'
  | 'explorar'
  | 'comer'
  | 'beber'
  | 'dormir'
  | 'postura_defensiva'
  // Serpentine
  | 'ondulacion_lateral'
  | 'desplazamiento_rectilineo'
  | 'movimiento_lateral'
  | 'enrollamiento'
  | 'elevacion_cabeza'
  | 'lengua_bifida'
  | 'apertura_mandibula'
  | 'despliegue_capucha'
  | 'vibracion_cascabel'
  // Chameleon & Gecko
  | 'capturar_insecto'
  | 'trepar_pared'
  | 'caminar_techo'
  // Crocodile
  | 'arrastre_bajo'
  | 'ondulacion_cola'
  // Turtle
  | 'retraer_cabeza'
  | 'mover_extremidades'
  | 'nadar_basico';

export type HerpCameraViewId = 'tres_cuartos' | 'lateral' | 'frontal' | 'superior' | 'cabeza';

export interface HerpTrajectoryPoint {
  x: number;
  y: number;
  z: number;
}

export interface ReptileAnatomyConfig {
  overallSize: number;
  bodyLength: number;
  bodyWidth: number;
  build: number;
  headSize: number;
  tailLength: number;
  tailThickness: number;
  limbLength: number;
  eyeColor: string;
  pupilShape: ReptilePupilShape;
  crestHeight: number;
  shellDome: number;
}

export interface ReptileSkinConfig {
  finish: ReptileSkinFinish;
  pattern: ReptilePatternId;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  scaleSize: number;
  /** Chameleon manual/state color shift (0 = base color, 1 = shifted toward accent/mood color) */
  colorShiftAmount: number;
  colorShiftTarget: string;
}

export interface ReptileConfig {
  format: 'anima-reptile-config';
  schemaVersion: 1;
  id: string;
  name: string;
  shortName: string;
  species: ReptileSpeciesId;
  anatomy: ReptileAnatomyConfig;
  skin: ReptileSkinConfig;
  defaultAnimation: ReptileAnimationId;
  behavior: HerpBehaviorId;
  surface: HerpSurfaceId;
  trajectory: HerpTrajectoryPoint[];
  outlineDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

export const REPTILE_STORAGE_KEY = 'pedro_studio_custom_reptiles_v1';

export const HERP_CAMERA_VIEWS: readonly {
  id: HerpCameraViewId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'tres_cuartos', label: 'Vista 3/4', shortLabel: '3/4' },
  { id: 'lateral', label: 'Perfil lateral', shortLabel: 'Perfil' },
  { id: 'frontal', label: 'Vista frontal', shortLabel: 'Frente' },
  { id: 'superior', label: 'Vista superior', shortLabel: 'Arriba' },
  { id: 'cabeza', label: 'Detalle cabeza', shortLabel: 'Cabeza' },
];

export const HERP_BEHAVIORS: readonly {
  id: HerpBehaviorId;
  label: string;
  description: string;
}[] = [
  { id: 'relajado', label: 'Relajado', description: 'Postura natural y respiración serena.' },
  { id: 'curioso', label: 'Curioso', description: 'Cabeza erguida y exploración atenta.' },
  { id: 'alerta', label: 'Alerta', description: 'Cuerpo tenso y vigilancia activa.' },
  { id: 'defensivo', label: 'Defensivo', description: 'Silueta expandida y postura de advertencia.' },
  { id: 'asustado', label: 'Asustado', description: 'Cuerpo agazapado listo para huir o retraerse.' },
  { id: 'descansando', label: 'Descansando', description: 'Cuerpo pegado a la superficie en pausa.' },
  { id: 'buscando_alimento', label: 'Buscando alimento', description: 'Rastreo bajo y atención frontal.' },
  { id: 'tomando_sol', label: 'Tomando el sol', description: 'Extensión corporal para termorregulación.' },
];

export const REPTILE_SKIN_FINISHES: readonly { id: ReptileSkinFinish; label: string }[] = [
  { id: 'escamas_lisas', label: 'Escamas lisas' },
  { id: 'escamas_rugosas', label: 'Escamas rugosas' },
  { id: 'escamas_dorsales', label: 'Escamas dorsales' },
  { id: 'caparazon', label: 'Caparazón' },
];

export const REPTILE_PATTERNS: readonly {
  id: ReptilePatternId;
  label: string;
  usesSecondary: boolean;
}[] = [
  { id: 'liso', label: 'Liso', usesSecondary: false },
  { id: 'moteado', label: 'Moteado', usesSecondary: true },
  { id: 'rayas', label: 'Rayas', usesSecondary: true },
  { id: 'anillos', label: 'Anillos', usesSecondary: true },
  { id: 'manchas', label: 'Manchas', usesSecondary: true },
  { id: 'degradado', label: 'Degradado', usesSecondary: true },
];

export const REPTILE_PUPIL_LABELS: Record<ReptilePupilShape, string> = {
  redonda: 'Redonda',
  vertical: 'Vertical (rendija)',
  horizontal: 'Horizontal',
};

export function clampNum(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return (
      '#' +
      trimmed[1] +
      trimmed[1] +
      trimmed[2] +
      trimmed[2] +
      trimmed[3] +
      trimmed[3]
    ).toLowerCase();
  }
  return fallback;
}

export function makeShortHerpName(name: string): string {
  const clean = name.trim();
  if (!clean) return 'Reptil';
  const words = clean.split(/\s+/);
  if (words[0].length >= 3 && words[0].length <= 13) return words[0];
  return clean.slice(0, 12);
}

export function generateReptileId(species: ReptileSpeciesId): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `reptil-${species}-${Date.now().toString(36)}-${rand}`;
}

export function cloneReptileConfig(config: ReptileConfig): ReptileConfig {
  return {
    ...config,
    anatomy: { ...config.anatomy },
    skin: { ...config.skin },
    trajectory: config.trajectory.map((pt) => ({ ...pt })),
  };
}

export function serializeReptileConfig(config: ReptileConfig): string {
  return JSON.stringify(config, null, 2);
}

export function loadRawReptilesFromStorage(): unknown[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(REPTILE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReptilesToStorage(
  reptiles: readonly ReptileConfig[]
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'Almacenamiento local no disponible.' };
  }
  try {
    const serialized = JSON.stringify(reptiles);
    window.localStorage.setItem(REPTILE_STORAGE_KEY, serialized);
    const verify = window.localStorage.getItem(REPTILE_STORAGE_KEY);
    if (verify !== serialized) {
      return { ok: false, error: 'No se pudo verificar el guardado local de reptiles.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Sin espacio o permisos para guardar reptiles en este navegador.' };
  }
}

export function reptileConfigToDescriptor(
  config: ReptileConfig,
  speciesName: string,
  heightMeters: number,
  specializedAnimations?: readonly ReptileAnimationId[],
  specializedAnimationLabels?: Record<string, string>
): AnimaCharacterDescriptor {
  const supported =
    specializedAnimations && specializedAnimations.length > 0
      ? specializedAnimations.slice(0, 8)
      : (['idle', 'walk', 'run', 'look', 'lie', 'tail'] as const);
  return {
    id: config.id,
    name: config.name,
    shortName: config.shortName || makeShortHerpName(config.name),
    role: `${speciesName} · Reptil`,
    sourceType: 'procedural',
    heightMeters,
    kind: 'reptile',
    supportedAnimations: supported,
    specializedAnimationLabels,
    palette: {
      skin: config.skin.primaryColor,
      hair: config.skin.secondaryColor,
      shirt: config.skin.primaryColor,
      pants: config.skin.bellyColor,
      shoes: config.anatomy.eyeColor,
    },
    isCustom: true,
    reptileConfig: cloneReptileConfig(config),
  };
}
