import type { AnimaCharacterDescriptor } from '../characters/animaCharactersData';
import {
  clampNum,
  makeShortHerpName,
  sanitizeHex,
  type HerpBehaviorId,
  type HerpSurfaceId,
  type HerpTrajectoryPoint,
  type ReptilePatternId,
  type ReptilePupilShape,
} from './ReptileConfig';

export type AmphibianSpeciesId = 'rana' | 'sapo' | 'salamandra' | 'ajolote';

export type AmphibianSkinFinish = 'piel_humeda' | 'piel_granular' | 'piel_satinada';

export type AmphibianAnimationId =
  | 'reposo'
  | 'respiracion'
  | 'preparacion_salto'
  | 'salto'
  | 'aterrizaje'
  | 'caminar'
  | 'capturar_lengua'
  | 'saco_vocal'
  | 'ondulacion_corporal'
  | 'mover_cola'
  | 'explorar'
  | 'mover_branquias'
  | 'mover_extremidades'
  | 'nado_basico'
  | 'caminar_fondo';

export interface AmphibianAnatomyConfig {
  overallSize: number;
  bodyLength: number;
  bodyWidth: number;
  build: number;
  headSize: number;
  tailLength: number;
  tailThickness: number;
  limbLength: number;
  eyeColor: string;
  pupilShape: Extract<ReptilePupilShape, 'redonda' | 'horizontal'>;
  gillSize: number;
  webbingAmount: number;
}

export interface AmphibianSkinConfig {
  finish: AmphibianSkinFinish;
  pattern: ReptilePatternId;
  primaryColor: string;
  secondaryColor: string;
  bellyColor: string;
  gillColor: string;
  wetness: number;
}

export interface AmphibianConfig {
  format: 'anima-amphibian-config';
  schemaVersion: 1;
  id: string;
  name: string;
  shortName: string;
  species: AmphibianSpeciesId;
  anatomy: AmphibianAnatomyConfig;
  skin: AmphibianSkinConfig;
  defaultAnimation: AmphibianAnimationId;
  behavior: HerpBehaviorId;
  surface: HerpSurfaceId;
  trajectory: HerpTrajectoryPoint[];
  outlineDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

export const AMPHIBIAN_STORAGE_KEY = 'pedro_studio_custom_amphibians_v1';

export const AMPHIBIAN_SKIN_FINISHES: readonly { id: AmphibianSkinFinish; label: string }[] = [
  { id: 'piel_humeda', label: 'Piel húmeda' },
  { id: 'piel_granular', label: 'Piel granular' },
  { id: 'piel_satinada', label: 'Piel suave (acuática)' },
];

export function generateAmphibianId(species: AmphibianSpeciesId): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `anfibio-${species}-${Date.now().toString(36)}-${rand}`;
}

export function cloneAmphibianConfig(config: AmphibianConfig): AmphibianConfig {
  return {
    ...config,
    anatomy: { ...config.anatomy },
    skin: { ...config.skin },
    trajectory: config.trajectory.map((pt) => ({ ...pt })),
  };
}

export function serializeAmphibianConfig(config: AmphibianConfig): string {
  return JSON.stringify(config, null, 2);
}

export function loadRawAmphibiansFromStorage(): unknown[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(AMPHIBIAN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAmphibiansToStorage(
  amphibians: readonly AmphibianConfig[]
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'Almacenamiento local no disponible.' };
  }
  try {
    const serialized = JSON.stringify(amphibians);
    window.localStorage.setItem(AMPHIBIAN_STORAGE_KEY, serialized);
    const verify = window.localStorage.getItem(AMPHIBIAN_STORAGE_KEY);
    if (verify !== serialized) {
      return { ok: false, error: 'No se pudo verificar el guardado local de anfibios.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Sin espacio o permisos para guardar anfibios en este navegador.' };
  }
}

export function amphibianConfigToDescriptor(
  config: AmphibianConfig,
  speciesName: string,
  heightMeters: number,
  specializedAnimations?: readonly AmphibianAnimationId[],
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
    role: `${speciesName} · Anfibio`,
    sourceType: 'procedural',
    heightMeters,
    kind: 'amphibian',
    supportedAnimations: supported,
    specializedAnimationLabels,
    palette: {
      skin: config.skin.primaryColor,
      hair: config.skin.secondaryColor,
      shirt: config.skin.primaryColor,
      pants: config.skin.bellyColor,
      shoes: config.skin.gillColor,
    },
    isCustom: true,
    amphibianConfig: cloneAmphibianConfig(config),
  };
}

export { clampNum, makeShortHerpName, sanitizeHex };
