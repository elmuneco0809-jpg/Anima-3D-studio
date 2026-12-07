import type { BirdAgeStage, BirdSpeciesId } from '../BirdConfig';

export const BIRD_FLIGHT_CONFIG_FORMAT = 'anima-bird-flight-config' as const;
export const BIRD_FLIGHT_CONFIG_VERSION = 1 as const;
export const SAVED_FLIGHT_CONFIGS_STORAGE_KEY = 'pedro_viewer_bird_flights_v1';

export type BirdFlightState =
  | 'reposo'
  | 'preparacion_despegue'
  | 'despegue'
  | 'ascenso'
  | 'vuelo_activo'
  | 'planeo'
  | 'giro'
  | 'descenso'
  | 'aproximacion'
  | 'aterrizaje'
  | 'posado'
  | 'recuperacion_equilibrio';

export const BIRD_FLIGHT_STATE_LABELS: Record<BirdFlightState, string> = {
  reposo: 'Reposo',
  preparacion_despegue: 'Preparación despegue',
  despegue: 'Despegue',
  ascenso: 'Ascenso',
  vuelo_activo: 'Vuelo activo',
  planeo: 'Planeo',
  giro: 'Giro',
  descenso: 'Descenso',
  aproximacion: 'Aproximación',
  aterrizaje: 'Aterrizaje',
  posado: 'Posado',
  recuperacion_equilibrio: 'Recuperación',
};

export type BirdFlightSurfaceType =
  | 'suelo'
  | 'rama'
  | 'percha'
  | 'roca'
  | 'tejado'
  | 'mueble'
  | 'agua_anclaje';

export const BIRD_FLIGHT_SURFACE_LABELS: Record<BirdFlightSurfaceType, string> = {
  suelo: 'Suelo',
  rama: 'Rama',
  percha: 'Percha',
  roca: 'Roca',
  tejado: 'Tejado',
  mueble: 'Mueble',
  agua_anclaje: 'Agua (anclaje futuro)',
};

export type BirdFlightLocomotionMode =
  | 'auto'
  | 'vuelo_activo'
  | 'planeo'
  | 'estacionario'
  | 'salto_asistido'
  | 'lateral'
  | 'reversa';

export const BIRD_FLIGHT_LOCOMOTION_LABELS: Record<BirdFlightLocomotionMode, string> = {
  auto: 'Automático',
  vuelo_activo: 'Vuelo activo',
  planeo: 'Planeo',
  estacionario: 'Estacionario',
  salto_asistido: 'Salto asistido',
  lateral: 'Lateral',
  reversa: 'Reversa',
};

export type BirdFlightAutonomousMode =
  | 'ninguno'
  | 'posado'
  | 'volar_punto'
  | 'recorrer_trayectoria'
  | 'circulos'
  | 'explorar_zona'
  | 'regresar_percha'
  | 'alejarse_amenaza';

export const BIRD_FLIGHT_AUTONOMOUS_LIST: readonly {
  id: BirdFlightAutonomousMode;
  label: string;
  description: string;
}[] = [
  { id: 'ninguno', label: 'Trayectoria manual', description: 'Reproduce la trayectoria cinematográfica sin interferencia autónoma.' },
  { id: 'posado', label: 'Permanecer posado', description: 'Se mantiene equilibrado en su percha o rama con respiración natural.' },
  { id: 'volar_punto', label: 'Volar hacia un punto', description: 'Despega, evita obstáculos y aterriza suavemente en el destino.' },
  { id: 'recorrer_trayectoria', label: 'Recorrer trayectoria', description: 'Patrulla continuamente los puntos de control configurados.' },
  { id: 'circulos', label: 'Volar en círculos', description: 'Describe órbitas amplias con planeo e inclinación corporal.' },
  { id: 'explorar_zona', label: 'Explorar zona', description: 'Recorre aleatoriamente el volumen delimitado evitando obstáculos.' },
  { id: 'regresar_percha', label: 'Regresar a percha', description: 'Vuelve desde su posición actual a la percha de inicio con aterrizaje.' },
  { id: 'alejarse_amenaza', label: 'Alejarse de amenaza', description: 'Despegue de alerta y evasión hacia zona elevada segura.' },
];

export type BirdFlightEnvironmentId = 'bosque' | 'casa' | 'ultimo_tren';

export const BIRD_FLIGHT_ENVIRONMENTS: readonly {
  id: BirdFlightEnvironmentId;
  label: string;
}[] = [
  { id: 'bosque', label: 'Bosque (Lab)' },
  { id: 'casa', label: 'Casa' },
  { id: 'ultimo_tren', label: 'El Último Tren' },
];

export type BirdFlightProfileId =
  | 'rapaz_planeo'
  | 'psitacido_maniobra'
  | 'urbano_agil'
  | 'buho_silencioso'
  | 'colibri_estacionario'
  | 'galliforme_corto'
  | 'acuatico_pato';

export type Vec3Tuple = [number, number, number];

export interface BirdFlightWaypoint {
  id: string;
  label: string;
  position: Vec3Tuple;
  /** Target cruise speed along segment arriving at this waypoint (m/s) */
  segmentSpeed: number;
  locomotion: BirdFlightLocomotionMode;
  /** Optional hover or perched pause at this point (seconds) */
  holdSec: number;
  surface?: BirdFlightSurfaceType;
}

export interface BirdFlightTransitionRecord {
  timeSec: number;
  from: BirdFlightState;
  to: BirdFlightState;
  blendSec: number;
}

export interface BirdFlightKeyframe {
  timeSec: number;
  position: Vec3Tuple;
  velocity: Vec3Tuple;
  state: BirdFlightState;
  yawRad: number;
  pitchRad: number;
  bankRad: number;
  flapPhase: number;
}

export interface BirdFlightConfig {
  format: typeof BIRD_FLIGHT_CONFIG_FORMAT;
  version: typeof BIRD_FLIGHT_CONFIG_VERSION;
  id: string;
  name: string;
  birdId: string;
  species: BirdSpeciesId;
  ageStage: BirdAgeStage;
  profileId: BirdFlightProfileId;
  environment: BirdFlightEnvironmentId;
  waypoints: BirdFlightWaypoint[];
  /** Global speed multiplier (0.35..2.0) */
  speedMultiplier: number;
  /** Vertical altitude offset applied to aerial points (m) */
  altitudeOffset: number;
  /** Flap frequency scale (0.5..1.6) */
  flapFrequencyScale: number;
  /** Wingbeat amplitude scale (0.5..1.5) */
  flapAmplitudeScale: number;
  /** Minimum turning radius preference (m) */
  turnRadiusPreference: number;
  durationSec: number;
  loop: boolean;
  takeoffSurface: BirdFlightSurfaceType;
  landingSurface: BirdFlightSurfaceType;
  takeoffPoint: Vec3Tuple;
  landingPoint: Vec3Tuple;
  autonomousMode: BirdFlightAutonomousMode;
  autonomousZoneRadius: number;
  autonomousTarget: Vec3Tuple;
  transitions: BirdFlightTransitionRecord[];
  keyframes: BirdFlightKeyframe[];
  createdAt: string;
  updatedAt: string;
}

export interface BirdFlightPersistenceResult {
  ok: boolean;
  savedCount: number;
  error?: string;
}

export function cloneVec3(v: Vec3Tuple): Vec3Tuple {
  return [v[0], v[1], v[2]];
}

export function cloneBirdFlightConfig(cfg: BirdFlightConfig): BirdFlightConfig {
  return {
    ...cfg,
    waypoints: cfg.waypoints.map((w) => ({
      ...w,
      position: cloneVec3(w.position),
    })),
    takeoffPoint: cloneVec3(cfg.takeoffPoint),
    landingPoint: cloneVec3(cfg.landingPoint),
    autonomousTarget: cloneVec3(cfg.autonomousTarget),
    transitions: cfg.transitions.map((t) => ({ ...t })),
    keyframes: cfg.keyframes.map((k) => ({
      ...k,
      position: cloneVec3(k.position),
      velocity: cloneVec3(k.velocity),
    })),
  };
}

export function generateFlightConfigId(species: BirdSpeciesId): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `flight-${species}-${Date.now().toString(36)}-${rand}`;
}

export function clampFlightNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeVec3(raw: unknown, fallback: Vec3Tuple): Vec3Tuple {
  if (!Array.isArray(raw) || raw.length < 3) return cloneVec3(fallback);
  return [
    clampFlightNum(raw[0], -80, 80, fallback[0]),
    clampFlightNum(raw[1], -2, 35, fallback[1]),
    clampFlightNum(raw[2], -80, 80, fallback[2]),
  ];
}

export function saveFlightConfigsToStorage(
  configs: readonly BirdFlightConfig[]
): BirdFlightPersistenceResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, savedCount: 0, error: 'Almacenamiento local no disponible.' };
    }
    const payload = JSON.stringify({
      format: BIRD_FLIGHT_CONFIG_FORMAT,
      version: BIRD_FLIGHT_CONFIG_VERSION,
      items: configs,
    });
    window.localStorage.setItem(SAVED_FLIGHT_CONFIGS_STORAGE_KEY, payload);
    const verify = window.localStorage.getItem(SAVED_FLIGHT_CONFIGS_STORAGE_KEY);
    if (!verify) {
      return { ok: false, savedCount: 0, error: 'No se pudo verificar el guardado de trayectorias.' };
    }
    const parsed = JSON.parse(verify) as { items?: unknown[] };
    if (!Array.isArray(parsed.items) || parsed.items.length !== configs.length) {
      return { ok: false, savedCount: 0, error: 'Error de verificación al leer las trayectorias guardadas.' };
    }
    return { ok: true, savedCount: parsed.items.length };
  } catch (err) {
    return {
      ok: false,
      savedCount: 0,
      error: err instanceof Error ? err.message : 'Error al guardar configuración de vuelo.',
    };
  }
}

export function loadRawFlightConfigsFromStorage(): unknown[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SAVED_FLIGHT_CONFIGS_STORAGE_KEY);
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

export function serializeBirdFlightConfig(config: BirdFlightConfig): string {
  return JSON.stringify(
    {
      ...cloneBirdFlightConfig(config),
      format: BIRD_FLIGHT_CONFIG_FORMAT,
      version: BIRD_FLIGHT_CONFIG_VERSION,
    },
    null,
    2
  );
}
