import type {
  AnimaActionId,
  AnimaCharacterDescriptor,
} from '../characters/animaCharactersData';
import {
  ARTHROPOD_SPECIES_CATALOG,
  findArthropodSpecies,
  type ArthropodSpeciesDefinition,
} from './ArthropodCatalog';

export const ARTHROPOD_CONFIG_VERSION = 1 as const;
export const CUSTOM_ARTHROPODS_STORAGE_KEY = 'pedro_viewer_custom_arthropods_v1';

export type ArthropodCategoryId =
  | 'insectos_terrestres'
  | 'insectos_voladores'
  | 'aracnidos'
  | 'otros_artropodos';

export type ArthropodGroupKind =
  | 'insect'
  | 'arachnid'
  | 'scorpion'
  | 'myriapod'
  | 'caterpillar';

export type ArthropodSpeciesId =
  // Insectos terrestres (7)
  | 'hormiga'
  | 'cucaracha'
  | 'escarabajo'
  | 'catarina'
  | 'grillo'
  | 'saltamontes'
  | 'mantis_religiosa'
  // Insectos voladores (7)
  | 'abeja'
  | 'avispa'
  | 'mosca'
  | 'mosquito'
  | 'mariposa_monarca'
  | 'polilla'
  | 'libelula'
  // Arácnidos (4)
  | 'arana_domestica'
  | 'tarantula'
  | 'viuda_negra'
  | 'alacran'
  // Otros artrópodos y etapas larvarias (3)
  | 'ciempies'
  | 'milpies'
  | 'oruga';

export type ArthropodSurfaceId =
  | 'suelo'
  | 'pared'
  | 'techo'
  | 'rama'
  | 'hoja'
  | 'roca'
  | 'tronco'
  | 'mueble'
  | 'inclinada'
  | 'telarana'
  | 'flor';

export type ArthropodEnvironmentPropId =
  | 'ninguno'
  | 'flor'
  | 'hoja'
  | 'rama'
  | 'roca'
  | 'telarana'
  | 'fruta'
  | 'restos_vegetales'
  | 'gotas_agua';

export type ArthropodFinishId =
  | 'quitina'
  | 'brillante'
  | 'mate'
  | 'peludo'
  | 'iridiscente';

export type ArthropodPatternId =
  | 'solido'
  | 'rayas'
  | 'manchas'
  | 'advertencia'
  | 'degradado'
  | 'monarca';

export type ArthropodAnimationId =
  // Locomoción general y multi-pata
  | 'reposo'
  | 'caminar'
  | 'correr'
  | 'girar'
  | 'retroceder'
  | 'trepar'
  // Hormigas
  | 'explorar'
  | 'mover_antenas'
  | 'transportar_objeto'
  | 'alimentarse'
  // Mantis
  | 'postura_espera'
  | 'girar_cabeza'
  | 'extender_patas_delanteras'
  | 'capturar_presa'
  // Saltamontes y grillos
  | 'preparar_salto'
  | 'saltar'
  | 'aterrizar_salto'
  | 'estridular'
  // Arañas
  | 'suspenderse_hilo'
  | 'desplazarse_telarana'
  | 'postura_defensiva'
  // Alacranes
  | 'abrir_cerrar_pinzas'
  | 'elevar_metasoma'
  // Orugas y miriápodos
  | 'desplazarse_oruga'
  | 'caminar_ondas'
  | 'enrollarse'
  // Vuelo de insectos e interacciones
  | 'despegar'
  | 'volar'
  | 'vuelo_estacionario'
  | 'aterrizar_vuelo'
  | 'posarse_flor'
  | 'abrir_cerrar_alas'
  | 'abrir_elitros';

export type ArthropodBehaviorId =
  | 'reposo'
  | 'exploracion'
  | 'alimentacion'
  | 'alerta'
  | 'defensa'
  | 'huida'
  | 'busqueda_alimento';

export type ArthropodCameraPresetId =
  | 'macro_3_4'
  | 'macro_cabeza'
  | 'macro_lateral'
  | 'macro_superior'
  | 'escala_real';

export interface ArthropodMacroCameraSettings {
  enabled: boolean;
  preset: ArthropodCameraPresetId;
  /** Multiplier for macro focus distance (0.55 = ultra close, 1.0 = balanced macro, 2.2 = wider context) */
  distanceFactor: number;
  /** Lightweight optimized depth-of-field visual focus cue */
  depthOfField: boolean;
  /** Smoothly track moving/flying arthropod */
  followTarget: boolean;
}

export interface ArthropodTrajectoryPoint {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface ArthropodTrajectoryRef {
  enabled: boolean;
  repeatMode: 'loop' | 'pingpong' | 'once';
  speed: number;
  points: ArthropodTrajectoryPoint[];
}

export interface ArthropodAnatomyConfig {
  overallSize: number;
  bodyLength: number;
  bodyWidth: number;
  headSize: number;
  abdomenSize: number;
  legLength: number;
  limbThickness: number;
  antennaLength: number;
  eyeSize: number;
  wingSpan: number;
  segmentLength: number;
}

export interface ArthropodMaterialConfig {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  wingColor: string;
  eyeColor: string;
  finish: ArthropodFinishId;
  pattern: ArthropodPatternId;
  iridescence: number;
  wingOpacity: number;
  sensoryHairIntensity: number;
}

export interface ArthropodConfig {
  version: typeof ARTHROPOD_CONFIG_VERSION;
  id: string;
  name: string;
  shortName: string;
  species: ArthropodSpeciesId;
  anatomy: ArthropodAnatomyConfig;
  material: ArthropodMaterialConfig;
  defaultAnimation: ArthropodAnimationId;
  behavior: ArthropodBehaviorId;
  surface: ArthropodSurfaceId;
  environmentProp: ArthropodEnvironmentPropId;
  trajectory: ArthropodTrajectoryRef;
  outlineDefault: boolean;
  createdAt: number;
  updatedAt: number;
}

export const ARTHROPOD_CATEGORIES: readonly {
  id: ArthropodCategoryId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'insectos_terrestres', label: 'Insectos terrestres (7)', shortLabel: 'Terrestres (7)' },
  { id: 'insectos_voladores', label: 'Insectos voladores (7)', shortLabel: 'Voladores (7)' },
  { id: 'aracnidos', label: 'Arácnidos (4)', shortLabel: 'Arácnidos (4)' },
  { id: 'otros_artropodos', label: 'Miriápodos y oruga (3)', shortLabel: 'Otros (3)' },
];

export const ARTHROPOD_FINISHES: readonly {
  id: ArthropodFinishId;
  label: string;
  description: string;
}[] = [
  { id: 'quitina', label: 'Quitina', description: 'Exoesqueleto semibrillante equilibrado.' },
  { id: 'brillante', label: 'Brillante', description: 'Laca pulida de escarabajo o viuda negra.' },
  { id: 'mate', label: 'Mate', description: 'Superficie opaca natural y terrosa.' },
  { id: 'peludo', label: 'Velloso', description: 'Pelos y setas sensoriales estilizadas.' },
  { id: 'iridiscente', label: 'Iridiscente', description: 'Reflejo metálico verde-azul estilizado.' },
];

export const ARTHROPOD_PATTERNS: readonly {
  id: ArthropodPatternId;
  label: string;
}[] = [
  { id: 'solido', label: 'Sólido' },
  { id: 'rayas', label: 'Rayas' },
  { id: 'manchas', label: 'Manchas' },
  { id: 'advertencia', label: 'Advertencia' },
  { id: 'degradado', label: 'Degradado' },
  { id: 'monarca', label: 'Alas monarca' },
];

export const ARTHROPOD_ANIMATION_LABELS: Record<ArthropodAnimationId, string> = {
  reposo: 'Reposo',
  caminar: 'Caminar',
  correr: 'Correr',
  girar: 'Girar',
  retroceder: 'Retroceder',
  trepar: 'Trepar',
  explorar: 'Explorar',
  mover_antenas: 'Mover antenas',
  transportar_objeto: 'Transportar alimento',
  alimentarse: 'Alimentarse',
  postura_espera: 'Postura de espera',
  girar_cabeza: 'Girar cabeza',
  extender_patas_delanteras: 'Extender patas',
  capturar_presa: 'Capturar presa',
  preparar_salto: 'Preparar salto',
  saltar: 'Saltar',
  aterrizar_salto: 'Aterrizar salto',
  estridular: 'Estridular',
  suspenderse_hilo: 'Descender en hilo',
  desplazarse_telarana: 'Caminar en telaraña',
  postura_defensiva: 'Postura defensiva',
  abrir_cerrar_pinzas: 'Abrir y cerrar pinzas',
  elevar_metasoma: 'Elevar metasoma',
  desplazarse_oruga: 'Avance de oruga',
  caminar_ondas: 'Onda de patas',
  enrollarse: 'Enrollarse',
  despegar: 'Despegar',
  volar: 'Volar',
  vuelo_estacionario: 'Vuelo estacionario',
  aterrizar_vuelo: 'Aterrizar',
  posarse_flor: 'Posarse en flor',
  abrir_cerrar_alas: 'Abrir y cerrar alas',
  abrir_elitros: 'Abrir élitros',
};

export const ARTHROPOD_BEHAVIORS: readonly {
  id: ArthropodBehaviorId;
  label: string;
  description: string;
}[] = [
  { id: 'reposo', label: 'Reposo', description: 'Respiración abdominal y antenas calmadas.' },
  { id: 'exploracion', label: 'Exploración', description: 'Rastreo activo con antenas y desplazamientos cortos.' },
  { id: 'alimentacion', label: 'Alimentación', description: 'Cabeza inclinada y movimiento de piezas bucales.' },
  { id: 'alerta', label: 'Alerta', description: 'Cuerpo erguido, cabeza atenta y reflejos rápidos.' },
  { id: 'defensa', label: 'Defensa', description: 'Postura intimidatoria, pinzas o patas alzadas.' },
  { id: 'huida', label: 'Huida', description: 'Cadencia veloz y evasión rápida.' },
  { id: 'busqueda_alimento', label: 'Búsqueda de alimento', description: 'Zigzag de rastreo hacia flores, hojas o restos.' },
];

export const ARTHROPOD_SURFACES: readonly {
  id: ArthropodSurfaceId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'suelo', label: 'Suelo natural', shortLabel: 'Suelo' },
  { id: 'roca', label: 'Roca', shortLabel: 'Roca' },
  { id: 'rama', label: 'Rama', shortLabel: 'Rama' },
  { id: 'hoja', label: 'Hoja', shortLabel: 'Hoja' },
  { id: 'tronco', label: 'Tronco', shortLabel: 'Tronco' },
  { id: 'flor', label: 'Flor', shortLabel: 'Flor' },
  { id: 'pared', label: 'Pared vertical', shortLabel: 'Pared' },
  { id: 'techo', label: 'Techo invertido', shortLabel: 'Techo' },
  { id: 'inclinada', label: 'Pendiente inclinada', shortLabel: 'Rampa' },
  { id: 'mueble', label: 'Mueble de madera', shortLabel: 'Mueble' },
  { id: 'telarana', label: 'Telaraña', shortLabel: 'Telaraña' },
];

export const ARTHROPOD_ENVIRONMENT_PROPS: readonly {
  id: ArthropodEnvironmentPropId;
  label: string;
}[] = [
  { id: 'ninguno', label: 'Sin recurso extra' },
  { id: 'flor', label: 'Flor' },
  { id: 'hoja', label: 'Hoja' },
  { id: 'rama', label: 'Rama pequeña' },
  { id: 'roca', label: 'Rocas' },
  { id: 'telarana', label: 'Telaraña' },
  { id: 'fruta', label: 'Fruta' },
  { id: 'restos_vegetales', label: 'Restos vegetales' },
  { id: 'gotas_agua', label: 'Gotas de agua' },
];

export const ARTHROPOD_CAMERA_PRESETS: readonly {
  id: ArthropodCameraPresetId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'macro_3_4', label: 'Macro 3/4', shortLabel: 'Macro 3/4' },
  { id: 'macro_cabeza', label: 'Macro cabeza', shortLabel: 'Cabeza' },
  { id: 'macro_lateral', label: 'Macro perfil', shortLabel: 'Perfil' },
  { id: 'macro_superior', label: 'Macro cenital', shortLabel: 'Arriba' },
  { id: 'escala_real', label: 'Escala relativa', shortLabel: 'Contexto' },
];

export const ARTHROPOD_COLOR_SWATCHES: readonly string[] = [
  '#3a2318',
  '#8b2d1b',
  '#d94126',
  '#ef7e1a',
  '#e7b924',
  '#4e8d38',
  '#2c6b4d',
  '#227a8a',
  '#2c4d96',
  '#1b1d22',
  '#6a5443',
  '#b99d73',
  '#8f4f72',
  '#d8e4ef',
];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeHexColor(v: unknown, fallback: string): string {
  if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())) {
    return v.trim().toLowerCase();
  }
  return fallback;
}

export function generateArthropodId(species: ArthropodSpeciesId): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `arthropod-${species}-${Date.now().toString(36)}-${rand}`;
}

export function makeShortArthropodName(name: string, fallback: string): string {
  const clean = name.trim() || fallback;
  return clean.length > 15 ? `${clean.slice(0, 14).trim()}…` : clean;
}

export function createDefaultArthropodTrajectory(
  species: ArthropodSpeciesId
): ArthropodTrajectoryRef {
  const sp = findArthropodSpecies(species);
  if (sp.canFly) {
    return {
      enabled: false,
      repeatMode: 'loop',
      speed: 0.72,
      points: [
        { id: 'wp-1', x: -0.22, y: 0.16, z: -0.18 },
        { id: 'wp-2', x: 0.18, y: 0.24, z: -0.05 },
        { id: 'wp-3', x: 0.16, y: 0.18, z: 0.22 },
        { id: 'wp-4', x: -0.18, y: 0.21, z: 0.14 },
      ],
    };
  }
  return {
    enabled: false,
    repeatMode: 'pingpong',
    speed: 0.55,
    points: [
      { id: 'wp-1', x: 0, y: 0, z: -0.26 },
      { id: 'wp-2', x: 0.08, y: 0, z: 0.0 },
      { id: 'wp-3', x: -0.04, y: 0, z: 0.26 },
    ],
  };
}

export function createDefaultMacroCameraSettings(): ArthropodMacroCameraSettings {
  return {
    enabled: true,
    preset: 'macro_3_4',
    distanceFactor: 1.0,
    depthOfField: true,
    followTarget: true,
  };
}

export function createDefaultArthropodConfig(
  species: ArthropodSpeciesId = 'hormiga',
  id?: string
): ArthropodConfig {
  const sp = findArthropodSpecies(species);
  const now = Date.now();
  return {
    version: ARTHROPOD_CONFIG_VERSION,
    id: id ?? generateArthropodId(species),
    name: sp.name,
    shortName: sp.shortName,
    species: sp.id,
    anatomy: { ...sp.defaultAnatomy },
    material: { ...sp.defaultMaterial },
    defaultAnimation: sp.defaultAnimation,
    behavior: sp.defaultBehavior,
    surface: sp.defaultSurface,
    environmentProp: sp.defaultProp,
    trajectory: createDefaultArthropodTrajectory(sp.id),
    outlineDefault: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function cloneArthropodConfig(cfg: ArthropodConfig): ArthropodConfig {
  return {
    ...cfg,
    anatomy: { ...cfg.anatomy },
    material: { ...cfg.material },
    trajectory: {
      ...cfg.trajectory,
      points: cfg.trajectory.points.map((p) => ({ ...p })),
    },
  };
}

export function clampArthropodAnatomyForSpecies(
  species: ArthropodSpeciesId,
  anatomy: Partial<ArthropodAnatomyConfig>
): ArthropodAnatomyConfig {
  const sp = findArthropodSpecies(species);
  const lim = sp.limits;
  const def = sp.defaultAnatomy;
  return {
    overallSize: clampNum(anatomy.overallSize, lim.overallSize[0], lim.overallSize[1], def.overallSize),
    bodyLength: clampNum(anatomy.bodyLength, lim.bodyLength[0], lim.bodyLength[1], def.bodyLength),
    bodyWidth: clampNum(anatomy.bodyWidth, lim.bodyWidth[0], lim.bodyWidth[1], def.bodyWidth),
    headSize: clampNum(anatomy.headSize, lim.headSize[0], lim.headSize[1], def.headSize),
    abdomenSize: clampNum(anatomy.abdomenSize, lim.abdomenSize[0], lim.abdomenSize[1], def.abdomenSize),
    legLength: clampNum(anatomy.legLength, lim.legLength[0], lim.legLength[1], def.legLength),
    limbThickness: clampNum(anatomy.limbThickness, lim.limbThickness[0], lim.limbThickness[1], def.limbThickness),
    antennaLength: clampNum(anatomy.antennaLength, lim.antennaLength[0], lim.antennaLength[1], def.antennaLength),
    eyeSize: clampNum(anatomy.eyeSize, lim.eyeSize[0], lim.eyeSize[1], def.eyeSize),
    wingSpan: clampNum(anatomy.wingSpan, lim.wingSpan[0], lim.wingSpan[1], def.wingSpan),
    segmentLength: clampNum(anatomy.segmentLength, lim.segmentLength[0], lim.segmentLength[1], def.segmentLength),
  };
}

export function resolveCompatibleArthropodSurface(
  species: ArthropodSpeciesId,
  surface: ArthropodSurfaceId
): ArthropodSurfaceId {
  const sp = findArthropodSpecies(species);
  return sp.compatibleSurfaces.includes(surface) ? surface : sp.defaultSurface;
}

export function resolveCompatibleArthropodAnimation(
  species: ArthropodSpeciesId,
  animation: ArthropodAnimationId
): ArthropodAnimationId {
  const sp = findArthropodSpecies(species);
  return sp.compatibleAnimations.includes(animation) ? animation : sp.defaultAnimation;
}

export function computeArthropodRealDimensions(cfg: ArthropodConfig): {
  realLengthMm: number;
  realWidthMm: number;
  realHeightMm: number;
  realLengthMeters: number;
  wingSpanMm: number;
} {
  const sp = findArthropodSpecies(cfg.species);
  const lengthM = sp.realLengthMeters * cfg.anatomy.overallSize * cfg.anatomy.bodyLength;
  const widthM = sp.realWidthMeters * cfg.anatomy.overallSize * cfg.anatomy.bodyWidth;
  const heightM = sp.realHeightMeters * cfg.anatomy.overallSize * (0.7 + cfg.anatomy.legLength * 0.3);
  const wingSpanM =
    sp.wingKind === 'none'
      ? 0
      : Math.max(lengthM * 1.15, sp.realLengthMeters * 1.75) *
        cfg.anatomy.overallSize *
        cfg.anatomy.wingSpan;
  return {
    realLengthMm: Math.round(lengthM * 1000),
    realWidthMm: Math.round(widthM * 1000),
    realHeightMm: Math.round(heightM * 1000),
    realLengthMeters: Number(lengthM.toFixed(4)),
    wingSpanMm: Math.round(wingSpanM * 1000),
  };
}

const VALID_FINISHES = new Set<ArthropodFinishId>(ARTHROPOD_FINISHES.map((f) => f.id));
const VALID_PATTERNS = new Set<ArthropodPatternId>(ARTHROPOD_PATTERNS.map((p) => p.id));
const VALID_BEHAVIORS = new Set<ArthropodBehaviorId>(ARTHROPOD_BEHAVIORS.map((b) => b.id));
const VALID_PROPS = new Set<ArthropodEnvironmentPropId>(ARTHROPOD_ENVIRONMENT_PROPS.map((p) => p.id));
const VALID_SPECIES = new Set<ArthropodSpeciesId>(ARTHROPOD_SPECIES_CATALOG.map((s) => s.id));

export function normalizeArthropodConfig(raw: unknown): ArthropodConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const species =
    typeof obj.species === 'string' && VALID_SPECIES.has(obj.species as ArthropodSpeciesId)
      ? (obj.species as ArthropodSpeciesId)
      : null;
  if (!species) return null;

  const sp = findArthropodSpecies(species);
  const base = createDefaultArthropodConfig(
    species,
    typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : undefined
  );
  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 48)
      : sp.name;

  const rawAnat = (obj.anatomy && typeof obj.anatomy === 'object' ? obj.anatomy : {}) as Record<
    string,
    unknown
  >;
  const anatomy = clampArthropodAnatomyForSpecies(species, rawAnat as Partial<ArthropodAnatomyConfig>);

  const rawMat = (obj.material && typeof obj.material === 'object' ? obj.material : {}) as Record<
    string,
    unknown
  >;
  const finish =
    typeof rawMat.finish === 'string' && VALID_FINISHES.has(rawMat.finish as ArthropodFinishId)
      ? (rawMat.finish as ArthropodFinishId)
      : sp.defaultMaterial.finish;
  const pattern =
    typeof rawMat.pattern === 'string' && VALID_PATTERNS.has(rawMat.pattern as ArthropodPatternId)
      ? (rawMat.pattern as ArthropodPatternId)
      : sp.defaultMaterial.pattern;

  const material: ArthropodMaterialConfig = {
    primaryColor: sanitizeHexColor(rawMat.primaryColor, sp.defaultMaterial.primaryColor),
    secondaryColor: sanitizeHexColor(rawMat.secondaryColor, sp.defaultMaterial.secondaryColor),
    accentColor: sanitizeHexColor(rawMat.accentColor, sp.defaultMaterial.accentColor),
    wingColor: sanitizeHexColor(rawMat.wingColor, sp.defaultMaterial.wingColor),
    eyeColor: sanitizeHexColor(rawMat.eyeColor, sp.defaultMaterial.eyeColor),
    finish,
    pattern,
    iridescence: clampNum(rawMat.iridescence, 0, 1, sp.defaultMaterial.iridescence),
    wingOpacity: clampNum(rawMat.wingOpacity, 0.15, 0.98, sp.defaultMaterial.wingOpacity),
    sensoryHairIntensity: clampNum(
      rawMat.sensoryHairIntensity,
      0,
      1,
      sp.defaultMaterial.sensoryHairIntensity
    ),
  };

  const behavior =
    typeof obj.behavior === 'string' && VALID_BEHAVIORS.has(obj.behavior as ArthropodBehaviorId)
      ? (obj.behavior as ArthropodBehaviorId)
      : sp.defaultBehavior;

  const rawSurface = typeof obj.surface === 'string' ? (obj.surface as ArthropodSurfaceId) : sp.defaultSurface;
  const surface = resolveCompatibleArthropodSurface(species, rawSurface);

  const rawAnim =
    typeof obj.defaultAnimation === 'string'
      ? (obj.defaultAnimation as ArthropodAnimationId)
      : sp.defaultAnimation;
  const defaultAnimation = resolveCompatibleArthropodAnimation(species, rawAnim);

  const environmentProp =
    typeof obj.environmentProp === 'string' &&
    VALID_PROPS.has(obj.environmentProp as ArthropodEnvironmentPropId)
      ? (obj.environmentProp as ArthropodEnvironmentPropId)
      : sp.defaultProp;

  const rawTraj =
    obj.trajectory && typeof obj.trajectory === 'object'
      ? (obj.trajectory as Record<string, unknown>)
      : null;
  const defTraj = createDefaultArthropodTrajectory(species);
  const points: ArthropodTrajectoryPoint[] = Array.isArray(rawTraj?.points)
    ? (rawTraj.points as unknown[])
        .slice(0, 12)
        .map((pt, idx) => {
          const p = (pt && typeof pt === 'object' ? pt : {}) as Record<string, unknown>;
          return {
            id: typeof p.id === 'string' && p.id.trim() ? p.id : `wp-${idx + 1}`,
            x: clampNum(p.x, -1.2, 1.2, 0),
            y: clampNum(p.y, 0, 0.9, sp.canFly ? 0.2 : 0),
            z: clampNum(p.z, -1.2, 1.2, 0),
          };
        })
    : defTraj.points;

  const repeatMode =
    rawTraj?.repeatMode === 'loop' ||
    rawTraj?.repeatMode === 'pingpong' ||
    rawTraj?.repeatMode === 'once'
      ? rawTraj.repeatMode
      : defTraj.repeatMode;

  return {
    ...base,
    name,
    shortName: makeShortArthropodName(name, sp.shortName),
    anatomy,
    material,
    defaultAnimation,
    behavior,
    surface,
    environmentProp,
    trajectory: {
      enabled: Boolean(rawTraj?.enabled),
      repeatMode,
      speed: clampNum(rawTraj?.speed, 0.2, 2.2, defTraj.speed),
      points: points.length >= 2 ? points : defTraj.points,
    },
    outlineDefault: typeof obj.outlineDefault === 'boolean' ? obj.outlineDefault : true,
    createdAt: typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : base.createdAt,
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : base.updatedAt,
  };
}

export function serializeArthropodConfig(cfg: ArthropodConfig): string {
  return JSON.stringify(cfg, null, 2);
}

export function parseArthropodConfigJson(
  jsonText: string
): { ok: true; config: ArthropodConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const norm = normalizeArthropodConfig(parsed);
    if (!norm) {
      return { ok: false, error: 'El JSON no corresponde a un ArthropodConfig válido.' };
    }
    return { ok: true, config: norm };
  } catch {
    return { ok: false, error: 'No se pudo leer el archivo JSON del artrópodo.' };
  }
}

export function loadRawArthropodsFromStorage(): unknown[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_ARTHROPODS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveArthropodsToStorage(list: readonly ArthropodConfig[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_ARTHROPODS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function randomizeArthropodConfig(base: ArthropodConfig): ArthropodConfig {
  const sp = findArthropodSpecies(base.species);
  const randIn = (pair: readonly [number, number]): number =>
    Number((pair[0] + Math.random() * (pair[1] - pair[0])).toFixed(2));
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const finishPool: readonly ArthropodFinishId[] =
    sp.group === 'arachnid'
      ? ['peludo', 'brillante', 'mate', 'quitina']
      : sp.group === 'caterpillar'
        ? ['mate', 'peludo', 'quitina']
        : ['quitina', 'brillante', 'iridiscente', 'mate'];

  return {
    ...cloneArthropodConfig(base),
    anatomy: clampArthropodAnatomyForSpecies(base.species, {
      overallSize: randIn(sp.limits.overallSize),
      bodyLength: randIn(sp.limits.bodyLength),
      bodyWidth: randIn(sp.limits.bodyWidth),
      headSize: randIn(sp.limits.headSize),
      abdomenSize: randIn(sp.limits.abdomenSize),
      legLength: randIn(sp.limits.legLength),
      limbThickness: randIn(sp.limits.limbThickness),
      antennaLength: randIn(sp.limits.antennaLength),
      eyeSize: randIn(sp.limits.eyeSize),
      wingSpan: randIn(sp.limits.wingSpan),
      segmentLength: randIn(sp.limits.segmentLength),
    }),
    material: {
      ...base.material,
      primaryColor: pick(sp.variantPrimarySwatches),
      secondaryColor: pick(sp.variantSecondarySwatches),
      finish: pick(finishPool),
      iridescence: sp.group === 'insect' ? Number((Math.random() * 0.85).toFixed(2)) : base.material.iridescence,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Converts an ArthropodConfig into a universal ANIMA character descriptor so custom
 * insects, arachnids, scorpions, myriapods, and caterpillars appear natively in Elenco
 * and Escenarios with their specialized animations and preserved relative dimensions.
 */
export function buildArthropodDescriptor(config: ArthropodConfig): AnimaCharacterDescriptor {
  const sp: ArthropodSpeciesDefinition = findArthropodSpecies(config.species);
  const dims = computeArthropodRealDimensions(config);
  const specializedAnimationLabels: Record<string, string> = {};
  const supportedAnimations: AnimaActionId[] = sp.compatibleAnimations.map((animId) => {
    specializedAnimationLabels[animId] = ARTHROPOD_ANIMATION_LABELS[animId];
    return animId;
  });

  return {
    id: config.id,
    name: config.name || sp.name,
    shortName: config.shortName || makeShortArthropodName(config.name, sp.shortName),
    role: `${sp.name} · Artrópodo (${dims.realLengthMm} mm)`,
    sourceType: 'procedural',
    heightMeters: Math.max(0.015, dims.realLengthMeters),
    kind: 'arthropod',
    supportedAnimations,
    specializedAnimationLabels,
    palette: {
      skin: config.material.primaryColor,
      hair: config.material.secondaryColor,
      shirt: config.material.accentColor,
      pants: config.material.wingColor,
      shoes: config.material.eyeColor,
    },
    isCustom: true,
    arthropodConfig: cloneArthropodConfig(config),
  };
}
